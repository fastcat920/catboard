<?php

use App\Models\ReferralReward;
use App\Models\User;
use App\Services\ReferralProgramService;
use Illuminate\Database\Migrations\Migration;

class ReconcileReferralGrowth extends Migration
{
    // Each user's correction commits independently. If interrupted, Laravel
    // retries this migration. This correction only updates levels, never rewards.
    public $withinTransaction = false;

    public function up()
    {
        User::whereIn('id', ReferralReward::where('reward_type', 'effective_invite')
            ->where('status', 'granted')->select('user_id'))
            ->chunkById(100, function ($users) {
                foreach ($users as $user) {
                    app(ReferralProgramService::class)->reconcileGrowth((int)$user->id);
                }
            });
    }

    public function down()
    {
        // A deployment rollback should not downgrade corrected user levels.
    }
}
