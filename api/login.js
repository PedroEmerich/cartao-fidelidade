// One login for everyone. Decides the role by what was typed:
// "admin" -> EMERICH admin, an e-mail -> store owner, a store code -> counter (PIN).
const db = require("../lib/db");
const cards = require("../lib/cards");
const { handle, send, body, fail } = require("../lib/http");
const { sign, check, same } = require("../lib/auth");

module.exports = handle(async (req, res) => {
  if (req.method !== "POST") fail(405, "Método não permitido");
  const b = await body(req);
  const user = String(b.usuario || "").trim().toLowerCase();
  const pass = String(b.senha || "");
  if (!user || !pass) fail(400, "Preencha usuário e senha.");
  const sql = db();

  if (user === "admin") {
    const pw = process.env.ADMIN_PASSWORD;
    if (!pw || pw.length < 8) fail(500, "Configure ADMIN_PASSWORD na Vercel (8+ caracteres).");
    if (!same(pass, pw)) fail(401, "Usuário ou senha errado.");
    return send(res, 200, { papel: "admin", destino: "/admin", token: sign({ r: "admin" }, 24 * 7) });
  }

  if (user.includes("@")) {
    const [s] = await sql`select * from stores where owner_email = ${user} and active`;
    if (!s || !check(pass, s.owner_pass)) fail(401, "Usuário ou senha errado.");
    return send(res, 200, { papel: "owner", destino: "/painel", token: sign({ r: "owner", s: s.id }), loja: cards.look(s) });
  }

  const [s] = await sql`select * from stores where slug = ${user} and active`;
  if (!s || !check(pass, s.staff_pin)) fail(401, "Usuário ou senha errado.");
  return send(res, 200, { papel: "staff", destino: "/balcao", token: sign({ r: "staff", s: s.id }, 24 * 60), loja: cards.look(s) });
});
