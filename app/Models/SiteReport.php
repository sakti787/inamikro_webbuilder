<?php

namespace App\Models;

use Database\Factories\SiteReportFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'site_id',
    'reason_category',
    'description',
    'reporter_contact',
    'reporter_ip',
    'status',
    'admin_note',
    'reviewed_by',
    'reviewed_at',
])]
class SiteReport extends Model
{
    /** @use HasFactory<SiteReportFactory> */
    use HasFactory;

    /**
     * Allowed report categories with human-readable Indonesian labels.
     *
     * @var array<string, string>
     */
    public const array CATEGORIES = [
        'judi_ilegal' => 'Judi online / konten ilegal',
        'penipuan' => 'Indikasi penipuan / phishing',
        'konten_tidak_pantas' => 'Konten tidak pantas / SARA',
        'tidak_sesuai' => 'Usaha palsu / tidak sesuai deskripsi',
        'lainnya' => 'Kejanggalan lainnya',
    ];

    /**
     * Allowed report statuses with Indonesian display labels.
     *
     * @var array<string, string>
     */
    public const array STATUS_LABELS = [
        'open' => 'Menunggu tinjauan',
        'resolved' => 'Ditindaklanjuti',
        'dismissed' => 'Diabaikan',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'reviewed_at' => 'datetime',
        ];
    }

    /**
     * Get the reported microsite.
     */
    public function site(): BelongsTo
    {
        return $this->belongsTo(Site::class);
    }

    /**
     * Get the admin user who reviewed this report.
     */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /**
     * Get the Indonesian display label for this report's category.
     */
    public function categoryLabel(): string
    {
        return self::CATEGORIES[$this->reason_category] ?? 'Kejanggalan lainnya';
    }

    /**
     * Get the Indonesian display label for this report's status.
     */
    public function statusLabel(): string
    {
        return self::STATUS_LABELS[$this->status] ?? 'Menunggu tinjauan';
    }
}
