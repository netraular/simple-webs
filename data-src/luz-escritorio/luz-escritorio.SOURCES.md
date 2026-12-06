# Fuentes · luz-escritorio

Catálogo de lámparas de escritorio para `pages/luz-escritorio.html`, consultado el
**6 de diciembre de 2026**. No es una actualización automática: es una foto fija
de lo que había a la venta ese día.

- `raw/*.json` — un fichero por barrido de tiendas, formato en [`SCHEMA.md`](SCHEMA.md):
  `inicial` (primera selección), `amazon-flexos` (Amazon.es), `mediamarkt-worten-fnac`,
  `pccomponentes-eci-carrefour`, `ikea-bricolaje` (IKEA, Leroy Merlin, Brico Depôt,
  Lidl, Conforama), `hobby-arte` (Daylight, Goblin Trader, Green Stuff World, Bandua…),
  `barras-marcas` (barras de monitor, Xiaomi, Yeelight, Elgato, Logitech…).
- `reviews/*.json` — opiniones revisadas a fondo para los candidatos de menos de 100 €
  (Amazon, Reddit, YouTube, blogs): veredicto, quejas repetidas, mediciones independientes.
- `images.json` — enlace a la foto principal de cada ficha (`fetch-images.mjs`); la
  página la enlaza, no la copia.
- `overrides.json` — fusiones de duplicados, exclusiones y retoques manuales de nota.

Tiendas que bloquean `curl` (MediaMarkt, PcComponentes, El Corte Inglés, Carrefour,
Leroy Merlin, Worten…): `byparr-get.mjs` pide la página a Byparr, el navegador real que ya
corre en el clúster (namespace `media`, servicio `flaresolverr`), con
`kubectl -n media port-forward svc/flaresolverr 18191:8191`. Peticiones de una en una,
con pausa y caché de 12 h en `_work/pages/`. No se resuelven CAPTCHAs.

Los precios salen de la ficha de la tienda (confianza alta), de comparadores como
idealo.es (media) o de otra tienda europea o estimaciones (baja). Muchas tiendas
bloquean peticiones automáticas: MediaMarkt, PcComponentes, El Corte Inglés,
Carrefour, Leroy Merlin y Bauhaus se consultaron a través de buscadores.

Las notas 0–10 se calculan en `build-luz.mjs` con reglas fijas a partir de estos datos.
