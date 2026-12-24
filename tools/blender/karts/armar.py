# Arma los modelos de Kartazo y los guarda en public/juegos/karts/modelos/. Uso:
#   python3 tools/blender/karts/armar.py [karts] [pilotos] [decorados] [poderes]     (sin nada: todo)
# Después pasa cada GLB por tools/karts/comprimir.mjs (meshopt).
import os, sys, json, subprocess
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from base import *

REPO = os.path.abspath(os.path.join(AQUI, '../../..'))
SAL = os.path.join(REPO, 'public/juegos/karts/modelos')
TMP = os.environ.get('TALLER', '/tmp/taller_karts')
os.makedirs(SAL, exist_ok=True); os.makedirs(TMP, exist_ok=True)
pide = sys.argv[1:] or ['karts', 'pilotos', 'decorados', 'poderes']


def guardar(nombre):
    exportar(f'{TMP}/{nombre}.glb')
    subprocess.run(['node', os.path.join(REPO, 'tools/karts/comprimir.mjs'), f'{TMP}/{nombre}.glb', f'{SAL}/{nombre}.glb'], check=True)


if 'karts' in pide:
    from modelos_karts import *
    limpiar(); datos = {}
    for n, f in KARTS.items():
        p, a = f(); p.nombre = n
        p.objeto(dist=.55, piso=0, oscuro=.38)
        datos[n] = {k: v for k, v in a.items()}
        print(n, sum(len(x) - 2 for x in p.f), 'tri')
    rueda().objeto(dist=.5, oscuro=.5); volante_pieza().objeto(ao=False)
    guardar('karts')
    with open(f'{REPO}/public/juegos/karts/js/anclajes.js', 'w') as fh:
        # de los ejes de Blender (Z arriba, mira a -Y) a los del juego (Y arriba, mira a +Z)
        g = lambda v: [round(v[0], 3), round(v[2], 3), round(-v[1], 3)] + [round(x, 3) for x in v[3:]]
        sal = {n: dict(ruedas=[g(r) for r in d['ruedas']], volante=g(d['volante']), escapes=[g(e) for e in d['escapes']]) for n, d in datos.items()}
        fh.write('// Lo escribe tools/blender/karts/armar.py: dónde van las ruedas (x, y, z, radio, ancho), el volante y los escapes.\nexport const ANCLAJES = ' + json.dumps(sal) + ';\n')
if 'pilotos' in pide:
    from modelos_pilotos import *
    limpiar()
    for n in PILOTOS:
        d = armar_piloto(n); t = 0
        # la cabeza hace sombra sobre los hombros
        cab = Pieza('t'); cab.juntar(d['cabeza'], T(CUELLO))
        for k, p in d.items():
            p.nombre = f'{n}_{k}'
            p.objeto(dist=.35, oscuro=.45, tapan=[cab] if k == 'cuerpo' else ())
            t += sum(len(x) - 2 for x in p.f)
        print(n, t, 'tri')
    guardar('pilotos')
if 'decorados' in pide:
    from modelos_decorado import *
    for grupo, lista in DECORADO.items():
        limpiar()
        for n, (f, op) in lista.items():
            p = f(); p.nombre = n; p.objeto(**{**dict(dist=1.6, oscuro=.42, piso=0, rayos=32), **op})
            print(grupo, n, sum(len(x) - 2 for x in p.f), 'tri')
        guardar(f'decorado_{grupo}')
if 'poderes' in pide:
    from modelos_poderes import *
    limpiar()
    for n, f in PODERES.items():
        p = f(); p.nombre = n; p.objeto(dist=.4, oscuro=.55)
        print(n, sum(len(x) - 2 for x in p.f), 'tri')
    guardar('poderes')
