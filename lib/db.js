// Postgres connection (Supabase). Use the "Transaction pooler" connection string.
const postgres = require("postgres");

let sql, migrated;
function db() {
  if (sql) return sql;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não configurada");
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  sql = postgres(url, {
    prepare: false, // required by the Supabase transaction pooler
    max: 3,
    idle_timeout: 20,
    ssl: local ? false : "require",
  });
  return sql;
}

// Adds columns created after the first schema.sql, once per cold start.
db.ready = () =>
  (migrated ||= db()`alter table stores
      add column if not exists icon_img text,
      add column if not exists bg_img text,
      add column if not exists logo_img text,
      add column if not exists logo_name boolean not null default false,
      add column if not exists bg_dim int not null default 35,
      add column if not exists updated_at timestamptz not null default now()`
    .catch((e) => { migrated = null; if (!/already exists/.test(e.message)) throw e; }));

module.exports = db;
