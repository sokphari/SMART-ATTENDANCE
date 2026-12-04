<?php

namespace App\Modules\PublicSite\Controllers;

use App\Http\Controllers\Controller;
use App\Models\PublicSiteSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PublicSiteSettingsController extends Controller
{
    private const KEYS = ['hero_badge', 'hero_title', 'hero_subtitle', 'show_live_stats', 'maintenance_mode'];

    public function index(): JsonResponse
    {
        return response()->json(['data' => $this->allSettings()]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'settings' => ['required', 'array', 'min:1'],
            'settings.*.key' => ['required', 'string', 'distinct', Rule::in(self::KEYS)],
            'settings.*.value_en' => ['nullable', 'string', 'max:5000'],
            'settings.*.value_kh' => ['nullable', 'string', 'max:5000'],
        ]);

        foreach ($validated['settings'] as $setting) {
            PublicSiteSetting::query()->updateOrCreate(
                ['key' => $setting['key']],
                ['value_en' => $setting['value_en'] ?? null, 'value_kh' => $setting['value_kh'] ?? null],
            );
        }

        return response()->json(['data' => $this->allSettings()]);
    }

    private function allSettings(): array
    {
        return PublicSiteSetting::query()->orderBy('key')->get()->map(fn (PublicSiteSetting $setting): array => [
            'key' => $setting->key,
            'value_en' => $setting->value_en,
            'value_kh' => $setting->value_kh,
        ])->all();
    }
}
