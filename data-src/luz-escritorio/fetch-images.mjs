// Busca la foto principal de cada producto en las fichas de sus tiendas y guarda
// el enlace (no la imagen) en images.json: { "<nombre normalizado>": "https://…" }.
// La página la enlaza con referrerpolicy=no-referrer. Muchas tiendas (MediaMarkt,
// PcComponentes, El Corte Inglés…) bloquean peticiones automáticas: esas se quedan sin foto
// salvo que reviews/*.json traiga una. Uso: node fetch-images.mjs [--force]
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, "images.json");
const force = process.argv.includes("--force");
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const images = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
const products = [];
for (const f of readdirSync(join(here, "raw")).filter(f => f.endsWith(".json"))) {
  const j = JSON.parse(readFileSync(join(here, "raw", f), "utf8"));
  for (const p of (Array.isArray(j) ? j : j.products || [])) if (p && p.name) products.push(p);
}

function pick(html, url) {
  const dec = s => s.replace(/&amp;/g, "&").replace(/\\u002F/g, "/");
  const pats = /amazon\./.test(url)
    ? [/"hiRes":"(https:\/\/m\.media-amazon\.com\/images\/I\/[^"]+)"/, /data-old-hires="(https:\/\/[^"]+)"/, /"large":"(https:\/\/m\.media-amazon\.com\/images\/I\/[^"]+)"/,
       /<img[^>]+class="s-image"[^>]+src="(https:\/\/m\.media-amazon\.com\/images\/I\/[^"]+)"/, /<img[^>]+src="(https:\/\/m\.media-amazon\.com\/images\/I\/[^"]+)"[^>]+class="s-image"/]
    : [/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i, /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
       /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i];
  for (const re of pats) { const m = html.match(re); if (m && /^https:\/\//.test(dec(m[1]))) return dec(m[1]); }
  return null;
}

// curl y no fetch(): usa los certificados del sistema y descomprime igual que un navegador
const run = promisify(execFile);
async function grab(url) {
  try {
    const { stdout } = await run("curl", ["-s", "--compressed", "-L", "-m", "15", "-A", UA, "-H", "Accept-Language: es-ES,es;q=0.9", "-w", "\n%{http_code}", url], { maxBuffer: 64 << 20 });
    const code = stdout.slice(stdout.lastIndexOf("\n") + 1);
    return code === "200" ? pick(stdout, url) : null;
  } catch { return null; }
}

const todo = products.filter(p => force || (!images[norm(p.name)] && !/^https:\/\//.test(p.image || "")));
let found = 0;
const queue = [...todo];
await Promise.all(Array.from({ length: 5 }, async () => {
  while (queue.length) {
    const p = queue.shift();
    const urls = (p.stores || []).map(s => s.u).filter(u => /^https:\/\//.test(u || ""))
      .sort((a, b) => (/amazon\.es/.test(b) - /amazon\.es/.test(a)) || (/ikea|mi\.com|benq|redgrass/.test(b) - /ikea|mi\.com|benq|redgrass/.test(a)));
    for (const u of urls) {
      const img = await grab(u);
      if (img) { images[norm(p.name)] = img; found++; break; }
    }
  }
}));
writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries(images).sort()), null, 1) + "\n");
console.log(`fotos nuevas: ${found} de ${todo.length} · total ${Object.keys(images).length} de ${products.length}`);
