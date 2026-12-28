<?php

namespace App\Http\Requests;

use App\Models\SiteReport;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSiteReportRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'reason_category' => ['required', 'string', Rule::in(array_keys(SiteReport::CATEGORIES))],
            'description' => ['required', 'string', 'min:10', 'max:1000'],
            'reporter_contact' => ['nullable', 'string', 'max:120'],
            'website' => ['nullable', 'string', 'max:0'],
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
            'reason_category.required' => 'Pilih kategori kejanggalan terlebih dahulu.',
            'reason_category.in' => 'Kategori laporan tidak valid.',
            'description.required' => 'Jelaskan kejanggalan yang Anda temukan.',
            'description.min' => 'Penjelasan kejanggalan minimal 10 karakter agar admin bisa meninjau dengan tepat.',
            'description.max' => 'Penjelasan kejanggalan maksimal 1000 karakter.',
            'reporter_contact.max' => 'Kontak pelapor maksimal 120 karakter.',
            'website.max' => 'Permintaan tidak valid.',
        ];
    }
}
