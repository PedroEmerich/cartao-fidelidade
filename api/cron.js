// Daily job (Vercel Cron): message customers away too long, birthday gifts.
const cards = require("../lib/cards");
const { handle, send, baseUrl, fail } = require("../lib/http");
const { same } = require("../lib/auth");

module.exports = handle(async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const h = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!secret || !same(h, secret)) fail(401, "Não autorizado.");
  const r = await cards.daily(baseUrl(req));
  send(res, 200, r);
});
