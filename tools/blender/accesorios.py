# Accesorios del personaje: sombreros, cascos, lentes, cuello y hombreras de piel (public/models/accesorios.glb). El equipo de cada
# traje está en accesorios_equipo.py y las mochilas rígidas en accesorios_mochilas.py.
# Cada función con @acc('id') arma el nodo acc_<id>; el prefijo del id dice de qué hueso cuelga (huesoDe en public/js/aspecto.js):
# sin prefijo = cabeza, pecho_ = Spine2, cad_ = Hips, hombro_ / hombreras_ = UpperArm, antebrazo_, muslo_, pierna_... + _L / _R.
# Se cargan después de accesorios_base.py. Las medidas salen de los trajes vestidos (Cuerpo), así todo apoya donde tiene que apoyar.
ACC = {}          # id -> (función, traje de abajo, hueso, tope de triángulos)


def acc(id_, traje, hueso='Head', tope=600, **k):
    def deco(fn):
        ACC[id_] = (fn, traje, hueso, tope, k)
        return fn
    return deco


PELO = ['cara', 'rapado', 'pelo_']


def cabeza_de(*trajes):
    return [Cuerpo(t, 'Head', solo=PELO) for t in trajes]


def horma(cs, m, z0=-0.012, z1=0.02, aire=0.004):
    # el contorno que tiene que abrazar un sombrero que sirve para varias cabezas
    q = np.concatenate([(c.P - m[:3, 3]) @ np.linalg.inv(m[:3, :3]).T for c in cs]); q = q[(q[:, 2] > z0) & (q[:, 2] < z1)][:, :2]
    return tenso(q, aire)


# ===========================================================================================================================
# SOMBREROS, CASCOS Y LENTES
@acc('gorra', 'explorador', tope=1200)
def _gorra(c):
    m = matriz(h(0, 0.004, 0.046), (-9, 0, 0)); R = horma([c], m, aire=0.005)
    alto = [(1.0, -0.004, -0.006), (1.0, 0.002, -0.003), (1.01, 0.003, 0.016), (1.02, 0.003, 0.042), (0.97, 0.001, 0.070), (0.80, 0, 0.094), (0.46, 0, 0.110), (0, 0, 0.115)]
    def inflar(A, k, x, y, z):                                  # seis gajos que se hunden en la costura, y el frente más parado
        g = 1 - 0.022 * np.abs(np.cos(3 * (A + math.pi / 2))) ** 8 * (2 <= k < 7); fr = suave(0.02, 0.10, -y) * (k in (4, 5, 6))
        return x * g * (1 + 0.03 * fr), y * g - 0.007 * fr, z + 0.006 * fr
    copa = torno('A', alto, R, 24, f=inflar).pintar(lambda V: 0.74 + 0.26 * suave(-0.01, 0.075, V[:, 2])).pintar(lambda V: 1 - 0.10 * suave(0, 0.1, V[:, 1]))
    out = [copa]
    def en_copa(a, t, sale=0.0):
        if len(np.atleast_1d(t)) == 1:
            P, N = en_copa(a, [t[0] - 0.04, t[0], t[0] + 0.04], sale); return P[1:2], N[1:2]
        P = []; ks = np.linspace(0, len(alto) - 1, len(alto)); q = np.interp(t, np.linspace(0, 1, len(alto) - 1), ks[1:])
        for qq in np.atleast_1d(q):
            k = int(min(qq, len(alto) - 2)); f = qq - k; r0, r1 = [np.array(inflar(np.array([a]), j, *[np.array([v]) for v in ((R(a) * alto[j][0] + alto[j][1]) * math.cos(a), (R(a) * alto[j][0] + alto[j][1]) * math.sin(a), alto[j][2])])).ravel() for j in (k, k + 1)]
            P.append(r0 * (1 - f) + r1 * f)
        P = np.array(P); T = tangentes(P, False); N = uni(np.cross(np.array([-math.sin(a), math.cos(a), 0]), T)); return P + N * sale, N
    for k in range(6):
        P, N = en_copa(math.radians(-90 + 60 * k), np.linspace(0.05, 0.96, 5), 0.0002)
        out.append(barrido('A', P, [(0, -0.0036), (0.0016, 0), (0, 0.0036)], normal=N, seccerrada=False, ang=80).pintar(0.80))
    for a in (-97, -83):
        P, N = en_copa(math.radians(a), np.linspace(0.08, 0.80, 7), 0.0008); out.append(puntadas('B', P, N, 0.007, 0.0075, 0.0019, k=1.0))
    out += [domo('B', 0.011, 0.007, 8, 0.002).mover((0, -0.004, 0.115))]
    for a in (-62, 242, 60, 120):                                # ojalillos
        P, N = en_copa(math.radians(a), [0.66], 0.0008); b = base(N[0], (0, 0, 1), P[0]); out += [cilindro('B', 0.0058, 0.0010, 6, tapa0=False).tr(b), cilindro('C', 0.0034, 0.0016, 5, tapa0=False).tr(b)]
    # visera: nace del borde, se curva hacia abajo a los costados
    U = np.linspace(-1, 1, 13); A = np.radians(-90 + 60 * U); G = []
    for t in (0.0, 0.35, 0.72, 1.0):
        d = 0.088 * (1 - np.abs(U) ** 2.5) ** 0.62 * t; r = R(A) + 0.001
        x, y = r * np.cos(A) * (1 + 0.10 * t * (1 - np.abs(U) ** 4)), r * np.sin(A) - d
        G.append(np.stack([x, y, 0.003 - 0.034 * (np.abs(x) / 0.1) ** 2.1 - 0.13 * d - 0.6 * d * d], 1))
    G = np.array(G); v = rejilla('B', G[::-1], ang=70).pintar(lambda V: 0.66 + 0.34 * suave(0.0, 0.05, np.hypot(V[:, 0], V[:, 1]) - R(np.arctan2(V[:, 1], V[:, 0]))))
    v = engrosar(v, 0.0062); v.K[len(v.V) // 2:] *= 1; out.append(v); arriba = v.normales()
    for t in (0.55, 0.88):
        f = np.array([[np.interp(t, (0, 0.35, 0.72, 1.0), G[:, j, q]) for q in range(3)] for j in range(1, 12)]); out.append(puntadas('A', f, (0, 0, 1), 0.008, 0.007, 0.0020, 0.0014))
    # parche bordado: sol sobre los médanos
    P, N = en_copa(math.radians(-90), [0.42], 0.0012); b = base(N[0], (0, 0, 1), P[0])
    esc_ = [(0.027 * math.sin(a) * (1 if math.cos(a) > -0.2 else 0.86), 0.025 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 12, endpoint=False)]
    out += [placa('C', esc_, 0.004, 0.0015).tr(b), placa('D', [(0.0145 * math.cos(a), 0.0145 * math.sin(a) + 0.004) for a in np.linspace(0, math.pi, 7)], 0.0052, 0.001).tr(b),
            placa('B', [(-0.0215, -0.009), (-0.012, -0.018), (0.012, -0.018), (0.0215, -0.009), (0.008, 0.003), (0.0, -0.002), (-0.009, 0.006)], 0.0060, 0.001).tr(b)]
    # tira de atrás con hebilla
    C, N = anillo(np.eye(4), R, 7, 62, 118, z=0.010, sale=0.004); out += [barrido('C', C, cinta(0.014, 0.003, 0.002), normal=N, tapas=False), caja('Metal', (0.016, 0.018, 0.004), 0.0015, sin=('-z',)).tr(base(N[3], (0, 0, 1), C[3] + N[3] * 0.003))]
    return [p.tr(m) for p in out]


@acc('sombrero_vaquero', 'vaquero', tope=1200)
def _sombrero_vaquero(c):
    m = matriz(h(0, 0.002, 0.050), (-7, 0, 0)); R = horma([c], m, aire=0.005)
    W = lambda A: 0.105 * (1 + 0.16 * np.sin(A) ** 2)
    def ala(A, k, x, y, z):
        t = (0.0, 0.45, 0.85, 1.0, 0.85, 0.45, 0.0)[k]; r = R(A) - 0.003 + W(A) * (t + (0.03 if k == 3 else 0)); s, co = np.sin(A), np.abs(np.cos(A))
        zz = 0.078 * co ** 2.4 * t ** 1.9 - 0.020 * np.abs(s) ** 3 * t + 0.006 * np.sin(3 * A + 0.7) * t ** 2 + (-0.0045 if k < 3 else 0.0045 if k > 3 else 0)
        meter = 1 - 0.13 * co ** 3 * t ** 2
        return r * np.cos(A) * meter, r * s, zz
    a = torno('A', [(1, 0, 0)] * 7, R, 30, f=ala, ang=75)
    d = lambda V: np.hypot(V[:, 0], V[:, 1]) - R(np.arctan2(V[:, 1], V[:, 0]))
    a.pintar(lambda V: 0.66 + 0.34 * suave(0.0, 0.085, d(V))); out = [a]
    perf = [(1.0, 0, 0), (0.99, 0, 0.034), (0.955, 0, 0.074), (0.93, 0, 0.100), (0.86, 0, 0.114), (0.70, 0, 0.117), (0.40, 0, 0.114), (0, 0, 0.112)]
    def copa(A, k, x, y, z):                                     # copa ganadera: canaleta al medio y dos pellizcos adelante
        q = k / 7; y = y * 1.04; pel = suave(0.38, 0.62, q) * bulto(y, -0.080, 0.050)
        x = x * (1 - 0.34 * pel); hondo = 0.046 * np.exp(-(x / 0.026) ** 2) * suave(0.5, 0.72, q) * (1 - 0.55 * suave(0.055, 0.12, y))
        return x, y, z - hondo - 0.020 * suave(0.05, -0.12, -y) * 0 - 0.012 * suave(0.3, 1, q) * suave(0.02, 0.12, y) - 0.010 * bulto(np.abs(x), 0.075, 0.02) * bulto(y, -0.06, 0.04) * (k > 3)
    p = torno('A', perf, R, 24, f=copa, ang=75)
    p.pintar(lambda V: 0.70 + 0.30 * suave(0.02, 0.10, V[:, 2])).pintar(lambda V: 1 - 0.34 * np.exp(-(V[:, 0] / 0.020) ** 2) * suave(0.075, 0.09, V[:, 2])); out.append(p)
    # cinta de cuero con cordones, conchos de plata y dos plumas
    C, N = anillo(np.eye(4), lambda A: R(A) * 0.997, 18, z=0.015); out.append(barrido('B', C, cinta(0.022, 0.0042, 0.003), normal=N, cerrado=True))
    C2, N2 = anillo(np.eye(4), lambda A: R(A) * 0.995 + 0.002, 18, z=0.0275); out.append(barrido('C', C2, [(0, -0.0024), (0.0038, 0), (0, 0.0024)], normal=N2, cerrado=True, seccerrada=False, ang=80))
    for g in range(-90, 270, 45):
        C2, N2 = anillo(np.eye(4), R, 2, g, g + 1, z=0.015, sale=0.004); b = base(N2[0], (0, 0, 1), C2[0]); out.append(domo('Metal', 0.0075 if g != -90 else 0.012, 0.004, 6 if g != -90 else 9, 0).tr(b))
    C2, N2 = anillo(np.eye(4), R, 2, 12, 13, z=0.014, sale=0.004); b0 = C2[0]
    for largo, g, tono in ((0.125, 14, 1.0), (0.10, 34, 0.75)):
        t = np.linspace(0, 1, 6); q = np.stack([0.010 * np.sin(t * 2.2), -math.sin(math.radians(g)) * -largo * t + 0.02 * t * t, math.cos(math.radians(g)) * largo * t], 1) + b0
        f = barrido('D', q, [(0.0, -1), (0.12, 0), (0.0, 1), (-0.12, 0)], normal=(1, 0, 0), esc=0.014 * np.array([0.12, 0.75, 1.0, 0.95, 0.7, 0.05]), tapas=False, ang=70).pintar(lambda V: tono * (0.45 + 0.55 * suave(0.01, 0.09, V[:, 2])))
        out.append(f)
    S = []
    for A in np.linspace(0, 2 * math.pi, 48, endpoint=False):
        A1 = np.array([A]); x, y, z = [v.item() if hasattr(v, 'item') else v for v in ala(A1, 4, 0, 0, 0)]; S.append((x, y, z + 0.0006))
    out.append(puntadas('B', S + S[:1], (0, 0, 1), 0.0135, 0.0165, 0.0026, 0.0012, k=0.9))
    return [q.tr(m) for q in out]


@acc('corona', 'rey', tope=1200)
def _corona(c):
    m = matriz(h(0, 0.006, 0.070), (-7, 0, 0)); R = horma([c], m, aire=0.004); out = []
    banda = torno('Metal', [(1, -0.004, -0.002), (1, 0.003, -0.004), (1, 0.0075, 0.002), (1, 0.0015, 0.009), (1, 0.0030, 0.035), (1, 0.0090, 0.041), (1, 0.001, 0.046)], R, 20, ang=60)
    out.append(banda.pintar(lambda V: 0.80 + 0.2 * suave(0.0, 0.045, V[:, 2])))
    flor = [(-0.020, 0), (0.020, 0), (0.015, 0.014), (0.034, 0.024), (0.040, 0.044), (0.016, 0.036), (0.018, 0.058), (0.0, 0.090), (-0.018, 0.058), (-0.016, 0.036), (-0.040, 0.044), (-0.034, 0.024), (-0.015, 0.014)]
    pica = [(-0.018, 0), (0.018, 0), (0.0055, 0.026), (0.0045, 0.046), (-0.0045, 0.046), (-0.0055, 0.026)]
    for k in range(8):
        g = -90 + 45 * k; C, N = anillo(np.eye(4), R, 2, g, g + 1, z=0.040, sale=0.001); n = N[0]; grande = k % 2 == 0
        curvar = lambda V: np.column_stack([V[:, 0], V[:, 1], V[:, 2] + 3.4 * V[:, 1] ** 2 - 2.2 * V[:, 0] ** 2])
        q = placa('Metal', flor if grande else pica, 0.0075, 0.0032, atras=True).deformar(curvar)
        q.pintar(lambda V: 0.78 + 0.22 * suave(0, 0.05, V[:, 1])); b = base(n, (0, 0, 1), C[0]); out.append(q.tr(b))
        if grande:
            out.append(gema('D', 0.0085, 0.006, 5, (0.8, 1.35)).mover((0, 0.034, 0.0090)).tr(b))
        else:
            out.append(esfera('Metal', (0, 0.055, 0.010), 0.0120, 5, 4).tr(b))
        C, N = anillo(np.eye(4), R, 2, g, g + 1, z=0.023, sale=0.002); b = base(N[0], (0, 0, 1), C[0])
        if k == 0:
            out += [cilindro('Metal', 0.019, 0.005, 8, r2=0.017, tapa0=False).mover(esc=(0.92, 1.12, 1)).tr(b), gema('Luz', 0.0150, 0.011, 8, (0.92, 1.12), (0.45, 1.0), fina=True).mover((0, 0, 0.0042)).tr(b)]
        else:
            out += [cilindro('Metal', 0.0140, 0.0035, 5, r2=0.0120, tapa0=False).tr(b), gema('D' if grande else 'Luz', 0.0098, 0.007, 5, k=(0.5, 1.0)).mover((0, 0, 0.0028)).tr(b)]
    # terciopelo inflado con pliegues hacia el botón
    tp = torno('C', [(0.96, 0, 0.030), (0.97, 0, 0.052), (0.86, 0, 0.074), (0.55, 0, 0.086), (0, 0, 0.080)], R, 16, f=lambda A, k, x, y, z: (x, y, z - 0.007 * (k in (2, 3)) * (0.5 + 0.5 * np.cos(8 * A))), ang=80)
    out += [tp.pintar(lambda V: 0.62 + 0.38 * suave(0.045, 0.08, V[:, 2])), domo('Metal', 0.013, 0.010, 6).mover((0, 0, 0.079))]
    return [q.tr(m) for q in out]


# ---- lentes: el marco se dibuja de frente, se curva con la cara y las patillas llegan a la oreja
def ojos_de(c):
    V = c.V[c.Z == MANIQUI['piezas']['iris']]; return np.array([np.abs(V[:, 0]).mean(), V[:, 1].min(), V[:, 2].mean()])


def armazon(mat, fuera, dentro, g=0.007, bisel=0.002):
    # aro con chaflán entre dos contornos de la misma cantidad de puntos (x, z), mirando a -Y
    fuera, dentro = np.asarray(fuera, float), np.asarray(dentro, float); n = len(fuera); med = fuera * 0.5 + dentro * 0.5
    capas = [(fuera, g), (fuera, bisel), (fuera * 0.7 + dentro * 0.3, 0), (fuera * 0.25 + dentro * 0.75, 0), (dentro, bisel), (dentro, g * 0.6)]
    G = np.array([np.column_stack([q[:, 0], np.full(n, y), q[:, 1]]) for q, y in capas]); p = rejilla(mat, G, cu=True, ang=50)
    return p


def lentes(c, fuera, dentro, sep, z=0.0, envuelve=2.2, y0=-0.012, marco='Metal', patilla=0.0, g=0.008, vidrio=(0.62, 1.0), inclina=0.0, alto_pat=0.012):
    e = ojos_de(c); H = c.V[c.Z == MANIQUI['piezas']['cara']]; out = []; q = [armazon(marco, fuera, dentro, g)]
    dentro = np.asarray(dentro, float); n = len(dentro); ce = dentro.mean(0)
    V = [(ce[0], 0.0012, ce[1])] + [(x, g * 0.45, zz) for x, zz in dentro]; lo, hi = dentro[:, 1].min(), dentro[:, 1].max()
    q.append(Pieza(V, [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)], 'Vidrio', 80, oc=0.3).pintar(lambda V: vidrio[0] + (vidrio[1] - vidrio[0]) * suave(hi, lo, V[:, 2])))
    a, b = lo + (hi - lo) * 0.20, lo + (hi - lo) * 0.85; w = hi - lo                                             # reflejo pintado
    for dx, an in ((-0.10, 0.17), (0.13, 0.07)):
        x0 = ce[0] + dx * w; q.append(Pieza([(x0 - 0.12 * w, -0.0008, a), (x0 - 0.12 * w + an * w, -0.0008, a), (x0 + 0.16 * w + an * w, -0.0008, b), (x0 + 0.16 * w, -0.0008, b)], [(0, 1, 2, 3)], 'Ojo', oc=0).pintar((0.72, 0.80, 0.92)))
    if q[1].F and np.cross(np.subtract(q[1].V[q[1].F[0][1]], q[1].V[0]), np.subtract(q[1].V[q[1].F[0][2]], q[1].V[0]))[1] > 0:
        q[1].dar_vuelta()
    # se adelanta lo justo para que no asomen los ojos, las pestañas ni las cejas
    cara = [c.V[np.unique(c.F[c.Z[c.F[:, 0]] == MANIQUI['piezas'][n_]])] for n_ in ('cara', 'ojos', 'iris', 'pestanas', 'cejas', 'brillo_ojos')]; cara = np.concatenate(cara); fz = np.asarray(fuera, float)
    dz = cara[:, 2] - e[2] - z; ax = np.abs(cara[:, 0]); s = (ax < sep + fz[:, 0].max() - 0.004) & (ax > sep + fz[:, 0].min()) & (dz < fz[:, 1].max()) & (dz > fz[:, 1].min()) & (cara[:, 1] < HC[1])
    y0 = min(y0, (cara[s, 1] - envuelve * cara[s, 0] ** 2 - dz[s] * math.tan(math.radians(inclina))).min() - e[1] - g * 0.75)
    for p in q:
        p.mover((sep, 0, 0)); p.V[:, 1] += p.V[:, 2] * math.tan(math.radians(inclina)); p.V[:, 1] += envuelve * p.V[:, 0] ** 2; p.mover((0, e[1] + y0, e[2] + z)); out += [p, p.espejo()]
    # patillas: de la bisagra a la oreja y se doblan atrás
    f = np.asarray(fuera, float); i = np.argmax(f[:, 0]); hx = f[i, 0] + sep - 0.002; hz = e[2] + z + f[:, 1].max() - alto_pat; hy = e[1] + y0 + envuelve * hx ** 2 + 0.003
    oreja = H[(np.abs(H[:, 0]) > 0.094)]; oy, oz = oreja[:, 1].mean(), oreja[:, 2].max() - 0.004; P = [np.array([hx, hy, hz])]
    for t in (0.35, 0.7, 1.0):
        y, zz = hy + (oy - 0.006 - hy) * t, hz + (oz - hz) * t; r = c.rayo((0.3, y, zz), (-1, 0, 0)); P.append(np.array([(r[0][0] if r else hx) + 0.0035, y, zz]))
    P[1][0] = max(P[1][0], hx - 0.006 * 0.35); P += [np.array([P[-1][0] - 0.002, oy + 0.014, oz - 0.010]), np.array([P[-1][0] - 0.006, oy + 0.022, oz - 0.030])]
    C = curva(P, 9); an = np.linspace(patilla or 0.012, 0.007, 9); s = [(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)]
    pt = barrido(marco, C, s, normal=(1, 0, 0), esc=np.column_stack([np.full(9, 0.0048), an]), ang=40); out += [pt, pt.espejo()]
    return out


@acc('lentes', 'surfista', tope=600)
def _lentes(c):
    # anteojos de playa gruesos: marco de pasta, vidrio espejado y puente
    f = [(-0.030, 0.014), (-0.026, -0.006), (-0.017, -0.021), (-0.001, -0.026), (0.017, -0.023), (0.030, -0.010), (0.036, 0.008), (0.042, 0.024), (0.022, 0.026), (0.0, 0.0245), (-0.022, 0.022)]
    d = [(-0.022, 0.012), (-0.020, -0.004), (-0.013, -0.015), (-0.001, -0.019), (0.013, -0.0165), (0.022, -0.007), (0.027, 0.007), (0.029, 0.016), (0.018, 0.0175), (0.0, 0.0165), (-0.016, 0.015)]
    out = lentes(c, f, d, 0.040, z=0.002, envuelve=2.3, y0=-0.014, patilla=0.015, inclina=6)
    b = max(out[0].V[:, 0].min() + 0.004, 0.006); s = out[0].V[out[0].V[:, 0] < b + 0.002]
    return out + [caja('Metal', (2 * b + 0.006, 0.0075, 0.010), 0.0025, (0, s[:, 1].min() + 0.0035, s[:, 2].mean() + 0.002))]


@acc('gorro_lana', 'lenador', tope=1200)
def _gorro_lana(c):
    m = matriz(h(0, 0.006, 0.036), (-13, 0, 0)); R = horma([c], m, aire=0.004); n = 34
    canal = lambda A, k, x, y, z: (x * (1 + 0.011 * (np.arange(n) % 2)), y * (1 + 0.011 * (np.arange(n) % 2)), z)
    rayas = lambda q, base_: (lambda V: base_ + (1 - base_) * suave(q, q + 0.0025, np.hypot(V[:, 0], V[:, 1]) - 0 * V[:, 0]))
    vuelta = torno('A', [(1, 0.0, -0.004), (1, 0.013, -0.006), (1, 0.017, 0.010), (1, 0.016, 0.034), (1, 0.008, 0.046), (1, -0.002, 0.044)], R, n, f=canal, ang=40)
    copa = torno('A', [(1, 0.003, 0.036), (1.0, 0.004, 0.062), (0.93, 0, 0.092), (0.72, 0, 0.118), (0.36, 0, 0.134), (0, 0, 0.137)], R, n, f=lambda A, k, x, y, z: (*canal(A, k, x, y, z)[:2], z + 0.10 * np.maximum(y, 0) * (k > 2) * 0.35), ang=40)
    surco = lambda p, a: p.pintar(lambda V: 1 - a * (np.abs(np.sin(np.arctan2(V[:, 1], V[:, 0]) * n / 4 + 0.0)) < 0.5) * (np.hypot(V[:, 0], V[:, 1]) > 0.04))
    out = [surco(vuelta, 0.16), surco(copa, 0.16).pintar(lambda V: 0.68 + 0.32 * suave(0.045, 0.10, V[:, 2]))]
    # guarda tejida: rombos claros
    C, N = anillo(np.eye(4), lambda A: R(A) * 1.0, 18, z=0.068, sale=0.0052)
    for q in range(18):
        b = base(N[q], (0, 0, 1), C[q]); out.append(Pieza([(-0.011, 0, 0), (0, -0.009, 0), (0.011, 0, 0), (0, 0.009, 0)], [(0, 1, 2, 3)], 'B', oc=0.6).tr(b))
    # pompón de lana: mechoncitos hundidos y salidos
    r = random.Random(3); P = esfera('B', (0, 0, 0), 1.0, 14, 9); q = np.array([1.0 + (0.11 if r.random() < 0.55 else -0.10) for _ in P.V]); P.V *= q[:, None] * 0.043; P.ang = 180
    out.append(P.pintar(lambda V: np.where(q > 1, 1.0, 0.70)).pintar(lambda V: 0.72 + 0.28 * suave(-0.04, 0.02, V[:, 2])).mover((0, 0.016, 0.166)))
    C, N = anillo(np.eye(4), R, 3, -62, -50, z=0.021, sale=0.016); b = base(N[1], (0, 0, 1), C[1])       # etiqueta de cuero con un pino
    out += [placa('C', [(-0.017, -0.014), (0.017, -0.014), (0.017, 0.014), (-0.017, 0.014)], 0.0035, 0.0012).tr(b), placa('B', [(-0.0085, -0.007), (0.0085, -0.007), (0.0035, -0.001), (0.0065, -0.001), (0, 0.010), (-0.0065, -0.001), (-0.0035, -0.001)], 0.0046, 0.0008).tr(b)]
    return [p.tr(m) for p in out]


@acc('mohicano', 'punk', tope=1200)
def _mohicano(c):
    out = []; r = random.Random(8)
    for fila, (n, dx, alto, tono) in enumerate(((10, 0.010, 0.120, 0.78), (9, 0.0, 0.165, 1.0))):
        for i in range(n):
            t = (i + 0.5 * fila) / (n - 1); a = math.radians(42 + 138 * t); s = 0 if fila else (1 if i % 2 else -1)
            d = np.array([0, -math.cos(a), math.sin(a)]); p = c.rayo(h(s * dx, 0.012, 0) + d * 0.4, -d); p = p[0] if p else h() + d * 0.12
            L = alto * (0.62 + 0.42 * math.sin(math.pi * min(1, t * 0.95 + 0.12))) * r.uniform(0.92, 1.08); tir = uni(d + np.array([s * 0.22, 0.55 - 0.25 * t, 0.10]))
            C = curva([p - d * 0.012, p + tir * L * 0.4, p + tir * L * 0.8 + np.array([0, 0.016, 0.004]), p + tir * L + np.array([s * 0.006, 0.042, -0.006 - 0.02 * t])], 6)
            e = np.column_stack([np.array([0.030, 0.034, 0.030, 0.022, 0.012, 0.0008]) * (1.0 if fila else 0.85), np.array([0.013, 0.015, 0.013, 0.010, 0.006, 0.0005]) * 1.25])
            q = barrido('A', C, [(1, 0), (0.45, 0.9), (-0.45, 0.9), (-1, 0), (-0.45, -0.9), (0.45, -0.9)], normal=(0, 1, 0.01), esc=e, tapas=False, ang=48)
            out.append(q.pintar(lambda V, C=C, L=L: tono * (0.40 + 0.60 * suave(0.05, 0.80, (V - C[0]) @ tir / L))))
    return out


def ala_casco(R, seg, ancho, z, gro=0.004, f=None, mat='A', t=(0.0, 0.5, 0.96, 1.0, 0.96, 0.5, 0.0)):
    # ala con espesor alrededor de un casco: ancho(A) metros, z(A, t) la altura
    def g(A, k, x, y, zz):
        r = R(A) - 0.004 + ancho(A) * t[k]; return r * np.cos(A), r * np.sin(A), z(A, t[k]) + (-gro if k < 3 else gro if k > 3 else 0)
    return torno(mat, [(1, 0, 0)] * 7, R, seg, f=g, ang=70)


@acc('casco_bombero', 'bombero', tope=1200)
def _casco_bombero(c):
    m = matriz(h(0, 0.004, 0.048), (-7, 0, 0)); R = horma([c], m, aire=0.008); out = []
    copa = torno('A', [(1, 0.0, 0), (1.0, 0.002, 0.030), (0.96, 0.002, 0.066), (0.82, 0, 0.100), (0.52, 0, 0.126), (0, 0, 0.134)], R, 21, ang=70); out.append(copa.pintar(lambda V: 0.72 + 0.28 * suave(0.0, 0.08, V[:, 2])))
    atras = lambda A: np.maximum(np.sin(A), 0)
    out.append(ala_casco(R, 28, lambda A: 0.040 + 0.012 * np.maximum(-np.sin(A), 0) + 0.075 * atras(A) ** 1.6, lambda A, t: 0.004 - 0.012 * t - 0.042 * atras(A) ** 1.5 * t ** 1.4 + 0.012 * np.abs(np.cos(A)) ** 3 * t * t).pintar(
        lambda V: 0.70 + 0.30 * suave(0.0, 0.04, np.hypot(V[:, 0], V[:, 1]) - R(np.arctan2(V[:, 1], V[:, 0])))))
    for k in range(6):                                          # nervios de cuero
        a = math.radians(-90 + 60 * k); z = np.array([0.026, 0.066, 0.100, 0.126, 0.136]); mu = np.array([1.0, 0.96, 0.82, 0.52, 0.10]); r = R(a) * mu + 0.002
        P = np.stack([r * math.cos(a), r * math.sin(a), z], 1); N = uni(np.stack([math.cos(a) * np.linspace(1, 0.1, 5), math.sin(a) * np.linspace(1, 0.1, 5), np.linspace(0.05, 1, 5)], 1))
        out.append(barrido('A', P, [(-0.002, -0.0085), (0.0070, -0.0025), (0.0070, 0.0025), (-0.002, 0.0085)], normal=N, seccerrada=False, ang=50, esc=np.array([1, 1.1, 1.1, 1, 0.8])))
    out.append(domo('Metal', 0.016, 0.014, 8, 0.003).mover((0, 0, 0.134)))
    C, N = anillo(np.eye(4), R, 24, z=0.014, sale=0.001); out.append(barrido('C', C, cinta(0.018, 0.004, 0.002), normal=N, cerrado=True))
    for g in (-38, 218, 20, 160, 62, 118):                       # reflectivos
        C, N = anillo(np.eye(4), lambda A: R(A) * 0.995, 2, g, g + 1, z=0.046, sale=0.003); out.append(placa('D', [(-0.018, -0.011), (0.018, -0.011), (0.013, 0.012), (-0.013, 0.012)], 0.0022, 0.0008).mover((0, 0, 0.0005), (-8, 0, 0)).tr(base(N[0], (0, 0, 1), C[0])))
    # escudo del frente, parado, con la llama
    C, N = anillo(np.eye(4), R, 2, -90, -89, z=0.012, sale=0.010); b = base(uni(N[0] + np.array([0, 0, 0.10])), (0, 0, 1), C[0])
    esc_ = [(-0.030, 0.004), (0.0, -0.006), (0.030, 0.004), (0.040, 0.040), (0.036, 0.076), (0.020, 0.090), (0.0, 0.102), (-0.020, 0.090), (-0.036, 0.076), (-0.040, 0.040)]
    out += [placa('Metal', esc_, 0.010, 0.003, atras=True, hundido=(0.004, 0.003)).pintar(lambda V: 0.8 + 0.2 * suave(0, 0.08, V[:, 1])).tr(b),
            placa('A', [(-0.012, 0.022), (0.0, 0.014), (0.013, 0.022), (0.019, 0.040), (0.011, 0.052), (0.009, 0.044), (0.004, 0.058), (0.005, 0.078), (-0.007, 0.062), (-0.010, 0.048), (-0.014, 0.056), (-0.019, 0.040)], 0.0110, 0.002).tr(b),
            placa('D', [(-0.005, 0.024), (0.0, 0.020), (0.006, 0.024), (0.008, 0.034), (0.0, 0.050), (-0.008, 0.034)], 0.0125, 0.0015).tr(b)]
    return [p.tr(m) for p in out]


@acc('casco_vikingo', 'vikingo', tope=1200)
def _casco_vikingo(c):
    m = matriz(h(0, 0.006, 0.040), (-8, 0, 0)); R = horma([c], m, aire=0.005); out = []
    perf = [(1, 0.001, 0.0), (1.0, 0.003, 0.034), (0.95, 0.002, 0.070), (0.80, 0, 0.102), (0.50, 0, 0.128), (0, 0, 0.142)]
    out.append(torno('Metal', perf, R, 22, ang=70).pintar(lambda V: 0.72 + 0.28 * suave(0.02, 0.10, V[:, 2])))
    C, N = anillo(np.eye(4), R, 26, z=0.010, sale=0.003); out.append(barrido('B', C, [(0, -0.017), (0.007, -0.014), (0.009, 0), (0.007, 0.014), (0, 0.017)], normal=N, cerrado=True, seccerrada=False, ang=50).pintar(0.92))
    C, N = anillo(np.eye(4), R, 10, -78, 240, z=0.010, sale=0.0092); out += remaches('Metal', C, N, 0.0068, 0.0055, 5)
    for a0 in (-90, 0):                                           # nervios cruzados
        P = []
        for a, q in [(a0, i) for i in range(1, 6)] + [(a0 + 180, i) for i in range(4, 0, -1)]:
            A = math.radians(a); r = R(A) * perf[q][0] + perf[q][1] + 0.001; P.append((r * math.cos(A), r * math.sin(A), perf[q][2] + 0.001))
        P = np.array(P); out.append(barrido('B', P, [(-0.002, -0.011), (0.0075, -0.007), (0.0075, 0.007), (-0.002, 0.011)], normal=uni(P - np.array([0, 0, 0.02])), seccerrada=False, ang=50))
    out.append(domo('Metal', 0.018, 0.013, 8, 0.003).mover((0, 0, 0.146)))
    # nasal y arcos de las cejas
    fr = -R(math.radians(-90)); b = base((0, -1, 0.04), (0, 0, 1), (0, fr - 0.006, 0))
    out.append(placa('B', [(-0.048, 0.006), (-0.030, -0.012), (-0.011, -0.010), (-0.0095, -0.052), (0, -0.062), (0.0095, -0.052), (0.011, -0.010), (0.030, -0.012), (0.048, 0.006), (0.0, 0.020)], 0.0085, 0.003, atras=True).deformar(
        lambda V: np.column_stack([V[:, 0], V[:, 1], V[:, 2] - 4.2 * V[:, 0] ** 2 + 1.2 * np.minimum(V[:, 1], 0) ** 2])).tr(b))
    out += remaches('Metal', [(0, fr - 0.0150, 0.006), (0, fr - 0.0165, -0.030)], (0, -1, 0), 0.0045, 0.003, 5)
    for s in (-1, 1):                                             # cuernos gruesos con anillos y casquillo
        A = 0 if s > 0 else math.pi; p = np.array([s * (R(A) * 0.93), 0.0, 0.056]); q = cuerno('A', [p, p + np.array([s * 0.055, -0.004, 0.012]), p + np.array([s * 0.098, -0.016, 0.056]), p + np.array([s * 0.108, -0.034, 0.125])], 0.032, 9, 9, 0.04, 0.045, 0.52, 1.0)
        out.append(q); u = uni(np.array([s, -0.02, 0.16])); b = base(u, (0, 0, 1), p + u * 0.004)
        out.append(cilindro('B', 0.040, 0.016, 9, 0.004, r2=0.036, tapa0=False).tr(b))
    return [p.tr(m) for p in out]


@acc('gorro_chef', 'chef', tope=1200)
def _gorro_chef(c):
    m = matriz(h(0, 0.004, 0.042), (-9, 0, 0)); R = horma([c], m, aire=0.004); n = 40
    banda = torno('A', [(1, -0.003, -0.004), (1, 0.004, -0.004), (1, 0.005, 0.0), (1.0, 0.004, 0.052), (1, -0.002, 0.056)], R, 24, ang=50).pintar(lambda V: 0.84 + 0.16 * suave(0, 0.05, V[:, 2]))
    def globo(A, k, x, y, z):
        q = k / 7; pl = 0.050 * np.cos(A * 10 + 0.6 * np.sin(2 * A)) * suave(0, 0.35, q) * suave(1.05, 0.55, q); cae = suave(0.25, 1, q)
        return x * (1 + pl) + 0.034 * cae, y * (1 + pl) + 0.020 * cae, z + 0.012 * np.cos(A * 3 + 1) * suave(0.3, 0.7, q) - 0.13 * np.maximum(x, 0) * cae * 0.6
    globo_ = torno('A', [(0.97, 0, 0.046), (1.04, 0.004, 0.066), (1.24, 0.004, 0.096), (1.36, 0.004, 0.132), (1.32, 0, 0.166), (1.02, 0, 0.190), (0.55, 0, 0.196), (0, 0, 0.190)], R, n, f=globo, ang=70)
    A_ = lambda V: np.arctan2(V[:, 1] - 0.01, V[:, 0] - 0.015)
    globo_.pintar(lambda V: 1 - 0.20 * (0.5 - 0.5 * np.cos(A_(V) * 10 + 0.6 * np.sin(2 * A_(V)))) * suave(0.20, 0.12, V[:, 2])).pintar(lambda V: np.column_stack([0.66 + 0.34 * suave(0.05, 0.12, V[:, 2])] * 3) * np.array([1.0, 0.985, 0.97]))
    out = [banda, globo_]
    C, N = anillo(np.eye(4), R, 24, z=0.014, sale=0.0045); out.append(barrido('B', C, cinta(0.009, 0.0022, 0.001), normal=N, cerrado=True))
    # cuchara de madera metida en la vincha
    C, N = anillo(np.eye(4), R, 3, 6, 14, z=0.030, sale=0.010); p = C[1]; e = np.array([0.42, -0.10, 1.0]); e = uni(e); q = p - e * 0.055
    out.append(tubo('C', [q, p, p + e * 0.085], [0.0045, 0.0055, 0.0065], 6, 4)); pal = esfera('C', (0, 0, 0), (0.020, 0.0085, 0.027), 8, 6).deformar(lambda V: np.column_stack([V[:, 0], V[:, 1] + 6.0 * V[:, 0] ** 2 * (V[:, 1] < 0) + 0.006 * (V[:, 1] < 0) * suave(0.02, 0, np.hypot(V[:, 0], V[:, 2])), V[:, 2]]))
    b = np.eye(4); b[:3, 2] = e; b[:3, 1] = uni(np.cross(e, np.cross((0, 1, 0), e))); b[:3, 0] = np.cross(b[:3, 1], b[:3, 2]); b[:3, 3] = p + e * 0.105; out.append(pal.tr(b))
    out += [caja('B', (0.004, 0.026, 0.024), 0.0015).tr(base(N[1], (0, 0, 1), p)).mover((0.001, 0, 0))]
    # salpicón de tuco
    C, N = anillo(np.eye(4), R, 2, -118, -117, z=0.036, sale=0.0052); g = np.linspace(0, 2 * math.pi, 11, endpoint=False); rr = np.array([12, 7, 13, 8, 10, 6.5, 14, 8, 11, 7, 9]) * 0.00105
    out.append(placa('D', np.column_stack([rr * np.cos(g), rr * np.sin(g)]), 0.0016, 0.0008).tr(base(N[0], (0, 0, 1), C[0])))
    return [p.tr(m) for p in out]


def marco_oval(n, ax, az, e=2.0):
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); f = lambda q: np.sign(q) * np.abs(q) ** (2 / e)
    return np.column_stack([ax * f(np.cos(a)), az * f(np.sin(a))])


def casquete(mat, centro, radios, n, ax, az, e=2.0, capas=(1.0, 0.72, 0.4, 0.0), sale=1.0, caida=0.0, ang=80):
    # parche de elipsoide que mira a -Y: los puntos (x, z) del óvalo se proyectan sobre el elipsoide. Devuelve (pieza, borde)
    r = np.asarray(radios, float) * sale; G = []
    for q in capas:
        o = marco_oval(n, ax, az, e) * q; y = -r[1] * np.sqrt(np.maximum(1 - (o[:, 0] / r[0]) ** 2 - ((o[:, 1] + caida) / r[2]) ** 2, 0)); G.append(np.column_stack([o[:, 0], y, o[:, 1] + caida]))
    p = rejilla(mat, np.array(G), cu=True, ang=ang)
    return p.mover(centro), G[0] + np.asarray(centro)


@acc('casco_buzo', 'buzo', tope=1200)
def _casco_buzo(c):
    ce = h(0, 0.008, 0.004); r = np.array([0.176, 0.190, 0.186]); out = []
    out.append(esfera('Metal', ce, r, 18, 9).pintar(lambda V: 0.70 + 0.30 * suave(ce[2] - 0.12, ce[2] + 0.12, V[:, 2])))
    def ventana(R_, seg, m, rej):
        q = [torno('B', [(0, R_ * 1.24, 0.0), (0, R_ * 1.20, 0.018), (0, R_ * 1.02, 0.024), (0, R_ * 0.90, 0.016)], 0, seg, ang=45), torno('Vidrio', [(0, R_ * 0.92, 0.016), (0, R_ * 0.5, 0.021), (0, 0, 0.023)], 0, seg, ang=80)]
        t = np.array([-0.5, 0.5]) * R_ * 1.95
        for g in rej:
            q.append(barrido('B', [(t[0], 0, 0.021), (t[0] * 0.5, 0, 0.031), (t[1] * 0.5, 0, 0.031), (t[1], 0, 0.021)], redonda(0.0048, 4), normal=(0, 0, 1), ang=80, tapas=False).mover(rot=(0, 0, g)))
        return [p.tr(m) for p in q]
    out += ventana(0.074, 14, base((0, -1, 0.02), (0, 0, 1), ce + np.array([0, -0.176, 0.006])), (0, 90))
    q = Pieza([(-0.030, 0.012, 0.0265), (-0.012, 0.036, 0.0255), (-0.004, 0.034, 0.0265), (-0.024, 0.006, 0.0275)], [(0, 3, 2, 1)], 'Ojo', oc=0).pintar((0.6, 0.8, 0.9)); out.append(q.tr(base((0, -1, 0.02), (0, 0, 1), ce + np.array([0, -0.176, 0.006]))))
    for s in (-1, 1):
        out += ventana(0.044, 10, base((s, -0.12, 0.05), (0, 0, 1), ce + np.array([s * 0.160, -0.020, 0.010])), (0,))
    out += ventana(0.034, 8, base((0, -0.42, 1), (0, 1, 0), ce + np.array([0, -0.072, 0.158])), ())
    # pechera de cobre con tornillos y mariposas
    bz = ce[2] - 0.150; pe = torno('B', [(0, 0.150, 0.020), (0, 0.166, 0.016), (0, 0.170, 0.002), (0, 0.185, -0.004), (0, 0.206, -0.024), (0, 0.202, -0.034)], 0, 24, ang=45).mover((ce[0], ce[1], bz), esc=(1.0, 0.98, 1)); out.append(pe.pintar(lambda V: 0.8 + 0.2 * suave(bz - 0.03, bz + 0.01, V[:, 2])))
    a = np.radians(np.arange(8) * 45 + 22.5); out += remaches('Metal', np.column_stack([0.176 * np.cos(a), ce[1] + 0.173 * np.sin(a), np.full(8, bz + 0.0)]), (0, 0, 1), 0.0095, 0.009, 5)
    # toma de aire atrás y válvula al costado
    out += [cilindro('B', 0.026, 0.040, 9, 0.004, tapa0=False).tr(base((0.35, 1, 0.35), (0, 0, 1), ce + np.array([0.055, 0.155, 0.075]))), cilindro('Metal', 0.018, 0.022, 7, 0.003, tapa0=False).tr(base((-0.6, 0.9, 0.1), (0, 0, 1), ce + np.array([-0.098, 0.140, 0.010])))]
    return out


@acc('casco_espacial', 'astronauta', tope=1200)
def _casco_espacial(c):
    ce = h(0, 0.006, 0.010); r = np.array([0.172, 0.186, 0.182]); out = []
    out.append(esfera('A', ce, r, 18, 9).pintar(lambda V: 0.78 + 0.22 * suave(ce[2] - 0.14, ce[2] + 0.08, V[:, 2])))
    v, borde = casquete('Vidrio', ce, r, 20, 0.128, 0.104, 2.6, (1.0, 0.6, 0.0), 1.03, 0.012); v.pintar(lambda V: 0.55 + 0.45 * suave(ce[2] + 0.11, ce[2] - 0.06, V[:, 2])); out.append(v)
    N = uni(borde - ce); out.append(barrido('B', borde, [(-0.012, -0.014), (0.008, -0.010), (0.009, 0.003), (-0.008, 0.009)], normal=N, cerrado=True, seccerrada=False, ang=60))
    for x, z, w, l in ((-0.066, 0.052, 0.016, 0.060), (-0.036, 0.062, 0.007, 0.052)):               # reflejos pintados en el visor
        P = []
        for dx, dz in ((0, -l / 2), (w, -l / 2), (w + l * 0.35, l / 2), (l * 0.35, l / 2)):
            X, Z = x + dx, z + dz; Y = -r[1] * 1.045 * math.sqrt(1 - (X / r[0] / 1.045) ** 2 - (Z / r[2] / 1.045) ** 2); P.append((X, Y, Z))
        out.append(Pieza(np.array(P) + ce, [(0, 1, 2, 3)], 'Ojo', oc=0).pintar((1.0, 0.93, 0.75)))
    # franja de arriba, orejeras, antena, linternas y cuello
    P = [(0, y, z) for y, z in [(-r[1] * 1.01 * math.cos(a), r[2] * 1.01 * math.sin(a)) for a in np.radians(np.linspace(52, 172, 8))]]; out.append(barrido('B', np.array(P) + ce, cinta(0.040, 0.004, 0.003), normal=uni(np.array(P)), tapas=False, ang=50))
    for s in (-1, 1):
        b = base((s, -0.06, 0), (0, 0, 1), ce + np.array([s * 0.162, 0.018, 0.0])); out += [torno('A', [(0, 0.050, 0), (0, 0.047, 0.022), (0, 0.040, 0.027), (0, 0.027, 0.027)], 0, 12, ang=50).tr(b), torno('B', [(0, 0.030, 0.026), (0, 0.027, 0.033), (0, 0.014, 0.034)], 0, 10, ang=50).tr(b), cilindro('Luz' if s > 0 else 'Metal', 0.015, 0.0365, 6, tapa0=False).tr(b)]
    out += [tubo('Metal', [ce + (0.176, 0.030, 0.030), ce + (0.186, 0.044, 0.120), ce + (0.186, 0.052, 0.190)], [0.0065, 0.004, 0.003], 4, 4), esfera('Luz', ce + (0.186, 0.052, 0.196), 0.012, 6, 5)]
    for s in (-1, 1):
        b = base((s * 0.15, -1, 0.0), (0, 0, 1), ce + np.array([s * 0.128, -0.104, 0.108])); out += [cilindro('Metal', 0.016, 0.034, 8, r2=0.019).tr(b), cilindro('Luz', 0.0150, 0.0352, 7, tapa0=False).tr(b)]
    out.append(torno('B', [(0, 0.128, 0.016), (0, 0.150, 0.014), (0, 0.158, 0.004), (0, 0.158, -0.012), (0, 0.167, -0.018), (0, 0.167, -0.030)], 0, 20, ang=40).mover((ce[0], ce[1], ce[2] - 0.158)))
    out += [caja('Metal', (0.026, 0.012, 0.016), 0.003).tr(base((math.cos(a), math.sin(a), 0), (0, 0, 1), ce + np.array([0.160 * math.cos(a), 0.160 * math.sin(a), -0.162]))) for a in np.radians([-125, -55])]
    return out


@acc('yelmo', 'caballero', tope=1200)
def _yelmo(c):
    ce = h(0, 0.0, 0.0); R = lambda A: 1 / np.sqrt((np.cos(A) / 0.132) ** 2 + (np.sin(A) / 0.163) ** 2); out = []
    quilla = lambda A, k, x, y, z: (x, y - 0.020 * bulto(A, math.radians(270), 0.30) * (1.0 if 0 < k < 6 else 0.4), z)
    perf = [(0.98, 0, -0.176), (0.985, 0, -0.120), (1.03, 0, -0.030), (1.02, 0, 0.030), (0.99, 0, 0.066), (0.86, 0, 0.122), (0.52, 0, 0.160), (0, 0, 0.170)]
    out.append(torno('Metal', perf, R, 21, f=quilla, ang=50).pintar(lambda V: 0.66 + 0.34 * suave(-0.17, 0.09, V[:, 2])).mover(ce))
    def faja(z0, z1, a0, a1, mat, sale, n, ancho0=None):       # banda horizontal sobre el yelmo
        A = np.radians(np.linspace(a0, a1, n)); G = []
        for z, s in ((z0, -0.002), (z0 + 0.002, sale), (z1 - 0.002, sale), (z1, -0.002)):
            mu = np.interp(z, [p[2] for p in perf], [p[0] for p in perf]); r = R(A) * mu + s; x, y, _ = quilla(A, 3, r * np.cos(A), r * np.sin(A), z); G.append(np.column_stack([x, y, np.full(n, z)]))
        return rejilla(mat, np.array(G), ang=50).mover(ce)
    out += [faja(0.036, 0.058, 200, 340, 'B', 0.0055, 11), faja(-0.004, 0.012, 200, 340, 'B', 0.0055, 11), faja(0.0125, 0.0355, 205, 262, 'C', 0.0012, 5), faja(0.0125, 0.0355, 278, 335, 'C', 0.0012, 5), faja(-0.176, -0.158, 0, 360, 'B', 0.006, 21)]
    out.append(placa('B', [(-0.010, -0.150), (0, -0.160), (0.010, -0.150), (0.013, 0.0), (0.012, 0.100), (-0.012, 0.100), (-0.013, 0.0)], 0.008, 0.003).deformar(lambda V: np.column_stack([V[:, 0], V[:, 1], V[:, 2] - 0.020 * suave(0.055, 0.11, V[:, 1]) - 0.004 * suave(0, -0.15, V[:, 1])])).tr(base((0, -1, 0), (0, 0, 1), ce + (0, -0.1845, 0))))
    for s in (-1, 1):                                             # respiraderos en cruz
        for k, (g, z) in enumerate(((286, -0.040), (301, -0.040), (293, -0.062), (286, -0.084), (301, -0.084))):
            A = math.radians(g if s > 0 else 540 - g); r = float(R(A)) * np.interp(z, [p[2] for p in perf], [p[0] for p in perf]); x, y, _ = quilla(np.array([A]), 3, r * math.cos(A), r * math.sin(A), z); n_ = uni(np.array([math.cos(A), math.sin(A), 0])); out.append(cilindro('C', 0.0062, 0.0012, 6, tapa0=False).tr(base(n_, (0, 0, 1), ce + np.array([x.item(), y.item(), z]) + n_ * 0.0004)))
        out.append(domo('B', 0.017, 0.009, 8, 0.003).tr(base((s, -0.05, 0), (0, 0, 1), ce + (s * 0.131, -0.010, 0.024))))
    # penacho: un copete que nace de un botón y cae para atrás
    p = ce + np.array([0, 0.004, 0.166]); out.append(cilindro('B', 0.018, 0.026, 8, 0.004, r2=0.012, tapa0=False).mover(p))
    for k, (dx, al, la, an) in enumerate(((0, 0.125, 0.25, 0.050), (-0.040, 0.092, 0.21, 0.040), (0.040, 0.092, 0.21, 0.040), (0.0, 0.060, 0.165, 0.040))):
        C = curva([p + (0, 0, 0.016), p + (dx * 0.4, 0.010 + 0.01 * k, al * 0.8), p + (dx, la * 0.45, al), p + (dx * 1.3, la * 0.85, al * 0.45), p + (dx * 1.2, la * 1.0, al * 0.45 - 0.085)], 8)
        q = barrido('A', C, [(0.42, 0), (0.12, 0.9), (-0.30, 0.55), (-0.30, -0.55), (0.12, -0.9)], normal=(0, 0.25, 1), esc=an * np.array([0.30, 0.62, 0.9, 1.05, 1.1, 1.0, 0.7, 0.05]), tapas=False, ang=60)
        t = np.linspace(0, 1, 8); out.append(q.pintar(lambda V, C=C: 0.50 + 0.50 * t[np.argmin(((V[:, None] - C[None]) ** 2).sum(2), 1)]).pintar(0.86 if k else 1.0))
    return out


@acc('galera', 'mago', tope=1200)
def _galera(c):
    # galera de feria: copa que se abre y se ladea arriba, ala enrulada, faja de raso con moño y una carta metida
    m = matriz(h(0, 0.004, 0.060), (-7, 4, 0)); R = horma([c], m, aire=0.005); out = []
    alas = lambda A, t: 0.060 * t * t * np.abs(np.cos(A)) ** 2.2 - 0.014 * t * np.abs(np.sin(A)) ** 2 + 0.003 * np.sin(3 * A) * t
    ala = ala_casco(R, 26, lambda A: 0.072 + 0.012 * np.sin(A) ** 2, alas, 0.0045); out.append(ala.pintar(lambda V: 0.62 + 0.38 * suave(0.0, 0.05, np.hypot(V[:, 0], V[:, 1]) - R(np.arctan2(V[:, 1], V[:, 0])))))
    perf = [(1.0, 0.0, -0.002), (0.97, 0, 0.030), (0.95, 0, 0.085), (1.01, 0, 0.150), (1.13, 0, 0.196), (1.15, 0.0, 0.203), (1.10, 0, 0.206), (0.55, 0, 0.196), (0, 0, 0.194)]
    ladeo = lambda z: 0.020 * suave(0.03, 0.2, z)
    def copa(A, k, x, y, z):
        f = 1 - 0.018 * np.cos(4 * A + 1.0) * (k in (2, 3)); return x * f + ladeo(z), y * f + 0.4 * ladeo(z), z + 0.010 * np.cos(A - 0.5) * suave(0.1, 0.2, z)
    out.append(torno('A', perf, R, 24, f=copa, ang=48).pintar(lambda V: 0.74 + 0.26 * suave(0.03, 0.17, V[:, 2])))
    C, N = anillo(np.eye(4), lambda A: R(A) * 0.975, 26, z=0.026); out.append(barrido('B', C, [(0, -0.026), (0.0035, -0.022), (0.0045, 0), (0.0035, 0.022), (0, 0.026)], normal=N, cerrado=True, seccerrada=False, ang=60).pintar(lambda V: 0.78 + 0.22 * suave(0, 0.05, V[:, 2])))
    # moño a un costado: dos lazos gordos, dos puntas y el nudo
    C, N = anillo(np.eye(4), R, 2, 18, 19, z=0.028, sale=0.004); b = base(N[0], (0, 0, 1), C[0])
    for s in (-1, 1):
        q = barrido('B', [(s * 0.004, 0, 0.006), (s * 0.022, 0.004, 0.012), (s * 0.044, 0.007, 0.010), (s * 0.050, 0.007, 0.007)], [(1, -0.55), (1, 0.55), (0, 1), (-0.6, 0.0), (0, -1)], normal=(0, 0, 1), esc=np.array([[0.004, 0.009], [0.010, 0.022], [0.008, 0.028], [0.001, 0.024]]), ang=50)
        out.append(q.pintar(lambda V: 0.62 + 0.38 * suave(0.008, 0.035, np.abs(V[:, 0]))).tr(b))
        out.append(placa('B', [(s * 0.002, 0.0), (s * 0.012, -0.002), (s * 0.034, -0.044), (s * 0.022, -0.040), (s * 0.014, -0.050)][::s], 0.004, 0.0015).pintar(0.85).tr(b))
    out.append(caja('B', (0.016, 0.022, 0.016), 0.005, (0, 0.002, 0.009), sin=('-z',)).tr(b))
    # as de copas... o de diamantes, y otra carta atrás
    C, N = anillo(np.eye(4), R, 2, -48, -47, z=0.050, sale=0.0035); b = base(N[0] + np.array([0, 0, -0.10]), (0, 0, 1), C[0])
    for giro, dx, dz in ((14, 0.018, -0.0016), (-10, 0, 0.0008)):
        carta = [placa('Ojo', [(-0.021, -0.028), (0.021, -0.028), (0.021, 0.030), (-0.021, 0.030)], 0.0022, 0.0008, atras=True), placa('D', [(0, -0.013), (0.0095, 0.002), (0, 0.017), (-0.0095, 0.002)], 0.0030, 0.0004),
                 placa('D', [(-0.018, 0.021), (-0.015, 0.017), (-0.012, 0.021), (-0.015, 0.026)], 0.0030, 0.0004), placa('D', [(0.012, -0.019), (0.015, -0.024), (0.018, -0.019), (0.015, -0.014)], 0.0030, 0.0004)]
        out += [p.mover((dx, 0.012, dz), (0, 0, giro)).tr(b) for p in carta]
    return [p.tr(m) for p in out]


@acc('auriculares', 'dj', tope=1200)
def _auriculares(c):
    H = c.V[c.Z == MANIQUI['piezas']['cara']]; o = H[np.abs(H[:, 0]) > 0.094]; oy, oz = o[:, 1].mean() - 0.002, o[:, 2].mean(); out = []
    x = np.abs(o[:, 0]).max() - 0.006
    # vincha: sigue la cabeza con el pelo puesto
    A = np.radians(np.linspace(-6, 186, 17)); P = []
    for a in A:
        d = np.array([math.cos(a), 0.02, math.sin(a)]); r = c.rayo(np.array([0, oy, oz]) + d * 0.5, -d); P.append((np.linalg.norm(r[0] - (0, oy, oz)) if r else 0.12))
    P = np.maximum(np.array(P), np.interp(A, np.radians([-6, 20, 90, 160, 186]), [x + 0.02, x + 0.024, 0.0, x + 0.024, x + 0.02])); P = np.maximum(P, (np.roll(P, 1) + np.roll(P, -1)) / 2) + 0.004
    C = np.stack([P * np.cos(A), np.full(17, oy + 0.004), oz + P * np.sin(A)], 1); N = np.stack([np.cos(A), 0 * A, np.sin(A)], 1); t = np.linspace(-1, 1, 17)
    out.append(barrido('A', C, [(0.003, -0.5), (0.011, -0.36), (0.011, 0.36), (0.003, 0.5)], normal=N, esc=np.column_stack([np.ones(17), 0.030 + 0.014 * (1 - t * t)]), seccerrada=False, ang=50).pintar(lambda V: 0.80 + 0.20 * suave(oz, oz + 0.1, V[:, 2])))
    out.append(barrido('C', C[3:14], [(0.004, -0.5), (-0.004, -0.42), (-0.004, 0.42), (0.004, 0.5)], normal=N[3:14], esc=np.column_stack([np.ones(11), 0.034 + 0.014 * (1 - t[3:14] ** 2)]), seccerrada=False, ang=60).dar_vuelta())
    out.append(barrido('Luz', C[2:15], [(0.0108, -0.0032), (0.0128, 0), (0.0108, 0.0032)], normal=N[2:15], seccerrada=False, ang=80))
    for s in (-1, 1):
        b = base((s, -0.10, 0.06), (0, 0, 1), (s * x, oy, oz)); q = []
        q.append(torno('C', [(0, 0.030, 0.0), (0, 0.047, 0.003), (0, 0.052, 0.013), (0, 0.047, 0.022), (0, 0.040, 0.024)], 0, 12, ang=75).mover(esc=(0.92, 1.12, 1)))
        q.append(torno('A', [(0, 0.046, 0.020), (0, 0.047, 0.032), (0, 0.042, 0.040), (0, 0.032, 0.042)], 0, 12, ang=48).mover(esc=(0.92, 1.12, 1)))
        q.append(torno('Luz', [(0, 0.0335, 0.0405), (0, 0.031, 0.0445), (0, 0.0265, 0.0445), (0, 0.0245, 0.040)], 0, 12, ang=60).mover(esc=(0.92, 1.12, 1)))
        q.append(torno('C', [(0, 0.0255, 0.040), (0, 0.016, 0.0415), (0, 0, 0.0420)], 0, 12, ang=60).mover(esc=(0.92, 1.12, 1)))
        for k, al in enumerate((0.010, 0.022, 0.015)):                                             # ecualizador
            q.append(caja('Luz', (0.0050, al, 0.004), 0.001, ((k - 1) * 0.0085, (al - 0.022) / 2, 0.0425), sin=('-z',)))
        q.append(caja('A', (0.018, 0.034, 0.010), 0.003, (0, 0.056, 0.020))); out += [p.tr(b) for p in q]
    # micrófono con brazo
    b0 = np.array([x + 0.030, oy - 0.030, oz - 0.030]); M = [b0, b0 + (0.004, -0.036, -0.032), b0 + (-0.016, -0.090, -0.050), b0 + (-0.055, -0.118, -0.050)]
    out += [tubo('C', M, 0.0038, 5, 7), esfera('C', M[-1], (0.013, 0.010, 0.010), 7, 5), aro('Luz', 0.0085, 0.0022, 7, 3, M[-1] + np.array([0.010, 0.006, 0]), (0, 70, 0))]
    return out


@acc('halo', 'espectro', tope=600)
def _halo(c):
    # aro de luz partido en dos órbitas, con esquirlas de cristal flotando
    ce = h(0, 0.012, 0.262); out = []; r = random.Random(4)
    for R_, g0, g1, gr in ((0.126, 20, 330, 0.0068), (0.150, -150, 100, 0.0034)):
        A = np.radians(np.linspace(g0, g1, 20)); C = np.stack([R_ * np.cos(A), R_ * np.sin(A), 0.010 * np.sin(2 * A)], 1); e = np.sin(np.linspace(0.12, math.pi - 0.12, 20)) ** 0.5 * gr
        out.append(barrido('Luz', C, redonda(1.0, 5, 1.7), normal=(0, 0, 1), esc=e, ang=80).pintar(lambda V: 0.72 + 0.28 * suave(-0.1, 0.1, -V[:, 1])))
    for k in range(8):
        a = math.radians(45 * k + 15); L = 0.030 if k % 2 else 0.018; q = torno('Luz', [(0, 0, -L * 0.55), (0, L * 0.30, 0), (0, 0, L)], 0, 5, ang=10).mover((0.140 * math.cos(a), 0.140 * math.sin(a), 0.030 + 0.008 * math.sin(3 * a)), (r.uniform(-14, 14), r.uniform(-14, 14), 40 * k))
        out.append(q.pintar(lambda V: 0.62 + 0.38 * (np.arange(len(V)) % 2)))
    return [p.mover(rot=(-12, 0, 0)).mover(ce) for p in out]


@acc('cuernos_diablo', 'demonio', tope=1200)
def _cuernos_diablo(c):
    out = []
    for s in (1, -1):
        d = uni(np.array([s * 0.60, -0.46, 0.90])); r = c.rayo(h() + d * 0.4, -d); p = r[0] - d * 0.012
        C = [p, p + (s * 0.042, -0.018, 0.040), p + (s * 0.088, -0.010, 0.082), p + (s * 0.094, 0.004, 0.142), p + (s * 0.052, -0.016, 0.200)]
        out.append(cuerno('A', C, 0.034, 9, 17, 0.03, 0.075, 0.50, 1.0)); u = uni(np.array([s * 0.8, -0.35, 0.75]))
        out.append(torno('A', [(0, 0.046, -0.010), (0, 0.044, 0.004), (0, 0.034, 0.012)], 0, 9, f=lambda A, k, x, y, z: (x * (1 + 0.10 * np.cos(4 * A) * (k == 0)), y * (1 + 0.10 * np.cos(4 * A) * (k == 0)), z), ang=60).pintar(0.55).tr(base(u, (0, 0, 1), p)))
        for k, (dx, L) in enumerate(((0.55, 0.050), (0.88, 0.036))):                                # dos puntas menores hacia la nuca
            e = uni(np.array([s * dx, 0.25 + 0.5 * k, 0.75 - 0.30 * k])); q = c.rayo(h() + e * 0.4, -e)[0]
            out.append(cuerno('A', [q - e * 0.010, q + e * L * 0.6, q + e * L + np.array([0, 0.012, 0.012])], 0.017, 6, 5, 0.04, 0, 0.5, 1.0))
    return out


@acc('mascara_ninja', 'ninja', tope=1200)
def _mascara_ninja(c):
    # vincha con chapa grabada, nudo y dos puntas al viento
    m = matriz(h(0, 0.004, 0.056), (-8, 0, 0)); R = horma([c], m, -0.018, 0.018, aire=0.002); out = []
    C, N = anillo(np.eye(4), R, 28); out.append(barrido('B', C, [(0, -0.019), (0.0045, -0.016), (0.0062, -0.004), (0.0050, 0.003), (0.0062, 0.010), (0.004, 0.017), (0, 0.019)], normal=N, cerrado=True, seccerrada=False, ang=70).pintar(lambda V: 0.82 + 0.18 * suave(-0.02, 0.01, V[:, 2])))
    fr = R(math.radians(-90)); X = np.linspace(-0.052, 0.052, 9); curv = lambda x: np.interp(x, *(lambda a: (R(a) * np.cos(a), R(a) * np.sin(a)))(np.radians(np.linspace(-140, -40, 41))))
    chapa = [(-0.054, -0.010), (-0.048, -0.018), (-0.018, -0.0205), (0.018, -0.0205), (0.048, -0.018), (0.054, -0.010), (0.054, 0.012), (0.046, 0.0205), (0.016, 0.024), (-0.016, 0.024), (-0.046, 0.0205), (-0.054, 0.012)]
    cur = lambda V: np.column_stack([V[:, 0], curv(V[:, 0]) - V[:, 2] - 0.0050, V[:, 1]])
    P = placa('Metal', chapa, 0.0060, 0.0022, hundido=(0.0040, 0.0014)); out.append(P.deformar(cur).pintar(lambda V: 0.82 + 0.18 * suave(-0.02, 0.02, V[:, 2])))
    out.append(placa('B', [(0.006, 0.017), (-0.014, -0.001), (-0.003, 0.0005), (-0.007, -0.015), (0.014, 0.004), (0.003, 0.003)], 0.0068, 0.0008).deformar(cur))
    out += [domo('Metal', 0.0032, 0.002, 5).mover((x, 0.001, 0.0044)).deformar(cur) for x in (-0.045, 0.045)]
    b = np.array([0.0, R(math.radians(90)) + 0.006, 0.0]); out.append(caja('B', (0.026, 0.020, 0.030), 0.007, b))
    for s, L, cae in ((1, 0.21, 0.13), (-1, 0.17, 0.17)):
        t = np.linspace(0, 1, 7); C = np.stack([s * (0.006 + 0.060 * t), b[1] + 0.006 + 0.075 * np.sin(t * 2.0) , 0.0 - cae * t ** 1.2 + 0.010 * np.sin(t * 7)], 1)
        out.append(barrido('B', C, tela(1.0, 0.0045), normal=(s * 0.30, 1, 0.35), esc=np.column_stack([np.ones(7), [0.018, 0.026, 0.031, 0.034, 0.036, 0.038, 0.030]]), ang=60, giro=18 * np.sin(t * 5) * s).pintar(lambda V: 0.66 + 0.34 * suave(0.0, -0.10, V[:, 2])))
    return [p.tr(m) for p in out]


@acc('cuello_vampiro', 'vampiro', 'Spine2', tope=1200)
def _cuello_vampiro(c):
    # cuello alto de murciélago: nace en la base del cuello, se abre y termina en picos; por dentro raso
    n = 25; A = np.radians(np.linspace(-62, 242, n)); u = np.abs(np.linspace(-1, 1, n)); ce = np.array([0, 0.018, 0]); H0 = 1.505
    alto = 0.150 + 0.055 * bulto(u, 0.62, 0.24) - 0.012 * bulto(u, 0.0, 0.2) - 0.115 * suave(0.80, 1.0, u); pico = 0.022 * np.abs(np.cos(np.linspace(-3, 3, n) * math.pi / 1.0)) ** 1.5 * (u < 0.9); alto = alto + pico
    r0 = []
    for a in A:
        d = np.array([math.cos(a), math.sin(a), 0]); q = c.rayo(ce + (0, 0, H0) + d * 0.4, -d); r0.append(min(max(np.linalg.norm((q[0] - ce)[:2]) if q else 0.1, 0.085), 0.125))
    r0 = np.array(r0); r0 = np.convolve(np.pad(r0, 2, 'edge'), np.ones(5) / 5, 'valid') + 0.004; G = []
    for t in (0.0, 0.30, 0.65, 1.0):
        r = r0 + 0.012 * suave(0, 0.3, t) + (0.085 + 0.020 * u) * t ** 1.25 + 0.006 * np.cos(np.linspace(-3, 3, n) * math.pi) * t; z = H0 - 0.045 * suave(0.55, 1.0, u) - 0.012 + alto * t
        G.append(np.stack([r * np.cos(A), ce[1] + r * np.sin(A) * 1.02, z], 1))
    fuera = rejilla('A', G, ang=70); cx = lambda V: np.hypot(V[:, 0], V[:, 1] - ce[1]); out = [fuera.pintar(lambda V: 0.70 + 0.30 * suave(H0, H0 + 0.15, V[:, 2]))]
    N = fuera.normales(); dentro = Pieza(fuera.V - N * 0.007, [f[::-1] for f in fuera.F], 'B', 70).pintar(lambda V: 0.42 + 0.58 * suave(H0 + 0.02, H0 + 0.17, V[:, 2])); out.append(dentro)
    borde = np.concatenate([G[0][:1], G[1][:1], G[2][:1], G[3], G[2][-1:], G[1][-1:], G[0][-1:]]); T = tangentes(borde, False); Nb = np.array([N[np.argmin(((fuera.V - p) ** 2).sum(1))] for p in borde])
    out.append(barrido('A', borde - Nb * 0.0035, [(0.0065, 0.0), (0, 0.0060), (-0.0065, 0.0), (0, -0.0060)], normal=Nb, ang=80, tapas=False).pintar(1.0))
    for i in range(3, n - 3, 3):                                   # varillas por dentro
        L = np.array([g[i] for g in G]); Ni = np.array([N[np.argmin(((fuera.V - p) ** 2).sum(1))] for p in L]); out.append(barrido('B', L[1:] - Ni[1:] * 0.0072, [(0, -0.0045), (-0.0040, 0), (0, 0.0045)], normal=Ni[1:], esc=[1.2, 1, 0.5], seccerrada=False, ang=60).pintar(0.72))
    # broches con cadena
    for s in (0, -1):
        p = (G[1][s] + G[0][s]) / 2; b = base((np.sign(p[0]) * 0.45, -1, 0.1), (0, 0, 1), p); out += [cilindro('D', 0.0135, 0.006, 8, 0.002, tapa0=False).tr(b), gema('D', 0.009, 0.006, 6, k=(0.35, 0.8)).mover((0, 0, 0.006)).tr(b)]
    return out


@acc('hombreras_piel', 'vikingo', 'UpperArmL', tope=600)
def _hombreras_piel(c):
    # cuero con tres vueltas de mechones; el lado derecho es el espejo
    o = c.H['UpperArmL'] + np.array([-0.030, 0, -0.040]); r = random.Random(5); out = []
    def en(a, e):                                                 # a: de adelante (-90) a atrás (90) por afuera; e: elevación
        a, e = math.radians(a), math.radians(e); d = np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)]); q = c.rayo(o + d * 0.35, -d, 0.35); return (q[0] if q else o + d * 0.09), d
    A = np.linspace(-95, 95, 9); G = np.array([[en(a, e)[0] + en(a, e)[1] * s for a in A] for e, s in ((2, 0.003), (24, 0.013), (50, 0.015), (74, 0.010), (89, 0.006))]); out.append(rejilla('A', G, ang=80).pintar(0.62))
    for e, k, L, w, t in ((4, 8, 0.070, 0.021, 0.72), (30, 7, 0.072, 0.023, 0.86), (58, 6, 0.066, 0.024, 1.0)):
        for i in range(k):
            a = -92 + 184 * (i + 0.5) / k + r.uniform(-5, 5); p, d = en(a, e); dd = uni(d * 0.55 + np.array([0.12, 0, -0.62 + 0.004 * e])); out.append(mechon('B' if e == 30 and i % 2 else 'A', p + d * 0.004, dd, L * r.uniform(0.85, 1.15), w, (d[0] * 0.15, d[1] * 0.15, -0.30), 0.62 * t, t, 4, 4))
    return {'L': out, 'R': [p.espejo() for p in out]}
