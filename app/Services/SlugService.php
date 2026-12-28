<?php

namespace App\Services;

use App\Models\Site;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

class SlugService
{
    /**
     * Public URL path prefix for all UMKM microsites.
     */
    public const string PUBLIC_PREFIX = 'inamikro';

    /**
     * Length of the random lowercase alphanumeric suffix appended to generated slugs.
     */
    public const int RANDOM_SUFFIX_LENGTH = 4;

    /**
     * Unambiguous lowercase alphanumeric characters used for random slug suffixes.
     */
    private const string RANDOM_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

    /**
     * Reserved path segments that cannot be claimed as UMKM slugs.
     *
     * @var array<int, string>
     */
    public const array RESERVED_SLUGS = [
        'inamikro',
        'login',
        'register',
        'logout',
        'studio',
        'api',
        'admin',
        'dashboard',
        'storage',
        'up',
        'build',
        'assets',
        'vendor',
        'auth',
        'password',
        's',
        'favicon.ico',
        'robots.txt',
    ];

    /**
     * Generate a unique, system-generated slug tied to an UMKM business name
     * with a short random alphanumeric suffix (e.g. "laundry-atun-k4m9").
     */
    public static function generateUniqueSlug(string $businessName, ?int $ignoreUserId = null): string
    {
        $baseSlug = Str::slug($businessName);

        if ($baseSlug === '') {
            $baseSlug = 'usaha';
        }

        $maxBaseLength = 100 - (self::RANDOM_SUFFIX_LENGTH + 1);
        if (strlen($baseSlug) > $maxBaseLength) {
            $baseSlug = rtrim(substr($baseSlug, 0, $maxBaseLength), '-');

            if ($baseSlug === '') {
                $baseSlug = 'usaha';
            }
        }

        $attempts = 0;

        do {
            $suffixLength = $attempts < 20 ? self::RANDOM_SUFFIX_LENGTH : self::RANDOM_SUFFIX_LENGTH + 2;
            $candidate = "{$baseSlug}-".self::randomSuffix($suffixLength);
            $attempts++;
        } while (self::isSlugUnavailable($candidate, $ignoreUserId));

        return $candidate;
    }

    /**
     * Generate a cryptographically random lowercase alphanumeric suffix.
     */
    private static function randomSuffix(int $length): string
    {
        $alphabet = self::RANDOM_ALPHABET;
        $maxIndex = strlen($alphabet) - 1;
        $suffix = '';

        for ($i = 0; $i < $length; $i++) {
            $suffix .= $alphabet[random_int(0, $maxIndex)];
        }

        return $suffix;
    }

    /**
     * Build the relative public path for a UMKM microsite slug.
     */
    public static function publicPath(string $slug): string
    {
        return '/'.self::PUBLIC_PREFIX.'/'.ltrim($slug, '/');
    }

    /**
     * Build the base public URL prefix shared by all UMKM microsites.
     */
    public static function publicBaseUrl(): string
    {
        return rtrim(url('/'.self::PUBLIC_PREFIX), '/');
    }

    /**
     * Build the full canonical public URL for a UMKM microsite slug.
     */
    public static function publicUrl(string $slug): string
    {
        return url(self::publicPath($slug));
    }

    /**
     * Determine whether a candidate slug is reserved or already claimed.
     */
    private static function isSlugUnavailable(string $slug, ?int $ignoreUserId): bool
    {
        if (in_array($slug, self::RESERVED_SLUGS, true)) {
            return true;
        }

        $existsInUsers = User::query()
            ->where('slug', $slug)
            ->when($ignoreUserId !== null, function (Builder $query) use ($ignoreUserId): void {
                $query->where('id', '!=', $ignoreUserId);
            })
            ->exists();

        if ($existsInUsers) {
            return true;
        }

        return Site::query()
            ->where('slug', $slug)
            ->when($ignoreUserId !== null, function (Builder $query) use ($ignoreUserId): void {
                $query->where('user_id', '!=', $ignoreUserId);
            })
            ->exists();
    }
}
