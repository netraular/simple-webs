// Junta raw/*.json (un fichero por barrido de tiendas), quita duplicados, calcula
// las notas 0-10 con reglas fijas a partir de las especificaciones y escribe
// ../../pages/data/luz-escritorio.json. Formato de entrada: SCHEMA.md.
// Ajustes manuales (fusiones, exclusiones, retoques de nota): overrides.json.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, "../../pages/data/luz-escritorio.json");
const CHECKED = "2026-12-06";

const overrides = existsSync(join(here, "overrides.json"))
  ? JSON.parse(readFileSync(join(here, "overrides.json"), "utf8"))
  : { exclude: [], alias: {}, adjust: {}, patch: {} };

const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const slug = s => norm(s).replace(/ /g, "-").slice(0, 48);
const num = v => (typeof v === "number" && isFinite(v) ? v : (typeof v === "string" && v.trim() && isFinite(+v) ? +v : null));
const clamp = (v, lo = 0, hi = 10) => Math.max(lo, Math.min(hi, v));
const round1 = v => Math.round(v * 10) / 10;

const STORE_NAMES = [
  [/amazon\.es/, "Amazon"], [/amazon\.(de|fr|it|ie|co\.uk)/, m => "Amazon." + m[1]],
  [/pccomponentes/, "PcComponentes"], [/mediamarkt/, "MediaMarkt"], [/canarias\.worten/, "Worten Canarias"], [/worten/, "Worten"], [/fnac/, "Fnac"],
  [/elcorteingles/, "El Corte Inglés"], [/carrefour/, "Carrefour"], [/ikea/, "IKEA"], [/leroymerlin/, "Leroy Merlin"],
  [/bricodepot/, "Brico Depôt"], [/bauhaus/, "Bauhaus"], [/lidl/, "Lidl"], [/aldi/, "Aldi"], [/conforama/, "Conforama"],
  [/aliexpress/, "AliExpress"], [/greenstuffworld/, "Green Stuff World"], [/redgrass/, "Redgrass"],
  [/daylightcompany/, "Daylight EU"], [/benq/, "BenQ"], [/mi\.com/, "Xiaomi"], [/dyson/, "Dyson"], [/yeelight/, "Yeelight"],
  [/philips-hue|philips\.es|philips\.com/, "Philips"], [/gerstaecker/, "Gerstaecker"], [/totenart/, "Totenart"],
  [/dungeonmarvels/, "Dungeon Marvels"], [/goblintrader/, "Goblin Trader"], [/jacksonsart/, "Jackson's"],
  [/artemiranda/, "Artemiranda"], [/elgato/, "Elgato"], [/logitech/, "Logitech"], [/cultura\.com/, "Cultura"],
  [/piranhasupplies/, "Piranha Supplies"], [/idealo/, "idealo"]
];
function storeName(s, u) {
  let host = "";
  try { host = new URL(u).hostname; } catch { return s || "Shop"; }
  for (const [re, name] of STORE_NAMES) { const m = host.match(re); if (m) return typeof name === "function" ? name(m) : name; }
  return s || host.replace(/^www\./, "");
}

// ---------- reglas de puntuación (0-10) ----------
function scoreColor(d) {
  let s;
  if (d.cri == null) s = 3.5;
  else if (d.cri >= 98) s = 10;
  else if (d.cri >= 95) s = 8.5 + (d.cri - 95) * 0.5;
  else if (d.cri >= 90) s = 6.5 + (d.cri - 90) * 0.4;
  else if (d.cri >= 80) s = 4 + (d.cri - 80) * 0.25;
  else s = 3;
  if (d.cct_max == null) s -= 0.5;
  else if (d.cct_max < 5000) s -= 1.5;          // sin luz de día: los colores se ven amarillos
  if (d.r9 != null) { if (d.r9 >= 90) s += 0.5; else if (d.r9 < 60) s -= 1.5; }
  return clamp(s);
}
// Un LED de escritorio decente da ~80-110 lm/W. Si la ficha promete más de 120 lm/W,
// se cuenta lo creíble (W × 100); si no publica vatios, sus lúmenes cuentan un 15 % menos.
const LM_PER_W = 100;
// Alimentada por USB (5 V): un cargador normal da 10-12 W como mucho (5 V × 2,4 A), así que
// pasa de ~1200 lm no es creíble aunque la ficha lo diga. Un puerto USB de carga no cuenta.
const USB_W = 12;
// Con bombilla (casquillo E27/E14/GU10) frente a LED integrado: se puede cambiar la bombilla
const BULB_NAME = /\+|bombilla|\be27\b|\be14\b|\bgu10\b|solhetta|kajplats|lexman/i;
const isBulb = d => BULB_NAME.test(d.name) || !!d.bare_bulb
  || /para bombilla|bombilla no especificada|bombilla de hasta|casquillo e/i.test([d.summary, ...(d.pros || []), ...(d.cons || [])].join(" "));
function isUsbPowered(d) {
  if (d.mount === "monitor") return true;          // las barras de monitor van todas por USB
  const t = [d.name, d.summary, ...(d.pros || []), ...(d.cons || [])].join(" ").toLowerCase();
  return /alimentaci[oó]n (por )?usb|por usb\b|usb 5 ?v|usb[- ]powered|(flexo|barra|pinza|luz|lamparita|l[aá]mpara(?: led)?)(?: de pinza| de escritorio)? usb/.test(t);
}
function effLumens(d) {
  const usb = isUsbPowered(d);
  const W = d.power_w && usb ? Math.min(d.power_w, USB_W) : d.power_w;
  let e;
  if (d.lumens) {
    // las bombillas E27/E14/GU10 modernas sí llegan a 150-210 lm/W; los LED integrados rara vez pasan de 120
    const bulb = BULB_NAME.test(d.name);
    const max = bulb ? 210 : 120, fair = bulb ? 160 : LM_PER_W;
    if (W) e = d.lumens > W * max ? { lm: W * fair, est: false, capped: true } : { lm: d.lumens, est: false };
    else e = { lm: d.lumens * 0.85, est: false, unverified: true };
  } else {
    const ests = [];
    if (d.lux) ests.push(d.lux * Math.pow((d.lux_cm || 45) / 100, 2) * 2.5);
    if (W) ests.push(W * 60);
    e = ests.length ? { lm: Math.max(...ests), est: true } : null;
  }
  if (e && usb && e.lm > USB_W * LM_PER_W) e = { ...e, lm: USB_W * LM_PER_W, capped: !e.est, unverified: false, usb: true };
  return e;
}
// Con batería: la luz suele ser más floja y baja al descargarse. El dueño prefiere enchufe.
function isBattery(d) {
  const t = [d.name, d.summary, ...(d.pros || []), ...(d.cons || [])].join(" ").toLowerCase();
  return /recargable|bater[ií]a|rechargeable|battery|cordless/.test(t) && !/sin bater[ií]a/.test(t);
}
function scoreLuz(d) {
  const e = effLumens(d);
  // la nota de luz es sobre todo potencia creíble; la cobertura (dos focos, barra ancha) suma poco
  let s = e ? 3 + 2 * Math.log2(e.lm / 250) : 4.5;
  if (e && e.est) s = Math.min(s - 0.5, 6.5);    // sin lúmenes publicados: estimación prudente
  if (d.heads >= 2 || d.head_cm >= 55) s += 0.5;
  if (d.bare_bulb) s -= 1.5;
  if (d.magnifier) s -= 1.5;                      // luz concentrada en la lente
  if (d.mount === "monitor") s -= 1;              // cae delante del teclado, no se orienta
  if (isBattery(d)) s -= 1.5;
  return clamp(s, 2);
}
function scoreAjuste(d) {
  if (d.mount === "monitor") return 2.5;
  let s = { "articulado": 7, "cuello-flexible": 5.5, "fijo": 3.5, "ninguno": 2.5 }[d.arm] ?? 5;
  if (d.mount === "pinza" || d.mount === "ambos") s += 1;
  if (d.reach_cm >= 90) s += 1; else if (d.reach_cm >= 70) s += 0.5;
  if (d.heads >= 2) s += 0.5;
  return clamp(s);
}
// AliExpress a menudo solo publica ventas ("5000+ vendidos"): ~1 opinión por cada 10 ventas
function soldCount(d) {
  const m = String(d.price_note || "").match(/(\d[\d.,]*)\s*(mil|k)?\s*\+?\s*vendid/i);
  if (!m) return null;
  let n = parseFloat(m[1].replace(/\./g, "").replace(",", "."));
  if (m[2]) n *= 1000;
  return isFinite(n) ? n : null;
}
function scorePopular(d) {
  const n = d.reviews || (soldCount(d) ? soldCount(d) / 10 : 0);
  if (!n) return 2.5;                              // sin opiniones publicadas: poco contrastada
  let s = 0.5 + 2 * Math.log10(n);                 // 10 → 2,5 · 100 → 4,5 · 1000 → 6,5 · 10 000 → 8,5
  // en AliExpress casi todo tiene 4,8-4,9: se descuentan 0,4 para que 4,9 valga como un 4,5 de Amazon
  const rating = d.rating != null && /aliexpress/i.test(d.rating_source || "") ? d.rating - 0.4 : d.rating;
  if (rating != null) s += (rating - 4.5) * 3;
  return clamp(s, 1);
}
function scorePantalla(d) {
  let s = 5;
  if (d.screen_friendly || d.mount === "monitor") s += 2.5;
  if (d.flicker_free === true) s += 1; else if (d.flicker_free === false) s -= 1;
  if (d.cct_min != null && d.cct_max != null) {
    if (d.cct_min <= 3000 && d.cct_max >= 5000) s += 1;
    else if (d.cct_min >= 5000) s -= 0.5;
  }
  if (d.bare_bulb) s -= 2;
  if (d.magnifier) s -= 1.5;
  if (d.dimmable === false) s -= 1;
  return clamp(s);
}

// ---------- carga ----------
const rawDir = join(here, "raw");
const products = [], offers = [];
for (const f of readdirSync(rawDir).filter(f => f.endsWith(".json")).sort()) {
  const j = JSON.parse(readFileSync(join(rawDir, f), "utf8"));
  const list = Array.isArray(j) ? j : (j.products || []);
  list.forEach(p => products.push({ ...p, _src: f }));
  (j.extra_offers || []).forEach(o => offers.push({ ...o, _src: f }));
}

// opiniones revisadas a mano (reviews/*.json) y fotos (images.json, de fetch-images.mjs)
const reviews = new Map();
const revDir = join(here, "reviews");
if (existsSync(revDir)) for (const f of readdirSync(revDir).filter(f => f.endsWith(".json")).sort())
  for (const r of JSON.parse(readFileSync(join(revDir, f), "utf8"))) if (r && r.name) reviews.set(norm(r.name), r);
const images = existsSync(join(here, "images.json")) ? JSON.parse(readFileSync(join(here, "images.json"), "utf8")) : {};

const warn = [];
const byKey = new Map();
for (const p0 of products) {
  if (!p0 || !p0.name) continue;
  let key = norm(p0.name);
  if (overrides.alias[key]) key = overrides.alias[key];
  if (overrides.exclude.includes(key)) continue;
  const p = { ...p0, ...(overrides.patch[key] || {}) };
  for (const k of ["price_eur","cri","r9","cct_min","cct_max","lumens","lux","lux_cm","power_w","head_cm","heads","reach_cm","rating","reviews"]) p[k] = num(p[k]);
  p.heads = p.heads || 1;
  p.stores = (p.stores || []).filter(st => st && /^https:\/\//.test(st.u || "")).map(st => ({ s: storeName(st.s, st.u), u: st.u, price: num(st.price) }));
  if (!["flexo","hobby","barra"].includes(p.type)) { warn.push(`tipo raro (${p.type}): ${p.name}`); p.type = p.mount === "monitor" ? "barra" : "flexo"; }
  const prev = byKey.get(key);
  if (prev) {
    // mismo producto desde otro barrido: juntar tiendas y quedarse con el dato más completo
    for (const st of p.stores) if (!prev.stores.some(x => x.u === st.u)) prev.stores.push(st);
    for (const [k, v] of Object.entries(p)) if (prev[k] == null && v != null) prev[k] = v;
    if (p.price_eur != null && (prev.price_eur == null || p.price_eur < prev.price_eur)) { prev.price_eur = p.price_eur; prev.price_note = p.price_note; prev.price_confidence = p.price_confidence; }
    prev._src += "," + p._src;
  } else byKey.set(key, p);
}

// ofertas extra de productos que ya estaban
for (const o of offers) {
  const k = overrides.alias[norm(o.name)] || norm(o.name);
  const target = byKey.get(k) || [...byKey.entries()].find(([kk]) => kk.includes(k) || k.includes(kk))?.[1];
  if (!target || !/^https:\/\//.test(o.u || "")) { warn.push(`oferta sin producto: ${o.name} (${o._src})`); continue; }
  if (!target.stores.some(x => x.u === o.u)) target.stores.push({ s: storeName(o.s, o.u), u: o.u, price: num(o.price) });
}

const out = [];
const ids = new Set();
for (const [key, p] of byKey) {
  // price_eur es el precio del producto completo (p. ej. lámpara + bombilla); las tiendas pueden listar piezas sueltas
  const storePrices = p.stores.map(s => s.price).filter(v => v != null && v > 0);
  const price = p.price_eur > 0 ? [p.price_eur] : storePrices;
  if (!price.length) { warn.push(`sin precio, fuera: ${p.name}`); continue; }
  if (!p.stores.length) { warn.push(`sin tienda, fuera: ${p.name}`); continue; }
  const rv = reviews.get(key) || reviews.get(norm(p.name));
  if (rv) {
    if (num(rv.reviews) && (!p.reviews || num(rv.reviews) > p.reviews)) { p.reviews = num(rv.reviews); p.rating = num(rv.rating) ?? p.rating; p.rating_source = rv.rating_source || p.rating_source; }
    if (rv.measured && num(rv.measured.lumens)) p.lumens = num(rv.measured.lumens);   // medición independiente manda sobre la ficha
    if (rv.measured && num(rv.measured.cri)) p.cri = num(rv.measured.cri);
  }
  let id = slug(p.name); while (ids.has(id)) id += "-2"; ids.add(id);
  const adj = overrides.adjust[key] || {};
  const s = {
    color: round1(clamp(scoreColor(p) + (adj.color || 0))),
    luz: round1(clamp(scoreLuz(p) + (adj.luz || 0))),
    ajuste: round1(clamp(scoreAjuste(p) + (adj.ajuste || 0))),
    pantalla: round1(clamp(scorePantalla(p) + (adj.pantalla || 0))),
    popular: round1(clamp(scorePopular(p) - Math.min(3, 1.5 * (rv?.red_flags || []).filter(Boolean).length) + (adj.popular || 0)))
  };
  const e = effLumens(p);
  p.stores.sort((a, b) => (a.price ?? 1e9) - (b.price ?? 1e9));
  // una entrada por tienda (las variantes de color repiten tienda): la más barata
  p.stores = p.stores.filter((st, i, arr) => arr.findIndex(x => x.s === st.s) === i);
  out.push({
    id, name: p.name, brand: p.brand || null, type: p.type,
    price: Math.min(...price), priceConf: p.price_confidence || "media", priceNote: p.price_note || "",
    stores: p.stores, cri: p.cri, r9: p.r9,
    cct: p.cct_min != null && p.cct_max != null ? [p.cct_min, p.cct_max] : null,
    lumens: p.lumens, lmEst: e && e.est ? Math.round(e.lm / 50) * 50 : null,
    lmCapped: e && e.capped ? Math.round(e.lm) : null, lmUnverified: !!(e && e.unverified), battery: isBattery(p), bulb: isBulb(p), usb: isUsbPowered(p), lmCapUsb: !!(e && e.usb), lux: p.lux, luxCm: p.lux_cm, power: p.power_w,
    headCm: p.head_cm, heads: p.heads, arm: p.arm || null, reach: p.reach_cm, mount: p.mount || null,
    dimmable: p.dimmable !== false, screen: !!(p.screen_friendly || p.mount === "monitor"), flicker: p.flicker_free ?? null,
    bareBulb: !!p.bare_bulb, magnifier: !!p.magnifier, diopters: p.diopters || null,
    rating: p.rating, reviews: p.reviews, ratingSrc: p.rating_source || null,
    why: p.summary || "", pros: (p.pros || []).slice(0, 3), cons: (p.cons || []).slice(0, 3),
    specUrls: (p.spec_urls || []).filter(u => /^https:\/\//.test(u)).slice(0, 3), conf: p.confidence || "media", s,
    image: [rv?.image, images[key], images[norm(p.name)], p.image].find(u => /^https:\/\//.test(u || "")) || null,
    review: rv ? {
      verdict: rv.verdict || "", pros: (rv.user_pros || []).slice(0, 3), cons: (rv.user_cons || []).slice(0, 3),
      flags: (rv.red_flags || []).filter(Boolean).slice(0, 3), note: rv.measured?.note || null,
      urls: (rv.review_urls || []).filter(u => /^https:\/\//.test(u)).slice(0, 3), conf: rv.confidence || "media"
    } : null
  });
}

// Se traduce al final: las reglas de arriba buscan palabras en español.
const english = Object.assign({}, ...readdirSync(join(here, "english")).sort().map(f => JSON.parse(readFileSync(join(here, "english", f), "utf8"))));
const untranslated = new Set();
const en = v => {
  if (Array.isArray(v)) return v.map(en);
  if (typeof v !== "string" || !v.trim()) return v;
  if (!Object.hasOwn(english, v)) { untranslated.add(v); return v; }
  return english[v].replace(/(\d[\d.,]*)\s?€(?!\d)/g, "€$1");
};
for (const d of out) {
  for (const k of ["name", "priceNote", "ratingSrc", "pros", "cons"]) d[k] = en(d[k]);
  if (d.review) for (const k of ["verdict", "pros", "cons", "flags", "note"]) d.review[k] = en(d.review[k]);
}
if (untranslated.size) warn.push(`${untranslated.size} textos sin traducir en english/: ${[...untranslated].slice(0, 10).join(" | ")}`);

writeFileSync(OUT, JSON.stringify({ checked: CHECKED, count: out.length, products: out }, null, 0) + "\n");
console.log(`${out.length} productos → ${OUT}`);
const byType = out.reduce((a, d) => (a[d.type] = (a[d.type] || 0) + 1, a), {});
console.log("por tipo:", byType);
const stores = new Map(); out.forEach(d => new Set(d.stores.map(s => s.s)).forEach(s => stores.set(s, (stores.get(s) || 0) + 1)));
console.log("por tienda:", Object.fromEntries([...stores].sort((a, b) => b[1] - a[1])));
if (warn.length) console.log("avisos:\n  " + warn.join("\n  "));
