<?php

namespace App\Http\Controllers\V1\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\TicketSave;
use App\Http\Requests\User\TicketWithdraw;
use App\Jobs\SendTelegramJob;
use App\Models\User;
use App\Models\Plan;
use App\Models\Order;
use App\Services\TelegramService;
use App\Services\TicketService;
use App\Services\CommissionLedgerService;
use App\Models\Ticket;
use App\Models\TicketMessage;
use App\Utils\Dict;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TicketController extends Controller
{
    public function fetch(Request $request)
    {
        $userId = $request->user['id'];
        $ticketId = $request->input('id');

        if ($ticketId) {
            $ticket = Ticket::where('id', $ticketId)
                ->where('user_id', $userId)
                ->firstOrFail();

            $ticket['message'] = TicketMessage::where('ticket_id', $ticket->id)->get();
            for ($i = 0; $i < count($ticket['message']); $i++) {
                $isUserMessage = (int)$ticket['message'][$i]['user_id'] === (int)$ticket->user_id;
                $ticket['message'][$i]['is_me'] = $isUserMessage;
                // Expose an explicit sender role so clients do not have to
                // infer客服消息 from a legacy is_me field.
                $ticket['message'][$i]['is_admin'] = !$isUserMessage;
            }

            return response(['data' => $ticket]);

        }
        $ticket = Ticket::where('user_id', $userId)
            ->orderBy('created_at', 'DESC')
            ->get();
        return response([
            'data' => $ticket
        ]);
    }

    public function save(TicketSave $request)
    {
        try {
            DB::beginTransaction();
            if ((int)Ticket::where('status', 0)->where('user_id', $request->user['id'])->lockForUpdate()->count()) {
                abort(500, __('There are other unresolved tickets'));
            }

            // 获取工单状态
            $ticketStatus = config('v2board.ticket_status', 0);

            switch ($ticketStatus) {
                case 0:
                    // 完全开放，不禁止任何工单
                    break;
                case 1:
                    // 仅限有付费订单用户
                    $hasOrder = Order::where('user_id', $request->user['id'])
                        ->whereIn('status', [3, 4])
                        ->exists();

                    if (!$hasOrder) {
                        abort(500, __('Please purchase a plan first'));
                    }
                    break;
                case 2:
                    // 完全禁止所有工单
                    abort(500, __('Current plan does not allow creating tickets'));
                    break;
                default:
                    // 处理未知状态
                    abort(500, __('Unknown ticket status'));
            }

            $ticketData = $request->only(['subject', 'level']) + ['user_id' => $request->user['id']];
            $ticket = Ticket::create($ticketData);

            TicketMessage::create([
                'user_id' => $request->user['id'],
                'ticket_id' => $ticket->id,
                'message' => $request->input('message')
            ]);

            DB::commit();
            $this->sendNotify($ticket, $request->input('message'),$request->user['id']);
            return response([
                'data' => true
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            throw $e;
        }
    }

    public function reply(Request $request)
    {
        if (empty($request->input('id'))) {
            abort(500, __('Invalid parameter'));
        }
        if (empty($request->input('message'))) {
            abort(500, __('Message cannot be empty'));
        }
        $ticket = Ticket::where('id', $request->input('id'))
            ->where('user_id', $request->user['id'])
            ->first();
        if (!$ticket) {
            abort(500, __('Ticket does not exist'));
        }
        if ($ticket->status) {
            abort(500, __('The ticket is closed and cannot be replied'));
        }
        if ($request->user['id'] == $this->getLastMessage($ticket->id)->user_id) {
            abort(500, __('Please wait for the technical enginneer to reply'));
        }
        $ticketService = new TicketService();
        if (
			!$ticketService->reply(
				$ticket,
				$request->input('message'),
				$request->user['id']
			)
		) {
            abort(500, __('Ticket reply failed'));
        }
        $this->sendNotify($ticket, $request->input('message'), $request->user['id']);
        return response([
            'data' => true
        ]);
    }


    public function close(Request $request)
    {
        if (empty($request->input('id'))) {
            abort(500, __('Invalid parameter'));
        }
        $ticket = Ticket::where('id', $request->input('id'))
            ->where('user_id', $request->user['id'])
            ->first();
        if (!$ticket) {
            abort(500, __('Ticket does not exist'));
        }
        $ticket->status = 1;
        if (!$ticket->save()) {
            abort(500, __('Close failed'));
        }
        return response([
            'data' => true
        ]);
    }

    private function getLastMessage($ticketId)
    {
        return TicketMessage::where('ticket_id', $ticketId)
            ->orderBy('id', 'DESC')
            ->first();
    }

    public function withdraw(TicketWithdraw $request)
    {
        if ((int)config('v2board.withdraw_close_enable', 0)) {
            abort(500, __('Unsupported withdrawal'));
        }
        if (
			!in_array(
				$request->input('withdraw_method'),
				config(
					'v2board.commission_withdraw_method',
					Dict::WITHDRAW_METHOD_WHITELIST_DEFAULT
				)
			)
		) {
            abort(500, __('Unsupported withdrawal method'));
        }
        $user = User::find($request->user['id']);
        if (!$user) abort(500, __('The user does not exist'));
        $amount = (int)$request->input('withdraw_amount');
        $limit = config('v2board.commission_withdraw_limit', 100);
        if ($limit > ($amount / 100)) {
            return response()->json([
                'error_code' => 'WITHDRAWAL_BELOW_MINIMUM',
                'error_params' => ['limit' => $limit],
                'message' => __('The current required minimum withdrawal commission is :limit', ['limit' => config('v2board.currency_symbol', '¥') . $limit]),
            ], 422);
        }
        if ($amount > (int)$user->commission_balance) abort(500, __('Insufficient commission balance'));

        [$ticket, $message] = DB::transaction(function () use ($request, $amount) {
            $user = User::where('id', $request->user['id'])->lockForUpdate()->firstOrFail();
            if ($amount > (int)$user->commission_balance) abort(500, __('Insufficient commission balance'));
            $before = (int)$user->commission_balance;
            $subject = __('[Commission Withdrawal Request] This ticket is opened by the system');
            $ticket = Ticket::create(['subject' => $subject, 'level' => 2, 'user_id' => $user->id]);
            if (!$ticket) abort(500, __('Failed to open ticket'));
            $method = $request->input('withdraw_method');
            $builtinMethods = ['支付宝' => 'withdrawal.method.alipay', 'Alipay' => 'withdrawal.method.alipay',
                '微信' => 'withdrawal.method.wechat', '微信支付' => 'withdrawal.method.wechat',
                'USDT' => 'withdrawal.method.usdt', 'Paypal' => 'withdrawal.method.paypal',
                'PayPal' => 'withdrawal.method.paypal'];
            $message = __('withdrawal.ticket_message', [
                'method' => isset($builtinMethods[$method]) ? __($builtinMethods[$method]) : $method,
                'account' => $request->input('withdraw_account'),
                'amount' => config('v2board.currency_symbol', '¥') . number_format($amount / 100, 2, '.', ''),
            ]);
            if (!TicketMessage::create(['user_id' => $user->id, 'ticket_id' => $ticket->id, 'message' => $message])) {
                abort(500, __('Failed to open ticket'));
            }
            $user->commission_balance -= $amount;
            $user->save();
            app(CommissionLedgerService::class)->record([
                'user_id' => $user->id,
                'type' => 'withdrawal',
                'amount' => -$amount,
                'balance_before' => $before,
                'balance_after' => (int)$user->commission_balance,
                'status' => 'pending',
                'source_key' => 'withdrawal_ticket:' . $ticket->id,
                'source_type' => 'ticket',
                'source_id' => $ticket->id,
                'ticket_id' => $ticket->id,
                'description' => '佣金提现申请',
                'meta' => ['method' => $request->input('withdraw_method'), 'account' => $request->input('withdraw_account')],
            ]);
            return [$ticket, $message];
        });
        $this->sendNotify($ticket, $message);
        return response([
            'data' => true
        ]);
    }

    private function sendNotify(Ticket $ticket, string $message, $userid = null)
	{
		$telegramService = new TelegramService();
		if (!empty($userid)) {
			$user = User::find($userid);

			if ($user) {
				$transfer_enable = $this->getFlowData($user->transfer_enable); // 总流量
				$remaining_traffic = $this->getFlowData($user->transfer_enable - $user->u - $user->d); // 剩余流量
				$u = $this->getFlowData($user->u); // 上传
				$d = $this->getFlowData($user->d); // 下载
				$expired_at = date("Y-m-d H:i:s", $user->expired_at); // 到期时间
				if (isset($_SERVER['HTTP_X_REAL_IP'])) {
				$ip_address = $_SERVER['HTTP_X_REAL_IP'];
				} elseif (isset($_SERVER['HTTP_X_FORWARDED_FOR'])) {
					$ip_address = explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'])[0];
				} else {
					$ip_address = $_SERVER['REMOTE_ADDR'];
				}

				$api_url = "http://ip-api.com/json/{$ip_address}?fields=520191&lang=zh-CN";
				$response = file_get_contents($api_url);
				$user_location = json_decode($response, true);
				if ($user_location && $user_location['status'] === 'success') {
					$location =  $user_location['city'] . ", " . $user_location['country'];
				} else {
					$location =  "无法确定用户地址";
				}

				$plan = Plan::where('id', $user->plan_id)->first();
				$planName = $plan ? $plan->name : '未找到套餐信息'; // Check if plan data is available

				$money = $user->balance / 100;
				$affmoney = $user->commission_balance / 100;
				$telegramService->sendMessageWithAdmin("📮工单提醒 #{$ticket->id}\n———————————————\n邮箱：\n`{$user->email}`\n用户位置：\n`{$location}`\nIP:\n{$ip_address}\n套餐与流量：\n`{$planName} of {$transfer_enable}/{$remaining_traffic}`\n上传/下载：\n`{$u}/{$d}`\n到期时间：\n`{$expired_at}`\n余额/佣金余额：\n`{$money}/{$affmoney}`\n主题：\n`{$ticket->subject}`\n内容：\n {$message} ", true);
			} else {
				// Handle case where user data is not found
				$telegramService->sendMessageWithAdmin("User data not found for user ID: {$userid}", true);
			}
		} else {
			$telegramService->sendMessageWithAdmin("📮工单提醒 #{$ticket->id}\n———————————————\n主题：\n`{$ticket->subject}`\n内容：\n {$message} ", true);
		}
	}

    private function getFlowData($b)
    {
        $g = $b / (1024 * 1024 * 1024); // 转换流量数据
        $m = $b / (1024 * 1024);
        if ($g >= 1) {
            $text = round($g, 2) . "GB";
        } else {
            $text = round($m, 2) . "MB";
        }
        return $text;
    }
}
