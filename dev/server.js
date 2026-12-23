// Local test server that mimics Vercel: static files + /api functions + vercel.json rewrites.
// Usage: DATABASE_URL=... SESSION_SECRET=... node dev/server.js
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".pkpass": "application/vnd.apple.pkpass" };

function rewrite(pathname) {
  for (const r of cfg.rewrites) {
    const keys = [];
    const re = new RegExp("^" + r.source.replace(/:(\w+)\*/g, (_, k) => (keys.push(k), "(.*)")).replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "$");
    const m = pathname.match(re);
    if (m) {
      let dest = r.destination;
      keys.forEach((k, i) => (dest = dest.replace(`:${k}*`, m[i + 1]).replace(`:${k}`, m[i + 1])));
      return dest;
    }
  }
  return pathname;
}

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  const dest = new URL(rewrite(u.pathname), "http://localhost");
  const q = Object.fromEntries(u.searchParams);
  for (const [k, v] of dest.searchParams) q[k] = v;
  if (dest.pathname.startsWith("/api/")) {
    const file = path.join(ROOT, dest.pathname + ".js");
    if (!fs.existsSync(file)) { res.statusCode = 404; return res.end("no fn"); }
    req.query = q;
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString("utf8");
    req.body = /json/.test(req.headers["content-type"] || "") && raw ? JSON.parse(raw) : raw || undefined;
    return require(file)(req, res);
  }
  let f = path.join(ROOT, decodeURIComponent(dest.pathname));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.statusCode = 404; return res.end("404"); }
  res.setHeader("Content-Type", TYPES[path.extname(f)] || "application/octet-stream");
  fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log("http://localhost:" + (process.env.PORT || 3000)));
