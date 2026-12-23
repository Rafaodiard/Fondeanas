# Entorno de Blender sin pantalla para armar el cuerpo y la ropa del héroe (ver "Pipeline del héroe.md").
#
#   TALLER=/carpeta/de/trabajo python3 tools/blender/entorno.py script.py [args...]
#
# Hace falta un Python con bpy (Blender 5.x como módulo), numpy, scipy y pillow; y en TALLER, un
# `npm i @gltf-transform/cli @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp`.
# Importa el héroe viejo (Esqueleto + HeroeJuego), carga las animaciones, la vista previa y brazos_choque.py en este mismo
# espacio de nombres y ejecuta script.py ahí (ARGS = lo que siga). Los archivos intermedios quedan en TALLER.
import os
os.environ.setdefault('EGL_PLATFORM', 'surfaceless')
import sys, math, time, subprocess, builtins
import bpy
import numpy as np
from mathutils import Vector, Matrix, Quaternion

HERR = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERR))
BLEND = os.environ.get('TALLER', '/tmp/taller_heroe')
SALIDA = BLEND + '/salida'
os.makedirs(SALIDA, exist_ok=True)
# el cuerpo v2 se arma a partir de la malla vieja: es el personaje.glb de este commit
COMMIT_VIEJO = '8012f53'
GLB = os.environ.get('HEROE_GLB', BLEND + '/viejo.glb')
CRUDO = BLEND + '/pj_raw.glb'
ARGS = sys.argv[2:]
if not os.path.exists(GLB):
    with open(GLB, 'wb') as f_:
        subprocess.run(['git', '-C', REPO, 'show', COMMIT_VIEJO + ':public/models/personaje.glb'], check=True, stdout=f_)


def gltf_transform(*a):
    subprocess.run([BLEND + '/node_modules/.bin/gltf-transform', *a], check=True, cwd=BLEND, stdout=subprocess.DEVNULL)


def cargar(*archivos):
    # ejecuta scripts de tools/blender (o rutas absolutas) en este espacio de nombres
    for a in archivos:
        r = a if os.path.isabs(a) else os.path.join(HERR, a)
        exec(compile(open(r, encoding='utf-8').read(), r, 'exec'), globals())


if not os.path.exists(CRUDO) or os.path.getmtime(CRUDO) < os.path.getmtime(GLB):
    gltf_transform('copy', GLB, CRUDO)
cargar('heroe_importar.py')
arm, malla = importar_heroe(CRUDO)
_col = bpy.data.collections.new('HeroeFinal')      # la usa proxy() de heroe_clips.py
bpy.context.scene.collection.children.link(_col)
cargar('heroe_anim.py', 'heroe_clips.py', 'heroe_caida.py', 'heroe_bailes.py', 'brazos_choque.py', 'vista.py', 'heroe_viejo.py')


if __name__ == '__main__' and len(sys.argv) > 1:
    exec(compile(open(sys.argv[1], encoding='utf-8').read(), sys.argv[1], 'exec'), globals())
