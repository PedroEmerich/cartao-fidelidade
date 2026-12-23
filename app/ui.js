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
