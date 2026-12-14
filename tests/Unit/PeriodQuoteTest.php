<?php

namespace Tests\Unit;

use App\Http\Controllers\V1\User\OrderController;
use App\Models\{CouponTemplate, FlashSaleCampaign, Order, User, UserCoupon};
use App\Services\{CouponWalletService, FlashSaleService};
use Illuminate\Http\Request;
use PHPUnit\Framework\TestCase;

class PeriodQuoteTest extends TestCase
{
    private function quote(array $input = [], bool $exclusive = false, bool $stack = true,
        int $value = 500, bool $annual = false): array
    {
        $service = new CouponWalletService();
        (new \ReflectionProperty($service, 'paidOrderCache'))->setValue($service, [1 => false]);
        $user = (new User())->forceFill(['id'=>1, 'balance'=>400]);
        $order = (new Order())->forceFill(['plan_id'=>1, 'type'=>1, 'total_amount'=>1900,
            'period'=>$annual ? 'year_price' : 'month_price']);
        $coupon = (new UserCoupon())->forceFill(['id'=>7]);
        $coupon->setRelation('template', (new CouponTemplate())->forceFill([
            'enabled'=>1, 'periods'=>['month_price'], 'stackable'=>$stack,
            'discount_type'=>'fixed', 'discount_value'=>$value,
        ]));
        $sale = (new FlashSaleCampaign())->forceFill(['id'=>1, 'allow_coupon'=>!$exclusive,
            'allow_member_discount'=>true, 'discount_type'=>'percent_off', 'discount_value'=>20]);
        return (new \ReflectionMethod(OrderController::class, 'quotePeriod'))->invoke(
            new OrderController(), $order, 2000, $user, $sale, $service, new FlashSaleService(),
            Request::create('/', 'POST', $input), collect([$coupon]), 10, $annual);
    }

    public function test_stacked_discounts_and_wallet(): void
    {
        $row = $this->quote();
        self::assertSame(918, $row['final_amount']);
        self::assertSame(518, $row['payable_amount']);
        self::assertSame(1368, $this->quote(['disable_auto_coupon'=>true])['final_amount']);
    }

    public function test_member_discount_can_beat_coupon(): void
    {
        self::assertSame(1368, $this->quote([], false, false, 50)['final_amount']);
        self::assertSame(1470, $this->quote(['user_coupon_id'=>7], false, false, 50)['final_amount']);
    }

    public function test_exclusive_sale_and_period_restriction(): void
    {
        self::assertSame(1260, $this->quote([], true)['final_amount']);
        foreach ([true, false] as $exclusive) {
            $row = $this->quote(['promotion_mode'=>'coupon', 'user_coupon_id'=>7], $exclusive, true, 500, true);
            self::assertTrue($row['use_auto']);
            self::assertSame(1368, $row['final_amount']);
        }
    }
}
