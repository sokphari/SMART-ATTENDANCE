<?php

use App\Modules\Shared\Middleware\EnsureRole;
use App\Modules\Shared\Middleware\EnsureTeacherModuleEnabled;
use App\Http\Middleware\MonitorHttpServerErrors;
use App\Services\Monitoring\TelegramErrorAlertService;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Request as SymfonyRequest;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(MonitorHttpServerErrors::class);

        $middleware->alias([
            'role' => EnsureRole::class,
            'teacher.module' => EnsureTeacherModuleEnabled::class,
        ]);

        // Set TRUSTED_PROXIES only behind a known reverse proxy (Render uses *).
        // Leaving it unset preserves the local Docker development behavior.
        $trustedProxies = env('TRUSTED_PROXIES');
        if (is_string($trustedProxies) && trim($trustedProxies) !== '') {
            $middleware->trustProxies(
                at: trim($trustedProxies) === '*' ? '*' : array_map('trim', explode(',', $trustedProxies)),
                headers: SymfonyRequest::HEADER_X_FORWARDED_FOR
                    | SymfonyRequest::HEADER_X_FORWARDED_HOST
                    | SymfonyRequest::HEADER_X_FORWARDED_PORT
                    | SymfonyRequest::HEADER_X_FORWARDED_PROTO,
            );
        }
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->report(function (\Throwable $exception): void {
            app(TelegramErrorAlertService::class)->notify($exception);
        });

        // Laravel intentionally skips reporting some HTTP exceptions, including
        // HttpException 500. Inspect rendered exceptions too so those server
        // failures still reach monitoring; the service filters ordinary 4xx.
        $exceptions->render(function (\Throwable $exception, Request $request): void {
            app(TelegramErrorAlertService::class)->notify($exception, $request);
        });
    })->create();
