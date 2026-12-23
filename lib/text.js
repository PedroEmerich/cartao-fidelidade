// Fills {nome}, {selos}, {meta}, {faltam}, {dias}, {premio}, {loja} in store texts.
function fill(t, store, c = {}, extra = {}) {
  const first = String(c.name || "").trim().split(/\s+/)[0] || "";
  const map = {
    nome: first,
    selos: c.stamps ?? 0,
    meta: store.goal,
    faltam: Math.max(0, store.goal - (c.stamps ?? 0)),
    premio: store.reward,
    loja: store.name,
    dias: extra.dias ?? "",
  };
  return String(t || "").replace(/\{(\w+)\}/g, (m, k) => (k in map ? String(map[k]) : m));
}
const digits = (s) => String(s || "").replace(/\D/g, "");
module.exports = { fill, digits };
