// Shared helpers for the pages.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const keep = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  del: (k) => { try { localStorage.removeItem(k); } catch {} },
};

async function api(path, { method = "GET", data, token } = {}) {
  const headers = {};
  if (data) headers["content-type"] = "application/json";
  if (token) headers.authorization = "Bearer " + token;
  let r;
  try {
    r = await fetch(path, { method, headers, body: data ? JSON.stringify(data) : undefined });
  } catch {
    throw new Error("Sem conexão. Tente de novo.");
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(j.erro || "Erro " + r.status);
    e.status = r.status;
    throw e;
  }
  return j;
}

let toastTimer;
function toast(msg, bad) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
  t.textContent = msg;
  t.classList.toggle("bad", !!bad);
  t.classList.remove("hide");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hide"), 3500);
}

function qrSvg(text) {
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—");
const daysSince = (d) => (d ? Math.floor((Date.now() - new Date(d)) / 864e5) : null);
const phone = (p) => {
  const d = String(p || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : p;
};

// Tab bar: buttons with data-tab="name" show the section id="tab-name".
function tabs(bar, onShow) {
  const show = (name) => {
    for (const b of bar.querySelectorAll("button")) b.setAttribute("aria-selected", b.dataset.tab === name);
    for (const s of document.querySelectorAll("[id^=tab-]")) s.classList.toggle("hide", s.id !== "tab-" + name);
    onShow && onShow(name);
  };
  bar.addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (b) show(b.dataset.tab); });
  return show;
}

// ---------- line icons ----------
const IC = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  send: '<path d="M21 3 10 14"/><path d="m21 3-7 18-4-7-7-4z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  store: '<path d="M3 9.5 4.5 4h15L21 9.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 12v8h14v-8M10 20v-5h4v5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v9H5v-9M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
  userplus: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  chat: '<path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.4-5.4A8.5 8.5 0 1 1 21 12z"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  print: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
};
const ic = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ""}</svg>`;
// fill every <i data-ic="name"> with its icon
function icons(root = document) { for (const e of root.querySelectorAll("[data-ic]")) { e.innerHTML = ic(e.dataset.ic) + e.innerHTML; e.removeAttribute("data-ic"); } }

// ---------- session (one login for everyone) ----------
const ses = {
  get token() { return keep.get("fid:token"); },
  get role() { return keep.get("fid:role"); },
  get admin() { return keep.get("fid:admin"); },
  set(r) {
    if (r.papel === "admin") keep.set("fid:admin", r.token);
    else { keep.set("fid:token", r.token); keep.set("fid:role", r.papel); }
  },
  out(kind) {
    if (kind === "admin") keep.del("fid:admin"); else { keep.del("fid:token"); keep.del("fid:role"); }
    location.href = "/entrar";
  },
  need(kind) {
    const t = kind === "admin" ? this.admin : this.token;
    const ok = kind === "admin" ? !!t : kind === "owner" ? t && this.role === "owner" : !!t;
    if (!ok) { location.replace("/entrar?volta=" + encodeURIComponent(location.pathname)); return null; }
    return t;
  },
};

// ---------- shell: sidebar + tabs ----------
function shell({ onShow, titles = {} } = {}) {
  const side = document.querySelector(".side"), nav = side.querySelector(".nav");
  icons();
  const close = () => side.classList.remove("open");
  document.querySelector(".bar .menu").onclick = () => side.classList.add("open");
  document.querySelector(".scrim").onclick = close;
  const show = (name) => {
    for (const b of nav.querySelectorAll("button[data-tab]")) b.setAttribute("aria-selected", b.dataset.tab === name);
    for (const s of document.querySelectorAll("[id^=tab-]")) s.classList.toggle("hide", s.id !== "tab-" + name);
    const t = titles[name] || [];
    if (t[0]) $("bt").textContent = t[0];
    if ($("bs")) $("bs").textContent = t[1] || "";
    history.replaceState(null, "", "#" + name);
    close(); scrollTo({ top: 0 });
    onShow && onShow(name);
  };
  nav.addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (b) show(b.dataset.tab); });
  return show;
}

// ---------- store look ----------
const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
// glyph from the built-in set (paths come from the API) or the uploaded picture
function markHtml(L, P, color) {
  if (L.ownSrc) return `<img src="${L.ownSrc}" alt="">`;
  return `<svg viewBox="0 0 24 24"><path d="${(P || {})[L.icone] || ""}" fill="${color}"/></svg>`;
}
// True when white text would be hard to read on this color (same rule as the server).
function isLight(hex) {
  const v = parseInt(String(hex || "").replace("#", ""), 16) || 0;
  const [r, g, b] = [16, 8, 0].map((s) => ((v >> s) & 255) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.62;
}
// Average color of the top and bottom edges of a picture, so the card around the strip matches it.
function edgeColor(src) {
  return new Promise((ok) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas"); c.width = 60; c.height = 20;
      const x = c.getContext("2d"); x.drawImage(im, 0, 0, 60, 20);
      const d = [...x.getImageData(0, 0, 60, 3).data, ...x.getImageData(0, 17, 60, 3).data];
      const t = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) { t[0] += d[i]; t[1] += d[i + 1]; t[2] += d[i + 2]; }
      const n = d.length / 4;
      ok("#" + t.map((v) => Math.round(v / n).toString(16).padStart(2, "0")).join(""));
    };
    im.onerror = () => ok(null);
    im.src = src;
  });
}
// Draws the Wallet-style card. L = { nome, cor, icone, meta, premio, ownSrc, bgSrc, escuro }, n = stamps
function walletCard(el, L, P, n = 3, cliente = "Rafael Lima") {
  const per = L.meta > 6 ? Math.ceil(L.meta / 2) : L.meta;
  const dots = Array.from({ length: L.meta }, (_, i) => `<i class="${i < n ? "on" : ""}">${i < n ? markHtml(L, P, L.cor) : ""}</i>`).join("");
  el.innerHTML = `<div class="wcard${isLight(L.cor) ? " lt" : ""}" style="--c:${esc(L.cor)}">
    <div class="wc-top">${L.logoSrc ? `<img class="wc-wide" src="${esc(L.logoSrc)}" alt="">` : `<div class="wc-logo">${markHtml(L, P, "#fff")}</div>`}<div class="wc-name">${!L.logoSrc || L.logoNome ? esc(L.nome || "Sua loja") : ""}</div><div class="wc-h"><small>SELOS</small><b>${n}/${L.meta}</b></div></div>
    <div class="wc-strip" style="--dim:${L.bgSrc ? (L.escuro ?? 35) / 100 : 0};${L.bgSrc ? `background-image:url('${L.bgSrc}')` : ""}"><div class="wc-dots" style="--per:${per};width:${Math.min(82, per * 15)}%">${dots}</div></div>
    <div class="wc-f"><div><small>CLIENTE</small><b>${esc(cliente)}</b></div><div><small>PRÊMIO</small><b>${esc(L.premio || "—")}</b></div></div>
    <div class="wc-qr">${typeof qrcode === "function" ? qrSvg("EMERICH-PREVIEW") : ""}</div></div>`;
}

// Resize keeping the whole picture (no crop), transparent PNG, at most w x h.
function fit(file, w, h) {
  return new Promise((ok, bad) => {
    if (!file || !/^image\//.test(file.type)) return bad(new Error("Escolha uma imagem (PNG ou JPG)."));
    const im = new Image();
    im.onload = () => {
      // Trim transparent margins first, so the logo is exactly as big as what is drawn.
      const t = document.createElement("canvas"); t.width = im.width; t.height = im.height;
      const tx = t.getContext("2d"); tx.drawImage(im, 0, 0);
      const px = tx.getImageData(0, 0, t.width, t.height).data;
      let x0 = t.width, y0 = t.height, x1 = -1, y1 = -1;
      for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) if (px[(y * t.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) { x0 = 0; y0 = 0; x1 = t.width - 1; y1 = t.height - 1; }
      const sw = x1 - x0 + 1, sh = y1 - y0 + 1;
      const s = Math.min(w / sw, h / sh, 1);
      const c = document.createElement("canvas"); c.width = Math.round(sw * s); c.height = Math.round(sh * s);
      const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(t, x0, y0, sw, sh, 0, 0, c.width, c.height);
      URL.revokeObjectURL(im.src);
      ok(c.toDataURL("image/png"));
    };
    im.onerror = () => bad(new Error("Não consegui abrir essa imagem."));
    im.src = URL.createObjectURL(file);
  });
}
// Resize an uploaded picture in the browser (cover crop) and return a data URL.
function shrink(file, w, h, type = "image/jpeg", q = 0.84) {
  return new Promise((ok, bad) => {
    if (!file || !/^image\//.test(file.type)) return bad(new Error("Escolha uma imagem (PNG ou JPG)."));
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const x = c.getContext("2d");
      const s = Math.max(w / im.width, h / im.height), dw = im.width * s, dh = im.height * s;
      x.imageSmoothingQuality = "high";
      x.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
      URL.revokeObjectURL(im.src);
      ok(c.toDataURL(type, q));
    };
    im.onerror = () => bad(new Error("Não consegui abrir essa imagem."));
    im.src = URL.createObjectURL(file);
  });
}
const ago = (d) => {
  if (!d) return "—";
  const m = Math.floor((Date.now() - new Date(d)) / 6e4);
  if (m < 1) return "agora"; if (m < 60) return m + " min"; const h = Math.floor(m / 60);
  if (h < 24) return h + " h"; const dd = Math.floor(h / 24); return dd === 1 ? "ontem" : dd + " dias";
};
const KIND = { selo: ["Selo", "check", ""], bonus: ["Bônus de indicação", "userplus", "dk"], premio: ["Prêmio resgatado", "star", "ok"], presente: ["Presente resgatado", "gift", "ok"] };
