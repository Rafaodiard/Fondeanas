# Arma, hornea y exporta las granadas y la caja de suministro con el bpy de pip (sin ventana). Un proceso por modelo,
# se pueden correr a la vez (menos de 2 minutos cada uno). Desde la raíz del repo:
#   python3 tools/blender/granadas_export.py granadas /tmp/salida     (y suministro, y globo)
#   gltf-transform meshopt /tmp/salida/granadas.glb public/models/granadas.glb
#   gltf-transform merge /tmp/salida/{suministro,globo}.glb /tmp/salida/juntos.glb --merge-scenes
#   gltf-transform meshopt /tmp/salida/juntos.glb public/models/suministro.glb
# Con SF_FOTOS=1 deja además fotos de revisión (_arma0.jpg y _arma1.jpg) en la carpeta de salida.
import os
import sys

modelo, salida = sys.argv[1:3]
salida = os.path.join(os.path.abspath(salida), '')
os.makedirs(salida + modelo, exist_ok=True)
os.environ['SF_OUT'] = salida + modelo
os.environ['SF_MOTOR'] = 'CYCLES'
os.environ.setdefault('SF_MUESTRAS', '16')
import bpy  # noqa: E402

bpy.ops.wm.read_factory_settings(use_empty=True)
AQUI = os.path.dirname(os.path.abspath(__file__))
for n in ('armas_base', 'armas_modelos', 'armas_horneado', 'loot_modelos', 'loot_export', 'granadas_modelos'):
    exec(compile(open(os.path.join(AQUI, n + '.py')).read(), n + '.py', 'exec'), globals())

A, info = {'granadas': granadas, 'suministro': suministro, 'globo': globo}[modelo]()
print(info)
FOTO = {'granadas': dict(centro=(0.4, 0, 0.01), escala=1.1, dist=1.7), 'suministro': dict(centro=(0, 0, 0.5), escala=2.3, dist=4.5),
        'globo': dict(centro=(0, 0, 1.6), escala=7.5, dist=16.0)}[modelo]
if modelo == 'globo':                     # colores lisos: no hace falta hornear texturas
    pass
else:
    if modelo == 'granadas':              # piezas de centímetros, como las armas
        _HORNEO_ESCALA.update(ao=0.012, bev=0.0012)
    hornear(A.nombre, res=512 if modelo == 'granadas' else 1024)
if os.environ.get('SF_FOTOS'):
    foto(A.nombre, ('frente', 'tres4b'), final=True, res=(900, 600), **FOTO)
print(exportar_loot(A.nombre, salida + modelo + '.glb'))
