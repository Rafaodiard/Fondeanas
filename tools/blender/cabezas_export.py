# Arma public/models/cabezas.glb (las 18 cabezas enteras de cabezas.py).
#   TALLER=/carpeta python3 tools/blender/cabezas_export.py [nombres...]   → TALLER/cabezas_raw.glb y public/models/cabezas.glb
# Python con bpy (5.x), numpy; en TALLER, los paquetes de gltf-transform (ver entorno.py). Con nombres rehace solo esas: las otras
# salen de la caché TALLER/cabezas_cache. También pone en skins.js (look.acc.cab_*) los colores de ranura de cabezas.py. CRUDO=1 no toca public/.
import os, sys, time, pickle, subprocess
AQUI = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(os.path.dirname(AQUI))
TALLER = os.environ.get('TALLER', '/tmp/taller_cabezas'); CACHE = TALLER + '/cabezas_cache'; os.makedirs(CACHE, exist_ok=True)
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
for a in ('cabezas_base.py', 'cabezas.py'):
    exec(compile(open(os.path.join(AQUI, a), encoding='utf-8').read(), a, 'exec'), globals())
pedidas, listas = sys.argv[1:], {}
for n, (fn, ran) in CABEZAS.items():
    f = f'{CACHE}/{n}.pkl'
    if not pedidas or n in pedidas or not os.path.exists(f):
        if pedidas and n not in pedidas:
            continue
        t = time.time(); ms = ocluir(fn()); pickle.dump([(m.V, m.T, m.N, m.C, m.m, m.ao) for m in ms], open(f, 'wb')); print(f'{n}: {time.time() - t:.1f} s')
    listas[n] = ([Malla(*x) for x in pickle.load(open(f, 'rb'))], ran)
crudo = TALLER + '/cabezas_raw.glb'
for n, (t, p) in escribir_glb(crudo, listas).items():
    print(f'  {n}: {t} triángulos' + (f', {p} vértices más claros que su ranura' if p else ''))
# los colores de las ranuras en skins.js tienen que ser los mismos con los que se pintó
import re
sk = REPO + '/public/js/skins.js'; js = open(sk, encoding='utf-8').read(); j2 = js
for n, (ms, ran) in listas.items():
    us = {m.m for m in ms}
    j2 = re.sub(r'cab_%s: \{[^}]*\}' % n, 'cab_%s: { %s }' % (n, ', '.join(f"{k}: '{v}'" for k, v in ran.items() if k in us)), j2)
if not os.environ.get('CRUDO'):
    if j2 != js:
        open(sk, 'w', encoding='utf-8').write(j2)
    sal = REPO + '/public/models/cabezas.glb'
    subprocess.run([TALLER + '/node_modules/.bin/gltf-transform', 'meshopt', crudo, sal], check=True, cwd=TALLER, stdout=subprocess.DEVNULL)
    print(os.path.getsize(sal) // 1024, 'KB')
