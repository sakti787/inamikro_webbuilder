<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\PublishSiteRequest;
use App\Http\Requests\Api\SaveSiteRequest;
use App\Models\AdminLog;
use App\Models\AppSetting;
use App\Models\Site;
use App\Models\SiteHistory;
use App\Models\User;
use App\Services\ContentModerationService;
use App\Services\SiteHtmlSanitizer;
use App\Services\SlugService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class SiteApiController extends Controller
{
    /**
     * Return the authenticated UMKM user's site record and permanent public URL.
     */
    public function show(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'site' => $user->site()->first(),
            'slug' => $user->slug,
            'public_url' => SlugService::publicUrl($user->slug),
        ]);
    }

    /**
     * Create or update the authenticated UMKM user's site draft while preserving permanent slug
     * and guarding valid published HTML during incomplete edits.
     */
    public function upsert(SaveSiteRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();
        $this->guardAgainstProhibitedContent(
            $user,
            $validated['content'],
            isset($validated['rendered_html']) ? (string) $validated['rendered_html'] : null,
            'Simpan draf',
        );

        $remoderationTriggered = false;

        $site = DB::transaction(function () use ($user, $validated, &$remoderationTriggered): Site {
            $existingSite = $user->site()->lockForUpdate()->first();
            $content = $validated['content'];

            $attributes = [
                'template_id' => $validated['template_id'],
                'slug' => $user->slug,
                'brand_color' => $validated['brand_color'] ?? $existingSite?->brand_color ?? '#dc2626',
                'content' => $content,
            ];

            $incomingHtml = $validated['rendered_html'] ?? null;
            $hasIncomingHtml = is_string($incomingHtml) && trim($incomingHtml) !== '';
            $siteName = trim((string) ($content['nama'] ?? '')) ?: (string) $user->business_name;

            if ($existingSite === null) {
                $attributes['status'] = 'draft';
                $attributes['rendered_html'] = $hasIncomingHtml
                    ? SiteHtmlSanitizer::sanitize($incomingHtml, $siteName)
                    : null;
            } elseif ($existingSite->status === 'published') {
                $previousContent = is_array($existingSite->content) ? $existingSite->content : [];
                $baitCheck = ContentModerationService::detectBaitAndSwitch(
                    $previousContent,
                    $content,
                    $hasIncomingHtml ? $incomingHtml : null,
                );

                if ($baitCheck['requires_review']) {
                    $remoderationTriggered = true;
                    $attributes['status'] = 'pending';
                    if ($hasIncomingHtml) {
                        $attributes['rendered_html'] = SiteHtmlSanitizer::sanitize($incomingHtml, $siteName);
                    }

                    $site = $user->site()->updateOrCreate(
                        ['user_id' => $user->id],
                        $attributes,
                    );

                    $this->recordRemoderationAlert($user, $site, $siteName, (string) $baitCheck['reason']);

                    return $site;
                }

                if ($hasIncomingHtml && SaveSiteRequest::hasCompletePublishContent($content)) {
                    $attributes['rendered_html'] = SiteHtmlSanitizer::sanitize($incomingHtml, $siteName);
                }
            } elseif ($hasIncomingHtml) {
                $attributes['rendered_html'] = SiteHtmlSanitizer::sanitize($incomingHtml, $siteName);
            }

            return $user->site()->updateOrCreate(
                ['user_id' => $user->id],
                $attributes,
            );
        });

        return response()->json([
            'site' => $site->fresh(),
            'slug' => $user->slug,
            'public_url' => SlugService::publicUrl($user->slug),
            'remoderation_triggered' => $remoderationTriggered,
        ]);
    }

    /**
     * Validate publish checklist requirements, sanitize HTML, and apply moderation workflow
     * (Opsi 1A keeps already-published sites live; draft/pending follow auto_approve setting).
     */
    public function publish(PublishSiteRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();
        $this->guardAgainstProhibitedContent(
            $user,
            $validated['content'],
            (string) $validated['rendered_html'],
            'Publikasi',
        );

        $remoderationTriggered = false;

        $site = DB::transaction(function () use ($user, $validated, &$remoderationTriggered): Site {
            $existingSite = $user->site()->lockForUpdate()->first();
            $content = $validated['content'];
            $siteName = trim((string) ($content['nama'] ?? '')) ?: (string) $user->business_name;
            $sanitizedHtml = SiteHtmlSanitizer::sanitize($validated['rendered_html'], $siteName);

            $attributes = [
                'template_id' => $validated['template_id'],
                'slug' => $user->slug,
                'brand_color' => $validated['brand_color'] ?? $existingSite?->brand_color ?? '#dc2626',
                'content' => $content,
                'rendered_html' => $sanitizedHtml,
                'revision_note' => null,
            ];

            if ($existingSite?->status === 'published') {
                $previousContent = is_array($existingSite->content) ? $existingSite->content : [];
                $baitCheck = ContentModerationService::detectBaitAndSwitch(
                    $previousContent,
                    $content,
                    (string) $validated['rendered_html'],
                );

                if ($baitCheck['requires_review']) {
                    $remoderationTriggered = true;
                    $attributes['status'] = 'pending';

                    $site = $user->site()->updateOrCreate(
                        ['user_id' => $user->id],
                        $attributes,
                    );

                    $this->recordRemoderationAlert($user, $site, $siteName, (string) $baitCheck['reason']);

                    return $site;
                }

                $attributes['status'] = 'published';

                return $user->site()->updateOrCreate(
                    ['user_id' => $user->id],
                    $attributes,
                );
            }

            $wasSuspended = $existingSite?->status === 'suspended';
            $softSignals = ContentModerationService::inspectSuspiciousSignals($content, (string) $validated['rendered_html']);
            $autoApprove = AppSetting::autoApproveEnabled() && ! $wasSuspended && ! $softSignals['suspicious'];
            $businessName = trim((string) ($content['nama'] ?? '')) ?: (string) $user->business_name;
            $logWho = mb_substr($businessName, 0, 150);

            if ($autoApprove) {
                $attributes['status'] = 'published';
                $attributes['published_at'] = now();
            } else {
                $attributes['status'] = 'pending';
            }

            $site = $user->site()->updateOrCreate(
                ['user_id' => $user->id],
                $attributes,
            );

            if ($softSignals['suspicious']) {
                $remoderationTriggered = true;
                $this->recordRemoderationAlert($user, $site, $businessName, (string) $softSignals['reason']);

                return $site;
            }

            SiteHistory::create([
                'site_id' => $site->id,
                'actor_id' => $user->id,
                'title' => $autoApprove ? 'Disetujui otomatis' : 'Diminta publikasi',
                'description' => $autoApprove
                    ? 'Auto setujui aktif: 4 dari 4 syarat terpenuhi.'
                    : 'UMKM menekan tombol Publikasikan.',
            ]);

            AdminLog::create([
                'actor_id' => $user->id,
                'title' => $autoApprove ? 'Disetujui otomatis' : 'Pengajuan publikasi baru',
                'description' => $autoApprove
                    ? 'Auto setujui aktif: 4 dari 4 syarat terpenuhi.'
                    : 'UMKM menekan tombol Publikasikan.',
                'who' => $logWho,
                'kind' => $autoApprove ? 'auto' : 'general',
            ]);

            return $site;
        });

        return response()->json([
            'site' => $site->fresh(),
            'slug' => $user->slug,
            'public_url' => SlugService::publicUrl($user->slug),
            'remoderation_triggered' => $remoderationTriggered,
        ]);
    }

    /**
     * Delete the authenticated UMKM user's site record and uploaded media directory.
     */
    public function destroy(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->site()->delete();
        Storage::disk('public')->deleteDirectory('sites/'.$user->id);

        return response()->json([
            'deleted' => true,
        ]);
    }

    /**
     * Block prohibited content (e.g. gambling/illegal promotions) and record an Admin security alert.
     *
     * @param  array<string, mixed>  $content
     */
    private function guardAgainstProhibitedContent(
        User $user,
        array $content,
        ?string $renderedHtml,
        string $actionLabel,
    ): void {
        $moderation = ContentModerationService::inspect($content, $renderedHtml);

        if (! $moderation['flagged']) {
            return;
        }

        $businessName = trim((string) ($content['nama'] ?? '')) ?: (string) ($user->business_name ?: $user->name);
        $logWho = mb_substr($businessName, 0, 150);
        $matchedSummary = implode(', ', $moderation['matches']);

        $recentDuplicate = AdminLog::query()
            ->where('actor_id', $user->id)
            ->where('kind', 'security')
            ->where('created_at', '>=', now()->subMinutes(5))
            ->exists();

        if (! $recentDuplicate) {
            AdminLog::create([
                'actor_id' => $user->id,
                'title' => 'Konten mencurigakan diblokir',
                'description' => "{$actionLabel} ditolak otomatis karena terdeteksi indikasi {$matchedSummary}.",
                'who' => $logWho,
                'kind' => 'security',
            ]);
        }

        throw ValidationException::withMessages([
            'content' => [(string) $moderation['reason']],
        ]);
    }

    /**
     * Record a re-moderation event in site history and admin security logs (throttled per user).
     */
    private function recordRemoderationAlert(User $user, Site $site, string $businessName, string $reason): void
    {
        $logWho = mb_substr($businessName !== '' ? $businessName : (string) $user->name, 0, 150);

        SiteHistory::create([
            'site_id' => $site->id,
            'actor_id' => $user->id,
            'title' => 'Perubahan perlu ditinjau ulang',
            'description' => $reason,
        ]);

        $recentAlert = AdminLog::query()
            ->where('actor_id', $user->id)
            ->where('kind', 'security')
            ->where('title', 'Perubahan situs perlu ditinjau ulang')
            ->where('created_at', '>=', now()->subMinutes(5))
            ->exists();

        if (! $recentAlert) {
            AdminLog::create([
                'actor_id' => $user->id,
                'title' => 'Perubahan situs perlu ditinjau ulang',
                'description' => $reason,
                'who' => $logWho,
                'kind' => 'security',
            ]);
        }
    }
}
