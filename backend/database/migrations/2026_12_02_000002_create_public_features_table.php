<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('public_features', function (Blueprint $table): void {
            $table->id();
            $table->string('icon', 80);
            $table->string('title_en', 160);
            $table->string('title_kh', 160);
            $table->text('description_en');
            $table->text('description_kh');
            $table->string('badge_en', 100)->nullable();
            $table->string('badge_kh', 100)->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestampsTz();
            $table->index(['is_active', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('public_features');
    }
};
