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
    G = np.r_[np.broadcast_to(g, A.shape).ravel(), np.ones(len(V) - A.size)]
    r['S'] = np.stack([s.ravel() * mechas * 0.21, np.clip(t.ravel() * 1.25, 0, 1), 1 - G, 0.5 + 0.5 * np.sin(np.floor(s.ravel() * mechas) * 2.4)], 1)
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
    return casquete(q, _linea(NACE_F if f else NACE_M), lambda a, k: 0 * a + 0.0030, 'rapado', 48, 11, mechas=1, hondo=0, borde=0.03)


CENTRO_P = np.array([0, -0.047, 1.735])


def _dir(az, el):
    a, e = np.radians(az), np.radians(el)
    return np.stack([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)], -1)


def gajo(q, camino, ancho, alto, pieza, seg=6, tono=0.5, raiz=0.55, panza=0.38, cresta=0.0, cerrado=False, punta=1.6, hundido=0.0025, suelto=None):
    # Mechón grande esculpido, apoyado en el cráneo: nace angosto, engorda y termina en punta. camino: [(azimut, elevación,
    # cuánto se separa)], en grados y metros; suelto: puntos 3D que siguen cuando el pelo ya no toca la cabeza. ancho: medio ancho;
    # alto: panza del lomo; cresta: hacia qué lado se corre el filo. cerrado: con dorso (los que se ven de abajo).
    # S = (hebra, largo 0..1, borde 0..1, tono al azar): con eso heroe_atlas.py pinta raíz oscura, lomo claro y punta.
    c = np.array(camino, float); D = _dir(c[:, 0], c[:, 1]); P = posar(q, np.broadcast_to(CENTRO_P, D.shape), D) + D * 0
    N = normal_escultura(q, P, 3e-3); P = P + N * c[:, 2:3]; nc = len(P)
    if suelto is not None:
        P = np.concatenate([P, np.asarray(suelto, float)])
    # largo parejo: el parámetro del camino se reparte por distancia
    X = curva(P, 60); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; f = np.interp(np.linspace(0, L[-1], seg + 1), L, np.arange(60))
    C = np.stack([np.interp(f, np.arange(60), X[:, i]) for i in range(3)], 1); t = np.linspace(0, 1, seg + 1)
    T_ = np.gradient(C, axis=0); T_ /= np.linalg.norm(T_, axis=1)[:, None]
    R = C - CENTRO_P; R[:, 2] = np.where(R[:, 2] < 0, R[:, 2] * 0.15, R[:, 2]); R /= np.linalg.norm(R, axis=1)[:, None]
    la = np.cross(R, T_); la /= np.linalg.norm(la, axis=1)[:, None]; up = np.cross(T_, la)
    w = ancho * (raiz + (1 - raiz) * ss(0, panza, t)) * (1 - np.clip((t - panza) / (1 - panza), 0, 1) ** punta) + 1e-5
    h = alto * (0.55 + 0.45 * ss(0, panza, t)) * (1 - 0.80 * np.clip((t - panza) / (1 - panza), 0, 1) ** 1.8)
    us = np.array([-1.0, -0.56, cresta, 0.56, 1.0]); pf = np.array([0.0, 0.76, 1.0, 0.76, 0.0])
    G = C[:, None] + la[:, None] * (us[None, :, None] * w[:, None, None])
    # los costados siguen la curva de la cabeza (mientras el mechón está apoyado)
    d0 = np.linalg.norm(C - CENTRO_P, axis=1)[:, None]; v = G - CENTRO_P; r = np.linalg.norm(v, axis=2, keepdims=True)
    pega = np.ones(seg + 1) if suelto is None else ss(1.0, 0.55, f / 59 * (len(P) - 1) / max(nc - 1, 1))
    G = G + (CENTRO_P + v / r * d0[..., None] - G) * pega[:, None, None]
    V = G + up[:, None] * (h[:, None] * pf[None])[..., None]
    if not cerrado:
        V[:, [0, 4]] -= up[:, None] * hundido
    k = 5; V = np.concatenate([V[:-1].reshape(-1, 3), C[-1:] + up[-1:] * 0.0004]); T = []
    for i in range(seg):
        for j in range(4):
            a, b = i * k + j, i * k + j + 1
            T += [(a, a + k, b + k), (a, b + k, b)] if i < seg - 1 else [(a, len(V) - 1, b)]
        if cerrado:
            a, b = i * k + 4, i * k
            T += [(a, a + k, b + k), (a, b + k, b)] if i < seg - 1 else [(a, len(V) - 1, b)]
    T = np.array(T); n = up[np.minimum(T[:, 0] // k, seg)]; o = np.arange(len(T))
    if (normales_cara(V, T, False) * n).sum() < 0:
        T = T[:, ::-1]
    m = rigida(V, T, pieza); S = np.zeros((len(V), 4)); j = np.arange(len(V) - 1)
    S[:-1, 0] = tono * 7.3 + us[j % k] * ancho * 6; S[:-1, 1] = t[j // k]; S[:-1, 2] = np.abs(us[j % k]); S[:, 3] = tono; S[-1] = (tono * 7.3, 1, 0.3, tono)
    m['S'] = S
    return m


def casco(q, linea, alto, pieza, NC=30, NF=7, borde=0.12, copa=0.0, tono=(0.02, 1.0, 0.15)):
    # fondo oscuro debajo de los mechones: tapa los huecos entre uno y otro. copa: cuánto más alto en la coronilla
    r = casquete(q, linea, lambda a, k: 0 * a + alto + copa * ss(0.55, 0.0, k), pieza, NC, NF, mechas=1, hondo=0, borde=borde, revuelto=0)
    r['S'] = np.c_[r['S'][:, 0], np.tile(tono, (len(r['V']), 1))]
    return r


def pelo_jopo(q):
    # Undercut: costados y nuca rapados en degradé; arriba, mechones gordos que salen de la frente, se levantan en jopo, van
    # para atrás y caen en capas con las puntas sueltas. En la coronilla hay un remolino: de ahí nacen los de atrás.
    p = 'pelo_jopo'; out = [casco(q, _linea([(0, 38), (35, 37), (60, 40), (90, 40), (130, 30), (180, 20)]), 0.0080, p, copa=.010, tono=(0.16, 0.75, 0.2))]
    r = np.random.default_rng(11)
    g = lambda cam, w, h, **k: out.append(gajo(q, cam, w, h, p, tono=r.uniform(), cresta=r.uniform(-0.25, 0.25), **k))
    # capa de abajo, atrás: puntas sobre la nuca rapada
    for az, el, w in ((131, 13, .0165), (149, 6, .0185), (167, 0, .0195), (184, 3, .0195), (202, -1, .0190), (219, 7, .0175), (234, 14, .0160)):
        d = 6 if az < 180 else -6
        g([(az + d * 1.6, 46, .004), (az + d, 30, .009), (az, el + 9, .0105), (az - d * 0.8, el, .0135)], w, .0085, seg=6)
    # costados: van hacia atrás por encima de la oreja
    for s in (1, -1):
        for a0, e0, a1, e1, w in ((50, 45, 98, 27, .0150), (66, 53, 116, 30, .0165), (88, 58, 136, 33, .0170)):
            g([(s * a0, e0, .006), (s * (a0 * .6 + a1 * .4), (e0 + e1) / 2 + 6, .0125), (s * (a0 * .2 + a1 * .8), e1 + 5, .0130), (s * a1, e1, .0170)], w, .0085, seg=6)
        # y otra hilera más arriba, que rellena entre los costados y el jopo
        for a0, e0, a1, e1, w in ((56, 60, 112, 45, .0190), (78, 71, 130, 47, .0200)):
            g([(s * a0, e0, .011), (s * (a0 * .6 + a1 * .4), (e0 + e1) / 2 + 8, .0195), (s * (a0 * .2 + a1 * .8), e1 + 7, .0200), (s * a1, e1 - 4, .0220)], w, .0095, seg=6)
    # segunda capa de atrás: nace en el remolino
    for az, el, w in ((140, 27, .0190), (161, 20, .0205), (181, 17, .0205), (201, 21, .0205), (222, 28, .0185)):
        g([(176, 66, .009), (az * .55 + 176 * .45, 54, .0140), (az, el + 13, .0160), (az + (5 if az > 180 else -7), el, .0220)], w, .0095, seg=6, raiz=0.35)
    # arriba: de la frente a la coronilla, barridos apenas hacia un costado
    for x, w, al, fin in ((-50, .0190, .020, (-118, 55)), (-31, .0195, .031, (-138, 60)), (-11, .0205, .034, (-158, 63)), (10, .0205, .036, (178, 62)), (30, .0195, .033, (152, 58)), (49, .0190, .020, (128, 54))):
        fa, fe = fin; a1 = np.radians(x); y = _dir(x, 38); z = _dir(fa, fe)
        g([(x, 34, -.001), (x * 0.98, 41, al * .42), (x * 0.96, 50, al * .74), (x * 0.90, 63, al * 1.05), (x * 0.4, 84, al * .92), (fa, fe + 14, al * .62 + .006), (fa, fe, .024)], w, .0110, seg=9, raiz=0.22, panza=0.26, cerrado=True)
    # remolino: tres mechones cortos que giran alrededor de la coronilla
    for i in range(3):
        a = 40 + i * 120; c = lambda ang, rr: (176 + rr * np.sin(np.radians(ang)) / np.cos(np.radians(66)), 66 + rr * np.cos(np.radians(ang)), .0)
        q0, q1, q2 = c(a, 2), c(a + 50, 11), c(a + 105, 19); g([(*q0[:2], .015), (*q1[:2], .0195), (*q2[:2], .0230)], .0130, .0085, seg=4)
    # dos mechones que se escapan sobre la frente
    g([(24, 46, .018), (27, 41, .030), (31, 33, .026), (33, 24, .016)], .0085, .0060, seg=5, cerrado=True)
    g([(-37, 47, .012), (-42, 40, .021), (-46, 32, .018), (-47, 25, .011)], .0085, .0055, seg=5, cerrado=True)
    return unir_s(out)


def correa_nueva(q):
    # elástico de las antiparras: sale de los costados del marco y rodea la cabeza pegado al cráneo, por debajo del pelo
    az = np.linspace(-180, 180, 41)[:-1]; a = np.abs(az); el = np.interp(a, [0, 28, 60, 95, 180], [43, 41, 37, 33, 26]); sale = np.interp(a, [0, 25, 45, 70, 90, 180], [.030, .030, .020, .010, .0050, .0045])
    an = []
    for e, o in ((-3.6, 0.0), (0, 0.0016), (3.6, 0.0)):
        D = _dir(az, el + e); P = posar(q, np.broadcast_to(CENTRO_P, D.shape), D); an.append(P + normal_escultura(q, P, 3e-3) * (sale + o)[:, None])
    V, T = tira(an, True); T = T[(np.abs(az)[T % len(az)] >= 18).all(1)]
    if (normales_cara(V, T, False) * (V[T].mean(1) - CENTRO_P)).sum() < 0:
        T = T[:, ::-1]
    m = rigida(V, T, 'correa_antiparras'); m['S'] = np.zeros((len(V), 4))
    return m


def _azar(q, pieza, semilla):
    # agrega gajos con tono y filo al azar a una lista
    out, r = [], np.random.default_rng(semilla)
    def g(cam, w, h, **k):
        out.append(gajo(q, cam, w, h, pieza, tono=r.uniform(), cresta=r.uniform(-0.25, 0.25), **k))
    return out, g, r


def pelo_corto(q):
    # corto y despeinado: mechones cortos en gajos que salen de la coronilla, van para adelante y levantan la punta
    out, g, r = _azar(q, 'pelo_corto', 5)
    out.append(casco(q, _linea(NACE_M), 0.0085, 'pelo_corto', 34, 8, borde=0.22, tono=(0.30, 0.55, 0.3)))
    def fila(azs, e0, e1, w, sube, largo=0.0, barre=0.0):
        for az in azs:
            a = az + r.uniform(-4, 4); s = np.sign(az) if abs(az) < 179 else 1
            g([(a - s * 6, e0, .006), (a + barre * .5, (e0 + e1) / 2, .0115 + sube * .35), (a + barre + r.uniform(-5, 5), e1 + r.uniform(-3, 3), .0125 + sube)], w * r.uniform(.9, 1.12), .0085, seg=4, raiz=0.5, panza=0.42)
    fila((92, 113, 135, 158, 180, 202, 225, 247, 268), 20, -18, .0195, .002)                          # nuca y costados
    fila((66, -66), 36, 2, .0165, .003)
    fila((80, 104, 128, 152, 176, 200, 224, 248, 272, 296), 48, 8, .0225, .005)
    fila((92, 124, 156, 188, 220, 252, 284), 70, 34, .0250, .009)
    for i, x in enumerate((-46, -30, -14, 3, 20, 36, 50)):                                  # arriba: hacia la frente
        g([(x * 1.5, 74, .010), (x * 1.08, 58, .021), (x + 4, 42, .021), (x + 9 * (-1) ** i, 28 + 3 * (i % 2), .020 + .006 * (i % 2))], .0185, .0095, seg=5, raiz=0.5, cerrado=True)
    for i, x in enumerate((-70, -35, 0, 35, 70)):
        g([(180 + x * .5, 80, .012), (x * 1.6, 82, .022), (x * .95 + 6, 64, .030), (x * .85 + 14, 50, .036)], .0205, .0100, seg=5, raiz=0.5, cerrado=True)
    return unir_s(out)


def cae(r, z0=1.60, z1=1.44, hueso='Spine2'):
    # lo que cuelga por debajo del cuello acompaña a la espalda y no solo a la cabeza
    k = ss(z0, z1, r['V'][:, 2])
    r['W'][:, IH['Head']] = 1 - k; r['W'][:, IH[hueso]] = k * 0.65; r['W'][:, IH['Neck']] = k * 0.35
    return r


def _cuelga(az, zs, rs, y0=-0.030, gira=0.0):
    # puntos de un mechón que ya no toca la cabeza: a rs metros del eje del cuello, en las alturas zs
    a = np.radians(az + np.linspace(0, gira, len(zs)))
    return np.stack([np.sin(a) * rs, y0 - np.cos(a) * np.asarray(rs), zs], 1)


def _melena(q, g, r, azs, el0, w, zfin, rs, sale=0.012, raya=0.0, seg=8, alto=0.0105, y0=-0.030):
    # una capa de mechones que nacen en la raya, siguen el cráneo y caen
    for i, az in enumerate(azs):
        z = zfin(az) + r.uniform(-.010, .010); s = np.sign(180 - az % 360)
        zs = np.linspace(1.690, z, len(rs))
        g([(raya + (az - raya) * .82, el0, sale * .85), (az, el0 * .66, sale * 1.15), (az, el0 * .28, sale * 1.1)], w * r.uniform(.93, 1.10), alto, seg=seg, raiz=0.50, panza=0.45, punta=3.0, cerrado=True,
          suelto=_cuelga(az, zs, np.asarray(rs) + sale * .4, y0, r.uniform(-7, 7)))


def pelo_largo(q):
    # melena hasta los hombros con raya al medio: una capa larga atrás, otra más corta encima y mechones que enmarcan la cara
    p = 'pelo_largo'; out, g, r = _azar(q, p, 3)
    out.append(casco(q, _linea([(0, 38), (30, 36), (50, 27), (70, 8), (90, -8), (180, -30)]), 0.0085, p, 32, 9, copa=.013))
    largo = lambda a: 1.548 - 0.040 * ss(100, 170, 180 - abs(180 - a % 360))
    _melena(q, g, r, np.arange(74, 300, 19.0), 56, .0270, largo, (.100, .103, .106, .116), .010, seg=8)
    _melena(q, g, r, np.arange(64, 300, 25.6), 70, .0290, lambda a: largo(a) + 0.062, (.110, .113, .118, .124), .019, seg=8)
    for s in (1, -1):                                                                        # raya al medio: caen a los costados de la cara
        g([(s * 4, 52, .004), (s * 24, 47, .014), (s * 47, 36, .017)], .0190, .0100, seg=8, raiz=.5, panza=.45, punta=2.0, cerrado=True, suelto=[(s * .098, -.103, 1.742), (s * .101, -.094, 1.690), (s * .094, -.098, 1.632), (s * .088, -.112, 1.592)])
        g([(s * 5, 66, .008), (s * 40, 56, .019), (s * 66, 38, .021)], .0230, .0110, seg=8, raiz=.5, panza=.45, punta=2.0, cerrado=True, suelto=[(s * .112, -.076, 1.730), (s * .113, -.062, 1.670), (s * .106, -.062, 1.600), (s * .102, -.074, 1.555)])
        g([(s * 6, 82, .012), (s * 72, 68, .021), (s * 92, 44, .024)], .0250, .0110, seg=8, raiz=.5, panza=.45, punta=2.0, cerrado=True, suelto=[(s * .120, -.036, 1.730), (s * .120, -.028, 1.660), (s * .114, -.022, 1.585)])
        g([(s * 14, 88, .013), (s * 128, 72, .022), (s * 136, 46, .024)], .0250, .0110, seg=8, raiz=.5, panza=.45, punta=2.0, cerrado=True, suelto=_cuelga(s * 138, (1.720, 1.650, 1.590), (.112, .118, .122)))
    return cae(unir_s(out), 1.58, 1.44)


def _atado(q, linea, polo, pieza, mechas=11, alto=.0175):
    # pelo tirante hacia un nudo: lomos gordos que nacen en la frente y la nuca y se juntan en el polo (azimut, elevación)
    return casquete(q, linea, lambda a, k: alto + 0.003 * ss(0.8, 0.2, k), pieza, 66, 11, polo=_dir(*polo), mechas=mechas, hondo=0.68, borde=0.14, revuelto=0.25, semilla=2)


def pelo_cola(q):
    # cola de caballo alta: mechones peinados hacia el nudo, cola gorda en capas con la punta curvada y flequillo de costado
    p = 'pelo_cola'; out, g, r = _azar(q, p, 4); nudo = en_craneo(q, 180, 42, 0.012); lin = _linea(NACE_F)
    out.append(_atado(q, lin, (180, 42), p))
    for i, (x, y, l, w) in enumerate(((0, .010, .275, .034), (.024, .002, .235, .027), (-.024, .002, .245, .027), (.015, .022, .200, .025), (-.014, .024, .215, .025), (0, .030, .150, .022))):
        s = 1 if i % 2 else -1
        P = [nudo + [x * .2, .000, .000], nudo + [x * .5, .030 + y, .030], nudo + [x * 1.0, .072 + y, .006], nudo + [x * 1.35, .088 + y, -.070], nudo + [x * 1.3 + s * .004, .074 + y, -.070 - l * .42], nudo + [x * .7 + s * .012, .066 + y * 1.4, -.045 - l]]
        out.append(mecha(q, P, w, w * .72, p, afuera=np.array([x * 12, 1.0, 0.25]), seg=10, lados=7, punta=0.03, raiz=0.40, filo=0.22, s0=r.uniform()))
    out.append(toro_simple(nudo + [0, 0.007, 0.006], (0, 0.75, 0.66), 0.0180, 0.0080, 'coletero', 14, 5))
    _flequillo_lado(g); _sienes(g)
    return unir_s(out)


def _flequillo_lado(g, s=1, sale=.006):
    # flequillo que sale de un costado de la frente y cruza en abanico
    for x, e, w in ((52, 17, .0125), (38, 21, .0145), (22, 24, .0140)):
        g([(-14 * s, 52, .006 + sale), (s * (x * .35 - 6), 44, .014 + sale), (s * x * .80, 34, .019 + sale), (s * x, e, .013 + sale)], w, .0085, seg=6, raiz=.45, panza=.5, cerrado=True)
    for x, e, w in ((-34, 27, .0125), (-52, 15, .0125)):
        g([(-10 * s, 52, .006 + sale), (s * x * .55, 45, .013 + sale), (s * x * .92, 34, .014 + sale), (s * x, e, .009 + sale)], w, .0080, seg=6, raiz=.45, panza=.5, cerrado=True)


def _sienes(g, x=.0835, fin=1.650):
    # mechón fino delante de la oreja
    for s in (1, -1):
        g([(s * 56, 30, .004), (s * 66, 14, .007)], .0080, .0055, seg=6, raiz=.6, punta=1.6, cerrado=True, suelto=[(s * (x + .003), -.092, 1.712), (s * x, -.090, 1.680), (s * (x - .007), -.099, fin)])


def pelo_bob(q):
    # melena corta a la mandíbula: capas con las puntas hacia adentro, flequillo tupido y mechones que enmarcan la cara
    p = 'pelo_bob'; out, g, r = _azar(q, p, 7)
    out.append(casco(q, _linea([(0, 38), (30, 36), (50, 27), (70, 8), (90, -8), (180, -34)]), 0.0100, p, 32, 9, copa=.015))
    fin = lambda a: 1.628 - 0.010 * np.cos(np.radians(a))
    _melena(q, g, r, np.arange(78, 290, 20.5), 54, .0275, fin, (.106, .104, .088), .012, seg=7)
    _melena(q, g, r, np.arange(68, 300, 24.8), 72, .0300, lambda a: fin(a) + .024, (.116, .118, .108), .021, raya=8, seg=7, alto=.0115)
    for s in (1, -1):
        g([(8 + s * 8, 72, .012), (s * 52, 54, .023), (s * 68, 34, .024)], .0225, .0110, seg=8, raiz=.5, panza=.5, punta=2.2, cerrado=True, suelto=[(s * .108, -.080, 1.735), (s * .110, -.076, 1.690), (s * .104, -.084, 1.650), (s * .088, -.104, 1.618)])
        g([(8 + s * 5, 84, .014), (s * 74, 70, .025), (s * 90, 44, .027)], .0250, .0110, seg=7, raiz=.5, panza=.5, punta=2.2, cerrado=True, suelto=[(s * .120, -.046, 1.735), (s * .121, -.042, 1.690), (s * .108, -.050, 1.632)])
    for i, x in enumerate((-46, -33, -20, -7, 6, 19, 32, 45)):                               # flequillo
        g([(6 + x * .30, 72, .013), (x * .62, 54, .023), (x * .92, 38, .023), (x + 3, 23.5 - 3.0 * (i % 2) + abs(x) * .05, .015)], .0125, .0085, seg=6, raiz=.5, panza=.55, punta=2.4, cerrado=True)
    return unir_s(out)


def pelo_trenza(q):
    # trenza larga por la espalda, con el pelo peinado hacia la nuca y flequillo de costado
    p = 'pelo_trenza'; hs, g, r = _azar(q, p, 6); nudo = np.array([0, 0.074, 1.690]); lin = _linea(NACE_F)
    base = _atado(q, lin, (180, -14), p)
    _flequillo_lado(g); _sienes(g)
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
    return unir_s([*out, g, *hs])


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
    r = unir(*ms); r['S'] = np.concatenate([np.c_[m['S'], np.tile([0.5, 0.5], (len(m['S']), 1))[:, :4 - m['S'].shape[1]]] for m in ms])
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
