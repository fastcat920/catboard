<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

class ClearMonthlyExpiryResetHolds extends Migration
{
    public function up()
    {
        $plans = DB::table('v2_plan')->where('reset_traffic_method', 1);
        if ((int)config('v2board.reset_traffic_method', 0) === 1) {
            $plans->orWhereNull('reset_traffic_method');
        }
        DB::table('v2_user')->whereIn('plan_id', $plans->select('id'))
            ->whereNotNull('traffic_reset_not_before')->update(['traffic_reset_not_before' => null]);
    }

    public function down()
    {
        // Do not recreate obsolete protection dates.
    }
}
