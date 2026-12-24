// Small helpers shared by the API functions (Vercel Node runtime).
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new HttpError(status, message); };

function send(res, status, data, headers = {}) {
  res.statusCode = status;
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  if (data === undefined || data === null) return res.end();
  if (Buffer.isBuffer(data) || typeof data === "string") return res.end(data);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

async function body(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
    if (Buffer.isBuffer(req.body)) { try { return JSON.parse(req.body.toString("utf8")); } catch { return {}; } }
    return req.body;
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}

function query(req) {
  if (req.query) return req.query;
  return Object.fromEntries(new URL(req.url, "http://x").searchParams);
}

// Public address of the site, used inside cards and QR codes.
function baseUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || (String(host).startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

// Wraps a handler: catches errors and answers JSON.
const handle = (fn) => async (req, res) => {
  try {
    await require("./db").ready();
    await fn(req, res);
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { erro: e.message });
    console.error(e);
    send(res, 500, { erro: "Erro no servidor. Tente de novo." });
  }
};

module.exports = { HttpError, fail, send, body, query, baseUrl, handle };
