<?php

use Illuminate\Support\Facades\Route;

require __DIR__.'/public-site.php';

Route::prefix('v1')->group(function (): void {
    foreach (glob(__DIR__.'/v1/*.php') as $routeFile) {
        require $routeFile;
    }
});
