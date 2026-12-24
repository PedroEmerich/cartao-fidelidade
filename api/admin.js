// Your panel (EMERICH): stores, plates, activation.
const db = require("../lib/db");
const { ICONS, ICON_NAMES } = require("../lib/images");
const { handle, send, body, query, fail } = require("../lib/http");
const { sign, need, hash, same, code } = require("../lib/auth");

const slugify = (s) =>
  String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);

module.exports = handle(async (req, res) => {
  const sql = db();
  const q = query(req);
  const a = q.a;

  if (a === "login" && req.method === "POST") {
    const b = await body(req);
    const pw = process.env.ADMIN_PASSWORD;
    if (!pw || pw.length < 8) fail(500, "Configure ADMIN_PASSWORD na Vercel (8+ caracteres).");
    if (!same(String(b.senha || ""), pw)) fail(401, "Senha errada.");
    return send(res, 200, { token: sign({ r: "admin" }, 24 * 7) });
  }

  need(req, "admin");

  if (a === "lojas" && req.method === "GET") {
    const rows = await sql`select s.id, s.slug, s.name, s.kind, s.color, s.icon, s.goal, s.reward, s.owner_email, s.active, s.created_at, s.updated_at, (s.icon_img is not null) as tem_icone,
      (select count(*)::int from customers c where c.store_id = s.id) as clientes,
      (select count(*)::int from visits v where v.store_id = s.id and v.kind = 'selo' and v.created_at > now() - interval '30 days') as selos30,
      (select coalesce(json_agg(p.code order by p.code), '[]') from plates p where p.store_id = s.id) as plaquinhas
      from stores s order by s.created_at desc`;
    return send(res, 200, { lista: rows, icones: ICON_NAMES, desenhos: ICONS });
  }

  if (a === "loja" && req.method === "POST") {
    const b = await body(req);
    const name = String(b.nome || "").trim();
    if (name.length < 2) fail(400, "Nome da loja.");
    const email = String(b.email || "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(400, "E-mail do dono inválido.");
    if (String(b.senha || "").length < 8) fail(400, "Senha do dono: 8 caracteres ou mais.");
    if (!/^\d{4,8}$/.test(String(b.pin || ""))) fail(400, "PIN do balcão: 4 a 8 números.");
    const goal = Math.round(Number(b.meta) || 10);
    if (goal < 3 || goal > 15) fail(400, "Meta entre 3 e 15.");
    let slug = slugify(b.slug || name) || "loja";
    const [dup] = await sql`select 1 from stores where slug = ${slug}`;
    if (dup) slug = `${slug}-${code(3).toLowerCase()}`;
    const [e] = await sql`select 1 from stores where owner_email = ${email}`;
    if (e) fail(400, "Já existe loja com este e-mail.");
    const [s] = await sql`insert into stores ${sql({
      slug,
      name,
      kind: String(b.tipo || "").slice(0, 40),
      color: /^#[0-9a-f]{6}$/i.test(b.cor || "") ? b.cor : "#FF6A00",
      icon: ICON_NAMES.includes(b.icone) ? b.icone : "star",
      goal,
      reward: String(b.premio || "1 brinde").slice(0, 80),
      rules: String(b.regras || "").slice(0, 400),
      owner_email: email,
      owner_pass: hash(b.senha),
      staff_pin: hash(b.pin),
    })} returning id, slug, name`;
    return send(res, 200, { loja: s });
  }

  if (a === "entrar" && req.method === "POST") {
    // opens the store owner's panel from the admin
    const b = await body(req);
    const [s] = await sql`select id, name from stores where id = ${b.id}`;
    if (!s) fail(404, "Loja não encontrada.");
    return send(res, 200, { token: sign({ r: "owner", s: s.id, adm: 1 }, 12) });
  }

  if (a === "ativa" && req.method === "POST") {
    const b = await body(req);
    const [s] = await sql`update stores set active = ${!!b.ativa} where id = ${b.id} returning id`;
    if (!s) fail(404, "Loja não encontrada.");
    return send(res, 200, { ok: true });
  }

  if (a === "acesso" && req.method === "POST") {
    // resets owner password and/or counter PIN
    const b = await body(req);
    const set = {};
    if (b.senha) { if (String(b.senha).length < 8) fail(400, "Senha: 8+ caracteres."); set.owner_pass = hash(b.senha); }
    if (b.pin) { if (!/^\d{4,8}$/.test(String(b.pin))) fail(400, "PIN: 4 a 8 números."); set.staff_pin = hash(b.pin); }
    if (!Object.keys(set).length) fail(400, "Nada para mudar.");
    await sql`update stores set ${sql(set)} where id = ${b.id}`;
    return send(res, 200, { ok: true });
  }

  if (a === "plaquinhas" && req.method === "GET") {
    const rows = await sql`select p.code, p.label, p.created_at, p.activated_at, s.name as loja, s.id as store_id
      from plates p left join stores s on s.id = p.store_id order by p.created_at desc, p.code limit 1000`;
    return send(res, 200, { lista: rows });
  }

  if (a === "gerar" && req.method === "POST") {
    const b = await body(req);
    const n = Math.max(1, Math.min(200, Math.round(Number(b.qtd) || 10)));
    const label = String(b.lote || "").slice(0, 40);
    const codes = [];
    while (codes.length < n) {
      const c = code(6);
      const r = await sql`insert into plates (code, label) values (${c}, ${label}) on conflict do nothing returning code`;
      if (r.length) codes.push(c);
    }
    return send(res, 200, { codigos: codes });
  }

  if (a === "vincular" && req.method === "POST") {
    const b = await body(req);
    const c = String(b.codigo || "").trim().toUpperCase().replace(/.*\/P\//, "");
    const storeId = b.loja || null;
    const [p] = await sql`update plates set store_id = ${storeId}, activated_at = ${storeId ? new Date() : null} where code = ${c} returning code`;
    if (!p) fail(404, "Plaquinha não encontrada.");
    return send(res, 200, { ok: true, codigo: p.code });
  }

  fail(404, "Ação desconhecida.");
});
