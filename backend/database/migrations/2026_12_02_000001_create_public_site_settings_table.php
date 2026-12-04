<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('public_site_settings', function (Blueprint $table): void {
            $table->id();
            $table->enum('key', ['hero_badge', 'hero_title', 'hero_subtitle', 'show_live_stats', 'maintenance_mode'])->unique();
            $table->text('value_en')->nullable();
            $table->text('value_kh')->nullable();
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('public_site_settings');
    }
};
