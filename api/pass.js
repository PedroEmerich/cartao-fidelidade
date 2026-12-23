// First download of the Apple card (link from the customer page or resend from the counter).
const cards = require("../lib/cards");
const apple = require("../lib/apple");
const { handle, send, query, baseUrl, fail } = require("../lib/http");
const { same } = require("../lib/auth");

module.exports = handle(async (req, res) => {
  const q = query(req);
  const c = q.s && (await cards.bySerial(String(q.s)));
  if (!c || !same(q.t || "", c.auth_token)) fail(404, "Cartão não encontrado.");
  if (!apple.enabled()) fail(503, "Apple Wallet não configurada.");
  const s = await cards.store(c.store_id);
  const buf = await apple.buildPass(s, c, baseUrl(req));
  send(res, 200, buf, {
    "Content-Type": "application/vnd.apple.pkpass",
    "Content-Disposition": `attachment; filename="${s.slug}.pkpass"`,
    "Cache-Control": "no-store",
  });
});
