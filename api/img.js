// Card images by URL (Google Wallet needs public image links; pages use the icon).
const cards = require("../lib/cards");
const img = require("../lib/images");
const { handle, send, query, fail } = require("../lib/http");

module.exports = handle(async (req, res) => {
  const q = query(req);
  if (!/^[0-9a-f-]{36}$/i.test(q.s || "")) fail(404, "Loja não encontrada.");
  const s = await cards.store(q.s);
  if (!s) fail(404, "Loja não encontrada.");
  if (q.k === "bg" || q.k === "own" || q.k === "logo") {
    const r = img.raw(q.k === "bg" ? s.bg_img : q.k === "logo" ? s.logo_img : s.icon_img);
    if (!r) fail(404, "Sem imagem.");
    return send(res, 200, r.buf, { "Content-Type": r.type, "Cache-Control": "public, max-age=86400" });
  }
  const n = Math.max(0, Math.min(s.goal, Number(q.n) || 0));
  const buf =
    q.k === "glogo" ? img.glogo(s)
    : q.k === "ghero" ? img.strip(s, n, 1032, 336, 1)
    : q.k === "strip" ? img.strip(s, n, 375, 123, 2)
    : img.icon(s, 180);
  send(res, 200, buf, { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" });
});
