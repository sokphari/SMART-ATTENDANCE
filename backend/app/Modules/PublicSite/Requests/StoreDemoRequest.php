<?php

namespace App\Modules\PublicSite\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreDemoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            'school_name' => ['required', 'string', 'min:2', 'max:180'],
            'contact_name' => ['required', 'string', 'min:2', 'max:160'],
            'role' => ['required', 'string', 'max:100'],
            'phone_or_telegram' => ['required', 'string', 'min:5', 'max:80'],
            'student_count' => ['required', 'integer', 'min:1', 'max:1000000'],
        ];
    }
}
