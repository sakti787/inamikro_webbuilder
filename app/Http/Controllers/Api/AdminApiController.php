<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\ResolveSiteReportRequest;
use App\Http\Requests\Api\ReviseSiteRequest;
use App\Http\Requests\Api\SaveAdminContactRequest;
use App\Http\Requests\Api\SaveAdminNoteRequest;
use App\Http\Requests\Api\SaveSiteRequest;
use App\Http\Requests\Api\SaveTemplateRequest;
use App\Http\Requests\Api\ToggleAutoApproveRequest;
use App\Http\Requests\Api\ToggleTemplateRequest;
use App\Models\AdminLog;
use App\Models\AppSetting;
use App\Models\Site;
use App\Models\SiteHistory;
use App\Models\SiteReport;
use App\Models\TemplateSetting;
use App\Models\User;
use App\Services\SlugService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminApiController extends Controller
{
    /**
     * Display names for the 8 official Studio templates.
     *
     * @var array<string, string>
     */
    private const array TEMPLATE_NAMES = [
        'warung' => 'Warung Rasa',
        'butik' => 'Butik Ayu',
        'jasa' => 'Jasa Pro',
        'toko' => 'Toko Kelontong',
        'warung-2' => 'Dapur Bunda',
        'butik-2' => 'Galeri Loka',
        'jasa-2' => 'Bengkel Sigap',
        'toko-2' => 'Sembako Jaya',
    ];

    /**
     * Return the full Admin Panel bootstrap dataset (UMKM, templates, settings, logs).
     *
     * @return array{
     *     umkm: array<int, array<string, mixed>>,
     *     templates: array<int, array{template_id: string, is_active: bool}>,
     *     settings: array{auto_approve: bool, admin_name: string, admin_whatsapp: string},
     *     logs: array<int, array<string, mixed>>
     * }
     */
    public static function bootstrapPayload(): array
    {
        $umkm = User::query()
            ->where('role', 'umkm')
            ->with([
                'site' => fn ($query) => $query
                    ->withCount([
                        'reports as open_reports_count' => fn ($reportQuery) => $reportQuery->where('status', 'open'),
                    ])
                    ->with([
                        'histories' => fn ($historyQuery) => $historyQuery->latest('id'),
                    ]),
            ])
            ->orderBy('id')
            ->get()
            ->map(fn (User $user): array => self::formatUmkmItem($user))
            ->values()
            ->all();

        return [
            'umkm' => $umkm,
            'templates' => TemplateSetting::allWithDefaults(),
            'settings' => self::settingsPayload(),
            'logs' => self::recentLogsPayload(),
            'reports' => self::reportsPayload(),
        ];
    }

    /**
     * Format a single UMKM user and its optional site/history into the Admin UI contract.
     *
     * @return array<string, mixed>
     */
    public static function formatUmkmItem(User $user): array
    {
        /** @var Site|null $site */
        $site = $user->relationLoaded('site') ? $user->getRelation('site') : $user->site()->first();
        $slug = $site?->slug ?? $user->slug;
        $statusKey = $site !== null ? (string) $site->status : 'draft';

        if (! in_array($statusKey, ['published', 'pending', 'draft', 'suspended'], true)) {
            $statusKey = 'draft';
        }

        $histories = [];
        if ($site !== null) {
            $historyCollection = $site->relationLoaded('histories')
                ? $site->histories->sortByDesc('id')->values()
                : $site->histories()->latest('id')->get();

            $histories = $historyCollection
                ->map(fn (SiteHistory $history): array => [
                    'id' => $history->id,
                    'title' => $history->title,
                    'text' => $history->description ?? '',
                    't' => $history->created_at?->locale('id')->diffForHumans() ?? 'Baru saja',
                    'at' => $history->created_at?->toIso8601String(),
                ])
                ->values()
                ->all();
        }

        return [
            'id' => $user->id,
            'has_site' => $site !== null,
            'email' => $user->email,
            'name' => $user->name,
            'business_name' => $user->business_name,
            'slug' => $slug,
            'public_url' => SlugService::publicUrl($slug),
            'status' => self::statusLabel($statusKey),
            'status_key' => $statusKey,
            'is_suspended' => $user->isSuspended(),
            'suspended_reason' => $user->suspended_reason,
            'changed' => $site?->updated_at?->locale('id')->diffForHumans() ?? 'Belum ada draf',
            'updated_at' => $site?->updated_at?->toIso8601String(),
            'note' => $site?->admin_note ?? '',
            'revision_note' => $site?->revision_note,
            'rendered_html' => $site?->rendered_html,
            'completeness' => self::computeCompleteness($site),
            'open_reports_count' => $site === null
                ? 0
                : (isset($site->open_reports_count)
                    ? (int) $site->open_reports_count
                    : $site->reports()->where('status', 'open')->count()),
            'history' => $histories,
            'state' => self::formatState($user, $site),
        ];
    }

    /**
     * Format a SiteReport entry for the Admin Panel review queue.
     *
     * @return array<string, mixed>
     */
    public static function formatReportItem(SiteReport $report): array
    {
        $site = $report->relationLoaded('site') ? $report->getRelation('site') : $report->site()->with('user')->first();
        /** @var User|null $owner */
        $owner = $site?->relationLoaded('user') ? $site->getRelation('user') : $site?->user()->first();
        $reviewer = $report->relationLoaded('reviewer') ? $report->getRelation('reviewer') : $report->reviewer()->first();

        $slug = (string) ($site?->slug ?? $owner?->slug ?? '');
        $siteStatusKey = $site !== null ? (string) $site->status : 'draft';
        if (! in_array($siteStatusKey, ['published', 'pending', 'draft', 'suspended'], true)) {
            $siteStatusKey = 'draft';
        }

        $businessName = $owner !== null
            ? self::umkmDisplayName($owner, $site)
            : ($slug !== '' ? $slug : 'Situs UMKM');

        return [
            'id' => $report->id,
            'site_id' => $report->site_id,
            'user_id' => $owner?->id,
            'business_name' => $businessName,
            'owner_email' => $owner?->email,
            'slug' => $slug,
            'public_url' => $slug !== '' ? SlugService::publicUrl($slug) : null,
            'site_status_key' => $siteStatusKey,
            'site_status' => self::statusLabel($siteStatusKey),
            'is_user_suspended' => $owner?->isSuspended() ?? false,
            'reason_category' => $report->reason_category,
            'reason_label' => $report->categoryLabel(),
            'description' => $report->description,
            'reporter_contact' => $report->reporter_contact,
            'status' => $report->status,
            'status_label' => $report->statusLabel(),
            'admin_note' => $report->admin_note ?? '',
            'reviewer_name' => $reviewer?->name,
            'reviewed_at' => $report->reviewed_at?->toIso8601String(),
            'reviewed_t' => $report->reviewed_at?->locale('id')->diffForHumans(),
            'at' => $report->created_at?->toIso8601String(),
            't' => $report->created_at?->locale('id')->diffForHumans() ?? 'Baru saja',
        ];
    }

    /**
     * Load public site reports ordered with pending ("open") reports first, then newest first.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function reportsPayload(int $limit = 150): array
    {
        return SiteReport::query()
            ->with(['site.user', 'reviewer:id,name'])
            ->orderByRaw("CASE WHEN status = 'open' THEN 0 ELSE 1 END")
            ->latest('id')
            ->limit($limit)
            ->get()
            ->map(fn (SiteReport $report): array => self::formatReportItem($report))
            ->values()
            ->all();
    }

    /**
     * Review and resolve a public site report with admin discretion (dismiss, mark resolved,
     * takedown site, or takedown + suspend UMKM account).
     */
    public function resolveReport(ResolveSiteReportRequest $request, SiteReport $report): JsonResponse
    {
        $action = (string) $request->validated('action');
        $note = trim((string) ($request->validated('admin_note') ?? ''));
        /** @var User $admin */
        $admin = $request->user();

        $site = $report->site()->with('user')->first();
        /** @var User|null $owner */
        $owner = $site?->user;
        $who = $owner !== null ? self::umkmDisplayName($owner, $site) : ($site?->slug ?? 'Situs UMKM');

        DB::transaction(function () use ($report, $site, $owner, $admin, $action, $note, $who): void {
            $now = now();

            if ($action === 'dismiss') {
                $report->update([
                    'status' => 'dismissed',
                    'admin_note' => $note !== '' ? $note : 'Hasil tinjauan admin: tidak ditemukan pelanggaran, situs tetap tayang.',
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => $now,
                ]);

                AdminLog::create([
                    'actor_id' => $admin->id,
                    'title' => 'Laporan publik diabaikan',
                    'description' => $note !== '' ? $note : 'Admin meninjau laporan dan menilai situs aman.',
                    'who' => $who,
                    'kind' => 'security',
                ]);

                return;
            }

            if ($action === 'resolve_only') {
                $report->update([
                    'status' => 'resolved',
                    'admin_note' => $note !== '' ? $note : 'Laporan selesai ditinjau oleh admin pendamping.',
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => $now,
                ]);

                AdminLog::create([
                    'actor_id' => $admin->id,
                    'title' => 'Laporan publik selesai ditinjau',
                    'description' => $note !== '' ? $note : 'Admin menyelesaikan peninjauan laporan publik.',
                    'who' => $who,
                    'kind' => 'security',
                ]);

                return;
            }

            if ($site !== null) {
                $site->update([
                    'status' => 'suspended',
                    'revision_note' => $note,
                ]);

                SiteHistory::create([
                    'site_id' => $site->id,
                    'actor_id' => $admin->id,
                    'title' => $action === 'suspend_user'
                        ? 'Situs diturunkan & akun dibekukan (Laporan publik)'
                        : 'Situs diturunkan (Laporan publik)',
                    'description' => $note,
                ]);

                SiteReport::query()
                    ->where('site_id', $site->id)
                    ->where(function ($query) use ($report): void {
                        $query->where('status', 'open')->orWhere('id', $report->id);
                    })
                    ->update([
                        'status' => 'resolved',
                        'admin_note' => $note,
                        'reviewed_by' => $admin->id,
                        'reviewed_at' => $now,
                    ]);
            } else {
                $report->update([
                    'status' => 'resolved',
                    'admin_note' => $note,
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => $now,
                ]);
            }

            if ($action === 'suspend_user' && $owner !== null && $owner->role === 'umkm') {
                $owner->update([
                    'suspended_at' => $now,
                    'suspended_reason' => $note,
                ]);
            }

            AdminLog::create([
                'actor_id' => $admin->id,
                'title' => $action === 'suspend_user'
                    ? 'Akun dibekukan dari laporan publik'
                    : 'Situs diturunkan dari laporan publik',
                'description' => $note,
                'who' => $who,
                'kind' => 'security',
            ]);
        });

        $freshReport = $report->fresh(['site.user', 'reviewer']);
        $freshOwner = $owner !== null
            ? $owner->fresh([
                'site' => fn ($query) => $query
                    ->withCount(['reports as open_reports_count' => fn ($q) => $q->where('status', 'open')])
                    ->with(['histories' => fn ($h) => $h->latest('id')]),
            ])
            : null;

        return response()->json([
            'report' => self::formatReportItem($freshReport),
            'reports' => self::reportsPayload(),
            'umkm' => $freshOwner !== null ? self::formatUmkmItem($freshOwner) : null,
            'logs' => self::recentLogsPayload(),
        ]);
    }

    /**
     * Format an AdminLog entry for API responses.
     *
     * @return array<string, mixed>
     */
    public static function formatLogItem(AdminLog $log): array
    {
        return [
            'id' => $log->id,
            'title' => $log->title,
            'text' => $log->description ?? '',
            'who' => $log->who,
            'kind' => $log->kind,
            'actor' => $log->actor?->name,
            'actor_role' => $log->actor?->role,
            'at' => $log->created_at?->toIso8601String(),
        ];
    }

    /**
     * Return the full Admin Panel bootstrap JSON payload.
     */
    public function bootstrap(): JsonResponse
    {
        return response()->json(self::bootstrapPayload());
    }

    /**
     * Return paginated admin activity logs (8 entries per page by default, newest first)
     * with optional search (`q`) and category (`kind`) filters.
     */
    public function logs(Request $request): JsonResponse
    {
        $query = AdminLog::query()
            ->with('actor:id,name,role')
            ->latest('id');

        $kind = trim((string) $request->query('kind', ''));
        if ($kind !== '' && $kind !== 'semua') {
            if ($kind === 'approve') {
                $query->whereIn('kind', ['approve', 'auto']);
            } elseif (in_array($kind, ['auto', 'revise', 'note', 'template', 'settings', 'general', 'security'], true)) {
                $query->where('kind', $kind);
            }
        }

        $search = trim((string) $request->query('q', ''));
        if ($search !== '') {
            $like = '%'.$search.'%';
            $query->where(function ($builder) use ($like): void {
                $builder->where('title', 'like', $like)
                    ->orWhere('description', 'like', $like)
                    ->orWhere('who', 'like', $like)
                    ->orWhereHas('actor', fn ($actorQ) => $actorQ->where('name', 'like', $like));
            });
        }

        $perPage = min(max((int) $request->query('per_page', 8), 1), 200);
        $paginator = $query->paginate($perPage);

        $items = $paginator->getCollection()
            ->map(fn (AdminLog $log): array => self::formatLogItem($log))
            ->values()
            ->all();

        return response()->json([
            'items' => $items,
            'page' => $paginator->currentPage(),
            'pages' => max(1, $paginator->lastPage()),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    /**
     * Approve a complete UMKM site for publication.
     */
    public function approve(Request $request, User $user): JsonResponse
    {
        $site = $this->resolveUmkmSite($user);
        $content = is_array($site->content) ? $site->content : [];

        if (trim((string) $site->rendered_html) === '' || ! SaveSiteRequest::hasCompletePublishContent($content)) {
            throw ValidationException::withMessages([
                'site' => [
                    'Situs belum memenuhi 4/4 syarat wajib atau belum memiliki pratinjau HTML. Gunakan tombol Minta revisi untuk mengembalikan ke UMKM.',
                ],
            ]);
        }

        /** @var User $admin */
        $admin = $request->user();

        DB::transaction(function () use ($user, $site, $admin): void {
            $site->update([
                'status' => 'published',
                'published_at' => now(),
                'revision_note' => null,
            ]);

            $this->recordModeration(
                $user,
                $site,
                $admin,
                'Disetujui tayang',
                'Admin pendamping menyetujui situs untuk tayang.',
                'approve',
            );
        });

        return $this->umkmMutationResponse($user);
    }

    /**
     * Return a UMKM site back to draft with an actionable revision note while preserving admin_note.
     */
    public function revise(ReviseSiteRequest $request, User $user): JsonResponse
    {
        $site = $this->resolveUmkmSite($user);
        $reason = (string) $request->validated('reason');
        /** @var User $admin */
        $admin = $request->user();

        DB::transaction(function () use ($user, $site, $admin, $reason): void {
            $site->update([
                'status' => 'draft',
                'revision_note' => $reason,
            ]);

            $this->recordModeration(
                $user,
                $site,
                $admin,
                'Diminta revisi',
                $reason,
                'revise',
            );
        });

        return $this->umkmMutationResponse($user);
    }

    /**
     * Immediately take down a UMKM site from public access and log a security event.
     */
    public function takedown(ReviseSiteRequest $request, User $user): JsonResponse
    {
        $site = $this->resolveUmkmSite($user);
        $reason = (string) $request->validated('reason');
        /** @var User $admin */
        $admin = $request->user();

        DB::transaction(function () use ($user, $site, $admin, $reason): void {
            $site->update([
                'status' => 'suspended',
                'revision_note' => $reason,
            ]);

            $this->recordModeration(
                $user,
                $site,
                $admin,
                'Situs diturunkan (Takedown)',
                $reason,
                'security',
            );
        });

        return $this->umkmMutationResponse($user);
    }

    /**
     * Suspend a UMKM user account and immediately take down their live or pending site.
     */
    public function suspendUser(ReviseSiteRequest $request, User $user): JsonResponse
    {
        if ($user->role !== 'umkm') {
            abort(404);
        }

        $reason = (string) $request->validated('reason');
        /** @var User $admin */
        $admin = $request->user();

        DB::transaction(function () use ($user, $admin, $reason): void {
            $user->update([
                'suspended_at' => now(),
                'suspended_reason' => $reason,
            ]);

            $site = $user->site()->first();
            if ($site !== null && in_array($site->status, ['published', 'pending'], true)) {
                $site->update([
                    'status' => 'suspended',
                    'revision_note' => $reason,
                ]);

                SiteHistory::create([
                    'site_id' => $site->id,
                    'actor_id' => $admin->id,
                    'title' => 'Situs diturunkan (Akun dibekukan)',
                    'description' => $reason,
                ]);
            }

            AdminLog::create([
                'actor_id' => $admin->id,
                'title' => 'Akun UMKM dibekukan',
                'description' => $reason,
                'who' => self::umkmDisplayName($user, $site),
                'kind' => 'security',
            ]);
        });

        return $this->umkmMutationResponse($user);
    }

    /**
     * Lift suspension from a UMKM user account and log the action.
     */
    public function unsuspendUser(Request $request, User $user): JsonResponse
    {
        if ($user->role !== 'umkm') {
            abort(404);
        }

        /** @var User $admin */
        $admin = $request->user();

        DB::transaction(function () use ($user, $admin): void {
            $user->update([
                'suspended_at' => null,
                'suspended_reason' => null,
            ]);

            $site = $user->site()->first();

            AdminLog::create([
                'actor_id' => $admin->id,
                'title' => 'Akun UMKM diaktifkan kembali',
                'description' => 'Pembekuan akun dicabut oleh admin pendamping.',
                'who' => self::umkmDisplayName($user, $site),
                'kind' => 'security',
            ]);
        });

        return $this->umkmMutationResponse($user);
    }

    /**
     * Update the internal admin note on a UMKM site without altering revision_note.
     */
    public function saveNote(SaveAdminNoteRequest $request, User $user): JsonResponse
    {
        $site = $this->resolveUmkmSite($user);
        $note = trim((string) ($request->validated('note') ?? ''));
        $description = $note !== '' ? $note : 'Catatan dikosongkan.';
        /** @var User $admin */
        $admin = $request->user();

        DB::transaction(function () use ($user, $site, $admin, $note, $description): void {
            $site->update([
                'admin_note' => $note !== '' ? $note : null,
            ]);

            $this->recordModeration(
                $user,
                $site,
                $admin,
                'Catatan diperbarui',
                $description,
                'note',
            );
        });

        return $this->umkmMutationResponse($user);
    }

    /**
     * Activate or deactivate a Studio template and record an activity log.
     */
    public function toggleTemplate(ToggleTemplateRequest $request, string $templateId): JsonResponse
    {
        $validated = $request->validated();
        $resolvedTemplateId = (string) $validated['template_id'];
        $isActive = (bool) $validated['is_active'];
        $existing = TemplateSetting::findEffective($resolvedTemplateId);
        $templateName = (string) ($existing['name'] ?? self::TEMPLATE_NAMES[$resolvedTemplateId] ?? $resolvedTemplateId);
        /** @var User $admin */
        $admin = $request->user();

        DB::transaction(function () use ($resolvedTemplateId, $isActive, $templateName, $admin): void {
            TemplateSetting::query()->updateOrCreate(
                ['template_id' => $resolvedTemplateId],
                ['is_active' => $isActive, 'is_deleted' => false],
            );

            AdminLog::create([
                'actor_id' => $admin->id,
                'title' => $isActive ? 'Template diaktifkan' : 'Template dinonaktifkan',
                'description' => $templateName.' '.($isActive ? 'kini aktif dipakai UMKM.' : 'tidak lagi dipakai UMKM.'),
                'who' => mb_substr($templateName, 0, 150),
                'kind' => 'template',
            ]);
        });

        return response()->json([
            'template' => TemplateSetting::findEffective($resolvedTemplateId) ?? [
                'template_id' => $resolvedTemplateId,
                'is_active' => $isActive,
            ],
            'templates' => TemplateSetting::allWithDefaults(),
            'logs' => self::recentLogsPayload(),
        ]);
    }

    /**
     * Create a new Studio template configuration and record an activity log.
     */
    public function storeTemplate(SaveTemplateRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $templateId = TemplateSetting::generateUniqueTemplateId((string) $validated['name']);
        $name = (string) $validated['name'];
        $category = (string) $validated['category'];
        $layout = isset($validated['layout']) && $validated['layout'] !== ''
            ? (string) $validated['layout']
            : match ($category) {
                'fashion' => 'butik',
                'jasa' => 'jasa',
                'retail' => 'toko',
                default => 'warung',
            };
        $isActive = array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : true;
        $rawCustomHtml = isset($validated['custom_html']) ? (string) $validated['custom_html'] : '';
        $customHtml = trim($rawCustomHtml) !== '' ? $rawCustomHtml : null;
        /** @var User $admin */
        $admin = $request->user();

        DB::transaction(function () use ($templateId, $validated, $name, $category, $layout, $isActive, $customHtml, $admin): void {
            TemplateSetting::query()->create([
                'template_id' => $templateId,
                'name' => $name,
                'category' => $category,
                'layout' => $layout,
                'variant' => (bool) ($validated['variant'] ?? false),
                'blurb' => (string) $validated['blurb'],
                'tag1' => trim((string) ($validated['tag1'] ?? '')) ?: 'Katalog',
                'tag2' => trim((string) ($validated['tag2'] ?? '')) ?: '1 halaman',
                'badge' => trim((string) ($validated['badge'] ?? '')),
                'brand_color' => (string) $validated['brand_color'],
                'product_label' => trim((string) ($validated['product_label'] ?? '')) ?: 'Produk',
                'custom_html' => $customHtml,
                'is_active' => $isActive,
                'is_deleted' => false,
            ]);

            AdminLog::create([
                'actor_id' => $admin->id,
                'title' => 'Template ditambahkan',
                'description' => "Template baru {$name} ({$validated['category']}) ditambahkan.",
                'who' => mb_substr($name, 0, 150),
                'kind' => 'template',
            ]);
        });

        return response()->json([
            'template' => TemplateSetting::findEffective($templateId),
            'templates' => TemplateSetting::allWithDefaults(),
            'logs' => self::recentLogsPayload(),
        ], 201);
    }

    /**
     * Update metadata for an existing built-in or custom Studio template.
     */
    public function updateTemplate(SaveTemplateRequest $request, string $templateId): JsonResponse
    {
        $existing = TemplateSetting::findEffective($templateId);

        if ($existing === null) {
            throw ValidationException::withMessages([
                'template_id' => ['Template yang dipilih tidak valid.'],
            ]);
        }

        $validated = $request->validated();
        $name = (string) $validated['name'];
        $category = (string) $validated['category'];
        $layout = isset($validated['layout']) && $validated['layout'] !== ''
            ? (string) $validated['layout']
            : (string) $existing['layout'];
        $variant = array_key_exists('variant', $validated)
            ? (bool) $validated['variant']
            : (bool) $existing['variant'];
        $isActive = array_key_exists('is_active', $validated)
            ? (bool) $validated['is_active']
            : (bool) $existing['is_active'];
        $customHtml = array_key_exists('custom_html', $validated)
            ? (trim((string) ($validated['custom_html'] ?? '')) !== '' ? (string) $validated['custom_html'] : null)
            : $existing['custom_html'];
        /** @var User $admin */
        $admin = $request->user();

        DB::transaction(function () use ($templateId, $validated, $name, $category, $layout, $variant, $isActive, $customHtml, $admin): void {
            TemplateSetting::query()->updateOrCreate(
                ['template_id' => $templateId],
                [
                    'name' => $name,
                    'category' => $category,
                    'layout' => $layout,
                    'variant' => $variant,
                    'blurb' => (string) $validated['blurb'],
                    'tag1' => trim((string) ($validated['tag1'] ?? '')) ?: 'Katalog',
                    'tag2' => trim((string) ($validated['tag2'] ?? '')) ?: '1 halaman',
                    'badge' => trim((string) ($validated['badge'] ?? '')),
                    'brand_color' => (string) $validated['brand_color'],
                    'product_label' => trim((string) ($validated['product_label'] ?? '')) ?: 'Produk',
                    'custom_html' => $customHtml,
                    'is_active' => $isActive,
                    'is_deleted' => false,
                ],
            );

            AdminLog::create([
                'actor_id' => $admin->id,
                'title' => 'Template diperbarui',
                'description' => "Pengaturan template {$name} ({$validated['category']}) diperbarui.",
                'who' => mb_substr($name, 0, 150),
                'kind' => 'template',
            ]);
        });

        return response()->json([
            'template' => TemplateSetting::findEffective($templateId),
            'templates' => TemplateSetting::allWithDefaults(),
            'logs' => self::recentLogsPayload(),
        ]);
    }

    /**
     * Delete an unused Studio template (soft-deleting built-ins or removing custom rows).
     */
    public function destroyTemplate(Request $request, string $templateId): JsonResponse
    {
        $existing = TemplateSetting::findEffective($templateId);

        if ($existing === null) {
            throw ValidationException::withMessages([
                'template_id' => ['Template yang dipilih tidak valid.'],
            ]);
        }

        if (count(TemplateSetting::validTemplateIds()) <= 1) {
            throw ValidationException::withMessages([
                'template_id' => ['Minimal harus tersisa satu template di sistem.'],
            ]);
        }

        $usageCount = Site::query()->where('template_id', $templateId)->count();

        if ($usageCount > 0) {
            throw ValidationException::withMessages([
                'template_id' => ["Template masih digunakan oleh {$usageCount} situs UMKM. Nonaktifkan saja bila tidak ingin dipakai UMKM baru."],
            ]);
        }

        $name = (string) $existing['name'];
        /** @var User $admin */
        $admin = $request->user();

        DB::transaction(function () use ($templateId, $name, $admin): void {
            if (TemplateSetting::isBuiltIn($templateId)) {
                TemplateSetting::query()->updateOrCreate(
                    ['template_id' => $templateId],
                    [
                        'is_active' => false,
                        'is_deleted' => true,
                    ],
                );
            } else {
                TemplateSetting::query()->where('template_id', $templateId)->delete();
            }

            AdminLog::create([
                'actor_id' => $admin->id,
                'title' => 'Template dihapus',
                'description' => "Template {$name} dihapus dari daftar template.",
                'who' => mb_substr($name, 0, 150),
                'kind' => 'template',
            ]);
        });

        return response()->json([
            'deleted' => true,
            'template_id' => $templateId,
            'templates' => TemplateSetting::allWithDefaults(),
            'logs' => self::recentLogsPayload(),
        ]);
    }

    /**
     * Toggle automatic approval and batch-publish eligible complete pending sites when enabled.
     */
    public function toggleAutoApprove(ToggleAutoApproveRequest $request): JsonResponse
    {
        $enabled = (bool) $request->validated('auto_approve');
        /** @var User $admin */
        $admin = $request->user();
        $approvedCount = 0;

        DB::transaction(function () use ($enabled, $admin, &$approvedCount): void {
            AppSetting::setValue('auto_approve', $enabled ? '1' : '0');

            AdminLog::create([
                'actor_id' => $admin->id,
                'title' => $enabled ? 'Auto setujui diaktifkan' : 'Auto setujui dimatikan',
                'description' => $enabled
                    ? 'Situs dengan 4/4 syarat langsung tayang.'
                    : 'Setiap situs kembali ditinjau manual.',
                'who' => 'Pengaturan antrean',
                'kind' => 'settings',
            ]);

            if (! $enabled) {
                return;
            }

            $pendingSites = Site::query()
                ->with('user')
                ->where('status', 'pending')
                ->get();

            foreach ($pendingSites as $site) {
                $content = is_array($site->content) ? $site->content : [];

                if (trim((string) $site->rendered_html) === '' || ! SaveSiteRequest::hasCompletePublishContent($content)) {
                    continue;
                }

                $site->update([
                    'status' => 'published',
                    'published_at' => now(),
                    'revision_note' => null,
                ]);

                if ($site->user !== null) {
                    $this->recordModeration(
                        $site->user,
                        $site,
                        $admin,
                        'Disetujui otomatis',
                        'Auto setujui aktif: 4 dari 4 syarat terpenuhi.',
                        'auto',
                    );
                }

                $approvedCount++;
            }
        });

        return response()->json([
            'auto_approve' => $enabled,
            'approved_count' => $approvedCount,
            ...self::bootstrapPayload(),
        ]);
    }

    /**
     * Save the companion admin name and normalized WhatsApp contact number.
     */
    public function saveContact(SaveAdminContactRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $adminName = trim((string) ($validated['admin_name'] ?? ''));

        if ($adminName === '') {
            $adminName = 'Tim INAmikro';
        }

        $adminWhatsapp = trim((string) ($validated['admin_whatsapp'] ?? ''));
        /** @var User $admin */
        $admin = $request->user();

        DB::transaction(function () use ($adminName, $adminWhatsapp, $admin): void {
            AppSetting::setValue('admin_name', $adminName);
            AppSetting::setValue('admin_whatsapp', $adminWhatsapp);

            AdminLog::create([
                'actor_id' => $admin->id,
                'title' => 'Kontak pendamping diperbarui',
                'description' => $adminWhatsapp !== ''
                    ? "Nama: {$adminName} · WhatsApp: {$adminWhatsapp}"
                    : "Nama: {$adminName} · WhatsApp dikosongkan.",
                'who' => 'Pengaturan',
                'kind' => 'settings',
            ]);
        });

        return response()->json([
            'settings' => self::settingsPayload(),
            'contact' => AppSetting::adminContact(),
            'logs' => self::recentLogsPayload(),
        ]);
    }

    /**
     * Ensure the route target user is a UMKM account and already has a site record.
     */
    private function resolveUmkmSite(User $user): Site
    {
        if ($user->role !== 'umkm') {
            abort(404);
        }

        /** @var Site|null $site */
        $site = $user->site()->first();

        if ($site === null) {
            throw ValidationException::withMessages([
                'site' => ['UMKM ini belum membuat draf situs di Studio.'],
            ]);
        }

        return $site;
    }

    /**
     * Persist synchronized site history and admin audit log entries for a moderation event.
     */
    private function recordModeration(
        User $umkmUser,
        Site $site,
        User $admin,
        string $title,
        string $description,
        string $logKind,
    ): void {
        SiteHistory::create([
            'site_id' => $site->id,
            'actor_id' => $admin->id,
            'title' => $title,
            'description' => $description,
        ]);

        AdminLog::create([
            'actor_id' => $admin->id,
            'title' => $title,
            'description' => $description,
            'who' => self::umkmDisplayName($umkmUser, $site),
            'kind' => $logKind,
        ]);
    }

    /**
     * Return a refreshed UMKM item and recent logs payload after a site mutation.
     */
    private function umkmMutationResponse(User $user): JsonResponse
    {
        $user->load([
            'site' => fn ($query) => $query->with([
                'histories' => fn ($historyQuery) => $historyQuery->latest('id'),
            ]),
        ]);

        return response()->json([
            'umkm' => self::formatUmkmItem($user),
            'logs' => self::recentLogsPayload(),
        ]);
    }

    /**
     * Return normalized application settings for the Admin Panel.
     *
     * @return array{auto_approve: bool, admin_name: string, admin_whatsapp: string}
     */
    private static function settingsPayload(): array
    {
        $contact = AppSetting::adminContact();

        return [
            'auto_approve' => AppSetting::autoApproveEnabled(),
            'admin_name' => $contact['name'],
            'admin_whatsapp' => $contact['whatsapp'],
        ];
    }

    /**
     * Fetch the latest admin activity logs ordered newest first.
     *
     * @return array<int, array<string, mixed>>
     */
    private static function recentLogsPayload(int $limit = 200): array
    {
        return AdminLog::query()
            ->with('actor:id,name,role')
            ->latest('id')
            ->limit($limit)
            ->get()
            ->map(fn (AdminLog $log): array => self::formatLogItem($log))
            ->values()
            ->all();
    }

    /**
     * Compute how many of the 4 required publish checklist fields are populated.
     */
    private static function computeCompleteness(?Site $site): int
    {
        if ($site === null) {
            return 0;
        }

        $content = is_array($site->content) ? $site->content : [];
        $score = 0;

        if (trim((string) ($content['nama'] ?? '')) !== '') {
            $score++;
        }

        if (trim((string) ($content['wa'] ?? '')) !== '') {
            $score++;
        }

        if (trim((string) ($content['jam'] ?? '')) !== '') {
            $score++;
        }

        if (SaveSiteRequest::hasNamedProduct($content['produk'] ?? null)) {
            $score++;
        }

        return $score;
    }

    /**
     * Build a normalized template state array compatible with templates.js.
     *
     * @return array<string, mixed>
     */
    private static function formatState(User $user, ?Site $site): array
    {
        $content = ($site !== null && is_array($site->content)) ? $site->content : [];
        $templateId = $site?->template_id ?? 'warung';

        return [
            'template' => $templateId,
            'variant' => (bool) ($content['variant'] ?? str_ends_with($templateId, '-2')),
            'brand' => $site?->brand_color ?? '#dc2626',
            'nama' => $site !== null ? (string) ($content['nama'] ?? '') : $user->business_name,
            'tagline' => (string) ($content['tagline'] ?? ''),
            'kategori' => (string) ($content['kategori'] ?? ''),
            'deskripsi' => (string) ($content['deskripsi'] ?? ''),
            'heroImg' => (string) ($content['heroImg'] ?? ''),
            'wa' => (string) ($content['wa'] ?? ''),
            'ig' => (string) ($content['ig'] ?? ''),
            'tiktok' => (string) ($content['tiktok'] ?? ''),
            'fb' => (string) ($content['fb'] ?? ''),
            'shopee' => (string) ($content['shopee'] ?? ''),
            'tokopedia' => (string) ($content['tokopedia'] ?? ''),
            'alamat' => (string) ($content['alamat'] ?? ''),
            'jam' => (string) ($content['jam'] ?? ''),
            'produk' => is_array($content['produk'] ?? null) ? array_values($content['produk']) : [],
        ];
    }

    /**
     * Map an internal site status key to its Indonesian UI label.
     */
    private static function statusLabel(string $statusKey): string
    {
        return match ($statusKey) {
            'published' => 'Tayang',
            'pending' => 'Menunggu',
            'suspended' => 'Ditangguhkan',
            default => 'Draf',
        };
    }

    /**
     * Resolve the UMKM display name used in admin activity logs.
     */
    private static function umkmDisplayName(User $user, ?Site $site): string
    {
        $contentName = ($site !== null && is_array($site->content))
            ? trim((string) ($site->content['nama'] ?? ''))
            : '';

        $name = $contentName !== '' ? $contentName : (string) $user->business_name;

        return mb_substr($name, 0, 150);
    }
}
