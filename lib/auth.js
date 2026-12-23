// Login tokens (signed with SESSION_SECRET) and password hashing.
const crypto = require("crypto");
const { fail } = require("./http");

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET ausente ou curta");
  return s;
};

function sign(payload, hours = 24 * 30) {
  const data = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + hours * 3600e3 })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verify(token) {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  const want = crypto.createHmac("sha256", secret()).update(data).digest("base64url");
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  const p = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  return p.exp > Date.now() ? p : null;
}

// Reads "Authorization: Bearer <token>" and checks the role.
function need(req, ...roles) {
  const h = req.headers.authorization || "";
  const p = verify(h.replace(/^Bearer\s+/i, ""));
  if (!p || !roles.includes(p.r)) fail(401, "Faça login de novo.");
  return p;
}

function hash(pw) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(String(pw), salt, 32);
  return `s1$${salt.toString("hex")}$${h.toString("hex")}`;
}

function check(pw, stored) {
  if (!stored) return false;
  const [, salt, h] = stored.split("$");
  const got = crypto.scryptSync(String(pw), Buffer.from(salt, "hex"), 32);
  return crypto.timingSafeEqual(got, Buffer.from(h, "hex"));
}

const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Short random codes without look-alike characters.
function code(n = 6) {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.randomBytes(n), (b) => abc[b % abc.length]).join("");
}

module.exports = { sign, verify, need, hash, check, same, code };
