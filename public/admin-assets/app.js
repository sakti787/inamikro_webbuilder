/* ============================================================
   Panel Pendamping — INAweb Studio (terhubung ke API Laravel)
   ============================================================ */
(function () {
  "use strict";

  const CFG = globalThis.INAWEB_ADMIN_CONFIG || {};
  const ROUTES = CFG.routes || {
    bootstrap: "/api/admin/bootstrap",
    logs: "/api/admin/logs",
    umkmBase: "/api/admin/umkm",
    reportsBase: "/api/admin/reports",
    templatesBase: "/api/admin/templates",
    autoApprove: "/api/admin/settings/auto-approve",
    contact: "/api/admin/settings/contact",
    logout: "/logout",
  };

  const LOG = globalThis.INAWebLog;
  const SET = globalThis.INAWebSettings;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const h = (s = "") =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const getCsrfToken = () =>
    CFG.csrfToken || document.querySelector('meta[name="csrf-token"]')?.getAttribute("content") || "";

  async function apiFetch(url, options = {}) {
    const headers = {
      Accept: "application/json",
      "X-CSRF-TOKEN": getCsrfToken(),
      "X-Requested-With": "XMLHttpRequest",
      ...(options.headers || {}),
    };
    if (options.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers,
    });

    if (res.status === 401 || res.status === 419) {
      throw new Error("Sesi Anda berakhir. Silakan muat ulang halaman.");
    }

    let data = null;
    try {
      data = await res.json();
    } catch (e) {
      data = null;
    }

    if (!res.ok) {
      let msg = data?.message || "Terjadi kesalahan saat menghubungi server.";
      if (data?.errors && typeof data.errors === "object") {
        const firstKey = Object.keys(data.errors)[0];
        if (firstKey && Array.isArray(data.errors[firstKey]) && data.errors[firstKey][0]) {
          msg = data.errors[firstKey][0];
        }
      }
      throw new Error(msg);
    }

    return data;
  }

  /* ---------------- state ---------------- */
  const DB = {
    umkm: [],
    templates: [],
    tplActive: {},
    settings: {
      auto_approve: false,
      admin_name: "Tim INAmikro",
      admin_whatsapp: "",
    },
    logs: [],
    reports: [],
  };

  let currentView = "dashboard";
  let detailId = null;
  let logPage = 1;
  let logPageData = null;
  let logFetchSeq = 0;

  const getTemplates = () => {
    if (Array.isArray(DB.templates) && DB.templates.length) return DB.templates;
    if (Array.isArray(globalThis.TEMPLATES)) return globalThis.TEMPLATES;
    if (typeof TEMPLATES !== "undefined" && Array.isArray(TEMPLATES)) return TEMPLATES;
    return [];
  };

  function syncTemplates(list) {
    const hydrated = Array.isArray(list) && list.length && typeof globalThis.hydrateTemplates === "function"
      ? globalThis.hydrateTemplates(list)
      : (Array.isArray(globalThis.TEMPLATES) ? globalThis.TEMPLATES : []);
    DB.templates = hydrated;
    if (Array.isArray(globalThis.TEMPLATES) && hydrated.length) {
      globalThis.TEMPLATES.splice(0, globalThis.TEMPLATES.length, ...hydrated);
    }
    const map = {};
    hydrated.forEach((t) => {
      map[t.id] = t.is_active !== undefined ? !!t.is_active : true;
    });
    if (Array.isArray(list)) {
      list.forEach((item) => {
        if (item && item.template_id) {
          map[String(item.template_id)] = !!item.is_active;
        }
      });
    }
    DB.tplActive = map;
  }

  function applyBootstrap(raw) {
    const payload = raw && typeof raw === "object" ? raw : {};
    DB.umkm = Array.isArray(payload.umkm) ? payload.umkm : [];
    syncTemplates(payload.templates);
    const s = payload.settings && typeof payload.settings === "object" ? payload.settings : {};
    DB.settings = {
      auto_approve: !!s.auto_approve,
      admin_name: String(s.admin_name || "Tim INAmikro"),
      admin_whatsapp: String(s.admin_whatsapp || ""),
    };
    DB.logs = Array.isArray(payload.logs) ? payload.logs : [];
    DB.reports = Array.isArray(payload.reports) ? payload.reports : [];
    logPageData = null;
  }

  function upsertUmkm(item) {
    if (!item || item.id == null) return;
    const idx = DB.umkm.findIndex((x) => String(x.id) === String(item.id));
    if (idx >= 0) {
      DB.umkm[idx] = item;
    } else {
      DB.umkm.push(item);
    }
  }

  applyBootstrap(CFG.initialData);

  /* ---------------- util ---------------- */
  const TEMPLATE_BY_ID = (id) => {
    const list = getTemplates();
    return list.find((t) => t.id === id) || list[0] || {
      id: id || "warung",
      name: id || "Template",
      cat: "kuliner",
      blurb: "",
      tag1: "",
      tag2: "",
      render: () => "",
    };
  };
  const count = (status) => DB.umkm.filter((u) => u.status === status).length;
  function complete(u) {
    if (u && typeof u.completeness === "number") return u.completeness;
    const s = u?.state || {};
    return ["nama", "wa", "jam", "produk"].filter((k) => {
      if (k === "produk") return (s.produk || []).some((p) => p && p.nama);
      return !!String(s[k] || "").trim();
    }).length;
  }
  function displayName(u) {
    return (u?.state && u.state.nama) || u?.business_name || u?.name || "UMKM";
  }
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 3200);
  }
  function badge(status) {
    const cls = status === "Tayang" ? "live" : status === "Menunggu" ? "wait" : status === "Ditangguhkan" ? "suspended" : "draft";
    return `<span class="badge ${cls}">${h(status)}</span>`;
  }
  function initial(name) {
    return h(String(name || "?").charAt(0).toUpperCase());
  }

  /* ---------------- navigasi ---------------- */
  function syncNavGroups(activeView) {
    const highlightView = activeView === "detail" ? "umkm" : activeView;
    $$(".side-link,.mobile-nav-item").forEach((b) =>
      b.classList.toggle("is-active", b.dataset.view === highlightView)
    );
    $$(".nav-group").forEach((grp) => {
      const hasActive = !!grp.querySelector(`.side-link[data-view="${highlightView}"]`);
      grp.classList.toggle("has-active", hasActive);
      if (hasActive && !grp.classList.contains("is-open")) {
        grp.classList.add("is-open");
        grp.querySelector(".nav-group-toggle")?.setAttribute("aria-expanded", "true");
      }
    });
  }

  function setMobileRail(open) {
    const isOpen = !!open;
    document.body.classList.toggle("rail-open", isOpen);
    const btn = $("#mobileMenuBtn");
    if (btn) btn.setAttribute("aria-expanded", String(isOpen));
    const bd = $("#railBackdrop");
    if (bd) bd.hidden = !isOpen;
  }

  function go(view) {
    currentView = view;
    setMobileRail(false);
    $$(".view").forEach((v) => (v.hidden = v.id !== "view-" + view));
    syncNavGroups(view);
    window.scrollTo(0, 0);
    render();
    if (view === "log") {
      loadLogsPage(logPage);
    }
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("#mobileMenuBtn")) {
      setMobileRail(!document.body.classList.contains("rail-open"));
      return;
    }
    if (e.target.closest("#mobileMenuClose") || e.target.closest("#railBackdrop")) {
      setMobileRail(false);
      return;
    }
    const grpBtn = e.target.closest(".nav-group-toggle");
    if (grpBtn) {
      const grp = grpBtn.closest(".nav-group");
      if (grp) {
        const nextOpen = !grp.classList.contains("is-open");
        grp.classList.toggle("is-open", nextOpen);
        grpBtn.setAttribute("aria-expanded", String(nextOpen));
      }
      return;
    }
    const nav = e.target.closest("[data-view]");
    if (nav) {
      e.preventDefault();
      go(nav.dataset.view);
    }
  });

  /* ---------------- render: beranda ---------------- */
  function renderDashboard() {
    const totalUmkm = DB.umkm.length;
    const wait = count("Menunggu");
    const live = count("Tayang");
    const draft = count("Draf");
    const openReports = openReportsCount();
    const readyCount = DB.umkm.filter((u) => complete(u) >= 4).length;
    const livePct = totalUmkm ? Math.round((live / totalUmkm) * 100) : 0;
    const templates = getTemplates();
    const activeTemplates = templates.filter((t) => !!DB.tplActive[t.id]).length;

    const greetSub = $("#dashGreetingSub");
    if (greetSub) {
      const urgentParts = [];
      if (wait > 0) urgentParts.push(`${wait} antrian tayang`);
      if (openReports > 0) urgentParts.push(`${openReports} laporan publik`);
      greetSub.textContent = urgentParts.length
        ? `Ada ${urgentParts.join(" dan ")} yang perlu ditinjau hari ini.`
        : `Semua antrian dan laporan sudah beres — ${live} dari ${totalUmkm} situs UMKM aktif tayang (${livePct}%).`;
    }

    const icoUsers = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
    const icoClock = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
    const icoFlag = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`;
    const icoGlobe = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
    const icoLayout = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>`;

    const kpis = [
      {
        label: "Total UMKM",
        value: totalUmkm,
        pill: `${totalUmkm} akun`,
        pillCls: "neutral",
        sub: `${live} tayang · ${draft} draf`,
        tone: "slate",
        icon: icoUsers,
        progress: null,
        nav: "umkm",
      },
      {
        label: "Menunggu Tayang",
        value: wait,
        pill: wait > 0 ? "Perlu cek" : "Beres",
        pillCls: wait > 0 ? "hot" : "ok",
        sub: wait > 0 ? "Pengajuan publikasi baru" : "Antrian sudah kosong",
        tone: wait > 0 ? "hot" : "green",
        icon: icoClock,
        progress: null,
        nav: "antrean",
      },
      {
        label: "Laporan Publik",
        value: openReports,
        pill: openReports > 0 ? "Tinjau" : "Aman",
        pillCls: openReports > 0 ? "hot" : "ok",
        sub: openReports > 0 ? "Laporan belum selesai" : "Tidak ada laporan terbuka",
        tone: openReports > 0 ? "hot" : "green",
        icon: icoFlag,
        progress: null,
        nav: "laporan",
      },
      {
        label: "Sudah Tayang",
        value: live,
        pill: `${livePct}%`,
        pillCls: "ok",
        sub: "Aktif secara publik",
        tone: "green",
        icon: icoGlobe,
        progress: livePct,
        nav: "umkm-tayang",
      },
      {
        label: "Template Aktif",
        value: activeTemplates,
        pill: `dari ${templates.length}`,
        pillCls: "info",
        sub: "Tersedia di Studio UMKM",
        tone: "blue",
        icon: icoLayout,
        progress: templates.length ? Math.round((activeTemplates / templates.length) * 100) : 0,
        nav: "template",
      },
    ];

    $("#statCards").innerHTML = kpis.map((x) => `
      <button class="stat-kpi tone-${x.tone}" type="button" data-stat-nav="${x.nav}">
        <div class="stat-kpi-top">
          <span class="stat-kpi-ico">${x.icon}</span>
          <span class="stat-kpi-pill is-${x.pillCls}">${h(x.pill)}</span>
        </div>
        <div class="stat-kpi-label">${h(x.label)}</div>
        <div class="stat-kpi-val">${x.value}</div>
        <div class="stat-kpi-sub">${h(x.sub)}</div>
        ${x.progress !== null ? `<div class="stat-kpi-bar" aria-hidden="true"><i style="width:${x.progress}%"></i></div>` : ""}
      </button>`).join("");

    /* --- Panel Kiri: Perlu Tindakan & Tindak Lanjut --- */
    const openReportItems = (DB.reports || []).filter((r) => r.status === "open").slice(0, 3);
    const queueItems = DB.umkm.filter((u) => u.status === "Menunggu").slice(0, 4);
    const draftItems = DB.umkm.filter((u) => u.status === "Draf");
    const urgentTotal = openReports + wait;

    const actionSubEl = $("#dashActionSub");
    if (actionSubEl) {
      actionSubEl.textContent = urgentTotal > 0
        ? `${urgentTotal} item prioritas perlu diperiksa · ${draft} UMKM masih draf`
        : `Tidak ada tugas mendesak · ${draft} UMKM masih dalam tahap draf`;
    }

    const parts = [];

    if (urgentTotal === 0) {
      parts.push(`
        <div class="dash-calm-banner">
          <span class="dash-calm-ico" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </span>
          <div>
            <b>Semua antrian tayang &amp; laporan publik sudah beres</b>
            <span>Tidak ada pengajuan publikasi atau laporan warga yang menunggu tindakan.</span>
          </div>
        </div>`);
    } else {
      if (openReportItems.length) {
        parts.push(`<div class="dash-sec-label is-hot">Laporan Publik Terbuka (${openReports})</div>`);
        openReportItems.forEach((r) => {
          parts.push(`
            <div class="action-row">
              <div class="action-ico is-hot">${icoFlag}</div>
              <div class="action-body">
                <b>${h(r.business_name || "Situs UMKM")} <span class="dash-mini-tag is-hot">${h(r.reason_label || "Laporan")}</span></b>
                <span>Dilaporkan ${h(r.created_at_human || "baru saja")}${r.reporter_name ? ` oleh ${h(r.reporter_name)}` : ""}</span>
              </div>
              <button class="btn btn-outline btn-sm" data-view="laporan" type="button">Tinjau</button>
            </div>`);
        });
      }
      if (queueItems.length) {
        parts.push(`<div class="dash-sec-label">Antrian Verifikasi Tayang (${wait})</div>`);
        queueItems.forEach((u) => {
          const c = complete(u);
          parts.push(`
            <div class="action-row">
              <div class="action-ico">${initial(displayName(u))}</div>
              <div class="action-body">
                <b>${h(displayName(u))} <span class="dash-mini-tag ${c >= 4 ? "is-ok" : "is-warn"}">${c}/4 syarat</span></b>
                <span>Mengajukan tayang · ${h(u.changed)}</span>
              </div>
              <button class="btn btn-primary btn-sm" data-detail="${h(u.id)}" type="button">Periksa</button>
            </div>`);
        });
      }
    }

    if (draftItems.length) {
      parts.push(`<div class="dash-sec-label">UMKM Masih Draf — Bisa Dibantu Publish (${draftItems.length})</div>`);
      draftItems.slice(0, 4).forEach((u) => {
        const c = complete(u);
        const tplName = u.has_site ? TEMPLATE_BY_ID(u.state?.template).name : "Belum pilih template";
        parts.push(`
          <div class="action-row">
            <div class="action-ico is-draft">${initial(displayName(u))}</div>
            <div class="action-body">
              <b>${h(displayName(u))} <span class="dash-mini-tag ${c >= 4 ? "is-ok" : "is-warn"}">${c >= 4 ? "4/4 Siap publish" : `${c}/4 Belum lengkap`}</span></b>
              <span>${h(tplName)} · Diubah ${h(u.changed)}</span>
            </div>
            <button class="btn-nav btn-nav-subtle" data-detail="${h(u.id)}" type="button">
              <span>Detail</span>
              <svg class="nav-ico nav-ico-right" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            </button>
          </div>`);
      });
      if (draftItems.length > 4) {
        parts.push(`
          <div class="dash-more-row">
            <button class="btn-nav btn-nav-subtle" data-stat-umkm-status="Draf" type="button">
              <span>Lihat semua ${draftItems.length} UMKM draf</span>
              <svg class="nav-ico nav-ico-right" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            </button>
          </div>`);
      }
    } else if (urgentTotal === 0) {
      parts.push(`<div class="dash-empty-note">Seluruh UMKM terdaftar sudah mempublikasikan landing page mereka.</div>`);
    }

    $("#actionList").innerHTML = parts.join("");

    /* --- Panel Kanan: Ringkasan Publikasi & Sistem --- */
    const healthEl = $("#dashHealth");
    if (healthEl) {
      const autoOn = !!DB.settings?.auto_approve;
      const waAdmin = String(DB.settings?.admin_whatsapp || "").trim();
      const readyPct = totalUmkm ? Math.round((readyCount / totalUmkm) * 100) : 0;
      healthEl.innerHTML = `
        <div class="stat-box-pad">
          <div class="dash-pub-box">
            <div class="dash-pub-head">
              <span>Tingkat Publikasi UMKM</span>
              <b>${live}/${totalUmkm} tayang (${livePct}%)</b>
            </div>
            <div class="rank-track"><i style="width:${livePct}%;background:#16a34a"></i></div>
          </div>

          <div class="dash-sys-list">
            <button class="dash-sys-row" type="button" data-view="pengaturan">
              <span class="dash-sys-k">Mode persetujuan</span>
              <span class="dash-sys-v"><span class="dash-mini-tag ${autoOn ? "is-ok" : "is-neutral"}">${autoOn ? "Auto-setujui aktif" : "Verifikasi manual"}</span></span>
            </button>
            <button class="dash-sys-row" type="button" data-view="pengaturan">
              <span class="dash-sys-k">WhatsApp bantuan</span>
              <span class="dash-sys-v"><b>${waAdmin ? h(waAdmin) : "Belum diatur"}</b></span>
            </button>
            <button class="dash-sys-row" type="button" data-view="statistik">
              <span class="dash-sys-k">Kelengkapan 4 syarat</span>
              <span class="dash-sys-v"><b>${readyCount}/${totalUmkm} UMKM</b> <small>(${readyPct}%)</small></span>
            </button>
          </div>
        </div>`;
    }
  }

  /* ---------------- render: daftar UMKM ---------------- */
  let umkmSearch = "", umkmStatus = "semua";
  function renderUmkm() {
    const q = umkmSearch.toLowerCase();
    const rows = DB.umkm.filter((u) => {
      const st = umkmStatus === "semua" || u.status === umkmStatus;
      const tx = !q || (displayName(u) + " " + (u.email || "") + " " + (u.slug || "")).toLowerCase().indexOf(q) >= 0;
      return st && tx;
    });
    $("#umkmRows").innerHTML = rows.length ? rows.map((u) => {
      const tpl = TEMPLATE_BY_ID(u.state?.template);
      const c = complete(u);
      const nama = displayName(u);
      const slug = String(u.slug || "").trim();
      const safeUrl = typeof u.public_url === "string" && /^https?:\/\//i.test(u.public_url) ? u.public_url : "";
      const slugCell = slug
        ? (u.status_key === "published" && safeUrl
            ? `<a class="slug-chip is-live" href="${h(safeUrl)}" target="_blank" rel="noopener" title="${h(safeUrl)}">/inamikro/${h(slug)} ↗</a>`
            : `<span class="slug-chip" title="/inamikro/${h(slug)}">/inamikro/${h(slug)}</span>`)
        : `<span class="muted">—</span>`;
      return `<tr>
        <td><div class="cell-usaha"><div class="cell-logo">${initial(nama)}</div><div><b>${h(nama)}${u.is_suspended ? ` <span class="tag-suspended">Akun dibekukan</span>` : ""}</b><small>${h(u.email)}</small></div></div></td>
        <td>${slugCell}</td>
        <td>${badge(u.status)}</td>
        <td><span class="bar"><i style="width:${c * 25}%"></i></span> <small class="muted">${c}/4</small></td>
        <td><span class="muted" style="font-size:12px">${u.has_site ? h(tpl.name) : "Belum pilih template"}</span></td>
        <td class="muted" style="font-size:12px">${h(u.changed)}</td>
        <td><button class="btn-nav btn-nav-subtle" data-detail="${h(u.id)}" type="button"><span>Lihat</span><svg class="nav-ico nav-ico-right" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></button></td>
      </tr>`;
    }).join("") : `<tr><td colspan="7" class="pad muted" style="text-align:center">Tidak ada UMKM yang cocok.</td></tr>`;
  }

  /* ---------------- render: detail ---------------- */
  function renderDetail() {
    if (detailId == null) return;
    const u = DB.umkm.find((x) => String(x.id) === String(detailId));
    if (!u) return;
    const s = u.state || {};
    const tpl = TEMPLATE_BY_ID(s.template);
    const nama = displayName(u);
    const noSite = !u.has_site;

    $("#detailName").textContent = nama;
    $("#detailMeta").textContent = (u.email || "") + " · " + u.status;
    $("#detailTpl").textContent = noSite ? "Belum ada draf situs" : "Template: " + tpl.name;

    const safePublicUrl = typeof u.public_url === "string" && /^https?:\/\//i.test(u.public_url) ? u.public_url : "";
    const publicLink = $("#detailPublicLink");
    if (publicLink) {
      if (u.status_key === "published" && safePublicUrl) {
        publicLink.hidden = false;
        publicLink.href = safePublicUrl;
      } else {
        publicLink.hidden = true;
        publicLink.href = "#";
      }
    }

    const socialMeta = [
      { key: "ig", label: "Instagram", prefix: "https://instagram.com/", hosts: ["instagram.com", "www.instagram.com", "m.instagram.com"], at: true },
      { key: "tiktok", label: "TikTok", prefix: "https://tiktok.com/@", hosts: ["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"], at: true },
      { key: "fb", label: "Facebook", prefix: "https://facebook.com/", hosts: ["facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com", "fb.com", "www.fb.com"], at: false },
      { key: "shopee", label: "Shopee", prefix: "https://shopee.co.id/", hosts: ["shopee.co.id", "www.shopee.co.id", "shope.ee", "s.shopee.co.id"], at: false },
      { key: "tokopedia", label: "Tokopedia", prefix: "https://tokopedia.com/", hosts: ["tokopedia.com", "www.tokopedia.com", "m.tokopedia.com", "tokopedia.link"], at: false },
    ];
    const socialRows = socialMeta
      .map((m) => {
        const raw = String(s[m.key] || "").trim();
        if (!raw) return null;
        let href = "";
        let display = raw;
        const looksUrl = raw.includes("://") || raw.includes("/") || /^www\./i.test(raw);
        if (looksUrl) {
          try {
            const parsed = new URL(raw.includes("://") ? raw : "https://" + raw);
            if (["http:", "https:"].includes(parsed.protocol) && m.hosts.includes(parsed.hostname.toLowerCase())) {
              href = parsed.toString();
              display = parsed.hostname + parsed.pathname;
            }
          } catch {
            href = "";
          }
        } else {
          const clean = raw.replace(/^@+/, "");
          if (/^[a-zA-Z0-9._-]+$/.test(clean)) {
            href = m.prefix + encodeURIComponent(clean);
            display = m.at ? "@" + clean : clean;
          }
        }
        return [
          m.label,
          href
            ? `<a class="info-link" href="${h(href)}" target="_blank" rel="noopener">${h(display)} ↗</a>`
            : h(raw),
        ];
      })
      .filter(Boolean);

    const infoRows = [
      ["Status", badge(u.status)],
      ...(safePublicUrl
        ? [
            [
              "Alamat situs",
              u.status_key === "published"
                ? `<a class="info-link" href="${h(safePublicUrl)}" target="_blank" rel="noopener">${h(safePublicUrl)} ↗</a>`
                : `<span class="muted">${h(safePublicUrl)}</span>`,
            ],
          ]
        : []),
      ["WhatsApp", h(s.wa) || "—"],
      ["Alamat", h(s.alamat) || "—"],
      ["Jam buka", h(s.jam) || "Belum diisi"],
      ...(socialRows.length ? socialRows : [["Media sosial", "—"]]),
      ["Kelengkapan", complete(u) + "/4"],
      ["Diubah", h(u.changed)],
      ...(u.revision_note ? [["Catatan revisi", h(u.revision_note)]] : []),
    ];
    $("#detailInfo").innerHTML = infoRows.map((r) => `<div class="info-row"><span>${r[0]}</span><b>${r[1]}</b></div>`).join("");

    $("#detailNoSiteNote").hidden = !noSite;
    $("#detailNote").value = u.note || "";
    $("#detailNote").disabled = noSite;
    $("#btnSaveNote").disabled = noSite;
    $("#btnApprove").disabled = noSite || !!u.is_suspended;
    $("#btnRevise").disabled = noSite;

    const suspendBanner = $("#detailSuspendedBanner");
    if (suspendBanner) {
      if (u.is_suspended) {
        suspendBanner.hidden = false;
        suspendBanner.innerHTML = `<b>Akun UMKM ini sedang dibekukan.</b>${u.suspended_reason ? ` <span>Alasan: ${h(u.suspended_reason)}</span>` : ""}`;
      } else if (u.status_key === "suspended") {
        suspendBanner.hidden = false;
        suspendBanner.innerHTML = `<b>Situs ini sedang diturunkan (Takedown).</b>${u.revision_note ? ` <span>Alasan: ${h(u.revision_note)}</span>` : ""}`;
      } else {
        suspendBanner.hidden = true;
        suspendBanner.innerHTML = "";
      }
    }

    const reportBanner = $("#detailReportBanner");
    if (reportBanner) {
      const openCnt = Number(u.open_reports_count || 0);
      if (openCnt > 0) {
        reportBanner.hidden = false;
        reportBanner.innerHTML = `<span><b>Perhatian:</b> Ada ${openCnt} laporan publik yang menunggu tinjauan untuk situs ini.</span><button class="btn btn-outline btn-sm" type="button" data-view="laporan">Tinjau laporan</button>`;
      } else {
        reportBanner.hidden = true;
        reportBanner.innerHTML = "";
      }
    }

    const takedownBtn = $("#btnTakedown");
    if (takedownBtn) {
      const canTakedown = !noSite && u.status_key !== "suspended";
      takedownBtn.disabled = !canTakedown;
      takedownBtn.textContent = u.status_key === "suspended" ? "Sudah di-Takedown" : "Takedown";
    }

    const suspendBtn = $("#btnSuspendUser");
    if (suspendBtn) {
      suspendBtn.textContent = u.is_suspended ? "Aktifkan Kembali Akun" : "Bekukan Akun";
      suspendBtn.className = u.is_suspended ? "btn btn-outline btn-sm wide" : "btn btn-danger btn-sm wide";
    }

    $("#detailHistory").innerHTML = (u.history || []).map((x) => `
      <div class="tl-item"><b>${h(x.title)}</b><small>${h(x.t || (x.at ? LOG.timeAgo(x.at) : ""))}</small>${x.text ? `<p>${h(x.text)}</p>` : ""}</div>`).join("") || `<p class="muted" style="font-size:12px">Belum ada riwayat.</p>`;

    const iframe = $("#detailPreview");
    if (noSite) {
      iframe.srcdoc = "<!doctype html><html><body style='margin:0;padding:28px;font-family:sans-serif;color:#475569;background:#f8fafc'><p style='margin:0;font-size:14px;line-height:1.6'>UMKM ini belum membuat draf situs di Studio.</p></body></html>";
    } else if (u.rendered_html && String(u.rendered_html).trim()) {
      iframe.srcdoc = u.rendered_html;
    } else {
      try {
        iframe.srcdoc = tpl.render(s);
      } catch (e) {
        iframe.srcdoc = "<p style='padding:20px;font:13px sans-serif'>Pratinjau tidak tersedia.</p>";
      }
    }
  }

  /* ---------------- render: antrean ---------------- */
  function renderQueue() {
    const toggle = $("#autoApprove");
    if (toggle) toggle.checked = !!DB.settings.auto_approve;
    const note = $("#autoNote");
    if (note) note.textContent = DB.settings.auto_approve
      ? "Aktif — situs dengan 4/4 syarat langsung tayang."
      : "Nonaktif — setiap situs ditinjau manual.";

    const list = DB.umkm.filter((u) => u.status === "Menunggu");
    $("#queueList").innerHTML = list.length ? list.map((u) => {
      const c = complete(u), missing = 4 - c;
      const nama = displayName(u);
      return `<div class="qcard ${missing ? "flag" : ""}">
        <div class="q-logo">${initial(nama)}</div>
        <div class="q-body">
          <b>${h(nama)}</b>
          <p>${h(u.state?.tagline || "Belum ada tagline")}</p>
          <div class="q-meta">
            <span>${h(TEMPLATE_BY_ID(u.state?.template).name)}</span>
            <span>${h(u.changed)}</span>
            <span class="${missing ? "warn" : ""}">${missing ? missing + " bagian kosong" : "Lengkap 4/4"}</span>
          </div>
        </div>
        <div class="q-actions">
          <button class="btn-nav btn-nav-subtle" data-detail="${h(u.id)}" type="button">Pratinjau</button>
          <button class="btn btn-outline btn-sm" data-revise="${h(u.id)}" type="button">Minta revisi</button>
          <button class="btn btn-primary btn-sm" data-approve="${h(u.id)}" type="button">Setujui tayang</button>
        </div>
      </div>`;
    }).join("") : `<div class="q-empty"><b>Antrian kosong 🎉</b>Semua situs sudah diperiksa.</div>`;
  }

  /* ---------------- render: laporan publik ---------------- */
  let reportSearch = "";
  let reportStatus = "open";

  function openReportsCount() {
    return (DB.reports || []).filter((r) => r.status === "open").length;
  }

  function renderReports() {
    const container = $("#reportList");
    if (!container) return;

    const q = reportSearch.trim().toLowerCase();
    const list = (DB.reports || []).filter((r) => {
      const statusOk = reportStatus === "semua" || r.status === reportStatus;
      if (!statusOk) return false;
      if (!q) return true;
      const hay = [r.business_name, r.owner_email, r.slug, r.reason_label, r.description, r.reporter_contact, r.admin_note]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    if (!list.length) {
      const emptyMsg = reportStatus === "open"
        ? "<b>Tidak ada laporan yang menunggu tinjauan</b>Semua laporan publik sudah diperiksa."
        : "<b>Tidak ada laporan yang cocok</b>Coba ganti kata kunci atau filter status.";
      container.innerHTML = `<div class="q-empty">${emptyMsg}</div>`;
      return;
    }

    const sevClass = (cat) => (cat === "judi_ilegal" || cat === "penipuan" ? "is-high" : cat === "lainnya" ? "is-neutral" : "is-med");
    const statusCls = (st) => (st === "open" ? "wait" : st === "resolved" ? "live" : "draft");

    container.innerHTML = list.map((r) => {
      const safeUrl = typeof r.public_url === "string" && /^https?:\/\//i.test(r.public_url) ? r.public_url : "";
      const isOpen = r.status === "open";
      return `<article class="report-card ${isOpen ? "is-open" : ""}" data-report-id="${h(r.id)}">
        <div class="report-head">
          <div class="report-title">
            <span class="report-cat ${sevClass(r.reason_category)}">${h(r.reason_label)}</span>
            <span class="badge ${statusCls(r.status)}">${h(r.status_label)}</span>
            <span class="report-time">${h(r.t || "")}</span>
          </div>
          <div class="report-site">
            <b>${h(r.business_name)}</b>
            <span>${badge(r.site_status)}${r.is_user_suspended ? ` <span class="tag-suspended">Akun dibekukan</span>` : ""}</span>
          </div>
          <div class="report-meta">
            ${r.owner_email ? `<span>Pemilik: ${h(r.owner_email)}</span>` : ""}
            ${safeUrl ? `<a class="info-link" href="${h(safeUrl)}" target="_blank" rel="noopener">${h(safeUrl)} ↗</a>` : ""}
            ${r.reporter_contact ? `<span>Kontak pelapor: <b>${h(r.reporter_contact)}</b></span>` : ""}
          </div>
        </div>

        <blockquote class="report-desc">${h(r.description)}</blockquote>

        ${isOpen ? `
          <div class="report-decision">
            <div class="report-inspect-row">
              ${r.user_id ? `<button class="btn-nav btn-nav-subtle" type="button" data-detail="${h(r.user_id)}">Periksa detail &amp; pratinjau situs</button>` : ""}
              <span class="muted" style="font-size:12px">Periksa isi situs terlebih dahulu sebelum mengambil keputusan.</span>
            </div>
            <textarea class="input report-note-input" rows="2" data-report-note="${h(r.id)}" placeholder="Catatan pertimbangan admin (wajib diisi jika menurunkan situs atau membekukan akun)..."></textarea>
            <div class="report-actions">
              <button class="btn btn-outline btn-sm" type="button" data-report-id="${h(r.id)}" data-report-act="dismiss">Abaikan (Situs aman)</button>
              <button class="btn btn-ghost btn-sm" type="button" data-report-id="${h(r.id)}" data-report-act="resolve_only">Tandai selesai</button>
              <button class="btn btn-danger btn-sm" type="button" data-report-id="${h(r.id)}" data-report-act="takedown">Takedown</button>
              <button class="btn btn-danger btn-sm" type="button" data-report-id="${h(r.id)}" data-report-act="suspend_user">Bekukan Akun</button>
            </div>
          </div>
        ` : `
          <div class="report-resolution">
            <div class="report-res-head">
              <b>Keputusan admin${r.reviewer_name ? ` (${h(r.reviewer_name)})` : ""}</b>
              <span>${h(r.reviewed_t || "")}</span>
            </div>
            <p>${h(r.admin_note || "Tidak ada catatan tambahan.")}</p>
            ${r.user_id ? `<button class="btn-nav btn-nav-subtle" type="button" data-detail="${h(r.user_id)}" style="margin-top:8px">Lihat detail UMKM</button>` : ""}
          </div>
        `}
      </article>`;
    }).join("");
  }

  async function handleResolveReport(reportId, action, triggerBtn) {
    const noteInput = document.querySelector(`[data-report-note="${CSS.escape(String(reportId))}"]`);
    const note = noteInput ? noteInput.value.trim() : "";

    if ((action === "takedown" || action === "suspend_user") && !note) {
      toast("Tuliskan alasan tindakan pada kolom catatan terlebih dahulu.");
      noteInput?.focus();
      return;
    }

    const card = triggerBtn?.closest(".report-card");
    const buttons = card ? $$("button[data-report-act]", card) : (triggerBtn ? [triggerBtn] : []);
    buttons.forEach((b) => { b.disabled = true; });

    try {
      const res = await apiFetch(`${ROUTES.reportsBase}/${encodeURIComponent(reportId)}/resolve`, {
        method: "POST",
        body: JSON.stringify({ action, admin_note: note }),
      });
      if (Array.isArray(res?.reports)) {
        DB.reports = res.reports;
      }
      if (res?.umkm) {
        upsertUmkm(res.umkm);
      }
      applyMutationLogs(res?.logs);
      render();
      const msgMap = {
        dismiss: "Laporan diabaikan — situs dinilai aman dan tetap tayang.",
        resolve_only: "Laporan ditandai selesai ditinjau.",
        takedown: "Situs berhasil diturunkan (Takedown) dan laporan diselesaikan.",
        suspend_user: "Situs diturunkan, akun UMKM dibekukan, dan laporan diselesaikan.",
      };
      toast(msgMap[action] || "Laporan diperbarui.");
    } catch (err) {
      toast(err.message || "Gagal memproses laporan.");
    } finally {
      buttons.forEach((b) => { b.disabled = false; });
    }
  }

  /* ---------------- render: template ---------------- */
  const TPL_CARD_SAMPLES = {
    warung: {
      nama: "Warung Rasa Bu Sari",
      tagline: "Masakan rumahan hangat dengan bumbu segar setiap pagi",
      kategori: "Warung makan & katering",
      deskripsi: "Menyajikan lauk rumahan segar, paket nasi kotak, dan katering keluarga yang dimasak setiap pagi.",
      wa: "081234567890",
      ig: "warungrasa.busari",
      alamat: "Jl. Melati No. 12, Bekasi",
      jam: "Setiap hari, 08.00 – 21.00",
      produk: [
        { nama: "Nasi Ayam Bakar Madu", harga: "25000", ket: "Ayam kampung bakar bumbu kecap, sambal terasi", img: "" },
        { nama: "Nasi Rendang Daging Sapi", harga: "32000", ket: "Dimasak perlahan dengan santan kental", img: "" },
        { nama: "Paket Nasi Kotak 20 Pax", harga: "520000", ket: "Untuk rapat kantor, syukuran, dan arisan", img: "" },
      ],
    },
    "warung-2": {
      nama: "Dapur Bunda Kue & Frozen",
      tagline: "Kue rumahan lembut dan frozen food praktis untuk keluarga",
      kategori: "Kue rumahan & frozen food",
      deskripsi: "Dipanggang dan dikemas higienis setiap hari tanpa pengawet untuk hantaran maupun stok keluarga.",
      wa: "081234567894",
      ig: "dapurbunda.kue",
      alamat: "Perum Griya Indah Blok C4, Tangerang",
      jam: "Selasa – Minggu, 07.30 – 19.00",
      produk: [
        { nama: "Bolu Tape Keju Panggang", harga: "78000", ket: "Loyang 20 cm, lembut dengan taburan keju", img: "" },
        { nama: "Risoles Ragout Creamy (Isi 10)", harga: "45000", ket: "Siap goreng atau frozen tahan 1 bulan", img: "" },
        { nama: "Dimsum Ayam Udang (Isi 15)", harga: "58000", ket: "Padat daging lengkap dengan chili oil", img: "" },
      ],
    },
    butik: {
      nama: "Butik Ayu Atelier",
      tagline: "Potongan busana tenang untuk keseharian dan momen istimewa",
      kategori: "Busana siap pakai",
      deskripsi: "Koleksi pakaian wanita dari katun, linen, dan brokat dengan jahitan rapi produksi terbatas.",
      wa: "081234567891",
      ig: "butikayu.atelier",
      alamat: "Jl. Kemang Selatan No. 19, Jakarta Selatan",
      jam: "Senin – Sabtu, 10.00 – 19.00",
      produk: [
        { nama: "Dress Midi Linen Alami", harga: "365000", ket: "Ukuran S–XL, bahan linen adem", img: "" },
        { nama: "Kebaya Modern Katun Bordir", harga: "445000", ket: "Ringan untuk kondangan dan acara formal", img: "" },
        { nama: "Outer Kimono Tenun Halus", harga: "320000", ket: "All size, mudah dipadupadankan", img: "" },
      ],
    },
    "butik-2": {
      nama: "Galeri Loka",
      tagline: "Kain tenun tangan dan aksesori lokal dari perajin Nusantara",
      kategori: "Fashion & kerajinan lokal",
      deskripsi: "Kurasi kain dan aksesori buatan perajin lokal untuk keseharian modern.",
      wa: "081234567895",
      ig: "galeriloka.id",
      alamat: "Jl. Prawirotaman No. 15, Yogyakarta",
      jam: "Setiap hari, 09.30 – 20.00",
      produk: [
        { nama: "Kemeja Tenun Ikat", harga: "385000", ket: "Ukuran S–XL, katun tenun tangan", img: "" },
        { nama: "Selendang Pewarna Alami", harga: "245000", ket: "Ukuran 180 × 60 cm", img: "" },
        { nama: "Tas Bahu Tenun Kanvas", harga: "195000", ket: "Furing katun tebal, muat laptop", img: "" },
        { nama: "Pouch Etnik Handwoven", harga: "95000", ket: "Resleting kuningan, praktis harian", img: "" },
      ],
    },
    "jasa-2": {
      nama: "Bengkel Sigap Motor & Servis",
      tagline: "Servis cepat, pengecekan teliti, langsung ditangani mekanik",
      kategori: "Bengkel & servis harian",
      deskripsi: "Melayani servis rutin, ganti oli, tune up injeksi, dan perbaikan cepat dengan estimasi jelas di awal.",
      wa: "081234567892",
      ig: "bengkelsigap.id",
      alamat: "Jl. Raya Kalimalang No. 44, Jakarta Timur",
      jam: "Setiap hari, 08.00 – 19.00",
      produk: [
        { nama: "Servis Ringan & Ganti Oli", harga: "95000", ket: "Cek rem & rantai|Bersih filter udara|Oli mesin standar", img: "" },
        { nama: "Tune Up Injeksi Lengkap", harga: "165000", ket: "Scan injeksi|Bersih throttle body|Setel CVT", img: "" },
        { nama: "Tambal Ban Tubeless & Cek Angin", harga: "25000", ket: "Pengerjaan 10 menit|Cek tekanan ban", img: "" },
      ],
    },
    toko: {
      nama: "Toko Kelontong Berkah",
      tagline: "Kebutuhan rumah tangga lengkap, siap antar sampai depan rumah",
      kategori: "Toko kelontong harian",
      deskripsi: "Perlengkapan rumah tangga, kebersihan, minuman, dan kebutuhan harian siap antar area sekitar.",
      wa: "081234567896",
      ig: "tokoberkah.harian",
      alamat: "Jl. Cempaka Raya No. 7, Bandung",
      jam: "Setiap hari, 06.30 – 21.30",
      produk: [
        { nama: "Deterjen Cair 800 ml", harga: "21500", ket: "Kemasan pouch refill, wangi tahan lama", img: "" },
        { nama: "Air Mineral Galon Isi Ulang", harga: "22000", ket: "Bisa antar langsung ke rumah", img: "" },
        { nama: "Sabun Mandi Keluarga 450 ml", harga: "24000", ket: "Aroma segar & lembut di kulit", img: "" },
      ],
    },
    "toko-2": {
      nama: "Agen Sembako Jaya",
      tagline: "Bahan pokok segar untuk kebutuhan dapur maupun stok warung",
      kategori: "Agen sembako & grosir",
      deskripsi: "Beras, minyak goreng, gula pasir, dan telur segar dengan harga eceran maupun grosir warung.",
      wa: "081234567893",
      ig: "sembakojaya.agen",
      alamat: "Jl. Pasar Baru No. 8, Depok",
      jam: "Setiap hari, 06.00 – 21.00",
      produk: [
        { nama: "Beras Pulen Premium 5 kg", harga: "72000", ket: "Beras baru bersih tanpa pemutih", img: "" },
        { nama: "Minyak Goreng Kemasan 2 L", harga: "35500", ket: "Pouch 2 liter, sedia harga karton", img: "" },
        { nama: "Gula Pasir Kristal 1 kg", harga: "17500", ket: "Kemasan pabrik 1 kg", img: "" },
        { nama: "Telur Ayam Negeri 1 kg", harga: "29000", ket: "Segar langsung dari peternak", img: "" },
      ],
    },
    kuliner: {
      nama: "Dapur Bu Sari",
      tagline: "Masakan rumahan, rasa yang bikin rindu",
      kategori: "Kuliner rumahan",
      deskripsi: "Kami memasak dengan bumbu segar setiap pagi. Cocok untuk makan siang keluarga, arisan, dan pesanan catering kecil.",
      wa: "081234567890",
      ig: "dapurbusari",
      alamat: "Jl. Melati No. 12, Bekasi",
      jam: "Setiap hari, 08.00 – 21.00",
      produk: [
        { nama: "Nasi Ayam Bakar", harga: "25000", ket: "Ayam kampung, sambal matah", img: "" },
        { nama: "Nasi Rendang", harga: "30000", ket: "Dimasak 6 jam, daging empuk", img: "" },
        { nama: "Paket Catering 20 pax", harga: "550000", ket: "Nasi, lauk, sayur, buah", img: "" },
      ],
    },
    fashion: {
      nama: "Tenun Loka",
      tagline: "Kain tenun tangan, cerita dari penenun lokal",
      kategori: "Koleksi tenun",
      deskripsi: "Setiap lembar kain ditenun tangan oleh perajin di Nusa Tenggara dan dijahit menjadi pakaian siap pakai.",
      wa: "081234567891",
      ig: "tenunloka",
      alamat: "Yogyakarta, kirim seluruh Indonesia",
      jam: "Pengiriman Senin & Kamis",
      produk: [
        { nama: "Kemeja Tenun Linen", harga: "385000", ket: "Ukuran S–XL, motif ikat", img: "" },
        { nama: "Selendang Tenun", harga: "245000", ket: "Pewarna alami, 180 × 60 cm", img: "" },
        { nama: "Totebag Tenun", harga: "165000", ket: "Lapisan dalam kain katun", img: "" },
      ],
    },
    jasa: {
      nama: "Sigap Teknik",
      tagline: "Servis AC dan kulkas, datang di hari yang sama",
      kategori: "Jasa servis",
      deskripsi: "Teknisi berpengalaman untuk AC, kulkas, dan mesin cuci. Cek dulu, lalu estimasi biaya transparan.",
      wa: "081234567892",
      ig: "sigapteknik",
      alamat: "Melayani Jabodetabek",
      jam: "Senin – Sabtu, 08.00 – 18.00",
      produk: [
        { nama: "Cuci AC", harga: "85000", ket: "Bongkar|Cuci lengkap|Cek freon|Garansi 7 hari", img: "" },
        { nama: "Servis Kulkas", harga: "150000", ket: "Diagnosa|Perbaikan|Test 24 jam", img: "" },
        { nama: "Pasang AC Baru", harga: "350000", ket: "Bracket|Pipa 3m|Vakum", img: "" },
      ],
    },
    retail: {
      nama: "Sembako Jaya",
      tagline: "Belanja harian, harga tetangga",
      kategori: "Toko sembako",
      deskripsi: "Beras, minyak, gula, dan kebutuhan dapur lengkap. Pesan lewat WhatsApp, diantar sampai depan rumah.",
      wa: "081234567893",
      ig: "sembakojaya",
      alamat: "Jl. Pasar Baru No. 8, Depok",
      jam: "Setiap hari, 06.00 – 21.00",
      produk: [
        { nama: "Beras Premium 5 kg", harga: "68000", ket: "Pulen, kemasan baru", img: "" },
        { nama: "Minyak Goreng 2 L", harga: "36000", ket: "Kemasan pouch", img: "" },
        { nama: "Gula Pasir 1 kg", harga: "17500", ket: "Beli 5 lebih murah", img: "" },
      ],
    },
  };

  function buildTplCardPreviewHtml(t) {
    const baseSample = TPL_CARD_SAMPLES[t.id] || TPL_CARD_SAMPLES[t.cat] || TPL_CARD_SAMPLES.kuliner;
    const extracted = typeof globalThis.extractCustomHtmlDefaults === "function"
      ? globalThis.extractCustomHtmlDefaults(t)
      : null;
    const merged = extracted ? { ...baseSample, ...extracted } : baseSample;
    const sampleState = {
      ...merged,
      nama: extracted?.nama || baseSample.nama,
      brand: t.brand || "#dc2626",
      variant: !!t.variant,
      heroImg: "",
      produk: Array.isArray(merged.produk) && merged.produk.length ? merged.produk : baseSample.produk,
    };
    try {
      const rendered = typeof t.render === "function" ? t.render(sampleState) : "";
      return String(rendered || "").replace(/<link\b[^>]*fonts\.googleapis\.com[^>]*>/gi, "");
    } catch {
      return "";
    }
  }

  let tplThumbScaleRaf = 0;
  function syncTplThumbScales() {
    cancelAnimationFrame(tplThumbScaleRaf);
    tplThumbScaleRaf = requestAnimationFrame(() => {
      $$("#tplAdminGrid .tpl-thumb").forEach((box) => {
        const w = box.clientWidth;
        if (w > 0) {
          box.style.setProperty("--tpl-scale", (w / 1280).toFixed(4));
        }
      });
    });
  }

  if (typeof ResizeObserver !== "undefined" && $("#tplAdminGrid")) {
    const ro = new ResizeObserver(() => {
      if (currentView === "template") syncTplThumbScales();
    });
    ro.observe($("#tplAdminGrid"));
  } else {
    window.addEventListener("resize", () => {
      if (currentView === "template") syncTplThumbScales();
    });
  }

  function renderTplAdmin() {
    const grid = $("#tplAdminGrid");
    if (!grid) return;
    const templates = getTemplates();
    grid.innerHTML = templates.map((t) => {
      const active = !!DB.tplActive[t.id];
      const usedCount = Number(t.usage_count || 0);
      const canDelete = usedCount === 0 && templates.length > 1;
      const deleteTitle = usedCount > 0
        ? `Sedang dipakai oleh ${usedCount} situs UMKM`
        : templates.length <= 1
          ? "Minimal harus tersisa satu template"
          : "Hapus template";
      const statusNote = usedCount > 0
        ? `${active ? "Aktif" : "Nonaktif"} · ${usedCount} UMKM`
        : (active ? "Aktif" : "Nonaktif");
      const previewDoc = buildTplCardPreviewHtml(t);
      const isHotBadge = String(t.badge || "").toLowerCase() === "populer";
      return `
      <article class="tpl-card ${active ? "" : "is-off"}">
        <div class="tpl-thumb" data-code-tpl="${h(t.id)}" title="Klik untuk melihat kode HTML & pratinjau penuh">
          ${t.badge ? `<span class="tpl-thumb-badge ${isHotBadge ? "is-hot" : ""}">${h(t.badge)}</span>` : ""}
          ${t.custom_html ? `<span class="tpl-thumb-kind">HTML Kustom</span>` : ""}
          <iframe class="tpl-thumb-frame" sandbox="allow-scripts" tabindex="-1" title="Pratinjau ${h(t.name)}" srcdoc="${h(previewDoc)}"></iframe>
        </div>
        <div class="tpl-body">
          <div class="tpl-top">
            <div class="tpl-head-info">
              <div class="tpl-title-row">
                <span class="tpl-swatch" style="background:${h(t.brand || "#dc2626")}"></span>
                <h3>${h(t.name)}</h3>
              </div>
              <small>${h(formatCategoryLabel(t.cat))}</small>
            </div>
            <label class="toggle" title="${active ? "Nonaktifkan template" : "Aktifkan template"}">
              <input type="checkbox" data-tpl="${h(t.id)}" ${active ? "checked" : ""}>
              <span class="track"></span>
            </label>
          </div>
          <p class="tpl-blurb">${h(t.blurb)}</p>
          <div class="tpl-foot">
            <span class="tpl-status ${active ? "is-on" : "is-off"}">${h(statusNote)}</span>
            <small>${h(t.tag1)} · ${h(t.tag2)}</small>
          </div>
        </div>
        <div class="tpl-actions">
          <button class="tpl-act-btn" type="button" data-edit-tpl="${h(t.id)}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
            <span>Edit</span>
          </button>
          <button class="tpl-act-btn" type="button" data-code-tpl="${h(t.id)}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
            <span>Kode HTML</span>
          </button>
          <button class="tpl-act-btn is-danger" type="button" data-del-tpl="${h(t.id)}" ${canDelete ? "" : "disabled"} title="${h(deleteTitle)}" aria-label="${h(deleteTitle)}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </div>
      </article>`;
    }).join("");
    syncTplThumbScales();
  }

  /* ---------------- render: statistik ---------------- */
  let statCategoryScope = "published";

  function renderStats() {
    const totalUmkm = DB.umkm.length;
    const liveCount = count("Tayang");
    const waitCount = count("Menunggu");
    const draftCount = count("Draf");
    const suspendedSiteCount = count("Ditangguhkan");
    const frozenAccountCount = DB.umkm.filter((u) => !!u.is_suspended).length;
    const openReports = openReportsCount();
    const readyCount = DB.umkm.filter((u) => complete(u) >= 4).length;
    const partialCount = DB.umkm.filter((u) => {
      const c = complete(u);
      return c >= 2 && c < 4;
    }).length;
    const starterCount = Math.max(0, totalUmkm - readyCount - partialCount);
    const livePct = totalUmkm ? Math.round((liveCount / totalUmkm) * 100) : 0;
    const readyPct = totalUmkm ? Math.round((readyCount / totalUmkm) * 100) : 0;
    const templates = getTemplates();
    const activeTplCount = templates.filter((t) => !!DB.tplActive[t.id]).length;
    const notLiveCount = Math.max(0, totalUmkm - liveCount);

    const icoUsers = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
    const icoGlobe = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
    const icoQueue = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
    const icoCheck = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;

    const kpis = [
      {
        label: "Total UMKM",
        value: totalUmkm,
        pill: `${totalUmkm} akun`,
        pillCls: "neutral",
        sub: totalUmkm ? `${liveCount} tayang · ${notLiveCount} belum tayang` : "Belum ada UMKM terdaftar",
        tone: "slate",
        icon: icoUsers,
        progress: null,
        nav: "umkm",
      },
      {
        label: "Situs Tayang",
        value: liveCount,
        pill: `${livePct}%`,
        pillCls: "ok",
        sub: `Dari ${totalUmkm} UMKM sudah aktif publik`,
        tone: "green",
        icon: icoGlobe,
        progress: livePct,
        nav: "umkm-tayang",
      },
      {
        label: "Antrian Verifikasi",
        value: waitCount,
        pill: waitCount > 0 ? "Perlu dicek" : "Semua beres",
        pillCls: waitCount > 0 ? "hot" : "ok",
        sub: waitCount > 0 ? `${waitCount} situs menunggu persetujuan tayang` : "Tidak ada pengajuan menunggu",
        tone: waitCount > 0 ? "hot" : "green",
        icon: icoQueue,
        progress: null,
        nav: "antrean",
      },
      {
        label: "Profil Lengkap (4/4)",
        value: readyCount,
        pill: `${readyPct}%`,
        pillCls: "info",
        sub: `${readyCount} dari ${totalUmkm} UMKM penuhi 4 syarat wajib`,
        tone: "blue",
        icon: icoCheck,
        progress: readyPct,
        nav: "umkm",
      },
    ];

    $("#statBody").innerHTML = kpis.map((x) => `
      <button class="stat-kpi tone-${x.tone}" type="button" data-stat-nav="${x.nav}">
        <div class="stat-kpi-top">
          <span class="stat-kpi-ico">${x.icon}</span>
          <span class="stat-kpi-pill is-${x.pillCls}">${h(x.pill)}</span>
        </div>
        <div class="stat-kpi-label">${h(x.label)}</div>
        <div class="stat-kpi-val">${x.value}</div>
        <div class="stat-kpi-sub">${h(x.sub)}</div>
        ${x.progress !== null ? `<div class="stat-kpi-bar" aria-hidden="true"><i style="width:${x.progress}%"></i></div>` : ""}
      </button>`).join("");

    /* --- 1. Bar chart kategori --- */
    $$("[data-stat-scope]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.statScope === statCategoryScope);
    });
    const scopedUmkm = statCategoryScope === "all"
      ? DB.umkm.filter((u) => u.has_site || u.state?.template)
      : DB.umkm.filter((u) => u.status === "Tayang");

    const titleEl = $("#statCatTitle");
    const subEl = $("#statCatSub");
    if (titleEl) {
      titleEl.textContent = statCategoryScope === "all"
        ? "Sebaran Kategori Semua UMKM"
        : "Sebaran Kategori Situs Tayang";
    }
    if (subEl) {
      subEl.textContent = statCategoryScope === "all"
        ? `Menampilkan ${scopedUmkm.length} UMKM berdasarkan kategori template yang dipilih`
        : `Menampilkan ${scopedUmkm.length} situs yang sudah tayang publik`;
    }

    const cats = {};
    scopedUmkm.forEach((u) => {
      const c = TEMPLATE_BY_ID(u.state?.template).cat || "kuliner";
      cats[c] = (cats[c] || 0) + 1;
    });
    const keys = Object.keys(cats).sort((a, b) => cats[b] - cats[a]);
    const totalCat = keys.reduce((a, k) => a + cats[k], 0);
    const palette = { kuliner: "#dc2626", fashion: "#7c3aed", jasa: "#2563eb", retail: "#0d9488", kreatif: "#d97706" };
    const extraColors = ["#db2777", "#059669", "#4f46e5", "#ea580c", "#0891b2"];
    let extraIdx = 0;
    const colorOf = (k) => {
      if (palette[k]) return palette[k];
      const c = extraColors[extraIdx % extraColors.length];
      extraIdx += 1;
      return c;
    };

    if (!keys.length) {
      $("#statBars").innerHTML = `<div class="stat-empty">Belum ada data situs untuk cakupan ini.</div>`;
    } else {
      const maxVal = Math.max(...keys.map((k) => cats[k]), 1);
      const step = maxVal <= 4 ? 1 : Math.ceil(maxVal / 4);
      const axisMax = maxVal <= 4 ? maxVal : step * 4;
      const ticks = [];
      for (let v = axisMax; v >= 0; v -= step) ticks.push(v);

      const topCount = cats[keys[0]];
      const topLabels = keys.filter((k) => cats[k] === topCount).map((k) => formatCategoryLabel(k));
      const topSummary = topLabels.length > 1
        ? `${topLabels.join(" & ")} (masing-masing ${topCount} situs)`
        : `${topLabels[0]} (${topCount} situs · ${Math.round((topCount / totalCat) * 100)}%)`;

      $("#statBars").innerHTML = `
        <div class="bar-chart-wrap" role="img" aria-label="Diagram batang kategori situs UMKM">
          <div class="bar-insight">
            <span class="bar-insight-tag">Terbanyak</span>
            <span class="bar-insight-txt"><b>${h(topSummary)}</b> dari total ${totalCat} situs di ${keys.length} kategori</span>
          </div>
          <div class="bar-chart-scroll">
            <div class="bar-chart">
              <div class="bar-yaxis" aria-hidden="true">
                ${ticks.map((t) => `<span>${t}</span>`).join("")}
              </div>
              <div class="bar-plot">
                <div class="bar-grid" aria-hidden="true">
                  ${ticks.map(() => `<i></i>`).join("")}
                </div>
                <div class="bar-cols">
                  ${keys.map((k) => {
                    const val = cats[k];
                    const pct = Math.round((val / totalCat) * 100);
                    const heightPct = (val / axisMax) * 100;
                    const color = colorOf(k);
                    const label = formatCategoryLabel(k);
                    return `
                      <div class="bar-col">
                        <div class="bar-track">
                          <div class="bar-stack" style="height:${heightPct.toFixed(2)}%">
                            <div class="bar-val">
                              <b>${val} situs</b>
                              <span>${pct}%</span>
                            </div>
                            <div class="bar-fill" style="background:${color}" title="${h(label)}: ${val} situs (${pct}%)"></div>
                          </div>
                        </div>
                        <div class="bar-label" title="${h(label)}">
                          <span class="bar-dot" style="background:${color}"></span>
                          <span>${h(label)}</span>
                        </div>
                      </div>`;
                  }).join("")}
                </div>
              </div>
            </div>
          </div>
        </div>`;
    }

    /* --- 2. Komposisi status seluruh UMKM --- */
    const statusSubEl = $("#statStatusSub");
    if (statusSubEl) {
      statusSubEl.textContent = `Total ${totalUmkm} UMKM = ${liveCount} tayang + ${waitCount} antrian + ${draftCount} draf${suspendedSiteCount ? ` + ${suspendedSiteCount} ditangguhkan` : ""}`;
    }

    const statusRows = [
      { key: "Tayang", label: "Tayang (Publik)", desc: "Aktif dan bisa diakses pengunjung", count: liveCount, color: "#16a34a" },
      { key: "Menunggu", label: "Menunggu Verifikasi", desc: "Sudah diajukan, menunggu persetujuan", count: waitCount, color: "#d97706" },
      { key: "Draf", label: "Draf (Belum Publish)", desc: "Masih disusun di Studio UMKM", count: draftCount, color: "#64748b" },
      { key: "Ditangguhkan", label: "Ditangguhkan", desc: "Diturunkan sementara oleh admin", count: suspendedSiteCount, color: "#dc2626" },
    ];

    const stackHtml = totalUmkm
      ? statusRows
          .filter((r) => r.count > 0)
          .map((r) => {
            const pct = (r.count / totalUmkm) * 100;
            return `<span style="width:${pct.toFixed(2)}%;background:${r.color}" title="${h(r.label)}: ${r.count} UMKM (${Math.round(pct)}%)"></span>`;
          })
          .join("")
      : `<span style="width:100%;background:#e2e8f0"></span>`;

    const statStatusEl = $("#statStatus");
    if (statStatusEl) {
      statStatusEl.innerHTML = `
        <div class="stat-box-pad">
          <div class="status-stack-wrap">
            <div class="status-stack-bar" aria-hidden="true">${stackHtml}</div>
            <div class="status-stack-note">Klik salah satu status di bawah untuk langsung melihat daftar UMKM-nya.</div>
          </div>
          <div class="status-list">
            ${statusRows.map((r) => {
              const pct = totalUmkm ? Math.round((r.count / totalUmkm) * 100) : 0;
              return `
                <button class="status-item" type="button" data-stat-umkm-status="${h(r.key)}">
                  <span class="status-dot" style="background:${r.color}"></span>
                  <div class="status-info">
                    <b>${h(r.label)}</b>
                    <small>${h(r.desc)}</small>
                  </div>
                  <div class="status-nums">
                    <b>${r.count} UMKM</b>
                    <span>${pct}%</span>
                  </div>
                </button>`;
            }).join("")}
          </div>
        </div>`;
    }

    /* --- 3. Template terpopuler --- */
    const tplCounts = {};
    DB.umkm.forEach((u) => {
      if (!u.has_site && !u.state?.template) return;
      const tid = u.state?.template || "warung";
      tplCounts[tid] = (tplCounts[tid] || 0) + 1;
    });
    const usedTotal = Object.values(tplCounts).reduce((a, b) => a + b, 0);
    const tplRanking = templates
      .map((t) => ({
        id: t.id,
        name: t.name,
        cat: formatCategoryLabel(t.cat),
        active: !!DB.tplActive[t.id],
        count: tplCounts[t.id] || 0,
        color: t.brand || "#dc2626",
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    const usedTemplateTypes = tplRanking.filter((t) => t.count > 0).length;
    const tplSubEl = $("#statTplSub");
    if (tplSubEl) {
      tplSubEl.textContent = `${activeTplCount} dari ${templates.length} template aktif · ${usedTemplateTypes} sedang dipakai UMKM`;
    }

    const statTplEl = $("#statTemplates");
    if (statTplEl) {
      const visibleTpls = tplRanking.filter((t) => t.count > 0).slice(0, 6);
      const maxTpl = Math.max(...visibleTpls.map((t) => t.count), 1);
      if (!visibleTpls.length) {
        statTplEl.innerHTML = `<div class="stat-empty">Belum ada UMKM yang memilih template.</div>`;
      } else {
        statTplEl.innerHTML = `
          <div class="stat-box-pad">
            <div class="rank-list">
              ${visibleTpls.map((t, idx) => {
                const pct = usedTotal ? Math.round((t.count / usedTotal) * 100) : 0;
                const barW = Math.max(8, Math.round((t.count / maxTpl) * 100));
                return `
                  <div class="rank-row">
                    <div class="rank-head">
                      <div class="rank-name">
                        <span class="rank-num">${idx + 1}</span>
                        <b>${h(t.name)}</b>
                        <span class="rank-cat">${h(t.cat)}</span>
                        ${t.active ? "" : `<span class="rank-off">Nonaktif</span>`}
                      </div>
                      <div class="rank-val"><b>${t.count} UMKM</b> <span>(${pct}%)</span></div>
                    </div>
                    <div class="rank-track"><i style="width:${barW}%;background:${t.color}"></i></div>
                  </div>`;
              }).join("")}
            </div>
            ${tplRanking.length > visibleTpls.length ? `<div class="rank-foot">${tplRanking.length - visibleTpls.length} template lainnya belum dipilih UMKM.</div>` : ""}
          </div>`;
      }
    }

    /* --- 4. Kesiapan konten & moderasi --- */
    const readinessRows = [
      { label: "Lengkap (4/4 syarat)", desc: "Nama, WhatsApp, jam buka, dan produk sudah terisi", count: readyCount, color: "#16a34a" },
      { label: "Sebagian (2–3/4 syarat)", desc: "Perlu melengkapi beberapa bagian sebelum tayang", count: partialCount, color: "#d97706" },
      { label: "Tahap awal (0–1/4 syarat)", desc: "Baru mendaftar atau baru mulai mengisi profil", count: starterCount, color: "#94a3b8" },
    ];

    const statReadinessEl = $("#statReadiness");
    if (statReadinessEl) {
      statReadinessEl.innerHTML = `
        <div class="stat-box-pad">
          <div class="rank-list">
            ${readinessRows.map((r) => {
              const pct = totalUmkm ? Math.round((r.count / totalUmkm) * 100) : 0;
              return `
                <div class="rank-row">
                  <div class="rank-head">
                    <div class="rank-name">
                      <b>${h(r.label)}</b>
                    </div>
                    <div class="rank-val"><b>${r.count} UMKM</b> <span>(${pct}%)</span></div>
                  </div>
                  <div class="rank-track"><i style="width:${pct}%;background:${r.color}"></i></div>
                  <div class="rank-desc">${h(r.desc)}</div>
                </div>`;
            }).join("")}
          </div>

          <div class="mod-tiles">
            <button class="mod-tile ${openReports > 0 ? "is-alert" : "is-calm"}" type="button" data-stat-nav="laporan">
              <span class="mod-tile-label">Laporan publik terbuka</span>
              <div class="mod-tile-val"><b>${openReports}</b><span>${openReports > 0 ? "Perlu ditinjau" : "Aman"}</span></div>
            </button>
            <button class="mod-tile ${frozenAccountCount > 0 ? "is-warn" : "is-calm"}" type="button" data-stat-nav="umkm">
              <span class="mod-tile-label">Akun dibekukan</span>
              <div class="mod-tile-val"><b>${frozenAccountCount}</b><span>${frozenAccountCount > 0 ? "Dalam penindakan" : "Normal"}</span></div>
            </button>
          </div>
        </div>`;
    }
  }

  document.addEventListener("click", (e) => {
    const scopeBtn = e.target.closest("[data-stat-scope]");
    if (scopeBtn) {
      statCategoryScope = scopeBtn.dataset.statScope === "all" ? "all" : "published";
      renderStats();
      return;
    }
    const stBtn = e.target.closest("[data-stat-umkm-status]");
    if (stBtn) {
      const targetStatus = stBtn.dataset.statUmkmStatus || "semua";
      umkmStatus = targetStatus;
      $$("#umkmFilters .chip").forEach((c) => c.classList.toggle("is-active", c.dataset.status === targetStatus));
      go("umkm");
      return;
    }
    const navBtn = e.target.closest("[data-stat-nav]");
    if (navBtn) {
      const dest = navBtn.dataset.statNav;
      if (dest === "umkm-tayang") {
        umkmStatus = "Tayang";
        $$("#umkmFilters .chip").forEach((c) => c.classList.toggle("is-active", c.dataset.status === "Tayang"));
        go("umkm");
      } else if (dest === "umkm") {
        umkmStatus = "semua";
        $$("#umkmFilters .chip").forEach((c) => c.classList.toggle("is-active", c.dataset.status === "semua"));
        go("umkm");
      } else if (dest) {
        go(dest);
      }
    }
  });

  /* ---------------- render: log aktivitas ---------------- */
  const LOG_META = {
    approve: {
      label: "Disetujui",
      icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    },
    auto: {
      label: "Auto tayang",
      icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    },
    revise: {
      label: "Revisi",
      icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`,
    },
    note: {
      label: "Catatan",
      icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
    },
    template: {
      label: "Template",
      icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>`,
    },
    settings: {
      label: "Pengaturan",
      icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    },
    general: {
      label: "Pengajuan",
      icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
    },
    security: {
      label: "Keamanan",
      icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
    },
  };

  let logSearch = "";
  let logKind = "semua";
  let logSearchTimer = null;

  function formatLogExactTime(at) {
    const d = new Date(at);
    if (!isFinite(d.getTime())) return "";
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  }

  function formatLogDateGroup(at) {
    const d = new Date(at);
    if (!isFinite(d.getTime())) return "Tanggal tidak diketahui";
    const now = new Date();
    const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diffDays = Math.round((startOf(now) - startOf(d)) / 86400000);
    if (diffDays === 0) return "Hari ini";
    if (diffDays === 1) return "Kemarin";
    return new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(d);
  }

  function findUmkmForLogWho(who) {
    const needle = String(who || "").trim().toLowerCase();
    if (!needle) return null;
    return (
      DB.umkm.find((u) => {
        const names = [displayName(u), u.business_name, u.name]
          .filter(Boolean)
          .map((x) => String(x).trim().toLowerCase());
        return names.includes(needle);
      }) || null
    );
  }

  function logRow(e, full) {
    const kind = Object.hasOwn(LOG_META, e.kind) ? e.kind : "general";
    const meta = LOG_META[kind];
    const whoText = e.who || "Sistem";
    const matchedUmkm = findUmkmForLogWho(e.who);
    const targetChip = matchedUmkm
      ? `<button type="button" class="log-target is-link" data-detail="${h(matchedUmkm.id)}" title="Buka detail ${h(whoText)}">${h(whoText)} <span aria-hidden="true">↗</span></button>`
      : `<span class="log-target">${h(whoText)}</span>`;
    const exact = formatLogExactTime(e.at);
    const rel = LOG.timeAgo(e.at);
    const actorText = e.actor ? `Oleh ${e.actor}` : "";

    if (!full) {
      return `<div class="log-row is-compact">
        <span class="log-ico k-${h(kind)}">${meta.icon}</span>
        <div class="log-body">
          <div class="log-top">
            <b>${h(e.title)}</b>
            <span class="log-kind k-${h(kind)}">${h(meta.label)}</span>
          </div>
          <div class="log-sub">${targetChip}</div>
        </div>
        <div class="log-meta">
          <span class="log-time-rel" title="${h(exact)}">${h(rel)}</span>
        </div>
      </div>`;
    }

    return `<div class="log-row">
      <span class="log-ico k-${h(kind)}">${meta.icon}</span>
      <div class="log-body">
        <div class="log-top">
          <b>${h(e.title)}</b>
          <span class="log-kind k-${h(kind)}">${h(meta.label)}</span>
        </div>
        ${e.text ? `<p class="log-desc">${h(e.text)}</p>` : ""}
        <div class="log-sub">
          ${targetChip}
          ${actorText ? `<span class="log-actor">${h(actorText)}</span>` : ""}
        </div>
      </div>
      <div class="log-meta">
        <span class="log-time-rel">${h(rel)}</span>
        ${exact ? `<span class="log-time-abs">${h(exact)}</span>` : ""}
      </div>
    </div>`;
  }

  function renderLogListGrouped(items) {
    if (!items.length) {
      const hasFilter = logKind !== "semua" || logSearch.trim() !== "";
      return `<div class="log-empty">
        <b>${hasFilter ? "Tidak ada aktivitas yang cocok" : "Belum ada aktivitas tercatat"}</b>
        <span>${hasFilter ? "Coba ubah kata kunci pencarian atau pilih kategori lain." : "Aktivitas persetujuan, revisi, dan perubahan template akan muncul di sini."}</span>
      </div>`;
    }
    let lastGroup = "";
    const parts = [];
    items.forEach((e) => {
      const grp = formatLogDateGroup(e.at);
      if (grp !== lastGroup) {
        parts.push(`<div class="log-date-head">${h(grp)}</div>`);
        lastGroup = grp;
      }
      parts.push(logRow(e, true));
    });
    return parts.join("");
  }

  function renderLogPager(p) {
    const pagerEl = $("#logPager");
    if (!pagerEl) return;
    if (p.total === 0) {
      pagerEl.innerHTML = "";
      pagerEl.hidden = true;
      return;
    }
    pagerEl.hidden = false;
    let start = Math.max(1, p.page - 3);
    const end = Math.min(p.pages, start + 6);
    start = Math.max(1, end - 6);
    const nums = [];
    for (let i = start; i <= end; i++) {
      nums.push(`<button class="pager-num ${i === p.page ? "is-active" : ""}" data-log-page="${i}" type="button" ${i === p.page ? 'aria-current="page"' : ""}>${i}</button>`);
    }
    const fromIdx = (p.page - 1) * 8 + 1;
    const toIdx = Math.min(p.total, (p.page - 1) * 8 + p.items.length);
    pagerEl.innerHTML = `
      <span class="pager-info">Menampilkan <b>${fromIdx}–${toIdx}</b> dari <b>${p.total}</b> entri</span>
      <div class="pager-ctrl">
        <button class="pager-btn" data-log-page="${p.page - 1}" type="button" ${p.page <= 1 ? "disabled" : ""}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
          <span>Sebelumnya</span>
        </button>
        <div class="pager-nums">${nums.join("")}</div>
        <button class="pager-btn" data-log-page="${p.page + 1}" type="button" ${p.page >= p.pages ? "disabled" : ""}>
          <span>Berikutnya</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
        </button>
      </div>`;
  }

  function renderLogs() {
    const recent = DB.logs.slice(0, 5);
    $("#dashboardLogs").innerHTML = recent.length
      ? recent.map((e) => logRow(e, false)).join("")
      : `<p class="pad muted" style="font-size:13px">Belum ada aktivitas tercatat.</p>`;

    const p = logPageData || LOG.pageLogs(DB.logs, logPage);
    logPage = p.page;
    const kindLabels = {
      semua: "Semua aktivitas",
      approve: "Aktivitas persetujuan",
      revise: "Aktivitas revisi",
      general: "Pengajuan publikasi",
      note: "Catatan pendamping",
      template: "Perubahan template",
      settings: "Perubahan pengaturan",
      security: "Peringatan keamanan",
    };
    const titleEl = $("#logListTitle");
    if (titleEl) titleEl.textContent = kindLabels[logKind] || "Semua aktivitas";
    $("#logCount").textContent = p.total + " entri";
    $("#logList").innerHTML = renderLogListGrouped(p.items);
    renderLogPager(p);
  }

  async function loadLogsPage(page) {
    const targetPage = Math.max(1, Number(page) || 1);
    const seq = ++logFetchSeq;
    const params = new URLSearchParams({ page: String(targetPage) });
    if (logKind && logKind !== "semua") params.set("kind", logKind);
    if (logSearch.trim()) params.set("q", logSearch.trim());

    try {
      const res = await apiFetch(`${ROUTES.logs}?${params.toString()}`);
      if (seq !== logFetchSeq) return;
      logPageData = {
        items: Array.isArray(res.items) ? res.items : [],
        page: Number(res.page) || targetPage,
        pages: Math.max(1, Number(res.pages) || 1),
        total: Number(res.total) || 0,
      };
      logPage = logPageData.page;
      renderLogs();
    } catch (err) {
      if (seq === logFetchSeq) {
        toast(err.message || "Gagal memuat log aktivitas.");
      }
    }
  }

  async function exportLogsCsv() {
    const btn = $("#btnExportLogs");
    if (btn) btn.disabled = true;
    try {
      const params = new URLSearchParams({ page: "1", per_page: "200" });
      if (logKind && logKind !== "semua") params.set("kind", logKind);
      if (logSearch.trim()) params.set("q", logSearch.trim());
      const res = await apiFetch(`${ROUTES.logs}?${params.toString()}`);
      const items = Array.isArray(res.items) ? res.items : [];
      if (!items.length) {
        toast("Tidak ada data aktivitas untuk diekspor.");
        return;
      }
      const csvCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
      const header = ["Waktu", "Kategori", "Aktivitas", "Objek / UMKM", "Pelaku", "Keterangan"];
      const rows = items.map((e) => {
        const kind = Object.hasOwn(LOG_META, e.kind) ? e.kind : "general";
        return [
          formatLogExactTime(e.at),
          LOG_META[kind].label,
          e.title || "",
          e.who || "Sistem",
          e.actor || "-",
          e.text || "",
        ].map(csvCell).join(",");
      });
      const csv = "\uFEFF" + [header.map(csvCell).join(","), ...rows].join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const a = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = URL.createObjectURL(blob);
      a.download = `log-aktivitas-inamikro-${stamp}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast(`${items.length} log aktivitas diekspor ke CSV.`);
    } catch (err) {
      toast(err.message || "Gagal mengekspor log aktivitas.");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  $("#logSearch")?.addEventListener("input", (e) => {
    logSearch = e.target.value;
    clearTimeout(logSearchTimer);
    logSearchTimer = setTimeout(() => {
      logPage = 1;
      loadLogsPage(1);
    }, 240);
  });

  $("#logFilters")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-log-kind]");
    if (!chip) return;
    logKind = chip.dataset.logKind || "semua";
    $$("#logFilters .chip").forEach((c) => c.classList.toggle("is-active", c === chip));
    logPage = 1;
    loadLogsPage(1);
  });

  $("#btnRefreshLogs")?.addEventListener("click", () => {
    loadLogsPage(logPage);
    toast("Log aktivitas dimuat ulang.");
  });

  $("#btnExportLogs")?.addEventListener("click", exportLogsCsv);

  /* ---------------- render: pengaturan ---------------- */
  const ADMIN_PESAN = "Halo kak, butuh bantuan INAmikro.";
  function renderSettings() {
    const a = DB.settings || {};
    const namaInput = $("#adminNama");
    const waInput = $("#adminWa");
    if (namaInput && document.activeElement !== namaInput) {
      namaInput.value = a.admin_name || "";
    }
    if (waInput && document.activeElement !== waInput) {
      waInput.value = a.admin_whatsapp || "";
    }
    $("#adminPreview").textContent = SET.waPreview(waInput ? waInput.value : a.admin_whatsapp, ADMIN_PESAN);
  }

  /* ---------------- render all ---------------- */
  function render() {
    $("#navQueue").textContent = count("Menunggu");
    const navReports = $("#navReports");
    if (navReports) navReports.textContent = openReportsCount();
    renderDashboard();
    renderUmkm();
    if (currentView === "detail" && detailId != null) {
      renderDetail();
    }
    renderQueue();
    renderReports();
    if (currentView === "template") {
      renderTplAdmin();
    }
    renderStats();
    renderLogs();
    renderSettings();
  }

  /* ---------------- aksi API ---------------- */
  function openDetail(id) {
    detailId = id;
    go("detail");
  }

  function applyMutationLogs(logs) {
    if (Array.isArray(logs)) {
      DB.logs = logs;
    }
    logPageData = null;
    if (currentView === "log") {
      loadLogsPage(logPage);
    }
  }

  async function approve(id, triggerBtn) {
    const u = DB.umkm.find((x) => String(x.id) === String(id));
    if (!u) return;
    if (!u.has_site) {
      toast("UMKM ini belum membuat draf situs di Studio.");
      return;
    }

    const buttons = triggerBtn ? [triggerBtn] : [];
    if (currentView === "detail" && String(detailId) === String(id)) {
      buttons.push($("#btnApprove"), $("#btnRevise"), $("#btnSaveNote"));
    }
    buttons.forEach((b) => { if (b) b.disabled = true; });

    try {
      const res = await apiFetch(`${ROUTES.umkmBase}/${encodeURIComponent(id)}/approve`, {
        method: "POST",
      });
      if (res?.umkm) upsertUmkm(res.umkm);
      applyMutationLogs(res?.logs);
      buttons.forEach((b) => { if (b) b.disabled = false; });
      render();
      toast(displayName(res?.umkm || u) + " disetujui tayang ✓");
    } catch (err) {
      toast(err.message || "Gagal menyetujui situs.");
    } finally {
      buttons.forEach((b) => { if (b) b.disabled = false; });
    }
  }

  /* modal alasan revisi / takedown / suspend */
  let reasonAction = null;
  function openReason(id, mode = "revise") {
    const u = DB.umkm.find((x) => String(x.id) === String(id));
    if (mode !== "suspend" && u && !u.has_site) {
      toast("UMKM ini belum membuat draf situs di Studio.");
      return;
    }
    const cfgMap = {
      revise: {
        title: "Minta revisi",
        desc: "Tulis bagian yang perlu diperbaiki UMKM.",
        ph: "Contoh: jam buka belum diisi, tolong lengkapi ya.",
        ok: "Kirim revisi",
      },
      takedown: {
        title: "Turunkan situs (Takedown)",
        desc: "Situs publik akan langsung dimatikan dan tidak dapat diakses. Tulis alasan penindakan.",
        ph: "Contoh: Terdeteksi konten terlarang / tidak sesuai ketentuan INAmikro.",
        ok: "Ya, turunkan situs",
      },
      suspend: {
        title: "Bekukan akun UMKM",
        desc: "Akun tidak bisa login dan situs publiknya akan langsung diturunkan. Tulis alasan pembekuan.",
        ph: "Contoh: Penyalahgunaan platform untuk promosi konten ilegal.",
        ok: "Ya, bekukan akun",
      },
    };
    const cfg = cfgMap[mode] || cfgMap.revise;
    reasonAction = { id, mode };
    $("#reasonModal").hidden = false;
    $("#reasonTitle").textContent = cfg.title;
    $("#reasonFor").textContent = cfg.desc;
    $("#reasonText").value = "";
    $("#reasonText").placeholder = cfg.ph;
    $("#reasonOk").textContent = cfg.ok;
    setTimeout(() => $("#reasonText").focus(), 30);
  }
  function closeReason() {
    $("#reasonModal").hidden = true;
    reasonAction = null;
  }
  $("#reasonCancel").addEventListener("click", closeReason);
  $("#reasonModal").addEventListener("click", (e) => { if (e.target.id === "reasonModal") closeReason(); });
  $("#reasonOk").addEventListener("click", async () => {
    const txt = $("#reasonText").value.trim();
    if (!txt) {
      toast("Isi alasannya dulu ya");
      $("#reasonText").focus();
      return;
    }
    if (!reasonAction) return;
    const targetId = reasonAction.id;
    const mode = reasonAction.mode || "revise";
    const endpointMap = { revise: "revise", takedown: "takedown", suspend: "suspend" };
    const toastMap = {
      revise: "Catatan revisi dikirim",
      takedown: "Situs berhasil diturunkan dari publik",
      suspend: "Akun UMKM berhasil dibekukan",
    };
    const okBtn = $("#reasonOk");
    const cancelBtn = $("#reasonCancel");
    okBtn.disabled = true;
    cancelBtn.disabled = true;

    try {
      const res = await apiFetch(`${ROUTES.umkmBase}/${encodeURIComponent(targetId)}/${endpointMap[mode] || "revise"}`, {
        method: "POST",
        body: JSON.stringify({ reason: txt }),
      });
      if (res?.umkm) upsertUmkm(res.umkm);
      applyMutationLogs(res?.logs);
      closeReason();
      render();
      toast(toastMap[mode] || "Berhasil diperbarui");
    } catch (err) {
      toast(err.message || "Gagal memproses tindakan.");
    } finally {
      okBtn.disabled = false;
      cancelBtn.disabled = false;
    }
  });

  /* klik aksi dalam tabel / antrean / pager */
  document.addEventListener("click", (e) => {
    const d = e.target.closest("[data-detail]");
    if (d) { openDetail(d.dataset.detail); return; }
    const a = e.target.closest("[data-approve]");
    if (a) { approve(a.dataset.approve, a); return; }
    const r = e.target.closest("[data-revise]");
    if (r) { openReason(r.dataset.revise); return; }
    const rep = e.target.closest("[data-report-act]");
    if (rep) { handleResolveReport(rep.dataset.reportId, rep.dataset.reportAct, rep); return; }
    const pg = e.target.closest("[data-log-page]");
    if (pg && !pg.disabled) {
      loadLogsPage(Number(pg.dataset.logPage) || 1);
    }
  });

  /* tombol di halaman detail */
  $("#btnSaveNote").addEventListener("click", async () => {
    const u = DB.umkm.find((x) => String(x.id) === String(detailId));
    if (!u || !u.has_site) return;

    const btn = $("#btnSaveNote");
    btn.disabled = true;
    try {
      const res = await apiFetch(`${ROUTES.umkmBase}/${encodeURIComponent(u.id)}/note`, {
        method: "PATCH",
        body: JSON.stringify({ note: $("#detailNote").value.trim() }),
      });
      if (res?.umkm) upsertUmkm(res.umkm);
      applyMutationLogs(res?.logs);
      renderDetail();
      renderLogs();
      toast("Catatan tersimpan");
    } catch (err) {
      toast(err.message || "Gagal menyimpan catatan.");
    } finally {
      btn.disabled = !u.has_site;
    }
  });
  $("#btnApprove").addEventListener("click", () => {
    if (detailId != null) approve(detailId, $("#btnApprove"));
  });
  $("#btnRevise").addEventListener("click", () => {
    if (detailId != null) openReason(detailId, "revise");
  });
  $("#btnTakedown")?.addEventListener("click", () => {
    if (detailId != null) openReason(detailId, "takedown");
  });
  $("#btnSuspendUser")?.addEventListener("click", async () => {
    if (detailId == null) return;
    const u = DB.umkm.find((x) => String(x.id) === String(detailId));
    if (!u) return;
    if (!u.is_suspended) {
      openReason(detailId, "suspend");
      return;
    }
    const btn = $("#btnSuspendUser");
    btn.disabled = true;
    try {
      const res = await apiFetch(`${ROUTES.umkmBase}/${encodeURIComponent(u.id)}/unsuspend`, {
        method: "POST",
      });
      if (res?.umkm) upsertUmkm(res.umkm);
      applyMutationLogs(res?.logs);
      render();
      toast("Akun UMKM diaktifkan kembali");
    } catch (err) {
      toast(err.message || "Gagal mengaktifkan kembali akun.");
    } finally {
      btn.disabled = false;
    }
  });

  /* filter UMKM */
  $("#umkmSearch").addEventListener("input", (e) => { umkmSearch = e.target.value; renderUmkm(); });
  $("#umkmFilters").addEventListener("click", (e) => {
    const c = e.target.closest("[data-status]");
    if (!c) return;
    umkmStatus = c.dataset.status;
    $$("#umkmFilters .chip").forEach((x) => x.classList.toggle("is-active", x === c));
    renderUmkm();
  });

  /* filter laporan publik */
  $("#reportSearch")?.addEventListener("input", (e) => { reportSearch = e.target.value; renderReports(); });
  $("#reportFilters")?.addEventListener("click", (e) => {
    const c = e.target.closest("[data-report-status]");
    if (!c) return;
    reportStatus = c.dataset.reportStatus;
    $$("#reportFilters .chip").forEach((x) => x.classList.toggle("is-active", x === c));
    renderReports();
  });

  /* toggle template */
  $("#tplAdminGrid").addEventListener("change", async (e) => {
    const t = e.target.closest("[data-tpl]");
    if (!t) return;
    const tplId = t.dataset.tpl;
    const nextActive = t.checked;
    t.disabled = true;

    try {
      const res = await apiFetch(`${ROUTES.templatesBase}/${encodeURIComponent(tplId)}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: nextActive }),
      });
      if (Array.isArray(res?.templates)) {
        syncTemplates(res.templates);
      } else {
        DB.tplActive[tplId] = nextActive;
      }
      applyMutationLogs(res?.logs);
      renderTplAdmin();
      renderStats();
      renderLogs();
      toast(nextActive ? "Template diaktifkan" : "Template dinonaktifkan");
    } catch (err) {
      t.checked = !nextActive;
      toast(err.message || "Gagal memperbarui status template.");
    } finally {
      t.disabled = false;
    }
  });

  /* tambah, edit, kode HTML, hapus template */
  let editingTemplateId = null;
  let editingTemplateMeta = null;
  let deletingTemplateId = null;
  let tplHtmlDirty = false;
  let tplHtmlHasCustom = false;
  let tplPreviewTimer = null;

  const CATEGORY_LABELS = {
    kuliner: "Kuliner",
    fashion: "Fashion",
    jasa: "Jasa",
    retail: "Toko & Retail",
  };

  function normalizeCategoryKey(raw) {
    return String(raw || "").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function formatCategoryLabel(cat) {
    const key = normalizeCategoryKey(cat);
    if (!key) return "Lainnya";
    if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
    return key.replace(/\b\p{L}/gu, (ch) => ch.toUpperCase());
  }

  function allKnownCategories() {
    const seen = new Set(["kuliner", "fashion", "jasa", "retail"]);
    getTemplates().forEach((t) => {
      const k = normalizeCategoryKey(t.cat);
      if (k) seen.add(k);
    });
    return [...seen];
  }

  function populateCategorySelect(selectedCat = "kuliner") {
    const sel = $("#tplCategory");
    const customInput = $("#tplCategoryCustom");
    if (!sel) return;
    const cats = allKnownCategories();
    const target = normalizeCategoryKey(selectedCat) || "kuliner";
    if (!cats.includes(target)) cats.push(target);
    sel.innerHTML =
      cats.map((c) => `<option value="${h(c)}">${h(formatCategoryLabel(c))}</option>`).join("") +
      `<option value="__new__">+ Tambah kategori baru...</option>`;
    sel.value = target;
    if (customInput) {
      customInput.value = "";
      customInput.hidden = true;
    }
  }

  function resolvedModalCategory() {
    const selVal = $("#tplCategory")?.value || "kuliner";
    if (selVal === "__new__") {
      return normalizeCategoryKey($("#tplCategoryCustom")?.value || "");
    }
    return normalizeCategoryKey(selVal) || "kuliner";
  }

  const CATEGORY_DEFAULTS = {
    kuliner: { layout: "warung", brand: "#dc2626", productLabel: "Menu", tag1: "Menu", tag2: "1 halaman" },
    fashion: { layout: "butik", brand: "#0f172a", productLabel: "Produk", tag1: "Katalog", tag2: "1 halaman" },
    jasa: { layout: "jasa", brand: "#2563eb", productLabel: "Layanan", tag1: "Layanan", tag2: "Paket harga" },
    retail: { layout: "toko", brand: "#0d9488", productLabel: "Produk", tag1: "Katalog", tag2: "Info toko" },
  };

  function currentLayoutKey() {
    if (editingTemplateMeta?.layout) return editingTemplateMeta.layout;
    const cat = resolvedModalCategory() || "kuliner";
    return (CATEGORY_DEFAULTS[cat] || CATEGORY_DEFAULTS.kuliner).layout;
  }

  function sampleStateForPreview() {
    const brand = /^#[0-9a-fA-F]{6}$/.test($("#tplBrandHex").value.trim()) ? $("#tplBrandHex").value.trim() : "#dc2626";
    const htmlCode = $("#tplHtml")?.value || "";
    const extracted = typeof globalThis.extractCustomHtmlDefaults === "function"
      ? globalThis.extractCustomHtmlDefaults({ custom_html: htmlCode })
      : null;
    const base = {
      nama: $("#tplName").value.trim() || extracted?.nama || "Usaha Contoh INAmikro",
      tagline: extracted?.tagline || "Produk dan layanan terbaik untuk pelanggan setiap hari",
      kategori: extracted?.kategori || formatCategoryLabel(resolvedModalCategory() || "kuliner"),
      deskripsi: extracted?.deskripsi || $("#tplBlurb").value.trim() || "Menyediakan produk pilihan berkualitas dengan pelayanan ramah dan cepat.",
      brand,
      variant: !!editingTemplateMeta?.variant,
      wa: extracted?.wa || "081234567890",
      ig: extracted?.ig || "usahacontoh",
      alamat: extracted?.alamat || "Jl. Merdeka No. 10, Jakarta",
      jam: extracted?.jam || "Setiap hari, 08.00 – 21.00",
      heroImg: "",
      produk: extracted?.produk?.length
        ? extracted.produk
        : [
            { nama: "Produk Unggulan 1", harga: "25000", ket: "Pilihan favorit pelanggan", img: "" },
            { nama: "Paket Hemat 2", harga: "45000", ket: "Lebih hemat untuk keluarga", img: "" },
            { nama: "Spesial Hari Ini", harga: "35000", ket: "Dibuat segar setiap pagi", img: "" },
          ],
    };
    return base;
  }

  function updateTplHtmlStateBadge() {
    const el = $("#tplHtmlState");
    if (!el) return;
    const isCustom = tplHtmlHasCustom || tplHtmlDirty;
    el.textContent = isCustom ? "HTML Kustom" : (editingTemplateId ? "HTML Bawaan" : "Belum diisi");
    el.classList.toggle("is-custom", isCustom);
  }

  let tplPreviewRaf = 0;

  function buildTplPreviewDoc() {
    const htmlCode = $("#tplHtml").value;
    if (!htmlCode.trim()) {
      return `<!doctype html><html lang="id"><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;color:#64748b;background:#f8fafc;text-align:center;padding:24px"><div><b style="color:#0f172a;display:block;margin-bottom:6px">Belum ada kode HTML</b><span style="font-size:13px">Paste kode HTML template baru Anda di sebelah kiri, atau klik <b>Muat HTML starter</b>.</span></div></body></html>`;
    }
    const layout = currentLayoutKey();
    const sample = sampleStateForPreview();
    let rendered = htmlCode;
    try {
      if (typeof globalThis.renderCustomHtml === "function") {
        rendered = globalThis.renderCustomHtml(htmlCode, sample, layout);
      }
    } catch (err) {
      rendered = `<!doctype html><html lang="id"><body style="font-family:system-ui,sans-serif;padding:24px;color:#991b1b"><b>Gagal merender pratinjau:</b><pre>${h(err?.message || String(err))}</pre></body></html>`;
    }
    /* Strip render-blocking external Google Fonts links in live preview so iframe paints instantly even offline */
    return rendered.replace(/<link\b[^>]*fonts\.googleapis\.com[^>]*>/gi, "");
  }

  function refreshTplHtmlPreview() {
    const wrap = $("#tplHtmlPreviewWrap");
    if (!wrap || $("#tplModal").hidden || $("#tplPaneHtml").hidden) return;
    cancelAnimationFrame(tplPreviewRaf);
    tplPreviewRaf = requestAnimationFrame(() => {
      if ($("#tplModal").hidden || $("#tplPaneHtml").hidden) return;
      const docHtml = buildTplPreviewDoc();
      const freshFrame = document.createElement("iframe");
      freshFrame.id = "tplHtmlPreview";
      freshFrame.className = "tpl-preview-frame";
      freshFrame.setAttribute("sandbox", "allow-scripts");
      freshFrame.title = "Pratinjau kode HTML template";
      freshFrame.srcdoc = docHtml;
      wrap.replaceChildren(freshFrame);
    });
  }

  function scheduleTplHtmlPreview() {
    clearTimeout(tplPreviewTimer);
    tplPreviewTimer = setTimeout(refreshTplHtmlPreview, 240);
  }

  function setTplPreviewViewport(mode) {
    const isMobile = mode === "mobile";
    $("#tplPreviewStage")?.classList.toggle("is-mobile", isMobile);
    $$("#tplPreviewViewport [data-tpl-vp]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.tplVp === (isMobile ? "mobile" : "desktop"));
    });
  }

  function setTplModalTab(tab) {
    const isHtml = tab === "html";
    $("#tplPaneInfo").hidden = isHtml;
    $("#tplPaneHtml").hidden = !isHtml;
    $("#tplModalDialog").classList.toggle("is-wide", isHtml);
    const footNote = $("#tplModalFootNote");
    if (footNote) footNote.hidden = !isHtml;
    $$("#tplTabs .tpl-tab").forEach((b) => {
      const active = b.dataset.tplTab === tab;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", String(active));
    });
    if (isHtml) {
      refreshTplHtmlPreview();
    }
  }

  function loadDefaultHtmlIntoEditor() {
    if (typeof globalThis.getDefaultTemplateHtml !== "function") return;
    const html = globalThis.getDefaultTemplateHtml({
      layout: currentLayoutKey(),
      variant: !!editingTemplateMeta?.variant,
    });
    $("#tplHtml").value = html;
  }

  function openTplModal(tpl, initialTab = "info") {
    editingTemplateId = tpl ? tpl.id : null;
    editingTemplateMeta = tpl || null;
    tplHtmlHasCustom = !!(tpl && tpl.custom_html);
    tplHtmlDirty = false;
    $("#tplModalTitle").textContent = tpl ? `Edit template: ${tpl.name}` : "Tambah template baru";
    $("#tplModalDesc").textContent = tpl
      ? "Ubah metadata atau edit langsung kode HTML template ini."
      : "Isi detail template dan paste kode HTML unik milik template baru Anda di tab Kode HTML & Pratinjau.";
    $("#tplModalSave").textContent = tpl ? "Simpan perubahan" : "Tambah template";
    $("#btnDefaultTplHtml").textContent = tpl && !tpl.is_custom ? "Reset HTML bawaan" : "Muat HTML starter";

    const cat = normalizeCategoryKey(tpl?.cat) || "kuliner";
    const def = CATEGORY_DEFAULTS[cat] || CATEGORY_DEFAULTS.kuliner;
    const color = /^#[0-9a-fA-F]{6}$/.test(String(tpl?.brand || "")) ? String(tpl.brand) : def.brand;

    $("#tplName").value = tpl?.name || "";
    populateCategorySelect(cat);
    $("#tplBrandColor").value = color;
    $("#tplBrandHex").value = color;
    $("#tplProductLabel").value = tpl?.productLabel || def.productLabel;
    $("#tplTag1").value = tpl?.tag1 || def.tag1;
    $("#tplTag2").value = tpl?.tag2 || def.tag2;
    $("#tplBadge").value = tpl?.badge || "";
    $("#tplBlurb").value = tpl?.blurb || "";

    if (tpl?.custom_html) {
      $("#tplHtml").value = tpl.custom_html;
    } else if (tpl) {
      loadDefaultHtmlIntoEditor();
    } else {
      $("#tplHtml").value = "";
    }
    updateTplHtmlStateBadge();

    $("#tplModal").hidden = false;
    setTplPreviewViewport("desktop");
    setTplModalTab(initialTab);
    setTimeout(() => (initialTab === "html" ? $("#tplHtml") : $("#tplName")).focus(), 40);
  }

  function closeTplModal() {
    clearTimeout(tplPreviewTimer);
    cancelAnimationFrame(tplPreviewRaf);
    $("#tplModal").hidden = true;
    editingTemplateId = null;
    editingTemplateMeta = null;
    tplHtmlDirty = false;
    tplHtmlHasCustom = false;
  }

  function openDeleteTplModal(tpl) {
    deletingTemplateId = tpl.id;
    $("#deleteTplText").textContent = `Template "${tpl.name}" akan dihapus dari daftar template dan tidak lagi muncul di Studio UMKM.`;
    $("#deleteTplModal").hidden = false;
  }

  function closeDeleteTplModal() {
    $("#deleteTplModal").hidden = true;
    deletingTemplateId = null;
  }

  $("#btnAddTemplate")?.addEventListener("click", () => openTplModal(null, "info"));
  $("#tplModalCancel")?.addEventListener("click", closeTplModal);
  $("#tplModalClose")?.addEventListener("click", closeTplModal);
  $("#tplModal")?.addEventListener("click", (e) => {
    if (e.target.id === "tplModal") closeTplModal();
  });

  $("#tplTabs")?.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-tpl-tab]");
    if (tab) setTplModalTab(tab.dataset.tplTab);
  });

  $("#tplPreviewViewport")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tpl-vp]");
    if (btn) setTplPreviewViewport(btn.dataset.tplVp);
  });

  $("#tplCategory")?.addEventListener("change", (e) => {
    const val = e.target.value;
    const customInput = $("#tplCategoryCustom");
    if (val === "__new__") {
      if (customInput) {
        customInput.hidden = false;
        customInput.value = "";
        customInput.focus();
      }
      return;
    }
    if (customInput) {
      customInput.hidden = true;
      customInput.value = "";
    }
    if (editingTemplateId) return;
    const def = CATEGORY_DEFAULTS[val];
    if (!def) return;
    $("#tplBrandColor").value = def.brand;
    $("#tplBrandHex").value = def.brand;
    $("#tplProductLabel").value = def.productLabel;
    $("#tplTag1").value = def.tag1;
    $("#tplTag2").value = def.tag2;
    scheduleTplHtmlPreview();
  });

  $("#tplCategoryCustom")?.addEventListener("input", () => {
    scheduleTplHtmlPreview();
  });

  $("#tplBrandColor")?.addEventListener("input", (e) => {
    $("#tplBrandHex").value = e.target.value;
    scheduleTplHtmlPreview();
  });
  $("#tplBrandHex")?.addEventListener("input", (e) => {
    const val = e.target.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      $("#tplBrandColor").value = val;
      scheduleTplHtmlPreview();
    }
  });

  $("#tplHtml")?.addEventListener("input", () => {
    tplHtmlDirty = true;
    updateTplHtmlStateBadge();
    scheduleTplHtmlPreview();
  });

  $("#tplHtml")?.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const ta = e.currentTarget;
    const start = ta.selectionStart ?? 0;
    const end = ta.selectionEnd ?? 0;
    ta.value = ta.value.slice(0, start) + "  " + ta.value.slice(end);
    ta.setSelectionRange(start + 2, start + 2);
    tplHtmlDirty = true;
    updateTplHtmlStateBadge();
    scheduleTplHtmlPreview();
  });

  $("#btnDefaultTplHtml")?.addEventListener("click", () => {
    loadDefaultHtmlIntoEditor();
    if (editingTemplateMeta && !editingTemplateMeta.is_custom) {
      tplHtmlHasCustom = false;
      tplHtmlDirty = false;
      toast("Kode HTML dikembalikan ke bawaan template.");
    } else {
      tplHtmlDirty = true;
      toast("Contoh HTML starter dimuat. Silakan sesuaikan kodenya.");
    }
    updateTplHtmlStateBadge();
    refreshTplHtmlPreview();
  });

  $("#btnRefreshTplPreview")?.addEventListener("click", () => {
    refreshTplHtmlPreview();
  });

  $("#tplAdminGrid").addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-edit-tpl]");
    if (editBtn) {
      const tpl = getTemplates().find((x) => x.id === editBtn.dataset.editTpl);
      if (tpl) openTplModal(tpl, "info");
      return;
    }
    const codeBtn = e.target.closest("[data-code-tpl]");
    if (codeBtn) {
      const tpl = getTemplates().find((x) => x.id === codeBtn.dataset.codeTpl);
      if (tpl) openTplModal(tpl, "html");
      return;
    }
    const delBtn = e.target.closest("[data-del-tpl]");
    if (delBtn && !delBtn.disabled) {
      const tpl = getTemplates().find((x) => x.id === delBtn.dataset.delTpl);
      if (tpl) openDeleteTplModal(tpl);
    }
  });

  $("#tplForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const saveBtn = $("#tplModalSave");
    const name = $("#tplName").value.trim();
    const category = resolvedModalCategory();
    const blurb = $("#tplBlurb").value.trim();
    const brandHex = $("#tplBrandHex").value.trim();

    if (!name) {
      setTplModalTab("info");
      toast("Nama template wajib diisi.");
      $("#tplName").focus();
      return;
    }
    if (!category) {
      setTplModalTab("info");
      toast("Nama kategori baru wajib diisi.");
      ($("#tplCategory").value === "__new__" ? $("#tplCategoryCustom") : $("#tplCategory"))?.focus();
      return;
    }
    if (category.length > 30) {
      setTplModalTab("info");
      toast("Kategori maksimal 30 karakter.");
      $("#tplCategoryCustom")?.focus();
      return;
    }
    if (!/^[\p{L}\p{N}\s&-]+$/u.test(category)) {
      setTplModalTab("info");
      toast("Kategori hanya boleh berisi huruf, angka, spasi, tanda hubung, atau &.");
      $("#tplCategoryCustom")?.focus();
      return;
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(brandHex)) {
      setTplModalTab("info");
      toast("Format warna utama harus 6 digit hex (contoh: #dc2626).");
      $("#tplBrandHex").focus();
      return;
    }
    if (!blurb) {
      setTplModalTab("info");
      toast("Deskripsi singkat template wajib diisi.");
      $("#tplBlurb").focus();
      return;
    }

    const htmlTrimmed = $("#tplHtml").value.trim();
    const useCustomHtml = tplHtmlDirty || tplHtmlHasCustom;
    const customHtmlValue = useCustomHtml && htmlTrimmed ? $("#tplHtml").value : null;

    const payload = {
      name,
      category,
      brand_color: brandHex,
      product_label: $("#tplProductLabel").value.trim() || "Produk",
      tag1: $("#tplTag1").value.trim() || "Katalog",
      tag2: $("#tplTag2").value.trim() || "1 halaman",
      badge: $("#tplBadge").value.trim(),
      blurb,
      custom_html: customHtmlValue,
    };

    const isEdit = !!editingTemplateId;
    const url = isEdit
      ? `${ROUTES.templatesBase}/${encodeURIComponent(editingTemplateId)}`
      : ROUTES.templatesBase;

    saveBtn.disabled = true;
    try {
      const res = await apiFetch(url, {
        method: isEdit ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      if (Array.isArray(res?.templates)) {
        syncTemplates(res.templates);
      }
      applyMutationLogs(res?.logs);
      renderTplAdmin();
      renderStats();
      renderUmkm();
      renderLogs();
      closeTplModal();
      toast(isEdit ? `Template ${name} diperbarui` : `Template ${name} ditambahkan`);
    } catch (err) {
      toast(err.message || "Gagal menyimpan template.");
    } finally {
      saveBtn.disabled = false;
    }
  });

  $("#deleteTplCancel")?.addEventListener("click", closeDeleteTplModal);
  $("#deleteTplModal")?.addEventListener("click", (e) => {
    if (e.target.id === "deleteTplModal") closeDeleteTplModal();
  });
  $("#deleteTplConfirm")?.addEventListener("click", async () => {
    if (!deletingTemplateId) return;
    const btn = $("#deleteTplConfirm");
    const targetId = deletingTemplateId;
    btn.disabled = true;
    try {
      const res = await apiFetch(`${ROUTES.templatesBase}/${encodeURIComponent(targetId)}`, {
        method: "DELETE",
      });
      if (Array.isArray(res?.templates)) {
        syncTemplates(res.templates);
      }
      applyMutationLogs(res?.logs);
      renderTplAdmin();
      renderStats();
      renderLogs();
      closeDeleteTplModal();
      toast("Template dihapus");
    } catch (err) {
      toast(err.message || "Gagal menghapus template.");
    } finally {
      btn.disabled = false;
    }
  });

  /* toggle auto setujui */
  $("#autoApprove").addEventListener("change", async (e) => {
    const toggle = e.target;
    const nextEnabled = toggle.checked;
    toggle.disabled = true;

    try {
      const res = await apiFetch(ROUTES.autoApprove, {
        method: "PATCH",
        body: JSON.stringify({ auto_approve: nextEnabled }),
      });
      applyBootstrap(res);
      render();
      const approvedCount = Number(res?.approved_count || 0);
      toast(nextEnabled
        ? (approvedCount ? `${approvedCount} situs langsung disetujui otomatis ✓` : "Auto setujui aktif")
        : "Auto setujui dimatikan");
    } catch (err) {
      toggle.checked = !nextEnabled;
      toast(err.message || "Gagal memperbarui auto setujui.");
    } finally {
      toggle.disabled = false;
    }
  });

  /* pengaturan kontak pendamping */
  ["#adminNama", "#adminWa"].forEach((sel) => {
    $(sel).addEventListener("input", () => {
      $("#adminPreview").textContent = SET.waPreview($("#adminWa").value, ADMIN_PESAN);
    });
  });
  $("#btnSaveAdmin").addEventListener("click", async () => {
    const nama = $("#adminNama").value.trim() || "Tim INAmikro";
    const waRaw = $("#adminWa").value.trim();
    if (!SET.validWa(waRaw)) {
      toast("Nomor tidak valid. Pakai format 08… atau +62…");
      $("#adminWa").focus();
      return;
    }

    const btn = $("#btnSaveAdmin");
    btn.disabled = true;
    try {
      const res = await apiFetch(ROUTES.contact, {
        method: "PATCH",
        body: JSON.stringify({ admin_name: nama, admin_whatsapp: waRaw }),
      });
      if (res?.settings) {
        DB.settings = {
          ...DB.settings,
          ...res.settings,
        };
      }
      applyMutationLogs(res?.logs);
      $("#adminNama").value = DB.settings.admin_name || "";
      $("#adminWa").value = DB.settings.admin_whatsapp || "";
      renderSettings();
      renderLogs();
      toast("Pengaturan tersimpan");
    } catch (err) {
      toast(err.message || "Gagal menyimpan pengaturan kontak.");
    } finally {
      btn.disabled = false;
    }
  });

  /* admin avatar popover + logout */
  const avatarBtn = $("#adminAvatarBtn");
  const profilePop = $("#adminProfilePop");
  const closeProfilePop = () => {
    if (!profilePop || !avatarBtn) return;
    profilePop.hidden = true;
    avatarBtn.setAttribute("aria-expanded", "false");
  };
  if (avatarBtn && profilePop) {
    avatarBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = profilePop.hidden;
      profilePop.hidden = !willOpen;
      avatarBtn.setAttribute("aria-expanded", String(willOpen));
    });
  }

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".profile-wrap")) closeProfilePop();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!$("#reasonModal").hidden) closeReason();
      if ($("#tplModal") && !$("#tplModal").hidden) closeTplModal();
      if ($("#deleteTplModal") && !$("#deleteTplModal").hidden) closeDeleteTplModal();
      closeProfilePop();
    }
  });

  render();
})();
