<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Enums\AccountStatus;
use App\Enums\UserRole;
use App\Models\Department;
use App\Models\AcademicYear;
use App\Models\ClassSection;
use App\Models\Course;
use App\Models\Semester;
use App\Models\Student;
use App\Models\User;
use App\Modules\Students\Services\StudentClassAllocationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Laravel\Sanctum\Sanctum;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class StudentApiTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): User
    {
        $admin = User::factory()->admin()->create();

        Sanctum::actingAs($admin);

        return $admin;
    }

    public function test_guest_cannot_list_students(): void
    {
        $this->getJson('/api/v1/admin/students')->assertUnauthorized();
    }

    public function test_non_admin_cannot_list_students(): void
    {
        $student = Student::factory()->create();
        Sanctum::actingAs($student->user);

        $this->getJson('/api/v1/admin/students')->assertForbidden();
    }

    public function test_admin_can_list_students(): void
    {
        $this->actingAsAdmin();
        Student::factory()->create();

        $this->getJson('/api/v1/admin/students')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [[
                    'id',
                    'user_id',
                    'user' => ['id', 'name', 'email', 'role', 'status'],
                    'department_id',
                    'department' => ['id', 'name', 'code'],
                    'student_code',
                    'year_level',
                    'phone',
                ]],
                'links',
                'meta',
            ]);
    }

    public function test_admin_can_create_student_with_user_in_one_transaction(): void
    {
        $this->actingAsAdmin();
        $department = Department::factory()->create();
        $year = AcademicYear::factory()->active()->create();
        $semester = Semester::factory()->create(['academic_year_id' => $year->id, 'status' => 'active']);
        $course = Course::factory()->create(['department_id' => $department->id]);
        ClassSection::factory()->create(['course_id' => $course->id, 'semester_id' => $semester->id, 'capacity' => 20]);

        $this->postJson('/api/v1/admin/students', [
            'name' => 'Sok Dara',
            'email' => 'dara@example.com',
            'password' => 'secret-password',
            'department_id' => $department->id,
            'student_code' => 'stu-1001',
            'year_level' => 2,
            'phone' => '012345678',
            'role' => UserRole::Admin->value,
        ])->assertCreated()
            ->assertJsonPath('data.student_code', 'STU-1001')
            ->assertJsonPath('data.year_level', 2)
            ->assertJsonPath('data.user.email', 'dara@example.com')
            ->assertJsonPath('data.user.role', UserRole::Student->value)
            ->assertJsonPath('data.department.id', $department->id);

        $this->assertDatabaseHas('users', [
            'email' => 'dara@example.com',
            'role' => UserRole::Student->value,
            'status' => AccountStatus::Active->value,
        ]);
        $this->assertDatabaseHas('students', [
            'student_code' => 'STU-1001',
            'department_id' => $department->id,
        ]);
        $this->assertDatabaseHas('enrollments', ['student_id' => Student::query()->where('student_code', 'STU-1001')->value('id'), 'status' => 'enrolled']);
    }

    public function test_create_student_validates_duplicate_email(): void
    {
        $this->actingAsAdmin();
        $department = Department::factory()->create();
        User::factory()->create(['email' => 'dara@example.com']);

        $this->postJson('/api/v1/admin/students', [
            'name' => 'Sok Dara',
            'email' => 'dara@example.com',
            'password' => 'secret-password',
            'department_id' => $department->id,
            'student_code' => 'STU-1001',
            'year_level' => 2,
        ])->assertStatus(422)->assertJsonValidationErrors('email');
    }

    public function test_active_student_without_academic_setup_returns_422_without_orphan_records(): void
    {
        $this->actingAsAdmin();
        $department = Department::factory()->create();

        $this->postJson('/api/v1/admin/students', [
            'name' => 'Test Student',
            'email' => 'no-term@example.edu',
            'password' => 'secret-password',
            'department_id' => $department->id,
            'year_level' => 1,
            'gender' => 'female',
            'status' => 'active',
        ])->assertUnprocessable()->assertJsonValidationErrors('academic_period');

        $this->assertDatabaseMissing('users', ['email' => 'no-term@example.edu']);
        $this->assertSame(0, Student::query()->count());
    }

    public function test_unexpected_allocation_failure_is_logged_and_rolls_back_student_creation(): void
    {
        $admin = $this->actingAsAdmin();
        $department = Department::factory()->create();
        $year = AcademicYear::factory()->active()->create();
        $semester = Semester::factory()->create(['academic_year_id' => $year->id, 'status' => 'active']);
        $course = Course::factory()->create(['department_id' => $department->id]);
        ClassSection::factory()->create(['course_id' => $course->id, 'semester_id' => $semester->id]);

        $allocation = Mockery::mock(StudentClassAllocationService::class);
        $allocation->shouldReceive('allocate')->once()->andThrow(new RuntimeException('Simulated allocation failure.'));
        $this->app->instance(StudentClassAllocationService::class, $allocation);
        config([
            'services.telegram_error_alerts.enabled' => true,
            'services.telegram_error_alerts.bot_token' => 'student-test-token',
            'services.telegram_error_alerts.chat_id' => '-100123456789',
            'services.telegram_error_alerts.cooldown' => 300,
            'services.telegram_error_alerts.global_limit_per_minute' => 20,
        ]);
        Cache::flush();
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true], 200)]);
        Log::spy();

        $this->postJson('/api/v1/admin/students', [
            'name' => 'Rollback Student',
            'email' => 'rollback@example.edu',
            'password' => 'secret-password',
            'department_id' => $department->id,
            'year_level' => 1,
            'gender' => 'male',
            'status' => 'active',
        ], ['X-Request-ID' => 'test-student-create-001'])
            ->assertStatus(500)
            ->assertJsonPath('request_id', 'test-student-create-001')
            ->assertHeader('X-Request-ID', 'test-student-create-001');

        Log::shouldHaveReceived('error')->once()->withArgs(function (string $message, array $context) use ($admin): bool {
            return $message === 'Admin student creation failed.'
                && ($context['request_id'] ?? null) === 'test-student-create-001'
                && ($context['admin_user_id'] ?? null) === $admin->id
                && ($context['exception'] ?? null) instanceof RuntimeException;
        });

        Http::assertSentCount(1);
        Http::assertSent(function ($request): bool {
            $text = (string) $request['text'];

            return str_contains($text, '/api/v1/admin/students')
                && str_contains($text, 'Request ID: test-student-create-001')
                && ! str_contains($text, 'rollback@example.edu')
                && ! str_contains($text, 'Simulated allocation failure.');
        });

        $this->assertDatabaseMissing('users', ['email' => 'rollback@example.edu']);
        $this->assertSame(0, Student::query()->count());
        $this->assertSame(0, \App\Models\Enrollment::query()->count());
    }

    public function test_create_student_validates_duplicate_code(): void
    {
        $this->actingAsAdmin();
        $department = Department::factory()->create();
        Student::factory()->create(['student_code' => 'STU-1001']);

        $this->postJson('/api/v1/admin/students', [
            'name' => 'Sok Dara',
            'email' => 'dara@example.com',
            'password' => 'secret-password',
            'department_id' => $department->id,
            'student_code' => 'STU-1001',
            'year_level' => 2,
        ])->assertStatus(422)->assertJsonValidationErrors('student_code');
    }

    public function test_create_student_validates_department_and_year_level(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/v1/admin/students', [
            'name' => 'Sok Dara',
            'email' => 'dara@example.com',
            'password' => 'secret-password',
            'department_id' => 99999,
            'student_code' => 'STU-1001',
            'year_level' => 11,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['department_id', 'year_level']);
    }

    public function test_admin_can_show_student(): void
    {
        $this->actingAsAdmin();
        $student = Student::factory()->create();

        $this->getJson("/api/v1/admin/students/{$student->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $student->id);
    }

    public function test_admin_can_update_student(): void
    {
        $this->actingAsAdmin();
        $student = Student::factory()->create(['year_level' => 1]);
        $department = Department::factory()->create();

        $this->patchJson("/api/v1/admin/students/{$student->id}", [
            'name' => 'Updated Student',
            'year_level' => 3,
            'department_id' => $department->id,
        ])->assertOk()
            ->assertJsonPath('data.year_level', 3)
            ->assertJsonPath('data.user.name', 'Updated Student')
            ->assertJsonPath('data.department.id', $department->id);
    }

    public function test_admin_can_deactivate_student(): void
    {
        $this->actingAsAdmin();
        $student = Student::factory()->create();

        $this->deleteJson("/api/v1/admin/students/{$student->id}")
            ->assertNoContent();

        $this->assertDatabaseHas('users', [
            'id' => $student->user_id,
            'status' => AccountStatus::Inactive->value,
        ]);
        $this->assertDatabaseHas('students', ['id' => $student->id]);
    }

    public function test_admin_can_filter_students(): void
    {
        $this->actingAsAdmin();
        $department = Department::factory()->create();
        Student::factory()->create([
            'department_id' => $department->id,
            'year_level' => 2,
            'student_code' => 'STU-2001',
        ]);
        Student::factory()->create(['year_level' => 3, 'student_code' => 'STU-3001']);

        $this->getJson("/api/v1/admin/students?department_id={$department->id}&year_level=2&search=STU-2001")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.student_code', 'STU-2001');
    }
}
