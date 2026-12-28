<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreSiteReportRequest;
use App\Models\AdminLog;
use App\Models\Site;
use App\Models\SiteReport;
use App\Services\SlugService;
use Illuminate\Http\RedirectResponse;
use Illuminate\View\View;

class SiteReportController extends Controller
{
    /**
     * Display the public abuse report form for a published UMKM microsite.
     */
    public function create(string $slug): View
    {
        $site = $this->findPublishedSite($slug);
        $siteName = $this->resolveSiteName($site);

        return view('public.report', [
            'site' => $site,
            'siteName' => $siteName,
            'siteUrl' => SlugService::publicUrl($site->slug),
            'categories' => SiteReport::CATEGORIES,
        ]);
    }

    /**
     * Store a new public abuse report for admin review without automatically modifying the site.
     */
    public function store(StoreSiteReportRequest $request, string $slug): RedirectResponse
    {
        $site = $this->findPublishedSite($slug);
        $validated = $request->validated();
        $ip = $request->ip();

        if (is_string($ip) && $ip !== '') {
            $recentDuplicate = SiteReport::query()
                ->where('site_id', $site->id)
                ->where('reporter_ip', $ip)
                ->where('status', 'open')
                ->where('created_at', '>=', now()->subHour())
                ->exists();

            if ($recentDuplicate) {
                return back()
                    ->withInput()
                    ->withErrors([
                        'description' => 'Anda sudah mengirim laporan untuk situs ini dan saat ini sedang dalam antrian tinjauan admin INAmikro.',
                    ]);
            }
        }

        $report = SiteReport::create([
            'site_id' => $site->id,
            'reason_category' => $validated['reason_category'],
            'description' => trim((string) $validated['description']),
            'reporter_contact' => isset($validated['reporter_contact']) && trim((string) $validated['reporter_contact']) !== ''
                ? trim((string) $validated['reporter_contact'])
                : null,
            'reporter_ip' => $ip,
            'status' => 'open',
        ]);

        $siteName = $this->resolveSiteName($site);
        $categoryLabel = $report->categoryLabel();

        AdminLog::create([
            'actor_id' => null,
            'title' => 'Laporan publik baru',
            'description' => "Laporan kategori {$categoryLabel} masuk untuk ditinjau admin.",
            'who' => mb_substr($siteName, 0, 150),
            'kind' => 'security',
        ]);

        return redirect()
            ->route('public.site.report.create', ['slug' => $site->slug])
            ->with('report_submitted', true);
    }

    /**
     * Locate a published site by slug or abort with 404.
     */
    private function findPublishedSite(string $slug): Site
    {
        return Site::query()
            ->with('user:id,business_name,name')
            ->where('slug', $slug)
            ->where('status', 'published')
            ->firstOrFail();
    }

    /**
     * Resolve the human-readable business name for a site.
     */
    private function resolveSiteName(Site $site): string
    {
        $content = is_array($site->content) ? $site->content : [];
        $fromContent = trim((string) ($content['nama'] ?? ''));

        if ($fromContent !== '') {
            return $fromContent;
        }

        $fromUser = trim((string) ($site->user?->business_name ?? $site->user?->name ?? ''));

        return $fromUser !== '' ? $fromUser : $site->slug;
    }
}
