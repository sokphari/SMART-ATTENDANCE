<?php

namespace App\Modules\PublicSite\Controllers;

use App\Http\Controllers\Controller;
use App\Models\PublicPartner;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class PublicPartnerController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => PublicPartner::query()->orderBy('sort_order')->orderBy('id')->paginate(50)]);
    }

    public function store(Request $request): JsonResponse
    {
        $partner = PublicPartner::query()->create($this->validated($request));
        return response()->json(['data' => $partner], 201);
    }

    public function show(PublicPartner $partner): JsonResponse
    {
        return response()->json(['data' => $partner]);
    }

    public function update(Request $request, PublicPartner $partner): JsonResponse
    {
        $data = $this->validated($request, true);
        $oldLogo = $partner->logo_url;
        $partner->update($data);
        if ($oldLogo && $oldLogo !== $partner->logo_url && str_starts_with($oldLogo, '/storage/public-partners/')) {
            Storage::disk('public')->delete(substr($oldLogo, strlen('/storage/')));
        }
        return response()->json(['data' => $partner->refresh()]);
    }

    public function uploadLogo(Request $request, PublicPartner $partner): JsonResponse
    {
        $validated = $request->validate([
            'logo' => ['required', 'image', 'mimes:png,jpg,jpeg,webp', 'max:3072'],
        ]);
        $oldLogo = $partner->logo_url;
        $partner->logo_url = '/storage/'.$validated['logo']->store('public-partners', 'public');
        $partner->save();
        if ($oldLogo && str_starts_with($oldLogo, '/storage/public-partners/')) {
            Storage::disk('public')->delete(substr($oldLogo, strlen('/storage/')));
        }
        return response()->json(['data' => $partner->refresh()]);
    }

    public function destroy(PublicPartner $partner): JsonResponse
    {
        if ($partner->logo_url && str_starts_with($partner->logo_url, '/storage/public-partners/')) {
            Storage::disk('public')->delete(substr($partner->logo_url, strlen('/storage/')));
        }
        $partner->delete();
        return response()->json([], 204);
    }

    private function validated(Request $request, bool $sometimes = false): array
    {
        $required = $sometimes ? 'sometimes' : 'required';
        $data = $request->validate([
            'name' => [$required, 'string', 'max:160'],
            'logo_url' => ['sometimes', 'nullable', 'string', 'max:2048', 'regex:/^(https?:\/\/|\/storage\/)[^\s]+$/i'],
            'logo' => ['sometimes', 'nullable', 'image', 'mimes:png,jpg,jpeg,webp', 'max:3072'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if ($request->hasFile('logo')) {
            $data['logo_url'] = '/storage/'.$request->file('logo')->store('public-partners', 'public');
        } else {
            unset($data['logo']);
        }

        return $data;
    }
}
