# Prendas con piel del héroe (public/models/ropa.glb). Cada prenda es una cáscara de la malla del cuerpo v2, así cae y se
# deforma igual que él, con los huesos del personaje. Hoy hay dos: 'buzo' (canguro con la capucha caída) y 'capucha'.
#
# Se corre con entorno.py después de armar el cuerpo (ver "Pipeline del héroe.md"):
#     prendas(ma, mu, carpeta)      ma y mu: los cuerpos 'm' y 'f' armados (armar() de heroe_cuerpo.py)
# y después ropa_glb.mjs junta todo en ropa.glb: nodo ropa_<nombre> y sus variantes _f, _robusto y _fino, que comparten
# triángulos, UV y pesos (solo cambian las posiciones).
#
# Para sumar una prenda: una función que devuelva {V, T, P, W, U, S, ORE} en la pose de reposo SIN agrandar (el espacio de
# m['V0']), con P en prenda_a (tela principal), prenda_b (canalé, vivos), prenda_c (cordones, detalles) o prenda_metal, y
# una línea en PRENDAS. Los pesos se copian de la parte del cuerpo que la prenda sigue (pesos_cerca): si no son los mismos
# que los de abajo, al moverse la atraviesa. Lo que la prenda tapa se esconde desde PRENDAS de public/js/piezas.js.
# Requiere cuerpo_base.py, heroe_cuerpo.py, heroe_rostro.py, heroe_pelo.py y heroe_atlas.py.


def _pieza(V, T, pieza, W, S=None):
    n = len(V)
    return dict(V=V, T=T, P=np.full(len(T), PZ[pieza]), W=W, U=np.zeros((len(T), 3, 2)), S=np.zeros((n, 2)) if S is None else S, ORE=np.zeros(n))


def _juntar_piezas(ps):
    r = unir(*[{k: p[k] for k in ('V', 'T', 'P', 'W', 'U')} for p in ps])
    r['S'] = np.concatenate([p['S'] for p in ps]); r['ORE'] = np.concatenate([p['ORE'] for p in ps])
    return r


def cascara(m, pieza, sale, nueva, alisar=0):
    # copia una parte del cuerpo corrida hacia afuera (sale: metros, número o función de los puntos)
    r = recortar(m, m['P'] == PZ[pieza]); V = r['V']; N = normales_vertice(V, r['T'])
    d = sale(V) if callable(sale) else np.full(len(V), sale)
    X = V + N * d[:, None]
    if alisar:
        b = np.zeros(len(X), bool); [b.__setitem__(l, True) for l in lazos(r['T'])]
        X = suavizar(X, r['T'], (~b).astype(float), alisar)
    return _pieza(X, r['T'], nueva, r['W'])


def buzo(m, q):
    todo = np.isin(m['P'], [PZ['camiseta'], PZ['mangas_largas']]); tor = m['P'] == PZ['camiseta']
    # en la costura del hombro, torso y manga van a la misma altura para que no quede luz entre los dos
    vuelo = lambda V: 0.0052 + ss(0.0, 0.045, np.where(V[:, 2] > 1.27, -SISA(V), 1)) * (0.0035 + 0.0095 * ss(1.40, 1.12, V[:, 2]) + 0.004 * campana(V, (0, -0.14, 1.12), (0.12, 0.08, 0.10))) + 0.010 * ss(1.11, 1.04, V[:, 2])
    torso = cascara(m, 'camiseta', vuelo, 'prenda_a', 3)
    # la tela pasa el cinturón: el borde de abajo se estira hasta la cadera y termina en un canalé
    V, T = torso['V'], torso['T']; b = max((l for l in lazos(T) if V[l, 2].max() < 1.02), key=len); o = b[np.argsort(np.arctan2(V[b, 0], -V[b, 1]))]
    a = np.arctan2(V[o, 0], -V[o, 1] - 0.0); bajo = bvh(m['V'], m['T'][np.isin(m['P'], [PZ['pantalon'], PZ['cinturon'], PZ['trabillas'], PZ['hebilla_cinturon']])])
    filas, ant = [], None; D = np.c_[np.sin(a), -np.cos(a), 0 * a]
    for z, x in ((0.985, 0.017), (0.965, 0.017), (0.945, 0.015), (0.930, 0.010)):
        r = np.array([bajo.ray_cast(Vector((0, 0, z)) + Vector(d) * 0.4, Vector(-d), 0.4)[3] or np.nan for d in D]); r = completar(0.4 - r[None])[0]
        filas.append((np.array([0, 0, z]) + D * (gaussian_filter1d(np.maximum(r, gaussian_filter1d(r, 2, mode='wrap')), 1.5, mode='wrap') + x)[:, None]))
    V[o, 2] = np.minimum(V[o, 2], 1.000); V[o, :2] = filas[0][:, :2] * 1.01
    X = np.concatenate([V[o], *filas]); f = np.arange(len(X)).reshape(-1, len(o)); pel = np.isin(m['P'], [PZ['pantalon'], PZ['camiseta']])
    falda = _pieza(X, mirar_a(X, tubo(f), np.tile(D, (len(f), 1))), 'prenda_a', pesos_cerca(m, pel, X, 10))
    s = np.linspace(0, len(o), 60, endpoint=False).astype(int); perfil = [(0.0010, 0.030), (0.0060, 0.027), (0.0072, 0.010), (0.0064, -0.010), (0.0010, -0.0160), (-0.0060, -0.010)]
    C, Tc = cinta(filas[-1][s], D[s], np.array([0, 0, 1.0]), perfil); ruedo = _pieza(C, Tc, 'prenda_b', pesos_cerca(m, pel, C, 10))
    mangas = cascara(m, 'mangas_largas', lambda V: 0.0058 + 0.0030 * campana(V * [0, 0, 1], (0, 0, 1.02), (1, 1, 0.05)), 'prenda_a')
    punos = cascara(m, 'punos', 0.0040, 'prenda_b')
    # ---- bolsillo canguro
    nx, nz = 15, 7; u, v = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(0, 1, nz)); z = 1.012 + 0.108 * v; an = 0.100 - 0.034 * ss(0.35, 1.0, v)
    tela = bvh(torso['V'], torso['T']); x = u * an; Y = np.array([[tela.ray_cast(Vector((a_, -0.4, b_)), Vector((0, 1, 0)), 0.6)[0] or Vector((a_, -0.14, b_)) for a_, b_ in zip(r1, r2)] for r1, r2 in zip(x, z)], float)
    borde = np.minimum(np.minimum(1 - np.abs(u), v), 1 - v); X = Y + np.array([0, -1.0, 0]) * (0.0010 + 0.0065 * ss(0.0, 0.12, borde))[..., None]
    F = np.arange(nx * nz).reshape(nz, nx); Tb = np.concatenate([np.stack([F[:-1, :-1], F[:-1, 1:], F[1:, 1:]], -1).reshape(-1, 3), np.stack([F[:-1, :-1], F[1:, 1:], F[1:, :-1]], -1).reshape(-1, 3)])
    X = X.reshape(-1, 3); bolsillo = _pieza(X, mirar_a(X, Tb, np.tile([0, -1.0, 0], (len(X), 1))), 'prenda_a', pesos_cerca(m, tor, X, 10))
    lado = []
    for s_ in (1, -1):
        c = np.stack([np.interp(np.linspace(0.1, 0.92, 9), v[:, 0], X.reshape(nz, nx, 3)[:, -1 if s_ > 0 else 0, k]) for k in range(3)], 1)
        V_, T_, _ = mechon(c + [0, -0.0045, 0], np.array([0, -1.0, 0]), 0.0055, 0.0030, 8, 6, 0.0, 0.0, 0.9, 0.9); lado.append(_pieza(V_, T_, 'prenda_b', pesos_cerca(m, tor, V_, 10)))
    # ---- capucha caída: un rollo alrededor del cuello, gordo y colgado atrás
    NA, NS = 52, 12; a = np.linspace(-np.pi, np.pi, NA, endpoint=False); at = 0.5 - 0.5 * np.cos(a); ad = np.cos(a)                    # at = 1 atrás
    eje = np.c_[np.sin(a) * (0.092 + 0.010 * at), -np.cos(a) * (0.094 - 0.006 * ss(0, 1, at)) + 0.004 + 0.012 * at, 1.532 + 0.052 * ss(0.10, 0.62, at) - 0.014 * ss(0.75, 1.0, at)]
    d = np.gradient(np.concatenate([eje[-2:], eje, eje[:2]]), axis=0)[2:-2]; d /= np.linalg.norm(d, axis=1)[:, None]
    af = np.c_[np.sin(a), -np.cos(a), 0 * a]; af -= d * (af * d).sum(1)[:, None]; af /= np.linalg.norm(af, axis=1)[:, None]; ar = np.cross(d, af); ar *= np.sign(ar[:, 2:3])
    ga, gu = 0.0200 + 0.0260 * ss(0.45, 1.0, at), 0.0165 + 0.0120 * ss(0.45, 1.0, at); C = []
    for k in range(NS):
        t = 2 * np.pi * k / NS; ca, sa = np.cos(t), np.sin(t); baja = np.maximum(ca, 0) ** 1.5 * ss(0.55, 1.0, at)
        C.append(eje + af * (ca * ga)[:, None] + ar * (sa * gu * (1 - 0.35 * max(ca, 0)))[:, None] + np.array([0, 0.004, -0.050]) * baja[:, None])
    C = np.concatenate(C); Tc = mirar_a(C, tubo(np.arange(NS * NA).reshape(NS, NA), True), np.concatenate([af * np.cos(2 * np.pi * k / NS) + ar * np.sin(2 * np.pi * k / NS) for k in range(NS)]))
    capu = _pieza(C, Tc, 'prenda_a', pesos_cerca(m, tor, C, 16))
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
        P = P + D * (0.025 + 0.011 * campana(np.degrees(el)[:, None], (-2,), (22,)) * np.abs(np.sin(a)) ** 4 + 0.014 * ss(0.2, 1.0, -np.cos(a)) * campana(np.degrees(el)[:, None], (35,), (28,)))[:, None]              # atrás arriba, la punta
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


# prenda -> (función, si depende de la cabeza hay que tejerla aparte para la mujer)
PRENDAS = {'buzo': (buzo, False), 'capucha': (capucha, True)}


def cuerpo_y_prenda(m, r, cual):
    # posiciones de la prenda en ese cuerpo: se deforma junto con la malla que sigue
    P = r['P'].copy(); manga = np.isin(P, [PZ['prenda_a'], PZ['prenda_b']]) & (SISA(r['V'][r['T']].mean(1)) > 0) & (r['V'][r['T']].mean(1)[:, 2] > 0.9) & (np.abs(r['V'][r['T']].mean(1)[:, 0]) > 0.2)
    P[manga] = PZ['mangas_largas']; n = len(m['V'])
    j = unir({k: m[k] for k in ('V', 'T', 'P', 'W', 'U')}, dict(V=r['V'], T=r['T'], P=P, W=r['W'], U=r['U']))
    return proporciones(j, cual)[n:]


def prendas(ma, mu, dir_, lado=1024):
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
