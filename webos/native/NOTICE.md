# Motor torrent nativo: avisos de terceros

Notflix utiliza un ejecutable auxiliar ARMv7 compilado estáticamente para webOS 3/4.

- **Adaptador `sc-engine.cpp` y scripts de toolchain/build**: adaptados de [StremCompat/stremcompat](https://github.com/StremCompat/stremcompat), rutas `native/engine/sc-engine.cpp`, `native/build-engine.sh` y `native/toolchain.sh`. Licencia GPL-3.0; se conserva el aviso de procedencia en los archivos.
- **Nuvio Engine**: [NuvioMedia/nuvio-engine](https://github.com/NuvioMedia/nuvio-engine), commit `167f8541d2`, GPL-3.0-or-later. El script de build aplica los límites de caché para televisores antes de compilar.
- **libtorrent**: [arvidn/libtorrent](https://github.com/arvidn/libtorrent), commit `740a0b9aeabe00e762cc0efe4a0f27593db2550b` (línea 2.0.12), licencia BSD de 3 cláusulas.
- **Boost**: 1.86.0, Boost Software License 1.0.
- **Zig**: compilador cruzado utilizado por el script de build; se descarga desde ziglang.org y se verifica mediante SHA-256.

La licencia principal de Notflix está en `/LICENSE`. Los textos de las licencias de Nuvio Engine, libtorrent y Boost se incluyen en este directorio. El código de terceros conserva sus licencias originales.
