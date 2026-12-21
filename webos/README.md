# Notflix para webOS TV — 0.11.2

Port independiente de Notflix para televisores LG webOS 4.x / Chromium 53.\n\nVersión: 0.11.2.\n\nBuild webOS 0.11.2: poster-first Explore and improved torrent diagnostics.

## Novedades de 0.11.2

- Rediseña Explorar con secciones separadas de películas y series y filas horizontales de carátulas, sin nubes de botones.
- Sustituye las tarjetas de resultados por selección directa de carátulas.
- Hace visible el inicio de la preparación BitTorrent, muestra errores que antes quedaban ocultos y expone estadísticas de pares/descarga durante la espera.
- Añade diagnóstico de espera prolongada y códigos de error del reproductor.

- Añade teclado remoto desde un móvil Android o iOS conectado a la misma red local.
- El emparejamiento utiliza un PIN temporal de seis cifras, un token aleatorio de sesión, límite de intentos y caducidad automática a los diez minutos.
- El servicio móvil solo acepta texto después del emparejamiento y limita el tamaño y la cola de mensajes.
- Elimina instaladores, direcciones y referencias de proveedores concretos. Los complementos Stremio se añaden mediante una URL de manifiesto introducida por el usuario.
- Conserva la consulta genérica de recursos `stream` y `catalog` de complementos compatibles.
- Mantiene el motor BitTorrent nativo como componente opcional de reproducción, sin instalar complementos de fuentes automáticamente.

## Teclado móvil

1. En el televisor pulsa **Teclado móvil**.
2. Conecta el teléfono a la misma red Wi-Fi.
3. Abre en el móvil la dirección local que aparece en el televisor.
4. Introduce el PIN temporal.
5. Selecciona un campo de texto en Notflix, escribe desde el móvil y pulsa **Enviar al televisor**.

La sesión caduca automáticamente y se puede cerrar desde la pantalla del televisor. El teclado remoto está pensado para una red doméstica de confianza; el tráfico local no está cifrado mediante HTTPS.

## Complementos Stremio

Notflix no preinstala complementos de terceros ni incluye botones de instalación de proveedores específicos. El usuario puede introducir el manifiesto de cualquier complemento compatible. La compatibilidad real depende del manifiesto, de la conectividad del televisor y del formato de fuente devuelto.

## Limitaciones webOS

El navegador de webOS 4.x se basa en Chromium 53. Algunas APIs web modernas no están disponibles. Las fuentes HTTP/HTTPS directas dependen del soporte de códecs y formatos del reproductor del televisor. Las fuentes BitTorrent requieren el servicio nativo ARMv7 incluido en el paquete.

## Desarrollo y licencias

El servicio nativo y sus dependencias se documentan en `native/NOTICE.md`. Se mantienen los avisos y licencias de Nuvio Engine, libtorrent y Boost.
