<?php

namespace App\Modules\PublicSite\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\Department;
use App\Models\PublicFeature;
use App\Models\PublicPartner;
use App\Models\PublicSiteSetting;
use App\Models\Student;
use App\Models\Teacher;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class PublicLandingController extends Controller
{
    public function config(): JsonResponse
    {
        $settings = PublicSiteSetting::query()->get()->keyBy('key')->map(fn (PublicSiteSetting $setting): array => [
            'en' => $setting->value_en,
            'kh' => $setting->value_kh,
        ]);
        $showStatsSetting = $settings->get('show_live_stats', []);
        $showStats = filter_var($showStatsSetting['en'] ?? 'false', FILTER_VALIDATE_BOOLEAN);

        $liveStats = null;
        if ($showStats) {
            $liveStats = [
                'students' => Student::query()->count(),
                'teachers' => Teacher::query()->count(),
                'departments' => Department::query()->count(),
                'classrooms' => Classroom::query()->count(),
            ];
        }

        return response()->json([
            'data' => [
                'settings' => $settings,
                'features' => PublicFeature::query()->where('is_active', true)->orderBy('sort_order')->orderBy('id')->get(),
                'features_configured' => PublicFeature::query()->exists(),
                'partners' => PublicPartner::query()->where('is_active', true)->orderBy('sort_order')->orderBy('id')->get(),
                'live_stats' => $liveStats,
            ],
        ]);
    }

    public function health(): JsonResponse
    {
        try {
            DB::connection()->select('select 1');
        } catch (\Throwable $exception) {
            report($exception);

            return response()->json(['status' => 'degraded', 'timestamp' => now()->toIso8601String()]);
        }

        return response()->json(['status' => 'online', 'timestamp' => now()->toIso8601String()]);
    }

    public function partnerLogo(PublicPartner $partner)
    {
        $logo = $partner->logo_url;
        abort_unless($logo && str_starts_with($logo, '/storage/public-partners/'), 404);

        $path = substr($logo, strlen('/storage/'));
        abort_unless(Storage::disk('public')->exists($path), 404);

        return Storage::disk('public')->response($path, null, [
            'Cache-Control' => 'public, max-age=86400',
            'X-Content-Type-Options' => 'nosniff',
        ], 'inline');
    }
}
