<?php

namespace App\Http\Controllers;

use App\Models\Site;
use App\Services\SiteHtmlSanitizer;
use Illuminate\Http\Response;

class PublicSiteController extends Controller
{
    /**
     * Serve the published UMKM microsite HTML with strict Content-Security-Policy headers
     * and an unobtrusive public report link in the permanent INAmikro footer.
     */
    public function __invoke(string $slug): Response
    {
        $site = Site::where('slug', $slug)
            ->where('status', 'published')
            ->firstOrFail();

        $html = $this->injectReportLink((string) ($site->rendered_html ?? ''), $site->slug);

        return response($html, 200)
            ->header('Content-Type', 'text/html; charset=UTF-8')
            ->header('Content-Security-Policy', SiteHtmlSanitizer::cspHeader())
            ->header('X-Content-Type-Options', 'nosniff')
            ->header('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->header('X-Frame-Options', 'SAMEORIGIN');
    }

    /**
     * Inject a symmetrically aligned, CSP-safe "Laporkan situs" pill button right inside the
     * permanent INAmikro footer row so it aligns cleanly on both light and dark footers.
     */
    private function injectReportLink(string $html, string $slug): string
    {
        if ($html === '' || str_contains($html, 'data-inaweb-report="1"')) {
            return $html;
        }

        $reportHref = e(route('public.site.report.create', ['slug' => $slug]));

        $flagIcon = '<svg class="inaweb-report-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>';

        $style = '<style>'
            .'html,body{scrollbar-width:none;-ms-overflow-style:none}'
            .'html::-webkit-scrollbar,body::-webkit-scrollbar{width:0;height:0;display:none}'
            .'.inaweb-foot-row{display:inline-flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px 14px;vertical-align:middle}'
            .'.inaweb-foot-copy{display:inline;line-height:1.4}'
            .'[data-inaweb-report="1"]{'
            .'display:inline-flex;align-items:center;gap:6px;'
            .'padding:5px 12px;border-radius:999px;'
            .'background:color-mix(in srgb,currentColor 8%,transparent);'
            .'border:1px solid color-mix(in srgb,currentColor 26%,transparent);'
            .'color:inherit;font-size:11.5px;font-weight:600;line-height:1.2;'
            .'text-decoration:none;white-space:nowrap;'
            .'transition:background .16s ease,border-color .16s ease,color .16s ease;'
            .'}'
            .'[data-inaweb-report="1"] .inaweb-report-ico{color:#ef4444;flex:0 0 auto;transition:color .16s ease}'
            .'[data-inaweb-report="1"]:hover,[data-inaweb-report="1"]:focus-visible{'
            .'background:#dc2626;border-color:#dc2626;color:#ffffff;outline:none;'
            .'}'
            .'[data-inaweb-report="1"]:hover .inaweb-report-ico,[data-inaweb-report="1"]:focus-visible .inaweb-report-ico{color:#ffffff}'
            .'@media(max-width:560px){.inaweb-foot-row{display:flex;width:100%;justify-content:center;text-align:center;gap:10px}}'
            .'</style>';

        $button = '<a href="'.$reportHref.'" data-inaweb-report="1" rel="nofollow" title="Laporkan kejanggalan pada situs ini">'
            .$flagIcon
            .'<span>Laporkan situs</span>'
            .'</a>';

        if (preg_match('/((?:©|&copy;)\s*\d{4}[^<]*?Supported By\s*<b>INAmikro<\/b>)/i', $html) === 1) {
            $updated = preg_replace(
                '/((?:©|&copy;)\s*\d{4}[^<]*?Supported By\s*<b>INAmikro<\/b>)/i',
                '<span class="inaweb-foot-row"><span class="inaweb-foot-copy">$1</span>'.$button.'</span>',
                $html,
                1,
            );

            if (is_string($updated)) {
                return stripos($updated, '</head>') !== false
                    ? (string) preg_replace('/<\/head>/i', $style."\n</head>", $updated, 1)
                    : $style."\n".$updated;
            }
        }

        $fallbackFooter = $style
            .'<div data-inaweb-report-bar="1" style="padding:14px 20px;text-align:center;font-size:12px;color:#475569;background:#f8fafc;border-top:1px solid rgba(148,163,184,.25)">'
            .'<span class="inaweb-foot-row">'.$button.'</span>'
            .'</div>';

        if (stripos($html, '</body>') !== false) {
            return (string) preg_replace('/<\/body>/i', $fallbackFooter."\n</body>", $html, 1);
        }

        return $html."\n".$fallbackFooter;
    }
}
