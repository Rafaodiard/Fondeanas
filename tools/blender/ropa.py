# Prendas con piel del héroe (public/models/ropa.glb). Cada prenda es una cáscara de la malla del cuerpo v2, así cae y se
# deforma igual que él, con los huesos del personaje. Hay siete: 'buzo' (canguro con la capucha caída), 'capucha' (puesta),
# 'campera' (corta, abierta), 'tapado' (hasta media pierna), 'tunica' (con faja y falda corta), 'recto' (pantalón largo sin
# fruncir, tapa la caña de la bota) y 'armadura' (peto, hombreras, brazales, faldar y grebas).
#
# Se corre con heroe_armar.sh ropa, después de armar el cuerpo (ver "Pipeline del héroe.md"):
#     prendas(ma, mu, carpeta)      ma y mu: los cuerpos 'm' y 'f' armados (armar() de heroe_cuerpo.py)
# y después ropa_glb.mjs junta todo en ropa.glb: nodo ropa_<nombre> y sus variantes _f, _robusto y _fino, que comparten
# triángulos, UV y pesos (solo cambian las posiciones).
#
# Para sumar una prenda: una función que devuelva {V, T, P, W, U, S, ORE} en la pose de reposo SIN agrandar (el espacio de
# m['V0']), con P en prenda_a (tela principal), prenda_b (canalé, vivos), prenda_c (cordones, detalles), prenda_metal, placa_a o placa_b (chapas), y
# una línea en PRENDAS. Los pesos se copian de la parte del cuerpo que la prenda sigue (pesos_cerca): si no son los mismos
# que los de abajo, al moverse la atraviesa. Lo que la prenda tapa se esconde desde PRENDAS de public/js/piezas.js.
# Requiere cuerpo_base.py, heroe_cuerpo.py, heroe_rostro.py, heroe_pelo.py y heroe_atlas.py.

from scipy.ndimage import maximum_filter


def _pieza(V, T, pieza, W, S=None):
    n = len(V)
    return dict(V=V, T=T, P=np.full(len(T), PZ[pieza]), W=W, U=np.zeros((len(T), 3, 2)), S=np.zeros((n, 2)) if S is None else S, ORE=np.zeros(n))


def _juntar_piezas(ps):
    # une las partes y suelda los vértices que caen en el mismo lugar (de la misma pieza): sin costura en el sombreado
    r = unir(*[{k: p[k] for k in ('V', 'T', 'P', 'W', 'U')} for p in ps]); pv = np.repeat(r['P'], 3); v = r['T'].ravel()
    _, ini, inv = np.unique(np.c_[np.round(r['V'][v] / 2e-5).astype(np.int64), pv], axis=0, return_index=True, return_inverse=True)
    o = np.argsort(ini); lugar = np.empty(len(o), int); lugar[o] = np.arange(len(o))          # numerados por orden de aparición: igual en los dos cuerpos
    T = lugar[inv.ravel()].reshape(-1, 3); u = v[ini[o]]
    ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); n = len(u)
    return dict(V=r['V'][u], T=T[ok], P=r['P'][ok], W=r['W'][u], U=r['U'][ok], S=np.zeros((n, 2)), ORE=np.zeros(n))


def cascara(m, pieza, sale, nueva, alisar=0):
    # copia una parte del cuerpo corrida hacia afuera (sale: metros, número o función de los puntos)
    r = tapar(recortar(m, m['P'] == PZ[pieza])); V = r['V']; N = normales_vertice(V, r['T'])
    d = sale(V) if callable(sale) else np.full(len(V), sale)
    X = V + N * d[:, None]
    if alisar:
        b = np.zeros(len(X), bool); [b.__setitem__(l, True) for l in lazos(r['T'])]
        X = suavizar(X, r['T'], (~b).astype(float), alisar)
    return _pieza(X, r['T'], nueva, r['W'])


def por_fuera(m, V, i, piezas, margen, hasta=1.07):
    # corre hacia afuera los vértices i (abajo de 'hasta') que queden metidos en esas piezas del cuerpo
    i = i[V[i, 2] < hasta]; b = bvh(m['V'], m['T'][np.isin(m['P'], [PZ[p] for p in piezas])])
    for k in i:
        d = V[k, :2] / np.linalg.norm(V[k, :2]); r = np.linalg.norm(V[k, :2]); mx = 0
        for dz in (-0.012, 0.0, 0.012):
            for g in (-0.06, 0.0, 0.06):
                e = np.array([d[0] * np.cos(g) - d[1] * np.sin(g), d[0] * np.sin(g) + d[1] * np.cos(g), 0]); h = b.ray_cast(Vector((0, 0, V[k, 2] + dz)) + Vector(e) * 0.4, Vector(-e), 0.4)[3]
                mx = max(mx, 0.4 - h) if h else mx
        if r < mx + margen:
            V[k, :2] = d * (mx + margen)


def _d(p):
    return {k: p[k] for k in ('V', 'T', 'P', 'W', 'U')}


def cortar_prenda(p, f):
    # deja la parte de la prenda donde f(V) < 0; el borde queda limpio, sobre f = 0
    q = _d(p); g = f(q['V']); c = g[q['T']]
    if ((c > 0).any(1) & (c <= 0).any(1)).any():
        q = cortar(q, g, np.ones(len(q['T']), bool)); g = f(q['V'])
    q = recortar(q, g[q['T']].mean(1) < 0)
    return dict(q, S=np.zeros((len(q['V']), 2)), ORE=np.zeros(len(q['V'])))


def con_pesos(V, T, pieza, W):
    return _pieza(np.asarray(V, float), np.asarray(T), pieza, W)


def rigidos(X, **h):
    # pesos fijos: rigidos(X, UpperArm_L=0.6, Shoulder_L=0.4)
    W = np.zeros((len(X), len(HUESOS)))
    for n, w in h.items():
        W[:, IH[n.replace('_', '.')]] = w
    return W


def banda(E, af, ar, perfil, cerrada=False):
    # cinta que sigue la curva E (abierta o cerrada). perfil: [(afuera, arriba), ...]; devuelve V y T mirando hacia afuera
    af, ar = np.broadcast_to(af, E.shape), np.broadcast_to(ar, E.shape)
    C = np.concatenate([E + af * x + ar * z for x, z in perfil]); n, k = len(E), len(perfil); F = np.arange(n * k).reshape(k, n); c = np.mean(perfil, 0)
    G = F if not cerrada else np.concatenate([F, F[:, :1]], 1)
    T = np.concatenate([np.stack([G[:-1, :-1], G[:-1, 1:], G[1:, 1:]], -1).reshape(-1, 3), np.stack([G[:-1, :-1], G[1:, 1:], G[1:, :-1]], -1).reshape(-1, 3)])
    return C, mirar_a(C, T, np.concatenate([af * (x - c[0]) + ar * (z - c[1]) for x, z in perfil]))


def grilla(X, afuera, cerrada=False):
    # triángulos de una grilla de filas x columnas x 3
    nf, nc = X.shape[:2]; F = np.arange(nf * nc).reshape(nf, nc); G = np.concatenate([F, F[:, :1]], 1) if cerrada else F
    T = np.concatenate([np.stack([G[:-1, :-1], G[:-1, 1:], G[1:, 1:]], -1).reshape(-1, 3), np.stack([G[:-1, :-1], G[1:, 1:], G[1:, :-1]], -1).reshape(-1, 3)])
    V = X.reshape(-1, 3); return V, mirar_a(V, T, np.broadcast_to(afuera, X.shape).reshape(-1, 3))


def parejo(E, n, cerrada=False):
    # la misma curva con n puntos a distancias iguales
    Q = np.concatenate([E, E[:1]]) if cerrada else E; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    return np.stack([np.interp(np.linspace(0, L[-1], n, endpoint=not cerrada), L, Q[:, k]) for k in range(3)], 1)


def contorno(m, piezas, z, az, alto=0.022, c=(0.0, 0.0)):
    # a qué distancia del eje queda, en cada dirección, la cáscara convexa de esas piezas a la altura z (las dos piernas juntas)
    from scipy.spatial import ConvexHull
    T = m['T'][np.isin(m['P'], [PZ[p] for p in piezas])]; e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); A, B = m['V'][e[:, 0]], m['V'][e[:, 1]]; X = []
    for h in (z - alto / 2, z, z + alto / 2):                     # donde los triángulos cruzan esa altura
        k = (A[:, 2] - h) * (B[:, 2] - h) < 0; t = ((h - A[k, 2]) / (B[k, 2] - A[k, 2]))[:, None]; X.append((A[k] * (1 - t) + B[k] * t)[:, :2] - c)
    X = np.concatenate(X)
    E = ConvexHull(X).equations; D = np.c_[np.sin(az), -np.cos(az)]; k = D @ E[:, :2].T
    return np.where(k > 1e-6, -E[:, 2] / np.maximum(k, 1e-6), 9).min(1)


def pesos_falda(m, X, lado=None, desde=None):
    # Faldones: del cinturón para abajo la tela sigue a los muslos (y por atrás, abajo de la rodilla, algo a la pantorrilla).
    # lado: +1 o -1 si el paño es de una sola pierna por debajo de 'desde' (tajo); si no, en el medio se reparte
    z, y = X[:, 2], X[:, 1]; t = ss(0.955, 0.78, z) * 0.96; k = ss(-0.055, 0.055, X[:, 0])
    if lado:
        h = ss(desde + 0.05, desde - 0.06, z); k = k * (1 - h) + (lado > 0) * h
    b = ss(0.60, 0.42, z) * (0.20 + 0.45 * ss(-0.03, 0.07, y)); W = np.zeros((len(X), len(HUESOS)))
    for l, q in (('L', k), ('R', 1 - k)):
        W[:, IH['UpperLeg.' + l]] = t * q * (1 - b); W[:, IH['LowerLeg.' + l]] = t * q * b
    W[:, IH['Hips']] = 1 - t; h = ss(0.70, 0.84, z)[:, None]                     # en la cadera, los mismos pesos que el pantalón de abajo
    W = W * (1 - h) + pesos_cerca(m, np.isin(m['P'], [PZ['pantalon'], PZ['camiseta']]), X, 20) * h; return W / W.sum(1, keepdims=True)


def parche(sup, m, az, z0, z1, medio, alto, pieza, pesos, n=(7, 5), forma=None, c=(0.0, 0.0)):
    # tapita con relieve apoyada en la superficie (bolsillo, hebilla): centro en la dirección az, de z0 a z1
    d = np.array([np.sin(az), -np.cos(az), 0]); l = np.array([np.cos(az), np.sin(az), 0]); u, v = np.meshgrid(np.linspace(-1, 1, n[0]), np.linspace(0, 1, n[1])); Y = np.zeros((*u.shape, 3))
    for i in np.ndindex(u.shape):
        w = medio * (forma(v[i]) if forma else 1); o = np.array([*c, z0 + (z1 - z0) * v[i]]) + l * u[i] * w; h = sup.ray_cast(Vector(o + d * 0.5), Vector(-d), 0.5)[0]
        Y[i] = h if h else o + d * 0.13
    b = np.minimum(1 - np.abs(u), np.minimum(v, 1 - v) * 2); X = Y + d * np.where(b > 0.01, alto, -0.002)[..., None]
    V, T = grilla(X, d); return con_pesos(V, T, pieza, pesos(V))


def capucha_caida(m, tela):
    # Capucha caída: un rollo alrededor del cuello que atrás se abre en una bolsa que cuelga hasta el medio de la espalda, con el
    # borde doblado y la boca a la vista (se ve por dentro, más oscura).
    NA = 60; a = np.linspace(-np.pi, np.pi, NA, endpoint=False); at = 0.5 - 0.5 * np.cos(a); tor = m['P'] == PZ['camiseta']
    b = ss(0.50, 0.93, at)                                                   # cuánto hay de bolsa en esa dirección (1 = atrás)
    af = np.c_[np.sin(a), -np.cos(a), 0 * a]; ar = np.array([0, 0, 1.0])
    eje = np.c_[np.sin(a) * (0.094 + 0.012 * at), -np.cos(a) * (0.096 + 0.004 * at) + 0.004 + 0.008 * at, 1.532 + 0.050 * ss(0.10, 0.62, at) - 0.004 * ss(0.75, 1.0, at)]
    # sección (afuera, arriba) del rollo de adelante y de la bolsa de atrás, punto a punto: de la boca al dobladillo y vuelta por la espalda
    rollo = [(-0.0150, 0.0000), (-0.0130, 0.0120), (-0.0040, 0.0180), (0.0060, 0.0170), (0.0140, 0.0110), (0.0190, 0.0030), (0.0200, -0.0050), (0.0170, -0.0110), (0.0120, -0.0150), (0.0060, -0.0160), (0.0000, -0.0150), (-0.0060, -0.0130), (-0.0110, -0.0080)]
    bolsa = [(-0.0100, -0.0100), (0.0040, -0.0080), (0.0120, 0.0100), (0.0230, 0.0220), (0.0400, 0.0230), (0.0560, 0.0100), (0.0670, -0.0200), (0.0710, -0.0620), (0.0640, -0.1050), (0.0420, -0.1400), (0.0140, -0.1440), (0.0020, -0.0950), (-0.0040, -0.0400)]
    C = []
    for (x0, z0), (x1, z1) in zip(rollo, bolsa):
        k = b; C.append(eje + af * (x0 * (1 - k) + x1 * k)[:, None] + ar * (z0 * (1 - k) + z1 * k * (0.62 + 0.38 * ss(0.80, 1.0, at)))[:, None])
    C = np.array(C)
    # atrás la bolsa apoya en la espalda y se angosta hacia abajo
    baja = ss(0.0, 0.11, eje[None, :, 2] - C[..., 2]) * b; C[..., 0] *= 1 + 0.10 * b * ss(0.0, 0.03, C[..., 2] - 1.52) - 0.10 * baja
    for i, j in np.argwhere(baja > 0.02):
        h = tela.ray_cast(Vector((C[i, j, 0], 0.5, C[i, j, 2])), Vector((0, -1, 0)), 0.6)[0]
        if h:
            esp = {5: 0.050, 6: 0.058, 7: 0.056, 8: 0.046, 9: 0.026, 10: 0.006}.get(i, 0.003); C[i, j, 1] += (max(C[i, j, 1], h[1] + esp) - C[i, j, 1]) * min(1, baja[i, j] * 1.5) if i > 4 else 0
    C[4:9] += (af * (0.0035 * np.cos(a * 9) * b)[:, None])[None]             # un par de pliegues
    NC = len(C); V = C.reshape(-1, 3); cen = np.tile(eje + af * (0.02 * b)[:, None] - ar * (0.045 * b)[:, None], (NC, 1))
    T = mirar_a(V, tubo(np.arange(NC * NA).reshape(NC, NA), True), V - cen); r = con_pesos(V, T, 'prenda_a', pesos_cerca(m, tor, V, 16))
    n = np.repeat(np.arange(NC), NA); q = (n[T] <= 3).all(1) & (np.tile(b, NC)[T].mean(1) > 0.35); r['P'][q] = PZ['prenda_b']      # el forro de la boca
    return r


def buzo(m, q):
    todo = np.isin(m['P'], [PZ['camiseta'], PZ['mangas_largas']]); tor = m['P'] == PZ['camiseta']
    # en la costura del hombro, torso y manga van a la misma altura para que no quede luz entre los dos
    vuelo = lambda V: 0.0052 + ss(0.0, 0.045, np.where(V[:, 2] > 1.27, -SISA(V), 1)) * (0.0035 + 0.0095 * ss(1.40, 1.12, V[:, 2]) + 0.004 * campana(V, (0, -0.14, 1.12), (0.12, 0.08, 0.10))) + 0.010 * ss(1.11, 1.04, V[:, 2])
    torso = cascara(m, 'camiseta', vuelo, 'prenda_a', 3)
    # la tela pasa el cinturón: el borde de abajo se estira hasta la cadera y termina en un canalé
    torso = cortar_prenda(torso, lambda V: 1.030 - V[:, 2]); torso['P'][:] = PZ['prenda_a']          # sin el dobladillo de la remera, que da la vuelta hacia adentro
    V, T = torso['V'], torso['T']; b = max((l for l in lazos(T) if V[l, 2].max() < 1.04), key=len); o = b[np.argsort(np.arctan2(V[b, 0], -V[b, 1]))]
    a = np.arctan2(V[o, 0], -V[o, 1] - 0.0); bajo = bvh(m['V'], m['T'][np.isin(m['P'], [PZ['pantalon'], PZ['cinturon'], PZ['trabillas'], PZ['hebilla_cinturon']])])
    # el radio se mide en ángulos parejos y se lee en los del borde: la malla cortada tiene vértices muy juntos
    filas = []; D = np.c_[np.sin(a), -np.cos(a), 0 * a]; au = np.linspace(-np.pi, np.pi, 96, endpoint=False); Du = np.c_[np.sin(au), -np.cos(au), 0 * au]; leer_ = lambda r: np.interp(a, au, r, period=2 * np.pi)[:, None]
    for z, x in ((0.985, 0.019), (0.965, 0.021), (0.945, 0.020), (0.930, 0.014)):
        r = np.array([bajo.ray_cast(Vector((0, 0, z)) + Vector(d) * 0.4, Vector(-d), 0.4)[3] or np.nan for d in Du]); r = completar(0.4 - r[None])[0]
        filas.append(np.array([0, 0, z]) + D * leer_(gaussian_filter1d(np.maximum(r, gaussian_filter1d(r, 2, mode='wrap')), 1.5, mode='wrap') + x))
    r0 = gaussian_filter1d(np.interp(au, a, np.linalg.norm(V[o, :2], axis=1), period=2 * np.pi), 1.5, mode='wrap')
    V[o] = np.array([0, 0, 1.022]) + D * (0.45 * leer_(r0) + 0.55 * np.linalg.norm(filas[0][:, :2], axis=1)[:, None])
    fijo = np.ones(len(V)); fijo[o] = 0; torso['V'] = V = suavizar(V, T, fijo * ss(1.10, 1.06, V[:, 2]), 8)          # que la tela llegue al canalé sin quebrarse
    X = np.concatenate([V[o], *filas]); f = np.arange(len(X)).reshape(-1, len(o)); pel = np.isin(m['P'], [PZ['pantalon'], PZ['camiseta']])
    falda = _pieza(X, mirar_a(X, tubo(f), np.tile(D, (len(f), 1))), 'prenda_a', pesos_cerca(m, pel, X, 10))
    s = np.searchsorted(a, np.linspace(-np.pi, np.pi, 60, endpoint=False)) % len(o); perfil = [(-0.0060, 0.026), (0.0060, 0.032), (0.0105, 0.026), (0.0110, 0.010), (0.0090, -0.010), (0.0025, -0.0170), (-0.0060, -0.010)]
    C, Tc = cinta(filas[-1][s], D[s], np.array([0, 0, 1.0]), perfil); ruedo = _pieza(C, Tc, 'prenda_b', pesos_cerca(m, pel, C, 10))
    mangas = cascara(m, 'mangas_largas', lambda V: 0.0058 + 0.0030 * campana(V * [0, 0, 1], (0, 0, 1.02), (1, 1, 0.05)), 'prenda_a')
    punos = cascara(m, 'punos', 0.0040, 'prenda_b')
    # ---- bolsillo canguro
    nx, nz = 15, 7; u, v = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(0, 1, nz)); z = 1.034 + 0.096 * v; an = 0.100 - 0.034 * ss(0.35, 1.0, v)
    tela = bvh(torso['V'], torso['T']); x = u * an; Y = np.array([[tela.ray_cast(Vector((a_, -0.4, b_)), Vector((0, 1, 0)), 0.6)[0] or Vector((a_, -0.14, b_)) for a_, b_ in zip(r1, r2)] for r1, r2 in zip(x, z)], float)
    borde = np.minimum(np.minimum(1 - np.abs(u), v), 1 - v); X = Y + np.array([0, -1.0, 0]) * (0.0010 + 0.0065 * ss(0.0, 0.12, borde))[..., None]
    F = np.arange(nx * nz).reshape(nz, nx); Tb = np.concatenate([np.stack([F[:-1, :-1], F[:-1, 1:], F[1:, 1:]], -1).reshape(-1, 3), np.stack([F[:-1, :-1], F[1:, 1:], F[1:, :-1]], -1).reshape(-1, 3)])
    X = X.reshape(-1, 3); bolsillo = _pieza(X, mirar_a(X, Tb, np.tile([0, -1.0, 0], (len(X), 1))), 'prenda_a', pesos_cerca(m, tor, X, 10))
    lado = []
    for s_ in (1, -1):
        c = np.stack([np.interp(np.linspace(0.1, 0.92, 9), v[:, 0], X.reshape(nz, nx, 3)[:, -1 if s_ > 0 else 0, k]) for k in range(3)], 1)
        V_, T_, _ = mechon(c + [0, -0.0045, 0], np.array([0, -1.0, 0]), 0.0055, 0.0030, 8, 6, 0.0, 0.0, 0.9, 0.9); lado.append(_pieza(V_, T_, 'prenda_b', pesos_cerca(m, tor, V_, 10)))
    capu = capucha_caida(m, tela)
    # ---- cordones con puntera
    cor = []
    for s_ in (1, -1):
        p = [(s_ * 0.030, -0.104, 1.530), (s_ * 0.036, -0.128, 1.512)]
        for z in (1.470, 1.425, 1.385):
            h = tela.ray_cast(Vector((s_ * 0.040, -0.4, z)), Vector((0, 1, 0)), 0.6)[0]; p.append((s_ * 0.040, h[1] - 0.0062, z))
        V_, T_, _ = mechon(p, np.array([0, -1.0, 0]), 0.0036, 0.0036, 9, 6, 0.0, 0.0, 0.95, 0.95); cor.append(_pieza(V_, T_, 'prenda_c', pesos_cerca(m, tor, V_, 10)))
        V_, T_, _ = mechon([p[-1], np.array(p[-1]) + [0, 0, -0.018]], np.array([0, -1.0, 0]), 0.0050, 0.0050, 2, 7, 0.0, 0.0, 0.9, 0.95); cor.append(_pieza(V_, T_, 'prenda_metal', pesos_cerca(m, tor, V_, 10)))
    return _juntar_piezas([torso, falda, ruedo, mangas, punos, bolsillo, *lado, capu, *cor])


def capucha(m, q):
    # capucha puesta: envuelve la cabeza, deja la cara libre y apoya en los hombros
    NA, NF = 56, 20; az = np.linspace(-np.pi, np.pi, NA, endpoint=False); c = np.array([0, -0.047, 1.735]); g = np.abs(np.degrees(az))
    fin = np.interp(g, [0, 28, 42, 52, 60, 68, 76, 180], [1.822, 1.806, 1.780, 1.735, 1.670, 1.600, 1.530, 1.525]); filas = np.zeros((NF, NA, 3)); el = np.radians(np.linspace(88, -4, 40))
    for j, a in enumerate(az):
        D = np.stack([np.sin(a) * np.cos(el), -np.cos(a) * np.cos(el), np.sin(el)], 1); P = posar(q, np.broadcast_to(c, D.shape), D)
        P = P + D * (0.025 + 0.011 * campana(np.degrees(el)[:, None], (-2,), (22,)) * np.abs(np.sin(a)) ** 4 + 0.014 * ss(0.2, 1.0, -np.cos(a)) * campana(np.degrees(el)[:, None], (35,), (28,)) + 0.010 * ss(-0.1, 0.8, np.cos(a)) * campana(np.degrees(el)[:, None], (55,), (25,)))[:, None]              # atrás arriba, la punta
        u = P[-1]; h = np.linspace(0, 1, 12)[1:, None]; r = np.array([np.sin(a), -np.cos(a), 0]); hombro = np.array([r[0] * 0.150, r[1] * 0.112 + 0.004, 1.525])
        B = u * (1 - h) + np.array([u[0], u[1], 1.525]) * h; B[:, :2] += ((hombro - u)[None, :2] * ss(0.45, 1.0, h) - r[None, :2] * 0.016 * np.sin(np.pi * np.minimum(h * 1.25, 1)))
        C = np.concatenate([P, B]); k = C[:, 2] >= fin[j] - 1e-6; z_ = C[:, 2]; i = np.argmax(~k) if (~k).any() else len(C)
        if i < len(C):
            t = (z_[i - 1] - fin[j]) / (z_[i - 1] - z_[i]); C = np.concatenate([C[:i], (C[i - 1] * (1 - t) + C[i] * t)[None]])
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        filas[:, j] = np.stack([np.interp(np.linspace(0, L[-1], NF), L, C[:, n]) for n in range(3)], 1)
    for _ in range(2):
        filas[1:] = gaussian_filter1d(filas, 0.9, axis=1, mode='wrap')[1:]
    V = np.concatenate([filas.reshape(-1, 3), filas[0].mean(0)[None]]); n = NF * NA
    T = np.concatenate([tubo(np.arange(n).reshape(NF, NA)), np.stack([np.full(NA, n), np.arange(NA), (np.arange(NA) + 1) % NA], 1)]); T = mirar_a(V, T, V - [0, -0.03, 1.66])

    def pesos(X):
        k = ss(1.66, 1.545, X[:, 2])[:, None]; W = np.zeros((len(X), len(HUESOS))); W[:, IH['Head']] = 1
        return W * (1 - k) + pesos_cerca(m, m['P'] == PZ['camiseta'], X, 12) * k
    ps = [_pieza(V, T, 'prenda_a', pesos(V))]
    # vivo de la abertura (y del ruedo): un cordón grueso que sigue el borde
    E = filas[-1]; s = np.linspace(0, NA, 48, endpoint=False).astype(int); E = E[s]; d = np.gradient(np.concatenate([E[-1:], E, E[:1]]), axis=0)[1:-1]; d /= np.linalg.norm(d, axis=1)[:, None]
    af = E - filas[-3][s]; af /= np.linalg.norm(af, axis=1)[:, None]; no = np.cross(d, af); no *= np.sign((no * (E - [0, -0.02, 1.66])).sum(1))[:, None]
    C, Tc = cinta(E, no, af, [(0.0055, -0.012), (0.0085, -0.002), (0.0055, 0.0065), (-0.0030, 0.0070), (-0.0065, -0.001), (-0.0040, -0.010)]); ps.append(_pieza(C, Tc, 'prenda_b', pesos(C)))
    return _juntar_piezas(ps)


def _cascara_torso(m, vuelo, sisa=0.0100, pieza='prenda_a', alisar=3):
    # torso de la remera corrido hacia afuera; en la costura del hombro sale lo mismo que la manga
    return cascara(m, 'camiseta', lambda V: sisa + ss(0.0, 0.045, np.where(V[:, 2] > 1.27, -SISA(V), 1)) * (vuelo(V) - sisa), pieza, alisar)


def _sin_cuello(p, rx, ry, cy=0.004, z=1.40):
    # recorta el escote con una elipse
    return cortar_prenda(p, lambda V: np.where(V[:, 2] > z, 1 - np.hypot(V[:, 0] / rx, (V[:, 1] - cy) / ry), -1.0))


def _abajo(p, z=1.03):
    # el borde de abajo del torso, ordenado desde adelante hacia la izquierda del héroe (0..2pi)
    e = np.sort(p['T'][:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), axis=1); u, c = np.unique(e, axis=0, return_counts=True); i = np.unique(u[c == 1]); i = i[p['V'][i, 2] < z]
    a = np.arctan2(p['V'][i, 0], -p['V'][i, 1]) % (2 * np.pi); o = np.argsort(a); return i[o], a[o]


def _canto(p, f):
    # los dos bordes de la abertura de adelante (donde f = 0), de arriba hacia abajo: {+1: izquierdo, -1: derecho}
    V = p['V']; i = np.where((np.abs(f(V)) < 1e-5) & (V[:, 1] < 0))[0]
    return {s: V[j[np.argsort(-V[j, 2])]] for s in (1, -1) for j in [i[V[i, 0] * s > 0]]}


def _mangas(m, sale, codo, pieza, pieza_puno, puno=0.0070):
    # mangas y puños sobre los del cuerpo
    r = [cascara(m, 'mangas_largas', lambda V: sale + codo * campana(V * [0, 0, 1], (0, 0, 1.02), (1, 1, 0.05)) + 0.4 * codo * campana(V * [0, 0, 1], (0, 0, 1.20), (1, 1, 0.05)), pieza)]
    return r + [cascara(m, 'punos', puno, pieza_puno)] if pieza_puno else r


def campera(m, q):
    # Campera corta abierta sobre la remera: cuello, puños y cintura de canalé, mangas en otro color si el traje quiere
    # (C), cierre de metal y dos bolsillos en diagonal.
    ancho = lambda z: 0.026 + 0.026 * ss(1.05, 1.50, z)
    f = lambda V: np.where(V[:, 1] < 0, ancho(V[:, 2]) - np.abs(V[:, 0]), -1.0)
    vuelo = lambda V: 0.0125 + 0.0060 * ss(1.40, 1.12, V[:, 2]) + 0.0060 * campana(V * [0, 0, 1], (0, 0, 1.08), (1, 1, 0.07))
    torso = cortar_prenda(_sin_cuello(_cascara_torso(m, vuelo), 0.104, 0.092), f); torso['P'][:] = PZ['prenda_a']; tor = m['P'] == PZ['camiseta']; por_fuera(m, torso['V'], np.arange(len(torso['V'])), ('pantalon',), 0.0085)
    canto = _canto(torso, f)
    # cintura: la tela se frunce en un canalé que apoya en el cinturón
    o, a = _abajo(torso); V = torso['V']; V[o, 2] = np.minimum(V[o, 2], 1.004); D = np.c_[np.sin(a), -np.cos(a), 0 * a]; r0 = np.linalg.norm(V[o, :2], axis=1)
    c = contorno(m, ('pantalon', 'cinturon'), 0.985, a); filas = [V[o]] + [D * np.maximum(r, c + 0.004)[:, None] + [0, 0, z] for r, z in ((r0 + 0.004, 0.994), (r0 - 0.001, 0.982))]
    X, T = grilla(np.array(filas), D[None]); falda = con_pesos(X, T, 'prenda_a', pesos_cerca(m, np.isin(m['P'], [PZ['pantalon'], PZ['camiseta']]), X, 10))
    E = parejo(filas[-1], 56); d = np.c_[E[:, :2] / np.linalg.norm(E[:, :2], axis=1)[:, None], 0 * E[:, 0]]; pel = np.isin(m['P'], [PZ['pantalon'], PZ['camiseta']])
    X, T = banda(E, d, np.array([0, 0, 1.0]), [(-0.012, 0.0125), (0.0015, 0.0185), (0.0075, 0.0140), (0.0090, -0.008), (0.0065, -0.028), (0.0005, -0.037), (-0.0080, -0.034)]); cint = con_pesos(X, T, 'prenda_b', pesos_cerca(m, pel, X, 10))
    tela = bvh(torso['V'], torso['T']); ps = [torso, falda, cint, *_mangas(m, 0.0100, 0.0050, 'prenda_c', 'prenda_b')]
    # vista del cierre a cada lado, de punta a punta
    for s in (1, -1):
        E = np.concatenate([canto[s], filas[-1][[0 if s > 0 else -1]], filas[-1][[0 if s > 0 else -1]] - [0, 0, 0.034]]); E = parejo(E, 16); la = np.array([s * 1.0, 0, 0]); af = np.array([0, -1.0, 0])
        X, T = banda(E, af, la, [(-0.016, 0.002), (-0.001, -0.001), (0.0030, 0.0015), (0.0028, 0.0100), (0.0004, 0.0125)]); ps.append(con_pesos(X, T, 'prenda_b', pesos_cerca(m, pel, X, 12)))
        X, T = banda(E + [-s * 0.0015, 0, 0], af, la, [(-0.004, -0.0035), (0.0006, -0.0040), (0.0012, 0.0004), (-0.002, 0.001)]); ps.append(con_pesos(X, T, 'prenda_metal', pesos_cerca(m, pel, X, 12)))
        c_ = np.array([tela.ray_cast(Vector((s * x, -0.5, z)), Vector((0, 1, 0)), 0.7)[0] for x, z in zip(np.linspace(0.082, 0.118, 5), np.linspace(1.155, 1.050, 5))])
        X, T, _ = mechon(c_ + [0, -0.002, 0], np.array([0, -1.0, 0]), 0.0085, 0.0040, 5, 6, 0.0, 0.0, 0.9, 0.9); ps.append(con_pesos(X, T, 'prenda_b', pesos_cerca(m, tor, X, 10)))
    # cuello de canalé, parado y abierto adelante
    a = np.linspace(0.52, 2 * np.pi - 0.52, 40); ad = np.cos(a); D = np.c_[np.sin(a), -np.cos(a), 0 * a]
    E = np.c_[np.sin(a) * 0.0900, 0.004 - np.cos(a) * 0.0860, 1.530 + 0.030 * ss(0.95, -0.4, ad)]; h = (0.40 + 0.60 * ss(0.86, 0.35, ad))[:, None]
    X, T = grilla(np.array([E + D * x + np.array([0, 0, 1.0]) * z * h for x, z in ((0.018, -0.016), (0.0135, 0.002), (0.0100, 0.022), (0.0060, 0.040), (0.0010, 0.045), (-0.0050, 0.040), (-0.0040, 0.015), (-0.0060, -0.010))]), D[None])
    ps.append(con_pesos(X, T, 'prenda_b', pesos_cerca(m, tor, X, 14)))
    return _juntar_piezas(ps)


def tapado(m, q):
    # Sobretodo abierto hasta media pierna: solapas, tajo atrás y un paño por pierna, así cada uno sigue a su muslo.
    ZF, ZT = 0.40, 0.80
    ancho = lambda z: 0.030 + 0.030 * ss(1.10, 1.50, z) + 0.012 * ss(0.95, 0.45, z)
    f = lambda V: np.where(V[:, 1] < 0, ancho(V[:, 2]) - np.abs(V[:, 0]), -1.0); tor = m['P'] == PZ['camiseta']
    vuelo = lambda V: 0.0135 + 0.0030 * campana(V * [0, 0, 1], (0, 0, 1.30), (1, 1, 0.08)) + 0.0050 * ss(1.06, 0.98, V[:, 2])
    torso = cortar_prenda(_sin_cuello(_cascara_torso(m, vuelo, 0.0105), 0.104, 0.092), f); torso['P'][:] = PZ['prenda_a']; por_fuera(m, torso['V'], np.arange(len(torso['V'])), ('pantalon',), 0.0085); canto = _canto(torso, f)
    o, a = _abajo(torso); V = torso['V']; V[o, 2] = 0.992; r0 = np.linalg.norm(V[o, :2], axis=1); zs = np.array([0.965, 0.930, 0.880, 0.820, 0.740, 0.650, 0.560, 0.480, ZF]); k = len(o) // 2
    filas = [V[o]]; piel = ('pantalon', 'cinturon')
    for z in zs:
        h = (0.98 - z) / (0.98 - ZF); c = gaussian_filter1d(contorno(m, piel, z, a), 1.0, mode='nearest'); ad = np.cos(a)
        r = c + 0.018 + 0.034 * h ** 1.2 * (0.55 + 0.45 * np.abs(np.sin(a))) + 0.020 * h * ss(0.2, -0.8, ad) + 0.0095 * h * np.sin(a * 7) * ss(0.7, 0.2, ad)
        r = np.maximum(r, r0 * (1 - 0.25 * h) + 0.002) if z > 0.9 else r; X = np.c_[np.sin(a) * r, -np.cos(a) * r, np.full(len(a), z - 0.018 * h * (1 - ad) / 2)]
        w = ancho(z); g = ss(0.75, 0.0, np.minimum(a - a[0], a[-1] - a)); X[:, 0] += g * np.sign(X[:, 0]) * (w - np.abs(X[0, 0])); filas.append(X)
    filas = np.array(filas); ps = [torso, *_mangas(m, 0.0105, 0.0060, 'prenda_a', None)]; bor = {}
    zz = filas[:, 0, 2]; ab = ss(ZT + 0.02, ZT - 0.10, zz)
    for s, G in ((1, filas[:, :k + 1].copy()), (-1, filas[:, k:].copy())):
        j = -1 if s > 0 else 0; p = s * 0.012 * ab; G[:, j, 0] -= p; G[:, j, 1] += (0.004 if s > 0 else -0.001) * ab            # los paños se montan apenas en el tajo
        D = G * [1, 1, 0]; X, T = grilla(G, D); ps.append(con_pesos(X, T, 'prenda_a', pesos_falda(m, X, s, ZT)))
        bor[s] = G[:, 0 if s > 0 else -1]
        # dobladillo de abajo y del tajo
        E = parejo(G[-1], 22); d = np.c_[E[:, :2] / np.linalg.norm(E[:, :2], axis=1)[:, None], 0 * E[:, 0]]
        X, T = banda(E, d, np.array([0, 0, 1.0]), [(0.0012, 0.020), (0.0040, 0.017), (0.0045, 0.001), (0.0010, -0.003), (-0.0040, 0.000), (-0.0045, 0.016)]); ps.append(con_pesos(X, T, 'prenda_a', pesos_falda(m, X, s, ZT)))
    tod = unir(*[_d(p) for p in ps]); sup = bvh(tod['V'], tod['T'])
    for s in (1, -1):
        # canto de adelante: de la solapa al ruedo
        E = np.concatenate([canto[s][canto[s][:, 2] > 1.0], bor[s]]); E = parejo(E, 26); la = np.array([s * 1.0, 0, 0]); af = np.array([0, -1.0, 0])
        X, T = banda(E, af, la, [(-0.014, 0.003), (-0.002, -0.0015), (0.0028, 0.0005), (0.0032, 0.012), (0.0004, 0.0150)]); W = pesos_falda(m, X, s, ZT); W2 = pesos_cerca(m, tor, X, 12); h = ss(0.99, 1.03, X[:, 2])[:, None]
        ps.append(con_pesos(X, T, 'prenda_a', W * (1 - h) + W2 * h))
        # solapa: una hoja apoyada en el pecho, con el pico hacia el hombro
        z = np.linspace(1.500, 1.200, 12); an = np.interp(z, [1.200, 1.300, 1.400, 1.440, 1.465, 1.500], [0.003, 0.034, 0.058, 0.066, 0.046, 0.040]); u = np.linspace(0, 1, 6); G = np.zeros((12, 6, 3))
        for i in range(12):
            for j in range(6):
                x = s * (ancho(z[i]) - 0.002 + an[i] * u[j]); h = sup.ray_cast(Vector((x, -0.5, z[i])), Vector((0, 1, 0)), 0.7)[0]; G[i, j] = (x, (h[1] if h else -0.10) - (0.0010 if u[j] == 1 else 0.0075), z[i])
        X, T = grilla(G, np.array([0, -1.0, 0])); ps.append(con_pesos(X, T, 'prenda_b', pesos_cerca(m, tor, X, 12)))
        # bolsillos con tapa
        ps.append(parche(sup, m, s * 0.95, 0.835, 0.885, 0.050, 0.0065, 'prenda_a', lambda X: pesos_falda(m, X, s, ZT)))
        for zz_ in (1.150, 1.060):
            x = s * (ancho(zz_) + 0.020); h = sup.ray_cast(Vector((x, -0.5, zz_)), Vector((0, 1, 0)), 0.7)[0]; t = np.linspace(0, 2 * np.pi, 9)[:-1]
            B = np.concatenate([[[x, h[1] - 0.0065, zz_]]] + [np.c_[x + np.cos(t) * r, np.full(8, h[1] - y), zz_ + np.sin(t) * r] for r, y in ((0.0075, 0.0055), (0.0095, 0.0005))])
            T = np.concatenate([[(0, 1 + i, 1 + (i + 1) % 8) for i in range(8)], tubo(np.arange(1, 17).reshape(2, 8))]); ps.append(con_pesos(B, mirar_a(B, T, np.tile([0, -1.0, 0], (17, 1))), 'prenda_metal', pesos_cerca(m, tor, B, 10)))
    # vuelta de la manga
    pu = cascara(m, 'punos', 0.0105, 'prenda_b'); ps.append(pu)
    # cuello: sube por la nuca y se vuelca hacia afuera
    a = np.linspace(0.50, 2 * np.pi - 0.50, 44); ad = np.cos(a); D = np.c_[np.sin(a), -np.cos(a), 0 * a]; k_ = (0.55 + 0.45 * ss(0.88, 0.1, ad))[:, None]
    E = np.c_[np.sin(a) * 0.0900, 0.004 - np.cos(a) * 0.0860, 1.530 + 0.030 * ss(0.95, -0.4, ad)]
    X, T = grilla(np.array([E + D * x + np.array([0, 0, 1.0]) * z * k_ for x, z in ((-0.006, -0.014), (-0.002, 0.012), (0.0030, 0.034), (0.0100, 0.046), (0.0190, 0.044), (0.0300, 0.028), (0.0400, 0.004), (0.0430, -0.010), (0.0360, -0.010))]), D[None] + [0, 0, 0.5])
    ps.append(con_pesos(X, T, 'prenda_b', pesos_cerca(m, tor, X, 14)))
    return _juntar_piezas(ps)


def tunica(m, q):
    # Túnica sin mangas (las del cuerpo quedan a la vista): escote en V con vivo, faja con nudo y falda hasta medio muslo.
    f = lambda V: np.where((V[:, 1] < 0) & (V[:, 2] > 1.36), np.interp(V[:, 2], [1.375, 1.53], [0.0, 0.074]) - np.abs(V[:, 0]), -1.0); tor = m['P'] == PZ['camiseta']
    vuelo = lambda V: 0.0100 + 0.0050 * ss(1.40, 1.15, V[:, 2])
    torso = _sin_cuello(_cascara_torso(m, vuelo, 0.0100), 0.092, 0.084); torso = cortar_prenda(torso, f); torso['P'][:] = PZ['prenda_a']; por_fuera(m, torso['V'], np.arange(len(torso['V'])), ('pantalon',), 0.0085)
    o, a = _abajo(torso); V = torso['V']; V[o, 2] = 0.990; r0 = np.linalg.norm(V[o, :2], axis=1); zs = [0.960, 0.920, 0.870, 0.810, 0.740, 0.680]; filas = [V[o]]
    for z in zs:
        h = (0.98 - z) / 0.30; c = gaussian_filter1d(contorno(m, ('pantalon', 'cinturon'), z, a), 1.5, mode='wrap'); r = c + 0.018 + 0.042 * h ** 1.1 + 0.0085 * h * np.sin(a * 10)
        r = np.maximum(r, r0 * (1 - 0.2 * h)) if z > 0.9 else r; filas.append(np.c_[np.sin(a) * r, -np.cos(a) * r, np.full(len(a), z)])
    G = np.array(filas); X, T = grilla(G, G * [1, 1, 0], True); ps = [torso, con_pesos(X, T, 'prenda_a', pesos_falda(m, X))]
    E = parejo(G[-1], 64, True); d = np.c_[E[:, :2] / np.linalg.norm(E[:, :2], axis=1)[:, None], 0 * E[:, 0]]
    X, T = banda(E, d, np.array([0, 0, 1.0]), [(0.0010, 0.026), (0.0042, 0.023), (0.0050, 0.000), (0.0010, -0.004), (-0.0045, 0.000), (-0.0050, 0.020)], True); ps.append(con_pesos(X, T, 'prenda_b', pesos_falda(m, X)))
    # vivos del escote y de las sisas
    for l in lazos(torso['T']):
        E = torso['V'][l]; z = E[:, 2].mean()
        if z < 1.1 or np.ptp(E, axis=0).max() < 0.10:
            continue
        cuello = abs(E[:, 0].mean()) < 0.05; E = parejo(E, 52 if cuello else 40, True); E = gaussian_filter1d(E, 0.7, axis=0, mode='wrap'); c = E.mean(0); N = normales_vertice(torso['V'], torso['T']); no = N[cKDTree(torso['V']).query(E)[1]]
        t = np.gradient(np.concatenate([E[-1:], E, E[:1]]), axis=0)[1:-1]; t /= np.linalg.norm(t, axis=1)[:, None]; la = np.cross(t, no); la *= np.sign(((la * (E - c)).sum(1)).sum()); la = la if cuello else -la * -1
        X, T = banda(E, no, la, [(-0.008, -0.004), (0.0010, -0.0045), (0.0042, 0.000), (0.0036, 0.012), (0.0003, 0.0155)] if cuello else [(-0.016, 0.004), (-0.001, -0.004), (0.0040, 0.000), (0.0034, 0.010), (0.0003, 0.0135)], True)
        ps.append(con_pesos(X, T, 'prenda_b', pesos_cerca(m, tor, X, 12)))
    # faja
    sup = _d(_juntar_piezas(ps[:2])); sb = bvh(sup['V'], sup['T']); az = np.linspace(0, 2 * np.pi, 56, endpoint=False); D = np.c_[np.sin(az), -np.cos(az), 0 * az]; r = np.array([[0.5 - (sb.ray_cast(Vector((0, 0, z)) + Vector(x) * 0.5, Vector(-x), 0.5)[3] or 0.36) for x in D] for z in (1.000, 1.025, 1.055, 1.080)]).max(0)
    r = gaussian_filter1d(r, 1.5, mode='wrap'); E = D * r[:, None] + [0, 0, 1.040]
    X, T = banda(E, D, np.array([0, 0, 1.0]), [(-0.006, 0.038), (0.0050, 0.034), (0.0085, 0.018), (0.0050, 0.004), (0.0090, -0.012), (0.0055, -0.030), (-0.006, -0.034)], True); W = pesos_cerca(m, np.isin(m['P'], [PZ['pantalon'], PZ['camiseta']]), X, 12); ps.append(con_pesos(X, T, 'prenda_c', W))
    n = E[4]; no = D[4]; sale = n + no * 0.012
    X, T, _ = mechon([sale + [-0.020, 0, 0.004], sale + no * 0.008, sale + [0.020, 0, -0.004]], no, 0.022, 0.012, 4, 8, 0, 0, 0.8, 0.8); ps.append(con_pesos(X, T, 'prenda_c', pesos_cerca(m, tor, X, 10)))
    for dx, z1 in ((0.000, 0.760), (0.040, 0.800)):
        c_ = []
        for z in np.linspace(1.030, z1, 6):
            x = n[0] + dx * ss(1.03, 0.85, z); h = sb.ray_cast(Vector((x, -0.6, z)), Vector((0, 1, 0)), 0.6)[0]; c_.append((x, h[1] - 0.013, z))
        X, T, _ = mechon(c_, np.array([0, -1.0, 0]), 0.021, 0.0045, 6, 6, 0, 0, 0.95, 0.6); ps.append(con_pesos(X, T, 'prenda_c', pesos_falda(m, X)))
    return _juntar_piezas(ps)


def recto(m, q):
    # Pantalón recto y ancho hasta el empeine: reemplaza al del cuerpo (que va fruncido arriba de la bota).
    ZC = 0.60; p = cascara(m, 'pantalon', lambda V: 0.0015 + 0.0050 * ss(0.92, 0.70, V[:, 2]), 'prenda_a'); p = cortar_prenda(p, lambda V: ZC - V[:, 2]); ps = [p]
    pb = np.isin(m['P'], [PZ['pantalon'], PZ['botas']]); cx = m['V'][m['T']].mean(1)[:, 0]
    for s, l in ((1, 'L'), (-1, 'R')):
        i = max((x for x in lazos(p['T']) if abs(p['V'][x, 2] - ZC).max() < 1e-3 and p['V'][x, 0].mean() * s > 0), key=len); E = p['V'][i]; br, bo = bvh(m['V'], m['T'][pb & (cx * s > 0)]), bvh(m['V'], m['T'][(m['P'] == PZ['botas']) & (cx * s > 0)])
        kn, to = HL['LowerLeg.' + l], HL['Foot.' + l]; c0 = E.mean(0); a = np.arctan2((E[:, 0] - c0[0]) * s, -(E[:, 1] - c0[1])); D = np.c_[np.sin(a) * s, -np.cos(a), 0 * a]; r0 = np.linalg.norm(E - c0, axis=1); filas = [E]
        for z in (0.560, 0.500, 0.430, 0.350, 0.270, 0.190, 0.120, 0.075):
            t = (ZC - z) / (ZC - 0.10); c = np.array([np.interp(z, [to[2], kn[2], ZC], [to[0], kn[0], c0[0]]), np.interp(z, [to[2], kn[2], ZC], [to[1] - 0.006, kn[1], c0[1]]), z])
            r = np.array([0.22 - (br.ray_cast(Vector(c) + Vector(d) * 0.22, Vector(-d), 0.22)[3] or 0.15) for d in D]) if z > 0.40 else np.zeros(len(D))
            if 0.15 < z <= 0.40:                                 # la caña de la bota, sin el fruncido del pantalón viejo
                r = np.array([0.22 - (bo.ray_cast(Vector((c[0], c[1], min(z, 0.325))) + Vector(d) * 0.22, Vector(-d), 0.22)[3] or 0.16) for d in D])
            if z <= 0.15:                                        # el talón
                r = np.array([0.22 - (bo.ray_cast(Vector(c) + Vector(d) * 0.22, Vector(-d), 0.22)[3] or 0.16) for d in D]) * (np.cos(a) < 0.35)
            r = gaussian_filter1d(maximum_filter(r, 3, mode='wrap'), 2.0, mode='wrap') + (0.004 if z < 0.40 else 0); h = ss(0, 1, t); R_ = (r0 * (1 - h) + (0.088 + 0.008 * np.cos(a)) * h); R_ = np.maximum(R_, r + 0.007) + 0.0030 * np.sin(a * 5 + z * 30) * ss(0.45, 0.15, z)
            adel = ss(0.2, 1.0, np.cos(a)) * ss(0.16, 0.075, z); X = c + D * R_[:, None]; X[:, 2] += 0.040 * adel; X[:, 1] -= 0.012 * adel; filas.append(X)
        G = np.array(filas); G[1:3] = 0.5 * G[1:3] + 0.25 * (G[:2] + G[2:4]); X, T = grilla(G, D[None], True)

        def pesos(X):
            k = ss(kn[2] + 0.055, kn[2] - 0.055, X[:, 2])[:, None]; k2 = 0.35 * ss(0.16, 0.08, X[:, 2])[:, None]; A = rigidos(X, **{'UpperLeg_' + l: 1}); B = rigidos(X, **{'LowerLeg_' + l: 1}) * (1 - k2) + rigidos(X, **{'Foot_' + l: 1}) * k2
            h = ss(0.55, ZC, X[:, 2])[:, None]; return (A * (1 - k) + B * k) * (1 - h) + pesos_cerca(m, m['P'] == PZ['pantalon'], X, 6) * h
        ps.append(con_pesos(X, T, 'prenda_a', pesos(X))); k = np.linspace(0, len(D), 28, endpoint=False).astype(int)
        X, T = banda(G[-1][k], D[k], np.array([0, 0, 1.0]), [(0.0006, 0.022), (0.0030, 0.019), (0.0034, 0.002), (0.0005, -0.002), (-0.0060, 0.002)], True); ps.append(con_pesos(X, T, 'prenda_b', pesos(X)))
    return _juntar_piezas(ps)


def _placa(X, T, afuera, W, ps, borde=0.0042, n=40, pieza='placa_a'):
    # chapa con canto: la hoja y un reborde redondo en cada borde libre
    T = mirar_a(X, T, afuera); ps.append(con_pesos(X, T, pieza, W)); N = normales_vertice(X, T); W = np.asarray(W)
    for l in lazos(T):
        if len(l) < 6 or np.ptp(X[l], axis=0).max() < 0.05:
            continue
        L = np.linalg.norm(np.diff(X[np.r_[l, l[:1]]], axis=0), axis=1).sum(); k = max(12, min(n, int(L / 0.018))); E = parejo(X[l], k, True); j = cKDTree(X[l]).query(E)[1]; no = N[l[j]]
        t = np.gradient(np.concatenate([E[-1:], E, E[:1]]), axis=0)[1:-1]; t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; la = np.cross(t, no); la /= np.linalg.norm(la, axis=1)[:, None] + 1e-9
        C, Tc = banda(E, no, la, [(borde * np.sin(u), borde * np.cos(u)) for u in np.linspace(0, 2 * np.pi, 5)], True); ps.append(con_pesos(C, mirar_a(C, Tc, C - np.tile(E, (5, 1))), 'placa_b', np.tile(W[l[j]], (5, 1))))


def armadura(m, q):
    # Armadura de placas: peto con quilla, lamas en la cintura, escarcelas, hombreras de tres launas, brazales, rodilleras y
    # grebas. Cada chapa es rígida (un hueso, o dos en las juntas), así no se dobla como tela.
    ps = []; tor = m['P'] == PZ['camiseta']
    v = lambda V: 0.0150 + 0.0130 * campana(V, (0, -0.12, 1.30), (0.10, 0.09, 0.10)) + 0.0060 * np.exp(-(V[:, 0] / 0.012) ** 2) * (V[:, 1] < 0) * ss(1.42, 1.34, V[:, 2])
    peto = cascara(m, 'camiseta', v, 'placa_a', 10); peto = _sin_cuello(peto, 0.118, 0.100, 0.004, 1.38)
    peto = cortar_prenda(peto, lambda V: np.where(V[:, 2] > 1.24, SISA(V) + 0.016, -1.0)); peto = cortar_prenda(peto, lambda V: 1.120 - 0.030 * np.exp(-(V[:, 0] / 0.07) ** 2) * (V[:, 1] < 0) - V[:, 2])
    _placa(peto['V'], peto['T'], normales_vertice(peto['V'], peto['T']), peto['W'], ps, 0.0050, 64)
    az = np.linspace(0, 2 * np.pi, 44, endpoint=False); D = np.c_[np.sin(az), -np.cos(az), 0 * az]; S = np.array([1.0, 1.0, 0])
    for z, x in ((1.105, 0.0135), (1.062, 0.0165), (1.019, 0.0195)):                                 # lamas de la cintura
        G = [D * (gaussian_filter1d(contorno(m, ('camiseta', 'cinturon', 'pantalon'), z + dz, az), 1.2, mode='wrap') + x + y)[:, None] + [0, 0, z + dz - 0.012 * np.exp(-1)] for dz, y in ((0.026, -0.0030), (0.010, 0.0020), (-0.012, 0.0040), (-0.026, 0.0045), (-0.030, 0.0000))]
        X, T = grilla(np.array(G), D[None], True); W = pesos_cerca(m, tor, X, 30); ps.append(con_pesos(X, T, 'placa_a', W))
    for s, l in ((1, 'L'), (-1, 'R')):
        # escarcelas: dos chapas curvas sobre cada muslo
        for a0, a1, z0, z1, x in ((0.16, 0.95, 0.985, 0.745, 0.024), (0.88, 1.85, 0.990, 0.770, 0.030)):
            u, w = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 7)); G = np.zeros((7, 9, 3))
            for i in range(7):
                an = a0 + (a1 - a0) * u[i]; z = z0 + (z1 - z0) * w[i, 0]; c = contorno(m, ('pantalon', 'cinturon'), z, an); hueco = 1 - 0.45 * max(0, w[i, 0] - 0.55) * np.abs(2 * u[i] - 1) ** 2 * 2
                G[i] = np.c_[np.sin(an) * s * (c + x + 0.016 * w[i, 0]), -np.cos(an) * (c + x + 0.016 * w[i, 0]), z + (1 - hueco) * 0.11]
            d = np.repeat([[np.sin((a0 + a1) / 2) * s, -np.cos((a0 + a1) / 2), 0]], 63, 0); X, T = grilla(G, d.reshape(7, 9, 3)); t = (0.92 if a0 < 0.5 else 0.70) * ss(0.97, 0.86, X[:, 2])[:, None]
            _placa(X, T, d, rigidos(X, Hips=1) * (1 - t) + rigidos(X, **{'UpperLeg_' + l: 1}) * t, ps, 0.0040, 30)
        # hombreras: launas que se montan, de la de arriba (nace sobre el trapecio) a la del brazo
        a, e = HL['UpperArm.' + l], HL['LowerArm.' + l]; ej = (e - a) / np.linalg.norm(e - a); fr = np.array([0, -1.0, 0]); co = ej - fr * (ej @ fr); co /= np.linalg.norm(co); up = np.cross(fr, co) * s; up *= np.sign(up[2])
        for k, (r, c0, c1, me) in enumerate(((0.108, -1.35, 0.02, 0.098), (0.100, -0.16, 0.42, 0.094), (0.094, 0.24, 0.78, 0.088))):
            o = a + ej * (0.010 + 0.016 * k); u, fi = np.meshgrid(np.linspace(-1, 1, 11), np.linspace(c0, c1, 7 if k == 0 else 4)); d = np.cos(fi)[..., None] * up + np.sin(fi)[..., None] * co; cu = np.sqrt(1 - 0.72 * np.abs(u) ** 2.4)
            X = o + d * (r * cu * (1 + 0.10 * ss(c1 - 0.3, c1, fi)))[..., None] + fr * (u * me * (1 - 0.25 * ss(c0 + 0.7, c0, fi) * (k == 0)))[..., None]; V, T = grilla(X, d); t = (0.50, 0.75, 0.95)[k]
            _placa(V, T, (d * cu[..., None] + fr * u[..., None] * 0.6).reshape(-1, 3), rigidos(V, **{'UpperArm_' + l: t, 'Shoulder_' + l: 1 - t}), ps, 0.0040, 30)
        # brazal, rodillera y greba
        c = m['V'][m['T']].mean(1)

        def tubo_placa(a, b, t0, t1, piezas, sale, hueso, nf=7, na=22, forma=lambda t, g: 0):
            d = (b - a) / np.linalg.norm(b - a); L = np.linalg.norm(b - a); x = np.cross(d, [0, 1.0, 0]); x /= np.linalg.norm(x); y = np.cross(d, x); y *= -np.sign(y[1]); g = np.linspace(0, 2 * np.pi, na, endpoint=False); D_ = np.cos(g)[:, None] * y + np.sin(g)[:, None] * x
            b_ = bvh(m['V'], m['T'][np.isin(m['P'], [PZ[p] for p in piezas]) & (c[:, 0] * s > 0)]); G = []
            for t in np.linspace(t0, t1, nf):
                o = a + d * L * t; r = np.array([0.14 - (b_.ray_cast(Vector(o + v_ * 0.14), Vector(-v_), 0.14)[3] or 0.08) for v_ in D_]); r = gaussian_filter1d(np.maximum(r, gaussian_filter1d(r, 2, mode='wrap')), 1.2, mode='wrap'); G.append((o, r + sale + forma(t, g)))
            Q = np.array([x_[1] for x_ in G]); Q = np.maximum(Q, gaussian_filter1d(maximum_filter(Q, (3, 1)), 0.8, axis=0, mode='nearest')); G = [o + D_ * r[:, None] for (o, _), r in zip(G, Q)]
            X, T = grilla(np.array(G), D_[None], True); _placa(X, T, np.tile(D_, (nf, 1)), rigidos(X, **{hueso + '_' + l: 1}), ps, 0.0042, 28)
        tubo_placa(HL['LowerArm.' + l], HL['Hand.' + l], 0.26, 0.86, ('mangas_largas', 'guantes', 'brazos'), 0.0070, 'LowerArm', 5, 18, lambda t, g: 0.010 * ss(0.45, 0.26, t))
        K, F_ = HL['LowerLeg.' + l], HL['Foot.' + l]
        tubo_placa(K, F_, 0.20, 0.92, ('botas', 'pantalon'), 0.0130, 'LowerLeg', 11, 22, lambda t, g: 0.006 * np.exp(-((g + np.pi) % (2 * np.pi) - np.pi) ** 2 / 0.05) + 0.006 * ss(0.34, 0.22, t))
        o = K + [0, 0.004, 0.004]; th, fi = np.meshgrid(np.linspace(-1.40, 1.40, 11), np.linspace(-0.78, 0.78, 6)); d = np.stack([np.sin(th) * np.cos(fi), -np.cos(th) * np.cos(fi), np.sin(fi)], -1); b_ = bvh(m['V'], m['T'][(m['P'] == PZ['pantalon']) & (c[:, 0] * s > 0)]); r = np.array([0.16 - (b_.ray_cast(Vector(o + v_ * 0.16), Vector(-v_), 0.16)[3] or 0.09) for v_ in d.reshape(-1, 3)]).reshape(th.shape); r = np.minimum(r, 0.105) + 0.0100 + 0.013 * np.exp(-(th / 0.35) ** 2 - (fi / 0.5) ** 2)
        V, T = grilla(o + d * r[..., None] * [1.0, 1.0, 0.92], d); _placa(V, T, d.reshape(-1, 3), rigidos(V, **{'LowerLeg_' + l: 0.5, 'UpperLeg_' + l: 0.5}), ps, 0.0042, 34)
    return _juntar_piezas(ps)


# prenda -> (función, si depende de la cabeza hay que tejerla aparte para la mujer)
PRENDAS = {'buzo': (buzo, False), 'capucha': (capucha, True), 'campera': (campera, False), 'tapado': (tapado, False), 'tunica': (tunica, False), 'recto': (recto, False), 'armadura': (armadura, False)}


def cuerpo_y_prenda(m, r, cual):
    # posiciones de la prenda en ese cuerpo: se deforma junto con la malla que sigue
    P = r['P'].copy(); manga = np.isin(P, [PZ['prenda_a'], PZ['prenda_b'], PZ['prenda_c']]) & (SISA(r['V'][r['T']].mean(1)) > 0) & (r['V'][r['T']].mean(1)[:, 2] > 0.9) & (np.abs(r['V'][r['T']].mean(1)[:, 0]) > 0.2)
    P[manga] = PZ['mangas_largas']; n = len(m['V'])
    j = unir({k: m[k] for k in ('V', 'T', 'P', 'W', 'U')}, dict(V=r['V'], T=r['T'], P=P, W=r['W'], U=r['U']))
    return proporciones(j, cual)[n:]


def prendas(ma, mu, dir_, lado=1536):
    # arma, abre UV, pinta y guarda todas las prendas en dir_ (una sola hoja de texturas para todas)
    global LADO
    os.makedirs(dir_, exist_ok=True); ca, cu = (dict(m, V=m['V0']) for m in (ma, mu)); R = {n: (f(ca, ROSTROS['m']), f(cu, ROSTROS['f']) if x else None) for n, (f, x) in PRENDAS.items()}
    ms = [r[0] for r in R.values()]; viejo, LADO = LADO, lado
    for m, U in zip(ms, abrir_uv(ms)):
        m['U'] = U; m['V0'] = m['V']; preparar(m, ('prenda_a',))
    tex = hornear([(m, np.ones(len(m['T']), bool), 'm') for m in ms]); LADO = viejo
    for n, a in zip(('color', 'normal', 'orm'), tex):
        Image.fromarray(a).save(dir_ + '/%s.png' % n)
    for nombre, (r, rf) in R.items():
        ini = None
        for cual, b, x in (('m', ca, r), ('f', cu, rf or r), ('robusto', ca, r), ('fino', ca, r)):
            V = cuerpo_y_prenda(b, dict(r, V=x['V'], W=x['W']), cual); N = normales_pieza(r, V)
            if ini is None:
                c, ini = compactar(dict(r, V=V, NE=N), ini=True)
            p, n = V[r['T'].ravel()[ini]], N.reshape(-1, 3)[ini]
            c = dict(c, pos=np.stack([p[:, 0], p[:, 2] + 0.032, -p[:, 1]], 1).astype('<f4'), nor=np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1).astype('<f4'))
            guardar_malla(dir_ + '/%s_%s' % (nombre, cual), c, HUESOS)
        print(nombre, 'triángulos', len(r['T']), 'vértices', len(c['pos']))
    json.dump(list(R), open(dir_ + '/lista.json', 'w'))
    return R
