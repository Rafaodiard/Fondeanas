# Arma public/models/accesorios.glb. Hace falta un Python con bpy y numpy, y en TALLER el gltf-transform de siempre (ver entorno.py):
#   node tools/blender/accesorios_maniqui.mjs $TALLER/maniqui.json          (una vez, o cuando cambian los cuerpos o la ropa)
#   TALLER=/carpeta python3 tools/blender/accesorios_export.py [ids...]     (con ids arma solo esos, para probar: van a $TALLER/prueba.glb)
import os
import subprocess
import sys
import bpy

AQUI = os.path.dirname(os.path.abspath(__file__)); TALLER = os.environ.get('TALLER', '/tmp/taller_accesorios')
bpy.ops.wm.read_factory_settings(use_empty=True)
for a in ('accesorios_base.py', 'accesorios.py', 'accesorios_equipo.py', 'accesorios_mochilas.py'):
    if os.path.exists(os.path.join(AQUI, a)):
        exec(compile(open(os.path.join(AQUI, a), encoding='utf-8').read(), a, 'exec'))
cargar_maniqui(TALLER + '/maniqui.json')
pedidos = sys.argv[1:]; total = 0; largos = []
for id_, (fn, traje, hueso, tope, k) in ACC.items():
    if pedidos and id_ not in pedidos:
        continue
    piel = Cuerpo(traje, hueso, brazos='Arm' in hueso); random.seed(id_)
    r = fn(piel)
    for lado, piezas in (r.items() if isinstance(r, dict) else [('', r)]):
        _, t = terminar('acc_' + id_ + (f'_{lado}' if lado else ''), piezas, piel, **k); total += t
        if t > tope:
            largos.append(f'{id_}{lado}: {t} > {tope}')
crudo = TALLER + '/accesorios_raw.glb'; exportar(crudo)
sale = TALLER + '/prueba.glb' if pedidos else os.path.join(AQUI, '../../public/models/accesorios.glb')
subprocess.run([TALLER + '/node_modules/.bin/gltf-transform', 'meshopt', crudo, os.path.abspath(sale)], check=True, stdout=subprocess.DEVNULL)
subprocess.run(['node', os.path.join(AQUI, 'accesorios_juntar.mjs'), os.path.abspath(sale)], check=True, stdout=subprocess.DEVNULL, env={**os.environ, 'TALLER': TALLER})
print(f'{len(ACC)} accesorios, {total} triángulos, {os.path.getsize(sale) / 1024:.0f} KB'); [print('PASADO', x) for x in largos]
