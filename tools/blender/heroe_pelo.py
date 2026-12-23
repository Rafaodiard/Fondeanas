# Peinados del héroe por código (los usa heroe_cuerpo.py; requiere cuerpo_base.py y heroe_rostro.py).
#
# Cada peinado es un casquete que sigue el cráneo (columnas de la coronilla al nacimiento del pelo, con mechones gordos
# marcados por surcos) más algunos mechones sueltos que rompen la silueta. Las hebras salen de un "polo" (de dónde nace el
# peinado: la frente si va para atrás, la colita si va atado, la coronilla si cae): la coordenada s es el ángulo alrededor
# de ese polo. Al pintar, los atributos s y t por vértice (hebra y largo) dan las vetas del pelo.


def _rot_polo(polo):
    p = np.asarray(polo, float); p = p / np.linalg.norm(p)
    a = np.cross([1.0, 0, 0], p); a /= np.linalg.norm(a)
    return p, a, np.cross(p, a)


def surcos(s, n, fase=0.0, filo=0.55):
    # lomos redondos con valles filosos: 0 en el valle, 1 en el lomo
    return np.abs(np.sin(np.pi * (s * n + fase))) ** filo


def casquete(q, linea, alto, pieza, NC=60, NF=16, polo=(0, -1, 0.35), mechas=9, hondo=0.30, techo=88.0, revuelto=0.35, semilla=1, borde=0.10, centro=(0, -0.047, 1.735), azimut=(-np.pi, np.pi)):
    # linea(az) -> elevación (grados) del nacimiento del pelo; alto(az, k) -> grosor en metros (k = 0 coronilla, 1 borde)
    vuelta = azimut[1] - azimut[0] > 6.2
    az = np.linspace(azimut[0], azimut[1], NC + 1)
    if vuelta:
        az = az[:-1]
    k = np.linspace(0, 1, NF) ** 0.85
    A, K = np.meshgrid(az, k)
    L = np.broadcast_to(linea(az), A.shape)
    E = np.radians(techo + (L - techo) * K)
    D = np.stack([np.sin(A) * np.cos(E), -np.cos(A) * np.cos(E), np.sin(E)], -1)
    O = np.broadcast_to(np.asarray(centro, float), D.shape)
    P = posar(q, O, D); N = normal_escultura(q, P, 3e-3)
    p, a, b = _rot_polo(polo)
    R = P - np.asarray(centro)
    s = np.arctan2(R @ a, R @ b) / (2 * np.pi) + 0.5
    t = np.arccos(np.clip((R @ p) / np.linalg.norm(R, axis=-1), -1, 1)) / np.pi
    s2 = s + revuelto * 0.05 * (ruido(P, 22, semilla) - 0.5)
    g = surcos(s2, mechas, 0.13 * semilla)
    perfil = np.sqrt(np.clip((1 - K) / borde, 0, 1)) if borde else np.ones_like(K)
    h = alto(A, K) * (1 - hondo + hondo * g) * perfil - 0.0022 * (K >= 1 - 1e-9)
    V = (P + N * h[..., None]).reshape(-1, 3)
    T = []
    nc = len(az); m = nc if vuelta else nc - 1
    for i in range(NF - 1):
        for j in range(m):
            x, y = i * nc + j, i * nc + (j + 1) % nc
            T += [(x, x + nc, y + nc), (x, y + nc, y)]
    if vuelta:
        n = len(V); V = np.concatenate([V, V[:nc].mean(0)[None]]); T += [(n, j, (j + 1) % nc) for j in range(nc)]
        s, t = np.r_[s.ravel(), 0.5], np.r_[t.ravel(), 0.0]
    r = rigida(V, np.array(T), pieza)
    r['S'] = np.stack([s.ravel(), t.ravel()], 1)
    if (normales_cara(r['V'], r['T'], False) * (r['V'][r['T']].mean(1) - centro)).sum() < 0:
        r['T'] = r['T'][:, ::-1]
    return r


def mecha(q, puntos, ancho, grosor, pieza, afuera=None, seg=7, lados=6, punta=0.10, raiz=0.8, filo=0.5, giro=0.0, s0=0.0, hueso='Head'):
    # mechón suelto por esos puntos; 'afuera' por defecto se aleja del centro de la cabeza
    C = curva(puntos, seg + 1)
    if afuera is None:
        afuera = C - [0, -0.045, 1.70]; afuera = afuera / np.linalg.norm(afuera, axis=1)[:, None]
    V, T, _ = mechon(puntos, afuera, ancho, grosor, seg, lados, filo, giro, punta, raiz)
    r = rigida(V, T, pieza, hueso)
    n = (seg + 1) * lados
    S = np.zeros((len(V), 2)); S[:n, 0] = s0 + np.tile(np.arange(lados) / lados * 0.12, seg + 1); S[:n, 1] = np.repeat(np.linspace(0, 1, seg + 1), lados)
    S[n] = (s0, 0); S[n + 1] = (s0, 1)
    r['S'] = S
    return r


def en_craneo(q, az, el, sale=0.0, centro=(0, -0.047, 1.735)):
    # punto del cráneo en esa dirección (grados), 'sale' metros afuera
    a, e = np.radians(az), np.radians(el)
    D = np.array([[np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)]])
    P = posar(q, np.array([centro], float), D)
    return (P + normal_escultura(q, P, 3e-3) * sale)[0]


def _linea(puntos):
    # nacimiento del pelo: [(azimut en grados, elevación)], simétrico
    from scipy.interpolate import PchipInterpolator
    p = np.array(puntos, float); f = PchipInterpolator(p[:, 0], p[:, 1])
    return lambda az: f(np.abs(np.degrees(az)))


NACE_M = [(0, 37), (22, 36), (38, 31), (52, 20), (62, 9), (70, -6), (78, -12), (86, 0), (100, 10), (112, -4), (126, -22), (150, -36), (180, -40)]
NACE_F = [(0, 39), (22, 37), (38, 31), (52, 19), (62, 6), (70, -8), (78, -10), (86, 0), (100, 8), (112, -6), (126, -26), (150, -40), (180, -44)]


def pelo_rapado(q, f=False):
    return casquete(q, _linea(NACE_F if f else NACE_M), lambda a, k: 0 * a + 0.0022, 'rapado', 56, 13, mechas=1, hondo=0, borde=0.03)


def pelo_jopo(q):
    # undercut: arriba largo, peinado para atrás con jopo; costados cortos
    lin = _linea([(0, 38), (25, 37), (45, 35), (60, 38), (90, 42), (130, 36), (160, 26), (180, 20)])
    base = casquete(q, lin, lambda a, k: 0.0175 + 0.0100 * np.maximum(np.cos(a), 0), 'pelo_jopo', 72, 15, polo=(0, -1, 0.05), mechas=13, hondo=0.60, borde=0.30, semilla=3, revuelto=0.6)
    out = [base]
    rng = np.random.default_rng(4)
    # jopo: mechones gordos que nacen en la frente, suben y caen para atrás abriéndose
    for i, (x, w, al) in enumerate([(-0.050, .0150, .016), (-0.030, .0170, .028), (-0.008, .0175, .036), (0.014, .0175, .034), (0.034, .0165, .026), (0.052, .0145, .015)]):
        y = -0.140 + 9.0 * x * x; d = rng.uniform(-0.004, 0.004); z = 1.806 - 3.0 * x * x
        out.append(mecha(q, [(x * 0.90, y + 0.012, z), (x + d, y - 0.014, z + al * 0.70), (x * 1.06 + d, y + 0.012, z + al * 1.15 + 0.016), (x * 1.10, y + 0.062, z + al * 0.80 + 0.034), (x * 1.05 - d, y + 0.120, z + al * 0.30 + 0.036), (x * 0.95, y + 0.165, z + 0.022)],
                         w, w * 0.72, 'pelo_jopo', seg=11, punta=0.12, raiz=0.70, filo=0.6, s0=i * 0.17))
    # costados: mechones que van para atrás por encima de la sien
    for s in (1, -1):
        for i, (z, y0) in enumerate([(1.822, -0.110), (1.842, -0.095)]):
            out.append(mecha(q, [(s * 0.068, y0, z - 0.006), (s * 0.084, y0 + 0.045, z + 0.004), (s * 0.079, y0 + 0.095, z + 0.002), (s * 0.052, y0 + 0.140, z - 0.004)], 0.0125, 0.0070, 'pelo_jopo', seg=7, punta=0.10, s0=0.2 + 0.3 * i))
    out.append(mecha(q, [(0.026, -0.130, 1.824), (0.034, -0.160, 1.834), (0.043, -0.170, 1.812), (0.044, -0.165, 1.788)], 0.0065, 0.0048, 'pelo_jopo', seg=6, punta=0.05, s0=0.7))
    return unir_s(out)


def pelo_corto(q):
    # corto y despeinado, con las puntas hacia adelante
    lin = _linea(NACE_M)
    base = casquete(q, lin, lambda a, k: 0.0060 + 0.0110 * ss(0.95, 0.35, k), 'pelo_corto', 72, 15, polo=(0, 0.45, 1), mechas=17, hondo=0.60, borde=0.12, revuelto=1.2, semilla=5)
    out = [base]; rng = np.random.default_rng(8)
    for az, el, l in [(-34, 40, .030), (-21, 42, .036), (-8, 43, .040), (6, 43, .038), (19, 42, .036), (32, 40, .030), (-40, 56, .034), (-24, 60, .040), (-6, 62, .042), (12, 61, .040), (28, 58, .036), (44, 55, .032),
                      (-60, 60, .030), (62, 60, .030), (-90, 66, .030), (90, 66, .030), (-140, 62, .030), (140, 62, .030), (180, 60, .030), (-20, 78, .036), (30, 78, .034)]:
        p = en_craneo(q, az, el, 0.007); c = en_craneo(q, az, el + 14, 0.007)
        d = p - c; d /= np.linalg.norm(d); n = p - np.array([0, -0.047, 1.735]); n /= np.linalg.norm(n)
        d = d + np.array([rng.uniform(-.35, .35), 0, 0]); d /= np.linalg.norm(d)
        out.append(mecha(q, [p - d * l * 0.45, p + n * l * 0.18, p + d * l * 0.45 + n * l * 0.32, p + d * l * 0.90 + n * l * 0.20], 0.0105, 0.0070, 'pelo_corto', seg=5, punta=0.10, raiz=0.7, s0=rng.uniform()))
    return unir_s(out)


def cortina(q, pieza, az0, az1, el0, largo, afuera, NC=40, NF=14, mechas=9, hondo=0.35, semilla=2, grosor=0.012, cierra=0.25, raya=0.0, pesos=None):
    # Pelo que cae: sigue el cráneo desde la raya hasta donde la cabeza es más ancha y de ahí cuelga hasta z = largo(az).
    # Lleva dorso, así se ve bien de los dos lados. afuera(k) = cuánto se separa.
    az = np.radians(np.linspace(az0, az1, NC)); centro = np.array([0, -0.047, 1.735])
    filas = []
    k = np.linspace(0, 1, NF)
    zs = np.array([largo(a) for a in az])
    el = np.linspace(el0, -2, NF * 3)
    for j, a in enumerate(az):
        e = np.radians(el); D = np.stack([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)], 1)
        P = posar(q, np.broadcast_to(centro, D.shape), D)
        # baja derecho desde el punto más ancho
        ult = P[-1]; n = 8; zf = zs[j]
        c = np.stack([np.linspace(ult[0], ult[0], n), np.linspace(ult[1], ult[1], n), np.linspace(ult[2], zf, n)], 1)[1:]
        q_ = np.linspace(0, 1, n)[1:, None]
        c[:, :2] = c[:, :2] * (1 + 0.05 * np.sin(np.pi * q_)) - (c[:, :2] - [0, -0.02]) * cierra * q_ ** 2
        C = np.concatenate([P, c])
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        filas.append(np.stack([np.interp(k * L[-1], L, C[:, i]) for i in range(3)], 1))
    C = np.stack(filas, 1)                       # (NF, NC, 3)
    n = np.stack([np.broadcast_to(np.sin(az) , (NF, NC)), np.broadcast_to(-np.cos(az), (NF, NC)), np.zeros((NF, NC))], -1)
    ele = np.clip((C[..., 2] - 1.735) / 0.12, 0, 1)[..., None]
    n = n * np.sqrt(1 - ele ** 2) + np.array([0, 0, 1.0]) * ele
    s = np.broadcast_to(np.linspace(0, 1, NC), (NF, NC)); K = np.broadcast_to(k[:, None], (NF, NC))
    g = surcos(s + 0.02 * (ruido(C, 25, semilla) - 0.5), mechas, 0.2 * semilla)
    lado = np.minimum(1, np.minimum(s, 1 - s) / 0.05) ** 0.5
    h = (afuera(K) + grosor * (1 - hondo + hondo * g) * (0.35 + 0.65 * lado)) * (1 - 0.35 * ss(0.8, 1.0, K))
    # puntas en serrucho siguiendo los mechones
    C = C + np.array([0, 0, 1.0]) * ((1 - g) * 0.016 * ss(0.7, 1, K))[..., None]
    fu = C + n * h[..., None]; de = C + n * (np.maximum(h - grosor * 0.9, -0.004) * (1 - 0.0 * K))[..., None]
    V = np.concatenate([fu.reshape(-1, 3), de.reshape(-1, 3)]); N0 = NF * NC; T = []
    for i in range(NF - 1):
        for j in range(NC - 1):
            a, b = i * NC + j, i * NC + j + 1
            T += [(a, a + NC, b + NC), (a, b + NC, b), (N0 + a, N0 + b + NC, N0 + a + NC), (N0 + a, N0 + b, N0 + b + NC)]
        for j, sg in ((0, 1), (NC - 1, -1)):
            a = i * NC + j; t_ = [(a, N0 + a, N0 + a + NC), (a, N0 + a + NC, a + NC)]; T += t_ if sg > 0 else [x[::-1] for x in t_]
    for j in range(NC - 1):
        a = (NF - 1) * NC + j; T += [(a, N0 + a, N0 + a + 1), (a, N0 + a + 1, a + 1)]
        T += [(j, N0 + j + 1, N0 + j), (j, j + 1, N0 + j + 1)]
    T = np.array(T)
    # la cara de afuera mira para afuera
    f = T[:2 * (NC - 1)]
    if (normales_cara(V, f, False) * (V[f].mean(1) - centro)).sum() < 0:
        T = T[:, ::-1]
    r = rigida(V, T, pieza)
    r['S'] = np.stack([np.tile(s.ravel(), 2), np.tile(K.ravel(), 2)], 1)
    return r


def cae(r, z0=1.60, z1=1.44, hueso='Spine2'):
    # lo que cuelga por debajo del cuello acompaña a la espalda y no solo a la cabeza
    k = ss(z0, z1, r['V'][:, 2])
    r['W'][:, IH['Head']] = 1 - k; r['W'][:, IH[hueso]] = k * 0.65; r['W'][:, IH['Neck']] = k * 0.35
    return r


def pelo_largo(q):
    # melena hasta el cuello, con raya al medio, llevada para atrás de las orejas
    return unir_s([cae(cortina(q, 'pelo_largo', 48, 312, 76, lambda a: 1.560 - 0.045 * ss(1.6, 3.0, abs((a + np.pi) % (2 * np.pi) - np.pi)), lambda k: 0.004 + 0.012 * k, NC=54, NF=15, mechas=11, hondo=0.42, grosor=0.018, cierra=0.12), 1.58, 1.44),
                   casquete(q, _linea([(0, 38), (30, 36), (50, 27), (70, 20), (180, 12)]), lambda a, k: 0.0135 - 0.007 * np.exp(-(np.sin(a) / 0.10) ** 2) * (np.cos(a) > 0), 'pelo_largo', 60, 13, polo=(0, -0.55, 1), mechas=13, hondo=0.35, borde=0.12, semilla=2),
                   *[mecha(q, [(s * 0.020, -0.142, 1.832), (s * 0.052, -0.146, 1.806), (s * 0.083, -0.110, 1.768), (s * 0.094, -0.060, 1.735), (s * 0.090, -0.025, 1.700)], 0.0150, 0.0085, 'pelo_largo', seg=8, punta=0.15, s0=0.3 + 0.2 * s) for s in (1, -1)]])


def flequillo(q, pieza, puntos, ancho=0.013, grosor=0.0065, seg=7):
    out = []
    for i, p in enumerate(puntos):
        p = np.array(p, float); d = p[0] - [0, -0.047, 1.735]; p[0] -= d / np.linalg.norm(d) * 0.010        # la raíz nace adentro del casco
        out.append(mecha(q, p, ancho, grosor, pieza, seg=seg, punta=0.08, raiz=0.45, s0=0.31 * i))
    return out


def _sien(q, s, largo=1.640, x=0.083):
    # mechón fino delante de la oreja
    return [(s * 0.060, -0.118, 1.800), (s * 0.082, -0.108, 1.760), (s * (x + 0.004), -0.096, 1.710), (s * x, -0.094, largo + 0.03), (s * (x - 0.008), -0.100, largo)]


def pelo_cola(q):
    # cola de caballo alta: todo el pelo va hacia el nudo
    nudo = en_craneo(q, 180, 42, 0.012)
    base = casquete(q, _linea(NACE_F), lambda a, k: 0.0125 + 0.004 * ss(0.8, 0.2, k), 'pelo_cola', 76, 15, polo=(0, 0.80, 0.75), mechas=15, hondo=0.34, borde=0.16, revuelto=0.2, semilla=2)
    cola = [mecha(q, [nudo, nudo + [dx * 0.3, 0.030, 0.026], nudo + [dx * 0.9, 0.070, 0.006], nudo + [dx * 1.2, 0.092, -0.080], nudo + [dx, 0.080, -0.170], nudo + [dx * 0.4, 0.062 + 0.02 * k, -0.255 + 0.03 * k]],
                  a, g, 'pelo_cola', afuera=np.array([0, 1.0, 0.25]), seg=14, lados=10, punta=0.03, raiz=0.40, filo=0.06, s0=0.2 * k)
            for k, (dx, a, g) in enumerate([(0.0, 0.038, 0.034), (0.026, 0.026, 0.026), (-0.026, 0.026, 0.026)])]
    goma = toro_simple(nudo + [0, 0.007, 0.006], (0, 0.75, 0.66), 0.0180, 0.0075, 'coletero')
    fl = flequillo(q, 'pelo_cola', [[(-0.012, -0.120, 1.838), (0.012, -0.156, 1.826), (0.040, -0.158, 1.792), (0.062, -0.136, 1.762)],
                                    [(-0.014, -0.120, 1.836), (0.000, -0.160, 1.822), (0.022, -0.168, 1.794), (0.036, -0.162, 1.772)],
                                    [(-0.020, -0.120, 1.836), (-0.036, -0.150, 1.820), (-0.058, -0.142, 1.790), (-0.074, -0.118, 1.758)]])
    return unir_s([base, *cola, goma, *fl, *flequillo(q, 'pelo_cola', [_sien(q, 1), _sien(q, -1)], 0.0070, 0.0045)])


def pelo_bob(q):
    # melena corta a la mandíbula, con flequillo de costado
    lar = lambda a: 1.622 - 0.012 * np.cos(a)
    c = cortina(q, 'pelo_bob', 50, 310, 80, lar, lambda k: 0.006 + 0.016 * np.sin(np.pi * np.clip(k, 0, 1) ** 0.9), NC=54, NF=16, mechas=10, hondo=0.30, grosor=0.018, cierra=0.20)
    cap = casquete(q, _linea([(0, 39), (30, 37), (50, 28), (70, 22), (180, 15)]), lambda a, k: 0.0150 + 0 * a, 'pelo_bob', 60, 12, polo=(0.25, -0.35, 1), mechas=13, hondo=0.26, borde=0.10, semilla=4)
    pts = []
    for i, x1 in enumerate(np.linspace(-0.050, 0.060, 7)):
        x0 = 0.030 - 0.004 * i
        pts.append([(x0, -0.108, 1.856), (x0 + (x1 - x0) * 0.45, -0.158, 1.836), (x0 + (x1 - x0) * 0.85, -0.172 + 6.0 * x1 * x1, 1.796), (x1 * 1.05, -0.163 + 7.5 * x1 * x1, 1.763 + 0.10 * abs(x1 - 0.01))])
    s_ = [mecha(q, [(s * 0.055, -0.128, 1.822), (s * 0.083, -0.118, 1.770), (s * 0.095, -0.098, 1.710), (s * 0.092, -0.094, 1.655), (s * 0.080, -0.104, 1.618)], 0.0165, 0.0095, 'pelo_bob', seg=9, punta=0.12, s0=0.5 + s * 0.3) for s in (1, -1)]
    return unir_s([c, cap, *flequillo(q, 'pelo_bob', pts, 0.0125, 0.0070, 8), *s_])


def pelo_trenza(q):
    # trenza larga por la espalda
    nudo = np.array([0, 0.074, 1.690])
    base = casquete(q, _linea(NACE_F), lambda a, k: 0.0130 + 0.004 * ss(0.8, 0.2, k), 'pelo_trenza', 76, 15, polo=(0, 1.0, -0.35), mechas=15, hondo=0.34, borde=0.16, revuelto=0.2, semilla=6)
    # eje: baja pegada a la nuca y despega en la espalda. Dos tiras gordas que se cruzan
    eje = curva([nudo + [0, -0.030, 0.030], nudo + [0, -0.004, 0], (0, 0.090, 1.620), (0, 0.126, 1.520), (0, 0.158, 1.400), (0, 0.166, 1.270), (0, 0.162, 1.180)], 60)
    d = np.gradient(eje, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]
    lado = np.array([1.0, 0, 0]); up = np.cross(d, lado); up *= np.sign(up[:, 1:2])
    out = [base]
    n = 15
    for i in range(n):
        a = 2 + i * 3.45; b = min(a + 9.0, 58); w = 0.0310 * (1 - 0.38 * (i / n) ** 1.5) * (0.8 if i == 0 else 1)
        s = 1 if i % 2 else -1
        ii = np.linspace(a, b, 5); E = np.stack([np.interp(ii, np.arange(60), eje[:, c]) for c in range(3)], 1); Up = up[np.round(ii).astype(int)]
        of = np.array([0.95, 0.80, 0.30, -0.25, -0.55]) * s * w; al = np.array([-0.35, 0.10, 0.42, 0.20, -0.30]) * w
        out.append(mecha(q, E + np.outer(of, lado) + Up * al[:, None], w * 0.80, w * 0.66, 'pelo_trenza', afuera=Up[2], seg=6, lados=7, punta=0.40, raiz=0.55, filo=0.12, s0=0.13 * i))
    out.append(mecha(q, [eje[53], eje[58], eje[59] + [0, 0.002, -0.050], eje[59] + [0, -0.004, -0.095]], 0.0185, 0.0165, 'pelo_trenza', afuera=np.array([0, 1.0, 0]), seg=7, lados=8, punta=0.05, raiz=0.7, s0=0.4))
    for r in out[1:]:
        cae(r, 1.66, 1.48)
    g = cae(toro_simple(eje[56], d[56], 0.0150, 0.0065, 'coletero_trenza'), 1.66, 1.48)
    fl = flequillo(q, 'pelo_trenza', [[(0.010, -0.122, 1.838), (-0.012, -0.158, 1.828), (-0.042, -0.156, 1.794), (-0.066, -0.132, 1.758), (-0.080, -0.110, 1.715)],
                                      [(0.012, -0.122, 1.836), (0.036, -0.152, 1.820), (0.060, -0.140, 1.788), (0.077, -0.116, 1.752), (0.084, -0.100, 1.712)]], 0.0150, 0.0070, 9)
    return unir_s([*out, g, *fl])


def toro_simple(c, eje, R, r, pieza, seg=16, seg2=6):
    p, a, b = _rot_polo(eje)
    u, v = np.meshgrid(2 * np.pi * np.arange(seg) / seg, 2 * np.pi * np.arange(seg2) / seg2, indexing='ij')
    dirr = np.cos(u)[..., None] * a + np.sin(u)[..., None] * b
    V = (np.asarray(c) + dirr * (R + r * np.cos(v))[..., None] + p * (r * np.sin(v))[..., None]).reshape(-1, 3); T = []
    for i in range(seg):
        for j in range(seg2):
            q0, q1, q2, q3 = i * seg2 + j, ((i + 1) % seg) * seg2 + j, ((i + 1) % seg) * seg2 + (j + 1) % seg2, i * seg2 + (j + 1) % seg2
            T += [(q0, q1, q2), (q0, q2, q3)]
    T = np.array(T)
    if (normales_cara(V, T, False) * (V[T].mean(1) - c)).sum() < 0:
        T = T[:, ::-1]
    m = rigida(V, T, pieza); m['S'] = np.zeros((len(V), 2))
    return m


def unir_s(ms):
    r = unir(*ms); r['S'] = np.concatenate([m['S'] for m in ms])
    return r


def _parche(q, pieza, az, arriba, abajo, alto, NF, centro, mechas=0, hondo=0.0, semilla=1, cae_=None):
    # tela o pelo apoyado en la cara: filas entre dos alturas (en metros, según el azimut), a 'alto' de la piel
    k = np.linspace(0, 1, NF); A, K = np.meshgrid(az, k); Z = arriba(az)[None] * (1 - K) + abajo(az)[None] * K
    O = np.stack([np.full_like(A, centro[0]), np.full_like(A, centro[1]), Z], -1); D = np.stack([np.sin(A), -np.cos(A), 0 * A], -1)
    P = posar(q, O, D); r = np.linalg.norm(P - O, axis=-1)
    if cae_ is not None:                       # lo que cuelga no vuelve hacia el cuello
        for i in range(1, NF):
            r[i] = np.maximum(r[i], r[i - 1] * cae_)
    g = surcos(A / (2 * np.pi) + 0.012 * (ruido(P, 25, semilla) - 0.5), mechas, 0.2) if mechas else 1.0
    V = O + D * (r + alto(A, K) * (1 - hondo + hondo * g))[..., None]
    n = len(az); vuelta = az[-1] - az[0] > 6.0; T = []
    for i in range(NF - 1):
        for j in range(n if vuelta else n - 1):
            x, y = i * n + j, i * n + (j + 1) % n
            T += [(x, x + n, y + n), (x, y + n, y)]
    V = V.reshape(-1, 3); T = np.array(T); c = V[T].mean(1)
    if (normales_cara(V, T, False)[:, :2] * (c[:, :2] - np.array(centro)[:2])).sum() < 0:
        T = T[:, ::-1]
    m = rigida(V, T, pieza); m['S'] = np.stack([(A / (2 * np.pi) + 0.5).ravel(), K.ravel()], 1)
    return m


def _tab(az, puntos):
    from scipy.interpolate import PchipInterpolator
    p = np.array(puntos, float)
    return PchipInterpolator(p[:, 0], p[:, 1])(np.abs(np.degrees(az)))


def barba(q):
    # barba llena con bigote: patillas, volumen en la quijada y mechones que caen del mentón
    az = np.radians(np.linspace(-98, 98, 45)); c = (0, -0.045)
    out = [_parche(q, 'barba', az, lambda a: _tab(a, [(0, 1.6420), (9, 1.6425), (15, 1.655), (24, 1.668), (42, 1.676), (62, 1.690), (80, 1.716), (98, 1.744)]),
                   lambda a: _tab(a, [(0, 1.588), (25, 1.592), (50, 1.606), (72, 1.630), (90, 1.662), (98, 1.690)]),
                   lambda A, K: (0.0030 + 0.0190 * np.sin(np.pi * np.clip(K, 0, 1) ** 0.75) ** 0.8) * ss(np.radians(99), np.radians(72), np.abs(A)) + 0.0010 - 0.004 * ((K < 0.01) | (K > 0.99)), 9, c, 15, 0.45, 3, 0.965)]
    rng = np.random.default_rng(2)
    for i, x in enumerate(np.linspace(-0.052, 0.052, 7)):
        y = -0.150 + 9.0 * x * x; l = 0.105 - 14.0 * x * x
        out.append(mecha(q, [(x * 0.95, y + 0.012, 1.632), (x * 1.08, y - 0.016, 1.606), (x * 0.92, y - 0.012, 1.606 - l * 0.45), (x * 0.55 + rng.uniform(-.004, .004), y - 0.004 + 0.006 * (i % 2), 1.604 - l)],
                         0.0160, 0.0130, 'barba', afuera=np.array([x * 4, -1.0, 0]), seg=7, lados=7, punta=0.10, raiz=0.55, filo=0.3, s0=0.13 * i))
    for s in (1, -1):
        out.append(mecha(q, [(s * 0.001, -0.170, 1.6705), (s * 0.016, -0.1735, 1.6700), (s * 0.032, -0.163, 1.6560), (s * 0.040, -0.150, 1.6330), (s * 0.038, -0.148, 1.6120)], 0.0092, 0.0085, 'barba', afuera=np.array([s * 0.35, -1.0, 0.1]), seg=8, lados=7, punta=0.12, raiz=0.62, filo=0.2, s0=0.4 + 0.2 * s))
    return unir_s(out)


def panuelo(q):
    # pañuelo que tapa nariz y boca, con el pico adelante y el nudo en la nuca
    az = np.linspace(-np.pi, np.pi, 53)[:-1]; c = (0, -0.045)
    arr = lambda a: _tab(a, [(0, 1.7120), (12, 1.7060), (35, 1.7000), (70, 1.6860), (100, 1.6700), (140, 1.6560), (180, 1.6540)])
    aba = lambda a: _tab(a, [(0, 1.5150), (14, 1.5480), (30, 1.5830), (45, 1.5960), (80, 1.6060), (120, 1.6120), (180, 1.6140)])
    m = _parche(q, 'panuelo', az, arr, aba, lambda A, K: 0.0045 + 0.0030 * K + 0.0022 * np.sin(A * 9 + 7 * K) * ss(0.35, 0.8, K) - 0.0055 * (K < 0.01), 13, c, cae_=0.985)
    y = 0.046; n = [mecha(q, [(s * 0.004, y, 1.640), (s * 0.016, y + 0.010, 1.628), (s * 0.026, y + 0.008, 1.600), (s * 0.030, y + 0.012, 1.560)], 0.0130, 0.0045, 'panuelo', afuera=np.array([0, 1.0, 0]), seg=5, lados=6, punta=0.5, raiz=0.5, s0=0.1) for s in (1, -1)]
    return unir_s([m, toro_simple((0, y, 1.637), (0.99, 0, 0.12), 0.0075, 0.0085, 'panuelo', 10, 6), *n])


PEINADOS = {'m': [pelo_jopo, pelo_corto, pelo_largo, barba, panuelo], 'f': [pelo_cola, pelo_bob, pelo_trenza, panuelo]}
