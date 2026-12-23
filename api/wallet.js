// Apple Wallet web service. iPhones call these to register and fetch updated cards.
// https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes
const db = require("../lib/db");
const cards = require("../lib/cards");
const apple = require("../lib/apple");
const { handle, send, body, query, baseUrl } = require("../lib/http");
const { same } = require("../lib/auth");

function parts(req) {
  const q = query(req);
  let p = q.path;
  if (Array.isArray(p)) p = p.join("/");
  if (!p) p = (req.url.split("?")[0].split("/api/wallet/")[1] || "");
  return p.split("/").filter(Boolean).map(decodeURIComponent);
}

async function authed(req, serial) {
  const h = req.headers.authorization || "";
  const tok = h.replace(/^ApplePass\s+/i, "");
  const c = await cards.bySerial(serial);
  return c && same(tok, c.auth_token) ? c : null;
}

module.exports = handle(async (req, res) => {
  const sql = db();
  const p = parts(req);
  const type = process.env.APPLE_PASS_TYPE_ID;

  // POST /v1/log
  if (p[0] === "v1" && p[1] === "log") {
    const b = await body(req);
    console.log("Wallet log:", JSON.stringify(b.logs || b).slice(0, 2000));
    return send(res, 200);
  }

  // /v1/devices/{device}/registrations/{type}[/{serial}]
  if (p[0] === "v1" && p[1] === "devices" && p[3] === "registrations") {
    const device = p[2], ptype = p[4], serial = p[5];
    if (ptype !== type) return send(res, 404);

    if (serial && req.method === "POST") {
      const c = await authed(req, serial);
      if (!c) return send(res, 401);
      const b = await body(req);
      if (!b.pushToken) return send(res, 400);
      const r = await sql`insert into apple_regs (device_id, serial, push_token) values (${device}, ${serial}, ${b.pushToken})
        on conflict (device_id, serial) do update set push_token = excluded.push_token returning (xmax = 0) as novo`;
      return send(res, r[0].novo ? 201 : 200);
    }

    if (serial && req.method === "DELETE") {
      const c = await authed(req, serial);
      if (!c) return send(res, 401);
      await sql`delete from apple_regs where device_id = ${device} and serial = ${serial}`;
      return send(res, 200);
    }

    if (!serial && req.method === "GET") {
      const since = query(req).passesUpdatedSince;
      const rows = since && /^\d+$/.test(since)
        ? await sql`select c.serial, c.updated_at from apple_regs r join customers c on c.serial = r.serial
            where r.device_id = ${device} and c.updated_at > to_timestamp(${Number(since) / 1000})`
        : await sql`select c.serial, c.updated_at from apple_regs r join customers c on c.serial = r.serial where r.device_id = ${device}`;
      if (!rows.length) return send(res, 204);
      const last = Math.max(...rows.map((r) => new Date(r.updated_at).getTime()));
      return send(res, 200, { serialNumbers: rows.map((r) => r.serial), lastUpdated: String(last + 1) });
    }
  }

  // GET /v1/passes/{type}/{serial}
  if (p[0] === "v1" && p[1] === "passes" && req.method === "GET") {
    if (p[2] !== type) return send(res, 404);
    const c = await authed(req, p[3]);
    if (!c) return send(res, 401);
    const mod = new Date(c.updated_at);
    mod.setMilliseconds(0);
    const ims = req.headers["if-modified-since"];
    if (ims && new Date(ims).getTime() >= new Date(c.updated_at).getTime()) return send(res, 304);
    const s = await cards.store(c.store_id);
    const buf = await apple.buildPass(s, c, baseUrl(req));
    return send(res, 200, buf, { "Content-Type": "application/vnd.apple.pkpass", "Last-Modified": mod.toUTCString(), "Cache-Control": "no-cache" });
  }

  send(res, 404);
});
