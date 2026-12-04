<?php

namespace App\Modules\PublicSite\Controllers;

use App\Http\Controllers\Controller;
use App\Models\PublicFeature;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PublicFeatureController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => PublicFeature::query()->orderBy('sort_order')->orderBy('id')->paginate(50)]);
    }

    public function store(Request $request): JsonResponse
    {
        $feature = PublicFeature::query()->create($this->validated($request));
        return response()->json(['data' => $feature], 201);
    }

    public function show(PublicFeature $feature): JsonResponse
    {
        return response()->json(['data' => $feature]);
    }

    public function update(Request $request, PublicFeature $feature): JsonResponse
    {
        $feature->update($this->validated($request, true));
        return response()->json(['data' => $feature->refresh()]);
    }

    public function destroy(PublicFeature $feature): JsonResponse
    {
        $feature->delete();
        return response()->json([], 204);
    }

    private function validated(Request $request, bool $sometimes = false): array
    {
        $required = $sometimes ? 'sometimes' : 'required';
        return $request->validate([
            'icon' => [$required, 'string', 'max:80', 'regex:/^[a-zA-Z0-9_-]+$/'],
            'title_en' => [$required, 'string', 'max:160'],
            'title_kh' => [$required, 'string', 'max:160'],
            'description_en' => [$required, 'string', 'max:2000'],
            'description_kh' => [$required, 'string', 'max:2000'],
            'badge_en' => ['sometimes', 'nullable', 'string', 'max:100'],
            'badge_kh' => ['sometimes', 'nullable', 'string', 'max:100'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
    }
}
