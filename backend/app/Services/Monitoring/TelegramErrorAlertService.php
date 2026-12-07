<?php

namespace App\Services\Monitoring;

use Illuminate\Auth\AuthenticationException;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\ConnectionException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\QueryException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use PDOException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class TelegramErrorAlertService
{
    public const REQUEST_ALERT_ATTRIBUTE = 'telegram_error_alert_notified';

    /** @var array<string, int> In-process fallback when the configured cache is unavailable. */
    private static array $fallbackWindows = [];
    private static array $fallbackCounts = [];

    public function notify(Throwable $exception, ?Request $request = null, ?string $requestId = null): void
    {
        try {
            $this->notifySafely($exception, $request, $requestId);
        } catch (Throwable) {
            // Monitoring must never replace or interrupt the original failure.
        }
    }

    private function notifySafely(Throwable $exception, ?Request $request, ?string $requestId): void
    {
        if (! $this->isEnabled() || ! $this->isAlertable($exception)) {
            return;
        }

        [$token, $chatId] = $this->credentials();
        if ($token === null || $chatId === null) {
            return;
        }

        $request ??= $this->currentRequest();
        if ($request?->attributes->get(self::REQUEST_ALERT_ATTRIBUTE) === true) {
            return;
        }

        $requestId = $this->normalizeRequestId($requestId ?? $request?->header('X-Request-ID'));
        $message = $this->formatException($exception, $request, $requestId);
        $fingerprint = hash('sha256', implode('|', [
            get_class($exception),
            $exception->getFile(),
            (string) $exception->getLine(),
            $request?->route()?->uri() ?? 'console',
            $exception->getMessage(),
        ]));

        if (! $this->claimAlertSlot($fingerprint)) {
            return;
        }

        $request?->attributes->set(self::REQUEST_ALERT_ATTRIBUTE, true);

        // Send before returning the response. This also covers controllers
        // that catch an exception and return their own HTTP 500 response.
        $this->deliver($token, $chatId, $message, $fingerprint, $requestId);
    }

    /** Send a deliberately synthetic alert for the private Artisan test command. */
    public function sendTestAlert(): bool
    {
        try {
            return $this->sendTestAlertSafely();
        } catch (Throwable) {
            return false;
        }
    }

    private function sendTestAlertSafely(): bool
    {
        if (! $this->isEnabled()) {
            return false;
        }

        [$token, $chatId] = $this->credentials();
        if ($token === null || $chatId === null) {
            return false;
        }

        $text = implode("\n", [
            '🧪 TELEGRAM MONITORING TEST',
            '🏷 Application: '.$this->label(config('app.name', 'Smart Attendance'), 80),
            '🌐 Environment: '.$this->label(app()->environment(), 40),
            '🆔 Request ID: '.$this->normalizeRequestId(null),
            '🕐 Time: '.now('Asia/Phnom_Penh')->format('Y-m-d H:i:s T'),
            'This is a test message. No application data was read or changed.',
        ]);

        [$delivered] = $this->send($token, $chatId, $text);

        return $delivered;
    }

    public function isEnabled(): bool
    {
        return filter_var(config('services.telegram_error_alerts.enabled', false), FILTER_VALIDATE_BOOLEAN);
    }

    public function hasCredentials(): bool
    {
        [$token, $chatId] = $this->credentials();

        return $token !== null && $chatId !== null;
    }

    private function isAlertable(Throwable $exception): bool
    {
        if ($exception instanceof ValidationException
            || $exception instanceof AuthenticationException
            || $exception instanceof AuthorizationException
            || $exception instanceof ModelNotFoundException
        ) {
            return false;
        }

        if ($exception instanceof HttpExceptionInterface && $exception->getStatusCode() < 500) {
            return false;
        }

        if ($exception instanceof HttpResponseException && $exception->getResponse()->getStatusCode() < 500) {
            return false;
        }

        $levels = [
            'debug' => 100,
            'info' => 200,
            'notice' => 250,
            'warning' => 300,
            'error' => 400,
            'critical' => 500,
            'alert' => 550,
            'emergency' => 600,
        ];
        $minimum = strtolower((string) config('services.telegram_error_alerts.min_level', 'error'));
        $minimumLevel = $levels[$minimum] ?? $levels['error'];

        // Unexpected exceptions and all 5xx exceptions are treated as critical.
        return 500 >= $minimumLevel;
    }

    /** @return array{0: ?string, 1: ?string} */
    private function credentials(): array
    {
        $errorToken = config('services.telegram_error_alerts.bot_token');
        $errorChatId = config('services.telegram_error_alerts.chat_id');
        $attendanceToken = config('services.telegram_attendance.bot_token');
        $attendanceChatId = config('services.telegram_attendance.chat_id');

        $errorToken = is_string($errorToken) ? trim($errorToken) : '';
        $errorChatId = is_scalar($errorChatId) ? trim((string) $errorChatId) : '';
        $attendanceToken = is_string($attendanceToken) ? trim($attendanceToken) : '';
        $attendanceChatId = is_scalar($attendanceChatId) ? trim((string) $attendanceChatId) : '';

        // Keep each bot paired with its intended destination; do not mix a
        // partially configured dedicated bot with the attendance destination.
        [$token, $chatId] = $errorToken !== '' && $errorChatId !== ''
            ? [$errorToken, $errorChatId]
            : [$attendanceToken, $attendanceChatId];

        return [$token !== '' ? $token : null, $chatId !== '' ? $chatId : null];
    }

    private function formatException(Throwable $exception, ?Request $request, string $requestId): string
    {
        $status = $exception instanceof HttpExceptionInterface ? $exception->getStatusCode() : 500;
        $statusLabel = Response::$statusTexts[$status] ?? 'Internal Server Error';
        $class = class_basename($exception);
        $sqlState = $this->sqlState($exception);
        $isDatabaseError = $exception instanceof QueryException
            || $exception instanceof PDOException
            || $exception instanceof ConnectionException;
        $safeDescription = $isDatabaseError
            ? 'Database connection or query failed; inspect the server log using the request ID.'
            : 'Unexpected application error; inspect the server log using the request ID.';

        $route = $request?->route();
        $endpoint = $route?->uri() ?? ($request?->path() ?: 'CLI');
        $endpoint = '/'.ltrim($this->label($endpoint, 160), '/');
        $method = $request?->method() ?? 'CLI';
        $module = $this->moduleName($route?->getActionName());
        $file = basename($exception->getFile());

        $lines = [
            '🚨 PRODUCTION ERROR ALERT',
            '🔴 Severity: CRITICAL',
            '🏷 Application: '.$this->label(config('app.name', 'Smart Attendance'), 80),
            '🌐 Environment: '.$this->label(app()->environment(), 40),
            '📦 Module: '.$module,
            '',
            '📡 Method: '.$method,
            '🔗 Endpoint: '.$endpoint,
            '❌ Status: '.$status.' '.$statusLabel,
            '',
            '⚠️ Exception: '.$this->label($class, 100),
            '📝 Error: '.$safeDescription,
        ];

        if ($sqlState !== null) {
            $lines[] = '🔍 SQLSTATE: '.$sqlState;
        }

        $lines[] = '📁 File: '.$this->label($file, 100);
        $lines[] = '📍 Line: '.$exception->getLine();
        $lines[] = '🆔 Request ID: '.$requestId;
        $lines[] = '🕐 Time: '.now('Asia/Phnom_Penh')->format('Y-m-d H:i:s T');
        $lines[] = '';
        $lines[] = 'Please investigate the production logs.';

        return implode("\n", $lines);
    }

    private function sqlState(Throwable $exception): ?string
    {
        if (preg_match('/SQLSTATE\[([A-Z0-9]{5})\]/i', $exception->getMessage(), $matches) === 1) {
            return strtoupper($matches[1]);
        }

        if ($exception instanceof PDOException && is_array($exception->errorInfo ?? null)) {
            $state = $exception->errorInfo[0] ?? null;
            if (is_string($state) && preg_match('/^[A-Z0-9]{5}$/i', $state) === 1) {
                return strtoupper($state);
            }
        }

        return null;
    }

    private function moduleName(?string $action): string
    {
        if (is_string($action) && preg_match('/\\\\Modules\\\\([^\\\\]+)\\\\Controllers\\\\/', $action, $matches) === 1) {
            return $this->label(Str::headline($matches[1]), 80);
        }

        return app()->runningInConsole() ? 'Background / Scheduled Task' : 'Application';
    }

    private function currentRequest(): ?Request
    {
        if (! app()->bound('request')) {
            return null;
        }

        $request = app('request');

        return $request instanceof Request ? $request : null;
    }

    private function normalizeRequestId(?string $requestId): string
    {
        return is_string($requestId) && preg_match('/^[A-Za-z0-9._-]{8,80}$/', $requestId) === 1
            ? $requestId
            : (string) Str::uuid();
    }

    private function label(string $value, int $limit): string
    {
        $value = preg_replace('/[\x00-\x1F\x7F]/u', ' ', $value) ?? '';

        return Str::limit(trim($value), $limit, '…');
    }

    private function claimAlertSlot(string $fingerprint): bool
    {
        $cooldown = max(1, (int) config('services.telegram_error_alerts.cooldown', 300));
        $limit = max(1, (int) config('services.telegram_error_alerts.global_limit_per_minute', 20));
        $now = now()->timestamp;
        $fingerprintKey = 'telegram-error:fingerprint:'.$fingerprint;
        $minuteKey = 'telegram-error:global:'.intdiv($now, 60);

        try {
            if (! Cache::add($fingerprintKey, 1, $cooldown)) {
                return false;
            }

            Cache::add($minuteKey, 0, 120);

            return (int) Cache::increment($minuteKey) <= $limit;
        } catch (Throwable) {
            // File/Redis/Postgres cache outages must not break the original request.
            foreach (self::$fallbackWindows as $key => $expiresAt) {
                if ($expiresAt <= $now) {
                    unset(self::$fallbackWindows[$key]);
                }
            }
            $currentMinute = intdiv($now, 60);
            foreach (array_keys(self::$fallbackCounts) as $key) {
                if ((int) substr($key, strlen('minute:')) < $currentMinute) {
                    unset(self::$fallbackCounts[$key]);
                }
            }

            $fallbackFingerprintKey = 'fingerprint:'.$fingerprint;
            if (isset(self::$fallbackWindows[$fallbackFingerprintKey])) {
                return false;
            }

            self::$fallbackWindows[$fallbackFingerprintKey] = $now + $cooldown;
            $fallbackMinuteKey = 'minute:'.intdiv($now, 60);
            $fallbackCount = self::$fallbackCounts[$fallbackMinuteKey] ?? 0;
            if ($fallbackCount >= $limit) {
                return false;
            }

            self::$fallbackCounts[$fallbackMinuteKey] = $fallbackCount + 1;

            return true;
        }
    }

    /** @return array{0: bool, 1: ?string} */
    private function send(string $token, string $chatId, string $message): array
    {
        $timeout = max(1, min(5, (int) config('services.telegram_error_alerts.timeout', 3)));

        try {
            $response = Http::connectTimeout(min(1, $timeout))
                ->timeout($timeout)
                ->post('https://api.telegram.org/bot'.$token.'/sendMessage', [
                    'chat_id' => $chatId,
                    'text' => $message,
                    'disable_web_page_preview' => true,
                ]);

            if ($response->successful() && $response->json('ok') === true) {
                return [true, null];
            }

            return [false, 'telegram_http_status_'.$response->status()];
        } catch (Throwable $exception) {
            // The exception message may contain the Telegram URL and bot token.
            return [false, 'transport_error_'.class_basename($exception)];
        }
    }

    private function deliver(
        string $token,
        string $chatId,
        string $message,
        string $fingerprint,
        string $requestId,
    ): void
    {
        [$delivered, $failure] = $this->send($token, $chatId, $message);
        if ($delivered) {
            return;
        }

        // Never log the request URL, response body, exception message, or
        // application payload. Those can contain secrets or personal data.
        Log::warning('Telegram error alert delivery failed.', [
            'request_id' => $requestId,
            'reason' => $failure,
        ]);

        // Allow a later occurrence to retry a failed delivery while the global
        // limiter still protects the channel from a burst of retries.
        try {
            Cache::forget('telegram-error:fingerprint:'.$fingerprint);
        } catch (Throwable) {
            // Cache availability is not required for request handling.
        }
    }
}
