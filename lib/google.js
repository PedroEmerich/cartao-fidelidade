// Google Wallet: "Salvar no Google Wallet" link and card updates.
const crypto = require("crypto");
const { fill } = require("./text");

const enabled = () => !!(process.env.GOOGLE_ISSUER_ID && process.env.GOOGLE_SA_JSON);
function sa() {
  const raw = process.env.GOOGLE_SA_JSON.trim();
  return JSON.parse(raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"));
}
const b64u = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
function jwt(claims, key) {
  const head = b64u({ alg: "RS256", typ: "JWT" });
  const body = b64u(claims);
  const sig = crypto.createSign("RSA-SHA256").update(`${head}.${body}`).sign(key).toString("base64url");
  return `${head}.${body}.${sig}`;
}
const loc = (value) => ({ defaultValue: { language: "pt-BR", value: String(value) } });
const ids = (store, c) => {
  const iss = process.env.GOOGLE_ISSUER_ID;
  return { classId: `${iss}.loja_${store.slug.replace(/[^\w-]/g, "_")}`, objectId: `${iss}.c_${c.serial}` };
};

function object(store, c, base) {
  const { classId, objectId } = ids(store, c);
  const v = new Date(c.updated_at || Date.now()).getTime();
  const full = c.stamps >= store.goal;
  const o = {
    id: objectId,
    classId,
    state: "ACTIVE",
    cardTitle: loc(store.name),
    subheader: loc("Cliente"),
    header: loc(c.name),
    hexBackgroundColor: store.color,
    logo: { sourceUri: { uri: `${base}/api/img?s=${store.id}&k=glogo&v=${v}` } },
    heroImage: { sourceUri: { uri: `${base}/api/img?s=${store.id}&k=ghero&n=${c.stamps}&v=${v}` } },
    barcode: { type: "QR_CODE", value: c.serial, alternateText: "Mostre no balcão" },
    textModulesData: [
      { id: "selos", header: "Selos", body: `${c.stamps} de ${store.goal}${full ? " · prêmio liberado!" : ""}` },
      { id: "premio", header: "Prêmio", body: store.reward },
      ...(c.last_message ? [{ id: "aviso", header: "Último aviso", body: c.last_message }] : []),
      { id: "regras", header: "Como funciona", body: fill(store.rules || `Cada visita vale 1 selo. Com ${store.goal} selos você ganha ${store.reward}.`, store, c) },
    ],
  };
  const uris = [];
  if (store.lat != null && store.lng != null) {
    o.merchantLocations = [{ latitude: Number(store.lat), longitude: Number(store.lng) }];
    uris.push({ uri: `https://www.google.com/maps/dir/?api=1&destination=${Number(store.lat)},${Number(store.lng)}`, description: "Como chegar", id: "mapa" });
  }
  if (store.ref_on) uris.push({ uri: `${base}/i/${c.ref_code}`, description: "Indique um amigo", id: "indicar" });
  if (uris.length) o.linksModuleData = { uris };
  return o;
}

function saveUrl(store, c, base) {
  if (!enabled()) return null;
  const s = sa();
  const o = object(store, c, base);
  const token = jwt(
    {
      iss: s.client_email,
      aud: "google",
      typ: "savetowallet",
      iat: Math.floor(Date.now() / 1000),
      origins: [base],
      payload: { genericClasses: [{ id: o.classId }], genericObjects: [o] },
    },
    s.private_key
  );
  return `https://pay.google.com/gp/v/save/${token}`;
}

let cached = { token: null, exp: 0 };
async function accessToken() {
  if (cached.token && cached.exp > Date.now() + 60e3) return cached.token;
  const s = sa();
  const now = Math.floor(Date.now() / 1000);
  const assertion = jwt(
    { iss: s.client_email, scope: "https://www.googleapis.com/auth/wallet_object.issuer", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 },
    s.private_key
  );
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("Google token: " + JSON.stringify(j));
  cached = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cached.token;
}

// Updates the saved card. message = text that shows as a notification.
async function update(store, c, base, message) {
  if (!enabled()) return;
  try {
    const tok = await accessToken();
    const o = object(store, c, base);
    const url = `https://walletobjects.googleapis.com/walletobjects/v1/genericObject/${encodeURIComponent(o.id)}`;
    const h = { authorization: `Bearer ${tok}`, "content-type": "application/json" };
    const r = await fetch(url, { method: "PATCH", headers: h, body: JSON.stringify(o) });
    if (r.status === 404) return; // customer did not save it on Android
    if (!r.ok) return console.warn("Google PATCH", r.status, await r.text());
    if (message) {
      const m = await fetch(`${url}/addMessage`, {
        method: "POST",
        headers: h,
        body: JSON.stringify({ message: { id: `m${c.msg_seq}_${Date.now()}`, header: store.name, body: message, messageType: "TEXT_AND_NOTIFY" } }),
      });
      if (!m.ok) console.warn("Google addMessage", m.status, await m.text());
    }
  } catch (e) {
    console.warn("Google update", e.message);
  }
}

module.exports = { enabled, saveUrl, update };
