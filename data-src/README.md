# data-src

Scripts and raw sources that generate `pages/data/`, one folder per web. Each
folder is self-contained: its scripts resolve paths relative to themselves, write
into `../../pages/data/`, and keep their download cache in their own `_work/`
(git-ignored).

| Folder | Feeds | Writes to `pages/data/` | Run |
|---|---|---|---|
| [`mercados/`](mercados/) | `sp500-rendimientos.html`, `invertir-ya-o-esperar.html` | `mercados.json` | `node build-mercados.mjs` · `node test-mercados.mjs` |
| [`donde-vivir-barcelona/`](donde-vivir-barcelona/) | `donde-vivir-barcelona.html` | `zonas*.json`, `rutas.json`, `iso-*.json`, `linies.json` and the pipeline inputs | ordered pipeline, see the root [`README.md`](../README.md#data-files) |
| [`auroras/`](auroras/) | `auroras.html` | `auroras.json` | `node build-auroras.mjs` · `node test-auroras.mjs` |
| [`comparador-paises/`](comparador-paises/) | `comparador-paises.html` | — (data lives inside the page) | `node test-comparador.mjs` |
| [`gpus-cex/`](gpus-cex/) | `gpus-cex.html` | `gpus-cex.json` | `node build-gpus.mjs` · `node test-gpus.mjs` (offline snapshot rebuild, not a live refresh) |
| [`luz-escritorio/`](luz-escritorio/) | `luz-escritorio.html` | `luz-escritorio.json` | `node fetch-images.mjs` · `node build-luz.mjs` (snapshot fijo, no se refresca solo) |
| [`inferencia-estadistica/`](inferencia-estadistica/) | `inferencia-estadistica.html` | optional `_work/lecturas/` subtitle and narration exports | `npm ci --ignore-scripts` · `npm test` · `node export-lecturas.mjs` |

`fire-calculator.html` and `calculadora-estilo-vida.html` have no data pipeline.

A new web with data gets its own folder here, with a `build-*` script, a
`test-*` check and a `*.SOURCES.md`.
