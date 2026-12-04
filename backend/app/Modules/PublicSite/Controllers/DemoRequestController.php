<?php

namespace App\Modules\PublicSite\Controllers;

use App\Http\Controllers\Controller;
use App\Models\DemoRequest;
use App\Modules\PublicSite\Requests\StoreDemoRequest;
use Illuminate\Http\JsonResponse;

class DemoRequestController extends Controller
{
    public function store(StoreDemoRequest $request): JsonResponse
    {
        $lead = DemoRequest::query()->create($request->validated());

        return response()->json([
            'message' => 'Thank you. Your demo request has been received.',
            'data' => ['id' => $lead->id],
        ], 201);
    }
}
