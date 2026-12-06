// Descarga una página a través de Byparr (navegador real del clúster, namespace media,
// API compatible con FlareSolverr) para tiendas que bloquean curl. Guarda el HTML en
// _work/pages/ y saca los datos estructurados (JSON-LD Product / ItemList) a stdout.
//
// Antes: kubectl -n media port-forward svc/flaresolverr 18191:8191
// Uso:   node byparr-get.mjs <url> [nombre-fichero]   → imprime JSON {status,title,file,products:[…]}
//
// Una petición cada vez y con pausa: el navegador del clúster es compartido con Prowlarr.
import { mkdirSync, writeFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const here = dirname(fileURLToPath(import.meta.url));
const BYPARR = process.env.BYPARR || "http://127.0.0.1:18191/v1";
const [url, name] = process.argv.slice(2);
if (!url) { console.error("uso: node byparr-get.mjs <url> [nombre]"); process.exit(2); }

const dir = join(here, "_work", "pages");
mkdirSync(dir, { recursive: true });
const file = join(dir, (name || url.replace(/^https?:\/\//, "").replace(/[^a-z0-9]+/gi, "_").slice(0, 120)) + ".html");

// caché de 12 h para no repetir peticiones a la tienda
let html = null, status = "cache";
if (existsSync(file) && Date.now() - statSync(file).mtimeMs < 12 * 3600e3) html = readFileSync(file, "utf8");
else {
  const run = promisify(execFile);
  const body = JSON.stringify({ cmd: "request.get", url, maxTimeout: 90000 });
  // flock: si varios procesos usan el script a la vez, esperan turno (Byparr es un solo navegador)
  const { stdout } = await run("flock", ["/tmp/luz-byparr.lock", "curl", "-s", "-m", "150", "-X", "POST", BYPARR, "-H", "Content-Type: application/json", "-d", body], { maxBuffer: 256 << 20 });
  const j = JSON.parse(stdout);
  status = `${j.status} ${j.solution?.status ?? ""}`.trim();
  html = j.solution?.response || "";
  if (html) writeFileSync(file, html);
  await new Promise(r => setTimeout(r, 2500));      // pausa entre peticiones
}

const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim().replace(/\s+/g, " ") || null;
const products = [];
const walk = n => {
  if (!n || typeof n !== "object") return;
  if (Array.isArray(n)) return n.forEach(walk);
  const t = [].concat(n["@type"] || []);
  if (t.includes("Product")) {
    const o = [].concat(n.offers || [])[0] || {};
    products.push({
      name: n.name || null, brand: typeof n.brand === "object" ? n.brand?.name : n.brand || null,
      url: n.url || o.url || null, image: [].concat(n.image || [])[0] || null,
      price: o.price ?? o.lowPrice ?? null, availability: o.availability || null, sku: n.sku || null,
      rating: n.aggregateRating?.ratingValue ?? null, reviews: n.aggregateRating?.reviewCount ?? n.aggregateRating?.ratingCount ?? null,
      description: typeof n.description === "string" ? n.description.slice(0, 3000) : null
    });
  }
  for (const v of Object.values(n)) if (v && typeof v === "object") walk(v);
};
for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
  try { walk(JSON.parse(m[1])); } catch { /* bloque JSON-LD roto: se ignora */ }
}
console.log(JSON.stringify({ status, title, file, bytes: html.length, products }, null, 1));
