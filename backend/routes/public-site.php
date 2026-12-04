<?php

use App\Modules\PublicSite\Controllers\DemoLeadController;
use App\Modules\PublicSite\Controllers\DemoRequestController;
use App\Modules\PublicSite\Controllers\PublicFeatureController;
use App\Modules\PublicSite\Controllers\PublicLandingController;
use App\Modules\PublicSite\Controllers\PublicPartnerController;
use App\Modules\PublicSite\Controllers\PublicSiteSettingsController;
use Illuminate\Support\Facades\Route;

Route::prefix('public')->middleware('throttle:60,1')->group(function (): void {
    Route::get('landing-config', [PublicLandingController::class, 'config']);
    Route::get('health', [PublicLandingController::class, 'health']);
    Route::get('partners/{partner}/logo', [PublicLandingController::class, 'partnerLogo']);
    Route::post('demo-requests', [DemoRequestController::class, 'store'])->middleware('throttle:5,1');
});

Route::middleware(['auth:sanctum', 'role:admin'])->prefix('admin/public-site')->group(function (): void {
    Route::get('settings', [PublicSiteSettingsController::class, 'index']);
    Route::put('settings', [PublicSiteSettingsController::class, 'update']);
    Route::post('partners/{partner}/logo', [PublicPartnerController::class, 'uploadLogo']);
    Route::apiResource('features', PublicFeatureController::class);
    Route::apiResource('partners', PublicPartnerController::class);
    Route::get('leads', [DemoLeadController::class, 'index']);
    Route::patch('leads/{lead}', [DemoLeadController::class, 'update']);
});
