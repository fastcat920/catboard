<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ImproveCouponDistributionQueue extends Migration
{
    public function up()
    {
        DB::statement("ALTER TABLE `v2_coupon_distribution_task` MODIFY `status` ENUM('pending','running','completed','partial','failed','cancelled') NOT NULL DEFAULT 'pending'");
        Schema::table('v2_coupon_distribution_task', function (Blueprint $table) {
            if (!Schema::hasColumn('v2_coupon_distribution_task', 'processed_count')) {
                $table->unsignedInteger('processed_count')->default(0)->after('estimated_count');
            }
            if (!Schema::hasColumn('v2_coupon_distribution_task', 'current_cursor')) {
                $table->unsignedInteger('current_cursor')->default(0)->after('failed_count');
            }
            if (!Schema::hasColumn('v2_coupon_distribution_task', 'total_batches')) {
                $table->unsignedInteger('total_batches')->default(0)->after('current_cursor');
            }
            if (!Schema::hasColumn('v2_coupon_distribution_task', 'completed_batches')) {
                $table->unsignedInteger('completed_batches')->default(0)->after('total_batches');
            }
            if (!Schema::hasColumn('v2_coupon_distribution_task', 'attempts')) {
                $table->unsignedSmallInteger('attempts')->default(0)->after('completed_batches');
            }
            if (!Schema::hasColumn('v2_coupon_distribution_task', 'failed_user_ids')) {
                $table->longText('failed_user_ids')->nullable()->after('attempts');
            }
            if (!Schema::hasColumn('v2_coupon_distribution_task', 'last_error')) {
                $table->text('last_error')->nullable()->after('failed_user_ids');
            }
            if (!Schema::hasColumn('v2_coupon_distribution_task', 'queued_at')) {
                $table->unsignedInteger('queued_at')->nullable()->after('last_error');
            }
            if (!Schema::hasColumn('v2_coupon_distribution_task', 'heartbeat_at')) {
                $table->unsignedInteger('heartbeat_at')->nullable()->index()->after('queued_at');
            }
        });
    }

    public function down()
    {
        DB::table('v2_coupon_distribution_task')->where('status', 'failed')->update(['status' => 'partial']);
        Schema::table('v2_coupon_distribution_task', function (Blueprint $table) {
            $table->dropIndex(['heartbeat_at']);
            $table->dropColumn(['processed_count','current_cursor','total_batches','completed_batches','attempts','failed_user_ids','last_error','queued_at','heartbeat_at']);
        });
        DB::statement("ALTER TABLE `v2_coupon_distribution_task` MODIFY `status` ENUM('pending','running','completed','partial','cancelled') NOT NULL DEFAULT 'pending'");
    }
}
