# Cabezas nuevas del héroe (cuerpos 'm' y 'f'). La usa heroe_cuerpo.py; requiere cuerpo_base.py.
#
# La cara no sale de la malla vieja: es una escultura matemática (campo de distancia: elipsoides y cápsulas fundidos), así
# las superficies quedan limpias y el mismo código da una cara de varón y una de mujer cambiando números. Una grilla de
# anillos (más tupida adelante) se apoya sobre esa escultura tirando rayos; después se abren los ojos con anillos de
# párpado. Al pintar, el atlas vuelve a consultar la escultura (normal, labios, sombras) punto por punto.
#
# Metros, en reposo y ANTES de agrandar la cabeza: ojos en z ~ 1,730, mentón en 1,592, coronilla en 1,866; -Y es adelante.


# ---------------------------------------------------------------------------------------------------------- escultura
def d_elip(P, c, r):
    q = P - np.asarray(c); r = np.asarray(r, float)
    k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def d_caps(P, a, b, ra, rb):
    # cápsula con radio que cambia de ra a rb
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a
    t = np.clip((P - a) @ d / (d @ d), 0, 1)
    return np.linalg.norm(P - (a + t[..., None] * d), axis=-1) - (ra + (rb - ra) * t)


def fundir(a, b, k):
    # unión suave (k = ancho de la mezcla en metros)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def quitar(a, b, k):
    return -fundir(-a, b, k)


# Contorno de la cara por alturas: z, medio ancho, frente (sin nariz), qué tan cuadrada es la sección
def _tabla(*filas):
    return np.array(filas, float)[::-1]


ROSTROS = {
    'm': dict(
        craneo=((0, -0.047, 1.778), (0.0890, 0.1125, 0.0890)),
        contorno=_tabla((1.800, 0.0820, -0.1500, 2.1), (1.760, 0.0820, -0.1510, 2.2), (1.730, 0.0805, -0.1470, 2.2), (1.700, 0.0795, -0.1490, 2.2), (1.675, 0.0775, -0.1505, 2.2),
                        (1.650, 0.0735, -0.1505, 2.2), (1.628, 0.0670, -0.1475, 2.25), (1.610, 0.0585, -0.1455, 2.3), (1.560, 0.0540, -0.1480, 2.3)),
        quijada=((-0.150, 1.5915), (-0.035, 1.6240), 0.020),      # línea de la mandíbula de perfil: (y, z) mentón, (y, z) ángulo
        pomulo=((0.0560, -0.1080, 1.7030), (0.0200, 0.0240, 0.0110)),
        ceja_h=((0.0120, -0.1460, 1.7520), (0.0560, -0.1230, 1.7560), 0.0080, 0.0070),
        cuenca=((0.0380, -0.1720, 1.7290), (0.0280, 0.0250, 0.0150)),
        puente=((0, -0.1450, 1.7480), (0, -0.1690, 1.7060), 0.0082, 0.0100),
        punta=((0, -0.1710, 1.7030), (0.0116, 0.0125, 0.0095)),
        aleta=((0.0108, -0.1585, 1.6985), (0.0072, 0.0115, 0.0070)),
        menton=((0, -0.1290, 1.6100), (0.0300, 0.0220, 0.0180)), menton_k=0.030,
        cuello_r=(0.0585, 0.0620), nuez=0.0030,
        # labios: medio ancho, z de la línea, alto arriba, alto abajo, volumen arriba, volumen abajo, sonrisa, media sonrisa
        labios=(0.0300, 1.6540, 0.0052, 0.0076, 0.0022, 0.0030, 0.0022, 0.0030), morro=0.0205,
        ojo=(0.0385, 1.7285), medio=(0.0222, 0.0114, 0.0084), giro_ojo=3.5, caida=0.50, prof=-0.1345,
        iris=(0.0376, 1.7294, 0.0110), linea=0.0024, ala=0.0,
        ceja=[(0.0125, 1.7485), (0.0275, 1.7545), (0.0455, 1.7595), (0.0635, 1.7520)], ceja_alto=(0.0050, 0.0062, 0.0054, 0.0014), ceja_grosor=0.0036,
        oreja=(0.0300, 0.0185)),
}
ROSTROS['f'] = dict(ROSTROS['m'],
    craneo=((0, -0.047, 1.779), (0.0860, 0.1105, 0.0880)),
    contorno=_tabla((1.800, 0.0790, -0.1480, 2.05), (1.760, 0.0785, -0.1465, 2.1), (1.730, 0.0772, -0.1430, 2.1), (1.700, 0.0762, -0.1445, 2.1), (1.675, 0.0715, -0.1460, 2.1),
                    (1.650, 0.0635, -0.1452, 2.05), (1.628, 0.0525, -0.1400, 2.1), (1.612, 0.0420, -0.1365, 2.2), (1.560, 0.0360, -0.1375, 2.0)),
    quijada=((-0.150, 1.6040), (-0.035, 1.6400), 0.018),
    pomulo=((0.0440, -0.1055, 1.6930), (0.0260, 0.0270, 0.0195)),
    ceja_h=((0.0140, -0.1360, 1.7560), (0.0500, -0.1150, 1.7600), 0.0060, 0.0060),
    cuenca=((0.0385, -0.1700, 1.7270), (0.0280, 0.0230, 0.0160)),
    puente=((0, -0.1390, 1.7400), (0, -0.1610, 1.7080), 0.0066, 0.0076),
    punta=((0, -0.1605, 1.7060), (0.0102, 0.0105, 0.0086)),
    aleta=((0.0086, -0.1520, 1.7020), (0.0062, 0.0095, 0.0060)),
    menton=((0, -0.1205, 1.6200), (0.0230, 0.0200, 0.0165)), menton_k=0.034,
    cuello_r=(0.0455, 0.0510), nuez=0.0,
    labios=(0.0258, 1.6600, 0.0064, 0.0088, 0.0030, 0.0040, 0.0034, 0.0010),
    ojo=(0.0385, 1.7265), medio=(0.0242, 0.0150, 0.0098), giro_ojo=6.0, caida=0.35, prof=-0.1330,
    iris=(0.0378, 1.7280, 0.0134), linea=0.0032, ala=0.0060,
    ceja=[(0.0135, 1.7560), (0.0290, 1.7620), (0.0460, 1.7645), (0.0620, 1.7555)], ceja_alto=(0.0030, 0.0038, 0.0032, 0.0009), ceja_grosor=0.0020,
    morro=0.0235, oreja=(0.0260, 0.0160))


def labios(q, x, z):
    # (dentro del labio de arriba 0..1, dentro del de abajo 0..1, alto normalizado dentro del labio, z de la línea)
    w, zb, hu, hl, _, _, son, med = q['labios']
    t = x / w; a = np.minimum(np.abs(t), 1.0)
    zc = zb + son * t * t * 1.6 + med * np.maximum(t, 0) ** 1.6 - 0.0007 * np.exp(-(t / 0.22) ** 2)
    arriba = hu * (1 - a ** 2.0) ** 0.85 * (1 - 0.20 * np.exp(-(t / 0.16) ** 2)) + 1e-6
    abajo = hl * (1 - a ** 2.4) ** 0.9 + 1e-6
    su, sl = (z - zc) / arriba, (zc - z) / abajo
    f = ss(1.03, 0.94, np.abs(t))
    return f * (su >= 0) * ss(1.12, 0.92, su), f * (sl >= 0) * ss(1.12, 0.92, sl), np.where(z >= zc, su, sl), zc


def d_cara(q, P):
    # la cara por secciones: superelipse de medio ancho W(z), con el centro en y = -0,060
    c = q['contorno']; z = np.clip(P[..., 2], c[0, 0], c[-1, 0])
    if 'spl' not in q:
        from scipy.interpolate import PchipInterpolator
        q['spl'] = PchipInterpolator(c[:, 0], c[:, 1:])
    W, F, n = np.moveaxis(q['spl'](z), -1, 0)
    y = P[..., 1] + 0.060
    D = np.where(y < 0, -F - 0.060, 0.058)
    x = np.sqrt(P[..., 0] ** 2 + 1e-8)
    r = ((x / W) ** n + (np.sqrt(y * y + 1e-8) / D) ** n) ** (1 / n)
    d = (r - 1) * np.minimum(W, D) * 0.85
    # corte de la quijada: plano que pasa por el mentón y el ángulo de la mandíbula
    (y0, z0), (y1, z1), k = q['quijada']
    nz = np.array([(z1 - z0), -(y1 - y0)]); nz /= np.linalg.norm(nz)
    pl = (P[..., 1] - y0) * nz[0] + (P[..., 2] - z0) * nz[1]
    d = -fundir(-d, -pl, k)
    return -fundir(-d, -(P[..., 2] - 1.790), 0.03)


def escultura(q, P, fino=True):
    # distancia (aproximada) de cada punto a la superficie de la cabeza y el cuello. fino: con la raya de la boca y los
    # orificios de la nariz (van al mapa de normales; en la malla harían escalones)
    X = np.sqrt(P[..., 0] ** 2 + 1e-7)
    E = np.stack([X, P[..., 1], P[..., 2]], -1)
    d = fundir(d_elip(P, *q['craneo']), d_cara(q, P), 0.030)
    d = fundir(d, d_elip(P, (0, 0.000, 1.690), (0.0600, 0.0550, 0.0600)), 0.040)          # nuca
    d = fundir(d, d_elip(E, *q['pomulo']), 0.026)
    d = quitar(d, d_elip(E, *q['cuenca']), 0.018)
    d = fundir(d, d_caps(E, *q['ceja_h']), 0.016)
    d = fundir(d, d_elip(P, *q['menton']), q['menton_k'])
    lb = q['labios']
    d = fundir(d, d_elip(P, (0, q['contorno'][4, 2] + q.get('morro', 0.016), lb[1] - 0.001), (lb[0] * 1.2, 0.0200, 0.0200)), 0.020)     # bulto de la boca
    n = fundir(d_caps(P, *q['puente']), d_elip(P, *q['punta']), 0.012)
    n = fundir(n, d_elip(E, *q['aleta']), 0.0075)
    d = fundir(d, n, 0.0120)
    c1, c2 = q['cuello_r']
    d = fundir(d, d_caps(P, (0, -0.012, 1.640), (0, 0.010, 1.46), c1, c2), 0.020)
    d = fundir(d, d_elip(P, (0, 0.012, 1.470), (0.115, 0.075, 0.034)), 0.050)            # base del cuello (queda bajo la remera)
    if q['nuez']:
        d = d - q['nuez'] * campana(P, (0, -0.066, 1.560), (0.010, 0.020, 0.012))
    ad = ss(-0.110, -0.135, P[..., 1])
    u, l, s, zc = labios(q, P[..., 0], P[..., 2])
    w = lb[0]
    if fino:
        h = (lb[4] * u + lb[5] * l) * np.sin(np.pi * np.clip(s, 0, 1) ** 0.75) ** 0.8
    else:
        a = np.clip(1 - (P[..., 0] / (w * 1.12)) ** 2, 0, 1)
        h = a * (lb[4] * np.exp(-((P[..., 2] - zc - lb[2] * 0.55) / (lb[2] * 0.75)) ** 2) + lb[5] * np.exp(-((zc - lb[3] * 0.55 - P[..., 2]) / (lb[3] * 0.62)) ** 2))
    com = np.exp(-(((np.abs(P[..., 0]) - w * 1.05) / 0.0045) ** 2 + ((P[..., 2] - zc) / 0.0050) ** 2))
    h = h - 0.0008 * com
    h = h - 0.0020 * campana(P, (0, -0.150, lb[1] - lb[3] - 0.0065), (0.018, 0.03, 0.0045))       # surco sobre el mentón
    if fino:
        h = h - 0.0022 * np.exp(-((P[..., 2] - zc) / 0.0011) ** 2) * ss(1.12, 0.95, np.abs(P[..., 0]) / w)
        h = h - 0.0010 * np.exp(-(P[..., 0] / 0.0035) ** 2) * ss(0.012, 0.003, np.abs(P[..., 2] - (lb[1] + 0.0135)))      # bajo la nariz
        a = q['aleta']
        h = h - 0.0030 * campana(E, (a[0][0] * 0.60, a[0][1] - 0.007, a[0][2] - a[1][2] * 0.95), (0.0036, 0.0060, 0.0030))
    return d - h * ad


def normal_escultura(q, P, e=4e-4):
    g = np.stack([escultura(q, P + np.eye(3)[i] * e) - escultura(q, P - np.eye(3)[i] * e) for i in range(3)], -1)
    return g / (np.linalg.norm(g, axis=-1)[..., None] + 1e-12)


def posar(q, O, D, lejos=0.24, pasos=44):
    # por cada rayo que viene desde afuera (O + D·lejos) hacia O, el primer punto que toca la escultura
    ts = np.linspace(lejos, 0.002, pasos); hi = np.full(O.shape[:-1], lejos); lo = np.full(O.shape[:-1], 0.002); ya = np.zeros(O.shape[:-1], bool)
    ant = hi.copy()
    for t in ts[1:]:
        d = escultura(q, O + D * t, False) < 0
        nue = d & ~ya
        lo[nue] = t; hi[nue] = ant[nue]; ya |= d; ant[:] = t
    for _ in range(16):
        m = (lo + hi) / 2; d = escultura(q, O + D * m[..., None], False) < 0
        lo = np.where(d, m, lo); hi = np.where(d, hi, m)
    return O + D * ((lo + hi) / 2)[..., None]


# ---------------------------------------------------------------------------------------------------------- grilla
def reparto(peso, n, a, b):
    # n valores entre a y b, más juntos donde peso(x) es mayor
    x = np.linspace(a, b, 4000); w = np.cumsum(peso(x)); w = (w - w[0]) / (w[-1] - w[0])
    return np.interp(np.linspace(0, 1, n), w, x)


def grilla_cabeza(q, NC=76, NF=52):
    # Anillos horizontales desde la coronilla hasta el cuello. Azimut 0 = adelante (-Y), positivo hacia +X.
    az = reparto(lambda a: 1 + 1.9 * np.exp(-(a / 0.50) ** 2) + 0.8 * np.exp(-(a / 1.0) ** 2), NC + 1, -np.pi, np.pi)[:-1]
    # filas: parámetro v = elevación en grados mientras se está en la cabeza; el origen de los rayos baja con el cuello
    tab = np.array([  # v, elevación, y del origen, z del origen
        (0.00, 88.0, -0.045, 1.740), (0.30, 25.0, -0.050, 1.722), (0.42, 6.0, -0.052, 1.716), (0.72, -46.0, -0.052, 1.712),
        (0.80, -58.0, -0.040, 1.700), (0.86, -50.0, -0.012, 1.655), (0.92, -18.0, -0.002, 1.598), (0.96, 0.0, 0.002, 1.560), (1.0, 0.0, 0.006, 1.492)])
    v = reparto(lambda x: 0.55 + 1.5 * np.exp(-((x - 0.55) / 0.13) ** 2), NF, 0.0, 1.0)
    el, oy, oz = (np.radians(np.interp(v, tab[:, 0], tab[:, 1])), np.interp(v, tab[:, 0], tab[:, 2]), np.interp(v, tab[:, 0], tab[:, 3]))
    A, E = np.meshgrid(az, el)
    D = np.stack([np.sin(A) * np.cos(E), -np.cos(A) * np.cos(E), np.sin(E)], -1)
    O = np.stack([np.zeros_like(A), np.broadcast_to(oy[:, None], A.shape), np.broadcast_to(oz[:, None], A.shape)], -1)
    # adelante los rayos van casi paralelos (si salieran todos del centro, los costados de la nariz no se verían)
    k = (ss(0.35, 0.85, D @ np.array([0, -1.0, 0])) * ss(-0.95, -0.75, D[..., 2]))[..., None] * 0.36
    Q = O + D * 0.24; O = O + (Q - O) * k * [1, 0, 1]; D = Q - O; D /= np.linalg.norm(D, axis=-1)[..., None]
    P = posar(q, O, D)
    # una fila sigue la línea de la boca (y las vecinas la acompañan): el labio no hace escalones
    lb = q['labios']
    zc = labios(q, P[..., 0], P[..., 2])[3]
    fr = (P[..., 1] < -0.10) & (np.abs(P[..., 0]) < lb[0] * 1.5)
    i0 = int(np.argmin(np.abs(P[:, NC // 2, 2] - lb[1])))
    dz = (zc - P[i0][None, :, 2]) * np.exp(-((np.arange(NF)[:, None] - i0) / 3.0) ** 2) * ss(lb[0] * 1.7, lb[0] * 1.0, np.abs(P[..., 0])) * fr
    O = O + dz[..., None] * [0, 0, 1.0]
    P = posar(q, O, D)
    # el cuello se alisa a lo largo: donde el origen de los rayos baja rápido, las filas se cruzaban
    k = (ss(0.86, 0.92, v) * ss(1.0, 0.99, v))[:, None, None]
    for _ in range(40):
        P[1:-1] += k[1:-1] * 0.5 * ((P[2:] + P[:-2]) / 2 - P[1:-1])
    # los costados de la nariz quedan casi paralelos a los rayos: se emparejan los puntos (el detalle lo pone el mapa de normales)
    c, y0 = np.array(q['punta'][0]), q['punta'][0][1]; k = (ss(0.030, 0.012, np.abs(P[..., 0])) * ss(0.026, 0.014, np.abs(P[..., 2] - c[2] - 0.004)) * (P[..., 1] < -0.12))[..., None]
    for _ in range(5):
        L = (np.roll(P, 1, 1) + np.roll(P, -1, 1)); L[1:-1] += P[2:] + P[:-2]; L[1:-1] /= 4; P[1:-1] += (k * 0.5 * (L - P))[1:-1]
    V = np.concatenate([P.reshape(-1, 3), P[:1].mean(1) + [0, 0, 0.0004]])
    T = []
    for i in range(NF - 1):
        for j in range(NC):
            a, b = i * NC + j, i * NC + (j + 1) % NC
            c, d = a + NC, b + NC
            T += [(a, c, d), (a, d, b)] if (j < NC // 2) else [(a, c, b), (b, c, d)]
    n = NF * NC
    T += [(n, j, (j + 1) % NC) for j in range(NC)]
    return V, np.array(T)


def lazo_ojo(q, s, a):
    # contorno de la abertura del ojo en el plano del frente: ángulo a (0 = afuera, pi/2 = arriba). s = lado (+1 izquierdo)
    cx, cz = q['ojo']; w, up, lo = q['medio']
    c, n = np.cos(a), np.sin(a)
    x = w * np.sign(c) * np.abs(c) ** 0.92
    # el párpado de arriba tiene su punto más alto un poco hacia adentro y cae hacia afuera; el de abajo, al revés
    corr = 1 - (x / w) * q['caida'] * 0.35
    z = np.where(n > 0, up * np.abs(n) ** 0.80 * corr, -lo * np.abs(n) ** 0.95 * (2 - corr))
    g = np.radians(q['giro_ojo'])
    return np.stack([s * (cx + x * np.cos(g) - z * np.sin(g)), cz + x * np.sin(g) + z * np.cos(g)], -1)


def globo(q, s, x, z, R=(0.031, 0.021, 0.027)):
    # y del globo del ojo (elipsoide un poco girado hacia afuera, para seguir la curva de la cara)
    cx, cz = q['ojo']
    dx, dz = (x * s - cx), z - cz
    r = np.clip(1 - (dx / R[0]) ** 2 - (dz / R[2]) ** 2, 0, 1)
    return q['prof'] + 0.002 - R[1] * np.sqrt(r) + dx * 0.20


def bordes(T):
    # lazos de borde (listas de vértices en orden)
    e = collections.Counter(map(tuple, np.sort(T[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), axis=1).tolist()))
    sig = collections.defaultdict(list)
    for f in T.tolist():
        for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
            if e[(min(a, b), max(a, b))] == 1:
                sig[a].append(b)
    out, usados = [], set()
    for a in list(sig):
        if a in usados:
            continue
        l = [a]; usados.add(a)
        while True:
            n = next((b for b in sig[l[-1]] if b not in usados), None)
            if n is None:
                break
            l.append(n); usados.add(n)
        out.append(l)
    return out


def tira(anillos, cerrada=False):
    # triángulos entre anillos consecutivos (lista de arreglos (n,3))
    n = len(anillos[0]); V = np.concatenate(anillos); T = []
    for k in range(len(anillos) - 1):
        for j in range(n if cerrada else n - 1):
            a, b = k * n + j, k * n + (j + 1) % n
            T += [(a, b, b + n), (a, b + n, a + n)]
    return V, np.array(T)


def rigida(V, T, pieza, hueso='Head', U=None):
    W = np.zeros((len(V), len(HUESOS))); W[:, IH[hueso]] = 1
    return dict(V=np.asarray(V, float), T=np.asarray(T), P=np.full(len(T), PZ[pieza]), W=W, U=np.full((len(T), 3, 2), np.nan) if U is None else U)


def orientar(m, hacia=(0, -1, 0)):
    # que las normales miren (en promedio) hacia ese lado
    if (normales_cara(m['V'], m['T'], False).sum(0) @ np.array(hacia, float)) < 0:
        m['T'] = m['T'][:, ::-1]
        if m.get('U') is not None:
            m['U'] = m['U'][:, ::-1]
    return m


def abrir_ojos(q, m):
    # Ojos: se corta un óvalo grande de piel y se rellena con anillos ordenados que van de la piel al borde del párpado
    # (párpado de arriba con pliegue y canto con espesor). Con la malla vieja, irregular, el párpado salía arrugado.
    V, T = m['V'], m['T']

    def y_piel(x, z):
        return posar(q, np.array([[x, -0.05, z]]), np.array([[0.0, -1.0, 0.0]]))[0, 1]

    def lazo_fuera(s, a):
        L = lazo_ojo(q, s, a); ce = lazo_ojo(q, s, np.linspace(0, 2 * np.pi, 73)[:-1]).mean(0)
        k = 1.42 + 0.30 * np.maximum(np.sin(a), 0) + 0.10 * np.maximum(-np.sin(a), 0) - 0.12 * np.maximum(-np.cos(a), 0)
        return ce + (L - ce) * k[:, None]
    c = V[T].mean(1); fuera = np.ones(len(T), bool)
    for s in (1, -1):
        L = lazo_fuera(s, np.linspace(0, 2 * np.pi, 181)[:-1]); ce = L.mean(0)
        la = np.arctan2(L[:, 1] - ce[1], (L[:, 0] - ce[0]) * s); o = np.argsort(la)
        an = np.arctan2(V[:, 2] - ce[1], (V[:, 0] - ce[0]) * s)
        rl = np.interp(an, np.r_[la[o] - 2 * np.pi, la[o], la[o] + 2 * np.pi], np.tile(np.linalg.norm(L - ce, axis=1)[o], 3))
        fuera &= ~((np.hypot(V[:, 0] - ce[0], V[:, 2] - ce[1]) < rl) & (V[:, 1] < -0.09))[T].any(1)
    m = recortar(m, fuera)
    n_, comp = sp.csgraph.connected_components(vecinos(m['T'], len(m['V'])))
    m = recortar(m, comp[m['T'][:, 0]] == np.bincount(comp).argmax())
    lazos = [l for l in bordes(m['T']) if len(l) > 12 and abs(abs(m['V'][l, 0].mean()) - q['ojo'][0]) < 0.014 and m['V'][l, 1].mean() < -0.09 and abs(m['V'][l, 2].mean() - q['ojo'][1]) < 0.02]
    assert len(lazos) == 2, [(len(l), m['V'][l].mean(0)) for l in bordes(m['T'])]
    partes, NA = [m], 36
    for l in lazos:
        V = m['V']; s = np.sign(V[l, 0].mean())
        a = 2 * np.pi * np.arange(NA) / NA
        Li, Lo = lazo_ojo(q, s, a), lazo_fuera(s, a)
        arr = np.maximum(np.sin(a), 0) ** 0.6; aba = np.maximum(-np.sin(a), 0) ** 0.6
        yo = np.array([y_piel(*p) for p in Lo])
        yg = globo(q, s, Li[:, 0], Li[:, 1])
        # (t: 0 borde del párpado, 1 piel; salida hacia adelante arriba y abajo)
        an = []
        an.append(np.c_[(Li + (Li.mean(0) - Li) * 0.04)[:, 0], yg + 0.0022, (Li + (Li.mean(0) - Li) * 0.04)[:, 1]])     # canto, por dentro
        an.append(np.c_[Li[:, 0], yg - 0.0024 - 0.0010 * arr, Li[:, 1]])                                               # borde
        for t, sa, sb in ((0.16, 0.0036, 0.0016), (0.36, 0.0036, 0.0010), (0.50, 0.0006, 0.0002), (0.64, -0.0002, 0.0), (0.84, 0.0002, 0.0)):
            p = Li + (Lo - Li) * t
            yb = np.array([y_piel(*x) for x in p]); g = globo(q, s, p[:, 0], p[:, 1]) - 0.0022
            y = g + (yb - g) * ss(0.05, 0.95, t) - sa * arr - sb * aba
            an.append(np.c_[p[:, 0], y, p[:, 1]])
        Va, Ta = tira(an, True)
        # cremallera entre el último anillo y el borde irregular de la piel
        ce = Li.mean(0); ang = lambda P: np.unwrap(np.arctan2(P[:, 2] - ce[1], (P[:, 0] - ce[0]) * s))
        R = np.array(l); aR = ang(V[R])
        if aR[-1] < aR[0]:
            R = R[::-1]; aR = ang(V[R])
        ult = (len(an) - 1) * NA; aI = ang(Va[ult:])
        k0 = int(np.argmin(np.abs((aR - aI[0] + np.pi) % (2 * np.pi) - np.pi)))
        R = np.roll(R, -k0); aR = ang(V[R]); aR += np.round((aI[0] - aR[0]) / (2 * np.pi)) * 2 * np.pi
        n0 = len(V); Tz = []; i = j = 0
        AR, AI = np.r_[aR, aR[0] + 2 * np.pi], np.r_[aI, aI[0] + 2 * np.pi]
        while i < len(R) or j < NA:
            if j == NA or (i < len(R) and AR[i + 1] <= AI[j + 1]):
                Tz.append((R[i % len(R)], R[(i + 1) % len(R)], n0 + ult + j % NA)); i += 1
            else:
                Tz.append((R[i % len(R)], n0 + ult + (j + 1) % NA, n0 + ult + j % NA)); j += 1
        T2 = np.concatenate([Ta + n0, np.array(Tz)])
        m['V'] = np.concatenate([V, Va]); Wn = np.zeros((len(Va), len(HUESOS))); Wn[:, IH['Head']] = 1
        m['W'] = np.concatenate([m['W'], Wn])
        for bl in (T2[:len(Ta)], T2[len(Ta):]):          # todas mirando hacia adelante
            sg = normales_cara(m['V'], bl, False).sum(0)[1] < 0
            bl = bl if sg else bl[:, ::-1]
            m['T'] = np.concatenate([m['T'], bl]); m['P'] = np.concatenate([m['P'], np.full(len(bl), PZ['cara'])])
            m['U'] = np.concatenate([m['U'], np.full((len(bl), 3, 2), np.nan)])
        # se alisa el empalme
        w = np.zeros(len(m['V'])); w[l] = 0.8; w[n0 + ult - NA:] = 0.5
        m['V'] = suavizar(m['V'], m['T'], w, 4)
    piel = bvh(m['V'], m['T'])

    def sobre(x, z, y0=-0.30):
        h = piel.ray_cast(Vector((x, y0, z)), Vector((0, 1, 0)))
        return h[0].y if h[0] else -0.12
    for s in (1, -1):
        # globo: abanico de anillos
        a = np.linspace(0, 2 * np.pi, 21)[:-1]; an = []
        for r in (0.02, 0.45, 0.8, 1.12):
            L = lazo_ojo(q, s, a); ce = L.mean(0); L = ce + (L - ce) * r
            an.append(np.c_[L[:, 0], globo(q, s, L[:, 0], L[:, 1]), L[:, 1]])
        partes.append(orientar(rigida(*tira(an, True), 'ojos')))
        # iris: casquete apenas por delante del globo
        ix, iz, ir = q['iris']; an = []
        a = np.linspace(0, 2 * np.pi, 21)[:-1]
        for r in (0.01, 0.5, 1.0):
            x = s * ix + np.cos(a) * ir * r; z = iz + np.sin(a) * ir * r
            an.append(np.c_[x, globo(q, s, x, z) - 0.00045 + 0.0002 * r, z])
        partes.append(orientar(rigida(*tira(an, True), 'iris')))
        # brillos: uno grande arriba y uno chico abajo, del mismo lado en los dos ojos
        for dx, dz, rr in ((0.36, 0.40, 0.27), (-0.38, -0.36, 0.13)):
            a = np.linspace(0, 2 * np.pi, 11)[:-1]
            x = s * ix + ir * dx + np.cos(a) * ir * rr; z = iz + ir * dz + np.sin(a) * ir * rr
            c = np.array([[s * ix + ir * dx, 0, iz + ir * dz]]); V_ = np.r_[np.c_[x, np.zeros(10), z], c]
            V_[:, 1] = globo(q, s, V_[:, 0], V_[:, 2]) - 0.0011
            partes.append(orientar(rigida(V_, np.array([(10, j, (j + 1) % 10) for j in range(10)]), 'brillo_ojos')))
        # línea del párpado de arriba (pestañas): se afina en las puntas; ala = colita hacia afuera
        a = np.linspace(-0.10 if q['ala'] else 0.04, np.pi - 0.10, 19); L = lazo_ojo(q, s, a)
        t = np.linspace(0, 1, 19); g = q['linea'] * (0.30 + 0.70 * np.sin(np.pi * np.clip(t * 0.86 + 0.14, 0, 1)) ** 0.7)
        d = np.gradient(L, axis=0); nr = np.c_[-d[:, 1], d[:, 0]]; nr /= np.linalg.norm(nr, axis=1)[:, None]
        nr *= np.sign((nr * (L - L.mean(0))).sum(1).mean())
        ala = q['ala'] * np.exp(-((t - 0.0) / 0.13) ** 2)
        L = L + np.c_[s * ala, ala * 0.55]
        yb = np.array([min(globo(q, s, *p) - 0.0022, 0) for p in L])
        an = [np.c_[(L - nr * 0.0006)[:, 0], yb + 0.0010, (L - nr * 0.0006)[:, 1]],
              np.c_[(L - nr * 0.0002)[:, 0], yb - 0.0030, (L - nr * 0.0002)[:, 1]],
              np.c_[(L + nr * g[:, None])[:, 0], yb - 0.0022, (L + nr * g[:, None])[:, 1]],
              np.c_[(L + nr * g[:, None] * 1.25)[:, 0], yb + 0.0010, (L + nr * g[:, None] * 1.25)[:, 1]]]
        partes.append(orientar(rigida(*tira(an), 'pestanas')))
        # ceja: tableta con relieve apoyada en la piel
        n = 15; P = np.array(q['ceja']); C = curva(np.c_[P[:, 0] * s, np.zeros(len(P)), P[:, 1]], n)
        h = np.interp(np.linspace(0, len(P) - 1, n), np.arange(len(P)), q['ceja_alto']) * np.r_[0.72, 0.93, np.ones(n - 2)]
        d = np.gradient(C[:, [0, 2]], axis=0); nr = np.c_[-d[:, 1], d[:, 0]]; nr /= np.linalg.norm(nr, axis=1)[:, None]; nr *= np.sign(nr[:, 1:]).mean()
        an = []
        for u, e in ((-1.0, -0.0012), (-0.80, 0.70), (0.05, 1.0), (0.85, 0.55), (1.0, -0.0012)):
            x = C[:, 0] + nr[:, 0] * h * u; z = C[:, 2] + nr[:, 1] * h * u
            y = np.array([sobre(i, j) for i, j in zip(x, z)])
            y = np.convolve(np.r_[y[0], y, y[-1]], [0.25, 0.5, 0.25], 'valid')
            sal = q['ceja_grosor'] * e * (0.45 + 0.55 * np.minimum(h / max(q['ceja_alto']), 1)) if e > 0 else e
            an.append(np.c_[x, y - sal, z])
        partes.append(orientar(rigida(*tira(an), 'cejas')))
    return partes


def oreja(q, s):
    # oreja: disco con borde enrulado, hueco y lóbulo, apoyado al costado de la cabeza. s = lado
    al, an = q['oreja']; NA, NR = 26, 8
    a = 2 * np.pi * np.arange(NA) / NA
    # contorno: más ancho arriba, lóbulo abajo
    X = np.cos(a) * an * (1 + 0.22 * np.sin(a)); Z = np.sin(a) * al * (1 + 0.04 * np.cos(2 * a))
    r = np.array([0.0, 0.22, 0.42, 0.58, 0.70, 0.82, 0.93, 1.0])
    an_ = []
    for k in r:
        x, z = X * k, Z * k
        rr = k
        alto = 0.0095 * np.exp(-((rr - 0.93) / 0.10) ** 2) * ss(-1.05, -0.35, np.sin(a)) + 0.0045 * np.exp(-((rr - 0.93) / 0.12) ** 2)   # hélice
        alto = alto + 0.0060 * np.exp(-((rr - 0.58) / 0.13) ** 2) * ss(-0.4, 0.5, np.cos(a - 0.4))                       # antihélice (atrás)
        hueco = np.exp(-(((x + an * 0.10) / (an * 0.42)) ** 2 + ((z + al * 0.12) / (al * 0.34)) ** 2))
        alto = alto - 0.0070 * hueco + 0.0060 * np.exp(-(((x + an * 0.80) / (an * 0.22)) ** 2 + ((z + al * 0.10) / (al * 0.18)) ** 2))   # trago
        lob = 0.0035 * np.exp(-((z + al * 0.80) / (al * 0.22)) ** 2) * (k < 0.95)
        an_.append(np.c_[x, z, 0.0085 + alto + lob])
    # canto y dorso (se mete en la cabeza)
    an_.append(np.c_[X * 1.05, Z * 1.03, np.full(NA, 0.0035)])
    an_.append(np.c_[X * 0.82, Z * 0.86, np.full(NA, -0.0075)])
    V, T = tira(an_[1:], True)
    c = np.array([[0, 0, an_[0][0, 2]]]); n = len(V)
    V = np.concatenate([V, c]); T = np.concatenate([T, [(n, (j + 1) % NA, j) for j in range(NA)]])
    # del plano de la oreja a la cabeza: x local = hacia atrás (+Y), y local = arriba, z local = hacia afuera. La oreja se
    # abre 24° (más despegada atrás) y se recuesta 10°
    ab, re = np.radians(24), np.radians(-10)
    x, z = V[:, 0] * np.cos(re) - V[:, 1] * np.sin(re), V[:, 0] * np.sin(re) + V[:, 1] * np.cos(re)
    af = V[:, 2]
    y = x * np.cos(ab) - af * np.sin(ab); o = af * np.cos(ab) + x * np.sin(ab)
    O = np.array([0.0, -0.030, 1.712]); base = posar(q, np.array([O]), np.array([[1.0, 0.0, 0.0]]))[0]
    G = np.stack([s * (base[0] - 0.001 + o), O[1] + y, O[2] + z], 1)
    if s < 0:
        T = T[:, ::-1]
    m = rigida(G, T, 'cara')
    if np.einsum('ij,ij->i', normales_cara(G, m['T'], False), G[m['T']].mean(1) - [s * 0.05, O[1], O[2]]).sum() < 0:
        m['T'] = m['T'][:, ::-1]
    return m


def cabeza(m0, cual='m'):
    # (piel de la cabeza y el cuello, orejas, ojos, iris, pestañas y cejas), tamaño original
    q = ROSTROS[cual]
    vieja = recortar(m0, m0['P'] == PZ['cara'])
    V, T = grilla_cabeza(q)
    m = dict(V=V, T=T, P=np.full(len(T), PZ['cara']), U=np.full((len(T), 3, 2), np.nan), W=np.zeros((len(V), len(HUESOS))))
    if (normales_cara(V, T, False) * (V[T].mean(1) - [0, -0.03, 1.70])).sum() < 0:
        m['T'] = m['T'][:, ::-1]
    # pesos del cuello: los de la malla vieja más cercana; la cabeza, rígida
    from scipy.spatial import cKDTree
    d, i = cKDTree(vieja['V']).query(V, k=6)
    w = 1 / (d + 1e-3); w /= w.sum(1)[:, None]
    m['W'] = (vieja['W'][i] * w[..., None]).sum(1)
    k = ss(1.565, 1.60, V[:, 2] - 0.35 * (V[:, 1] + 0.05) * (V[:, 1] > -0.05))[:, None]
    ca = np.zeros(len(HUESOS)); ca[IH['Head']] = 1
    m['W'] = m['W'] * (1 - k) + ca * k
    partes = abrir_ojos(q, m)
    # la malla bajo el pelo no hace falta que sea tupida: se deja (el LOD la simplifica de lejos)
    cu, oi, od = unir(*partes), oreja(q, 1), oreja(q, -1)
    r = unir(cu, oi, od)
    r['ORE'] = (np.arange(len(r['V'])) >= len(cu['V'])).astype(float)      # las orejas no están en la escultura
    return r
