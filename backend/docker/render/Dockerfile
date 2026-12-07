FROM php:8.3-fpm

# Install system dependencies
RUN apt-get update && apt-get install -y \
    nginx \
    supervisor \
    git \
    curl \
    unzip \
    libpq-dev \
    libonig-dev \
    libxml2-dev \
    libzip-dev \
    libsqlite3-dev \
    libjpeg62-turbo-dev \
    libpng-dev \
    libwebp-dev \
    && docker-php-ext-install \
        pdo_pgsql \
        pdo_sqlite \
        mbstring \
        bcmath \
        xml \
        zip \
        opcache \
        exif \
    && docker-php-ext-configure gd --with-jpeg --with-webp \
    && docker-php-ext-install gd \
    && rm -rf /var/lib/apt/lists/*

# Install Composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# Copy Laravel source code
COPY . .

# Prepare Laravel directories
RUN mkdir -p \
    storage/app/private \
    storage/app/public \
    storage/framework/cache/data \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    bootstrap/cache

# Install production dependencies
RUN composer install \
    --no-dev \
    --no-interaction \
    --prefer-dist \
    --optimize-autoloader \
    --no-scripts

# Remove default Nginx website
RUN rm -f /etc/nginx/sites-enabled/default

# Copy production configurations
COPY docker/render/nginx.conf /etc/nginx/conf.d/laravel.conf.template

COPY docker/render/supervisord.conf /etc/supervisor/conf.d/laravel.conf

# Optimize Nginx for limited resources
RUN sed -i 's/worker_processes auto;/worker_processes 1;/' /etc/nginx/nginx.conf

# Optimize PHP-FPM for Render Free
RUN printf '%s\n' \
    '[www]' \
    'pm = ondemand' \
    'pm.max_children = 2' \
    'pm.process_idle_timeout = 10s' \
    'pm.max_requests = 300' \
    'clear_env = no' \
    'catch_workers_output = yes' \
    'decorate_workers_output = no' \
    'php_admin_flag[log_errors] = on' \
    'php_admin_value[error_log] = /proc/self/fd/2' \
    > /usr/local/etc/php-fpm.d/zzz-render.conf

# PHP production configuration
RUN printf '%s\n' \
    'memory_limit=192M' \
    'upload_max_filesize=20M' \
    'post_max_size=24M' \
    'display_errors=Off' \
    'log_errors=On' \
    'expose_php=Off' \
    'opcache.enable=1' \
    'opcache.memory_consumption=64' \
    'opcache.validate_timestamps=0' \
    > /usr/local/etc/php/conf.d/production.ini

# Permissions
RUN chmod +x docker/render/start.sh \
    docker/render/migrate.sh \
    && chown -R www-data:www-data \
        storage bootstrap/cache

ENV PORT=10000

EXPOSE 10000

CMD ["/bin/sh", "docker/render/start.sh"]
