#!/bin/sh
# Rehace algunos clips de heroe_movimiento.py (o de heroe_acciones.py) y los cambia en su GLB sin tocar los demás (unos 5 segundos).
#   TALLER=/carpeta PYTHON=/venv/bin/python sh tools/blender/heroe_exportar_clips.sh movimiento|acciones|personaje Clip1 Clip2 ...
# personaje: los de CLIPS_REEMPLAZO (Correr, Sprint...). Qué hay que instalar: arriba de todo en entorno.py.
set -e
AQUI=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$AQUI/../.." && pwd)
export TALLER=${TALLER:-/tmp/taller_heroe}
CUAL=$1; shift
case $CUAL in personaje) GLB=$REPO/public/models/personaje.glb;; *) GLB=$REPO/public/models/animaciones_$CUAL.glb;; esac
${PYTHON:-python3} "$AQUI/entorno.py" "$AQUI/heroe_exportar_clips.py" "$CUAL" "$@"
cp "$AQUI/heroe_reemplazar_clips.mjs" "$TALLER/"; cd "$TALLER"
node_modules/.bin/gltf-transform quantize salida/nuevos.glb salida/nuevos_q.glb > /dev/null
node heroe_reemplazar_clips.mjs "$GLB" salida/nuevos_q.glb salida/junto.glb
mv salida/junto.glb "$GLB"; ls -l "$GLB"
