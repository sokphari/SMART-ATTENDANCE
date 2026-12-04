<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('demo_requests', function (Blueprint $table): void {
            $table->id();
            $table->string('school_name', 180);
            $table->string('contact_name', 160);
            $table->string('role', 100);
            $table->string('phone_or_telegram', 80);
            $table->unsignedInteger('student_count');
            $table->enum('status', ['new', 'contacted', 'converted', 'archived'])->default('new');
            $table->text('notes')->nullable();
            $table->timestampTz('created_at')->useCurrent();
            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('demo_requests');
    }
};
