# Arma el héroe v2 y su ropa, por pasos. Se corre con entorno.py; lo más cómodo es heroe_armar.sh, que después hace los GLB.
#
#   base    malla vieja soldada y ordenada por piezas          -> TALLER/base.npz
#   cuerpos los cuerpos 'm' y 'f' (caras y peinados)           -> TALLER/arm_m.npz, arm_f.npz
#   atlas   UV y texturas de los dos cuerpos                   -> TALLER/atlas.pkl
#   guardar mallas de las cuatro complexiones y texturas       -> TALLER/salida/cuerpo
#   ropa    todas las prendas de ropa.py con su hoja           -> TALLER/salida/ropa
import pickle
cargar('cuerpo_base.py', 'heroe_cuerpo.py', 'heroe_rostro.py', 'heroe_pelo.py', 'heroe_atlas.py', 'ropa.py')
pasos = ARGS or ['base', 'cuerpos', 'atlas', 'guardar', 'ropa']
if 'base' in pasos:
    np.savez(BLEND + '/base.npz', **base())
if 'cuerpos' in pasos:
    b = dict(np.load(BLEND + '/base.npz'))
    for c in 'mf':
        np.savez(BLEND + '/arm_%s.npz' % c, **armar(b, c))
if 'atlas' in pasos:
    ma, mu = (dict(np.load(BLEND + '/arm_%s.npz' % c)) for c in 'mf')
    tex = atlas(ma, mu)
    pickle.dump((ma, mu, tex), open(BLEND + '/atlas.pkl', 'wb'))
if 'guardar' in pasos or 'ropa' in pasos:
    ma, mu, tex = pickle.load(open(BLEND + '/atlas.pkl', 'rb'))
if 'guardar' in pasos:
    guardar(ma, mu, tex, SALIDA + '/cuerpo')
if 'ropa' in pasos:
    prendas(ma, mu, SALIDA + '/ropa')
print('listo:', *pasos)
