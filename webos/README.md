# Notflix para webOS TV — 0.6.0

Port independiente de Notflix para webOS TV 4.x / Chromium 53.

## Funcionalidad disponible

- Interfaz de catálogo y navegación con mando.
- Búsqueda de películas y series con TMDB y ficha básica.
- Reproductor HTML5 para URL directa MP4/HLS, sujeto a los códecs y capacidades del firmware.
- Importación y almacenamiento local de manifiestos Nuvio y código de scrapers.
- Runtime QuickJS compilado a asm.js, sin depender de WebAssembly.
- Cargador CommonJS con resolución de rutas relativas y caché de módulos.
- Puente Fetch asíncrono basado en XMLHttpRequest del navegador.
- Polyfills iniciales de URL y URLSearchParams.
- Adaptador HTML/Cheerio parcial basado en DOMParser y selectores CSS nativos del navegador.

## Diagnóstico del runtime

En Ajustes se puede ejecutar una prueba aislada de QuickJS. Comprueba aritmética, CommonJS, caché, Fetch, URL, URLSearchParams y operaciones básicas de selección HTML/texto/atributos. La prueba de red consulta un endpoint JSON público de GitHub.

## Compatibilidad y limitaciones

El adaptador Cheerio cubre actualmente una parte pequeña de la API: `load`, selección CSS, `find`, `text`, `html`, `attr`, `next`, `prev`, `first`, `eq`, `each` y acceso a elementos. No es una implementación completa de Cheerio ni de jsdom. Selectores y parsing dependen de DOMParser y querySelectorAll de Chromium 53.

Fetch funciona mediante XMLHttpRequest y está sujeto a CORS, restricciones de cabeceras del navegador y límites de tiempo. No implementa todavía todas las clases de Fetch (Request, AbortController, streaming, arrayBuffer, FormData o cuerpos binarios).

**Los scrapers Nuvio reales todavía no están habilitados.** El runtime aún necesita compatibilidad adicional de APIs y dependencias, pruebas con módulos reales y conexión segura de sus resultados al reproductor. La presencia de estas APIs básicas no garantiza que cualquier scraper funcione.

## TMDB

El usuario configura su propia API key v3 desde Ajustes. La clave se almacena localmente en el televisor.

## Reproductor

No incluye DRM ni soporte de torrents. HLS depende del soporte nativo del navegador y del firmware del televisor.
