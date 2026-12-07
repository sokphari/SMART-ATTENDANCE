<?php

namespace App\Modules\Students\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Student;
use App\Modules\Students\Requests\RequestStore;
use App\Modules\Students\Requests\RequestUpdate;
use App\Modules\Students\Resources\StudentResource;
use App\Modules\Students\Services\StudentServices;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class StudentController extends Controller
{
    public function __construct(private readonly StudentServices $students) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $students = $this->students->paginate(
            $request->only(['search', 'department_id', 'status', 'year_level', 'gender', 'per_page'])
        );

        return StudentResource::collection($students);
    }

    public function store(RequestStore $request): JsonResponse
    {
        try {
            $student = $this->students->create($request->validated());
        } catch (ValidationException $exception) {
            // Academic setup and duplicate-field failures are expected client
            // errors and must keep Laravel's normal JSON 422 response.
            throw $exception;
        } catch (Throwable $exception) {
            $requestId = $this->requestId($request);
            $request->headers->set('X-Request-ID', $requestId);

            // Do not log request payloads, emails, passwords, or student data.
            // The exception object preserves the server-side stack trace.
            Log::error('Admin student creation failed.', [
                'request_id' => $requestId,
                'admin_user_id' => $request->user()?->getAuthIdentifier(),
                'exception' => $exception,
            ]);
            // This controller converts the exception into its own JSON 500
            // response, so explicitly send it through Laravel's report hooks.
            report($exception);

            return response()->json([
                'message' => 'Student could not be created. Contact an administrator with the request ID.',
                'request_id' => $requestId,
            ], 500)->header('X-Request-ID', $requestId);
        }

        return (new StudentResource($student))->response()->setStatusCode(201);
    }

    private function requestId(Request $request): string
    {
        $requestId = (string) $request->header('X-Request-ID', '');

        return preg_match('/^[A-Za-z0-9._-]{8,80}$/', $requestId) === 1
            ? $requestId
            : (string) Str::uuid();
    }

    public function show(Student $student): StudentResource
    {
        $student->load(['user', 'department']);

        return new StudentResource($student);
    }

    public function update(RequestUpdate $request, Student $student): StudentResource
    {
        return new StudentResource(
            $this->students->update($student, $request->validated())
        );
    }

    public function destroy(Student $student): JsonResponse
    {
        $this->students->deactivate($student);

        return response()->json(null, 204);
    }
}
