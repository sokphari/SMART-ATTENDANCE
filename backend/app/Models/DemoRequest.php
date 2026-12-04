<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DemoRequest extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'school_name', 'contact_name', 'role', 'phone_or_telegram',
        'student_count', 'status', 'notes',
    ];

    protected function casts(): array
    {
        return ['student_count' => 'integer', 'created_at' => 'datetime'];
    }
}
