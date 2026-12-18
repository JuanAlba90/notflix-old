# Notflix para webOS TV

Port independiente de la interfaz de Notflix para televisores LG webOS. Esta carpeta no forma parte del proyecto Android y no modifica sus fuentes.

## Estado

**0.2.0 — gestor inicial de repositorios**

- Aplicación web con manifiesto `appinfo.json`.
- Interfaz de TV en HTML/CSS.
- Navegación básica con flechas y OK del mando.
- Vistas Inicio, Buscar y Ajustes.
- Alta e inspección de manifiestos de repositorios Nuvio y repositorios externos con `pluginLists`.
- Persistencia local de la lista de repositorios.
- No se ejecuta código de complementos descargado.

## Compatibilidad de complementos

El código Android de Notflix usa dos mecanismos distintos:

- Repositorios Nuvio con `manifest.json`, que describe scrapers.
- Repositorios externos cuyo manifiesto puede incluir `pluginLists` apuntando a listas `plugins.json`.

El proyecto ejecuta complementos JavaScript mediante QuickJS y les proporciona APIs nativas (por ejemplo, transporte HTTP y utilidades de parsing). También carga extensiones CloudStream `.cs3` como DEX mediante `DexClassLoader`. El navegador webOS no puede ejecutar DEX ni reproduce automáticamente el entorno QuickJS/API nativa. La compatibilidad real requiere implementar un runtime web equivalente y adaptar sus APIs; no se debe ejecutar código remoto arbitrario en la página sin un modelo de seguridad.

El gestor de repositorios de esta versión solo descarga e inspecciona JSON. No descarga ni ejecuta los archivos de los scrapers.

## CORS

Las peticiones se realizan desde el navegador del televisor. El servidor del repositorio debe permitir solicitudes desde el origen de la aplicación mediante CORS. Si el servidor no lo permite, la lectura directa desde webOS fallará aunque la URL funcione en el navegador de un ordenador. No se incluye un proxy remoto.

## Reproducción

Todavía no hay catálogo, autenticación, ejecución de complementos, selección de fuentes ni reproducción. La siguiente fase debe validar las APIs del navegador y los códecs del televisor antes de elegir el reproductor.

## Prueba local

Sirve esta carpeta desde un servidor HTTP local y abre `webos/index.html` en un navegador de escritorio para revisar la interfaz. Para instalar en un televisor se necesitará el SDK/CLI de webOS TV y un paquete IPK.

## Identificador

`com.juanalba.notflixwebos`
