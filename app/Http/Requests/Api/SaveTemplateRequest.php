<?php

namespace App\Http\Requests\Api;

use App\Models\TemplateSetting;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveTemplateRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->role === 'admin';
    }

    /**
     * Trim string inputs and normalize hex color before validation.
     */
    protected function prepareForValidation(): void
    {
        $merge = [];

        foreach (['name', 'category', 'layout', 'blurb', 'tag1', 'tag2', 'badge', 'brand_color', 'product_label'] as $field) {
            if ($this->has($field) && is_string($this->input($field))) {
                $merge[$field] = trim($this->input($field));
            }
        }

        if (isset($merge['category']) && $merge['category'] !== '') {
            $normalizedCategory = preg_replace('/\s+/u', ' ', $merge['category']);
            $merge['category'] = mb_strtolower((string) ($normalizedCategory ?? $merge['category']));
        }

        if ($merge !== []) {
            $this->merge($merge);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'category' => ['required', 'string', 'max:30', 'regex:/^[\p{L}\p{N}\s&-]+$/u'],
            'layout' => ['nullable', 'string', Rule::in(TemplateSetting::ALLOWED_LAYOUTS)],
            'variant' => ['nullable', 'boolean'],
            'blurb' => ['required', 'string', 'max:500'],
            'tag1' => ['nullable', 'string', 'max:50'],
            'tag2' => ['nullable', 'string', 'max:50'],
            'badge' => ['nullable', 'string', 'max:40'],
            'brand_color' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'product_label' => ['nullable', 'string', 'max:40'],
            'custom_html' => ['nullable', 'string', 'max:200000'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }

    /**
     * Get custom validation error messages in Indonesian.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama template wajib diisi.',
            'name.max' => 'Nama template maksimal 120 karakter.',
            'category.required' => 'Kategori template wajib diisi.',
            'category.max' => 'Kategori template maksimal 30 karakter.',
            'category.regex' => 'Kategori hanya boleh berisi huruf, angka, spasi, tanda hubung, atau &.',
            'layout.in' => 'Layout dasar template tidak valid.',
            'variant.boolean' => 'Pilihan gaya layout harus berupa nilai benar atau salah.',
            'blurb.required' => 'Deskripsi singkat template wajib diisi.',
            'blurb.max' => 'Deskripsi singkat template maksimal 500 karakter.',
            'tag1.max' => 'Tag 1 maksimal 50 karakter.',
            'tag2.max' => 'Tag 2 maksimal 50 karakter.',
            'badge.max' => 'Badge maksimal 40 karakter.',
            'brand_color.required' => 'Warna utama template wajib diisi.',
            'brand_color.regex' => 'Format warna utama harus berupa kode hex 6 digit (contoh: #dc2626).',
            'product_label.max' => 'Label item maksimal 40 karakter.',
            'custom_html.string' => 'Kode HTML template harus berupa teks.',
            'custom_html.max' => 'Kode HTML template maksimal 200.000 karakter.',
            'is_active.boolean' => 'Status aktif template harus berupa nilai benar atau salah.',
        ];
    }
}
