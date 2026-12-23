# Arma y exporta las armas de armas_nuevas.py con el bpy de pip (sin ventana). Un proceso por arma, se pueden correr
# a la vez (1 a 2 minutos cada uno). Desde la raíz del repo:
#   gltf-transform copy public/models/personaje.glb /tmp/pj_raw.glb        (el esqueleto, para la recarga del revólver)
#   python3 tools/blender/armas_nuevas_export.py tactica /tmp/pj_raw.glb /tmp/salida     (y revolver, y rafaga)
#   gltf-transform merge /tmp/salida/{tactica,revolver,rafaga}.glb /tmp/salida/juntas.glb --merge-scenes
#   gltf-transform meshopt /tmp/salida/juntas.glb public/models/armas_nuevas.glb
#   gltf-transform meshopt /tmp/salida/RecargaRevolver.glb public/models/animaciones_revolver.glb
import os
import sys

arma, heroe, salida = sys.argv[1:4]
os.makedirs(salida, exist_ok=True)
os.environ['SF_OUT'] = salida
os.environ.setdefault('SF_MOTOR', 'CYCLES')
import bpy  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))


def cargar(*nombres):
    for n in nombres:
        exec(compile(open(os.path.join(AQUI, n + '.py')).read(), n + '.py', 'exec'), globals())


PIVOTES = {
    'tactica': {'tactica_bomba': (0, 0.28, 0.030), 'tactica_cartucho': (0, 0.124, 0.010)},
    'rafaga': {'rafaga_cargador': (0, 0.101, 0.0), 'rafaga_cerrojo': (0, -0.064, 0.090)},
}

cargar('heroe_importar')
importar_heroe(heroe)
cargar('armas_base', 'armas_modelos', 'armas_nuevas', 'armas_horneado')
previo = os.path.join(salida, arma + '.blend')
if os.path.exists(previo):                # ya horneada: solo se vuelve a exportar
    bpy.ops.wm.open_mainfile(filepath=previo)
else:
    print(hacer(arma))
    hornear(arma)
    bpy.ops.wm.save_as_mainfile(filepath=previo)
PIVOTES['revolver'] = {'revolver_tambor': TAMBOR, 'revolver_grua': GRUA, 'revolver_martillo': MARTILLO, 'revolver_cargador': (0, 0, 0)}
cargar('heroe_anim', 'heroe_clips', 'heroe_recargas', 'heroe_recargas_nuevas', 'armas_export')
ARMAS_EXPORT = (arma,)
esq = bpy.data.objects[ARM]
if esq.name not in bpy.context.scene.collection.all_objects:
    bpy.context.scene.collection.objects.link(esq)
# la táctica y el de ráfaga llevan, para sus piezas, los mismos clips que la escopeta y el rifle
for clip in {'tactica': ('RecargaEscopeta', 'BombeoEscopeta', 'BombeoEscopetaApunta'), 'rafaga': ('RecargaRifle',)}.get(arma, ()):
    C, piezas, _ = grabar_recarga(clip)
    C.arma = arma
    pistas_piezas(C, piezas)
if arma == 'revolver':
    OCULTAS = OCULTAS + ('cargador',)     # el cargador rápido solo se ve en la recarga
    C, piezas, diag = grabar_recarga('RecargaRevolver')
    print(diag)
    pistas_piezas(C, piezas)
print(exportar_armas(os.path.join(salida, arma + '.glb'), PIVOTES[arma]))
if arma == 'revolver':
    print(exportar_clips(os.path.join(salida, 'RecargaRevolver.glb'), ['RecargaRevolver']))
