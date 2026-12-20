# Notflix para webOS TV — 0.10.2

Port independiente de Notflix para televisores LG webOS 4.x / Chromium 53.

Esta versión amplía la integración Stremio con navegación de catálogos. No equivale todavía a la reproducción BitTorrent de Android: en webOS solo se pueden abrir fuentes con URL HTTP/HTTPS directa.

## Cambios de 0.10.2

- Adapta la detección de recursos al manifiesto Stremio: admite recursos declarados como cadenas u objetos con restricciones propias de `types` e `idPrefixes`.
- Permite instalar complementos que declaran los tipos de contenido en cada recurso, aunque no los repitan en el nivel raíz del manifiesto.
- Filtra las consultas de fuentes según las restricciones de tipo e identificador declaradas por cada recurso.
- Mejora el diagnóstico de conexiones fallidas: identifica el dominio y explica que el estado XHR 0 no es un código HTTP, sin atribuirlo falsamente a una respuesta de Torrentio.

**Limitación importante:** esta versión sigue usando las peticiones del navegador webOS. No puede saltarse CORS ni reparar certificados raíz ausentes. Si el servidor bloquea las peticiones desde aplicaciones web, será necesario un transporte nativo o un proxy de confianza. La reproducción de torrents sigue sin estar implementada en Notflix.

## Cambios de 0.10.0

- Permite instalar complementos Stremio que declaren `catalog`, además de complementos `stream`.
- Añade un acceso de instalación directa a Nuvio Catalog Addon con idioma español y región ES.
- Muestra los catálogos de películas y series en Buscar, con resultados, filtros `search`/`genre` cuando el catálogo los declara y paginación mediante `skip`.
- Conserva la configuración codificada en la ruta del manifiesto al construir las peticiones `/catalog/...`.
- Permite consultar fuentes Stremio desde una ficha de catálogo; intenta resolver IDs `tmdb:` a IMDb mediante la API key TMDB configurada.
- Mejora el diagnóstico de fallos XHR con estado 0 (red/CORS/TLS).

## Cambios de 0.9.0

- Añade instalación local de complementos compatibles con el protocolo Stremio mediante su `manifest.json`.
- Añade consulta del recurso `stream` para películas y series usando el identificador IMDb obtenido desde TMDB.
- Muestra las fuentes recibidas y permite reproducir las que proporcionen una URL HTTP/HTTPS directa.
- Mantiene la importación y ejecución de scrapers Nuvio de versiones anteriores.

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
- Instalación local de manifiestos Stremio y consulta de recursos `stream`.
- Runtime QuickJS compilado a asm.js.
- Cargador CommonJS con resolución de rutas relativas y caché.
- Puente Fetch asíncrono basado en XMLHttpRequest.
- Polyfills iniciales de URL y URLSearchParams.
- Adaptador parcial de Cheerio sobre DOMParser y selectores CSS.
- Ejecución aislada de un scraper importado mediante `getStreams(tmdbId, mediaType, season, episode)`.
- Prueba individual desde Ajustes, con límite de tiempo y memoria por ejecución.

## Complementos Stremio

1. En Ajustes → Complementos Stremio, utiliza **Instalar Nuvio Catalog Addon (España)** o introduce la URL de un `manifest.json`. También se mantiene el acceso de instalación de Torrentio.
2. En Buscar, elige cualquiera de los catálogos que aparecen bajo **Catálogos de complementos**. Los catálogos que declaren `search` o `genre` permiten filtrar; la paginación utiliza `skip`.
3. Abre un resultado para ver sus detalles. Si hay identificador IMDb, o puede resolverse desde un ID `tmdb:` usando la API key TMDB, puedes consultar los complementos de fuentes.

Los parámetros de configuración incluidos en la ruta del manifiesto (como los de Torrentio y Nuvio) se conservan al formar las peticiones.

4. Para fuentes de reproducción, en Ajustes → Complementos Stremio instala el complemento correspondiente. En la ficha, pulsa **Buscar fuentes en complementos**.
5. Notflix consulta el recurso `stream` de cada complemento instalado que declare soporte para ese tipo. Las fuentes que incluyan una URL HTTP/HTTPS directa muestran el botón **Reproducir**.

La integración implementa el transporte HTTP básico de complementos Stremio. No implementa el protocolo BitTorrent, conversión de infoHash/magnet a vídeo, DRM, ni cabeceras HTTP personalizadas en el reproductor. Las fuentes sin URL directa se muestran como no reproducibles. La conexión también está sujeta a CORS del servidor del complemento; algunos servicios pueden rechazar peticiones desde el navegador del televisor. Para series se consulta inicialmente la temporada 1, episodio 1.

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

No incluye DRM ni reproducción BitTorrent. HLS depende del soporte nativo del firmware. El reproductor no puede añadir cabeceras HTTP específicas por fuente; algunos enlaces que devuelva un scraper pueden necesitar esas cabeceras y no reproducirse.
