// Counter (attendant): login with store code + PIN, read the customer's card, add stamp, redeem.
const db = require("../lib/db");
const cards = require("../lib/cards");
const { handle, send, body, query, baseUrl, fail } = require("../lib/http");
const { sign, need, check } = require("../lib/auth");
const { digits } = require("../lib/text");
const { ICONS } = require("../lib/images");

module.exports = handle(async (req, res) => {
  const sql = db();
  const q = query(req);
  const a = q.a;
  const base = baseUrl(req);

  if (a === "login" && req.method === "POST") {
    const b = await body(req);
    const [s] = await sql`select * from stores where slug = ${String(b.loja || "").trim().toLowerCase()} and active`;
    if (!s || !check(String(b.pin || ""), s.staff_pin)) fail(401, "Loja ou PIN errado.");
    return send(res, 200, { token: sign({ r: "staff", s: s.id }, 24 * 60), loja: { nome: s.name, cor: s.color, meta: s.goal, premio: s.reward } });
  }

  const p = need(req, "staff", "owner");
  const s = await cards.store(p.s);
  if (!s || !s.active) fail(401, "Loja inativa.");

  const find = async (serial) => {
    const c = await cards.bySerial(String(serial || "").trim());
    if (!c || c.store_id !== s.id) fail(404, "Cartão não é desta loja.");
    return c;
  };
  const out = (c, extra = {}) => ({ cliente: cards.view(s, c), reenviar: `${base}/api/pass?s=${c.serial}&t=${c.auth_token}`, ...extra });

  if (a === "hoje" && req.method === "GET") {
    const lista = await sql`select v.kind, v.created_at, c.name, c.serial, c.stamps from visits v join customers c on c.id = v.customer_id
      where v.store_id = ${s.id} and v.created_at >= (date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')
      order by v.id desc limit 60`;
    return send(res, 200, { loja: cards.look(s), papel: p.r, lista, desenhos: ICONS });
  }

  if (a === "cliente" && req.method === "GET") return send(res, 200, out(await find(q.serial)));

  if (a === "busca" && req.method === "GET") {
    const d = digits(q.tel);
    if (d.length < 4) fail(400, "Digite pelo menos 4 números.");
    const rows = await sql`select * from customers where store_id = ${s.id} and phone like ${"%" + d + "%"} order by last_visit desc nulls last limit 10`;
    return send(res, 200, { lista: rows.map((c) => out(c)) });
  }

  if (a === "selo" && req.method === "POST") {
    const b = await body(req);
    const r = await cards.stamp(s, await find(b.serial), base);
    return send(res, 200, out(r.c, { aviso: r.aviso || null, bonus: r.bonus || 0 }));
  }

  if (a === "resgatar" && req.method === "POST") {
    const b = await body(req);
    const r = await cards.redeem(s, await find(b.serial), b.o === "presente" ? "presente" : "premio", base);
    return send(res, 200, out(r.c, { aviso: r.aviso || null }));
  }

  fail(404, "Ação desconhecida.");
});
