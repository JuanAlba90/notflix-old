# Notflix para webOS TV

Port independiente de la interfaz de Notflix para televisores LG webOS.

## Estado 0.3.0

- Interfaz web y navegación con mando.
- Importación de repositorios Nuvio usando el esquema real `PluginManifest`.
- Filtrado de scrapers por `supportedPlatforms` y `disabledPlatforms` (webOS/web).
- Descarga del código de los scrapers referenciados por `filename`.
- Almacenamiento local de manifiestos y código descargado.
- Listado de repositorios y scrapers importados.
- No se ejecuta código de terceros.

## Formato de manifiesto investigado

El proyecto original define un manifiesto con:

- `name`, `version`, `description`
- `scrapers[]`, cada uno con `id`, `name`, `version`, `filename`
- Campos opcionales como `supportedTypes`, `enabled`, `hasSettings`, `contentLanguage`, `supportedPlatforms`, `disabledPlatforms`, `formats` y `supportedFormats`.

Los scrapers descargados exportan `getStreams(tmdbId, mediaType, season, episode)`. El runtime Android los ejecuta en QuickJS con APIs anfitrionas adicionales: fetch nativo, parsing HTML tipo Cheerio, URL, crypto, WASM y otras funciones. El runtime webOS aún no implementa esas APIs y por seguridad no evalúa el código descargado.

## Limitaciones

- Las peticiones directas desde webOS requieren CORS habilitado en el servidor.
- La persistencia depende de la cuota de localStorage del navegador.
- El código de los scrapers se limita a 350.000 caracteres por archivo en esta versión.
- No se ha implementado el runtime QuickJS equivalente, catálogo TMDB, ni reproducción.

## Instalación

Se necesita empaquetar la carpeta como aplicación webOS TV mediante el SDK/CLI oficial y probarla en el modelo físico. El número de versión de webOS por sí solo no garantiza soporte de APIs o códecs.
