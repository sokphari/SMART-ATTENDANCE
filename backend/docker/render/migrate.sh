#!/bin/sh

set -eu

cd /var/www/html

echo "[Migration] Checking database configuration..."

if [ -z "${DB_MIGRATION_URL:-}" ]; then
    echo "[ERROR] DB_MIGRATION_URL is missing."
    exit 1
fi

# Reject pooled connections for migrations
case "$DB_MIGRATION_URL" in
    *-pooler.*|*pooler.*)
        echo "[ERROR] Use the Neon direct connection URL."
        exit 1
        ;;
esac

# Validate migration database URL
php -r '
$url = parse_url(getenv("DB_MIGRATION_URL"));

if (!$url || empty($url["host"]) || empty($url["path"])) {
    fwrite(STDERR, "Invalid migration database URL.\n");
    exit(1);
}
'

echo "[Migration] Clearing configuration cache..."

php artisan config:clear --no-interaction

echo "[Migration] Running database migrations..."

DB_URL="$DB_MIGRATION_URL" \
DB_CONNECTION=pgsql \
DB_SSLMODE=require \
php artisan migrate --force --no-interaction

echo "[Migration] Completed successfully."