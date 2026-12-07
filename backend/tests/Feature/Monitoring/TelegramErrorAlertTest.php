<?php

namespace Tests\Feature\Monitoring;

use App\Services\Monitoring\TelegramErrorAlertService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Tests\TestCase;

class TelegramErrorAlertTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.telegram_error_alerts.enabled' => true,
            'services.telegram_error_alerts.bot_token' => 'test-token-never-display',
            'services.telegram_error_alerts.chat_id' => '-100123456789',
            'services.telegram_error_alerts.min_level' => 'error',
            'services.telegram_error_alerts.cooldown' => 300,
            'services.telegram_error_alerts.timeout' => 3,
            'services.telegram_error_alerts.global_limit_per_minute' => 20,
            'services.telegram_attendance.bot_token' => null,
            'services.telegram_attendance.chat_id' => null,
        ]);

        Cache::flush();
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true], 200)]);
    }

    public function test_sends_safe_alert_with_dynamic_request_context(): void
    {
        $request = Request::create('/api/v1/admin/students', 'POST');
        $request->headers->set('X-Request-ID', 'request-12345678');

        app(TelegramErrorAlertService::class)->notify(
            new RuntimeException('Sensitive student record details.'),
            $request,
        );

        Http::assertSent(function ($request): bool {
            $text = (string) $request['text'];

            return str_contains($request->url(), 'sendMessage')
                && str_contains($text, 'POST')
                && str_contains($text, '/api/v1/admin/students')
                && str_contains($text, 'Request ID: request-12345678')
                && str_contains($text, 'Unexpected application error')
                && ! str_contains($text, 'Sensitive student record details')
                && ! str_contains($text, 'test-token-never-display');
        });
    }

    public function test_disabled_alerts_do_not_send(): void
    {
        config(['services.telegram_error_alerts.enabled' => false]);

        app(TelegramErrorAlertService::class)->notify(new RuntimeException('Failure'));

        Http::assertNothingSent();
    }

    public function test_missing_credentials_do_not_send_or_throw(): void
    {
        config([
            'services.telegram_error_alerts.bot_token' => null,
            'services.telegram_error_alerts.chat_id' => null,
        ]);

        app(TelegramErrorAlertService::class)->notify(new RuntimeException('Failure'));

        Http::assertNothingSent();
    }

    public function test_existing_attendance_bot_configuration_is_reused_when_error_bot_is_not_set(): void
    {
        config([
            'services.telegram_error_alerts.bot_token' => null,
            'services.telegram_error_alerts.chat_id' => null,
            'services.telegram_attendance.bot_token' => 'attendance-test-token',
            'services.telegram_attendance.chat_id' => '-100987654321',
        ]);

        app(TelegramErrorAlertService::class)->notify(new RuntimeException('Failure'));

        Http::assertSent(fn ($request): bool => str_contains($request->url(), 'attendance-test-token')
            && $request['chat_id'] === '-100987654321');
    }

    public function test_repeated_fingerprint_is_suppressed_during_cooldown(): void
    {
        $service = app(TelegramErrorAlertService::class);
        $exception = new RuntimeException('Same failure.');
        $request = Request::create('/api/v1/admin/students', 'POST');

        $service->notify($exception, $request, 'request-12345678');
        $service->notify($exception, $request, 'request-12345678');

        Http::assertSentCount(1);
    }

    public function test_global_rate_limit_caps_different_errors_per_minute(): void
    {
        config(['services.telegram_error_alerts.global_limit_per_minute' => 1]);
        $service = app(TelegramErrorAlertService::class);
        $createException = static fn (string $message) => new RuntimeException($message);

        $service->notify($createException('Failure one.'));
        $service->notify($createException('Failure two.'));

        Http::assertSentCount(1);
    }

    public function test_database_alert_includes_only_sqlstate_and_safe_description(): void
    {
        $previous = new \PDOException('SQLSTATE[08006]: connection failure for private@example.com');
        $exception = new \Illuminate\Database\QueryException(
            'pgsql',
            'select * from users where email = ?',
            ['private@example.com'],
            $previous,
        );

        app(TelegramErrorAlertService::class)->notify($exception);

        Http::assertSent(function ($request): bool {
            $text = (string) $request['text'];

            return str_contains($text, 'SQLSTATE: 08006')
                && str_contains($text, 'Database connection or query failed')
                && ! str_contains($text, 'private@example.com')
                && ! str_contains($text, 'select * from users')
                && ! str_contains($text, 'connection failure');
        });
    }

    public function test_telegram_network_failure_does_not_escape_monitoring_service(): void
    {
        Http::fake(fn () => throw new \Illuminate\Http\Client\ConnectionException('Telegram unavailable.'));

        app(TelegramErrorAlertService::class)->notify(new RuntimeException('Original failure.'));

        Http::assertNothingSent();
    }

    public function test_telegram_api_failure_does_not_change_an_application_response(): void
    {
        config(['app.debug' => false]);
        Http::fake(fn () => throw new \Illuminate\Http\Client\ConnectionException('Telegram unavailable.'));
        Route::get('/_test/telegram-monitoring-response', static fn () => response()->json(['ok' => false], 500));

        $this->getJson('/_test/telegram-monitoring-response')->assertInternalServerError();
    }

    public function test_validation_and_not_found_errors_are_ignored(): void
    {
        $service = app(TelegramErrorAlertService::class);

        $service->notify(ValidationException::withMessages(['email' => ['Invalid email.']]));
        $service->notify(new \Symfony\Component\HttpKernel\Exception\NotFoundHttpException());

        Http::assertNothingSent();
    }

    public function test_central_exception_reporting_sends_alert_without_changing_api_500_response(): void
    {
        config(['app.debug' => false]);
        Route::get('/_test/telegram-monitoring-error', static function () {
            throw new RuntimeException('A private exception detail.');
        });

        $this->getJson('/_test/telegram-monitoring-error')
            ->assertInternalServerError()
            ->assertJsonMissing(['message' => 'A private exception detail.']);

        Http::assertSent(function ($request): bool {
            return str_contains((string) $request['text'], '/_test/telegram-monitoring-error');
        });
    }

    public function test_rendered_http_500_is_alerted_even_when_laravel_would_not_report_it(): void
    {
        config(['app.debug' => false]);
        Route::get('/_test/telegram-monitoring-http-500', static function () {
            abort(500);
        });

        $this->getJson('/_test/telegram-monitoring-http-500')->assertInternalServerError();

        Http::assertSent(function ($request): bool {
            $text = (string) $request['text'];

            return str_contains($text, 'Status: 500')
                && str_contains($text, '/_test/telegram-monitoring-http-500');
        });
    }

    public function test_plain_http_500_response_without_an_exception_is_alerted(): void
    {
        Route::get('/_test/telegram-monitoring-plain-500', static fn () => response()->json(['message' => 'failed'], 500));

        $this->getJson('/_test/telegram-monitoring-plain-500')->assertInternalServerError();

        Http::assertSent(fn ($request): bool => str_contains((string) $request['text'], '/_test/telegram-monitoring-plain-500')
            && str_contains((string) $request['text'], 'Status: 500'));
    }

    public function test_reporting_and_response_monitoring_do_not_send_duplicate_alerts(): void
    {
        Route::get('/_test/telegram-monitoring-duplicate', static function () {
            try {
                throw new RuntimeException('Sensitive create failure for private@example.edu.');
            } catch (RuntimeException $exception) {
                // Mirrors a controller converting a caught failure to JSON.
                report($exception);
            }

            return response()->json(['message' => 'failed'], 500);
        });

        $this->getJson('/_test/telegram-monitoring-duplicate')->assertInternalServerError();

        Http::assertSentCount(1);
        Http::assertSent(function ($request): bool {
            $text = (string) $request['text'];

            return str_contains($text, '/_test/telegram-monitoring-duplicate')
                && ! str_contains($text, 'private@example.edu')
                && ! str_contains($text, 'Sensitive create failure');
        });
    }

    public function test_plain_http_422_response_is_not_alerted(): void
    {
        Route::get('/_test/telegram-monitoring-422', static fn () => response()->json(['message' => 'invalid'], 422));

        $this->getJson('/_test/telegram-monitoring-422')->assertUnprocessable();

        Http::assertNothingSent();
    }

    public function test_artisan_test_command_sends_synthetic_alert_without_database_access(): void
    {
        $this->artisan('monitoring:test-telegram')
            ->expectsOutput('Telegram monitoring test delivered. The message contains no application or student data.')
            ->assertExitCode(0);

        Http::assertSent(function ($request): bool {
            return str_contains((string) $request['text'], 'TELEGRAM MONITORING TEST');
        });
    }

    public function test_artisan_exception_command_uses_centralized_reporting(): void
    {
        $this->artisan('monitoring:test-exception')
            ->expectsOutput('Synthetic exception passed to Laravel reporting. Verify the Telegram alert and server logs.')
            ->assertExitCode(0);

        Http::assertSent(function ($request): bool {
            $text = (string) $request['text'];

            return str_contains($text, 'Background / Scheduled Task')
                && str_contains($text, 'Status: 500')
                && ! str_contains($text, 'Synthetic centralized monitoring test exception.');
        });
    }
}
