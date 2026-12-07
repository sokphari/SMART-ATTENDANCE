<?php

namespace App\Console\Commands;

use App\Services\Monitoring\TelegramErrorAlertService;
use Illuminate\Console\Command;

class TestTelegramErrorMonitoring extends Command
{
    protected $signature = 'monitoring:test-telegram';

    protected $description = 'Send a synthetic test alert to the configured Telegram monitoring chat.';

    public function handle(TelegramErrorAlertService $alerts): int
    {
        if (! $alerts->isEnabled()) {
            $this->error('Telegram error alerts are disabled. Enable TELEGRAM_ERROR_ALERT_ENABLED before testing.');

            return self::FAILURE;
        }

        if (! $alerts->hasCredentials()) {
            $this->error('Telegram monitoring credentials are missing. Configure the error alert bot and chat, or the existing attendance bot and chat.');

            return self::FAILURE;
        }

        if (! $alerts->sendTestAlert()) {
            $this->error('Telegram test delivery failed. Check the monitoring chat and server network access.');

            return self::FAILURE;
        }

        $this->info('Telegram monitoring test delivered. The message contains no application or student data.');

        return self::SUCCESS;
    }
}
