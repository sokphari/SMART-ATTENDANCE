#!/bin/sh

set -eu

cd /var/www/html

echo "======================================"
echo "Starting Smart Attendance Backend"
echo "======================================"

# Validate environment variables
: "${APP_KEY:?APP_KEY is required}"
: "${DB_URL:?DB_URL is required}"

export APP_ENV=production
export APP_DEBUG=false
export DB_CONNECTION=pgsql
export DB_SSLMODE=require
# Render collects container output, not Laravel's default storage/logs file.
# Force the production process to send Laravel errors to the container stream.
export LOG_CHANNEL=stderr
export LOG_LEVEL="${LOG_LEVEL:-info}"

PORT="${PORT:-10000}"

# Validate the HTTP port
case "$PORT" in
    ''|*[!0-9]*)
        echo "[ERROR] Invalid PORT."
        exit 1
        ;;
esac

# Generate Nginx configuration
echo "[Startup] Configuring Nginx..."

sed "s/__PORT__/$PORT/g" \
    /etc/nginx/conf.d/laravel.conf.template \
    > /etc/nginx/conf.d/laravel.conf

# Prepare Laravel storage
echo "[Startup] Preparing storage..."

mkdir -p \
    storage/app/private \
    storage/app/public \
    storage/framework/cache/data \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    bootstrap/cache

# Clear old configuration
php artisan config:clear --no-interaction

# Discover Laravel packages
php artisan package:discover --no-interaction

# Run migrations only when explicitly enabled
if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    echo "[Startup] Running migrations..."
    /bin/sh docker/render/migrate.sh
else
    echo "[Startup] Database migrations skipped."
fi

# Fix writable directory permissions
chown -R www-data:www-data storage bootstrap/cache

# Validate Nginx configuration
nginx -t

echo "[Startup] Starting Supervisor..."
echo "[Startup] HTTP Port: $PORT"

exec /usr/bin/supervisord \
    -c /etc/supervisor/conf.d/laravel.conf
