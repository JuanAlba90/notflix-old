# Motor torrent nativo: avisos de terceros

Notflix utiliza un ejecutable auxiliar ARMv7 compilado estáticamente para webOS 3/4. Para la compilación reproducible, el repositorio conserva el wrapper y los scripts de build; el paquete CI usa el runtime precompilado fijado por checksum descrito a continuación.

- **Adaptador `sc-engine.cpp` y scripts de toolchain/build**: adaptados de [StremCompat/stremcompat](https://github.com/StremCompat/stremcompat), rutas `native/engine/sc-engine.cpp`, `native/build-engine.sh` y `native/toolchain.sh`. Licencia GPL-3.0; se conserva el aviso de procedencia en los archivos.
- **Nuvio Engine**: [NuvioMedia/nuvio-engine](https://github.com/NuvioMedia/nuvio-engine), commit `167f8541d2`, GPL-3.0-or-later. El script de build aplica los límites de caché para televisores antes de compilar.
- **libtorrent**: [arvidn/libtorrent](https://github.com/arvidn/libtorrent), commit `740a0b9aeabe00e762cc0efe4a0f27593db2550b` (línea 2.0.12), licencia BSD de 3 cláusulas.
- **Boost**: 1.86.0, Boost Software License 1.0.
- **Zig**: compilador cruzado utilizado por el script de build; se descarga desde ziglang.org y se verifica mediante SHA-256.

La licencia principal de Notflix está en `/LICENSE`. Los textos de las licencias de Nuvio Engine, libtorrent y Boost se incluyen en este directorio. El código de terceros conserva sus licencias originales.

- **Runtime ARMv7 distribuido**: archivo `stremcompat-runtime-3.1.0.tar.gz` del release [StremCompat/webos runtime-v3.1.0](https://github.com/StremCompat/webos/releases/tag/runtime-v3.1.0). SHA-256 fijado en `scripts/fetch-torrent-engine.sh`: `8AD7D379BE691EDA5DB6B056BFC2E9929470FBE0D2AC21516CCD486DE807481C`. El paquete extrae únicamente `bin/sc-engine`; se verifica después que el ELF es ARMv7 de 32 bits y que conserva permisos de ejecución.
