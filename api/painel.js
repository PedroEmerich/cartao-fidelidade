// Store owner panel: summary, customers, messages, settings.
const db = require("../lib/db");
const cards = require("../lib/cards");
const { ICON_NAMES } = require("../lib/images");
const { handle, send, body, query, baseUrl, fail } = require("../lib/http");
const { sign, need, check, hash } = require("../lib/auth");

const SETTINGS = ["name", "kind", "color", "icon", "goal", "reward", "rules", "near_text", "lat", "lng", "away_on", "away_days", "away_msg", "bday_on", "bday_msg", "ref_on"];

function clean(b) {
  const o = {};
  for (const k of SETTINGS) if (k in b) o[k] = b[k];
  if ("color" in o && !/^#[0-9a-f]{6}$/i.test(o.color)) fail(400, "Cor inválida.");
  if ("icon" in o && !ICON_NAMES.includes(o.icon)) fail(400, "Ícone inválido.");
  if ("goal" in o) { o.goal = Math.round(Number(o.goal)); if (!(o.goal >= 3 && o.goal <= 15)) fail(400, "Meta entre 3 e 15 selos."); }
  if ("away_days" in o) { o.away_days = Math.round(Number(o.away_days)); if (!(o.away_days >= 3 && o.away_days <= 180)) fail(400, "Dias entre 3 e 180."); }
  for (const k of ["lat", "lng"]) if (k in o) o[k] = o[k] === "" || o[k] === null ? null : Number(o[k]);
  for (const k of ["away_on", "bday_on", "ref_on"]) if (k in o) o[k] = !!o[k];
  for (const k of ["name", "kind", "reward", "rules", "near_text", "away_msg", "bday_msg"]) if (k in o) o[k] = String(o[k]).slice(0, 400);
  if ("name" in o && o.name.trim().length < 2) fail(400, "Nome da loja muito curto.");
  return o;
}

module.exports = handle(async (req, res) => {
  const sql = db();
  const q = query(req);
  const a = q.a;
  const base = baseUrl(req);

  if (a === "login" && req.method === "POST") {
    const b = await body(req);
    const [s] = await sql`select * from stores where owner_email = ${String(b.email || "").trim().toLowerCase()} and active`;
    if (!s || !check(String(b.senha || ""), s.owner_pass)) fail(401, "E-mail ou senha errado.");
    return send(res, 200, { token: sign({ r: "owner", s: s.id }) });
  }

  const p = need(req, "owner");
  const s = await cards.store(p.s);
  if (!s || !s.active) fail(401, "Loja inativa.");

  if (a === "resumo") {
    const [k] = await sql`select
      count(*)::int as clientes,
      count(*) filter (where created_at > now() - interval '30 days')::int as novos30,
      count(*) filter (where last_visit > now() - interval '30 days')::int as ativos30,
      count(*) filter (where coalesce(last_visit, created_at) < now() - ${s.away_days + " days"}::interval)::int as sumidos,
      count(*) filter (where stamps >= ${s.goal})::int as cheios
      from customers where store_id = ${s.id}`;
    const [v] = await sql`select
      count(*) filter (where kind = 'selo' and created_at > now() - interval '30 days')::int as selos30,
      count(*) filter (where kind in ('premio','presente') and created_at > now() - interval '30 days')::int as premios30
      from visits where store_id = ${s.id}`;
    const dias = await sql`select to_char(date_trunc('day', created_at at time zone 'America/Sao_Paulo'), 'YYYY-MM-DD') as dia, count(*)::int as n
      from visits where store_id = ${s.id} and kind = 'selo' and created_at > now() - interval '14 days' group by 1 order by 1`;
    const msgs = await sql`select audience, body, sent, created_at from messages where store_id = ${s.id} order by id desc limit 10`;
    const plates = await sql`select code from plates where store_id = ${s.id} order by activated_at`;
    const { owner_pass, staff_pin, ...loja } = s;
    return send(res, 200, { loja, numeros: { ...k, ...v }, dias, mensagens: msgs, plaquinhas: plates.map((x) => x.code), icones: ICON_NAMES });
  }

  if (a === "clientes") {
    const rows = await sql`select * from customers where store_id = ${s.id} order by coalesce(last_visit, created_at) desc limit 2000`;
    return send(res, 200, { lista: rows.map((c) => cards.view(s, c)) });
  }

  if (a === "mensagem" && req.method === "POST") {
    const b = await body(req);
    const text = String(b.texto || "").trim().slice(0, 200);
    if (text.length < 3) fail(400, "Escreva a mensagem.");
    const aud = ["todos", "sumidos", "aniversario", "cheios"].includes(b.publico) ? b.publico : "todos";
    const n = await cards.broadcast(s, aud, text, b.dias, base);
    return send(res, 200, { enviados: n });
  }

  if (a === "config" && req.method === "POST") {
    const o = clean(await body(req));
    if (Object.keys(o).length) await sql`update stores set ${sql(o)} where id = ${s.id}`;
    // card look may have changed: refresh all cards
    const looks = ["name", "color", "icon", "goal", "reward", "rules", "near_text", "lat", "lng", "ref_on"];
    let n = 0;
    if (looks.some((k) => k in o)) {
      const list = await sql`update customers set updated_at = now() where store_id = ${s.id} returning *`;
      for (let i = 0; i < list.length; i += 10) await Promise.all(list.slice(i, i + 10).map((c) => cards.notify(c, base)));
      n = list.length;
    }
    return send(res, 200, { ok: true, atualizados: n });
  }

  if (a === "pin" && req.method === "POST") {
    const b = await body(req);
    const pin = String(b.pin || "");
    if (!/^\d{4,8}$/.test(pin)) fail(400, "O PIN precisa ter de 4 a 8 números.");
    await sql`update stores set staff_pin = ${hash(pin)} where id = ${s.id}`;
    return send(res, 200, { ok: true });
  }

  if (a === "senha" && req.method === "POST") {
    const b = await body(req);
    if (!check(String(b.atual || ""), s.owner_pass)) fail(400, "Senha atual errada.");
    if (String(b.nova || "").length < 8) fail(400, "A nova senha precisa ter 8 caracteres ou mais.");
    await sql`update stores set owner_pass = ${hash(b.nova)} where id = ${s.id}`;
    return send(res, 200, { ok: true });
  }

  fail(404, "Ação desconhecida.");
});
