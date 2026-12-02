#!/usr/bin/env bash
# Publica una versión nueva de las pantallas de la app para que los celulares se actualicen solos (ActualizacionService).
#
#   scripts/publicar-web.sh            -> compila y sube a Contabo (~/docker-starly/web/app)
#   scripts/publicar-web.sh --local    -> compila y deja el paquete en ../web-local/app (nginx local, para probar)
#   scripts/publicar-web.sh --apk      -> solo escribe la versión y compila (para armar una APK con la misma versión)
#
# Opciones (se pueden combinar con las de arriba):
#   --programar "2026-12-03 23:00"     -> los celulares la descargan ya, pero antes de esa hora solo muestran el aviso
#                                         «Actualización programada: miércoles 3 dic, 11:00 p.m.»; desde esa hora, el
#                                         botón «Actualizar ahora». Es la hora de esta PC; viaja con su zona horaria,
#                                         así que cada celular la muestra en su propia hora.
#   --notas "Nuevo reporte de ventas"  -> texto que acompaña el aviso
#
# En los celulares nunca se aplica sola a media sesión: sale la franja «Actualizar ahora» (también en el login) y se
# aplica sola únicamente al abrir la app desde cero, si ya llegó su hora.
#
# Qué hace: escribe la versión (AAAAMMDD.HHMMSS) en src/app/core/version.ts, compila con la configuración android,
# arma starly-web-<versión>.zip (index.html en la raíz del zip), calcula su sha256 y escribe version.json.
# El zip se sube primero y version.json al final: un celular nunca ve una versión cuyo zip no existe todavía.
# Las versiones anteriores se quedan en el servidor. Para regresar a una, se vuelve a publicar desde ese commit.
#
# Cambios nativos (plugin nuevo, permisos, ícono): subir APK_MINIMA al versionCode de la APK nueva
# (android/app/build.gradle) para que las APK viejas no descarguen pantallas que no pueden usar.
set -euo pipefail

APK_MINIMA=2
SERVIDOR=root@77.216.139.110
URL_BASE_SERVIDOR=http://77.216.139.110:8080/app

cd "$(dirname "$0")/.."
MODO=servidor
DESDE=""
NOTAS=""
while [ $# -gt 0 ]; do
  case "$1" in
    --local|--apk) MODO=$1 ;;
    --programar) DESDE=$(date -d "$2" +%Y-%m-%dT%H:%M:%S%:z) || { echo "Fecha no válida: $2"; exit 1; }; shift ;;
    --notas) NOTAS=$2; shift ;;
    *) echo "Opción desconocida: $1"; exit 1 ;;
  esac
  shift
done
VERSION=$(date +%Y%m%d.%H%M%S)

printf "// Versión de las pantallas de la app. La escribe \`scripts/publicar-web.sh\` antes de compilar; no editar a mano.\n// Formato AAAAMMDD.HHMMSS: se compara como texto para saber si la del servidor es más nueva.\nexport const VERSION_WEB: string = '%s';\n" "$VERSION" > src/app/core/version.ts
npx ng build --configuration android
echo "Versión $VERSION compilada"
[ "$MODO" = "--apk" ] && exit 0

if [ "$MODO" = "--local" ]; then
  DESTINO=../web-local/app
  URL_BASE=${URL_BASE_LOCAL:-http://192.168.1.75:8080/app}
else
  DESTINO=$(mktemp -d)
  URL_BASE=$URL_BASE_SERVIDOR
fi
mkdir -p "$DESTINO"

ZIP="starly-web-$VERSION.zip"
python - "dist/starly-app/browser" "$DESTINO/$ZIP" <<'EOF'
import os, sys, zipfile
origen, destino = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(destino, 'w', zipfile.ZIP_DEFLATED) as z:
    for raiz, dirs, archivos in os.walk(origen):
        dirs[:] = [d for d in dirs if not d.startswith('.')]
        for a in archivos:
            if a.startswith('.'):
                continue
            ruta = os.path.join(raiz, a)
            z.write(ruta, os.path.relpath(ruta, origen).replace(os.sep, '/'))
EOF
SHA=$(sha256sum "$DESTINO/$ZIP" | cut -d' ' -f1)
python - "$DESTINO/version.json.nuevo" "$VERSION" "$URL_BASE/$ZIP" "$SHA" "$APK_MINIMA" "$DESDE" "$NOTAS" <<'EOF'
import json, sys
destino, version, url, sha, apk, desde, notas = sys.argv[1:]
datos = {'version': version, 'url': url, 'sha256': sha, 'apkMinima': int(apk)}
if desde:
    datos['desde'] = desde
if notas:
    datos['notas'] = notas
with open(destino, 'w', encoding='utf-8') as f:
    json.dump(datos, f, ensure_ascii=False)
EOF

if [ "$MODO" = "--local" ]; then
  mv "$DESTINO/version.json.nuevo" "$DESTINO/version.json"
else
  scp -q "$DESTINO/$ZIP" "$SERVIDOR:docker-starly/web/app/$ZIP"
  scp -q "$DESTINO/version.json.nuevo" "$SERVIDOR:docker-starly/web/app/version.json.nuevo"
  ssh "$SERVIDOR" 'mv ~/docker-starly/web/app/version.json.nuevo ~/docker-starly/web/app/version.json'
  rm -rf "$DESTINO"
fi
echo "Publicada la versión $VERSION en $URL_BASE/version.json${DESDE:+ (programada para $DESDE)}"
