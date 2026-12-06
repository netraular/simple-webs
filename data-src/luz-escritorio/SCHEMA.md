# Formato de cada producto (raw/*.json = array JSON de objetos)

{
  "name": "Nombre comercial corto (marca + modelo)",
  "brand": "Marca",
  "type": "flexo | hobby | barra",        // flexo = lámpara de escritorio general; hobby = pensada para manualidades/pintura/arte (incluye lupas); barra = barra de monitor
  "price_eur": 49.99,                      // número; mejor precio actual visto en una tienda que venda en España
  "price_confidence": "alta | media | baja",  // alta = visto hoy en la ficha; media = comparador/listado; baja = estimado u otro país
  "price_note": "dónde y cuándo se vio (corto, español)",
  "stores": [{"s": "MediaMarkt", "u": "https://...ficha exacta del producto...", "price": 49.99}],
  "cri": 95,                // número o null (si dicen ">95" pon 95; "Ra90" → 90)
  "r9": null,               // número o null
  "cct_min": 2700, "cct_max": 6500,   // K; si es fija pon el mismo valor en ambos; null si no se publica
  "lumens": 1000,           // número o null
  "lux": 1200, "lux_cm": 45,           // iluminancia publicada y distancia en cm (null si no hay)
  "power_w": 12,            // número o null
  "head_cm": 40,            // ancho del cabezal o barra en cm (null si no se sabe)
  "heads": 1,               // nº de cabezales/barras
  "arm": "articulado | cuello-flexible | fijo | ninguno",   // ninguno = barra de monitor
  "reach_cm": 80,           // alcance o altura máxima del brazo, null si no se publica
  "mount": "pinza | base | ambos | monitor",
  "dimmable": true,
  "screen_friendly": true,  // óptica asimétrica, modo pantalla o barra de monitor (sin reflejos en el monitor)
  "flicker_free": true,     // true/false/null (null = no se publica)
  "bare_bulb": false,       // true si lleva bombilla a la vista (deslumbra)
  "magnifier": false, "diopters": null,
  "rating": 4.5, "reviews": 1234, "rating_source": "Amazon.es",
  "summary": "Una frase en español de ≤ 90 caracteres: para quién es.",
  "pros": ["≤ 35 caracteres", "≤ 35 caracteres"],
  "cons": ["≤ 35 caracteres", "≤ 35 caracteres"],
  "spec_urls": ["https://..."],
  "image": "https://… foto principal del producto (opcional)",
  "confidence": "alta | media | baja"     // fiabilidad de las especificaciones
}
