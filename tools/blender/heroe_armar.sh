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
cp "$AQUI/cuerpo_malla.mjs" "$AQUI/cuerpo_glb.mjs" "$AQUI/ropa_glb.mjs" "$TALLER/"
cd "$TALLER"
node cuerpo_glb.mjs pj_raw.glb salida/cuerpo "${DESTINO:-$REPO/public/models}"
node ropa_glb.mjs salida/ropa pj_raw.glb "${DESTINO:-$REPO/public/models}"
