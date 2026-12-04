<?php

namespace App\Modules\PublicSite\Controllers;

use App\Http\Controllers\Controller;
use App\Models\DemoRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DemoLeadController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = DemoRequest::query()->latest('created_at');
        if ($request->filled('status') && $request->input('status') !== 'all') {
            $query->where('status', $request->string('status')->toString());
        }
        return response()->json(['data' => $query->paginate(25)]);
    }

    public function update(Request $request, DemoRequest $lead): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', 'required', 'string', Rule::in(['new', 'contacted', 'converted', 'archived'])],
            'notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
        ]);
        $lead->update($validated);
        return response()->json(['data' => $lead->fresh()]);
    }
}
