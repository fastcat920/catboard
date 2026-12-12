<?php

namespace App\Http\Controllers\V1\User;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Services\ThemeService;
use App\Utils\Dict;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class CommController extends Controller
{
    public function config()
    {
        return response([
            'data' => [
                'is_telegram' => (int)config('v2board.telegram_bot_enable', 0),
                'telegram_discuss_link' => config('v2board.telegram_discuss_link'),
                'stripe_pk' => config('v2board.stripe_pk_live'),
                'withdraw_methods' => config('v2board.commission_withdraw_method', Dict::WITHDRAW_METHOD_WHITELIST_DEFAULT),
                'withdraw_close' => (int)config('v2board.withdraw_close_enable', 0),
                'min_withdraw_amount' => (int) round(config('v2board.commission_withdraw_limit', 100) * 100),
                'currency' => config('v2board.currency', 'CNY'),
                'currency_symbol' => config('v2board.currency_symbol', '¥'),
                 // 提供给客户端的充值金额和奖励配置
                'deposit_bounus' => config('v2board.deposit_bounus', []),
                'commission_distribution_enable' => (int)config('v2board.commission_distribution_enable', 0),
                'commission_distribution_l1' => config('v2board.commission_distribution_l1'),
                'commission_distribution_l2' => config('v2board.commission_distribution_l2'),
                'commission_distribution_l3' => config('v2board.commission_distribution_l3'),
                'features' => [
                    'device_gateway' => (bool)(config('services.device_gateway.url') && config('services.device_gateway.token')),
                    'coupon_wallet' => Schema::hasTable('v2_user_coupon'),
                    'order_preview' => true,
                    'flash_sale' => Schema::hasTable('v2_flash_sale_campaign'),
                    'referral_program' => Schema::hasTable('v2_referral_reward'),
                    'balance_ledger' => Schema::hasTable('v2_balance_ledger'),
                    'commission_ledger' => Schema::hasTable('v2_commission_ledger'),
                ],
            ]
        ]);
    }

    public function support()
    {
        $settings = (new ThemeService(config('v2board.frontend_theme', 'default')))->resolvedConfig();
        return response(['data' => ['website_id' => empty($settings['customer_service_enabled'])
            ? null : ($settings['crisp_id'] ?? null)]]);
    }

    public function downloads()
    {
        $theme = new ThemeService('fastcat-web');
        $settings = $theme->resolvedConfig();
        $clients = [];
        if (!empty($settings['show_download_card'])) {
            foreach (['iOS', 'Android', 'macOS', 'Windows', 'Linux', 'OpenWrt'] as $name) {
                $key = strtolower($name);
                $url = trim($settings["client_link_{$key}"] ?? '');
                if (empty($settings["show_{$key}"]) || $url === '' || $url === 'https://github.com/xxx/releases/latest') {
                    continue;
                }
                $clients[] = [
                    'name' => $name,
                    'url' => $url,
                    'version' => trim($settings["client_version_{$key}"] ?? ''),
                ];
            }
        }
        return response(['data' => $clients]);
    }

    public function getStripePublicKey(Request $request)
    {
        $payment = Payment::where('id', $request->input('id'))
            ->where('payment', 'StripeCredit')
            ->first();
        if (!$payment) abort(500, __('Payment method is not available'));
        return response([
            'data' => $payment->config['stripe_pk_live']
        ]);
    }
}
