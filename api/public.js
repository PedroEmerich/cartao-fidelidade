// Public part used by the customer page: plate info, referral info, join.
const db = require("../lib/db");
const cards = require("../lib/cards");
const google = require("../lib/google");
const apple = require("../lib/apple");
const { handle, send, body, query, baseUrl, fail } = require("../lib/http");
const { digits } = require("../lib/text");

const pub = (s) => ({ id: s.id, nome: s.name, tipo: s.kind, cor: s.color, icone: s.icon, meta: s.goal, premio: s.reward, regras: s.rules, indicacao: s.ref_on, v: new Date(s.updated_at || 0).getTime() });

async function resolve(q) {
  const sql = db();
  if (q.plate) {
    const [p] = await sql`select p.code, s.* from plates p left join stores s on s.id = p.store_id where p.code = ${String(q.plate).toUpperCase()}`;
    if (!p) return { estado: "inexistente" };
    if (!p.id || !p.active) return { estado: "inativa" };
    return { estado: "ok", store: p };
  }
  if (q.ref) {
    const [r] = await sql`select c.name as friend, s.* from customers c join stores s on s.id = c.store_id where c.ref_code = ${String(q.ref).toLowerCase()}`;
    if (!r || !r.active || !r.ref_on) return { estado: "inexistente" };
    return { estado: "ok", store: r, amigo: r.friend.split(" ")[0] };
  }
  return { estado: "inexistente" };
}

module.exports = handle(async (req, res) => {
  const q = query(req);
  const base = baseUrl(req);

  if (req.method === "GET") {
    const r = await resolve(q);
    return send(res, 200, {
      estado: r.estado,
      loja: r.store ? pub(r.store) : null,
      amigo: r.amigo || null,
      apple: apple.enabled(),
      google: google.enabled(),
    });
  }

  if (req.method === "POST") {
    const b = await body(req);
    const r = await resolve(b);
    if (r.estado !== "ok") fail(404, "Esta plaquinha ainda não está ativa.");
    const name = String(b.nome || "").trim().replace(/\s+/g, " ").slice(0, 60);
    const phone = digits(b.telefone);
    if (name.length < 2) fail(400, "Digite seu nome.");
    if (phone.length < 10 || phone.length > 13) fail(400, "Digite o WhatsApp com DDD.");
    if (!b.aceite) fail(400, "Marque que aceita receber os avisos da loja.");
    const birthday = /^\d{4}-\d{2}-\d{2}$/.test(b.nascimento || "") ? b.nascimento : null;
    const c = await cards.join(r.store, { name, phone, birthday, consent: true, ref: b.ref }, base);
    if (!c) fail(409, "Este WhatsApp já tem cartão nesta loja. Peça no balcão para reenviar.");
    return send(res, 200, {
      nome: c.name.split(" ")[0],
      apple: apple.enabled() ? `${base}/api/pass?s=${c.serial}&t=${c.auth_token}` : null,
      google: google.saveUrl(r.store, c, base),
    });
  }
  fail(405, "Método não permitido");
});
