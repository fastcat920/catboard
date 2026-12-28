<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasColumn('v2_user', 'avatar_path')) {
            Schema::table('v2_user', fn (Blueprint $table) => $table->string('avatar_path', 64)->nullable());
        }
    }

    public function down(): void
    {
        Schema::table('v2_user', fn (Blueprint $table) => $table->dropColumn('avatar_path'));
    }
};
