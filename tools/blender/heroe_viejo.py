# Piezas sueltas de la malla vieja del héroe (la de antes del cuerpo v2), de donde heroe_cuerpo.py saca la ropa y las manos.
# El número de pieza es su orden por cantidad de triángulos: vale para el personaje.glb del commit 8012f53 (entorno.py lo trae).
import collections

_PZ = {}


def piezas():
    # (pieza de cada cara, pieza de cada vértice, triángulos): componentes conexas soldando vértices en la misma posición
    if _PZ:
        return _PZ['cara'], _PZ['vert'], _PZ['tri']
    me = malla.data
    co = np.array([v.co for v in me.vertices])
    tri = np.array([p.vertices[:] for p in me.polygons])
    key, rep = {}, np.zeros(len(co), int)
    for i, c in enumerate(np.round(co / 2e-5).astype(int)):
        rep[i] = key.setdefault(tuple(c), i)
    par = list(range(len(co)))

    def fi(i):
        while par[i] != i:
            par[i] = par[par[i]]
            i = par[i]
        return i
    for a, b, c in rep[tri]:
        par[fi(a)] = fi(b)
        par[fi(b)] = fi(c)
    raiz = np.array([fi(rep[i]) for i in range(len(co))])
    orden = {r: k for k, (r, n) in enumerate(collections.Counter(raiz[tri[:, 0]]).most_common())}
    _PZ.update(vert=np.array([orden.get(r, -1) for r in raiz]), tri=tri, co=co)
    _PZ['cara'] = _PZ['vert'][tri[:, 0]]
    return _PZ['cara'], _PZ['vert'], _PZ['tri']


def _pesos_np():
    if 'W' not in _PZ:
        hs = [b.name for b in arm.data.bones]
        ix = {h: i for i, h in enumerate(hs)}
        gn = {g.index: ix[g.name] for g in malla.vertex_groups}
        W = np.zeros((len(malla.data.vertices), len(hs)))
        for v in malla.data.vertices:
            for g in v.groups:
                W[v.index, gn[g.group]] = g.weight
        _PZ.update(W=W, hs=hs, ix=ix)
    return _PZ['W'], _PZ['ix']
