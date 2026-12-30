@php
  $initial = mb_strtoupper(mb_substr(trim((string) ($user->name ?: 'A')), 0, 1));
@endphp
<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="csrf-token" content="{{ csrf_token() }}" />
  <title>Panel Pendamping — INAweb Studio</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="{{ asset('admin-assets/style.css') }}?v={{ filemtime(public_path('admin-assets/style.css')) }}" />
</head>
<body>

<header class="topbar">
  <button
    type="button"
    class="mobile-menu-btn"
    id="mobileMenuBtn"
    aria-label="Buka menu navigasi"
    aria-expanded="false"
    aria-controls="adminRail"
  >
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
  </button>
  <a class="brand" href="#" data-view="dashboard">
    <img src="{{ asset('images/logo.png') }}" alt="INAmikro" class="brand-logo" />
  </a>
  <div class="topbar-right">
    <div class="profile-wrap">
      <button
        type="button"
        class="avatar"
        id="adminAvatarBtn"
        title="Detail akun {{ $user->name }}"
        aria-haspopup="true"
        aria-expanded="false"
        aria-controls="adminProfilePop"
      >{{ $initial }}</button>

      <div class="profile-pop" id="adminProfilePop" role="region" aria-label="Detail profil admin" hidden>
        <div class="profile-head">
          <div class="avatar avatar-lg" aria-hidden="true">{{ $initial }}</div>
          <div class="profile-id">
            <b>{{ $user->name }}</b>
            <small>{{ $user->email }}</small>
          </div>
        </div>

        <div class="profile-meta">
          <div class="profile-row">
            <span>Peran akun</span>
            <span class="profile-role">{{ strtoupper((string) ($user->role ?: 'admin')) }}</span>
          </div>
        </div>

        <form method="POST" action="{{ route('logout') }}" class="logout-form">
          @csrf
          <button type="submit" class="profile-logout">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
            <span>Keluar</span>
          </button>
        </form>
      </div>
    </div>
  </div>
</header>

<div class="rail-backdrop" id="railBackdrop" hidden></div>

<div class="layout">
  <aside class="rail" id="adminRail">
    <div class="rail-head-row">
      <div class="rail-label">MENU ADMIN</div>
      <button type="button" class="rail-close-btn" id="mobileMenuClose" aria-label="Tutup menu">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
    <nav class="side-nav" id="sideNav" aria-label="Navigasi admin">
      <button class="side-link is-active" data-view="dashboard" type="button">
        <span class="side-ico" aria-hidden="true">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>
        </span>
        <span class="side-txt">Beranda</span>
      </button>

      <div class="nav-group is-open" data-nav-group="umkm">
        <button class="nav-group-toggle" type="button" aria-expanded="true">
          <span class="side-ico" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/></svg>
          </span>
          <span class="side-txt">Kelola UMKM</span>
          <svg class="nav-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <div class="nav-sub">
          <button class="side-link side-sublink" data-view="umkm" type="button">
            <span class="side-ico" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </span>
            <span class="side-txt">Daftar UMKM</span>
          </button>
          <button class="side-link side-sublink" data-view="antrean" type="button">
            <span class="side-ico" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="m9 12 2 2 4-4"/></svg>
            </span>
            <span class="side-txt">Antrian Tayang</span>
            <b class="nav-count" id="navQueue">0</b>
          </button>
          <button class="side-link side-sublink" data-view="laporan" type="button">
            <span class="side-ico" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
            </span>
            <span class="side-txt">Laporan Publik</span>
            <b class="nav-count" id="navReports">0</b>
          </button>
        </div>
      </div>

      <div class="nav-group is-open" data-nav-group="monitoring">
        <button class="nav-group-toggle" type="button" aria-expanded="true">
          <span class="side-ico" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>
          </span>
          <span class="side-txt">Monitoring</span>
          <svg class="nav-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <div class="nav-sub">
          <button class="side-link side-sublink" data-view="statistik" type="button">
            <span class="side-ico" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9"/><path d="M21 3v6h-6"/><path d="M21 3l-7 7"/></svg>
            </span>
            <span class="side-txt">Statistik</span>
          </button>
          <button class="side-link side-sublink" data-view="log" type="button">
            <span class="side-ico" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </span>
            <span class="side-txt">Aktivitas</span>
          </button>
        </div>
      </div>

      <div class="nav-group is-open" data-nav-group="sistem">
        <button class="nav-group-toggle" type="button" aria-expanded="true">
          <span class="side-ico" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
          </span>
          <span class="side-txt">Sistem</span>
          <svg class="nav-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <div class="nav-sub">
          <button class="side-link side-sublink" data-view="template" type="button">
            <span class="side-ico" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>
            </span>
            <span class="side-txt">Template</span>
          </button>
          <button class="side-link side-sublink" data-view="pengaturan" type="button">
            <span class="side-ico" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </span>
            <span class="side-txt">Pengaturan</span>
          </button>
        </div>
      </div>
    </nav>
  </aside>

  <main class="stage">

    <!-- BERANDA -->
    <section class="view" id="view-dashboard">
      <div class="stage-head dash-head">
        <div>
          <span class="eyebrow">Ringkasan Harian</span>
          <h1>Halo, {{ $user->name ?: 'Admin Pendamping' }}</h1>
          <p class="lead" id="dashGreetingSub">Pantau perkembangan UMKM dan bantu mereka sampai situsnya tayang.</p>
        </div>
        <div class="stage-actions">
          <button class="btn btn-outline btn-sm" data-view="statistik" type="button">Lihat statistik</button>
          <button class="btn btn-primary btn-sm" data-view="umkm" type="button">Kelola UMKM</button>
        </div>
      </div>

      <div class="stat-kpi-grid cols-5" id="statCards"></div>

      <div class="dash-grid">
        <div class="panel stat-panel">
          <div class="panel-head stat-panel-head">
            <div>
              <b>Perlu Tindakan &amp; Tindak Lanjut</b>
              <p class="stat-panel-sub" id="dashActionSub">Antrian publikasi, laporan warga, dan UMKM yang masih draf</p>
            </div>
            <button class="btn-nav btn-nav-subtle" data-view="antrean" type="button">
              <span>Lihat antrian</span>
              <svg class="nav-ico nav-ico-right" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            </button>
          </div>
          <div id="actionList"></div>
        </div>

        <div class="dash-side">
          <div class="panel stat-panel">
            <div class="panel-head stat-panel-head">
              <div>
                <b>Ringkasan Publikasi &amp; Sistem</b>
                <p class="stat-panel-sub">Status tayang dan pengaturan pendampingan</p>
              </div>
            </div>
            <div id="dashHealth"></div>
          </div>

          <div class="panel stat-panel">
            <div class="panel-head stat-panel-head">
              <div>
                <b>Aksi Cepat</b>
                <p class="stat-panel-sub">Pintasan ke menu utama admin</p>
              </div>
            </div>
            <div class="dash-shortcuts">
              <button class="dash-shortcut" data-view="umkm" type="button">
                <span class="dash-sc-ico tone-slate">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                </span>
                <span><b>Daftar UMKM</b><small>Direktori &amp; detail</small></span>
              </button>
              <button class="dash-shortcut" data-view="antrean" type="button">
                <span class="dash-sc-ico tone-green">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="m9 12 2 2 4-4"/></svg>
                </span>
                <span><b>Antrian Tayang</b><small>Verifikasi situs</small></span>
              </button>
              <button class="dash-shortcut" data-view="template" type="button">
                <span class="dash-sc-ico tone-blue">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>
                </span>
                <span><b>Kelola Template</b><small>Edit &amp; tambah HTML</small></span>
              </button>
              <button class="dash-shortcut" data-view="laporan" type="button">
                <span class="dash-sc-ico tone-hot">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
                </span>
                <span><b>Laporan Publik</b><small>Moderasi keamanan</small></span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head stat-panel-head">
          <div>
            <b>Aktivitas Terakhir</b>
            <p class="stat-panel-sub">Catatan terbaru dari tindakan admin pendamping dan UMKM</p>
          </div>
          <button class="btn-nav btn-nav-subtle" data-view="log" type="button">
            <span>Lihat semua log</span>
            <svg class="nav-ico nav-ico-right" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
          </button>
        </div>
        <div id="dashboardLogs"></div>
      </div>
    </section>

    <!-- DAFTAR UMKM -->
    <section class="view" id="view-umkm" hidden>
      <div class="stage-head">
        <div><span class="eyebrow">Direktori UMKM</span><h1>Daftar UMKM</h1><p class="lead">Satu akun, satu landing page. Cari nama usaha atau saring berdasarkan status.</p></div>
      </div>
      <div class="toolbar">
        <input class="input search" id="umkmSearch" type="search" placeholder="Cari nama usaha, email, atau slug..." aria-label="Cari UMKM" />
        <div class="chips" id="umkmFilters">
          <button class="chip is-active" data-status="semua" type="button">Semua</button>
          <button class="chip" data-status="Menunggu" type="button">Menunggu</button>
          <button class="chip" data-status="Tayang" type="button">Tayang</button>
          <button class="chip" data-status="Draf" type="button">Draf</button>
          <button class="chip" data-status="Ditangguhkan" type="button">Ditangguhkan</button>
        </div>
      </div>
      <div class="panel table-wrap"><table class="table"><thead><tr><th>Usaha</th><th>Slug</th><th>Status</th><th>Kelengkapan</th><th>Template</th><th>Diubah</th><th></th></tr></thead><tbody id="umkmRows"></tbody></table></div>
    </section>

    <!-- DETAIL UMKM -->
    <section class="view" id="view-detail" hidden>
      <div class="detail-head">
        <button class="btn-nav detail-back" data-view="umkm" type="button">
          <svg class="nav-ico nav-ico-left" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>
          <span>Kembali</span>
        </button>
        <span class="eyebrow">Detail UMKM</span>
        <div class="detail-head-row">
          <h1 id="detailName">Nama usaha</h1>
          <a class="btn-nav" id="detailPublicLink" href="#" target="_blank" rel="noopener" hidden>
            <span>Lihat situs</span>
            <svg class="nav-ico nav-ico-ext" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>
          </a>
        </div>
        <p class="lead" id="detailMeta"></p>
        <div class="detail-suspend-banner" id="detailSuspendedBanner" hidden></div>
        <div class="detail-report-banner" id="detailReportBanner" hidden></div>
      </div>
      <div class="detail-grid">
        <div>
          <div class="panel preview-panel">
            <div class="panel-head"><b>Pratinjau situs</b><span class="muted" id="detailTpl"></span></div>
            <iframe id="detailPreview" sandbox="allow-scripts" title="Pratinjau landing page UMKM"></iframe>
          </div>
          <div class="panel">
            <div class="panel-head"><b>Informasi usaha</b></div>
            <div class="info-grid" id="detailInfo"></div>
          </div>
        </div>
        <div>
          <div class="panel">
            <div class="panel-head"><b>Catatan pendamping</b><span class="muted">Hanya untuk admin</span></div>
            <div class="detail-nosite-note" id="detailNoSiteNote" hidden>UMKM ini belum membuat draf situs di Studio.</div>
            <textarea class="input" id="detailNote" rows="4" placeholder="Tulis catatan untuk tim, misalnya: nomor WA belum aktif."></textarea>
            <div class="row-actions"><button class="btn btn-outline btn-sm" id="btnSaveNote" type="button">Simpan catatan</button><button class="btn btn-primary btn-sm" id="btnApprove" type="button">Setujui tayang</button></div>
            <button class="btn btn-ghost btn-sm wide" id="btnRevise" type="button">Minta revisi ke UMKM</button>
          </div>
          <div class="panel">
            <div class="panel-head"><b>Keamanan &amp; penindakan</b><span class="muted">Antisipasi penyalahgunaan</span></div>
            <div class="security-actions">
              <button class="btn btn-danger btn-sm wide" id="btnTakedown" type="button">Takedown</button>
              <button class="btn btn-outline btn-sm wide" id="btnSuspendUser" type="button">Bekukan Akun</button>
            </div>
          </div>
          <div class="panel">
            <div class="panel-head"><b>Riwayat pendampingan</b></div>
            <div class="timeline" id="detailHistory"></div>
          </div>
        </div>
      </div>
    </section>

    <!-- ANTREAN TAYANG -->
    <section class="view" id="view-antrean" hidden>
      <div class="stage-head"><div><span class="eyebrow">Verifikasi</span><h1>Antrian Tayang</h1><p class="lead">Periksa situs yang diminta publish. Setujui bila sudah layak, atau kembalikan dengan catatan revisi.</p></div></div>
      <div class="auto-bar">
        <div class="auto-bar-text">
          <b>Auto setujui tayang</b>
          <span id="autoNote">Nonaktif — setiap situs ditinjau manual.</span>
        </div>
        <label class="toggle" title="Setujui otomatis saat 4 syarat terpenuhi">
          <input type="checkbox" id="autoApprove" aria-label="Auto setujui tayang" />
          <span class="track"></span>
        </label>
      </div>
      <div class="queue-list" id="queueList"></div>
    </section>

    <!-- LAPORAN PUBLIK -->
    <section class="view" id="view-laporan" hidden>
      <div class="stage-head">
        <div>
          <span class="eyebrow">Moderasi Publik</span>
          <h1>Laporan Publik</h1>
          <p class="lead">Tinjau setiap laporan kejanggalan dari pengunjung secara objektif sebelum memutuskan situs tetap tayang atau ditindak.</p>
        </div>
      </div>
      <div class="toolbar">
        <input class="input search" id="reportSearch" type="search" placeholder="Cari nama usaha, kategori, atau isi laporan..." aria-label="Cari laporan publik" />
        <div class="chips" id="reportFilters">
          <button class="chip is-active" data-report-status="open" type="button">Perlu ditinjau</button>
          <button class="chip" data-report-status="resolved" type="button">Ditindaklanjuti</button>
          <button class="chip" data-report-status="dismissed" type="button">Diabaikan</button>
          <button class="chip" data-report-status="semua" type="button">Semua</button>
        </div>
      </div>
      <div class="report-list" id="reportList"></div>
    </section>

    <!-- LOG AKTIVITAS -->
    <section class="view" id="view-log" hidden>
      <div class="stage-head">
        <div>
          <span class="eyebrow">Jejak audit</span>
          <h1>Log aktivitas</h1>
          <p class="lead">Pantau riwayat persetujuan, revisi, perubahan template, dan pengaturan secara kronologis.</p>
        </div>
        <div class="stage-actions">
          <button class="btn-nav" id="btnRefreshLogs" type="button">
            <svg class="nav-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
            <span>Muat ulang</span>
          </button>
          <button class="btn-nav" id="btnExportLogs" type="button">
            <svg class="nav-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            <span>Ekspor CSV</span>
          </button>
        </div>
      </div>

      <div class="toolbar">
        <input class="input search" id="logSearch" type="search" placeholder="Cari aktivitas, UMKM, template, atau pelaku..." aria-label="Cari log aktivitas" />
        <div class="chips" id="logFilters">
          <button class="chip is-active" data-log-kind="semua" type="button">Semua</button>
          <button class="chip" data-log-kind="approve" type="button">Persetujuan</button>
          <button class="chip" data-log-kind="revise" type="button">Revisi</button>
          <button class="chip" data-log-kind="general" type="button">Pengajuan</button>
          <button class="chip" data-log-kind="note" type="button">Catatan</button>
          <button class="chip" data-log-kind="template" type="button">Template</button>
          <button class="chip" data-log-kind="settings" type="button">Pengaturan</button>
          <button class="chip" data-log-kind="security" type="button">Keamanan</button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head"><b id="logListTitle">Semua aktivitas</b><span class="muted" id="logCount"></span></div>
        <div id="logList"></div>
        <div class="pager" id="logPager"></div>
      </div>
    </section>

    <!-- PENGATURAN -->
    <section class="view" id="view-pengaturan" hidden>
      <div class="stage-head"><div><span class="eyebrow">Pengaturan</span><h1>Pengaturan</h1><p class="lead">Atur identitas pendamping yang dipakai saat UMKM menghubungi tim.</p></div></div>
      <div class="panel form-panel">
        <div class="panel-head"><b>Kontak pendamping</b><span class="muted">Aktif untuk Studio UMKM</span></div>
        <div class="form-grid">
          <div class="form-field"><label for="adminNama">Nama tampilan</label><input class="input" id="adminNama" type="text" placeholder="Tim INAmikro" /></div>
          <div class="form-field"><label for="adminWa">Nomor WhatsApp</label><input class="input" id="adminWa" type="tel" placeholder="0812xxxxxxx" /><small>Kosongkan bila belum ada. Boleh ditulis 08… atau +62…</small></div>
        </div>
        <div class="form-preview"><b>Pratinjau tautan</b><p class="preview-note" id="adminPreview"></p></div>
        <div class="form-actions"><button class="btn btn-primary btn-sm" id="btnSaveAdmin" type="button">Simpan perubahan</button></div>
      </div>
      <div class="tip-card"><b>Catatan</b><p>Nomor WhatsApp di atas langsung dipakai oleh tombol Tanya admin di Studio UMKM.</p></div>
    </section>

    <!-- TEMPLATE -->
    <section class="view" id="view-template" hidden>
      <div class="stage-head">
        <div>
          <span class="eyebrow">Tampilan</span>
          <h1>Kelola template</h1>
          <p class="lead">Tambah, ubah, hapus, atau aktif/nonaktifkan template yang boleh dipakai UMKM.</p>
        </div>
        <button class="btn btn-primary btn-sm" id="btnAddTemplate" type="button">+ Tambah template</button>
      </div>
      <div class="tpl-grid" id="tplAdminGrid"></div>
    </section>

    <!-- STATISTIK -->
    <section class="view" id="view-statistik" hidden>
      <div class="stage-head">
        <div>
          <span class="eyebrow">Statistik</span>
          <h1>Statistik Platform</h1>
          <p class="lead">Ringkasan perkembangan UMKM, komposisi status publikasi, kategori usaha, dan penggunaan template.</p>
        </div>
      </div>

      <div class="stat-kpi-grid" id="statBody"></div>

      <div class="stat-grid-main">
        <div class="panel stat-panel">
          <div class="panel-head stat-panel-head">
            <div>
              <b id="statCatTitle">Sebaran Kategori Situs Tayang</b>
              <p class="stat-panel-sub" id="statCatSub">Distribusi situs berdasarkan kategori template</p>
            </div>
            <div class="stat-seg" role="group" aria-label="Filter cakupan kategori">
              <button class="stat-seg-btn is-active" data-stat-scope="published" type="button">Situs tayang</button>
              <button class="stat-seg-btn" data-stat-scope="all" type="button">Semua UMKM</button>
            </div>
          </div>
          <div id="statBars"></div>
        </div>

        <div class="panel stat-panel">
          <div class="panel-head stat-panel-head">
            <div>
              <b>Komposisi Status UMKM</b>
              <p class="stat-panel-sub" id="statStatusSub">Rincian status seluruh akun terdaftar</p>
            </div>
          </div>
          <div id="statStatus"></div>
        </div>
      </div>

      <div class="stat-grid-sub">
        <div class="panel stat-panel">
          <div class="panel-head stat-panel-head">
            <div>
              <b>Template Terpopuler</b>
              <p class="stat-panel-sub" id="statTplSub">Template yang paling banyak digunakan UMKM</p>
            </div>
          </div>
          <div id="statTemplates"></div>
        </div>

        <div class="panel stat-panel">
          <div class="panel-head stat-panel-head">
            <div>
              <b>Kesiapan Konten &amp; Moderasi</b>
              <p class="stat-panel-sub">Kelengkapan 4 syarat wajib tayang dan status keamanan situs</p>
            </div>
          </div>
          <div id="statReadiness"></div>
        </div>
      </div>
    </section>

  </main>
</div>

<nav class="mobile-nav" id="mobileNav" aria-label="Navigasi admin">
  <button class="mobile-nav-item is-active" data-view="dashboard" type="button">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>
    <span>Beranda</span>
  </button>
  <button class="mobile-nav-item" data-view="umkm" type="button">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
    <span>UMKM</span>
  </button>
  <button class="mobile-nav-item" data-view="antrean" type="button">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="m9 12 2 2 4-4"/></svg>
    <span>Antrian</span>
  </button>
  <button class="mobile-nav-item" data-view="log" type="button">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
    <span>Aktivitas</span>
  </button>
</nav>

<div class="modal-backdrop" id="reasonModal" hidden>
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="reasonTitle">
    <h2 id="reasonTitle">Minta revisi</h2>
    <p id="reasonFor">Tulis bagian yang perlu diperbaiki UMKM.</p>
    <textarea class="input" id="reasonText" rows="3" placeholder="Contoh: jam buka belum diisi, tolong lengkapi ya."></textarea>
    <div class="modal-actions"><button class="btn btn-outline" id="reasonCancel" type="button">Batal</button><button class="btn btn-primary" id="reasonOk" type="button">Kirim revisi</button></div>
  </div>
</div>

<div class="modal-backdrop modal-backdrop-tpl" id="tplModal" hidden>
  <div class="modal tpl-dialog" id="tplModalDialog" role="dialog" aria-modal="true" aria-labelledby="tplModalTitle">
    <div class="tpl-modal-head">
      <div class="tpl-modal-title">
        <h2 id="tplModalTitle">Tambah template</h2>
        <p id="tplModalDesc">Atur detail tampilan dan kode HTML template yang tersedia di Studio UMKM.</p>
      </div>
      <div class="tpl-head-right">
        <div class="tpl-tabs" id="tplTabs" role="tablist">
          <button type="button" class="tpl-tab is-active" data-tpl-tab="info" role="tab" aria-selected="true">Info &amp; Gaya</button>
          <button type="button" class="tpl-tab" data-tpl-tab="html" role="tab" aria-selected="false">Kode HTML &amp; Pratinjau</button>
        </div>
        <button class="tpl-close-btn" id="tplModalClose" type="button" aria-label="Tutup modal">&times;</button>
      </div>
    </div>

    <form id="tplForm" class="tpl-form" novalidate>
      <div class="tpl-pane-info" id="tplPaneInfo">
        <div class="tpl-form-grid">
          <div class="form-field">
            <label for="tplName">Nama template</label>
            <input class="input" id="tplName" type="text" maxlength="120" placeholder="Contoh: Kopi Senja" required />
          </div>
          <div class="form-field">
            <label for="tplCategory">Kategori</label>
            <select class="input" id="tplCategory">
              <option value="kuliner">Kuliner</option>
              <option value="fashion">Fashion</option>
              <option value="jasa">Jasa</option>
              <option value="retail">Toko &amp; Retail</option>
              <option value="__new__">+ Tambah kategori baru...</option>
            </select>
            <input class="input tpl-cat-custom" id="tplCategoryCustom" type="text" maxlength="30" placeholder="Ketik kategori baru (contoh: Kreatif)" aria-label="Nama kategori baru" hidden />
          </div>
          <div class="form-field">
            <label for="tplBrandHex">Warna utama</label>
            <div class="color-field">
              <input type="color" id="tplBrandColor" value="#dc2626" aria-label="Pilih warna utama" />
              <input class="input" id="tplBrandHex" type="text" maxlength="7" value="#dc2626" placeholder="#dc2626" required />
            </div>
          </div>
          <div class="form-field">
            <label for="tplProductLabel">Label item di editor</label>
            <input class="input" id="tplProductLabel" type="text" maxlength="40" placeholder="Menu / Produk / Layanan" />
          </div>
          <div class="form-field">
            <label for="tplTag1">Tag 1</label>
            <input class="input" id="tplTag1" type="text" maxlength="50" placeholder="Menu" />
          </div>
          <div class="form-field">
            <label for="tplTag2">Tag 2</label>
            <input class="input" id="tplTag2" type="text" maxlength="50" placeholder="1 halaman" />
          </div>
        </div>
        <div class="form-field" style="margin-top:14px">
          <label for="tplBadge">Badge (opsional)</label>
          <input class="input" id="tplBadge" type="text" maxlength="40" placeholder="Contoh: Populer atau Baru" />
        </div>
        <div class="form-field" style="margin-top:14px">
          <label for="tplBlurb">Deskripsi singkat</label>
          <textarea class="input" id="tplBlurb" rows="3" maxlength="500" placeholder="Jelaskan jenis usaha yang cocok memakai template ini." required></textarea>
        </div>
      </div>

      <div class="tpl-pane-html" id="tplPaneHtml" hidden>
        <div class="tpl-code-split">
          <div class="tpl-code-col">
            <div class="tpl-pane-bar is-dark">
              <div class="tpl-code-meta">
                <span class="tpl-file-name">template.html</span>
                <span class="tpl-code-state" id="tplHtmlState">HTML Bawaan</span>
              </div>
              <button class="tpl-bar-btn is-dark" id="btnDefaultTplHtml" type="button">Muat HTML starter</button>
            </div>
            <textarea id="tplHtml" class="code-editor" spellcheck="false" aria-label="Kode HTML template"></textarea>
          </div>
          <div class="tpl-preview-col">
            <div class="tpl-pane-bar">
              <div class="tpl-code-meta">
                <b>Pratinjau langsung</b>
                <span class="tpl-meta-sep">&middot;</span>
                <span class="tpl-meta-sub">Contoh data UMKM</span>
              </div>
              <div class="tpl-preview-tools">
                <div class="tpl-vp-switch" id="tplPreviewViewport" role="group" aria-label="Ukuran layar pratinjau">
                  <button type="button" class="tpl-vp-btn is-active" data-tpl-vp="desktop">Desktop</button>
                  <button type="button" class="tpl-vp-btn" data-tpl-vp="mobile">Ponsel</button>
                </div>
                <button class="tpl-bar-btn" id="btnRefreshTplPreview" type="button">Muat ulang</button>
              </div>
            </div>
            <div class="tpl-preview-stage" id="tplPreviewStage">
              <div class="tpl-preview-wrap" id="tplHtmlPreviewWrap">
                <iframe id="tplHtmlPreview" class="tpl-preview-frame" sandbox="allow-scripts" title="Pratinjau kode HTML template"></iframe>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="tpl-modal-foot">
        <span class="tpl-foot-note" id="tplModalFootNote" hidden>Konten dari form UMKM otomatis terhubung saat dipakai di Studio.</span>
        <div class="tpl-foot-actions">
          <button class="btn btn-outline" id="tplModalCancel" type="button">Batal</button>
          <button class="btn btn-primary" id="tplModalSave" type="submit">Simpan template</button>
        </div>
      </div>
    </form>
  </div>
</div>

<div class="modal-backdrop" id="deleteTplModal" hidden>
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="deleteTplTitle">
    <h2 id="deleteTplTitle">Hapus template?</h2>
    <p id="deleteTplText">Template ini akan dihapus dari daftar template.</p>
    <div class="modal-actions">
      <button class="btn btn-outline" id="deleteTplCancel" type="button">Batal</button>
      <button class="btn btn-danger" id="deleteTplConfirm" type="button">Ya, hapus</button>
    </div>
  </div>
</div>

<div class="toast" id="toast" role="status"></div>
<script>
  window.INAWEB_ADMIN_CONFIG = @json($adminConfig);
</script>
<script src="{{ asset('studio-assets/templates.js') }}?v={{ filemtime(public_path('studio-assets/templates.js')) }}"></script>
<script src="{{ asset('admin-assets/log.js') }}?v={{ filemtime(public_path('admin-assets/log.js')) }}"></script>
<script src="{{ asset('admin-assets/settings.js') }}?v={{ filemtime(public_path('admin-assets/settings.js')) }}"></script>
<script src="{{ asset('admin-assets/app.js') }}?v={{ filemtime(public_path('admin-assets/app.js')) }}"></script>
</body>
</html>
