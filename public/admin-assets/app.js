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
    const cls = status === "Tayang" ? "live" : status === "Menunggu" ? "wait" : "draft";
    return `<span class="badge ${cls}">${h(status)}</span>`;
  }
  function initial(name) {
    return h(String(name || "?").charAt(0).toUpperCase());
  }

  /* ---------------- navigasi ---------------- */
  function go(view) {
    currentView = view;
    $$(".view").forEach((v) => (v.hidden = v.id !== "view-" + view));
    $$(".side-link,.mobile-nav-item").forEach((b) => b.classList.toggle("is-active", b.dataset.view === view));
    window.scrollTo(0, 0);
    render();
    if (view === "log") {
      loadLogsPage(logPage);
    }
  }
  document.addEventListener("click", (e) => {
    const nav = e.target.closest("[data-view]");
    if (nav) {
      e.preventDefault();
      go(nav.dataset.view);
    }
  });

  /* ---------------- render: beranda ---------------- */
  function renderDashboard() {
    const wait = count("Menunggu");
    $("#statCards").innerHTML = [
      { k: "Total UMKM", v: DB.umkm.length, s: "akun terdaftar", cls: "" },
      { k: "Menunggu tayang", v: wait, s: "perlu diperiksa", cls: "hot" },
      { k: "Sudah tayang", v: count("Tayang"), s: "aktif secara publik", cls: "ok" },
      { k: "Masih draf", v: count("Draf"), s: "belum publish", cls: "warn" },
    ].map((x) => `<div class="stat ${x.cls}"><div class="k">${x.k}</div><div class="v">${x.v}</div><div class="s">${x.s}</div></div>`).join("");

    const queue = DB.umkm.filter((u) => u.status === "Menunggu").slice(0, 3);
    $("#actionList").innerHTML = queue.length ? queue.map((u) => `
      <div class="action-row">
        <div class="action-ico">${initial(displayName(u))}</div>
        <div class="action-body"><b>${h(displayName(u))}</b><span>Minta tayang · ${h(u.changed)} · ${complete(u)}/4 lengkap</span></div>
        <button class="btn btn-outline btn-sm" data-detail="${h(u.id)}" type="button">Periksa</button>
      </div>`).join("")
      : `<div class="pad muted" style="font-size:13px">Semua antrean sudah beres. Kerjaan rapi 👌</div>`;
  }

  /* ---------------- render: daftar UMKM ---------------- */
  let umkmSearch = "", umkmStatus = "semua";
  function renderUmkm() {
    const q = umkmSearch.toLowerCase();
    const rows = DB.umkm.filter((u) => {
      const st = umkmStatus === "semua" || u.status === umkmStatus;
      const tx = !q || (displayName(u) + " " + (u.email || "")).toLowerCase().indexOf(q) >= 0;
      return st && tx;
    });
    $("#umkmRows").innerHTML = rows.length ? rows.map((u) => {
      const tpl = TEMPLATE_BY_ID(u.state?.template);
      const c = complete(u);
      const nama = displayName(u);
      return `<tr>
        <td><div class="cell-usaha"><div class="cell-logo">${initial(nama)}</div><div><b>${h(nama)}</b><small>${h(u.email)}</small></div></div></td>
        <td>${badge(u.status)}</td>
        <td><span class="bar"><i style="width:${c * 25}%"></i></span> <small class="muted">${c}/4</small></td>
        <td><span class="muted" style="font-size:12px">${u.has_site ? h(tpl.name) : "Belum pilih template"}</span></td>
        <td class="muted" style="font-size:12px">${h(u.changed)}</td>
        <td><button class="linklike" data-detail="${h(u.id)}" type="button">Lihat →</button></td>
      </tr>`;
    }).join("") : `<tr><td colspan="6" class="pad muted" style="text-align:center">Tidak ada UMKM yang cocok.</td></tr>`;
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

    const infoRows = [
      ["Status", badge(u.status)],
      ...(u.status_key === "published" && safePublicUrl
        ? [["Alamat situs", `<a class="info-link" href="${h(safePublicUrl)}" target="_blank" rel="noopener">${h(safePublicUrl)} ↗</a>`]]
        : []),
      ["WhatsApp", h(s.wa) || "—"],
      ["Alamat", h(s.alamat) || "—"],
      ["Jam buka", h(s.jam) || "Belum diisi"],
      ["Instagram", s.ig ? "@" + h(String(s.ig).replace("@", "")) : "—"],
      ["Kelengkapan", complete(u) + "/4"],
      ["Diubah", h(u.changed)],
      ...(u.revision_note ? [["Catatan revisi", h(u.revision_note)]] : []),
    ];
    $("#detailInfo").innerHTML = infoRows.map((r) => `<div class="info-row"><span>${r[0]}</span><b>${r[1]}</b></div>`).join("");

    $("#detailNoSiteNote").hidden = !noSite;
    $("#detailNote").value = u.note || "";
    $("#detailNote").disabled = noSite;
    $("#btnSaveNote").disabled = noSite;
    $("#btnApprove").disabled = noSite;
    $("#btnRevise").disabled = noSite;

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
          <button class="btn btn-ghost btn-sm" data-detail="${h(u.id)}" type="button">Pratinjau</button>
          <button class="btn btn-outline btn-sm" data-revise="${h(u.id)}" type="button">Minta revisi</button>
          <button class="btn btn-primary btn-sm" data-approve="${h(u.id)}" type="button">Setujui tayang</button>
        </div>
      </div>`;
    }).join("") : `<div class="q-empty"><b>Antrean kosong 🎉</b>Semua situs sudah diperiksa.</div>`;
  }

  /* ---------------- render: template ---------------- */
  function renderTplAdmin() {
    const templates = getTemplates();
    $("#tplAdminGrid").innerHTML = templates.map((t) => {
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
        : (active ? "Aktif dipakai UMKM" : "Nonaktif");
      return `
      <div class="tpl-card">
        <div class="tpl-top">
          <div>
            <div class="tpl-title-row">
              <span class="tpl-swatch" style="background:${h(t.brand || "#dc2626")}"></span>
              <h3>${h(t.name)}</h3>
              ${t.badge ? `<span class="tpl-badge">${h(t.badge)}</span>` : ""}
              ${t.custom_html ? `<span class="tpl-badge tpl-badge-html">HTML Kustom</span>` : ""}
            </div>
            <small>${h(t.cat)}</small>
          </div>
          <label class="toggle"><input type="checkbox" data-tpl="${h(t.id)}" ${active ? "checked" : ""}><span class="track"></span></label>
        </div>
        <p>${h(t.blurb)}</p>
        <div class="tpl-foot"><small>${h(statusNote)}</small><small>${h(t.tag1)} · ${h(t.tag2)}</small></div>
        <div class="tpl-actions">
          <button class="btn btn-outline" type="button" data-edit-tpl="${h(t.id)}">Edit</button>
          <button class="btn btn-outline" type="button" data-code-tpl="${h(t.id)}">Kode HTML</button>
          <button class="btn btn-danger" type="button" data-del-tpl="${h(t.id)}" ${canDelete ? "" : "disabled"} title="${h(deleteTitle)}">Hapus</button>
        </div>
      </div>`;
    }).join("");
  }

  /* ---------------- render: statistik ---------------- */
  function renderStats() {
    const totalTemplates = getTemplates().length;
    $("#statBody").innerHTML = [
      { k: "Total UMKM", v: DB.umkm.length, s: "akun terdaftar", cls: "" },
      { k: "Situs tayang", v: count("Tayang"), s: "publik", cls: "ok" },
      { k: "Antrean", v: count("Menunggu"), s: "menunggu verifikasi", cls: "hot" },
      { k: "Template aktif", v: Object.values(DB.tplActive).filter(Boolean).length, s: `dari ${totalTemplates} template`, cls: "warn" },
    ].map((x) => `<div class="stat ${x.cls}"><div class="k">${x.k}</div><div class="v">${x.v}</div><div class="s">${x.s}</div></div>`).join("");

    const cats = {};
    DB.umkm.filter((u) => u.status === "Tayang").forEach((u) => {
      const c = TEMPLATE_BY_ID(u.state?.template).cat;
      cats[c] = (cats[c] || 0) + 1;
    });
    const keys = Object.keys(cats).sort((a, b) => cats[b] - cats[a]);
    const total = keys.reduce((a, k) => a + cats[k], 0);
    const palette = { kuliner: "#dc2626", fashion: "#7c3aed", jasa: "#2563eb", retail: "#0d9488" };
    const cap = (k) => String(k).charAt(0).toUpperCase() + String(k).slice(1);
    if (!keys.length) {
      $("#statBars").innerHTML = `<p class="muted pad" style="font-size:13px">Belum ada situs tayang.</p>`;
      return;
    }
    const maxVal = Math.max(...keys.map((k) => cats[k]), 1);
    const step = maxVal <= 4 ? 1 : Math.ceil(maxVal / 4);
    const axisMax = maxVal <= 4 ? maxVal : step * 4;
    const ticks = [];
    for (let v = axisMax; v >= 0; v -= step) ticks.push(v);

    $("#statBars").innerHTML = `
      <div class="bar-chart-wrap" role="img" aria-label="Diagram batang kategori situs tayang">
        <div class="bar-chart-meta">Total <b>${total}</b> situs tayang</div>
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
                const pct = Math.round((val / total) * 100);
                const heightPct = (val / axisMax) * 100;
                const color = palette[k] || "#94a3b8";
                return `
                  <div class="bar-col">
                    <div class="bar-track">
                      <div class="bar-stack" style="height:${heightPct.toFixed(2)}%">
                        <span class="bar-val"><b>${val}</b><small>${pct}%</small></span>
                        <div class="bar-fill" style="background:${color}" title="${h(cap(k))}: ${val} situs (${pct}%)"></div>
                      </div>
                    </div>
                    <div class="bar-label">
                      <span class="bar-dot" style="background:${color}"></span>
                      <span>${h(cap(k))}</span>
                    </div>
                  </div>`;
              }).join("")}
            </div>
          </div>
        </div>
      </div>`;
  }

  /* ---------------- render: log aktivitas ---------------- */
  const LOG_ICON = {
    approve: "✓", auto: "✓", revise: "↩", note: "✎",
    template: "▧", settings: "⚙", general: "•",
  };
  function logRow(e, full) {
    const icon = Object.hasOwn(LOG_ICON, e.kind) ? LOG_ICON[e.kind] : LOG_ICON.general;
    return `<div class="log-row">
      <span class="log-ico k-${h(e.kind || "general")}">${icon}</span>
      <div class="log-body"><b>${h(e.title)}</b><span>${h(e.who || "Sistem")} · ${h(LOG.timeAgo(e.at))}</span>${full && e.text ? `<p>${h(e.text)}</p>` : ""}</div>
    </div>`;
  }
  function renderLogPager(p) {
    let start = Math.max(1, p.page - 3);
    const end = Math.min(p.pages, start + 6);
    start = Math.max(1, end - 6);
    const nums = [];
    for (let i = start; i <= end; i++) {
      nums.push(`<button class="pager-num ${i === p.page ? "is-active" : ""}" data-log-page="${i}" type="button" ${i === p.page ? 'aria-current="page"' : ""}>${i}</button>`);
    }
    $("#logPager").innerHTML = `
      <button class="pager-btn" data-log-page="${p.page - 1}" type="button" ${p.page <= 1 ? "disabled" : ""}>‹ Sebelumnya</button>
      <div class="pager-nums">${nums.join("")}</div>
      <button class="pager-btn" data-log-page="${p.page + 1}" type="button" ${p.page >= p.pages ? "disabled" : ""}>Berikutnya ›</button>`;
  }
  function renderLogs() {
    const recent = DB.logs.slice(0, 5);
    $("#dashboardLogs").innerHTML = recent.length
      ? recent.map((e) => logRow(e, false)).join("")
      : `<p class="pad muted" style="font-size:13px">Belum ada aktivitas tercatat.</p>`;

    const p = logPageData || LOG.pageLogs(DB.logs, logPage);
    logPage = p.page;
    $("#logCount").textContent = p.total + " entri";
    $("#logList").innerHTML = p.items.length
      ? p.items.map((e) => logRow(e, true)).join("")
      : `<p class="pad muted" style="font-size:13px">Belum ada aktivitas tercatat.</p>`;
    renderLogPager(p);
  }

  async function loadLogsPage(page) {
    const targetPage = Math.max(1, Number(page) || 1);
    const seq = ++logFetchSeq;
    try {
      const res = await apiFetch(`${ROUTES.logs}?page=${encodeURIComponent(targetPage)}`);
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
    renderDashboard();
    renderUmkm();
    if (currentView === "detail" && detailId != null) {
      renderDetail();
    }
    renderQueue();
    renderTplAdmin();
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

  /* modal alasan revisi */
  let reasonAction = null;
  function openReason(id) {
    const u = DB.umkm.find((x) => String(x.id) === String(id));
    if (u && !u.has_site) {
      toast("UMKM ini belum membuat draf situs di Studio.");
      return;
    }
    reasonAction = { id };
    $("#reasonModal").hidden = false;
    $("#reasonTitle").textContent = "Minta revisi";
    $("#reasonFor").textContent = "Tulis bagian yang perlu diperbaiki UMKM.";
    $("#reasonText").value = "";
    $("#reasonText").placeholder = "Contoh: jam buka belum diisi, tolong lengkapi ya.";
    $("#reasonOk").textContent = "Kirim revisi";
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
    const okBtn = $("#reasonOk");
    const cancelBtn = $("#reasonCancel");
    okBtn.disabled = true;
    cancelBtn.disabled = true;

    try {
      const res = await apiFetch(`${ROUTES.umkmBase}/${encodeURIComponent(targetId)}/revise`, {
        method: "POST",
        body: JSON.stringify({ reason: txt }),
      });
      if (res?.umkm) upsertUmkm(res.umkm);
      applyMutationLogs(res?.logs);
      closeReason();
      render();
      toast("Catatan revisi dikirim");
    } catch (err) {
      toast(err.message || "Gagal mengirim catatan revisi.");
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
    if (detailId != null) openReason(detailId);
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

  const CATEGORY_DEFAULTS = {
    kuliner: { layout: "warung", brand: "#dc2626", productLabel: "Menu", tag1: "Menu", tag2: "1 halaman" },
    fashion: { layout: "butik", brand: "#0f172a", productLabel: "Produk", tag1: "Katalog", tag2: "1 halaman" },
    jasa: { layout: "jasa", brand: "#2563eb", productLabel: "Layanan", tag1: "Layanan", tag2: "Paket harga" },
    retail: { layout: "toko", brand: "#0d9488", productLabel: "Produk", tag1: "Katalog", tag2: "Info toko" },
  };

  function currentLayoutKey() {
    if (editingTemplateMeta?.layout) return editingTemplateMeta.layout;
    const cat = $("#tplCategory")?.value || "kuliner";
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
      kategori: extracted?.kategori || $("#tplCategory").value || "kuliner",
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

    const cat = tpl?.cat || "kuliner";
    const def = CATEGORY_DEFAULTS[cat] || CATEGORY_DEFAULTS.kuliner;
    const color = /^#[0-9a-fA-F]{6}$/.test(String(tpl?.brand || "")) ? String(tpl.brand) : def.brand;

    $("#tplName").value = tpl?.name || "";
    $("#tplCategory").value = cat;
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
    if (editingTemplateId) return;
    const def = CATEGORY_DEFAULTS[e.target.value];
    if (!def) return;
    $("#tplBrandColor").value = def.brand;
    $("#tplBrandHex").value = def.brand;
    $("#tplProductLabel").value = def.productLabel;
    $("#tplTag1").value = def.tag1;
    $("#tplTag2").value = def.tag2;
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
    const blurb = $("#tplBlurb").value.trim();
    const brandHex = $("#tplBrandHex").value.trim();

    if (!name) {
      setTplModalTab("info");
      toast("Nama template wajib diisi.");
      $("#tplName").focus();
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
      category: $("#tplCategory").value,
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
