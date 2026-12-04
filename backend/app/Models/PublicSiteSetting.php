<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PublicSiteSetting extends Model
{
    protected $fillable = ['key', 'value_en', 'value_kh'];
}
