<?php

namespace Tests\Feature;

use App\Models\Site;
use App\Models\SiteReport;
use App\Models\User;
use App\Services\SiteHtmlSanitizer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SiteReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_published_site_displays_public_report_link_with_strict_csp(): void
    {
        $umkm = User::factory()->create([
            'business_name' => 'Warung Amanah',
            'slug' => 'warung-amanah-k4m9',
        ]);

        $html = SiteHtmlSanitizer::sanitize(
            '<!doctype html><html><body><h1>Warung Amanah</h1></body></html>',
            'Warung Amanah',
        );

        Site::factory()->for($umkm)->published()->create([
            'slug' => $umkm->slug,
            'rendered_html' => $html,
        ]);

        $response = $this->get('/inamikro/'.$umkm->slug);

        $response->assertOk();
        $response->assertSee('Laporkan situs');
        $response->assertSee('/inamikro/'.$umkm->slug.'/laporkan');
        $this->assertSame(SiteHtmlSanitizer::cspHeader(), (string) $response->headers->get('Content-Security-Policy'));
    }

    public function test_public_can_submit_report_and_site_stays_live_until_admin_reviews(): void
    {
        $umkm = User::factory()->create([
            'business_name' => 'Kedai Kopi Pagi',
            'slug' => 'kedai-kopi-pagi-7p2x',
        ]);

        $site = Site::factory()->for($umkm)->published()->create([
            'slug' => $umkm->slug,
            'content' => ['nama' => 'Kedai Kopi Pagi'],
            'rendered_html' => '<!doctype html><html><body><h1>Kedai Kopi Pagi</h1></body></html>',
        ]);

        $this->get('/inamikro/'.$umkm->slug.'/laporkan')
            ->assertOk()
            ->assertSee('Laporkan Situs UMKM')
            ->assertSee('Kedai Kopi Pagi');

        // Validation errors in Indonesian
        $this->from('/inamikro/'.$umkm->slug.'/laporkan')
            ->post('/inamikro/'.$umkm->slug.'/laporkan', [
                'reason_category' => 'invalid',
                'description' => 'pendek',
            ])
            ->assertRedirect('/inamikro/'.$umkm->slug.'/laporkan')
            ->assertSessionHasErrors(['reason_category', 'description']);

        // Valid public submission
        $submit = $this->post('/inamikro/'.$umkm->slug.'/laporkan', [
            'reason_category' => 'penipuan',
            'description' => 'Nomor rekening dan tautan pembayaran terlihat mencurigakan.',
            'reporter_contact' => 'pelapor@example.com',
        ]);

        $submit->assertRedirect('/inamikro/'.$umkm->slug.'/laporkan');
        $submit->assertSessionHas('report_submitted', true);

        $this->assertDatabaseHas('site_reports', [
            'site_id' => $site->id,
            'reason_category' => 'penipuan',
            'status' => 'open',
            'reporter_contact' => 'pelapor@example.com',
        ]);

        $this->assertDatabaseHas('admin_logs', [
            'title' => 'Laporan publik baru',
            'kind' => 'security',
            'who' => 'Kedai Kopi Pagi',
        ]);

        // Site MUST remain published until admin reviews it
        $this->assertSame('published', $site->fresh()?->status);
        $this->get('/inamikro/'.$umkm->slug)->assertOk();

        // Duplicate submission from the same IP within 1 hour is blocked gracefully
        $this->from('/inamikro/'.$umkm->slug.'/laporkan')
            ->post('/inamikro/'.$umkm->slug.'/laporkan', [
                'reason_category' => 'judi_ilegal',
                'description' => 'Laporan duplikat dari IP yang sama dalam 1 jam.',
            ])
            ->assertRedirect('/inamikro/'.$umkm->slug.'/laporkan')
            ->assertSessionHasErrors(['description']);

        $this->assertSame(1, SiteReport::where('site_id', $site->id)->count());
    }

    public function test_report_page_returns_404_for_draft_or_unknown_sites(): void
    {
        $umkm = User::factory()->create(['slug' => 'draf-usaha-ab12']);
        Site::factory()->for($umkm)->create([
            'slug' => $umkm->slug,
            'status' => 'draft',
        ]);

        $this->get('/inamikro/'.$umkm->slug.'/laporkan')->assertNotFound();
        $this->get('/inamikro/tidak-ada-zz99/laporkan')->assertNotFound();
    }

    public function test_admin_can_dismiss_report_keeping_site_live_and_can_takedown_or_suspend_from_report(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $umkm = User::factory()->create([
            'business_name' => 'Bakso Nusantara',
            'slug' => 'bakso-nusantara-m5q8',
        ]);
        $site = Site::factory()->for($umkm)->published()->create([
            'slug' => $umkm->slug,
            'content' => ['nama' => 'Bakso Nusantara'],
            'rendered_html' => '<!doctype html><html><body><h1>Bakso Nusantara</h1></body></html>',
        ]);

        $firstReport = SiteReport::factory()->create([
            'site_id' => $site->id,
            'reason_category' => 'tidak_sesuai',
            'description' => 'Saya kira ini bukan warung bakso asli.',
            'status' => 'open',
        ]);

        // Non-admin cannot resolve reports
        $this->actingAs($umkm)
            ->postJson("/api/admin/reports/{$firstReport->id}/resolve", [
                'action' => 'dismiss',
            ])
            ->assertForbidden();

        // Admin sees report in bootstrap payload
        $bootstrap = $this->actingAs($admin)->getJson('/api/admin/bootstrap');
        $bootstrap->assertOk();
        $bootstrap->assertJsonPath('reports.0.id', $firstReport->id);
        $bootstrap->assertJsonPath('reports.0.status', 'open');

        $umkmEntry = collect($bootstrap->json('umkm'))->firstWhere('id', $umkm->id);
        $this->assertSame(1, $umkmEntry['open_reports_count']);

        // 1. Admin dismisses false report -> site stays live!
        $dismissRes = $this->actingAs($admin)->postJson("/api/admin/reports/{$firstReport->id}/resolve", [
            'action' => 'dismiss',
            'admin_note' => 'Sudah dicek, konten sesuai usaha bakso UMKM.',
        ]);

        $dismissRes->assertOk();
        $dismissRes->assertJsonPath('report.status', 'dismissed');
        $this->assertSame('dismissed', $firstReport->fresh()?->status);
        $this->assertSame($admin->id, $firstReport->fresh()?->reviewed_by);
        $this->assertSame('published', $site->fresh()?->status);
        $this->get('/inamikro/'.$umkm->slug)->assertOk();

        // 2. Second valid report -> takedown requires admin_note, then takes down site & resolves report
        $secondReport = SiteReport::factory()->create([
            'site_id' => $site->id,
            'reason_category' => 'judi_ilegal',
            'description' => 'Terdapat banner promosi situs judi online di halaman.',
            'status' => 'open',
        ]);

        $this->actingAs($admin)
            ->postJson("/api/admin/reports/{$secondReport->id}/resolve", [
                'action' => 'takedown',
                'admin_note' => '',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['admin_note']);

        $takedownRes = $this->actingAs($admin)->postJson("/api/admin/reports/{$secondReport->id}/resolve", [
            'action' => 'takedown',
            'admin_note' => 'Terbukti melanggar ketentuan setelah peninjauan admin.',
        ]);

        $takedownRes->assertOk();
        $takedownRes->assertJsonPath('report.status', 'resolved');
        $takedownRes->assertJsonPath('umkm.status_key', 'suspended');
        $takedownRes->assertJsonPath('umkm.open_reports_count', 0);
        $this->assertSame('suspended', $site->fresh()?->status);
        $this->get('/inamikro/'.$umkm->slug)->assertNotFound();

        // 3. Third severe report -> suspend_user suspends UMKM account as well
        $thirdReport = SiteReport::factory()->create([
            'site_id' => $site->id,
            'reason_category' => 'penipuan',
            'description' => 'Pelanggaran berulang dan indikasi penipuan.',
            'status' => 'open',
        ]);

        $suspendRes = $this->actingAs($admin)->postJson("/api/admin/reports/{$thirdReport->id}/resolve", [
            'action' => 'suspend_user',
            'admin_note' => 'Pelanggaran berat berulang, akun dibekukan.',
        ]);

        $suspendRes->assertOk();
        $suspendRes->assertJsonPath('report.status', 'resolved');
        $suspendRes->assertJsonPath('umkm.is_suspended', true);
        $this->assertTrue($umkm->fresh()->isSuspended());
    }
}
