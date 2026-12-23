// Postgres connection (Supabase). Use the "Transaction pooler" connection string.
const postgres = require("postgres");

let sql;
module.exports = function db() {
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
};
