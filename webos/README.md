# Notflix para webOS TV

Port independiente de la interfaz de Notflix para televisores LG webOS. Esta carpeta no forma parte del proyecto Android y no modifica sus fuentes.

## Estado

**0.1.0 — esqueleto inicial**

- Aplicación web con manifiesto `appinfo.json`.
- Interfaz inicial de TV en HTML/CSS.
- Navegación básica con flechas y OK del mando.
- Vistas Inicio, Buscar y Ajustes.
- Sin dependencias JavaScript externas.

Todavía no hay catálogo, autenticación, complementos, selección de fuentes ni reproducción. Los mensajes de la interfaz lo indican expresamente.

## Arquitectura prevista

La aplicación Android original utiliza componentes Android y bibliotecas empaquetadas como AAR (incluido el motor Nuvio y Media3/ExoPlayer). Esos componentes no se pueden cargar en el runtime web de webOS. El port debe implementar adaptadores web independientes:

1. Catálogo y metadatos: cliente HTTP para APIs compatibles (por ejemplo TMDB, con clave configurada por el usuario).
2. Complementos: estudiar los protocolos y formatos realmente utilizados por Notflix/Nuvio antes de implementar compatibilidad.
3. Reproducción: elemento HTML5 video y APIs disponibles en la versión concreta de webOS; validar códecs, HLS/DASH, subtítulos y restricciones CORS en el televisor.
4. Persistencia: almacenamiento local del navegador para preferencias no sensibles; credenciales con tratamiento específico y sin incluir secretos en el repositorio.

## Compatibilidad

El código evita sintaxis moderna innecesaria para aumentar las posibilidades de funcionar en navegadores antiguos. La compatibilidad real debe comprobarse en el navegador de destino: el número de versión de webOS no basta para garantizar soporte de cada API o códec.

## Prueba local

Sirve esta carpeta desde un servidor HTTP local y abre `webos/index.html` en un navegador de escritorio para revisar la maquetación y la navegación con teclado. Para empaquetar e instalar en un televisor se necesitará el SDK/CLI de webOS TV y un paquete IPK firmado/instalable según el modo de desarrollador.

## Identificador

`com.juanalba.notflixwebos`
