<?php

namespace App\Http\Middleware;

use App\Services\Monitoring\TelegramErrorAlertService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpException;

/** Monitor Laravel responses that return 5xx without throwing an exception. */
class MonitorHttpServerErrors
{
    public function __construct(private readonly TelegramErrorAlertService $alerts) {}

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $status = $response->getStatusCode();

        if ($status >= 500 && $status < 600
            && $request->attributes->get(TelegramErrorAlertService::REQUEST_ALERT_ATTRIBUTE) !== true) {
            $this->alerts->notify(
                new HttpException($status, 'Laravel returned an HTTP server error response.'),
                $request,
            );
        }

        return $response;
    }
}
