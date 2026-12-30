// Apple Wallet: builds signed .pkpass files and sends update pushes (APNs).
const crypto = require("crypto");
const http2 = require("http2");
const forge = require("node-forge");
const JSZip = require("jszip");
const img = require("./images");
const { light } = img;
const { fill } = require("./text");

// Env values may be PEM text or base64 of PEM/DER.
function pem(name, kind) {
  const raw = process.env[name];
  if (!raw) throw new Error(`${name} não configurada`);
  if (raw.includes("-----BEGIN")) return raw.replace(/\\n/g, "\n");
  const buf = Buffer.from(raw.replace(/\s+/g, ""), "base64");
  const s = buf.toString("utf8");
  if (s.includes("-----BEGIN")) return s;
  if (kind === "cert") return forge.pki.certificateToPem(forge.pki.certificateFromAsn1(forge.asn1.fromDer(buf.toString("binary"))));
  throw new Error(`${name} em formato desconhecido`);
}

const enabled = () => !!(process.env.APPLE_PASS_TYPE_ID && process.env.APPLE_TEAM_ID && process.env.APPLE_KEY && process.env.APPLE_CERT);
const creds = () => ({
  key: pem("APPLE_KEY", "key"),
  cert: pem("APPLE_CERT", "cert"),
  wwdr: process.env.APPLE_WWDR ? pem("APPLE_WWDR", "cert") : WWDR_G4,
});

function rgb(hex) {
  const v = parseInt(hex.replace("#", ""), 16);
  return `rgb(${(v >> 16) & 255}, ${(v >> 8) & 255}, ${v & 255})`;
}

function signManifest(manifest) {
  const c = creds();
  const cert = forge.pki.certificateFromPem(c.cert);
  const p7 = forge.pkcs7.createSignedData();
  p7.content = forge.util.createBuffer(manifest, "utf8");
  p7.addCertificate(forge.pki.certificateFromPem(c.wwdr));
  p7.addCertificate(cert);
  p7.addSigner({
    key: forge.pki.privateKeyFromPem(c.key),
    certificate: cert,
    digestAlgorithm: forge.pki.oids.sha256,
    authenticatedAttributes: [
      { type: forge.pki.oids.contentType, value: forge.pki.oids.data },
      { type: forge.pki.oids.messageDigest },
      { type: forge.pki.oids.signingTime, value: new Date() },
    ],
  });
  p7.sign({ detached: true });
  return Buffer.from(forge.asn1.toDer(p7.toAsn1()).getBytes(), "binary");
}

async function buildPass(store, c, base) {
  const full = c.stamps >= store.goal;
  const left = store.goal - c.stamps;
  const back = [
    { key: "aviso", label: "Último aviso", value: c.last_message || "Nenhum aviso ainda.", changeMessage: "%@" },
    { key: "regras", label: "Como funciona", value: fill(store.rules || `Cada visita vale 1 selo. Com ${store.goal} selos você ganha ${store.reward}.`, store, c) },
  ];
  if (store.ref_on) back.push({ key: "indicar", label: "Indique um amigo", value: `Mande este link. Quando seu amigo vier, vocês dois ganham 1 selo: ${base}/i/${c.ref_code}` });
  if (store.lat != null && store.lng != null) {
    const map = `https://www.google.com/maps/dir/?api=1&destination=${Number(store.lat)},${Number(store.lng)}`;
    back.unshift({ key: "mapa", label: "Como chegar", value: map, attributedValue: `<a href="${map}">Abrir o caminho no mapa</a>` });
  }
  back.push({ key: "loja", label: "Loja", value: store.name });

  const pass = {
    formatVersion: 1,
    passTypeIdentifier: process.env.APPLE_PASS_TYPE_ID,
    teamIdentifier: process.env.APPLE_TEAM_ID,
    serialNumber: c.serial,
    webServiceURL: `${base}/api/wallet`,
    authenticationToken: c.auth_token,
    organizationName: store.name,
    description: `Cartão fidelidade ${store.name}`,
    ...(store.logo_img && !store.logo_name ? {} : { logoText: store.name }),
    foregroundColor: light(store.color) ? "rgb(22, 24, 28)" : "rgb(255, 255, 255)",
    labelColor: light(store.color) ? "rgb(70, 72, 78)" : "rgb(255, 255, 255)",
    backgroundColor: rgb(store.color),
    storeCard: {
      headerFields: [{ key: "selos", label: "SELOS", value: `${c.stamps}/${store.goal}`, changeMessage: "Agora você tem %@ selos" }],
      secondaryFields: [
        { key: "cliente", label: "CLIENTE", value: c.name },
        { key: "premio", label: "PRÊMIO", value: store.reward },
      ],
      auxiliaryFields: [
        { key: "faltam", label: full ? "PRÊMIO" : "FALTAM", value: full ? "Liberado! Mostre no balcão" : `${left} ${left === 1 ? "selo" : "selos"}` },
        ...(c.gift ? [{ key: "presente", label: "PRESENTE", value: "Aniversário" }] : []),
      ],
      backFields: back,
    },
    barcodes: [{ format: "PKBarcodeFormatQR", message: c.serial, messageEncoding: "iso-8859-1", altText: "Mostre no balcão" }],
  };
  if (store.lat != null && store.lng != null)
    pass.locations = [{ latitude: Number(store.lat), longitude: Number(store.lng), relevantText: fill(store.near_text, store, c) }];

  const files = { "pass.json": Buffer.from(JSON.stringify(pass)) };
  const sizes = [["", 1], ["@2x", 2], ["@3x", 3]];
  for (const [suf, k] of sizes) {
    files[`icon${suf}.png`] = img.icon(store, 29 * k);
    files[`logo${suf}.png`] = img.logo(store, k);
    files[`strip${suf}.png`] = img.strip(store, c.stamps, 375, 123, k);
  }
  const manifest = {};
  for (const [n, b] of Object.entries(files)) manifest[n] = crypto.createHash("sha1").update(b).digest("hex");
  const m = JSON.stringify(manifest);
  const zip = new JSZip();
  for (const [n, b] of Object.entries(files)) zip.file(n, b);
  zip.file("manifest.json", m);
  zip.file("signature", signManifest(m));
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

// Tells the iPhones to fetch the new version. Returns tokens Apple says are gone.
async function push(tokens) {
  if (!tokens.length || !enabled()) return [];
  const c = creds();
  const host = process.env.APNS_HOST || "https://api.push.apple.com";
  const client = http2.connect(host, { key: c.key, cert: c.cert });
  client.on("error", (e) => console.warn("APNs conexão", e.message));
  const dead = [];
  try {
    await Promise.all(
      tokens.map(
        (t) =>
          new Promise((resolve) => {
            const r = client.request({
              ":method": "POST",
              ":path": `/3/device/${t}`,
              "apns-topic": process.env.APPLE_PASS_TYPE_ID,
              "content-type": "application/json",
            });
            r.setTimeout(8000, () => { r.close(); resolve(); });
            r.on("response", (h) => {
              if (h[":status"] === 410) dead.push(t);
              if (h[":status"] !== 200) console.warn("APNs", h[":status"], t.slice(0, 8));
            });
            r.on("error", (e) => { console.warn("APNs erro", e.message); resolve(); });
            r.on("close", resolve);
            r.resume();
            r.end("{}");
          })
      )
    );
  } finally {
    client.close();
  }
  return dead;
}

// Apple WWDR G4 intermediate certificate (public). Used when APPLE_WWDR is not set.
const WWDR_G4 = require("./wwdr");

module.exports = { enabled, buildPass, push };
