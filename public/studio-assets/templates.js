/* ============================================================
   templates.js — definisi template + renderer halaman
   Setiap template adalah fungsi murni: state -> HTML utuh.
   ============================================================ */

const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const rupiah = (v) => {
  const n = String(v || "").replace(/[^\d]/g, "");
  if (!n) return esc(v || "");
  return "Rp" + Number(n).toLocaleString("id-ID");
};

const waLink = (wa = "") => "https://wa.me/" + String(wa).replace(/[^\d]/g, "").replace(/^0/, "62");

const SOCIAL_META = [
  { key: "ig", label: "Instagram", host: "instagram.com", allowedHosts: ["instagram.com", "www.instagram.com", "m.instagram.com"], prefix: "https://instagram.com/", atPrefix: true, labelRe: /instagram|\big\b/i },
  { key: "tiktok", label: "TikTok", host: "tiktok.com", allowedHosts: ["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"], prefix: "https://tiktok.com/@", atPrefix: true, labelRe: /tiktok/i },
  { key: "fb", label: "Facebook", host: "facebook.com", allowedHosts: ["facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com", "fb.com", "www.fb.com"], prefix: "https://facebook.com/", atPrefix: false, labelRe: /facebook|\bfb\b/i },
  { key: "shopee", label: "Shopee", host: "shopee.co.id", allowedHosts: ["shopee.co.id", "www.shopee.co.id", "shope.ee", "s.shopee.co.id"], prefix: "https://shopee.co.id/", atPrefix: false, labelRe: /shopee/i },
  { key: "tokopedia", label: "Tokopedia", host: "tokopedia.com", allowedHosts: ["tokopedia.com", "www.tokopedia.com", "m.tokopedia.com", "tokopedia.link"], prefix: "https://tokopedia.com/", atPrefix: false, labelRe: /tokopedia/i },
];

const cleanSocialHandle = (raw = "") =>
  String(raw || "")
    .trim()
    .replace(/^https?:\/\/(?:www\.|m\.|web\.|vm\.|vt\.|s\.)?(?:instagram\.com|tiktok\.com|facebook\.com|fb\.com|shopee\.co\.id|shope\.ee|tokopedia\.com|tokopedia\.link)\//i, "")
    .replace(/^@+/, "")
    .replace(/\/+$/, "");

const socialUrl = (key, raw = "") => {
  const val = String(raw || "").trim();
  if (!val) return "";
  const meta = SOCIAL_META.find((m) => m.key === key);
  if (!meta) return "";
  if (/^\s*(?:javascript:|data:|vbscript:)/i.test(val) || val.startsWith("//")) return "";
  const looksLikeUrl = val.includes("://") || val.includes("/") || /^www\./i.test(val);
  if (looksLikeUrl) {
    try {
      const parsed = new URL(val.includes("://") ? val : "https://" + val);
      const host = parsed.hostname.toLowerCase();
      if (!["http:", "https:"].includes(parsed.protocol)) return "";
      if (!meta.allowedHosts.includes(host)) return "";
      if (!parsed.pathname || parsed.pathname === "/") return "";
      return parsed.toString();
    } catch {
      return "";
    }
  }
  const handle = cleanSocialHandle(val);
  if (!handle || !/^[a-zA-Z0-9._-]+$/.test(handle)) return "";
  return meta.prefix + encodeURIComponent(handle);
};

const socialLabelText = (key, raw = "") => {
  const meta = SOCIAL_META.find((m) => m.key === key);
  const handle = cleanSocialHandle(raw);
  if (!meta) return handle;
  if (!handle) return meta.label;
  if (meta.atPrefix) return `${meta.label} @${handle}`;
  return `${meta.label} · ${handle}`;
};

const socialRowDisplay = (key, raw = "") => {
  const meta = SOCIAL_META.find((m) => m.key === key);
  const handle = cleanSocialHandle(raw);
  if (!handle) return meta?.label || "";
  return meta?.atPrefix ? `@${handle}` : handle;
};

const slugTpl = (nama) =>
  String(nama || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "usaha-kamu";

const siteUrl = (state) => window.INAWEB_CONFIG?.publicSiteUrl || ("https://inamikro.co.id/inamikro/" + slugTpl(state.nama));

const absUrl = (u) => {
  if (!u) return "";
  if (/^\/storage\//.test(u)) {
    const base = window.INAWEB_CONFIG?.publicBaseUrl || window.location.origin || "";
    return String(base).replace(/\/$/, "") + u;
  }
  return u;
};

const mapsLink = (alamat) =>
  "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(String(alamat || ""));

const orderLink = (s, p) => {
  const pesan =
    "Halo kak, mau pesan " +
    (p.nama || "produk") +
    (p.harga ? " (" + rupiah(p.harga) + ")" : "") +
    ". Bisa dibantu?";
  return waLink(s.wa) + "?text=" + encodeURIComponent(pesan);
};

const shareBtn = (s) =>
  `<button class="btn alt" type="button" data-share data-url="${esc(siteUrl(s))}">Bagikan</button>`;

const searchBar = (ph = "Cari produk...") => `
  <div class="cari"><input type="search" data-cari placeholder="${esc(ph)}" aria-label="Cari produk"><span aria-hidden="true">⌕</span></div>
  <p class="cari-empty" data-cari-empty hidden>Produk tidak ditemukan. Coba kata kunci lain.</p>`;

const imgOr = (url, fallback) =>
  url && /^(https?:\/\/|\/storage\/|data:image\/)/.test(url)
    ? `<img src="${esc(url)}" alt="" loading="lazy" data-zoom>`
    : fallback;

const prodThumb = (p, cls = "pmini") =>
  `<div class="${cls}">${p.img && /^(https?:\/\/|\/storage\/|data:image\/)/.test(p.img) ? `<img src="${esc(p.img)}" alt="${esc(p.nama || "")}" loading="lazy" data-zoom>` : `<span class="pthumb-monogram">${esc(String(p.nama || "?").trim().charAt(0).toUpperCase())}</span>`}</div>`;

const heroPlaceholder = (nama, hint = "Foto utama usaha") =>
  `<div class="ph"><span class="hero-initial">${esc(String(nama || "U").trim().charAt(0).toUpperCase())}</span><small class="ph-hint">${esc(hint)}</small></div>`;

const brandSplit = (nama) => {
  const parts = String(nama || "Usaha").trim().split(/\s+/);
  if (parts.length <= 1) return esc(parts[0] || "Usaha");
  return `${esc(parts[0])} <span>${esc(parts.slice(1).join(" "))}</span>`;
};

const emphasizeLast = (text, tag = "em") => {
  const str = String(text || "").trim();
  if (!str) return "";
  const words = str.split(/\s+/);
  if (words.length <= 1) return esc(str);
  const last = words.pop();
  return `${esc(words.join(" "))} <${tag}>${esc(last)}</${tag}>`;
};

/* skrip ringan yang ikut ke file ekspor: pesan WA, filter, lightbox, status buka, bagikan */
const CLIENT_JS = `
(function(){
  var body=document.body;
  function one(s,r){return (r||document).querySelector(s);}
  function all(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));}

  function jamInfo(txt){
    if(!txt) return null;
    var t=String(txt).toLowerCase(), nums=[], cur='';
    for(var i=0;i<t.length;i++){
      var c=t.charAt(i);
      if(c>='0'&&c<='9'){cur+=c;}
      else if(cur){nums.push(Number(cur));cur='';}
    }
    if(cur) nums.push(Number(cur));
    if(nums.length<4) return null;
    var from=nums[0]*60+nums[1], to=nums[2]*60+nums[3];
    if(!from && !to) return null;
    var now=new Date(), d=now.getDay(), mins=now.getHours()*60+now.getMinutes();
    var map={ahad:0,minggu:0,senin:1,selasa:2,rabu:3,kamis:4,jumat:5,sabtu:6};
    var picked=[];
    Object.keys(map).forEach(function(k){ if(t.indexOf(k)>=0 && picked.indexOf(map[k])<0) picked.push(map[k]); });
    if(!picked.length) picked=[0,1,2,3,4,5,6];
    if(to<=from) to+=1440;
    if(mins<from) mins+=1440;
    return {open: picked.indexOf(d)>=0 && mins>=from && mins<to};
  }
  var info=jamInfo(body.getAttribute('data-jam'));
  all('[data-status]').forEach(function(el){
    if(!info){ el.hidden=true; return; }
    el.hidden=false;
    el.className='sbadge '+(info.open?'is-open':'is-closed');
    el.textContent=info.open?'● Buka sekarang':'● Tutup';
  });

  all('[data-cari]').forEach(function(inp){
    inp.addEventListener('input',function(){
      var v=inp.value.toLowerCase().trim(), any=false;
      all('[data-prod]').forEach(function(el){
        var ok=!v || (el.getAttribute('data-nama')||'').toLowerCase().indexOf(v)>=0;
        el.style.display=ok?'':'none';
        if(ok) any=true;
      });
      var empty=one('[data-cari-empty]');
      if(empty) empty.hidden=!(v && !any);
    });
  });

  var lb=null;
  function closeLb(){
    if(lb) lb.hidden=true;
    document.documentElement.style.overflow='';
  }
  function openLb(src){
    if(!lb){
      lb=document.createElement('div');
      lb.className='lb'; lb.hidden=true;
      lb.innerHTML='<button class="lb-close" type="button" aria-label="Tutup foto">×</button><img class="lb-img" alt="Foto produk">';
      document.body.appendChild(lb);
      lb.addEventListener('click',function(e){
        if(e.target===lb || (e.target.className||'').indexOf('lb-close')>=0) closeLb();
      });
    }
    one('.lb-img',lb).src=src;
    lb.hidden=false;
    document.documentElement.style.overflow='hidden';
  }
  document.addEventListener('click',function(e){
    var im=e.target && e.target.closest ? e.target.closest('img[data-zoom]') : null;
    if(im && im.src) openLb(im.src);
    var a=e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if(!a) return;
    var href=a.getAttribute('href')||'';
    if(href==='#'){
      e.preventDefault();
      window.scrollTo({top:0,behavior:'smooth'});
      return;
    }
    var id=href.slice(1);
    var target=id ? document.getElementById(id) : null;
    if(target){
      e.preventDefault();
      target.scrollIntoView({behavior:'smooth',block:'start'});
    } else if(/^(top|beranda|home)$/i.test(id)){
      e.preventDefault();
      window.scrollTo({top:0,behavior:'smooth'});
    }
  });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape') closeLb(); });

  function note(msg){
    var t=one('[data-toast]');
    if(!t){ t=document.createElement('div'); t.className='site-toast'; t.setAttribute('data-toast',''); document.body.appendChild(t); }
    t.textContent=msg; t.className='site-toast show';
    clearTimeout(t._t); t._t=setTimeout(function(){ t.className='site-toast'; },2200);
  }
  all('[data-share]').forEach(function(b){
    b.addEventListener('click',function(){
      var url=b.getAttribute('data-url')||location.href;
      var text=body.getAttribute('data-share-text')||'';
      if(navigator.share){
        navigator.share({title:document.title,text:text,url:url}).catch(function(){});
      } else if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(url).then(function(){ note('Tautan disalin · '+url); },function(){ note(url); });
      } else {
        note(url);
      }
    });
  });
})();
`;

/* kerangka dokumen: dipakai semua template */
function doc(state, css, body, fontQuery = "Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500") {
  const brand = state.brand || "#dc2626";
  const url = siteUrl(state);
  const title = String(state.nama || "Usaha") + (state.tagline ? " — " + state.tagline : "");
  const desc = String(state.deskripsi || state.tagline || (state.nama + " — profil usaha")).replace(/\s+/g, " ").trim();
  const ogImage = state.heroImg && /^(https?:\/\/|\/storage\/|data:image\/)/.test(state.heroImg)
    ? `\n<meta property="og:image" content="${esc(absUrl(state.heroImg))}">`
    : "";
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:type" content="website">${ogImage}
<meta name="twitter:card" content="summary">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=${fontQuery}&display=swap" rel="stylesheet">
<style>
:root{--b:${esc(brand)};--ink:#0f172a;--muted:#475569;--line:rgba(148,163,184,.22);--cream:#fff8f7}
*,*::before,*::after{box-sizing:border-box}html{scroll-behavior:smooth;overflow-x:clip;scrollbar-width:none;-ms-overflow-style:none}
body{margin:0;font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:var(--ink);background:var(--cream);-webkit-font-smoothing:antialiased;overflow-x:clip;scrollbar-width:none;-ms-overflow-style:none}
html::-webkit-scrollbar,body::-webkit-scrollbar{width:0;height:0;display:none}
img{max-width:100%;display:block}
a{color:inherit;text-decoration:none}
h1,h2,h3,h4,p{margin:0;overflow-wrap:break-word}
.wrap{max-width:1140px;margin:0 auto;padding-left:28px;padding-right:28px}
@media(max-width:600px){.wrap{padding-left:22px;padding-right:22px}.cari{width:100%}.nav{gap:12px}.nav .logo{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nav-right{flex:0 0 auto}}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--b);color:#fff;padding:12px 22px;border-radius:999px;font-family:inherit;font-weight:600;font-size:13.5px;border:1px solid transparent;cursor:pointer;transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease,color .16s ease,background .16s ease}
.btn:hover{transform:translateY(-1px);box-shadow:0 10px 24px color-mix(in srgb,var(--b) 28%,transparent)}
.btn.alt{background:#fff;color:var(--ink);border-color:var(--line);box-shadow:none}
.btn.alt:hover{border-color:var(--b);color:var(--b);box-shadow:0 6px 16px rgba(15,23,42,.06)}
.pmini{width:64px;height:64px;border-radius:12px;overflow:hidden;flex:0 0 auto;display:grid;place-items:center;background:linear-gradient(145deg,color-mix(in srgb,var(--b) 10%,#f8f5f0),color-mix(in srgb,var(--b) 18%,#efe9df));color:var(--b);font-weight:700;font-size:20px}
.pthumb{overflow:hidden}
.pmini img,.pthumb img{width:100%;height:100%;object-fit:cover;display:block}
.pthumb-monogram{display:inline-grid;place-items:center;line-height:1}
.ph{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:24px;text-align:center}
.ph .hero-initial{line-height:1;font-weight:600}
.ph .ph-hint{font-size:11px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;opacity:.7}
[data-zoom]{cursor:zoom-in}
.cari{position:relative;width:min(320px,100%)}
.cari input{width:100%;height:42px;border:1px solid var(--line);background:#fff;border-radius:999px;padding:0 16px 0 38px;font:inherit;font-size:13px;color:var(--ink);outline:none;transition:border-color .16s ease,box-shadow .16s ease}
.cari input:focus{border-color:var(--b);box-shadow:0 0 0 3px color-mix(in srgb,var(--b) 12%,transparent)}
.cari>span{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:var(--muted);font-size:15px;pointer-events:none}
.cari-empty{color:var(--muted);font-size:13px;padding:18px 0}
.cari-empty[hidden]{display:none!important}
.sbadge{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:700;padding:6px 11px;border-radius:999px;white-space:nowrap}
.sbadge[hidden]{display:none!important}
.sbadge.is-open{background:#dcfce7;color:#166534}
.sbadge.is-closed{background:#f1f5f9;color:#64748b}
.lb{position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,.88);backdrop-filter:blur(6px);display:grid;place-items:center;padding:26px}
.lb[hidden]{display:none!important}
.lb-img{max-width:92vw;max-height:82vh;object-fit:contain;border-radius:14px;box-shadow:0 24px 70px rgba(0,0,0,.45)}
.lb-close{position:absolute;top:20px;right:22px;width:40px;height:40px;border:0;border-radius:999px;background:#fff;color:#0f172a;font-size:24px;line-height:1;cursor:pointer}
.site-toast{position:fixed;left:50%;bottom:26px;transform:translate(-50%,12px);background:#0f172a;color:#fff;padding:11px 18px;border-radius:999px;font-size:12.5px;font-weight:700;opacity:0;pointer-events:none;transition:.22s;z-index:10000;max-width:90vw;text-align:center}
.site-toast.show{opacity:1;transform:translate(-50%,0)}
${css}
</style></head>
<body class="${state.variant ? "v2" : ""}" data-jam="${esc(state.jam || "")}" data-share-text="Lihat ${esc(state.nama || "usaha")} di INAweb Studio">
${body}
<footer class="foot" data-inaweb-footer="1"><div class="wrap fw" style="justify-content:center;text-align:center"><span>© ${new Date().getFullYear()} ${esc(String(state.nama || "Usaha UMKM").trim())}. Hak cipta dilindungi. Supported By <b>INAmikro</b></span></div></footer>
<script>${CLIENT_JS}</script>
</body></html>`;
}

const kontakDetails = (state) => {
  const rows = [];
  if (state.alamat) {
    rows.push(`<div class="detail-row"><span>Alamat</span><span>${esc(state.alamat)} · <a href="${mapsLink(state.alamat)}" target="_blank" rel="noopener">Lihat peta ↗</a></span></div>`);
  }
  if (state.jam) {
    rows.push(`<div class="detail-row"><span>Jam buka</span><span>${esc(state.jam)}</span></div>`);
  }
  if (state.wa) {
    rows.push(`<div class="detail-row"><span>WhatsApp</span><span><a href="${waLink(state.wa)}" target="_blank" rel="noopener">${esc(state.wa)}</a></span></div>`);
  }
  SOCIAL_META.forEach((m) => {
    const val = String(state[m.key] || "").trim();
    const href = socialUrl(m.key, val);
    if (!val || !href) return;
    rows.push(`<div class="detail-row"><span>${esc(m.label)}</span><span><a href="${esc(href)}" target="_blank" rel="noopener">${esc(socialRowDisplay(m.key, val))} ↗</a></span></div>`);
  });
  return `<div class="detail-list">${rows.join("")}</div>`;
};

const produkList = (state, cls = "") => {
  const target = state.wa ? ' target="_blank" rel="noopener"' : "";
  return state.produk
    .filter((p) => p.nama)
    .map(
      (p) => `<a class="prod ${cls}" data-prod data-nama="${esc(p.nama)}" href="${state.wa ? orderLink(state, p) : "#kontak"}"${target}>
        ${prodThumb(p)}
        <div style="flex:1"><b>${esc(p.nama)}</b>${p.ket ? `<small>${esc(p.ket)}</small>` : ""}</div>
        <span class="price">${rupiah(p.harga)}</span>
      </a>`
    )
    .join("");
};

const kontakBar = (state, extra = "") => {
  const socials = SOCIAL_META.map((m) => {
    const val = String(state[m.key] || "").trim();
    const href = socialUrl(m.key, val);
    if (!val || !href) return "";
    const cls = m.key === "ig" ? "cig" : "csoc";
    return `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${esc(socialLabelText(m.key, val))}</a>`;
  })
    .filter(Boolean)
    .join("");
  return `
  <div class="contact">
    ${state.alamat ? `<span>📍 ${esc(state.alamat)}</span>` : ""}
    ${state.jam ? `<span>🕒 ${esc(state.jam)}</span>` : ""}
    ${state.wa ? `<a class="cwa" href="${waLink(state.wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
    ${state.alamat ? `<a class="cmap" href="${mapsLink(state.alamat)}" target="_blank" rel="noopener">🗺 Petunjuk arah</a>` : ""}
    ${socials}
  </div>${extra}`;
};

/* ============================================================
   1A. WARUNG RASA — Full-Bleed Dark Culinary Hero + Classic Menu Book
   ============================================================ */
function tplWarung(s) {
  if (s.variant) return tplDapurBunda(s);
  const items = (Array.isArray(s.produk) ? s.produk : []).filter((p) => p && p.nama);
  const target = s.wa ? ' target="_blank" rel="noopener"' : "";

  const css = `
  :root{--ink:#211914;--muted:#6c5f55;--cream:#faf5ec;--surface:#ffffff;--tint:#f1e8da;--line:#e4d9c8;--serif:"Fraunces",Georgia,serif}
  body{background:var(--cream);color:var(--ink)}

  .hero-stage{position:relative;min-height:560px;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(150deg,#1a120d 0%,color-mix(in srgb,var(--b) 42%,#1a120d) 100%);color:#fffdf9;overflow:hidden}
  .hero-bg{position:absolute;inset:0;z-index:0}
  .hero-bg img{width:100%;height:100%;object-fit:cover;opacity:.38}
  .hero-bg::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(20,13,9,.68) 0%,rgba(20,13,9,.36) 45%,rgba(20,13,9,.88) 100%)}
  .hero-bg .ph{justify-content:flex-end;align-items:flex-end;padding:32px 40px;color:rgba(255,253,249,.16)}
  .hero-bg .hero-initial{font-family:var(--serif);font-size:clamp(140px,22vw,260px);font-style:italic;line-height:.85}
  .hero-bg .ph-hint{display:none}

  .site-header{position:relative;z-index:2;border-bottom:1px solid rgba(255,253,249,.12)}
  .nav{min-height:76px;display:flex;align-items:center;justify-content:space-between;gap:20px}
  .logo{font-family:var(--serif);font-size:24px;font-weight:600;letter-spacing:-.02em;color:#fffdf9}
  .logo span{color:color-mix(in srgb,var(--b) 55%,#fde68a);font-style:italic}
  .nav-links{display:flex;gap:28px;font-size:13.5px;font-weight:500;color:rgba(255,253,249,.8)}
  .nav-links a:hover{color:#fff}
  .nav-right{display:flex;align-items:center;gap:10px}
  .nav-right .sbadge.is-open{background:rgba(34,197,94,.22);color:#bbf7d0}
  .nav-right .sbadge.is-closed{background:rgba(255,255,255,.14);color:rgba(255,255,255,.78)}
  .nav-right .btn{padding:9px 18px;font-size:12.5px}

  .hero-body{position:relative;z-index:2;padding-top:74px;padding-bottom:68px}
  .hero-inner{max-width:680px}
  .eyebrow{display:inline-flex;align-items:center;gap:10px;font-size:11px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:color-mix(in srgb,var(--b) 45%,#fde68a);margin-bottom:18px}
  .eyebrow::before{content:"";width:24px;height:1.5px;background:currentColor}
  .hero-body h1{font-family:var(--serif);font-size:clamp(40px,5.6vw,66px);line-height:1.04;letter-spacing:-.028em;font-weight:500;color:#fffdf9;margin-bottom:18px}
  .hero-body h1 em{font-style:italic;color:color-mix(in srgb,var(--b) 45%,#fde68a)}
  .hero-copy{color:rgba(255,253,249,.82);font-size:15.5px;line-height:1.8;max-width:540px}
  .hero-cta{display:flex;gap:12px;margin-top:30px;flex-wrap:wrap;align-items:center}
  .hero-stage .btn.alt{background:rgba(255,253,249,.1);color:#fffdf9;border-color:rgba(255,253,249,.3)}
  .hero-stage .btn.alt:hover{background:#fffdf9;color:#1a120d;border-color:#fffdf9}
  .hero-meta-bar{position:relative;z-index:2;border-top:1px solid rgba(255,253,249,.12);background:rgba(15,10,7,.42);backdrop-filter:blur(8px)}
  .hero-meta-inner{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-top:14px;padding-bottom:14px;font-size:12.5px;color:rgba(255,253,249,.82)}
  .hero-meta-inner b{color:#fffdf9}

  section{padding:80px 0;scroll-margin-top:30px}
  .menu-sec{background:var(--cream)}
  .shead{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;flex-wrap:wrap;margin-bottom:38px}
  .shead .eyebrow{color:var(--b)}
  .shead h2{font-family:var(--serif);font-size:clamp(32px,3.8vw,44px);font-weight:600;letter-spacing:-.025em;line-height:1.1}
  .shead p{color:var(--muted);font-size:14px;margin-top:8px;max-width:440px}

  .menu{display:grid;grid-template-columns:1fr 1fr;gap:8px 52px}
  .prod{display:flex;align-items:center;gap:16px;padding:18px 10px;border-bottom:1px dashed var(--line);transition:background .16s ease,padding-left .16s ease}
  .prod:hover{background:var(--surface);padding-left:16px}
  .prod .pmini{width:68px;height:68px;border-radius:999px;font-family:var(--serif);font-size:24px;font-style:italic;border:2px solid var(--surface);box-shadow:0 6px 16px rgba(33,25,20,.08)}
  .prod-info{flex:1;min-width:0}
  .prod-info b{font-family:var(--serif);font-size:19.5px;font-weight:600;display:block;line-height:1.25;color:var(--ink);transition:color .16s ease}
  .prod:hover .prod-info b{color:var(--b)}
  .prod-info small{display:block;color:var(--muted);font-size:12.5px;margin-top:4px;line-height:1.5}
  .prod-price{text-align:right;flex:0 0 auto}
  .prod-price .price{display:block;font-weight:800;font-size:15px;color:var(--b);white-space:nowrap}
  .prod-price em{display:block;font-style:normal;font-size:11px;font-weight:600;color:var(--muted);margin-top:3px;opacity:.72}
  .prod:hover .prod-price em{color:var(--b);opacity:1}

  .about-sec{background:var(--surface);border-top:1px solid var(--line)}
  .about-grid{display:grid;grid-template-columns:1.02fr .98fr;gap:56px;align-items:start}
  .about-copy .eyebrow{color:var(--b)}
  .about-copy h2{font-family:var(--serif);font-size:clamp(30px,3.4vw,40px);font-weight:600;letter-spacing:-.02em;line-height:1.15;margin-bottom:14px}
  .about-copy p{color:var(--muted);font-size:14.5px;line-height:1.85;margin-bottom:24px}
  .detail-list{background:var(--cream);border:1px solid var(--line);border-radius:18px;padding:6px 24px}
  .detail-row{display:grid;grid-template-columns:118px minmax(0,1fr);gap:14px;padding:15px 0;border-bottom:1px solid var(--line);font-size:13.5px;align-items:baseline}
  .detail-row:last-child{border-bottom:0}
  .detail-row>:first-child{font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
  .detail-row>:last-child{color:var(--ink);font-weight:500;overflow-wrap:anywhere}
  .detail-row a{color:var(--b);font-weight:600}
  .detail-row a:hover{text-decoration:underline}

  .foot{background:#1a120d;color:rgba(255,253,249,.74);padding:28px 0;font-size:12px}
  .foot b{color:#fffdf9}

  @media(max-width:880px){
    .about-grid,.menu{grid-template-columns:minmax(0,1fr)}
    .hero-stage{min-height:440px}
    .hero-body{padding-top:44px;padding-bottom:40px}
    .nav-links{display:none}
    section{padding:52px 0}
  }
  @media(max-width:520px){
    .nav-right .sbadge{display:none!important}
    .hero-body h1{font-size:clamp(32px,8.5vw,42px)}
    .detail-list{padding:4px 18px}
    .detail-row{grid-template-columns:minmax(0,1fr);gap:3px}
    .prod{gap:12px;padding:14px 4px}
    .prod:hover{padding-left:8px}
    .prod .pmini{width:52px;height:52px;font-size:19px}
    .prod-info b{font-size:16.5px}
    .prod-price .price{font-size:13.5px}
  }`;

  const menuHtml = items
    .map(
      (p) => `<a class="prod" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "pmini")}
        <div class="prod-info"><b>${esc(p.nama)}</b>${p.ket ? `<small>${esc(p.ket)}</small>` : ""}</div>
        <div class="prod-price"><span class="price">${rupiah(p.harga)}</span><em>Pesan ↗</em></div>
      </a>`
    )
    .join("");

  const body = `
  <div class="hero-stage" id="beranda">
    <div class="hero-bg hero-art">${imgOr(s.heroImg, heroPlaceholder(s.nama, "Foto utama hidangan"))}</div>

    <header class="site-header"><div class="wrap nav">
      <a class="logo" href="#beranda">${brandSplit(s.nama)}</a>
      <nav class="nav-links" aria-label="Navigasi utama"><a href="#menu">Menu</a><a href="#tentang">Tentang</a><a href="#kontak">Kontak</a></nav>
      <div class="nav-right">
        <span class="sbadge" data-status hidden></span>
        <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Pesan WA</a>
      </div>
    </div></header>

    <div class="wrap hero-body">
      <div class="hero-inner">
        <span class="eyebrow">${esc(s.kategori || "Kuliner rumahan")}</span>
        <h1>${emphasizeLast(s.tagline || s.nama, "em")}</h1>
        <p class="hero-copy">${esc(s.deskripsi)}</p>
        <div class="hero-cta">
          <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Pesan via WhatsApp</a>
          <a class="btn alt" href="#menu">Lihat buku menu</a>
          ${shareBtn(s)}
        </div>
      </div>
    </div>

    ${s.jam || s.alamat ? `<div class="hero-meta-bar"><div class="wrap hero-meta-inner">
      ${s.jam ? `<span>Jam buka: <b>${esc(s.jam)}</b></span>` : ""}
      ${s.alamat ? `<span>Lokasi: <b>${esc(s.alamat)}</b></span>` : ""}
    </div></div>` : ""}
  </div>

  <main>
    <section class="menu-sec" id="menu"><div class="wrap">
      <div class="shead">
        <div>
          <span class="eyebrow">Buku Menu</span>
          <h2>Sajian pilihan hari ini</h2>
          <p>Klik menu yang diinginkan untuk langsung memesan lewat WhatsApp.</p>
        </div>
        ${items.length ? searchBar("Cari menu...") : ""}
      </div>
      <div class="menu">${menuHtml}</div>
    </div></section>

    <section class="about-sec" id="tentang"><div class="wrap about-grid">
      <div class="about-copy">
        <span class="eyebrow">Cerita Dapur</span>
        <h2>Tentang ${esc(s.nama)}</h2>
        <p>${esc(s.deskripsi)}</p>
        <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Hubungi dapur kami</a>
      </div>
      <div id="kontak">${kontakDetails(s)}</div>
    </div></section>
  </main>`;

  return doc(s, css, body, "Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800");
}

/* ============================================================
   1B. DAPUR BUNDA — Patisserie Full-Banner & Visual Food Grid
   ============================================================ */
function tplDapurBunda(s) {
  const items = (Array.isArray(s.produk) ? s.produk : []).filter((p) => p && p.nama);
  const target = s.wa ? ' target="_blank" rel="noopener"' : "";

  const css = `
  :root{--ink:#2b2119;--muted:#75665a;--cream:#fdfaf5;--surface:#ffffff;--tint:#f5ede3;--line:#eae0d3;--serif:"Playfair Display",Georgia,serif;--sans:"DM Sans",system-ui,sans-serif}
  body{background:var(--cream);color:var(--ink);font-family:var(--sans)}
  .site-header{background:var(--surface);border-bottom:1px solid var(--line)}
  .top-brand{text-align:center;padding:22px 20px 14px}
  .logo{font-family:var(--serif);font-size:28px;font-weight:600;letter-spacing:-.01em;color:var(--ink)}
  .logo span{color:var(--b);font-style:italic}
  .top-nav{display:flex;align-items:center;justify-content:center;gap:26px;flex-wrap:wrap;padding:0 20px 16px;font-size:13px;font-weight:500;color:var(--muted)}
  .top-nav a:hover{color:var(--b)}

  .hero{padding:52px 0 64px;text-align:center}
  .eyebrow{display:inline-block;padding:5px 14px;border-radius:999px;background:color-mix(in srgb,var(--b) 10%,#fff);border:1px solid color-mix(in srgb,var(--b) 24%,transparent);color:var(--b);font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin-bottom:16px}
  .hero h1{font-family:var(--serif);font-size:clamp(36px,5vw,56px);font-weight:600;line-height:1.08;letter-spacing:-.02em;max-width:740px;margin:0 auto 16px}
  .hero h1 em{color:var(--b);font-style:italic;font-weight:500}
  .hero-copy{color:var(--muted);font-size:15.5px;line-height:1.75;max-width:560px;margin:0 auto}
  .hero-cta{display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:26px}

  .hero-art{position:relative;margin-top:40px;aspect-ratio:16/7.6;min-height:300px;border-radius:24px;overflow:hidden;background:linear-gradient(135deg,color-mix(in srgb,var(--b) 22%,#f5e8d8),color-mix(in srgb,var(--b) 48%,#3f2818));box-shadow:0 24px 52px rgba(43,33,25,.12)}
  .hero-art img{width:100%;height:100%;object-fit:cover}
  .hero-art .ph{color:#fffdf9}
  .hero-art .ph::before{content:"";position:absolute;inset:18px;border:1px dashed rgba(255,255,255,.36);border-radius:16px;pointer-events:none}
  .hero-art .hero-initial{font-family:var(--serif);font-size:clamp(60px,7vw,92px);font-style:italic}

  section{padding:72px 0;scroll-margin-top:32px}
  .bunda-sec{background:var(--surface);border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
  .shead{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap;margin-bottom:32px}
  .shead h2{font-family:var(--serif);font-size:clamp(28px,3.6vw,40px);font-weight:600;line-height:1.12}
  .shead p{color:var(--muted);font-size:14px;margin-top:6px}

  .bunda-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:26px}
  .bunda-card{background:var(--cream);border:1px solid var(--line);border-radius:20px;overflow:hidden;display:flex;flex-direction:column;transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease}
  .bunda-card:hover{transform:translateY(-4px);border-color:color-mix(in srgb,var(--b) 44%,var(--line));box-shadow:0 20px 40px rgba(43,33,25,.09)}
  .bunda-card .pthumb{aspect-ratio:4/3;background:linear-gradient(150deg,color-mix(in srgb,var(--b) 10%,#f8efe4),color-mix(in srgb,var(--b) 20%,#eedcc8));display:grid;place-items:center}
  .bunda-card .pthumb-monogram{width:64px;height:64px;border-radius:999px;background:rgba(255,255,255,.68);border:1px solid color-mix(in srgb,var(--b) 24%,transparent);font-family:var(--serif);font-size:26px;font-style:italic;color:var(--b)}
  .bunda-card:hover .pthumb img{transform:scale(1.04);transition:transform .4s ease}
  .bunda-body{padding:20px 22px 22px;display:flex;flex-direction:column;flex:1}
  .bunda-body h3{font-family:var(--serif);font-size:22px;font-weight:600;line-height:1.25;color:var(--ink)}
  .bunda-body p{color:var(--muted);font-size:13.5px;line-height:1.65;margin-top:7px;flex:1}
  .bunda-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}
  .bunda-foot .price{font-size:15.5px;font-weight:700;color:var(--b)}
  .bunda-foot em{font-style:normal;font-size:12px;font-weight:600;color:var(--muted)}
  .bunda-card:hover .bunda-foot em{color:var(--b)}

  .info-sec{background:var(--tint)}
  .info-grid{display:grid;grid-template-columns:.92fr 1.08fr;gap:42px;align-items:start}
  .story-box{background:var(--surface);border:1px solid var(--line);border-radius:22px;padding:34px}
  .story-box h2{font-family:var(--serif);font-size:32px;font-weight:600;line-height:1.15;margin-bottom:14px}
  .story-box p{color:var(--muted);font-size:14.5px;line-height:1.8;margin-bottom:22px}
  .detail-list{background:var(--surface);border:1px solid var(--line);border-radius:22px;padding:8px 26px}
  .detail-row{display:grid;grid-template-columns:120px minmax(0,1fr);gap:14px;padding:16px 0;border-bottom:1px solid var(--line);font-size:13.5px;align-items:baseline}
  .detail-row:last-child{border-bottom:0}
  .detail-row>:first-child{font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
  .detail-row>:last-child{color:var(--ink);font-weight:500;overflow-wrap:anywhere}
  .detail-row a{color:var(--b);font-weight:600}
  .detail-row a:hover{text-decoration:underline}

  .foot{background:#2b2119;color:rgba(253,250,245,.74);padding:28px 0;font-size:12px}
  .foot b{color:#fff}

  @media(max-width:900px){.bunda-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.info-grid{grid-template-columns:minmax(0,1fr);gap:24px}.hero-art{aspect-ratio:16/10;min-height:220px}}
  @media(max-width:560px){.hero{padding:36px 0 48px}.logo{font-size:23px}.bunda-grid{grid-template-columns:minmax(0,1fr)}.bunda-body{padding:16px 18px 18px}.story-box{padding:22px 20px}.detail-list{padding:6px 18px}.detail-row{grid-template-columns:minmax(0,1fr);gap:3px}.top-nav{gap:12px 16px}}`;

  const gridHtml = items
    .map(
      (p) => `<a class="bunda-card" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "pthumb")}
        <div class="bunda-body">
          <h3>${esc(p.nama)}</h3>
          ${p.ket ? `<p>${esc(p.ket)}</p>` : "<p></p>"}
          <div class="bunda-foot"><span class="price">${rupiah(p.harga)}</span><em>Pesan WA →</em></div>
        </div>
      </a>`
    )
    .join("");

  const body = `
  <header class="site-header">
    <div class="top-brand"><a class="logo" href="#beranda">${brandSplit(s.nama)}</a></div>
    <nav class="top-nav" aria-label="Navigasi utama">
      <a href="#menu">Katalog Menu</a>
      <a href="#tentang">Cerita Dapur</a>
      <a href="#kontak">Info Pemesanan</a>
      <span class="sbadge" data-status hidden></span>
    </nav>
  </header>

  <main>
    <section class="hero" id="beranda"><div class="wrap">
      <span class="eyebrow">${esc(s.kategori || "Kue & Kuliner Rumahan")}</span>
      <h1>${emphasizeLast(s.tagline || s.nama, "em")}</h1>
      <p class="hero-copy">${esc(s.deskripsi)}</p>
      <div class="hero-cta">
        <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Pesan via WhatsApp</a>
        <a class="btn alt" href="#menu">Lihat katalog</a>
        ${shareBtn(s)}
      </div>
      <div class="hero-art">${imgOr(s.heroImg, heroPlaceholder(s.nama, "Foto banner utama usaha"))}</div>
    </div></section>

    <section class="bunda-sec" id="menu"><div class="wrap">
      <div class="shead">
        <div>
          <span class="eyebrow">Pilihan Dapur</span>
          <h2>Sajian &amp; paket favorit</h2>
          <p>Pilih sajian yang Anda inginkan untuk langsung terhubung ke WhatsApp kami.</p>
        </div>
        ${items.length ? searchBar("Cari kue atau sajian...") : ""}
      </div>
      <div class="bunda-grid">${gridHtml}</div>
    </div></section>

    <section class="info-sec" id="tentang"><div class="wrap info-grid">
      <div class="story-box">
        <h2>Cerita ${esc(s.nama)}</h2>
        <p>${esc(s.deskripsi)}</p>
        <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Tanya stok &amp; pemesanan</a>
      </div>
      <div id="kontak">${kontakDetails(s)}</div>
    </div></section>
  </main>`;

  return doc(s, css, body, "Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&family=DM+Sans:wght@400;500;600;700");
}

/* ============================================================
   2A. BUTIK AYU — High-Fashion Editorial Lookbook
   ============================================================ */
function tplButik(s) {
  if (s.variant) return tplGaleriLoka(s);
  const items = (Array.isArray(s.produk) ? s.produk : []).filter((p) => p && p.nama);
  const target = s.wa ? ' target="_blank" rel="noopener"' : "";

  const css = `
  :root{--ink:#161513;--muted:#68645e;--cream:#ffffff;--bone:#f6f3ee;--line:#e8e3da;--serif:"Cormorant Garamond",Georgia,serif;--sans:"DM Sans",system-ui,sans-serif}
  body{background:var(--cream);color:var(--ink);font-family:var(--sans)}
  .btn{border-radius:2px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;padding:13px 26px;font-weight:600}
  .btn.alt{background:transparent;border-color:var(--ink);color:var(--ink)}
  .btn.alt:hover{background:var(--ink);color:#fff;border-color:var(--ink)}

  .site-header{position:sticky;top:0;z-index:30;background:rgba(255,255,255,.94);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
  .nav{min-height:76px;display:flex;align-items:center;justify-content:space-between;gap:24px}
  .logo{font-family:var(--serif);font-size:26px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;line-height:1}
  .nav-links{display:flex;gap:32px;font-size:11.5px;letter-spacing:.16em;text-transform:uppercase;font-weight:600;color:var(--muted)}
  .nav-links a:hover{color:var(--b)}
  .nav-right{display:flex;align-items:center;gap:12px}
  .nav-right .btn{padding:10px 18px;font-size:11px}

  .hero-split{display:grid;grid-template-columns:1fr 1fr;min-height:580px;border-bottom:1px solid var(--line)}
  .hero-art{position:relative;min-height:560px;width:100%;overflow:hidden;background:linear-gradient(160deg,color-mix(in srgb,var(--b) 14%,#ece6dd),color-mix(in srgb,var(--b) 36%,#1f1d1a))}
  .hero-art img{width:100%;height:100%;object-fit:cover}
  .hero-art .ph{color:rgba(255,255,255,.9)}
  .hero-art .ph::before{content:"";position:absolute;inset:28px;border:1px solid rgba(255,255,255,.26);pointer-events:none}
  .hero-art .hero-initial{font-family:var(--serif);font-size:clamp(88px,10vw,136px);font-weight:400;font-style:italic}
  .hero-panel{display:flex;align-items:center;background:var(--bone);padding:64px clamp(28px,6vw,84px)}
  .hero-panel-in{max-width:480px}
  .eyebrow{display:block;font-size:10.5px;letter-spacing:.28em;text-transform:uppercase;font-weight:600;color:var(--b);margin-bottom:22px}
  .hero-panel h1{font-family:var(--serif);font-size:clamp(42px,4.8vw,64px);font-weight:500;line-height:1.04;letter-spacing:-.02em;margin-bottom:22px}
  .hero-panel h1 em{font-style:italic;color:var(--b);font-weight:500}
  .hero-copy{color:var(--muted);font-size:14.5px;line-height:1.9}
  .hero-cta{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:34px}

  section{padding:82px 0;scroll-margin-top:78px}
  .lookbook-sec{border-top:1px solid var(--line)}
  .shead{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;flex-wrap:wrap;margin-bottom:40px}
  .shead h2{font-family:var(--serif);font-size:clamp(34px,4vw,46px);font-weight:500;line-height:1.08;letter-spacing:-.015em}
  .shead p{color:var(--muted);font-size:13.5px;margin-top:8px}
  .cari input{border-radius:2px;background:var(--bone)}

  .cat{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px 26px}
  .item{display:flex;flex-direction:column}
  .item .ph-box{aspect-ratio:3/4;border-radius:2px;background:linear-gradient(160deg,color-mix(in srgb,var(--b) 8%,#f6f3ee),color-mix(in srgb,var(--b) 16%,#e8e2d8));display:grid;place-items:center;overflow:hidden}
  .item .ph-box img{width:100%;height:100%;object-fit:cover;transition:transform .55s ease}
  .item:hover .ph-box img{transform:scale(1.035)}
  .item .pthumb-monogram{font-family:var(--serif);font-size:52px;font-style:italic;color:color-mix(in srgb,var(--b) 55%,#8b8378)}
  .item .ib{padding:16px 2px 0}
  .item-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
  .item b{font-family:var(--serif);font-size:22px;font-weight:600;line-height:1.2;color:var(--ink);transition:color .16s ease}
  .item:hover b{color:var(--b)}
  .item .price{font-size:13.5px;font-weight:600;color:var(--b);white-space:nowrap}
  .item small{display:block;color:var(--muted);font-size:12.5px;margin-top:6px;line-height:1.6}

  .story-sec{background:var(--bone);border-top:1px solid var(--line)}
  .story-grid{display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:start}
  .story-copy h2{font-family:var(--serif);font-size:clamp(32px,3.8vw,44px);font-weight:500;line-height:1.1;margin-bottom:18px}
  .story-copy p{color:var(--muted);font-size:14.5px;line-height:1.9;margin-bottom:26px}
  .detail-list{border-top:1px solid var(--line)}
  .detail-row{display:grid;grid-template-columns:120px minmax(0,1fr);gap:16px;padding:16px 0;border-bottom:1px solid var(--line);font-size:13px;align-items:baseline}
  .detail-row>:first-child{font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-weight:600}
  .detail-row>:last-child{color:var(--ink);overflow-wrap:anywhere}
  .detail-row a{color:var(--b);font-weight:600}
  .detail-row a:hover{text-decoration:underline}

  .foot{background:#161513;color:rgba(255,255,255,.68);padding:28px 0;font-size:11.5px;letter-spacing:.03em}
  .foot b{color:#fff}

  @media(max-width:900px){
    .hero-split{grid-template-columns:minmax(0,1fr);gap:0}
    .story-grid{grid-template-columns:minmax(0,1fr);gap:36px}
    .hero-art{min-height:300px;aspect-ratio:4/3}
    .hero-panel{padding:38px 22px}
    .cat{grid-template-columns:repeat(2,minmax(0,1fr));gap:28px 18px}
    .nav-links{display:none}
    section{padding:52px 0}
  }
  @media(max-width:540px){
    .cat{grid-template-columns:minmax(0,1fr)}
    .logo{font-size:18px;letter-spacing:.08em}
    .hero-panel{padding:30px 18px}
    .nav-right .sbadge{display:none!important}
    .detail-row{grid-template-columns:minmax(0,1fr);gap:4px}
  }`;

  const koleksiHtml = items
    .map(
      (p) => `<a class="item" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "ph-box pthumb")}
        <div class="ib">
          <div class="item-row"><b>${esc(p.nama)}</b><span class="price">${rupiah(p.harga)}</span></div>
          ${p.ket ? `<small>${esc(p.ket)}</small>` : ""}
        </div>
      </a>`
    )
    .join("");

  const body = `
  <header class="site-header"><div class="wrap nav">
    <a class="logo" href="#beranda">${esc(s.nama)}</a>
    <nav class="nav-links" aria-label="Navigasi utama"><a href="#koleksi">Koleksi</a><a href="#tentang">Tentang</a><a href="#kontak">Kontak</a></nav>
    <div class="nav-right">
      <span class="sbadge" data-status hidden></span>
      <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Pesan</a>
    </div>
  </div></header>

  <main>
    <section class="hero-split" id="beranda" style="padding:0">
      <div class="hero-art">${imgOr(s.heroImg, heroPlaceholder(s.nama, "Foto lookbook utama"))}</div>
      <div class="hero-panel"><div class="hero-panel-in">
        <span class="eyebrow">${esc(s.kategori || "Koleksi Butik")}</span>
        <h1>${emphasizeLast(s.tagline || s.nama, "em")}</h1>
        <p class="hero-copy">${esc(s.deskripsi)}</p>
        <div class="hero-cta">
          <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Pesan koleksi</a>
          <a class="btn alt" href="#koleksi">Lihat lookbook</a>
          ${shareBtn(s)}
        </div>
      </div></div>
    </section>

    <section class="lookbook-sec" id="koleksi"><div class="wrap">
      <div class="shead">
        <div>
          <span class="eyebrow">Kurasi Busana</span>
          <h2>Koleksi pilihan</h2>
          <p>Klik item untuk menanyakan ketersediaan ukuran dan pemesanan via WhatsApp.</p>
        </div>
        ${items.length ? searchBar("Cari koleksi...") : ""}
      </div>
      <div class="cat">${koleksiHtml}</div>
    </div></section>

    <section class="story-sec" id="tentang"><div class="wrap story-grid">
      <div class="story-copy">
        <span class="eyebrow">Tentang Label</span>
        <h2>${esc(s.nama)}</h2>
        <p>${esc(s.deskripsi)}</p>
        <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Konsultasi via WhatsApp</a>
      </div>
      <div id="kontak">${kontakDetails(s)}</div>
    </div></section>
  </main>`;

  return doc(s, css, body, "Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=DM+Sans:wght@400;500;600;700");
}

/* ============================================================
   2B. GALERI LOKA — Contemporary Stone Gallery & 4-Col Grid
   ============================================================ */
function tplGaleriLoka(s) {
  const items = (Array.isArray(s.produk) ? s.produk : []).filter((p) => p && p.nama);
  const target = s.wa ? ' target="_blank" rel="noopener"' : "";

  const css = `
  :root{--ink:#f4f4f5;--muted:#a1a1aa;--stone:#0f0f12;--surface:#18181c;--line:#27272d;--display:"Space Grotesk",system-ui,sans-serif}
  body{background:var(--stone);color:var(--ink)}
  .btn{border-radius:8px;padding:11px 20px;font-size:13px}
  .btn.alt{background:transparent;color:var(--ink);border-color:var(--line)}
  .btn.alt:hover{border-color:#fff;color:#fff;background:rgba(255,255,255,.06);box-shadow:none}

  .site-header{position:sticky;top:0;z-index:30;background:rgba(15,15,18,.92);backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
  .nav{min-height:70px;display:flex;align-items:center;justify-content:space-between;gap:20px}
  .logo{display:inline-flex;align-items:center;gap:9px;font-family:var(--display);font-size:18px;font-weight:700;letter-spacing:-.02em;color:#fff}
  .logo::before{content:"";width:10px;height:10px;border-radius:2px;background:var(--b)}
  .nav-links{display:flex;gap:26px;font-size:13px;font-weight:500;color:var(--muted)}
  .nav-links a:hover{color:#fff}
  .nav-right{display:flex;align-items:center;gap:10px}
  .nav-right .sbadge.is-open{background:rgba(34,197,94,.18);color:#86efac}
  .nav-right .sbadge.is-closed{background:rgba(161,161,170,.16);color:#d4d4d8}
  .nav-right .btn{padding:9px 16px;font-size:12.5px}

  .hero{padding:60px 0 68px}
  .hero-top{display:grid;grid-template-columns:1.25fr .75fr;gap:44px;align-items:end;margin-bottom:38px}
  .eyebrow{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:color-mix(in srgb,var(--b) 72%,#fff);margin-bottom:14px}
  .hero h1{font-family:var(--display);font-size:clamp(38px,5vw,58px);font-weight:700;line-height:1.04;letter-spacing:-.035em;color:#fff}
  .hero-aside p{color:var(--muted);font-size:14.5px;line-height:1.8;margin-bottom:20px}
  .hero-cta{display:flex;gap:10px;flex-wrap:wrap}

  .hero-art{position:relative;aspect-ratio:16/6.6;min-height:270px;border-radius:14px;overflow:hidden;border:1px solid var(--line);background:linear-gradient(135deg,#1b1b21,color-mix(in srgb,var(--b) 38%,#141418))}
  .hero-art img{width:100%;height:100%;object-fit:cover}
  .hero-art .ph{color:rgba(255,255,255,.9)}
  .hero-art .ph::before{content:"";position:absolute;inset:16px;border:1px dashed rgba(255,255,255,.22);border-radius:10px;pointer-events:none}
  .hero-art .hero-initial{font-family:var(--display);font-size:clamp(54px,6.5vw,86px);font-weight:700}

  section{padding:72px 0;scroll-margin-top:72px}
  .loka-sec{background:#131317;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
  .shead{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap;margin-bottom:32px}
  .shead h2{font-family:var(--display);font-size:clamp(26px,3.2vw,36px);font-weight:700;letter-spacing:-.025em;color:#fff}
  .shead p{color:var(--muted);font-size:13.5px;margin-top:6px}
  .cari input{border-radius:8px;background:var(--surface);border-color:var(--line);color:#fff}
  .cari input::placeholder{color:#71717a}

  .loka-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}
  .loka-item{background:var(--surface);border:1px solid var(--line);border-radius:12px;overflow:hidden;display:flex;flex-direction:column;transition:border-color .18s ease,transform .18s ease}
  .loka-item:hover{border-color:var(--b);transform:translateY(-3px)}
  .loka-item .pthumb{aspect-ratio:1/1;background:linear-gradient(145deg,#1d1d24,color-mix(in srgb,var(--b) 24%,#18181c));display:grid;place-items:center}
  .loka-item .pthumb img{width:100%;height:100%;object-fit:cover;transition:transform .4s ease}
  .loka-item:hover .pthumb img{transform:scale(1.04)}
  .loka-item .pthumb-monogram{font-family:var(--display);font-size:38px;font-weight:700;color:color-mix(in srgb,var(--b) 72%,#fff)}
  .loka-meta{padding:14px 15px 16px;flex:1;display:flex;flex-direction:column}
  .loka-meta b{font-family:var(--display);font-size:15.5px;font-weight:700;line-height:1.3;color:#fff}
  .loka-item:hover .loka-meta b{color:color-mix(in srgb,var(--b) 74%,#fff)}
  .loka-meta small{display:block;color:var(--muted);font-size:12px;line-height:1.5;margin-top:5px;flex:1}
  .loka-meta .price{display:block;margin-top:12px;padding-top:10px;border-top:1px solid var(--line);font-size:14px;font-weight:700;color:color-mix(in srgb,var(--b) 74%,#fff)}

  .about-box{display:grid;grid-template-columns:1fr 1fr;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--surface)}
  .about-pane{padding:38px}
  .about-pane+.about-pane{border-left:1px solid var(--line);background:#121216}
  .about-pane h2{font-family:var(--display);font-size:28px;font-weight:700;letter-spacing:-.02em;margin-bottom:14px;color:#fff}
  .about-pane p{color:var(--muted);font-size:14px;line-height:1.8;margin-bottom:22px}
  .detail-list{border-top:1px solid var(--line)}
  .detail-row{display:grid;grid-template-columns:115px minmax(0,1fr);gap:14px;padding:14px 0;border-bottom:1px solid var(--line);font-size:13px;align-items:baseline}
  .detail-row:last-child{border-bottom:0}
  .detail-row>:first-child{font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#71717a}
  .detail-row>:last-child{color:#e4e4e7;font-weight:500;overflow-wrap:anywhere}
  .detail-row a{color:color-mix(in srgb,var(--b) 74%,#fff);font-weight:600}
  .detail-row a:hover{text-decoration:underline}

  .foot{background:#09090b;border-top:1px solid var(--line);color:#a1a1aa;padding:26px 0;font-size:12px}
  .foot b{color:#fff}

  @media(max-width:980px){.loka-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.hero-top,.about-box{grid-template-columns:minmax(0,1fr)}.hero-top{gap:24px;margin-bottom:28px}.about-pane+.about-pane{border-left:0;border-top:1px solid var(--line)}.hero-art{aspect-ratio:16/10;min-height:210px}.nav-links{display:none}}
  @media(max-width:520px){.hero{padding:38px 0 48px}.loka-grid{grid-template-columns:minmax(0,1fr)}.about-pane{padding:22px 18px}.detail-row{grid-template-columns:minmax(0,1fr);gap:3px}.nav-right .sbadge{display:none!important}}`;

  const gridHtml = items
    .map(
      (p) => `<a class="loka-item" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "pthumb")}
        <div class="loka-meta">
          <b>${esc(p.nama)}</b>
          ${p.ket ? `<small>${esc(p.ket)}</small>` : "<small></small>"}
          <span class="price">${rupiah(p.harga)}</span>
        </div>
      </a>`
    )
    .join("");

  const body = `
  <header class="site-header"><div class="wrap nav">
    <a class="logo" href="#beranda">${esc(s.nama)}</a>
    <nav class="nav-links" aria-label="Navigasi utama"><a href="#koleksi">Katalog</a><a href="#tentang">Tentang</a><a href="#kontak">Kontak</a></nav>
    <div class="nav-right">
      <span class="sbadge" data-status hidden></span>
      <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Hubungi</a>
    </div>
  </div></header>

  <main>
    <section class="hero" id="beranda"><div class="wrap">
      <div class="hero-top">
        <div>
          <span class="eyebrow">${esc(s.kategori || "Karya & Fashion Lokal")}</span>
          <h1>${esc(s.tagline || s.nama)}</h1>
        </div>
        <div class="hero-aside">
          <p>${esc(s.deskripsi)}</p>
          <div class="hero-cta">
            <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Pesan via WhatsApp</a>
            <a class="btn alt" href="#koleksi">Lihat katalog</a>
            ${shareBtn(s)}
          </div>
        </div>
      </div>
      <div class="hero-art">${imgOr(s.heroImg, heroPlaceholder(s.nama, "Foto galeri utama"))}</div>
    </div></section>

    <section class="loka-sec" id="koleksi"><div class="wrap">
      <div class="shead">
        <div>
          <span class="eyebrow">Etalase Kurasi</span>
          <h2>Katalog produk</h2>
          <p>Pilih produk untuk langsung memesan atau bertanya ketersediaan stok.</p>
        </div>
        ${items.length ? searchBar("Cari produk...") : ""}
      </div>
      <div class="loka-grid">${gridHtml}</div>
    </div></section>

    <section id="tentang"><div class="wrap">
      <div class="about-box">
        <div class="about-pane">
          <span class="eyebrow">Cerita Brand</span>
          <h2>Tentang ${esc(s.nama)}</h2>
          <p>${esc(s.deskripsi)}</p>
          <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Tanya pesanan custom</a>
        </div>
        <div class="about-pane" id="kontak">${kontakDetails(s)}</div>
      </div>
    </div></section>
  </main>`;

  return doc(s, css, body, "Space+Grotesk:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700");
}

/* ============================================================
   3A. JASA — fallback (Jasa Pro memakai custom_html di DB)
   3B. BENGKEL SIGAP — Utilitarian Direct-Action Price List
   ============================================================ */
function tplJasa(s) {
  if (s.variant) return tplBengkelSigap(s);
  const css = `
  .nav{display:flex;align-items:center;gap:24px;padding-top:24px;padding-bottom:24px}
  .logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:17px}
  .logo i{width:32px;height:32px;border-radius:9px;background:var(--b);display:grid;place-items:center;color:#fff;font-style:normal;font-size:14px}
  .nav-links{display:flex;gap:26px;font-size:13px;font-weight:600;color:var(--muted);margin-left:auto;align-items:center}
  .hero{display:grid;grid-template-columns:1.1fr .9fr;gap:46px;padding-top:38px;padding-bottom:66px;align-items:center}
  .hero h1{font-size:48px;line-height:1.08;letter-spacing:-.035em;font-weight:800;margin-bottom:18px}
  .hero h1 u{text-decoration:none;color:var(--b);border-bottom:4px solid color-mix(in srgb,var(--b) 30%,transparent)}
  .hero p{color:var(--muted);font-size:15px;line-height:1.75;max-width:470px}
  .cta{display:flex;gap:12px;margin-top:30px;flex-wrap:wrap}
  .trust{display:flex;gap:26px;margin-top:36px;padding-top:26px;border-top:1px solid var(--line)}
  .trust div b{display:block;font-size:22px;font-weight:800}
  .trust div small{font-size:11.5px;color:var(--muted)}
  .side{background:#fff;border:1px solid var(--line);border-radius:26px;padding:30px;box-shadow:0 26px 54px rgba(15,23,42,.10)}
  .side h3{font-size:16px;margin-bottom:18px}
  .chk{display:flex;gap:10px;align-items:flex-start;padding:11px 0;border-bottom:1px dashed var(--line);font-size:13px;color:var(--muted)}
  .chk:last-of-type{border-bottom:0}
  .chk i{width:18px;height:18px;border-radius:999px;background:color-mix(in srgb,var(--b) 12%,#fff);color:var(--b);font-style:normal;font-size:11px;display:grid;place-items:center;flex:0 0 auto;font-weight:800}
  .side .btn{width:100%;justify-content:center;margin-top:20px}
  section{padding:72px 0}
  .shead{text-align:center;max-width:580px;margin:0 auto 44px}
  .shead h2{font-size:34px;letter-spacing:-.03em;margin-bottom:12px}
  .shead p{color:var(--muted);font-size:14.5px;line-height:1.7}
  .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
  .price-card{border:1px solid var(--line);border-radius:22px;padding:26px;background:#fff;display:flex;flex-direction:column}
  .price-card.hero-card{border-color:var(--b);box-shadow:0 20px 42px color-mix(in srgb,var(--b) 14%,transparent);position:relative}
  .price-card.hero-card::after{content:"Paling dipilih";position:absolute;top:-11px;left:26px;background:var(--b);color:#fff;font-size:10px;font-weight:800;letter-spacing:.08em;padding:5px 10px;border-radius:999px}
  .price-card h3{font-size:14px;color:var(--muted);font-weight:700;letter-spacing:.04em;text-transform:uppercase}
  .price-card .num{font-size:32px;font-weight:800;letter-spacing:-.03em;margin:12px 0 4px}
  .price-card .num small{font-size:12px;color:var(--muted);font-weight:600}
  .price-card ul{list-style:none;margin:18px 0 0;padding:0;display:flex;flex-direction:column;gap:9px}
  .price-card li{font-size:12.5px;color:var(--muted);display:flex;gap:8px}
  .price-card li b{color:var(--b)}
  .price-card .btn{margin-top:22px;justify-content:center}
  .contact{display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-top:34px}
  .contact span,.contact a{font-size:12px;font-weight:700;padding:9px 15px;border-radius:999px;background:#fff;border:1px solid var(--line);color:var(--muted)}
  .contact a.cwa{background:var(--b);color:#fff;border-color:transparent}
  .foot{border-top:1px solid var(--line);padding:24px 0;font-size:12px;color:var(--muted)}
  .fw{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
  @media(max-width:860px){.hero{grid-template-columns:1fr}.hero h1{font-size:34px}.cards{grid-template-columns:1fr}.nav-links{display:none}section{padding:50px 0}}
  @media(max-width:520px){.nav{flex-wrap:wrap;gap:10px}.hero h1{font-size:29px}.trust{flex-wrap:wrap;gap:16px}}
  .v2 .hero{grid-template-columns:1fr;text-align:center;padding-bottom:40px}
  .v2 .hero p{margin:0 auto}
  .v2 .cta,.v2 .trust{justify-content:center}
  .v2 .side{max-width:640px;margin:8px auto 0;text-align:left}
  .v2 section#layanan{background:transparent;border-color:transparent}`;

  const list = s.produk.filter((p) => p.nama);
  const body = `
  <div class="wrap nav">
    <div class="logo"><i>${esc(s.nama).charAt(0)}</i>${esc(s.nama)}</div>
    <div class="nav-links"><a href="#layanan">Layanan</a><a href="#harga">Harga</a><span class="sbadge" data-status hidden></span><a class="btn" style="padding:10px 18px;font-size:12.5px" href="${s.wa ? waLink(s.wa) : "#harga"}"${s.wa ? ' target="_blank" rel="noopener"' : ""}>Konsultasi gratis</a></div>
  </div>

  <div class="wrap hero">
    <div>
      <h1>${esc(s.tagline).replace(/(\S+)$/, "<u>$1</u>")}</h1>
      <p>${esc(s.deskripsi)}</p>
      <div class="cta">
        <a class="btn" href="${s.wa ? waLink(s.wa) : "#harga"}"${s.wa ? ' target="_blank" rel="noopener"' : ""}>Minta penawaran</a>
        <a class="btn alt" href="#layanan">Lihat layanan</a>
        ${shareBtn(s)}
      </div>
      <div class="trust">
        <div><b>120+</b><small>klien terbantu</small></div>
        <div><b>4.9</b><small>rating layanan</small></div>
        <div><b>${esc(s.jam || "Senin–Sabtu")}</b><small>jam operasional</small></div>
      </div>
    </div>
    <div class="side">
      <h3>Yang kamu dapat</h3>
      ${list
        .map((p) => `<div class="chk"><i>✓</i><span><b>${esc(p.nama)}</b><br>${esc(p.ket || "")}</span></div>`)
        .join("")}
      <a class="btn" href="${s.wa ? waLink(s.wa) : "#harga"}"${s.wa ? ' target="_blank" rel="noopener"' : ""}>Hubungi kami</a>
    </div>
  </div>

  <section id="layanan" style="background:#fff;border-top:1px solid var(--line);border-bottom:1px solid var(--line)"><div class="wrap">
    <div class="shead"><h2>Layanan &amp; paket harga</h2><p>Pilih paket sesuai kebutuhan. Harga transparan, tanpa biaya tersembunyi.</p></div>
    ${list.length ? searchBar("Cari layanan...") : ""}
    <div class="cards">${list
      .map(
        (p, i) => `<a class="price-card ${i === 1 ? "hero-card" : ""}" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#harga"}"${s.wa ? ' target="_blank" rel="noopener"' : ""}>
        ${prodThumb(p, "pthumb")}
        <h3>${esc(p.nama)}</h3>
        <div class="num">${rupiah(p.harga)} <small>/ paket</small></div>
        <ul>${(p.ket || "Pengerjaan cepat|Revisi 2x|Support 30 hari")
          .split("|")
          .map((x) => `<li><b>✓</b>${esc(x)}</li>`)
          .join("")}</ul>
        <span class="btn ${i === 1 ? "" : "alt"}">Ambil paket</span>
      </a>`
      )
      .join("")}</div>
  </div></section>

  <section id="harga"><div class="wrap">
    ${kontakBar(s)}
  </div></section>`;

  return doc(s, css, body);
}

function tplBengkelSigap(s) {
  const list = (Array.isArray(s.produk) ? s.produk : []).filter((p) => p && p.nama);
  const target = s.wa ? ' target="_blank" rel="noopener"' : "";

  const css = `
  :root{--ink:#0f172a;--muted:#475569;--bg:#eef2f6;--surface:#ffffff;--line:#dde3ec;--display:"Space Grotesk",system-ui,sans-serif}
  body{background:var(--bg);color:var(--ink)}
  .btn{border-radius:10px;padding:11px 19px;font-size:13px;font-weight:700}

  .util-bar{background:#0f172a;color:rgba(248,250,252,.82);font-size:12px;padding:9px 0}
  .util-inner{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
  .util-meta{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
  .util-bar .sbadge.is-open{background:rgba(34,197,94,.2);color:#86efac}
  .util-bar .sbadge.is-closed{background:rgba(148,163,184,.2);color:#cbd5e1}

  .site-header{position:sticky;top:0;z-index:30;background:var(--surface);border-bottom:1px solid var(--line)}
  .nav{min-height:66px;display:flex;align-items:center;justify-content:space-between;gap:18px}
  .logo{display:inline-flex;align-items:center;gap:10px;font-family:var(--display);font-size:18.5px;font-weight:700;letter-spacing:-.02em}
  .logo i{width:32px;height:32px;border-radius:8px;background:var(--b);color:#fff;font-style:normal;display:grid;place-items:center;font-size:15px}
  .nav-links{display:flex;gap:24px;font-size:13px;font-weight:600;color:var(--muted)}
  .nav-links a:hover{color:var(--b)}
  .nav-right .btn{padding:8px 15px;font-size:12.5px}

  /* INDUSTRIAL BOARD: LEFT DARK ACTION HERO + RIGHT LIVE PRICE BOARD ABOVE THE FOLD */
  .board-sec{padding:32px 0 64px}
  .board-grid{display:grid;grid-template-columns:410px minmax(0,1fr);gap:24px;align-items:start}

  .board-left{display:flex;flex-direction:column;gap:18px}
  .dark-hero{background:linear-gradient(155deg,#0f172a 0%,color-mix(in srgb,var(--b) 44%,#0f172a) 100%);color:#f8fafc;border-radius:20px;padding:30px 28px;box-shadow:0 20px 44px rgba(15,23,42,.16)}
  .eyebrow{display:inline-flex;align-items:center;padding:5px 11px;border-radius:6px;background:rgba(255,255,255,.12);color:#fff;font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin-bottom:14px}
  .dark-hero h1{font-family:var(--display);font-size:clamp(28px,3vw,36px);font-weight:700;line-height:1.12;letter-spacing:-.03em;color:#fff;margin-bottom:12px}
  .dark-hero h1 em{font-style:normal;color:color-mix(in srgb,var(--b) 55%,#99f6e4)}
  .dark-hero p{color:rgba(248,250,252,.8);font-size:14px;line-height:1.7}
  .dark-hero .hero-cta{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}
  .dark-hero .btn.alt{background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.24)}
  .dark-hero .btn.alt:hover{background:#fff;color:#0f172a;border-color:#fff}

  .hero-art{position:relative;aspect-ratio:16/10;min-height:200px;border-radius:16px;overflow:hidden;border:1px solid var(--line);background:linear-gradient(145deg,#1e293b,color-mix(in srgb,var(--b) 52%,#0f172a))}
  .hero-art img{width:100%;height:100%;object-fit:cover}
  .hero-art .ph{color:#f8fafc}
  .hero-art .ph::before{content:"";position:absolute;inset:14px;border:1.5px dashed rgba(255,255,255,.26);border-radius:10px;pointer-events:none}
  .hero-art .hero-initial{font-family:var(--display);font-size:48px;font-weight:700}

  .board-right{background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:28px;box-shadow:0 12px 32px rgba(15,23,42,.05)}
  .shead{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid var(--line)}
  .shead h2{font-family:var(--display);font-size:24px;font-weight:700;letter-spacing:-.02em}
  .shead p{color:var(--muted);font-size:13px;margin-top:4px}
  .cari{width:min(260px,100%)}
  .cari input{height:38px;border-radius:9px;background:var(--bg)}

  .sigap-list{display:flex;flex-direction:column;gap:10px}
  .sigap-row{display:grid;grid-template-columns:56px minmax(0,1fr) auto;gap:14px;align-items:center;padding:14px 16px;background:var(--bg);border:1px solid var(--line);border-radius:13px;transition:border-color .16s ease,background .16s ease}
  .sigap-row:hover{border-color:var(--b);background:#fff}
  .sigap-row .pmini{width:56px;height:56px;border-radius:10px;font-family:var(--display);font-size:19px}
  .sigap-info h3{font-family:var(--display);font-size:16.5px;font-weight:700;color:var(--ink);line-height:1.25}
  .sigap-row:hover .sigap-info h3{color:var(--b)}
  .sigap-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
  .sigap-tags span{font-size:11.5px;color:var(--muted);background:var(--surface);border:1px solid var(--line);border-radius:5px;padding:2px 8px;line-height:1.4}
  .sigap-action{display:flex;align-items:center;gap:12px}
  .sigap-action .price{font-family:var(--display);font-size:17.5px;font-weight:700;color:var(--b);white-space:nowrap}
  .sigap-btn{display:inline-flex;align-items:center;padding:8px 13px;border-radius:8px;background:color-mix(in srgb,var(--b) 12%,#fff);color:var(--b);font-size:12px;font-weight:700;white-space:nowrap;transition:background .16s ease,color .16s ease}
  .sigap-row:hover .sigap-btn{background:var(--b);color:#fff}

  .detail-list{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:4px 20px}
  .detail-row{display:grid;grid-template-columns:104px minmax(0,1fr);gap:12px;padding:13px 0;border-bottom:1px solid var(--line);font-size:13px;align-items:baseline}
  .detail-row:last-child{border-bottom:0}
  .detail-row>:first-child{font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
  .detail-row>:last-child{color:var(--ink);font-weight:600;overflow-wrap:anywhere}
  .detail-row a{color:var(--b);font-weight:700}
  .detail-row a:hover{text-decoration:underline}

  .foot{background:#0f172a;color:rgba(248,250,252,.72);padding:26px 0;font-size:12px}
  .foot b{color:#fff}

  @media(max-width:980px){.board-grid{grid-template-columns:minmax(0,1fr)}.nav-links{display:none}}
  @media(max-width:600px){.util-bar{font-size:11px;padding:8px 0}.util-meta{gap:6px 12px}.dark-hero{padding:22px 20px}.board-right{padding:18px 16px}.sigap-row{grid-template-columns:48px minmax(0,1fr);gap:12px;padding:12px 14px}.sigap-action{grid-column:1/-1;justify-content:space-between;padding-top:8px;border-top:1px dashed var(--line)}.sigap-row .pmini{width:48px;height:48px}.detail-list{padding:4px 16px}.detail-row{grid-template-columns:minmax(0,1fr);gap:3px}}`;

  const rowsHtml = list
    .map((p) => {
      const chips = String(p.ket || "")
        .split("|")
        .map((x) => x.trim())
        .filter(Boolean);
      return `<a class="sigap-row" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "pmini")}
        <div class="sigap-info">
          <h3>${esc(p.nama)}</h3>
          ${chips.length ? `<div class="sigap-tags">${chips.map((c) => `<span>${esc(c)}</span>`).join("")}</div>` : ""}
        </div>
        <div class="sigap-action">
          <span class="price">${rupiah(p.harga)}</span>
          <span class="sigap-btn">Pesan WA →</span>
        </div>
      </a>`;
    })
    .join("");

  const body = `
  <div class="util-bar"><div class="wrap util-inner">
    <div class="util-meta">
      <span class="sbadge" data-status hidden></span>
      ${s.jam ? `<span>${esc(s.jam)}</span>` : ""}
      ${s.alamat ? `<span>${esc(s.alamat)}</span>` : ""}
    </div>
    ${s.wa ? `<a href="${waLink(s.wa)}" target="_blank" rel="noopener" style="font-weight:700;color:#fff">WhatsApp: ${esc(s.wa)}</a>` : ""}
  </div></div>

  <header class="site-header"><div class="wrap nav">
    <a class="logo" href="#beranda"><i>${esc(String(s.nama || "B").charAt(0).toUpperCase())}</i><span>${esc(s.nama)}</span></a>
    <nav class="nav-links" aria-label="Navigasi utama"><a href="#layanan">Daftar Harga</a><a href="#kontak">Kontak &amp; Lokasi</a></nav>
    <div class="nav-right"><a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Booking WA</a></div>
  </div></header>

  <main>
    <section class="board-sec" id="beranda"><div class="wrap board-grid">
      <div class="board-left">
        <div class="dark-hero">
          <span class="eyebrow">${esc(s.kategori || "Layanan Cepat")}</span>
          <h1>${emphasizeLast(s.tagline || s.nama, "em")}</h1>
          <p>${esc(s.deskripsi)}</p>
          <div class="hero-cta">
            <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Hubungi WA</a>
            ${shareBtn(s)}
          </div>
        </div>
        <div class="hero-art">${imgOr(s.heroImg, heroPlaceholder(s.nama, "Foto bengkel / layanan"))}</div>
        <div id="kontak">${kontakDetails(s)}</div>
      </div>

      <div class="board-right" id="layanan">
        <div class="shead">
          <div>
            <h2>Daftar layanan &amp; harga</h2>
            <p>Klik layanan untuk langsung menanyakan jadwal via WhatsApp.</p>
          </div>
          ${list.length ? searchBar("Cari layanan...") : ""}
        </div>
        <div class="sigap-list">${rowsHtml}</div>
      </div>
    </div></section>
  </main>`;

  return doc(s, css, body, "Space+Grotesk:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700");
}

/* ============================================================
   4A. TOKO KELONTONG — E-Commerce Header Search + 4-Col Shop Above Fold
   4B. SEMBAKO JAYA — Sticky Forest Sidebar + Wholesale Price Ledger
   ============================================================ */
function tplToko(s) {
  if (s.variant) return tplSembakoJaya(s);
  const items = (Array.isArray(s.produk) ? s.produk : []).filter((p) => p && p.nama);
  const target = s.wa ? ' target="_blank" rel="noopener"' : "";

  const css = `
  :root{--ink:#0f172a;--muted:#475569;--bg:#f8fafc;--surface:#ffffff;--line:#e2e8f0}
  body{background:var(--bg);color:var(--ink)}
  .btn{border-radius:10px;padding:10px 18px;font-size:13px;font-weight:700}

  /* E-COMMERCE TOPBAR WITH EMBEDDED SEARCH */
  .site-header{position:sticky;top:0;z-index:30;background:var(--surface);border-bottom:1px solid var(--line)}
  .nav{min-height:70px;display:grid;grid-template-columns:auto minmax(200px,460px) auto;align-items:center;gap:20px;padding-top:8px;padding-bottom:8px}
  .logo{font-weight:800;font-size:19px;letter-spacing:-.025em;white-space:nowrap}
  .logo span{color:var(--b)}
  .nav-search .cari{width:100%}
  .nav-search .cari input{height:40px;border-radius:10px;background:var(--bg)}
  .nav-search .cari-empty{display:none!important}
  .nav-right{display:flex;align-items:center;gap:10px;justify-content:flex-end}

  /* SLIM STOREFRONT BANNER SO 4-COL CATALOG STARTS ABOVE THE FOLD */
  .banner-sec{padding:24px 0 18px}
  .shop-banner{display:grid;grid-template-columns:1.25fr .75fr;gap:28px;align-items:center;border-radius:20px;overflow:hidden;background:linear-gradient(125deg,color-mix(in srgb,var(--b) 90%,#0f172a),color-mix(in srgb,var(--b) 55%,#0f172a));color:#fff;padding:28px 34px;box-shadow:0 14px 32px color-mix(in srgb,var(--b) 20%,transparent)}
  .eyebrow{display:inline-block;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.18);font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin-bottom:10px}
  .shop-banner h1{font-size:clamp(24px,3vw,34px);font-weight:800;line-height:1.15;letter-spacing:-.025em;margin-bottom:8px}
  .shop-banner p{color:rgba(255,255,255,.86);font-size:13.5px;line-height:1.65;max-width:520px}
  .banner-cta{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
  .shop-banner .btn{background:#fff;color:#0f172a;box-shadow:none}
  .shop-banner .btn.alt{background:rgba(255,255,255,.14);color:#fff;border-color:rgba(255,255,255,.3)}
  .shop-banner .btn.alt:hover{background:#fff;color:#0f172a}
  .hero-art{position:relative;aspect-ratio:16/9;min-height:160px;border-radius:14px;overflow:hidden;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22)}
  .hero-art img{width:100%;height:100%;object-fit:cover}
  .hero-art .ph{color:#fff}
  .hero-art .hero-initial{font-size:48px;font-weight:800}

  section{padding:18px 0 56px;scroll-margin-top:78px}
  .shead{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:18px}
  .shead h2{font-size:22px;font-weight:800;letter-spacing:-.02em}
  .shead small{color:var(--muted);font-size:13px}

  .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
  .card{background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column;transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}
  .card:hover{transform:translateY(-3px);border-color:var(--b);box-shadow:0 14px 28px rgba(15,23,42,.08)}
  .card .cb{aspect-ratio:1/1;background:linear-gradient(150deg,color-mix(in srgb,var(--b) 8%,#f8fafc),color-mix(in srgb,var(--b) 15%,#e2e8f0));display:grid;place-items:center;overflow:hidden}
  .card .cb img{width:100%;height:100%;object-fit:cover;transition:transform .35s ease}
  .card:hover .cb img{transform:scale(1.04)}
  .card .pthumb-monogram{width:52px;height:52px;border-radius:12px;background:#fff;border:1px solid var(--line);color:var(--b);font-size:20px;font-weight:800}
  .card .ci{padding:13px 14px 15px;display:flex;flex-direction:column;flex:1}
  .card b{font-size:14.5px;font-weight:700;line-height:1.35;color:var(--ink)}
  .card:hover b{color:var(--b)}
  .card small{display:block;color:var(--muted);font-size:12px;line-height:1.5;margin-top:4px;flex:1}
  .card-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid var(--line)}
  .card .price{font-size:14.5px;font-weight:800;color:var(--b)}
  .card-cta{font-size:11.5px;font-weight:700;color:var(--b);background:color-mix(in srgb,var(--b) 10%,#fff);padding:4px 9px;border-radius:7px}
  .card:hover .card-cta{background:var(--b);color:#fff}

  .info-card{display:grid;grid-template-columns:.88fr 1.12fr;gap:32px;background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:30px;align-items:start}
  .info-card h2{font-size:23px;font-weight:800;letter-spacing:-.02em;margin-bottom:8px}
  .info-card p{color:var(--muted);font-size:13.5px;line-height:1.75;margin-bottom:18px}
  .detail-list{border-top:1px solid var(--line)}
  .detail-row{display:grid;grid-template-columns:115px minmax(0,1fr);gap:12px;padding:13px 0;border-bottom:1px solid var(--line);font-size:13px;align-items:baseline}
  .detail-row:last-child{border-bottom:0}
  .detail-row>:first-child{font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
  .detail-row>:last-child{color:var(--ink);font-weight:600;overflow-wrap:anywhere}
  .detail-row a{color:var(--b);font-weight:700}
  .detail-row a:hover{text-decoration:underline}

  .foot{background:#0f172a;color:rgba(248,250,252,.72);padding:26px 0;font-size:12px}
  .foot b{color:#fff}

  @media(max-width:960px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.shop-banner,.info-card{grid-template-columns:minmax(0,1fr)}.nav{grid-template-columns:minmax(0,1fr) auto}.nav-search{grid-column:1/-1;order:3}}
  @media(max-width:520px){.shop-banner{padding:20px 18px}.info-card{padding:20px 18px;gap:22px}.card-foot{flex-direction:column;align-items:flex-start;gap:6px}.detail-row{grid-template-columns:minmax(0,1fr);gap:3px}.nav-right .sbadge{display:none!important}}
  @media(max-width:380px){.grid{grid-template-columns:minmax(0,1fr)}}`;

  const cardsHtml = items
    .map(
      (p) => `<a class="card" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "cb pthumb")}
        <div class="ci">
          <b>${esc(p.nama)}</b>
          ${p.ket ? `<small>${esc(p.ket)}</small>` : "<small></small>"}
          <div class="card-foot"><span class="price">${rupiah(p.harga)}</span><span class="card-cta">Pesan WA</span></div>
        </div>
      </a>`
    )
    .join("");

  const body = `
  <header class="site-header"><div class="wrap nav">
    <a class="logo" href="#beranda">${brandSplit(s.nama)}</a>
    <div class="nav-search">${items.length ? searchBar("Cari barang kebutuhan harian...") : ""}</div>
    <div class="nav-right">
      <span class="sbadge" data-status hidden></span>
      <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Pesan WA</a>
    </div>
  </div></header>

  <main>
    <div class="banner-sec" id="beranda"><div class="wrap">
      <div class="shop-banner">
        <div>
          <span class="eyebrow">${esc(s.kategori || "Toko Kebutuhan Harian")}</span>
          <h1>${esc(s.tagline || s.nama)}</h1>
          <p>${esc(s.deskripsi)}</p>
          <div class="banner-cta">
            <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Order lewat WhatsApp</a>
            <a class="btn alt" href="#info">Info &amp; lokasi toko</a>
            ${shareBtn(s)}
          </div>
        </div>
        <div class="hero-art">${imgOr(s.heroImg, heroPlaceholder(s.nama, "Foto toko"))}</div>
      </div>
    </div></div>

    <section id="katalog"><div class="wrap">
      <div class="shead">
        <h2>Etalase produk</h2>
        <small>Klik produk untuk langsung pesan via WhatsApp</small>
      </div>
      <p class="cari-empty" data-cari-empty hidden>Produk tidak ditemukan. Coba kata kunci lain.</p>
      <div class="grid">${cardsHtml}</div>
    </div></section>

    <section id="info" style="padding-top:0"><div class="wrap">
      <div class="info-card" id="kontak">
        <div>
          <h2>Tentang ${esc(s.nama)}</h2>
          <p>${esc(s.deskripsi)}</p>
          <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Hubungi toko via WA</a>
        </div>
        ${kontakDetails(s)}
      </div>
    </div></section>
  </main>`;

  return doc(s, css, body, "Plus+Jakarta+Sans:wght@400;500;600;700;800");
}

function tplSembakoJaya(s) {
  const items = (Array.isArray(s.produk) ? s.produk : []).filter((p) => p && p.nama);
  const target = s.wa ? ' target="_blank" rel="noopener"' : "";

  const css = `
  :root{--ink:#12241a;--muted:#4a5e52;--bg:#f3f7f4;--surface:#ffffff;--forest:#143322;--line:#d8e5dc}
  body{background:var(--bg);color:var(--ink)}
  .btn{border-radius:10px;padding:11px 18px;font-size:13px;font-weight:700}

  /* 2-COLUMN STICKY FOREST SIDEBAR + RIGHT PRICE SHEET LEDGER */
  .shell{display:grid;grid-template-columns:360px minmax(0,1fr);min-height:calc(100vh - 76px)}
  .sidebar{background:var(--forest);color:#ecf5ef;padding:34px 28px;display:flex;flex-direction:column;gap:22px}
  .sb-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .logo{font-weight:800;font-size:21px;letter-spacing:-.025em;color:#fff}
  .logo span{color:color-mix(in srgb,var(--b) 55%,#86efac)}
  .sidebar .sbadge.is-open{background:rgba(74,222,128,.2);color:#bbf7d0}
  .sidebar .sbadge.is-closed{background:rgba(255,255,255,.14);color:rgba(255,255,255,.8)}

  .hero-art{position:relative;aspect-ratio:16/10;border-radius:14px;overflow:hidden;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16)}
  .hero-art img{width:100%;height:100%;object-fit:cover}
  .hero-art .ph{color:#ecf5ef}
  .hero-art .hero-initial{font-size:48px;font-weight:800}

  .sb-eyebrow{font-size:10.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#86efac;margin-bottom:8px;display:block}
  .sidebar h1{font-size:26px;font-weight:800;line-height:1.18;letter-spacing:-.025em;color:#fff;margin-bottom:10px}
  .sidebar p{color:rgba(236,245,239,.8);font-size:13.5px;line-height:1.7}
  .sb-cta{display:flex;flex-direction:column;gap:9px}
  .sb-cta .btn{width:100%;justify-content:center}
  .sb-cta .btn.alt{background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.22)}
  .sb-cta .btn.alt:hover{background:#fff;color:var(--forest);border-color:#fff}

  .sidebar .detail-list{border-top:1px solid rgba(255,255,255,.14);padding-top:4px}
  .sidebar .detail-row{display:flex;flex-direction:column;gap:3px;padding:11px 0;border-bottom:1px solid rgba(255,255,255,.12);font-size:12.5px}
  .sidebar .detail-row:last-child{border-bottom:0}
  .sidebar .detail-row>:first-child{font-size:10px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:rgba(236,245,239,.56)}
  .sidebar .detail-row>:last-child{color:#fff;font-weight:500;overflow-wrap:anywhere}
  .sidebar .detail-row a{color:#86efac;font-weight:600}
  .sidebar .detail-row a:hover{text-decoration:underline}

  .ledger-main{padding:36px clamp(20px,4vw,48px) 64px}
  .ledger-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap;margin-bottom:24px;padding-bottom:18px;border-bottom:1px solid var(--line)}
  .ledger-head h2{font-size:clamp(24px,3vw,32px);font-weight:800;letter-spacing:-.025em}
  .ledger-head p{color:var(--muted);font-size:13.5px;margin-top:4px}
  .cari{width:min(340px,100%)}
  .cari input{border-radius:10px;border-color:var(--line)}

  .ledger{display:flex;flex-direction:column;gap:10px}
  .ledger-row{display:grid;grid-template-columns:56px minmax(0,1fr) auto;gap:16px;align-items:center;padding:14px 18px;background:var(--surface);border:1px solid var(--line);border-radius:14px;transition:border-color .15s ease,box-shadow .15s ease}
  .ledger-row:hover{border-color:var(--b);box-shadow:0 8px 22px rgba(18,36,26,.06)}
  .ledger-row .pmini{width:56px;height:56px;border-radius:11px;font-size:19px}
  .ledger-info b{display:block;font-size:15.5px;font-weight:700;color:var(--ink);line-height:1.3}
  .ledger-row:hover .ledger-info b{color:var(--b)}
  .ledger-info small{display:block;color:var(--muted);font-size:12.5px;margin-top:3px;line-height:1.45}
  .ledger-right{display:flex;align-items:center;gap:14px}
  .ledger-right .price{font-size:16px;font-weight:800;color:var(--b);white-space:nowrap}
  .ledger-right em{font-style:normal;font-size:12px;font-weight:700;padding:7px 12px;border-radius:8px;background:color-mix(in srgb,var(--b) 10%,#fff);color:var(--b);white-space:nowrap;transition:background .15s ease,color .15s ease}
  .ledger-row:hover .ledger-right em{background:var(--b);color:#fff}

  .foot{background:#0c2015;color:rgba(236,245,239,.72);padding:24px 0;font-size:12px}
  .foot b{color:#fff}

  @media(max-width:960px){.shell{grid-template-columns:minmax(0,1fr)}.sidebar{padding:24px 18px;gap:18px}.ledger-main{padding:26px 18px 48px}}
  @media(max-width:560px){.ledger-row{grid-template-columns:48px minmax(0,1fr);gap:12px;padding:12px 14px}.ledger-right{grid-column:1/-1;justify-content:space-between;padding-top:8px;border-top:1px dashed var(--line)}.ledger-row .pmini{width:48px;height:48px}}`;

  const ledgerHtml = items
    .map(
      (p) => `<a class="ledger-row" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "pmini")}
        <div class="ledger-info"><b>${esc(p.nama)}</b>${p.ket ? `<small>${esc(p.ket)}</small>` : ""}</div>
        <div class="ledger-right"><span class="price">${rupiah(p.harga)}</span><em>Pesan →</em></div>
      </a>`
    )
    .join("");

  const body = `
  <div class="shell" id="beranda">
    <aside class="sidebar">
      <div class="sb-top">
        <a class="logo" href="#beranda">${brandSplit(s.nama)}</a>
        <span class="sbadge" data-status hidden></span>
      </div>

      <div class="hero-art">${imgOr(s.heroImg, heroPlaceholder(s.nama, "Foto toko / stok"))}</div>

      <div>
        <span class="sb-eyebrow">${esc(s.kategori || "Agen Sembako & Grosir")}</span>
        <h1>${esc(s.tagline || s.nama)}</h1>
        <p>${esc(s.deskripsi)}</p>
      </div>

      <div class="sb-cta">
        <a class="btn" href="${s.wa ? waLink(s.wa) : "#kontak"}"${target}>Kirim Daftar Belanja ke WA</a>
        ${shareBtn(s)}
      </div>

      <div id="kontak">${kontakDetails(s)}</div>
    </aside>

    <main class="ledger-main" id="katalog">
      <div class="ledger-head">
        <div>
          <h2>Daftar harga harian</h2>
          <p>Pilih bahan pokok untuk langsung memesan eceran maupun grosir lewat WhatsApp.</p>
        </div>
        ${items.length ? searchBar("Cari beras, minyak, gula...") : ""}
      </div>
      <div class="ledger">${ledgerHtml}</div>
    </main>
  </div>`;

  return doc(s, css, body, "Plus+Jakarta+Sans:wght@400;500;600;700;800");
}

/* ============================================================
   DAFTAR TEMPLATE
   ============================================================ */
const TEMPLATE_RENDERERS = {
  warung: tplWarung,
  butik: tplButik,
  jasa: tplJasa,
  toko: tplToko,
};

const TEMPLATE_PLACEHOLDERS = [
  "{{nama}}",
  "{{tagline}}",
  "{{kategori}}",
  "{{deskripsi}}",
  "{{brand}}",
  "{{hero_html}}",
  "{{produk_html}}",
  "{{kontak_html}}",
  "{{share_html}}",
  "{{wa_url}}",
  "{{jam}}",
  "{{alamat}}",
];

function renderProdukByLayout(layout, s) {
  const list = (Array.isArray(s.produk) ? s.produk : []).filter((p) => p && p.nama);
  const target = s.wa ? ' target="_blank" rel="noopener"' : "";

  if (layout === "warung" && s.variant) {
    return list
      .map(
        (p) => `<a class="bunda-card" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "pthumb")}
        <div class="bunda-body">
          <h3>${esc(p.nama)}</h3>
          ${p.ket ? `<p>${esc(p.ket)}</p>` : "<p></p>"}
          <div class="bunda-foot"><span class="price">${rupiah(p.harga)}</span><em>Pesan WA →</em></div>
        </div>
      </a>`
      )
      .join("");
  }
  if (layout === "warung") {
    return list
      .map(
        (p) => `<a class="prod" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "pmini")}
        <div class="prod-info"><b>${esc(p.nama)}</b>${p.ket ? `<small>${esc(p.ket)}</small>` : ""}</div>
        <div class="prod-price"><span class="price">${rupiah(p.harga)}</span><em>Pesan ↗</em></div>
      </a>`
      )
      .join("");
  }
  if (layout === "butik" && s.variant) {
    return list
      .map(
        (p) => `<a class="loka-item" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "pthumb")}
        <div class="loka-meta">
          <b>${esc(p.nama)}</b>
          ${p.ket ? `<small>${esc(p.ket)}</small>` : "<small></small>"}
          <span class="price">${rupiah(p.harga)}</span>
        </div>
      </a>`
      )
      .join("");
  }
  if (layout === "butik") {
    return list
      .map(
        (p) => `<a class="item" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "ph-box pthumb")}
        <div class="ib">
          <div class="item-row"><b>${esc(p.nama)}</b><span class="price">${rupiah(p.harga)}</span></div>
          ${p.ket ? `<small>${esc(p.ket)}</small>` : ""}
        </div>
      </a>`
      )
      .join("");
  }
  if (layout === "jasa" && s.variant) {
    return list
      .map((p) => {
        const chips = String(p.ket || "")
          .split("|")
          .map((x) => x.trim())
          .filter(Boolean);
        return `<a class="sigap-row" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
          ${prodThumb(p, "pmini")}
          <div class="sigap-info">
            <h3>${esc(p.nama)}</h3>
            ${chips.length ? `<div class="sigap-tags">${chips.map((c) => `<span>${esc(c)}</span>`).join("")}</div>` : ""}
          </div>
          <div class="sigap-action">
            <span class="price">${rupiah(p.harga)}</span>
            <span class="sigap-btn">Pesan WA →</span>
          </div>
        </a>`;
      })
      .join("");
  }
  if (layout === "jasa") {
    return list
      .map(
        (p, i) => `<a class="price-card ${i === 1 ? "hero-card" : ""}" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#harga"}"${target}>
        ${prodThumb(p, "pthumb")}
        <h3>${esc(p.nama)}</h3>
        <div class="num">${rupiah(p.harga)} <small>/ paket</small></div>
        <ul>${(p.ket || "Pengerjaan cepat|Revisi 2x|Support 30 hari")
          .split("|")
          .map((x) => `<li><b>✓</b>${esc(x)}</li>`)
          .join("")}</ul>
        <span class="btn ${i === 1 ? "" : "alt"}">Ambil paket</span>
      </a>`
      )
      .join("");
  }
  if (layout === "toko" && s.variant) {
    return list
      .map(
        (p) => `<a class="ledger-row" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "pmini")}
        <div class="ledger-info"><b>${esc(p.nama)}</b>${p.ket ? `<small>${esc(p.ket)}</small>` : ""}</div>
        <div class="ledger-right"><span class="price">${rupiah(p.harga)}</span><em>Pesan →</em></div>
      </a>`
      )
      .join("");
  }
  if (layout === "toko") {
    return list
      .map(
        (p) => `<a class="card" data-prod data-nama="${esc(p.nama)}" href="${s.wa ? orderLink(s, p) : "#kontak"}"${target}>
        ${prodThumb(p, "cb pthumb")}
        <div class="ci">
          <b>${esc(p.nama)}</b>
          ${p.ket ? `<small>${esc(p.ket)}</small>` : "<small></small>"}
          <div class="card-foot"><span class="price">${rupiah(p.harga)}</span><span class="card-cta">Pesan WA</span></div>
        </div>
      </a>`
      )
      .join("");
  }
  return produkList({ ...s, produk: list });
}

function isSafeImg(url) {
  return typeof url === "string" && /^(https?:\/\/|\/storage\/|data:image\/)/.test(url.trim());
}

function findProductContainerInDoc(docObj) {
  const selectors = ".menu-grid, .menu, .bunda-grid, .cards, .grid, .cat, .loka-grid, .sigap-list, .ledger, .products, .catalog, .product-list, .layanan-grid";
  const candidates = docObj.querySelectorAll(selectors);
  for (const el of candidates) {
    if (el.children.length > 0 && el.querySelector(".price, .num, h3, h4")) {
      return el;
    }
  }
  const all = docObj.querySelectorAll("div, ul");
  for (const el of all) {
    if (el.children.length < 2) continue;
    const first = el.children[0];
    if (first.querySelector("h3, h4, b") && first.querySelector(".price, .num")) {
      return el;
    }
  }
  return null;
}

function detectBrandCssVar(docObj) {
  let cssText = "";
  docObj.querySelectorAll("style").forEach((st) => {
    cssText += "\n" + (st.textContent || "");
  });
  const explicitMatch = cssText.match(/(--(?:b|brand|primary|accent))\s*:/i);
  if (explicitMatch) return explicitMatch[1];

  const ctaRule = cssText.match(/(?:\.nav-cta|\.button|\.btn|\.price)[^{]*\{[^}]*var\((--[a-zA-Z0-9_-]+)\)/i);
  if (ctaRule) return ctaRule[1];

  return null;
}

function extractCustomHtmlDefaults(tpl) {
  if (!tpl || typeof tpl.custom_html !== "string" || !tpl.custom_html.trim()) return null;
  if (typeof DOMParser === "undefined") return null;
  const raw = tpl.custom_html;
  if (/\{\{\s*(?:nama|tagline|produk_html)\s*\}\}/i.test(raw)) return null;

  try {
    const parser = new DOMParser();
    const docObj = parser.parseFromString(raw, "text/html");
    const hero = docObj.querySelector(".hero, section.hero, [class*='hero']") || docObj.querySelector("main section") || docObj.body;
    const brandEl = docObj.querySelector("header .brand, header .logo, .brand, .logo");
    const h1 = docObj.querySelector("h1");
    const eyebrow = hero?.querySelector(".eyebrow, .badge, .tagline");
    const descEl = hero?.querySelector(".hero-copy, .lead, p");

    const extracted = {};
    const normKey = (str) => String(str || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const rawBrand = brandEl?.textContent?.replace(/\s+/g, " ").trim().replace(/\.$/, "") || "";
    const titleBrand = (docObj.title || "").split(/\s*[-–—|]\s*/)[0]?.trim() || "";
    const tplName = String(tpl.name || "").trim();

    let nama = rawBrand;
    if (titleBrand && (!rawBrand || normKey(titleBrand) === normKey(rawBrand))) {
      nama = titleBrand;
    } else if (tplName && rawBrand && normKey(tplName) === normKey(rawBrand)) {
      nama = tplName;
    } else if (!nama && titleBrand) {
      nama = titleBrand;
    }
    if (nama) extracted.nama = nama;

    const tagline = h1?.textContent?.replace(/\s+/g, " ").trim();
    if (tagline) extracted.tagline = tagline;
    const kategori = eyebrow?.textContent?.replace(/\s+/g, " ").trim();
    if (kategori) extracted.kategori = kategori;
    const deskripsi = descEl?.textContent?.replace(/\s+/g, " ").trim();
    if (deskripsi) extracted.deskripsi = deskripsi;

    docObj.querySelectorAll(".detail-row, .info-row, .contact-row").forEach((row) => {
      const cells = row.children;
      if (cells.length < 2) return;
      const label = (cells[0].textContent || "").trim().toLowerCase();
      const val = (cells[1].textContent || "").replace(/\s+/g, " ").trim();
      if (!val) return;
      if (/alamat|lokasi/.test(label) && !extracted.alamat) extracted.alamat = val;
      else if (/jam|buka|operasional/.test(label) && !extracted.jam) extracted.jam = val;
      else if (/whatsapp|\bwa\b|telepon|hp/.test(label) && !extracted.wa) extracted.wa = val;
      else {
        SOCIAL_META.forEach((m) => {
          if (m.labelRe.test(label) && !extracted[m.key]) {
            extracted[m.key] = cleanSocialHandle(val);
          }
        });
      }
    });

    SOCIAL_META.forEach((m) => {
      if (extracted[m.key]) return;
      const anchor = docObj.querySelector(`a[href*="${m.host}"]`);
      const href = anchor?.getAttribute("href") || "";
      if (href) {
        const handle = cleanSocialHandle(href);
        if (handle) extracted[m.key] = handle;
      }
    });

    if (!extracted.wa) {
      const waAnchor = docObj.querySelector('a[href*="wa.me/"]');
      const waMatch = waAnchor?.getAttribute("href")?.match(/wa\.me\/(\d+)/i);
      if (waMatch) extracted.wa = waMatch[1].replace(/^62/, "0");
    }

    const prodContainer = findProductContainerInDoc(docObj);
    if (prodContainer) {
      const items = [...prodContainer.children]
        .map((card) => {
          const itemNama = (card.querySelector("h3, h4, b")?.textContent || "").replace(/\s+/g, " ").trim();
          const itemKet = (card.querySelector("p, small")?.textContent || "").replace(/\s+/g, " ").trim();
          const rawHarga = (card.querySelector(".price, .num")?.textContent || "").replace(/[^\d]/g, "");
          return itemNama ? { nama: itemNama, harga: rawHarga, ket: itemKet } : null;
        })
        .filter(Boolean);
      if (items.length) extracted.produk = items;
    }

    return Object.keys(extracted).length ? extracted : null;
  } catch {
    return null;
  }
}

function applyHeroImageToDoc(docObj, hero, s) {
  const nama = String(s.nama || "").trim();
  const heroSafe = isSafeImg(s.heroImg) ? String(s.heroImg).trim() : "";
  const artSlot =
    hero?.querySelector(".hero-art, .hero-img, .hero-media, .photo, .cover") ||
    docObj.querySelector(".hero-art, .hero-img, .hero-media, .cover");
  const aboutPhoto = docObj.querySelector(".about .photo, .about-photo");

  if (heroSafe) {
    [artSlot, aboutPhoto].forEach((slot) => {
      if (!slot) return;
      slot.innerHTML = "";
      const im = docObj.createElement("img");
      im.src = heroSafe;
      im.alt = nama || "Foto usaha";
      im.loading = "lazy";
      im.setAttribute("data-zoom", "");
      im.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;position:relative;z-index:1";
      slot.appendChild(im);
    });
  } else if (nama) {
    docObj.querySelectorAll(".hero-initial").forEach((el) => {
      el.textContent = nama.charAt(0).toUpperCase();
    });
  }
}

function applyStateToStaticHtml(html, s, usedTokens) {
  if (typeof DOMParser === "undefined") return html;
  try {
    const parser = new DOMParser();
    const docObj = parser.parseFromString(html, "text/html");
    const hero = docObj.querySelector(".hero, section.hero, [class*='hero']") || docObj.querySelector("main section") || docObj.body;

    const brand = /^#[0-9a-fA-F]{6}$/.test(String(s.brand || "")) ? String(s.brand) : "#dc2626";
    const nama = String(s.nama || "").trim();
    const tagline = String(s.tagline || "").trim();
    const kategori = String(s.kategori || "").trim();
    const deskripsi = String(s.deskripsi || "").trim();
    const alamat = String(s.alamat || "").trim();
    const jam = String(s.jam || "").trim();
    const wa = String(s.wa || "").trim();
    const heroSafe = isSafeImg(s.heroImg) ? String(s.heroImg).trim() : "";

    /* 1. Brand color via detected CSS custom property */
    if (!usedTokens.has("brand") && docObj.head) {
      const brandVar = detectBrandCssVar(docObj);
      const overrideStyle = docObj.createElement("style");
      overrideStyle.setAttribute("data-inaweb-brand", "1");
      overrideStyle.textContent = `:root{--b:${brand};${brandVar && brandVar !== "--b" ? `${brandVar}:${brand};` : ""}}`;
      docObj.head.appendChild(overrideStyle);
    }

    /* 2. Nama usaha across title, header brand, decorative brand marks & footer */
    const origBrandCandidates = [];
    const headerBrand = docObj.querySelector("header .brand, header .logo, nav .brand, nav .logo");
    if (headerBrand?.textContent) {
      const t = headerBrand.textContent.replace(/\s+/g, " ").trim();
      if (t) origBrandCandidates.push(t, t.replace(/\.$/, ""));
    }
    const aboutStrong = docObj.querySelector(".about-mark strong, footer strong");
    if (aboutStrong?.textContent) {
      const t = aboutStrong.textContent.replace(/\s+/g, " ").trim();
      if (t) origBrandCandidates.push(t, t.replace(/\.$/, ""));
    }
    const titleBrand = (docObj.title || "").split(/[-–—|]/)[0]?.trim();
    if (titleBrand) origBrandCandidates.push(titleBrand);
    const uniqueOrigBrands = [...new Set(origBrandCandidates.filter((x) => x.length >= 3))].sort((a, b) => b.length - a.length);

    if (!usedTokens.has("nama") && nama) {
      docObj.title = tagline ? `${nama} — ${tagline}` : nama;
      if (headerBrand) {
        const hadSpan = !!headerBrand.querySelector("span");
        const parts = nama.split(/\s+/);
        if (hadSpan && parts.length > 1) {
          headerBrand.textContent = "";
          headerBrand.appendChild(docObj.createTextNode(parts[0] + " "));
          const sp = docObj.createElement("span");
          sp.textContent = parts.slice(1).join(" ");
          headerBrand.appendChild(sp);
        } else {
          headerBrand.textContent = nama;
        }
      }
      docObj.querySelectorAll(".cup-label, .about-mark strong, footer strong").forEach((el) => {
        el.textContent = nama;
      });
      if (uniqueOrigBrands.length) {
        const escRe = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const brandRe = new RegExp(uniqueOrigBrands.map(escRe).join("|"), "gi");
        docObj.querySelectorAll("h2, .about-copy p, footer div, footer p, footer span").forEach((el) => {
          if (el.children.length === 0 && el.textContent && brandRe.test(el.textContent)) {
            el.textContent = el.textContent.replace(brandRe, nama);
          }
        });
      }
    }

    /* 3. Label kecil / Kategori */
    if (!usedTokens.has("kategori")) {
      const eyebrow = hero?.querySelector(".eyebrow, .badge, .tagline");
      if (eyebrow && kategori) {
        eyebrow.textContent = kategori;
      }
    }

    /* 4. Tagline (H1) */
    if (!usedTokens.has("tagline") && tagline) {
      const h1 = docObj.querySelector("h1");
      if (h1) {
        const accentTag = h1.querySelector("em") ? "em" : h1.querySelector("u") ? "u" : null;
        const words = tagline.split(/\s+/);
        if (accentTag && words.length > 1) {
          const last = words.pop();
          h1.textContent = "";
          h1.appendChild(docObj.createTextNode(words.join(" ") + " "));
          const acc = docObj.createElement(accentTag);
          acc.textContent = last;
          h1.appendChild(acc);
        } else {
          h1.textContent = tagline;
        }
      }
    }

    /* 5. Deskripsi usaha */
    if (!usedTokens.has("deskripsi") && deskripsi) {
      const descEl = hero?.querySelector(".hero-copy, .lead, p");
      if (descEl) {
        descEl.textContent = deskripsi;
      }
    }

    /* 6. Foto utama usaha */
    if (!usedTokens.has("hero_html") && !usedTokens.has("hero_img")) {
      applyHeroImageToDoc(docObj, hero, s);
    }

    /* 7. Produk / Menu / Layanan */
    if (!usedTokens.has("produk_html") && Array.isArray(s.produk)) {
      const namedProducts = s.produk.filter((p) => p && String(p.nama || "").trim() !== "");
      const prodContainer = findProductContainerInDoc(docObj);
      if (prodContainer && prodContainer.children.length > 0 && namedProducts.length > 0) {
        const templateCard = prodContainer.children[0].cloneNode(true);
        const origIcons = [...prodContainer.children]
          .map((c) => c.querySelector(".menu-icon")?.textContent?.trim() || "")
          .filter(Boolean);

        prodContainer.innerHTML = "";
        namedProducts.forEach((p, idx) => {
          const card = templateCard.cloneNode(true);
          card.setAttribute("data-prod", "");
          card.setAttribute("data-nama", String(p.nama));

          const titleEl = card.querySelector("h3, h4, b");
          if (titleEl) titleEl.textContent = String(p.nama);

          const descP = card.querySelector("p, small");
          if (descP) descP.textContent = String(p.ket || "");

          const priceEl = card.querySelector(".price, .num");
          if (priceEl) priceEl.textContent = rupiah(p.harga);

          const prodImgSafe = isSafeImg(p.img) ? String(p.img).trim() : "";
          const iconSlot = card.querySelector(".menu-icon, .pthumb, .pmini, .ph-box, .cb");
          if (prodImgSafe) {
            const im = docObj.createElement("img");
            im.src = prodImgSafe;
            im.alt = String(p.nama);
            im.loading = "lazy";
            im.setAttribute("data-zoom", "");
            if (iconSlot) {
              if (iconSlot.classList.contains("menu-icon")) {
                im.style.cssText = "width:100%;height:160px;object-fit:cover;border-radius:8px;margin-bottom:16px;display:block";
                iconSlot.replaceWith(im);
              } else {
                iconSlot.innerHTML = "";
                im.style.cssText = "width:100%;height:100%;object-fit:cover;display:block";
                iconSlot.appendChild(im);
              }
            } else {
              im.style.cssText = "width:100%;height:160px;object-fit:cover;border-radius:8px;margin-bottom:14px;display:block";
              card.insertBefore(im, card.firstChild);
            }
          } else if (iconSlot && iconSlot.classList.contains("menu-icon") && origIcons.length) {
            iconSlot.textContent = origIcons[idx % origIcons.length];
          } else if (iconSlot) {
            const mono = iconSlot.querySelector(".pthumb-monogram");
            if (mono) mono.textContent = String(p.nama || "?").trim().charAt(0).toUpperCase();
          }

          if (card.tagName === "A" && wa) {
            card.setAttribute("href", orderLink(s, p));
            card.setAttribute("target", "_blank");
            card.setAttribute("rel", "noopener");
          }

          prodContainer.appendChild(card);
        });
      }
    }

    /* 8. Kontak: WhatsApp, Alamat, Jam buka, Media Sosial & Marketplace */
    if (docObj.body) {
      if (jam) docObj.body.setAttribute("data-jam", jam);
      if (nama) docObj.body.setAttribute("data-share-text", `Lihat ${nama} di INAweb Studio`);
    }
    if (!usedTokens.has("wa_url") && wa) {
      const targetWa = waLink(wa);
      docObj.querySelectorAll('a[href*="wa.me"]').forEach((a) => {
        a.setAttribute("href", targetWa);
        a.setAttribute("target", "_blank");
        a.setAttribute("rel", "noopener");
      });
    }

    SOCIAL_META.forEach((m) => {
      const val = String(s[m.key] || "").trim();
      const href = socialUrl(m.key, val);
      if (!usedTokens.has(m.key) && !usedTokens.has(`${m.key}_url`) && href) {
        docObj.querySelectorAll(`a[href*="${m.host}"]`).forEach((a) => {
          a.setAttribute("href", href);
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener");
        });
      }
    });

    const rows = [...docObj.querySelectorAll(".detail-row, .info-row, .contact-row")];
    const rowContainer = rows.length ? rows[0].parentElement : null;
    const rowTemplate = rows.length ? rows[rows.length - 1].cloneNode(true) : null;
    const handledSocialRows = new Set();

    rows.forEach((row) => {
      const cells = row.children;
      if (cells.length < 2) return;
      const label = (cells[0].textContent || "").trim().toLowerCase();
      if (/alamat|lokasi/.test(label) && alamat && !usedTokens.has("alamat")) {
        cells[1].textContent = alamat;
        return;
      }
      if (/jam|buka|operasional/.test(label) && jam && !usedTokens.has("jam")) {
        cells[1].textContent = jam;
        return;
      }
      if (/whatsapp|\bwa\b|telepon|hp/.test(label) && wa && !usedTokens.has("wa")) {
        cells[1].textContent = wa;
        return;
      }
      const matchedSocial = SOCIAL_META.find((m) => m.labelRe.test(label));
      if (matchedSocial && !usedTokens.has(matchedSocial.key)) {
        handledSocialRows.add(matchedSocial.key);
        const val = String(s[matchedSocial.key] || "").trim();
        const href = socialUrl(matchedSocial.key, val);
        if (!val || !href) {
          row.remove();
        } else {
          cells[1].textContent = "";
          const a = docObj.createElement("a");
          a.setAttribute("href", href);
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener");
          a.textContent = socialRowDisplay(matchedSocial.key, val);
          cells[1].appendChild(a);
        }
      }
    });

    if (rowContainer && rowTemplate) {
      SOCIAL_META.forEach((m) => {
        if (handledSocialRows.has(m.key) || usedTokens.has(m.key)) return;
        const val = String(s[m.key] || "").trim();
        const href = socialUrl(m.key, val);
        if (!val || !href) return;
        const clone = rowTemplate.cloneNode(true);
        if (clone.children.length >= 2) {
          clone.children[0].textContent = m.label;
          clone.children[1].textContent = "";
          const a = docObj.createElement("a");
          a.setAttribute("href", href);
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener");
          a.textContent = socialRowDisplay(m.key, val);
          clone.children[1].appendChild(a);
          rowContainer.appendChild(clone);
        }
      });
    } else {
      const contactBarEl = docObj.querySelector(".contact");
      if (contactBarEl) {
        SOCIAL_META.forEach((m) => {
          if (usedTokens.has(m.key) || usedTokens.has("kontak_html")) return;
          const val = String(s[m.key] || "").trim();
          const href = socialUrl(m.key, val);
          if (!val || !href) return;
          if (contactBarEl.querySelector(`a[href*="${m.host}"]`)) return;
          const a = docObj.createElement("a");
          a.className = m.key === "ig" ? "cig" : "csoc";
          a.setAttribute("href", href);
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener");
          a.textContent = socialLabelText(m.key, val);
          contactBarEl.appendChild(a);
        });
      }
    }

    return "<!doctype html>\n" + docObj.documentElement.outerHTML;
  } catch {
    return html;
  }
}

function ensurePermanentFooter(html, s) {
  const year = new Date().getFullYear();
  const nama = String(s?.nama || "Usaha UMKM").trim() || "Usaha UMKM";
  const footerHtml = `© ${year} ${esc(nama)}. Hak cipta dilindungi. Supported By <b>INAmikro</b>`;

  if (typeof DOMParser === "undefined") {
    if (/Supported By\s*<b>INAmikro<\/b>/i.test(html)) return html;
    const block = `<footer data-inaweb-footer="1" style="border-top:1px solid rgba(148,163,184,.25);padding:22px 20px;text-align:center;font-size:12px;color:#64748b;background:#fff">${footerHtml}</footer>`;
    return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${block}\n</body>`) : `${html}\n${block}`;
  }

  try {
    const parser = new DOMParser();
    const docObj = parser.parseFromString(html, "text/html");
    const existingPerm = docObj.querySelector('[data-inaweb-footer="1"]');
    if (existingPerm) {
      const targetSpan = existingPerm.querySelector("span") || existingPerm;
      targetSpan.innerHTML = footerHtml;
      return "<!doctype html>\n" + docObj.documentElement.outerHTML;
    }

    const footerEl = docObj.querySelector("footer");
    if (footerEl) {
      if (footerEl.children.length === 0 && /©|&copy;|copyright|hak\s+cipta|hak\s+dilindungi/i.test(footerEl.textContent || "")) {
        footerEl.setAttribute("data-inaweb-footer", "1");
        footerEl.innerHTML = footerHtml;
        return "<!doctype html>\n" + docObj.documentElement.outerHTML;
      }
      const leaves = [...footerEl.querySelectorAll("div, p, span, small")].filter(
        (el) => el.children.length === 0 && /©|&copy;|copyright|hak\s+cipta|hak\s+dilindungi/i.test(el.textContent || "")
      );
      if (leaves.length) {
        leaves[leaves.length - 1].setAttribute("data-inaweb-footer", "1");
        leaves[leaves.length - 1].innerHTML = footerHtml;
      } else {
        const bar = docObj.createElement("div");
        bar.setAttribute("data-inaweb-footer", "1");
        bar.style.cssText = "margin-top:16px;padding-top:14px;border-top:1px solid rgba(148,163,184,.25);text-align:center;font-size:12px;opacity:.85";
        bar.innerHTML = footerHtml;
        footerEl.appendChild(bar);
      }
      return "<!doctype html>\n" + docObj.documentElement.outerHTML;
    }

    const permFooter = docObj.createElement("footer");
    permFooter.setAttribute("data-inaweb-footer", "1");
    permFooter.style.cssText = "border-top:1px solid rgba(148,163,184,.25);padding:22px 20px;text-align:center;font-size:12px;color:#64748b;background:#fff";
    permFooter.innerHTML = footerHtml;
    (docObj.body || docObj.documentElement).appendChild(permFooter);
    return "<!doctype html>\n" + docObj.documentElement.outerHTML;
  } catch {
    return html;
  }
}

function renderCustomHtml(templateHtml, state, layout = "warung") {
  const s = state && typeof state === "object" ? state : {};
  const nama = String(s.nama || "Usaha UMKM");
  const brand = /^#[0-9a-fA-F]{6}$/.test(String(s.brand || "")) ? String(s.brand) : "#dc2626";
  const heroSafe = isSafeImg(s.heroImg) ? String(s.heroImg).trim() : "";
  const tokens = {
    nama: esc(nama),
    tagline: esc(s.tagline || ""),
    kategori: esc(s.kategori || ""),
    deskripsi: esc(s.deskripsi || ""),
    brand: esc(brand),
    wa: esc(s.wa || ""),
    wa_url: s.wa ? waLink(s.wa) : "#kontak",
    ig: esc(cleanSocialHandle(s.ig || "")),
    ig_url: esc(socialUrl("ig", s.ig || "") || "#kontak"),
    tiktok: esc(cleanSocialHandle(s.tiktok || "")),
    tiktok_url: esc(socialUrl("tiktok", s.tiktok || "") || "#kontak"),
    fb: esc(cleanSocialHandle(s.fb || "")),
    fb_url: esc(socialUrl("fb", s.fb || "") || "#kontak"),
    shopee: esc(cleanSocialHandle(s.shopee || "")),
    shopee_url: esc(socialUrl("shopee", s.shopee || "") || "#kontak"),
    tokopedia: esc(cleanSocialHandle(s.tokopedia || "")),
    tokopedia_url: esc(socialUrl("tokopedia", s.tokopedia || "") || "#kontak"),
    alamat: esc(s.alamat || ""),
    jam: esc(s.jam || ""),
    hero_img: esc(heroSafe),
    hero_html: imgOr(s.heroImg, heroPlaceholder(nama)),
    produk_html: renderProdukByLayout(layout, s),
    kontak_html: /class="detail-list"|\.detail-list/.test(String(templateHtml || "")) ? kontakDetails(s) : kontakBar(s),
    share_html: shareBtn(s),
    year: String(new Date().getFullYear()),
  };

  let html = String(templateHtml || "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  const usedTokens = new Set();
  html = html.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (match, key) => {
    const k = String(key).toLowerCase();
    if (Object.hasOwn(tokens, k)) {
      usedTokens.add(k);
      return tokens[k];
    }
    return match;
  });

  if (!/<html\b/i.test(html)) {
    html = `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(nama)}</title></head>
<body class="${s.variant ? "v2" : ""}" data-jam="${esc(s.jam || "")}" data-share-text="Lihat ${esc(nama)} di INAweb Studio">
${html}
</body></html>`;
  }

  /* Automatically bind static HTML elements (brand, h1, description, hero image, product cards, contact info, brand color) for templates without explicit {{...}} placeholders */
  if (usedTokens.size < 4) {
    html = applyStateToStaticHtml(html, s, usedTokens);
  } else if (!usedTokens.has("hero_html") && !usedTokens.has("hero_img") && typeof DOMParser !== "undefined") {
    try {
      const parser = new DOMParser();
      const docObj = parser.parseFromString(html, "text/html");
      const hero = docObj.querySelector(".hero, section.hero, [class*='hero']") || docObj.querySelector("main section") || docObj.body;
      applyHeroImageToDoc(docObj, hero, s);
      html = "<!doctype html>\n" + docObj.documentElement.outerHTML;
    } catch {
      /* ignore */
    }
  }

  html = ensurePermanentFooter(html, s);

  if (!/scrollbar-width\s*:\s*none/i.test(html)) {
    const scrollCss = `<style data-inaweb-scroll="1">html,body{scrollbar-width:none;-ms-overflow-style:none}html::-webkit-scrollbar,body::-webkit-scrollbar{width:0;height:0;display:none}</style>`;
    html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${scrollCss}\n</head>`) : `${scrollCss}\n${html}`;
  }

  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, `<script>${CLIENT_JS}</script>\n</body>`);
  }
  return `${html}\n<script>${CLIENT_JS}</script>`;
}

function getDefaultTemplateHtml(tpl) {
  const layout = String(tpl?.layout || "warung");
  const renderer = TEMPLATE_RENDERERS[layout] || tplWarung;
  const sentinel = {
    nama: "__TPL_NAMA__",
    tagline: "__TPL_TAGLINE__",
    kategori: "__TPL_KATEGORI__",
    deskripsi: "__TPL_DESKRIPSI__",
    brand: "#fe01fe",
    wa: "6280000000000",
    ig: "__TPL_IG__",
    alamat: "__TPL_ALAMAT__",
    jam: "__TPL_JAM__",
    heroImg: "",
    variant: !!tpl?.variant,
    produk: [
      { nama: "__TPL_PROD_ITEM__", harga: "25000", ket: "__TPL_PROD_KET__", img: "" },
    ],
  };

  let html = renderer(sentinel);
  html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  html = html.replace(/#fe01fe/gi, "{{brand}}");
  html = html.replace(/https:\/\/wa\.me\/6280000000000(?:\?[^"']*)?/g, "{{wa_url}}");
  html = html.replace(/6280000000000/g, "{{wa}}");
  html = html.replace(/<div class="ph">[\s\S]*?<\/div>/g, "{{hero_html}}");
  html = html.replace(/<div class="detail-list">[\s\S]*?<\/div>(?=\s*<\/div>\s*(?:<\/div>|<\/aside>|<\/section>))/g, "{{kontak_html}}");
  html = html.replace(/<div class="contact">[\s\S]*?<\/div>/g, "{{kontak_html}}");
  html = html.replace(/<button class="btn alt" type="button" data-share[\s\S]*?<\/button>/g, "{{share_html}}");
  html = html.replace(/<button type="button" class="btn alt" data-share[\s\S]*?<\/button>/g, "{{share_html}}");
  html = html.replace(/(<div class="(?:menu|bunda-grid|cat|loka-grid|sigap-list|cards|grid|ledger)">)[\s\S]*?(<\/div>\s*(?:<\/div>\s*){0,2}(?:<\/section>|<\/main>))/g, "$1{{produk_html}}$2");
  html = html.replace(/<em>__TPL_TAGLINE__<\/em>|<u>__TPL_TAGLINE__<\/u>/g, "{{tagline}}");
  html = html.replace(/__TPL_NAMA__\s*<span><\/span>/g, "{{nama}}");
  html = html.replace(/<i>_<\/i>\s*<span>__TPL_NAMA__<\/span>/g, "{{nama}}");
  html = html.replace(/<i>_<\/i>__TPL_NAMA__/g, "{{nama}}");
  html = html.replace(/__TPL_NAMA__/g, "{{nama}}");
  html = html.replace(/__TPL_TAGLINE__/g, "{{tagline}}");
  html = html.replace(/__TPL_KATEGORI__/g, "{{kategori}}");
  html = html.replace(/__TPL_DESKRIPSI__/g, "{{deskripsi}}");
  html = html.replace(/__TPL_JAM__/g, "{{jam}}");
  html = html.replace(/__TPL_ALAMAT__/g, "{{alamat}}");
  html = html.replace(/__TPL_IG__/g, "{{ig}}");
  html = html.replace(/__TPL_PROD_ITEM__/g, "Layanan Utama");
  html = html.replace(/__TPL_PROD_KET__/g, "Pengerjaan cepat dan bergaransi");
  html = html.replace(new RegExp(`© ${new Date().getFullYear()}`, "g"), "© {{year}}");

  return html.trim();
}

const TEMPLATES = [
  { id: "warung", name: "Warung Rasa", cat: "kuliner", layout: "warung", blurb: "Untuk warung makan, katering, dan kuliner rumahan. Menu dan jam buka jadi pusat perhatian.", tag1: "Menu", tag2: "1 halaman", badge: "Populer", brand: "#dc2626", productLabel: "Menu", variant: false, custom_html: null, render: tplWarung },
  { id: "butik", name: "Butik Ayu", cat: "fashion", layout: "butik", blurb: "Untuk butik, brand fashion, dan aksesoris. Tampilan editorial dengan katalog foto besar.", tag1: "Katalog", tag2: "1 halaman", badge: "Baru", brand: "#0f172a", productLabel: "Produk", variant: false, custom_html: null, render: tplButik },
  { id: "jasa", name: "Jasa Pro", cat: "jasa", layout: "jasa", blurb: "Untuk jasa servis, konsultan, dan kreatif. Paket harga dan daftar layanan langsung terlihat.", tag1: "Layanan", tag2: "Paket harga", badge: "", brand: "#2563eb", productLabel: "Layanan", variant: false, custom_html: null, render: tplJasa },
  { id: "toko", name: "Toko Kelontong", cat: "retail", layout: "toko", blurb: "Untuk toko kelontong, sembako, dan retail kecil. Katalog produk rapi plus info ongkir.", tag1: "Katalog", tag2: "Info toko", badge: "", brand: "#0d9488", productLabel: "Produk", variant: false, custom_html: null, render: tplToko },
  { id: "warung-2", name: "Dapur Bunda", cat: "kuliner", layout: "warung", blurb: "Varian kuliner dengan foto besar di atas. Cocok untuk kue rumahan dan frozen food.", tag1: "Menu", tag2: "Foto besar", badge: "", brand: "#d97706", productLabel: "Menu", variant: true, custom_html: null, render: tplWarung },
  { id: "butik-2", name: "Galeri Loka", cat: "fashion", layout: "butik", blurb: "Untuk produk kerajinan dan fashion lokal. Katalog empat kolom yang ringkas.", tag1: "Katalog", tag2: "Cerita brand", badge: "", brand: "#7c3aed", productLabel: "Produk", variant: true, custom_html: null, render: tplButik },
  { id: "jasa-2", name: "Bengkel Sigap", cat: "jasa", layout: "jasa", blurb: "Untuk bengkel, laundry, dan servis harian. Fokus ke kecepatan dan kontak langsung.", tag1: "Layanan", tag2: "Paket harga", badge: "", brand: "#0d9488", productLabel: "Layanan", variant: true, custom_html: null, render: tplJasa },
  { id: "toko-2", name: "Sembako Jaya", cat: "retail", layout: "toko", blurb: "Untuk sembako dan kebutuhan harian. Daftar harga jelas, pesan lewat WhatsApp.", tag1: "Katalog", tag2: "Info toko", badge: "", brand: "#15803d", productLabel: "Produk", variant: true, custom_html: null, render: tplToko },
];

const DEFAULT_TEMPLATES_SNAPSHOT = TEMPLATES.map((t) => ({ ...t }));

function hydrateTemplates(list) {
  if (!Array.isArray(list) || !list.length) return DEFAULT_TEMPLATES_SNAPSHOT.map((t) => ({ ...t }));
  return list.map((item) => {
    const id = String(item.template_id || item.id || "");
    const fallback = DEFAULT_TEMPLATES_SNAPSHOT.find((x) => x.id === id);
    const cat = String(item.category || item.cat || fallback?.cat || "kuliner");
    const defaultLayout = cat === "fashion" ? "butik" : cat === "jasa" ? "jasa" : cat === "retail" ? "toko" : "warung";
    const layout = String(item.layout || fallback?.layout || defaultLayout);
    const variant = item.variant !== undefined ? !!item.variant : !!fallback?.variant;
    const customHtml = typeof item.custom_html === "string" && item.custom_html.trim() ? item.custom_html : null;
    const baseRender = TEMPLATE_RENDERERS[layout] || fallback?.render || tplWarung;
    const render = customHtml
      ? (state) => renderCustomHtml(customHtml, { ...(state || {}), variant }, layout)
      : (state) => baseRender({ ...(state || {}), variant });
    return {
      id,
      name: String(item.name || fallback?.name || id),
      cat,
      layout,
      blurb: String(item.blurb ?? fallback?.blurb ?? ""),
      tag1: String(item.tag1 ?? fallback?.tag1 ?? "Katalog"),
      tag2: String(item.tag2 ?? fallback?.tag2 ?? "1 halaman"),
      badge: String(item.badge ?? fallback?.badge ?? ""),
      brand: String(item.brand_color || item.brand || fallback?.brand || "#dc2626"),
      productLabel: String(item.product_label || item.productLabel || fallback?.productLabel || "Produk"),
      variant,
      custom_html: customHtml,
      is_active: item.is_active !== undefined ? !!item.is_active : true,
      is_custom: !!item.is_custom,
      usage_count: Number(item.usage_count || 0),
      render,
    };
  });
}

globalThis.TEMPLATE_RENDERERS = TEMPLATE_RENDERERS;
globalThis.TEMPLATE_PLACEHOLDERS = TEMPLATE_PLACEHOLDERS;
globalThis.renderCustomHtml = renderCustomHtml;
globalThis.getDefaultTemplateHtml = getDefaultTemplateHtml;
globalThis.extractCustomHtmlDefaults = extractCustomHtmlDefaults;
globalThis.hydrateTemplates = hydrateTemplates;
globalThis.TEMPLATES = TEMPLATES;
