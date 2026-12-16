<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

#[Fillable([
    'template_id',
    'name',
    'category',
    'layout',
    'variant',
    'blurb',
    'tag1',
    'tag2',
    'badge',
    'brand_color',
    'product_label',
    'custom_html',
    'is_active',
    'is_deleted',
])]
class TemplateSetting extends Model
{
    /**
     * Allowed template categories matching Studio filters.
     *
     * @var array<int, string>
     */
    public const array ALLOWED_CATEGORIES = ['kuliner', 'fashion', 'jasa', 'retail'];

    /**
     * Allowed base layout renderers in templates.js.
     *
     * @var array<int, string>
     */
    public const array ALLOWED_LAYOUTS = ['warung', 'butik', 'jasa', 'toko'];

    /**
     * Built-in default template definitions matching public/studio-assets/templates.js.
     *
     * @var array<string, array{
     *     name: string,
     *     category: string,
     *     layout: string,
     *     variant: bool,
     *     blurb: string,
     *     tag1: string,
     *     tag2: string,
     *     badge: string,
     *     brand_color: string,
     *     product_label: string
     * }>
     */
    public const array DEFAULT_TEMPLATES = [
        'warung' => [
            'name' => 'Warung Rasa',
            'category' => 'kuliner',
            'layout' => 'warung',
            'variant' => false,
            'blurb' => 'Untuk warung makan, katering, dan kuliner rumahan. Menu dan jam buka jadi pusat perhatian.',
            'tag1' => 'Menu',
            'tag2' => '1 halaman',
            'badge' => 'Populer',
            'brand_color' => '#dc2626',
            'product_label' => 'Menu',
        ],
        'warung-2' => [
            'name' => 'Dapur Bunda',
            'category' => 'kuliner',
            'layout' => 'warung',
            'variant' => true,
            'blurb' => 'Varian kuliner dengan foto besar di atas. Cocok untuk kue rumahan dan frozen food.',
            'tag1' => 'Menu',
            'tag2' => 'Foto besar',
            'badge' => '',
            'brand_color' => '#d97706',
            'product_label' => 'Menu',
        ],
        'butik' => [
            'name' => 'Butik Ayu',
            'category' => 'fashion',
            'layout' => 'butik',
            'variant' => false,
            'blurb' => 'Untuk butik, brand fashion, dan aksesoris. Tampilan editorial dengan katalog foto besar.',
            'tag1' => 'Katalog',
            'tag2' => '1 halaman',
            'badge' => 'Baru',
            'brand_color' => '#0f172a',
            'product_label' => 'Produk',
        ],
        'butik-2' => [
            'name' => 'Galeri Loka',
            'category' => 'fashion',
            'layout' => 'butik',
            'variant' => true,
            'blurb' => 'Untuk produk kerajinan dan fashion lokal. Katalog empat kolom yang ringkas.',
            'tag1' => 'Katalog',
            'tag2' => 'Cerita brand',
            'badge' => '',
            'brand_color' => '#7c3aed',
            'product_label' => 'Produk',
        ],
        'jasa' => [
            'name' => 'Jasa Pro',
            'category' => 'jasa',
            'layout' => 'jasa',
            'variant' => false,
            'blurb' => 'Untuk jasa servis, konsultan, dan kreatif. Paket harga dan daftar layanan langsung terlihat.',
            'tag1' => 'Layanan',
            'tag2' => 'Paket harga',
            'badge' => '',
            'brand_color' => '#2563eb',
            'product_label' => 'Layanan',
        ],
        'jasa-2' => [
            'name' => 'Bengkel Sigap',
            'category' => 'jasa',
            'layout' => 'jasa',
            'variant' => true,
            'blurb' => 'Untuk bengkel, laundry, dan servis harian. Fokus ke kecepatan dan kontak langsung.',
            'tag1' => 'Layanan',
            'tag2' => 'Paket harga',
            'badge' => '',
            'brand_color' => '#0d9488',
            'product_label' => 'Layanan',
        ],
        'toko' => [
            'name' => 'Toko Kelontong',
            'category' => 'retail',
            'layout' => 'toko',
            'variant' => false,
            'blurb' => 'Untuk toko kelontong, sembako, dan retail kecil. Katalog produk rapi plus info ongkir.',
            'tag1' => 'Katalog',
            'tag2' => 'Info toko',
            'badge' => '',
            'brand_color' => '#0d9488',
            'product_label' => 'Produk',
        ],
        'toko-2' => [
            'name' => 'Sembako Jaya',
            'category' => 'retail',
            'layout' => 'toko',
            'variant' => true,
            'blurb' => 'Untuk sembako dan kebutuhan harian. Daftar harga jelas, pesan lewat WhatsApp.',
            'tag1' => 'Katalog',
            'tag2' => 'Info toko',
            'badge' => '',
            'brand_color' => '#15803d',
            'product_label' => 'Produk',
        ],
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'variant' => 'boolean',
            'is_active' => 'boolean',
            'is_deleted' => 'boolean',
        ];
    }

    /**
     * Return all non-deleted templates (built-in defaults merged with DB overrides plus custom templates).
     *
     * @return array<int, array{
     *     template_id: string,
     *     name: string,
     *     category: string,
     *     layout: string,
     *     variant: bool,
     *     blurb: string,
     *     tag1: string,
     *     tag2: string,
     *     badge: string,
     *     brand_color: string,
     *     product_label: string,
     *     custom_html: string|null,
     *     is_active: bool,
     *     is_custom: bool,
     *     usage_count: int
     * }>
     */
    public static function allWithDefaults(): array
    {
        $rows = static::query()->orderBy('id')->get()->keyBy('template_id');
        $usageCounts = Site::query()
            ->selectRaw('template_id, count(*) as total')
            ->groupBy('template_id')
            ->pluck('total', 'template_id');

        $result = [];

        foreach (self::DEFAULT_TEMPLATES as $templateId => $defaults) {
            /** @var self|null $row */
            $row = $rows->get($templateId);

            if ($row !== null && $row->is_deleted) {
                continue;
            }

            $result[] = self::mergeRowWithDefaults(
                $templateId,
                $defaults,
                $row,
                (int) ($usageCounts->get($templateId) ?? 0),
                false,
            );
        }

        foreach ($rows as $templateId => $row) {
            if (array_key_exists($templateId, self::DEFAULT_TEMPLATES) || $row->is_deleted) {
                continue;
            }

            $result[] = self::mergeRowWithDefaults(
                (string) $templateId,
                null,
                $row,
                (int) ($usageCounts->get($templateId) ?? 0),
                true,
            );
        }

        return $result;
    }

    /**
     * Find a single non-deleted effective template payload by identifier.
     *
     * @return array<string, mixed>|null
     */
    public static function findEffective(string $templateId): ?array
    {
        foreach (static::allWithDefaults() as $item) {
            if ($item['template_id'] === $templateId) {
                return $item;
            }
        }

        return null;
    }

    /**
     * Return all non-deleted template identifiers.
     *
     * @return array<int, string>
     */
    public static function validTemplateIds(): array
    {
        return array_values(array_map(
            static fn (array $item): string => $item['template_id'],
            static::allWithDefaults(),
        ));
    }

    /**
     * Return only template identifiers currently marked active.
     *
     * @return array<int, string>
     */
    public static function activeTemplateIds(): array
    {
        $activeIds = [];

        foreach (static::allWithDefaults() as $item) {
            if ($item['is_active']) {
                $activeIds[] = $item['template_id'];
            }
        }

        return $activeIds;
    }

    /**
     * Generate a unique slug-style template_id for a newly created template.
     */
    public static function generateUniqueTemplateId(string $name): string
    {
        $base = Str::slug($name);

        if ($base === '') {
            $base = 'template';
        }

        $base = substr($base, 0, 42);
        $candidate = $base;
        $counter = 2;

        $existingIds = static::query()->pluck('template_id')->all();
        $taken = array_flip(array_merge(array_keys(self::DEFAULT_TEMPLATES), $existingIds));

        while (isset($taken[$candidate])) {
            $suffix = '-'.$counter;
            $candidate = substr($base, 0, 50 - strlen($suffix)).$suffix;
            $counter++;
        }

        return $candidate;
    }

    /**
     * Check whether the given identifier is one of the 8 built-in templates.
     */
    public static function isBuiltIn(string $templateId): bool
    {
        return array_key_exists($templateId, self::DEFAULT_TEMPLATES);
    }

    /**
     * Merge an optional database row with built-in default metadata.
     *
     * @param  array<string, mixed>|null  $defaults
     * @return array{
     *     template_id: string,
     *     name: string,
     *     category: string,
     *     layout: string,
     *     variant: bool,
     *     blurb: string,
     *     tag1: string,
     *     tag2: string,
     *     badge: string,
     *     brand_color: string,
     *     product_label: string,
     *     custom_html: string|null,
     *     is_active: bool,
     *     is_custom: bool,
     *     usage_count: int
     * }
     */
    private static function mergeRowWithDefaults(
        string $templateId,
        ?array $defaults,
        ?self $row,
        int $usageCount,
        bool $isCustom,
    ): array {
        $category = $row?->category ?? $defaults['category'] ?? 'kuliner';
        $layout = $row?->layout ?? $defaults['layout'] ?? self::defaultLayoutForCategory($category);

        return [
            'template_id' => $templateId,
            'name' => $row?->name ?? $defaults['name'] ?? $templateId,
            'category' => $category,
            'layout' => $layout,
            'variant' => $row?->variant !== null ? (bool) $row->variant : (bool) ($defaults['variant'] ?? false),
            'blurb' => $row?->blurb ?? $defaults['blurb'] ?? '',
            'tag1' => $row?->tag1 ?? $defaults['tag1'] ?? 'Katalog',
            'tag2' => $row?->tag2 ?? $defaults['tag2'] ?? '1 halaman',
            'badge' => $row?->badge ?? $defaults['badge'] ?? '',
            'brand_color' => $row?->brand_color ?? $defaults['brand_color'] ?? '#dc2626',
            'product_label' => $row?->product_label ?? $defaults['product_label'] ?? 'Produk',
            'custom_html' => $row?->custom_html !== null && trim($row->custom_html) !== '' ? $row->custom_html : null,
            'is_active' => $row !== null ? (bool) $row->is_active : true,
            'is_custom' => $isCustom,
            'usage_count' => $usageCount,
        ];
    }

    /**
     * Map a template category to its default layout renderer key.
     */
    private static function defaultLayoutForCategory(string $category): string
    {
        return match ($category) {
            'fashion' => 'butik',
            'jasa' => 'jasa',
            'retail' => 'toko',
            default => 'warung',
        };
    }
}
