// Core rules: stamps, rewards, referrals, messages. Every change updates the card on the phones.
const crypto = require("crypto");
const db = require("./db");
const apple = require("./apple");
const google = require("./google");
const { fill } = require("./text");
const { code } = require("./auth");

const PUBLIC_STORE = "id, slug, name, kind, color, icon, goal, reward, rules, ref_on";

async function store(id) {
  const [s] = await db()`select * from stores where id = ${id}`;
  return s || null;
}

async function bySerial(serial) {
  const [c] = await db()`select * from customers where serial = ${serial}`;
  return c || null;
}

// Saves changes and pushes the new card to Apple and Google.
async function save(c, changes, base, message) {
  const sql = db();
  const set = { ...changes, updated_at: new Date() };
  if (message) Object.assign(set, { last_message: message, msg_seq: (c.msg_seq || 0) + 1 });
  const [row] = await sql`update customers set ${sql(set)} where id = ${c.id} returning *`;
  await notify(row, base, message);
  return row;
}

async function notify(c, base, message) {
  const sql = db();
  const s = await store(c.store_id);
  const regs = await sql`select push_token from apple_regs where serial = ${c.serial}`;
  const tokens = [...new Set(regs.map((r) => r.push_token))];
  const [dead] = await Promise.all([apple.push(tokens), google.update(s, c, base, message)]);
  if (dead && dead.length) await sql`delete from apple_regs where push_token in ${sql(dead)}`;
}

async function join(s, { name, phone, birthday, consent, ref }, base) {
  const sql = db();
  const [old] = await sql`select * from customers where store_id = ${s.id} and phone = ${phone}`;
  // Do not hand an existing card to whoever types the phone. The counter can resend it.
  if (old) return null;
  let referred = null;
  if (ref && s.ref_on) {
    const [r] = await sql`select id from customers where ref_code = ${ref} and store_id = ${s.id}`;
    referred = r ? r.id : null;
  }
  const [c] = await sql`insert into customers ${sql({
    store_id: s.id,
    name,
    phone,
    birthday: birthday || null,
    consent: !!consent,
    serial: code(4) + "-" + crypto.randomBytes(6).toString("hex").toUpperCase(),
    auth_token: crypto.randomBytes(24).toString("hex"),
    ref_code: code(7).toLowerCase(),
    referred_by: referred,
  })} returning *`;
  return c;
}

async function stamp(s, c, base) {
  const sql = db();
  if (c.stamps >= s.goal) return { c, aviso: "Cartão cheio. Resgate o prêmio primeiro." };
  const stamps = c.stamps + 1;
  let bonus = 0;
  const first = c.total_visits === 0;
  if (first && c.referred_by && stamps < s.goal) bonus = 1; // friend's welcome bonus
  await sql`insert into visits (store_id, customer_id, kind) values (${s.id}, ${c.id}, 'selo')`;
  if (bonus) await sql`insert into visits (store_id, customer_id, kind) values (${s.id}, ${c.id}, 'bonus')`;
  const total = stamps + bonus;
  const msg = total >= s.goal ? `Cartão completo! Seu prêmio: ${s.reward}. Mostre no balcão.` : null;
  const row = await save(c, { stamps: total, total_visits: c.total_visits + 1, last_visit: new Date() }, base, msg);

  // the friend who sent the link also gets a stamp
  if (first && c.referred_by) {
    const [r] = await sql`select * from customers where id = ${c.referred_by}`;
    if (r && r.stamps < s.goal) {
      await sql`insert into visits (store_id, customer_id, kind) values (${s.id}, ${r.id}, 'bonus')`;
      const first = c.name.split(" ")[0];
      await save(r, { stamps: r.stamps + 1 }, base, `${first} veio pelo seu link! Você ganhou +1 selo.`);
    }
  }
  return { c: row, bonus };
}

async function redeem(s, c, what, base) {
  const sql = db();
  if (what === "presente") {
    if (!c.gift) return { c, aviso: "Sem presente para resgatar." };
    await sql`insert into visits (store_id, customer_id, kind) values (${s.id}, ${c.id}, 'presente')`;
    return { c: await save(c, { gift: c.gift - 1 }, base) };
  }
  if (c.stamps < s.goal) return { c, aviso: `Faltam ${s.goal - c.stamps} selos.` };
  await sql`insert into visits (store_id, customer_id, kind) values (${s.id}, ${c.id}, 'premio')`;
  return { c: await save(c, { stamps: c.stamps - s.goal }, base, "Prêmio resgatado. Bora começar de novo!") };
}

// audience: todos | sumidos | aniversario | cheios
async function broadcast(s, audience, text, days, base) {
  const sql = db();
  const d = Math.max(1, Number(days) || s.away_days);
  const list =
    audience === "sumidos"
      ? await sql`select * from customers where store_id = ${s.id} and coalesce(last_visit, created_at) < now() - ${d + " days"}::interval`
      : audience === "aniversario"
      ? await sql`select * from customers where store_id = ${s.id} and birthday is not null
          and extract(month from birthday) = extract(month from (now() at time zone 'America/Sao_Paulo'))`
      : audience === "cheios"
      ? await sql`select * from customers where store_id = ${s.id} and stamps >= ${s.goal}`
      : await sql`select * from customers where store_id = ${s.id}`;
  let sent = 0;
  for (let i = 0; i < list.length; i += 10) {
    await Promise.all(
      list.slice(i, i + 10).map(async (c) => {
        const days = Math.floor((Date.now() - new Date(c.last_visit || c.created_at)) / 864e5);
        await save(c, {}, base, fill(text, s, c, { dias: days }));
        sent++;
      })
    );
  }
  await sql`insert into messages (store_id, audience, body, sent) values (${s.id}, ${audience}, ${text}, ${sent})`;
  return sent;
}

// Daily automations: customers away too long, birthdays.
async function daily(base) {
  const sql = db();
  const out = { sumidos: 0, aniversarios: 0 };
  const stores = await sql`select * from stores where active`;
  for (const s of stores) {
    if (s.away_on) {
      const list = await sql`select * from customers where store_id = ${s.id}
        and last_visit is not null and last_visit < now() - ${s.away_days + " days"}::interval
        and (away_sent_at is null or away_sent_at < last_visit)`;
      for (const c of list) {
        const days = Math.floor((Date.now() - new Date(c.last_visit)) / 864e5);
        await save(c, { away_sent_at: new Date() }, base, fill(s.away_msg, s, c, { dias: days }));
        out.sumidos++;
      }
    }
    if (s.bday_on) {
      const list = await sql`select * from customers where store_id = ${s.id} and birthday is not null
        and to_char(birthday, 'MM-DD') = to_char(now() at time zone 'America/Sao_Paulo', 'MM-DD')
        and coalesce(bday_year, 0) <> extract(year from now() at time zone 'America/Sao_Paulo')::int`;
      for (const c of list) {
        const year = Number(new Intl.DateTimeFormat("en", { timeZone: "America/Sao_Paulo", year: "numeric" }).format(new Date()));
        await save(c, { gift: c.gift + 1, bday_year: year }, base, fill(s.bday_msg, s, c));
        out.aniversarios++;
      }
    }
  }
  return out;
}

// What pages need to draw the store's card.
const look = (s) => ({
  id: s.id, nome: s.name, tipo: s.kind, cor: s.color, icone: s.icon, meta: s.goal, premio: s.reward,
  proprio: !!s.icon_img, fundo: !!s.bg_img, logo: !!s.logo_img, logoNome: !!s.logo_name, escuro: s.bg_dim ?? 35, v: new Date(s.updated_at || 0).getTime(),
});

const view = (s, c) => ({
  serial: c.serial,
  nome: c.name,
  telefone: c.phone,
  selos: c.stamps,
  meta: s.goal,
  presente: c.gift,
  visitas: c.total_visits,
  ultima: c.last_visit,
  desde: c.created_at,
  cheio: c.stamps >= s.goal,
});

module.exports = { look, PUBLIC_STORE, store, bySerial, save, notify, join, stamp, redeem, broadcast, daily, view };
