// Draws card images (icon, logo, stamp strip) as PNG from SVG.
const { Resvg } = require("@resvg/resvg-js");

const ICONS = {
  car: "M5 11l1.6-4.4A2 2 0 0 1 8.5 5h7a2 2 0 0 1 1.9 1.6L19 11a2 2 0 0 1 2 2v4h-2v1.5a1.5 1.5 0 0 1-3 0V17H8v1.5a1.5 1.5 0 0 1-3 0V17H3v-4a2 2 0 0 1 2-2zm2.2 0h9.6l-1.2-3.6a.6.6 0 0 0-.6-.4H9a.6.6 0 0 0-.6.4zM6.5 15a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zm11 0a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z",
  cut: "M6.5 3a3.5 3.5 0 0 1 3.2 4.9L12 10.2l7-7h3L9.7 15.5A3.5 3.5 0 1 1 7.9 14l2.3-2.3-2.3-2.3A3.5 3.5 0 1 1 6.5 3zm0 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm0 11a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm7.6-3.7L22 20.8h-3l-6.4-6.9z",
  ice: "M12 2a5 5 0 0 1 4.9 4A3.5 3.5 0 0 1 17 13H7a3.5 3.5 0 0 1 .1-7A5 5 0 0 1 12 2zM7.6 14.5h8.8L12 23z",
  cup: "M4 8h13v5a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6zm13 1h1.5a2.5 2.5 0 0 1 0 5H17v-2h1.5a.5.5 0 0 0 0-1H17zM3 20h15v2H3z",
  paw: "M12 11c3 0 6 4.5 6 7a3 3 0 0 1-3 3c-1.2 0-2-.6-3-.6s-1.8.6-3 .6a3 3 0 0 1-3-3c0-2.5 3-7 6-7zM6 7.5a2 2 0 1 1-.01 4.01A2 2 0 0 1 6 7.5zm12 0a2 2 0 1 1-.01 4.01A2 2 0 0 1 18 7.5zM9 3a2 2 0 1 1-.01 4.01A2 2 0 0 1 9 3zm6 0a2 2 0 1 1-.01 4.01A2 2 0 0 1 15 3z",
  star: "M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.4 9 8.6z",
  bag: "M6 7V6a6 6 0 0 1 12 0v1h3l-1 15H4L3 7zm2 0h8V6a4 4 0 0 0-8 0z",
  heart: "M12 21s-9-5.6-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.4-9 12-9 12z",
  food: "M7 2h2v7a2 2 0 0 1-1 1.7V22H6V10.7A2 2 0 0 1 5 9V2h2v6h0zM15 2c2.5 0 4 3 4 7 0 2-1 3-2 3.5V22h-2z",
  gym: "M2 10h2V7h3v10H4v-3H2zm20 0h-2V7h-3v10h3v-3h2zM8 11h8v2H8z",
};
const ICON_NAMES = Object.keys(ICONS);

const png = (svg, width) => new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();
const glyph = (name, fill, x, y, s) =>
  `<g transform="translate(${x} ${y}) scale(${s / 24})"><path d="${ICONS[name] || ICONS.star}" fill="${fill}"/></g>`;

// True when white text would be hard to read on this color.
function light(hex) {
  const v = parseInt(String(hex).replace("#", ""), 16);
  const [r, g, b] = [16, 8, 0].map((s) => ((v >> s) & 255) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.62;
}

function shade(hex, f) {
  const v = parseInt(hex.replace("#", ""), 16);
  const c = [16, 8, 0].map((s) => Math.round(((v >> s) & 255) * f));
  return "#" + c.map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, "0")).join("");
}

// A data URL the store uploaded (PNG or JPEG), or null.
const DATA = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;
const own = (v) => (typeof v === "string" && DATA.test(v) ? v : null);
const pic = (href, x, y, w, h, clip) =>
  `<image href="${href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"${clip ? ` clip-path="url(#${clip})"` : ""}/>`;

// Store mark inside a box: uploaded picture (clipped) or the built-in glyph.
function mark(store, fill, x, y, s, shape) {
  const im = own(store.icon_img);
  if (!im) return glyph(store.icon, fill, x, y, s);
  const id = "m" + Math.round(x * 7 + y * 13 + s);
  const clip = shape === "circle"
    ? `<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s / 2}"/>`
    : `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.22}"/>`;
  return `<defs><clipPath id="${id}">${clip}</clipPath></defs>${pic(im, x, y, s, s, id)}`;
}

// Square app-style icon (Apple icon.png, favicon).
function icon(store, size) {
  const im = own(store.icon_img);
  const lg = own(store.logo_img);
  // Own icon first; else the store logo, whole, on the card color; else the built-in glyph.
  const inner = im
    ? `<defs><clipPath id="r"><rect width="100" height="100" rx="22"/></clipPath></defs><rect width="100" height="100" rx="22" fill="#fff"/>${pic(im, 0, 0, 100, 100, "r")}`
    : lg
    ? `<rect width="100" height="100" rx="22" fill="${store.color}"/><image href="${lg}" x="12" y="12" width="76" height="76" preserveAspectRatio="xMidYMid meet"/>`
    : `<rect width="100" height="100" rx="22" fill="${store.color}"/>${glyph(store.icon, "#fff", 16, 16, 68)}`;
  return png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${inner}</svg>`, size);
}

// Width / height of a PNG or JPEG data URL (1 when unknown).
function ratio(dataUrl) {
  const b = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  if (b.readUInt32BE(0) === 0x89504e47) return b.readUInt32BE(16) / b.readUInt32BE(20);
  for (let i = 2; i < b.length - 9;) {
    if (b[i] !== 0xff) break;
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc3) return b.readUInt16BE(i + 7) / b.readUInt16BE(i + 5);
    i += 2 + len;
  }
  return 1;
}

// Logo at the top left of the Apple card. k = scale (1, 2 or 3).
// An uploaded wide logo fills Apple's 160 x 50 pt box; otherwise the square mark.
function logo(store, k) {
  const wide = own(store.logo_img);
  if (wide) {
    // Size the box to the logo itself, so the store name sits right next to it (no empty gap).
    const W = Math.max(30, Math.min(160, Math.round(50 * ratio(wide))));
    return png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 50"><image href="${wide}" x="0" y="0" width="${W}" height="50" preserveAspectRatio="xMidYMid meet"/></svg>`, W * k);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50">${mark(store, "#fff", 5, 5, 40, "square")}</svg>`;
  return png(svg, 50 * k);
}

// Round logo for Google Wallet.
function glogo(store) {
  const inner = own(store.icon_img) ? mark(store, "", 0, 0, 100, "circle") : glyph(store.icon, store.color, 18, 18, 64);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#fff"/>${inner}</svg>`;
  return png(svg, 660);
}

// Stamp strip. w x h in points, scale k.
function strip(store, n, w, h, k) {
  const goal = store.goal;
  const rows = goal > 6 ? 2 : 1;
  const per = Math.ceil(goal / rows);
  const d = Math.min((w * 0.86) / per * 0.8, (h * 0.8) / rows * 0.82);
  const gx = d * 0.28, gy = d * 0.22;
  const totalW = per * d + (per - 1) * gx, totalH = rows * d + (rows - 1) * gy;
  const x0 = (w - totalW) / 2, y0 = (h - totalH) / 2;
  const bg = own(store.bg_img);
  const dim = Math.max(0, Math.min(80, Number(store.bg_dim ?? 35))) / 100;
  let dots = "";
  for (let i = 0; i < goal; i++) {
    const row = Math.floor(i / per), col = i % per;
    const cx = x0 + col * (d + gx) + d / 2, cy = y0 + row * (d + gy) + d / 2;
    if (i < n) {
      dots += `<circle cx="${cx}" cy="${cy + d * 0.04}" r="${d / 2}" fill="#000" opacity=".18"/><circle cx="${cx}" cy="${cy}" r="${d / 2}" fill="#fff"/>`;
      dots += own(store.icon_img)
        ? mark(store, "", cx - d * 0.36, cy - d * 0.36, d * 0.72, "circle")
        : glyph(store.icon, store.color, cx - d * 0.31, cy - d * 0.31, d * 0.62);
    } else {
      dots += `<circle cx="${cx}" cy="${cy}" r="${d / 2 - 1.5}" fill="${bg ? "rgba(0,0,0,.18)" : "none"}" stroke="#fff" stroke-opacity=".8" stroke-width="2.4" stroke-dasharray="5 4"/>`;
    }
  }
  const back = bg
    ? `<rect width="${w}" height="${h}" fill="${store.color}"/>${pic(bg, 0, 0, w, h)}<rect width="${w}" height="${h}" fill="#000" opacity="${dim}"/>`
    : `<rect width="${w}" height="${h}" fill="url(#g)"/>`;
  // Frosted glass panel behind the stamps: blurred copy of the background, light tint, thin edge.
  const pad = d * 0.34;
  const gxp = Math.max(4, x0 - pad), gyp = Math.max(4, y0 - pad);
  const gw = Math.min(w - 8, totalW + pad * 2), gh = Math.min(h - 8, totalH + pad * 2), gr = Math.min(22, gh * 0.22);
  const under = bg ? `${pic(bg, 0, 0, w, h)}<rect width="${w}" height="${h}" fill="#000" opacity="${dim}"/>` : `<rect width="${w}" height="${h}" fill="url(#g)"/>`;
  const glass = `<g clip-path="url(#gl)"><g filter="url(#bl)">${under}</g><rect x="${gxp}" y="${gyp}" width="${gw}" height="${gh}" fill="#fff" opacity=".16"/></g>`
    + `<rect x="${gxp + 0.6}" y="${gyp + 0.6}" width="${gw - 1.2}" height="${gh - 1.2}" rx="${gr}" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="1.2"/>`;
  const defs = `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${store.color}"/><stop offset="1" stop-color="${shade(store.color, 0.78)}"/></linearGradient>`
    + `<clipPath id="gl"><rect x="${gxp}" y="${gyp}" width="${gw}" height="${gh}" rx="${gr}"/></clipPath><filter id="bl" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${Math.max(3, d * 0.22)}"/></filter>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${back}<rect x="${gxp}" y="${gyp + 3}" width="${gw}" height="${gh}" rx="${gr}" fill="#000" opacity=".12"/>${glass}${dots}</svg>`;
  return png(svg, Math.round(w * k));
}

// Raw uploaded picture as a buffer (for pages).
function raw(v) {
  const im = own(v);
  return im ? { type: "image/" + im.slice(11, im.indexOf(";")), buf: Buffer.from(im.slice(im.indexOf(",") + 1), "base64") } : null;
}

module.exports = { light, ICONS, ICON_NAMES, DATA, icon, logo, glogo, strip, raw };
