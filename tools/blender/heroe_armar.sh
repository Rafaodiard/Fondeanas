#!/bin/sh
# Rehace el personaje v2 entero: public/models/personaje.glb, cuerpos.glb y ropa.glb (unos 3 minutos).
#   TALLER=/carpeta PYTHON=/venv/bin/python sh tools/blender/heroe_armar.sh [base cuerpos atlas guardar ropa]
# Sin pasos hace todos. Para retocar solo una prenda alcanza con "ropa"; para una cara, "cuerpos atlas guardar".
# Qué hay que instalar: arriba de todo en entorno.py. Los accesorios (skins.glb) van aparte: skins_export.py.
set -e
AQUI=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$AQUI/../.." && pwd)
export TALLER=${TALLER:-/tmp/taller_heroe} PIEZAS="$REPO/public/js/piezas.js"
${PYTHON:-python3} "$AQUI/entorno.py" "$AQUI/heroe_armar.py" "$@"
# los .mjs se copian al taller porque ahí están sus paquetes
cp "$AQUI/cuerpo_malla.mjs" "$AQUI/cuerpo_glb.mjs" "$AQUI/ropa_glb.mjs" "$AQUI/heroe_reemplazar_clips.mjs" "$TALLER/"
cd "$TALLER"
DESTINO=${DESTINO:-$REPO/public/models}
# los clips que valen son los del personaje que está en el juego (algunos se rehicieron después): se guardan y se vuelven a poner
cp "$REPO/public/models/personaje.glb" clips_juego.glb
node cuerpo_glb.mjs pj_raw.glb salida/cuerpo "$DESTINO"
node heroe_reemplazar_clips.mjs "$DESTINO/personaje.glb" clips_juego.glb pj_clips.glb && mv pj_clips.glb "$DESTINO/personaje.glb"
node ropa_glb.mjs salida/ropa pj_raw.glb "$DESTINO"
