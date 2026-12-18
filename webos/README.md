# Notflix para webOS TV — 0.4.0

Port independiente de la interfaz Android.

## Implementado
- Interfaz y navegación con mando.
- Importación y almacenamiento de manifiestos Nuvio y código de scrapers.
- Reproductor de prueba HTML5 con URL directa MP4/HLS, controles nativos y mensajes de error.

## Runtime de complementos
Android ejecuta cada scraper con QuickJS, lo envuelve como módulo CommonJS y llama a `module.exports.getStreams(tmdbId, mediaType, season, episode)`. Antes registra APIs anfitrionas: identificador y ajustes del scraper, TMDB API key, argumentos, captura de resultados, timers, fetch, URL, crypto, DOM/Cheerio y WASM.

El runtime web equivalente aún no existe. Los scrapers importados se almacenan, pero no se evalúan. No se debe ejecutar código remoto arbitrario en el contexto principal del televisor. La compatibilidad completa podría requerir QuickJS compilado a WebAssembly y un puente aislado de APIs.

## Reproductor
Usa HTMLVideoElement. La compatibilidad depende de firmware, contenedor, códec, perfil, audio, DRM y servidor. No admite DRM, torrents ni cabeceras HTTP personalizadas. HLS solo funcionará si el navegador del televisor lo soporta nativamente. No se ha probado aún en el LG B9.

## Pendiente
Validar en televisor real, integrar TMDB con una API key del usuario, desarrollar runtime compatible y adaptar fuentes al reproductor.
