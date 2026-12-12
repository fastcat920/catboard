<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class AddReferralQueryIndexes extends Migration
{
    private const INDEXES = [
        ['v2_referral_reward', 'referral_type_status_created_idx', ['reward_type', 'status', 'created_at']],
        ['v2_referral_reward', 'referral_order_status_idx', ['order_id', 'status']],
        ['v2_user', 'referral_user_inviter_idx', ['invite_user_id']],
        ['v2_order', 'referral_order_status_inviter_idx', ['status', 'invite_user_id']],
    ];

    public function up()
    {
        foreach (self::INDEXES as [$tableName, $indexName, $columns]) {
            if (!Schema::hasTable($tableName) || Schema::hasIndex($tableName, $indexName)) continue;
            Schema::table($tableName, function (Blueprint $table) use ($columns, $indexName) {
                $table->index($columns, $indexName);
            });
        }
    }

    public function down()
    {
        foreach (array_reverse(self::INDEXES) as [$tableName, $indexName]) {
            if (!Schema::hasTable($tableName) || !Schema::hasIndex($tableName, $indexName)) continue;
            Schema::table($tableName, function (Blueprint $table) use ($indexName) {
                $table->dropIndex($indexName);
            });
        }
    }
}
