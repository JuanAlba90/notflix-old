# Notflix para webOS TV — 0.5.3

Port independiente de la interfaz Android, orientado a webOS TV 4.x (Chromium 53).

## Implementado
- Interfaz y navegación con mando.
- Importación y almacenamiento de manifiestos Nuvio y código de scrapers.
- Búsqueda de películas y series en TMDB, con resultados, carteles y ficha básica.
- Configuración local de una API key TMDB desde Ajustes.
- Diagnóstico de capacidades del navegador y formatos de vídeo declarados.
- Reproductor de prueba HTML5 con URL directa MP4/HLS, controles nativos y mensajes de error.
- Integración experimental de QuickJS compilado a asm.js, sin dependencia de WebAssembly.
- Prueba aislada del intérprete desde Ajustes: evalúa JavaScript y un módulo CommonJS mínimo, con límite de memoria y tamaño de pila.

## TMDB
La app usa la API v3 de TMDB desde el navegador mediante XMLHttpRequest. El usuario debe crear y configurar su propia API key. La clave queda guardada en localStorage del televisor. El catálogo implementado permite buscar películas y series y consultar su ficha; todavía no obtiene enlaces de reproducción desde los scrapers.

## Runtime de complementos

Android ejecuta cada scraper con QuickJS como módulo CommonJS y llama a `module.exports.getStreams(tmdbId, mediaType, season, episode)`. El runtime Android registra APIs anfitrionas para ajustes, TMDB, argumentos, captura de resultados, timers, fetch, URL, crypto, DOM/Cheerio y WASM.

**webOS 4.x / Chromium 53:** WebAssembly no está disponible en este navegador. La app incorpora el paquete `@jitl/quickjs-asmjs-mjs-release-sync`, compilación JavaScript/asm.js del motor QuickJS de Bellard. La compilación asm.js evita WebAssembly, pero es considerablemente más lenta.

La prueba disponible en Ajustes comprueba que el motor se inicializa y ejecuta código aislado. **Esto todavía no equivale a ejecutar scrapers Nuvio:** no se ha implementado el puente de APIs anfitrionas, el cargador CommonJS completo ni la adaptación de las dependencias de cada scraper (por ejemplo, fetch, URL, crypto o Cheerio). Los scrapers importados continúan almacenándose, no ejecutándose.

El código de cada complemento debe ejecutarse en un runtime QuickJS separado, con límites de memoria y pila. No debe evaluarse código remoto mediante `eval` en el contexto principal de la interfaz.

## Reproductor
Usa HTMLVideoElement. La compatibilidad depende de firmware, contenedor, códec, perfil, audio, DRM y servidor. No admite DRM, torrents ni cabeceras HTTP personalizadas. HLS solo funcionará si el navegador del televisor lo soporta nativamente.

## Pendiente
- Validar la carga y el rendimiento de QuickJS asm.js en el LG B9 real.
- Implementar APIs anfitrionas compatibles con los scrapers Nuvio.
- Ejecutar scrapers reales y validar CommonJS y sus dependencias.
- Conectar los resultados de los scrapers con el reproductor.
- Mejorar navegación y catálogo.
