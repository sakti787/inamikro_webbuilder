<?php

namespace App\Http\Requests\Api;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ResolveSiteReportRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->role === 'admin';
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'action' => ['required', 'string', Rule::in(['dismiss', 'resolve_only', 'takedown', 'suspend_user'])],
            'admin_note' => [
                Rule::requiredIf(fn (): bool => in_array($this->input('action'), ['takedown', 'suspend_user'], true)),
                'nullable',
                'string',
                'max:1000',
            ],
        ];
    }

    /**
     * Get custom validation messages in Indonesian.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'action.required' => 'Pilih tindakan peninjauan laporan terlebih dahulu.',
            'action.in' => 'Tindakan peninjauan laporan tidak valid.',
            'admin_note.required' => 'Tuliskan alasan atau catatan tindakan sebelum menurunkan situs atau membekukan akun.',
            'admin_note.max' => 'Catatan tinjauan maksimal 1000 karakter.',
        ];
    }
}
