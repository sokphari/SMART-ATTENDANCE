<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PublicFeature extends Model
{
    protected $fillable = [
        'icon', 'title_en', 'title_kh', 'description_en', 'description_kh',
        'badge_en', 'badge_kh', 'sort_order', 'is_active',
    ];

    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'sort_order' => 'integer'];
    }
}
