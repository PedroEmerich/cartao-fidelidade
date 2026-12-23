// Prints the environment variables for Vercel, ready to paste (Settings > Environment Variables > Import .env).
// Usage: node dev/segredos.js caminho/pass.key caminho/pass.cer > vercel.env
// NEVER commit the output: it holds your private key.
const fs = require("fs");
const crypto = require("crypto");
const [key, cer] = process.argv.slice(2);
if (!key || !cer) {
  console.error("Uso: node dev/segredos.js pass.key pass.cer");
  process.exit(1);
}
const b64 = (f) => fs.readFileSync(f).toString("base64");
const rnd = (n) => crypto.randomBytes(n).toString("base64url");
const lines = [
  "# Cole tudo isto na Vercel: Settings > Environment Variables > Import .env",
  "# Troque DATABASE_URL pela do Supabase e PUBLIC_URL pelo endereço do site.",
  "DATABASE_URL=postgresql://postgres.SEU-PROJETO:SUA-SENHA@aws-0-sa-east-1.pooler.supabase.com:6543/postgres",
  "PUBLIC_URL=https://seu-projeto.vercel.app",
  `ADMIN_PASSWORD=${rnd(12)}`,
  `SESSION_SECRET=${rnd(32)}`,
  `CRON_SECRET=${rnd(24)}`,
  "APPLE_TEAM_ID=",
  "APPLE_PASS_TYPE_ID=",
  `APPLE_KEY=${b64(key)}`,
  `APPLE_CERT=${b64(cer)}`,
  "# Android (opcional, quando tiver a conta Google Wallet):",
  "# GOOGLE_ISSUER_ID=",
  "# GOOGLE_SA_JSON=   (o JSON da conta de serviço em base64)",
];
console.log(lines.join("\n"));
