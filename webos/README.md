# Notflix para webOS TV — 0.8.0

Port independiente de Notflix para televisores LG webOS 4.x / Chromium 53.

## Cambios de 0.8.0

- Muestra en Ajustes los resultados devueltos por cada scraper probado.
- Añade acciones para abrir en el reproductor las fuentes que proporcionen una URL HTTP/HTTPS directa.
- Identifica las fuentes que declaran cabeceras HTTP, ya que el reproductor HTML5 actual no puede aplicarlas.
- Limita la lista visual a 20 resultados para mantener la interfaz manejable.

## Funcionalidad

- Navegación con mando.
- Búsqueda de películas y series con TMDB y ficha básica.
- Reproductor HTML5 para URL directa MP4/HLS, sujeto a códecs y capacidades del firmware.
- Importación y almacenamiento local de manifiestos Nuvio y código JavaScript.
- Runtime QuickJS compilado a asm.js.
- Cargador CommonJS con resolución de rutas relativas y caché.
- Puente Fetch asíncrono basado en XMLHttpRequest.
- Polyfills iniciales de URL y URLSearchParams.
- Adaptador parcial de Cheerio sobre DOMParser y selectores CSS.
- Ejecución aislada de un scraper importado mediante `getStreams(tmdbId, mediaType, season, episode)`.
- Prueba individual desde Ajustes, con límite de tiempo y memoria por ejecución.

## Probar un scraper

1. En Ajustes, importa un repositorio Nuvio mediante su URL de `manifest.json`.
2. En la lista de scrapers importados, pulsa **Probar scraper** en uno de ellos.
3. La prueba utiliza TMDB ID `603` (The Matrix), película o episodio según los tipos declarados.
4. Se muestran los resultados, títulos y mensajes de consola. Las fuentes con URL HTTP/HTTPS directa incluyen una acción **Reproducir**.

La prueba ejecuta código de terceros dentro de un QuickJS aislado. Las URLs directas pueden enviarse al reproductor HTML5; las fuentes que requieran cabeceras personalizadas, DRM o protocolos no HTTP no se pueden reproducir mediante esta integración. Importa únicamente código de repositorios en los que confíes.

## APIs disponibles en esta versión

- `global`, `globalThis`, `window`, `self`.
- `console.log/info/warn/error/debug` (salida de diagnóstico limitada).
- `fetch` para solicitudes HTTP de texto/JSON, con `Headers`, `Response.text()`, `Response.json()` y `Response.clone()`.
- `URL` y `URLSearchParams` con operaciones habituales, incluidas claves y valores repetidos.
- `cheerio.load`, selección CSS, contexto, `find`, `text`, `html`, `attr`, `each`, `first`, `last`, `eq`, `get`, `map`, `filter` por función o selector, `children` directos con filtro, `parent` con filtro, `closest`, `is`, `has`, `next`, `prev`, `toArray`.
- `SCRAPER_ID`, `SCRAPER_SETTINGS` y `TMDB_API_KEY`.
- `require('cheerio')`, `require('cheerio-without-node-native')` y `require('react-native-cheerio')`.

## Limitaciones conocidas

No es una implementación completa de Node.js, Fetch, Cheerio ni del runtime Android. No están implementados todavía `crypto-js`, `AbortController`, `Request`, `Response.arrayBuffer()`, cuerpos binarios/FormData, streaming ni todas las APIs de Node. El navegador aplica CORS y limita algunas cabeceras HTTP, por lo que algunos scrapers pueden no funcionar aunque otros sí.

El parser depende de DOMParser y querySelectorAll de Chromium 53. Algunos selectores/extensiones de Cheerio, incluidos selectores jQuery como `:contains()`, pueden no estar disponibles.

La ejecución se limita a 45 segundos y 12 MiB de memoria QuickJS por prueba. Las peticiones individuales tienen un timeout de 30 segundos. No hay ejecución simultánea deliberada de scrapers en esta fase.

## TMDB

El usuario configura su propia API key v3 desde Ajustes. Se almacena localmente en el televisor.

## Reproductor

No incluye DRM ni torrents. HLS depende del soporte nativo del firmware. El reproductor no puede añadir cabeceras HTTP específicas por fuente; algunos enlaces que devuelva un scraper pueden necesitar esas cabeceras y no reproducirse.
