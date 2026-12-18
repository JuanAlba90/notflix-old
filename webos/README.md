# Notflix para webOS TV — 0.5.1

Port independiente de la interfaz Android, orientado a webOS TV 4.x (Chromium 53).

## Implementado
- Interfaz y navegación con mando.
- Importación y almacenamiento de manifiestos Nuvio y código de scrapers.
- Búsqueda de películas y series en TMDB, con resultados, carteles y ficha básica.
- Configuración local de una API key TMDB desde Ajustes.
- Aviso de atribución y sección de créditos TMDB; falta incorporar el archivo del logotipo oficial aprobado.
- Diagnóstico ejecutable de capacidades del navegador: WebAssembly, async/await, Fetch, Promise, URL, TextEncoder, Crypto, XHR, almacenamiento y formatos de vídeo declarados.
- Reproductor de prueba HTML5 con URL directa MP4/HLS, controles nativos y mensajes de error.

## TMDB
La app usa la API v3 de TMDB desde el navegador mediante XMLHttpRequest. El usuario debe crear y configurar su propia API key. La clave queda guardada en localStorage del televisor. El catálogo implementado permite buscar películas y series y consultar su ficha; todavía no obtiene enlaces de reproducción desde los scrapers.

## Runtime de complementos
Android ejecuta cada scraper con QuickJS como módulo CommonJS y llama a `module.exports.getStreams(tmdbId, mediaType, season, episode)`. El runtime Android registra APIs anfitrionas para ajustes, TMDB, argumentos, captura de resultados, timers, fetch, URL, crypto, DOM/Cheerio y WASM.

**Limitación de webOS 4.x:** LG documenta Chromium 53 para webOS TV 4.x. WebAssembly no está soportado en Chrome 53–56 de forma predeterminada (se habilita a partir de Chrome 57). Por tanto, QuickJS compilado a WASM no es una base viable para este televisor sin una alternativa. Esta versión no ejecuta código de scrapers. No se debe evaluar código remoto arbitrario en el contexto principal del televisor.

La app incorpora un diagnóstico para ejecutar en el propio televisor y medir las APIs disponibles. La siguiente investigación debe evaluar un motor JavaScript alternativo compatible con Chromium 53 o un runtime limitado, verificando primero compatibilidad real con la sintaxis y APIs que usan los scrapers Nuvio. No se promete compatibilidad completa con todos los complementos.

## Reproductor
Usa HTMLVideoElement. La compatibilidad depende de firmware, contenedor, códec, perfil, audio, DRM y servidor. No admite DRM, torrents ni cabeceras HTTP personalizadas. HLS solo funcionará si el navegador del televisor lo soporta nativamente. No se ha probado aún en el LG B9.

## Pendiente
- Validar en televisor real.
- Ejecutar scrapers mediante un runtime compatible y un puente de APIs.
- Conectar los resultados de los scrapers con el reproductor.
- Mejorar navegación y catálogo.
