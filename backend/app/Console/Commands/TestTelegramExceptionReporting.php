<?php

namespace App\Console\Commands;

use App\Services\Monitoring\TelegramErrorAlertService;
use Illuminate\Console\Command;
use RuntimeException;

class TestTelegramExceptionReporting extends Command
{
    protected $signature = 'monitoring:test-exception';

    protected $description = 'Pass a safe synthetic exception through Laravel centralized reporting.';

    public function handle(TelegramErrorAlertService $alerts): int
    {
        if (! $alerts->isEnabled()) {
            $this->error('Telegram error alerts are disabled. Enable TELEGRAM_ERROR_ALERT_ENABLED before testing.');

            return self::FAILURE;
        }

        if (! $alerts->hasCredentials()) {
            $this->error('Telegram monitoring credentials are missing. Configure the error alert bot and chat.');

            return self::FAILURE;
        }

        // Use the same global report() path as unexpected application errors.
        // The exception message is not included in the sanitized alert.
        report(new RuntimeException('Synthetic centralized monitoring test exception.'));

        $this->info('Synthetic exception passed to Laravel reporting. Verify the Telegram alert and server logs.');

        return self::SUCCESS;
    }
}
