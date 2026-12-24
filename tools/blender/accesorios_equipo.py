# Equipo propio de cada traje: 1 a 3 piezas rígidas por traje que le cambian la silueta (nodos acc_<prefijo>_<nombre>[_L|_R]).
# Mismo método que los sombreros (accesorios_base.py). Todo se apoya con rayos sobre el traje vestido, a 3 o 4 mm, para que al moverse
# no se hunda. Lo que cuelga se reparte por hueso (el delantal va partido en los dos muslos) así acompaña y no lo atraviesan las piernas.
# espalda_ (Spine2) y lumbar_ (Hips) son lo que el juego esconde cuando hay mochila puesta (vestir en aspecto.js).


def alrededor(c, z, n=28, a0=0, a1=360, aire=0.004, ce=(0, -0.01), alto=0.02, inclina=0.0):
    # camino tenso alrededor del torso (o de la cadera) a la altura z: cinturones, collares, correas. inclina: metros que cae adelante
    m = matriz((ce[0], ce[1], z)); C, N = anillo(m, c.contorno(m, -alto, alto, aire), n, a0, a1)
    C[:, 2] += inclina * (C[:, 1] - ce[1]) / 0.14; return C, N


def pegar(c, x, z, y=-1, aire=0.004, arriba=(0, 0, 1), suaviza=0.35):
    # matriz para apoyar algo en el frente (y = -1) o la espalda (y = 1), a la altura z
    d = np.array([0, float(y), 0]); p = [c.rayo(np.array([x + dx, 0.6 * y, z + dz]), -d) for dx, dz in ((0, 0), (0.02, 0), (-0.02, 0), (0, 0.02), (0, -0.02))]
    p = [q for q in p if q]; n = uni(np.mean([q[1] for q in p], 0) * (1 - suaviza) + d * suaviza); yy = max(q[0][1] * y for q in p) * y
    return base(n, arriba, np.array([x, yy, z]) + n * aire)


def flanco(c, a, z, aire=0.004, ce=(0, -0.01)):
    # matriz sobre la cadera en el ángulo a (grados: -90 adelante, 0 su izquierda, 180 su derecha)
    d = np.array([math.cos(math.radians(a)), math.sin(math.radians(a)), 0]); o = np.array([ce[0], ce[1], z]); q = c.rayo(o + d * 0.6, -d); return base(d, (0, 0, 1), q[0] + d * aire)


def despegar(c, C, N, ancho=0.0, aire=0.003, cerrado=False, tope=0.06):
    # empuja un camino para afuera hasta que ni el medio ni los bordes de la cinta se hundan en la ropa
    T = tangentes(C, cerrado); B = np.cross(T, N); L = np.linalg.norm(np.diff(C, axis=0), axis=1).mean(); out = np.zeros(len(C))
    for i in range(len(C)):
        for w in (-0.5, 0, 0.5) if ancho else (0,):
            for t in (-0.5, 0, 0.5):
                q = C[i] + B[i] * w * ancho + T[i] * t * L; p = c.rayo(q + N[i] * 0.12, -N[i], 0.24)
                if p:
                    f = (p[0] - q) @ N[i] + aire; out[i] = max(out[i], f if f < tope else 0)
    k = [np.roll(out, 1), np.roll(out, -1)]
    if not cerrado:
        k[0][0], k[1][-1] = out[0], out[-1]
    return C + N * np.maximum(out, (k[0] + k[1]) / 2)[:, None]


def cuello(c, mat, z=1.525, caida=0.05, ancho=0.0, ax=0.088, ay=0.085, n=24, aire=0.004, r=None, punta=1.5):
    # camino que rodea el cuello apoyado en los hombros y cae adelante 'caida' metros
    A = np.radians(np.linspace(-90, 270, n, endpoint=False)); fr = np.maximum(-np.sin(A), 0) ** punta
    C = np.stack([ax * np.cos(A), 0.005 + ay * np.sin(A), z - caida * fr], 1); D = np.stack([np.cos(A), np.sin(A), 0.45 - 0.25 * fr], 1); C, N = c.apoyar(C, D, aire, 0.12, 0.15)
    C[:, 0] = (C[:, 0] - np.roll(C[::-1], 1, 0)[:, 0]) / 2
    for _ in range(3):
        C = (np.roll(C, 1, 0) + C * 2 + np.roll(C, -1, 0)) / 4; N = uni(np.roll(N, 1, 0) + N * 2 + np.roll(N, -1, 0))
    return despegar(c, C, N, ancho, aire, True), N


def correa(c, mat, pts, ancho=0.03, grosor=0.005, n=16, aire=0.002, cerrado=False, centro=(0, 0.0, 1.32), alis=3, k=1.0):
    # correa que pasa por los puntos (x, y, z): cada punto se tira contra el cuerpo desde afuera
    C = curva(pts, n, cerrado); D = uni(C - np.array(centro)); C, N = c.apoyar(C, D, aire)
    for _ in range(alis):
        if cerrado:
            S = (np.roll(C, 1, 0) + np.roll(C, -1, 0)) / 2; N = uni(N * 2 + np.roll(N, 1, 0) + np.roll(N, -1, 0))
        else:
            S = C.copy(); S[1:-1] = (C[2:] + C[:-2]) / 2; M = N.copy(); M[1:-1] = N[2:] + N[:-2]; N = uni(N + M)
        fuera = np.maximum(((S - C) * N).sum(1), -0.004); C = C + N * fuera[:, None]
    C = despegar(c, C, N, ancho, aire, cerrado); return barrido(mat, C, [(-0.004, -ancho / 2), (grosor, -ancho / 2 + min(0.003, ancho * 0.2)), (grosor, ancho / 2 - min(0.003, ancho * 0.2)), (-0.004, ancho / 2)], normal=N, cerrado=cerrado, tapas=False, seccerrada=False, ang=50).pintar(k), C, N


def cinto(c, mat, z, ancho=0.045, grosor=0.006, n=26, aire=0.004, inclina=0.0, k=1.0, **q):
    C, N = alrededor(c, z, n, aire=aire, inclina=inclina, **q); return barrido(mat, C, cinta(ancho, grosor), normal=N, cerrado=True, ang=50).pintar(k), C, N


def hebilla(mat, b, w=0.05, al=0.04, g=0.007):
    f = [(-w / 2, -al / 2), (w / 2, -al / 2), (w / 2, al / 2), (-w / 2, al / 2)]
    return [placa(mat, f, g, 0.0025, hundido=(0.006, 0.0035)).tr(b)]


def miembro(c, a, b, t, giro=(0, -1, 0)):
    # marco sobre un hueso (de a hacia b, en t): Z sube hacia a, Y mira adelante; y el contorno de ese tramo sin el resto del cuerpo
    A, B = c.H[a], c.H[b]; z = uni(A - B); m = base(z, giro, A + (B - A) * t); L = np.linalg.norm(B - A)
    def cont(z0, z1, aire=0.003, tope=0.13):
        q = (c.P - m[:3, 3]) @ m[:3, :3]; q = q[(q[:, 2] > z0) & (q[:, 2] < z1) & (np.hypot(q[:, 0], q[:, 1]) < tope)][:, :2]; return tenso(q, aire)
    return m, cont, L


def pua(mat, r=0.010, alto=0.03, seg=6):
    return [torno('Metal' if mat is None else mat, [(0, r * 1.25, 0), (0, r * 1.2, alto * 0.10), (0, r * 0.9, alto * 0.16), (0, r * 0.45, alto * 0.6), (0, 0, alto)], 0, seg, ang=55).pintar(lambda V: 0.70 + 0.30 * suave(0, alto, V[:, 2]))]


def en(piezas, *ms):
    return [p.copia().tr(m) for m in ms for p in piezas]


def frasco(liquido, r=0.022, alto=0.05, forma=0, vidrio='Vidrio'):
    # frasco de vidrio lleno con corcho, parado en Z
    perf = {0: [(0, r * 0.7, 0), (0, r, r * 0.5), (0, r, r * 1.1), (0, r * 0.45, alto * 0.72), (0, r * 0.42, alto * 0.9)], 1: [(0, r * 0.9, 0), (0, r, 0.004), (0, r * 0.45, alto * 0.70), (0, r * 0.42, alto * 0.9)], 2: [(0, r * 0.62, 0), (0, r * 0.66, 0.005), (0, r * 0.66, alto * 0.68), (0, r * 0.38, alto * 0.78), (0, r * 0.38, alto * 0.92)]}[forma]
    return [torno(liquido, [(0, 0, 0)] + perf, 0, 7, ang=60).pintar(lambda V: 0.55 + 0.45 * suave(0, alto * 0.7, V[:, 2])), cilindro('B', r * 0.52, alto * 0.22, 6, 0.002, tapa0=False).mover((0, 0, alto * 0.86))]


# ===========================================================================================================================
@acc('pecho_arnes', 'lenador', 'Spine2')
def _arnes(c):
    # tiradores de cuero con hebillas y argolla en la espalda
    out = []
    for s in (1, -1):
        q, C, N = correa(c, 'A', [(s * 0.075, -0.2, 1.205), (s * 0.085, -0.2, 1.33), (s * 0.095, -0.12, 1.47), (s * 0.090, 0.0, 1.56), (s * 0.075, 0.12, 1.49), (s * 0.028, 0.2, 1.38), (0, 0.2, 1.33)], 0.044, 0.008, 16); out.append(q.pintar(lambda V: 0.80 + 0.2 * suave(1.2, 1.4, V[:, 2])))
        out.append(puntadas('B', C[1:8] + N[1:8] * 0.0083, N[1:8], 0.012, 0.016, 0.0030)); b = pegar(c, s * 0.0815, 1.27, aire=0.012); out += hebilla('Metal', b, 0.058, 0.040, 0.006) + [caja('Metal', (0.005, 0.032, 0.005), 0.0015, (0, 0, 0.0055), sin=('-z',)).tr(b)]
    q, C, N = correa(c, 'A', [(math.cos(a) * 0.3, math.sin(a) * 0.3, 1.205) for a in np.radians(np.arange(0, 360, 45))], 0.044, 0.007, 22, cerrado=True, centro=(0, 0, 1.205)); out.append(q.pintar(0.85))
    b = pegar(c, 0, 1.335, 1, 0.010); out.append(cilindro('Metal', 0.028, 0.008, 9, 0.003, tapa0=False).tr(b)); out += hebilla('Metal', pegar(c, 0, 1.205, aire=0.012), 0.060, 0.054, 0.007)
    return out


@acc('espalda_hacha', 'lenador', 'Spine2')
def _hacha(c):
    # hacha de leñador cruzada en la espalda, con el filo pulido y el mango ergonómico
    q = []; t = np.linspace(-0.27, 0.25, 9); C = np.stack([0.010 * np.sin(t * 9), t, 0 * t], 1); e = np.column_stack([np.interp(t, (-0.27, -0.24, 0.1, 0.25), (0.018, 0.013, 0.013, 0.016)), np.interp(t, (-0.27, -0.24, -0.1, 0.25), (0.026, 0.018, 0.016, 0.019))])
    q.append(barrido('B', C, redonda(1.0, 6), normal=(0, 0, 1), esc=e, ang=70).pintar(lambda V: 0.70 + 0.30 * suave(-0.28, 0.1, V[:, 1])))
    q += [barrido('A', C[k:k + 3], redonda(1.0, 6), normal=(0, 0, 1), esc=e[k:k + 3] * 1.12, ang=60) for k in (1,)]
    hoja = [(-0.030, 0.165), (0.030, 0.170), (0.070, 0.150), (0.118, 0.105), (0.140, 0.165), (0.138, 0.235), (0.118, 0.280), (0.070, 0.238), (0.030, 0.228), (-0.030, 0.232), (-0.052, 0.225), (-0.052, 0.172)]
    for s in (1, -1):
        p = placa('Metal', hoja, 0.022, 0.006).deformar(lambda V: np.column_stack([V[:, 0], V[:, 1], V[:, 2] * np.interp(V[:, 0], (0.05, 0.14), (1, 0.12))])).pintar(lambda V: 0.62 + 0.38 * suave(0.085, 0.115, V[:, 0])); q.append(p if s > 0 else p.mover(esc=(1, 1, -1)))
    p = placa('A', [(-0.052, 0.176), (0.052, 0.176), (0.066, 0.160), (0.078, 0.200), (0.066, 0.238), (-0.052, 0.222)], 0.0235, 0.003); q += [p, p.copia().mover(esc=(1, 1, -1))]
    b = pegar(c, 0, 1.31, 1, 0.034, suaviza=0.8); g = matriz(rot=(0, 0, 38)); f = [caja('C', (0.060, 0.030, 0.020), 0.005, (0, y, 0.006)).tr(b @ g) for y in (-0.10, 0.10)]
    return [p.tr(b @ g) for p in q] + f


@acc('pecho_delantal', 'chef', 'Spine2')
def _delantal_pecho(c):
    # pechera cosida, con tira al cuello, broches, bolsillo con cucharas y una mancha
    n = 8; U = np.linspace(-1, 1, n); G = []
    for z, w in ((1.095, 0.140), (1.20, 0.138), (1.32, 0.112), (1.385, 0.092), (1.41, 0.088)):
        G.append([pegar(c, u * w, z, aire=0.010, suaviza=0.6)[:3, 3] for u in U])
    G = np.array(G); G[:, :, 1] = np.minimum(G[:, :, 1], (np.roll(G, 1, 1)[:, :, 1] + np.roll(G, -1, 1)[:, :, 1]) / 2 * (np.abs(U) < 0.95) + 9 * (np.abs(U) > 0.95)); p = rejilla('A', G, ang=80); out = [engrosar(p, 0.005).pintar(lambda V: 0.82 + 0.18 * suave(1.16, 1.36, V[:, 2]))]; out[0].K = np.clip(out[0].K * 1.12, 0, 1)
    bo = np.concatenate([G[:, 0], G[-1, 1:-1], G[::-1, -1]]); out.append(barrido('B', bo, [(0.0080, 0), (-0.004, 0.0085), (-0.004, -0.0085)], normal=(0, -1, 0.1), ang=80, tapas=False))
    for s in (1, -1):
        q, C, N = correa(c, 'B', [(s * 0.080, -0.2, 1.405), (s * 0.080, -0.13, 1.455), (s * 0.066, -0.10, 1.50)], 0.026, 0.005, 5, 0.004); out += [q, cilindro('Metal', 0.0105, 0.005, 7, 0.002, tapa0=False).tr(pegar(c, s * 0.078, 1.398, aire=0.010))]
    b = pegar(c, 0.045, 1.26, aire=0.010); out.append(caja('A', (0.075, 0.062, 0.010), 0.004, sin=('-z',)).tr(b)); out.append(caja('B', (0.079, 0.012, 0.013), 0.003, (0, 0.030, 0), sin=('-z',)).tr(b))
    for x, g, k in ((-0.018, 8, 'Metal'), (0.012, -10, 'C')):
        out += [tubo(k, [(x, 0, 0.004), (x + 0.001, 0.040, 0.006), (x - g * 0.0006, 0.070, 0.008)], 0.0036, 4, 4).tr(b), esfera(k, (x - g * 0.0007, 0.082, 0.009), (0.011, 0.017, 0.005), 7, 5).tr(b)]
    g = np.linspace(0, 2 * math.pi, 9, endpoint=False); rr = np.array([14, 8, 12, 7, 13, 8, 11, 7, 10]) * 0.0012; out.append(placa('D', np.column_stack([rr * np.cos(g), rr * np.sin(g)]), 0.0014, 0.0005).tr(pegar(c, -0.060, 1.235, aire=0.0068, suaviza=0.6)))
    return out


def cartera(c, lado_, arriba, abajo, z_ruedo=0.62, vuelo=0.035, mats=('A', 'B'), a0=-128, a1=20, picos=0.0, filas=5, n=10):
    # media falda de cuero o tela que va en el muslo de su lado: acompaña a la pierna. Rejilla apoyada sobre el muslo que se abre abajo
    A = np.radians(np.linspace(a0, a1, n)); o = c.H['UpperLegL']; G = []
    for k, z in enumerate(np.linspace(arriba, abajo, filas)):
        t = k / (filas - 1); ce = np.array([o[0] * (1 - 0.0 * t) + 0.018 * t, o[1], z]); P = []
        for a, u in zip(A, np.linspace(-1, 1, n)):
            d = np.array([math.cos(a), math.sin(a), 0]); q = c.rayo(ce + d * 0.4, -d, 0.4); rr = np.linalg.norm(q[0] - ce) if q else 0.10; rr = min(max(rr, 0.085), 0.15); P.append(rr)
        P = np.array(P); P = np.maximum(P, np.convolve(np.pad(P, 2, 'edge'), np.ones(5) / 5, 'valid')) + 0.006 + vuelo * t
        zz = z - (picos * np.abs(np.sin(np.linspace(0, math.pi * 3, n))) if k == filas - 1 else 0)
        G.append(np.stack([ce[0] + P * np.cos(A), ce[1] + P * np.sin(A), np.full(n, z) if np.isscalar(zz) else zz], 1))
    G = np.array(G)
    for k in range(1, filas):
        G[k, :, :2] = np.where(np.linalg.norm(G[k, :, :2] - o[:2], axis=1)[:, None] < np.linalg.norm(G[k - 1, :, :2] - o[:2], axis=1)[:, None], G[k - 1, :, :2], G[k, :, :2])
    p = engrosar(rejilla(mats[0], G[::-1], ang=80), 0.0055).pintar(lambda V: 0.84 + 0.16 * suave(arriba, abajo, V[:, 2])); bo = np.concatenate([G[:, 0], G[-1, 1:-1], G[::-1, -1]]); N = uni(bo - np.array([o[0], o[1], 0]) * (1, 1, 0) - bo * (0, 0, 1))
    return [p, barrido(mats[1], bo, [(0.0080, 0), (-0.004, 0.0085), (-0.004, -0.0085)], normal=N, ang=80)], G


@acc('muslo_delantal', 'chef', 'UpperLegL')
def _delantal_muslo(c):
    # la falda del delantal partida en dos: cada mitad va en su muslo
    der, G = cartera(c, 1, 0.985, 0.70, vuelo=0.030, a0=-125, a1=5)
    bol = lambda G: (G[2, 4] + G[2, 5]) / 2
    p = bol(G); d = uni((p - c.H['UpperLegL']) * (1, 1, 0)); b = base(d, (0, 0, 1), p + d * 0.002); q = [caja('A', (0.085, 0.085, 0.010), 0.004, sin=('-z',)).tr(b), caja('B', (0.089, 0.013, 0.013), 0.003, (0, 0.042, 0), sin=('-z',)).tr(b)]
    return {'L': der + q, 'R': [x.espejo() for x in der]}


@acc('cad_chef', 'chef', 'Hips')
def _cad_chef(c):
    # faja del delantal con moño atrás, repasador y cucharón colgado
    f, C, N = cinto(c, 'B', 1.035, 0.040, 0.006, 24, 0.006); out = [f]
    b = flanco(c, 90, 1.035, 0.010)
    for s in (-1, 1):
        out.append(barrido('B', [(0, 0, 0.004), (s * 0.030, 0.012, 0.012), (s * 0.062, 0.010, 0.010), (s * 0.070, 0.004, 0.004)], tela(1.0, 0.006), normal=(0, 0, 1), esc=np.column_stack([np.ones(4), [0.014, 0.030, 0.036, 0.022]]), ang=60).tr(b)); out.append(placa('B', [(0, 0), (s * 0.016, -0.004), (s * 0.044, -0.085), (s * 0.018, -0.090)][::s], 0.005, 0.0015, atras=True).tr(b))
    out.append(caja('B', (0.022, 0.030, 0.016), 0.005, (0, 0, 0.006)).tr(b))
    b = flanco(c, 18, 1.035, 0.010)                                 # repasador a cuadros doblado
    for w, L, z, k in ((0.070, 0.150, 0.002, 'A'), (0.056, 0.115, 0.009, 'A')):
        out.append(caja(k, (w, L, 0.008), 0.0035, (0, -L / 2 + 0.022, z)).tr(b)); out.append(caja('B', (w + 0.001, 0.012, 0.0092), 0.0035, (0, -L + 0.045, z)).tr(b))
    b = flanco(c, 172, 1.035, 0.014)                                # cucharón
    out += [tubo('Metal', [(0, 0.045, 0.004), (0, 0.055, 0.016), (0, 0.030, 0.022), (0, -0.05, 0.016), (0, -0.150, 0.014)], [0.004, 0.004, 0.005, 0.0045, 0.005], 5, 9).tr(b), torno('Metal', [(0, 0.012, -0.030), (0, 0.030, -0.018), (0, 0.038, 0.0), (0, 0.034, 0.0), (0, 0.022, -0.014), (0, 0, -0.020)], 0, 10, ang=60).mover((0, -0.170, 0.030), (62, 0, 0)).tr(b)]
    return out


@acc('pecho_caracoles', 'surfista', 'Spine2')
def _caracoles(c):
    # collar de caracolas con un diente grande al medio
    C, N = cuello(c, 'B', 1.535, 0.085, 0.02, n=22, aire=0.006); out = [barrido('B', C, redonda(0.0050, 4), normal=N, cerrado=True, ang=80)]; r = random.Random(2)
    for i in list(range(1, 8)) + list(range(15, 22)):
        t = uni(C[(i + 1) % 22] - C[i - 1]); b = base(N[i], np.cross(N[i], t), C[i] + N[i] * 0.004); e = r.uniform(0.85, 1.12)
        out.append(esfera('A' if i % 2 else 'D', (0, -0.006, 0), (0.0125 * e, 0.0175 * e, 0.0100), 6, 4).pintar(lambda V: 1 - 0.45 * bulto(V[:, 0], 0, 0.003) * (V[:, 2] > 0.004)).tr(b))
    out.append(cuerno('A', [C[0] + N[0] * 0.004, C[0] + N[0] * 0.012 + (0.004, 0, -0.026), C[0] + N[0] * 0.006 + (-0.008, 0, -0.052)], 0.015, 7, 5, 0.05, 0, 1.0, 0.75)); out.append(torno('C', [(0, 0.017, -0.004), (0, 0.018, 0.006), (0, 0.010, 0.010)], 0, 7).tr(base((0, 0, 1), (0, -1, 0), C[0] + N[0] * 0.004)))
    return out


@acc('espalda_tabla', 'surfista', 'Spine2')
def _tabla(c):
    # tabla corta cruzada en la espalda: panza curva, franjas, quillas y la correa
    t = np.linspace(-1, 1, 11); w = 0.098 * np.maximum(1 - np.abs(t) ** 2.6, 0) ** 0.55 * (1 - 0.10 * t); roc = 0.030 * np.abs(t) ** 3 + 0.0; y = t * 0.345; q = []
    sec = [(-0.012, -0.75), (0.0, -1.0), (0.011, -0.72), (0.015, 0), (0.011, 0.72), (0.0, 1.0), (-0.012, 0.75), (-0.014, 0)]
    G = np.array([[(b * max(wi, 0.002), yi, n * (0.35 + 0.65 * min(1, wi / 0.05)) - ri) for n, b in sec] for yi, wi, ri in zip(y, w, roc)]); p = rejilla('A', G, cu=True, ang=60); p = orientar(p, np.column_stack([0 * y, y, -roc])); q.append(p.pintar(lambda V: 0.80 + 0.2 * suave(-0.3, 0.2, V[:, 1])))
    cara = lambda x, yy: 0.0152 * np.interp(np.abs(x) / np.maximum(np.interp(yy, y, w), 0.01), (0, 0.72, 1), (1, 0.72, 0)) * (0.35 + 0.65 * np.minimum(1, np.interp(yy, y, w) / 0.05)) - np.interp(yy, y, roc) + 0.0006
    def franja(mat, x0, x1, ya, yb, n=8, corte=0.0):
        Y = np.linspace(ya, yb, n); g = []
        for x in np.linspace(x0, x1, 3):
            X = np.interp(Y, y, w) * x; yy = Y + corte * abs(x); g.append(np.column_stack([X, yy, cara(X, yy)]))
        r_ = rejilla(mat, np.array(g), ang=80); return r_ if r_.normales()[:, 2].mean() > 0 else r_.dar_vuelta()
    q += [franja('B', -0.10, 0.10, -0.35, 0.35), franja('D', 0.30, 0.52, -0.33, 0.30), franja('D', -0.52, -0.30, -0.33, 0.30), franja('B', -0.80, 0.80, 0.10, 0.17, 2)]
    for x, yy, al in ((0, -0.30, 0.045), (0.042, -0.24, 0.034), (-0.042, -0.24, 0.034)):
        for s in (1, -1):
            f = placa('C', [(0.020, 0), (0.020 - al * 0.2, al * 0.5), (-0.020 - al * 0.45, al), (-0.020 - al * 0.05, al * 0.3), (-0.016, 0)], 0.003, 0.001); f = f if s > 0 else f.mover(esc=(1, 1, -1)); q.append(f.tr(base((1, 0, 0), (0, 0, 1), (x, yy, 0.008)) @ np.diag([1.0, 1, 1, 1])))
    b = pegar(c, 0.01, 1.335, 1, 0.024, suaviza=0.9); g = matriz(rot=(0, 0, -24)); out = [p.tr(b @ g) for p in q]
    out.append(correa(c, 'C', [(0.13, 0.12, 1.20), (0.11, -0.05, 1.24), (0.05, -0.2, 1.31), (-0.05, -0.2, 1.42), (-0.100, -0.10, 1.51), (-0.09, 0.05, 1.555), (-0.07, 0.15, 1.47)], 0.030, 0.005, 14, 0.003)[0])
    return out


@acc('pierna_tobillera_R', 'surfista', 'LowerLegR')
def _tobillera(c):
    m, R, L = miembro(c, 'LowerLegR', 'FootR', 0.60); r = R(-0.02, 0.02, 0.004); C, N = anillo(m, r, 12); out = [barrido('A', C, [(0, -0.022), (0.008, -0.018), (0.008, 0.018), (0, 0.022)], normal=N, cerrado=True, ang=50), barrido('B', C + N * 0.006, cinta(0.012, 0.004, 0.001), normal=N, cerrado=True)]
    C, N = anillo(m, r, 2, 60, 62, sale=0.010); b = base(N[0], (0, 0, 1), C[0]); return out + [caja('C', (0.022, 0.030, 0.014), 0.004).tr(b), tubo('C', [(0, 0, 0.006), (0.010, -0.03, 0.020), (0.02, -0.075, 0.022), (0.0, -0.10, 0.012)], 0.0042, 5, 8).tr(b)]


def hombrera(c, mat, capas, a0=-95, a1=95, n=9, o=(-0.030, 0, -0.040), ang=60, k=(0.7, 1.0), grosor=0.006, mat2=None):
    # placa que envuelve el hombro: capas [(elevación, cuánto sale)] de abajo hacia arriba. Devuelve la placa, el ribete y en(a, e, sale)
    o = c.H['UpperArmL'] + np.array(o)
    def en_(a, e, sale=0.0):
        a, e = math.radians(a), math.radians(e); d = np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)]); q = c.rayo(o + d * 0.35, -d, 0.35); r = np.linalg.norm(q[0] - o) if q else 0.09; return o + d * (min(max(r, 0.05), 0.125) + sale), d
    A = np.linspace(a0, a1, n); G = np.array([[en_(a, e, s)[0] for a in A] for e, s in capas]); G[1:-1, 1:-1] = G[1:-1, 1:-1] * 0.5 + (G[1:-1, :-2] + G[1:-1, 2:]) * 0.25
    p = engrosar(rejilla(mat, G, ang=ang), grosor).pintar(lambda V: k[0] + (k[1] - k[0]) * suave(G[0, :, 2].min(), G[-1, :, 2].max(), V[:, 2])); out = [p]
    if mat2:
        out.append(barrido(mat2, G[0], [(0.0075, 0), (-0.003, 0.0085), (-0.003, -0.0085)], normal=uni(G[0] - o), ang=80, tapas=False))
    return out, en_


def dos(p):
    return {'L': p, 'R': [q.espejo() for q in p]}


def pulsera(c, mat, t, ancho, grosor=0.007, n=12, lado_='L', aire=0.003, a='LowerArm', b='Hand', conico=0.0):
    m, R, L = miembro(c, a + lado_, b + lado_, t); f = R(-ancho / 2, ancho / 2, aire); C, N = anillo(m, f, n)
    p = barrido(mat, C, [(0, -ancho / 2), (grosor, -ancho / 2 + 0.004), (grosor, ancho / 2 - 0.004), (0, ancho / 2)], normal=N, cerrado=True, ang=50)
    if conico:
        p.V += uni(p.V - m[:3, 3] - np.outer((p.V - m[:3, 3]) @ m[:3, 2], m[:3, 2])) * (conico * ((p.V - m[:3, 3]) @ m[:3, 2]) / ancho)[:, None]
    return p, m, f


# ---- punk
@acc('hombro_pinchos_L', 'punk', 'UpperArmL')
def _hombro_pinchos(c):
    out, e = hombrera(c, 'A', [(-8, 0.010), (18, 0.022), (44, 0.024), (68, 0.016)], n=8, mat2='Metal')
    for el, L in ((8, (-66, -22, 22, 66)), (40, (-50, 0, 50)), (66, (-20,))):
        for a in L:
            p, d = e(a, el, 0.018); out += [q.tr(base(d, (0, 0, 1), p)) for q in pua('Metal', 0.0125, 0.050, 5)]
    return out


@acc('cad_cadenas', 'punk', 'Hips')
def _cadenas(c):
    # cinto de tachas con dos cadenas de eslabones que cuelgan de un costado
    f, C, N = cinto(c, 'A', 1.005, 0.046, 0.007, 24, 0.005); out = [f]; n = len(C)
    for i in range(0, n, 3):
        out += [torno('Metal', [(0, 0.0125, 0), (0, 0, 0.012)], 0, 4, ang=10).tr(base(N[i], (0, 0, 1), C[i] + N[i] * 0.007))]
    out += hebilla('Metal', flanco(c, -90, 1.005, 0.011), 0.066, 0.058, 0.008)
    for a0, a1, caida in ((-60, 22, 0.070), (-48, 38, 0.135)):
        A = np.radians(np.linspace(a0, a1, 9)); R_ = max(np.linalg.norm((flanco(c, math.degrees(a), z)[:3, 3] - (0, -0.01, 0))[:2]) for a in A[::2] for z in (0.99, 0.94)) - 0.004; u = np.linspace(0, 1, 9); R_ = R_ + 0.012 * np.sin(math.pi * u)
        P = np.stack([R_ * np.cos(A), -0.01 + R_ * np.sin(A), 0.985 - caida * 4 * u * (1 - u)], 1); out += cadena('Metal', P, np.stack([np.cos(A), np.sin(A), 0 * A], 1), 0.052, 0.028, 0.0054, 5, 3, 0.80)
    return out


@acc('antebrazo_pinchos', 'punk', 'LowerArmL')
def _antebrazo_pinchos(c):
    p, m, f = pulsera(c, 'A', 0.62, 0.060, 0.007, 11); out = [p.pintar(0.9)]; C, N = anillo(m, f, 7, sale=0.006)
    for x, n in zip(C, N):
        out += [q.tr(base(n, (0, 0, 1), x)) for q in pua('Metal', 0.0105, 0.034, 5)]
    return dos(out)


# ---- bombera
@acc('espalda_oxigeno', 'bombero', 'Spine2', tope=900)
def _oxigeno(c):
    # equipo de aire: dos tubos a los lados de la trenza, soporte, válvulas y arnés con manómetro
    out = []; b = pegar(c, 0, 1.30, 1, 0.0, suaviza=1.0); y = b[1, 3]
    for s in (1, -1):
        t = torno('A', [(0, 0, -0.150), (0, 0.030, -0.146), (0, 0.047, -0.125), (0, 0.049, 0.100), (0, 0.040, 0.130), (0, 0.018, 0.145)], 0, 8, ang=60).mover((s * 0.082, y + 0.054, 1.295)); out.append(t.pintar(lambda V: 0.78 + 0.22 * suave(1.15, 1.40, V[:, 2])))
        for z in (1.215, 1.355):
            out.append(torno('C', [(0, 0.0495, -0.011), (0, 0.055, 0), (0, 0.0495, 0.011)], 0, 8, ang=50).mover((s * 0.082, y + 0.054, z)))
        out.append(torno('D', [(0, 0.0500, -0.010), (0, 0.0512, 0), (0, 0.0500, 0.010)], 0, 8, ang=50).mover((s * 0.082, y + 0.054, 1.285)))
        out += [cilindro('Metal', 0.016, 0.030, 6, 0.003, tapa0=False).mover((s * 0.082, y + 0.054, 1.437)), aro('Metal', 0.019, 0.005, 7, 3, (s * 0.082, y + 0.054, 1.476))]
        q, C, N = correa(c, 'C', [(s * 0.10, 0.12, 1.42), (s * 0.095, 0.02, 1.54), (s * 0.095, -0.1, 1.47), (s * 0.095, -0.2, 1.36), (s * 0.115, -0.15, 1.25), (s * 0.15, -0.02, 1.19)], 0.038, 0.007, 10, 0.003); out.append(q); out.append(barrido('D', C + N * 0.0073, cinta(0.010, 0.0012, 0.0005), normal=N, tapas=False, ang=80))
    out += [caja('C', (0.120, 0.022, 0.050), 0.006, (0, y + 0.006, 1.215)), caja('C', (0.120, 0.022, 0.050), 0.006, (0, y + 0.006, 1.355))]
    b = pegar(c, 0.095, 1.335, aire=0.012); out += [cilindro('Metal', 0.024, 0.014, 9, 0.003, tapa0=False).tr(b), cilindro('Ojo', 0.018, 0.0150, 8, tapa0=False).tr(b), placa('D', [(-0.0025, -0.004), (0.0025, -0.004), (0.0008, 0.013), (-0.0008, 0.013)], 0.0165, 0.0003).tr(b @ matriz(rot=(0, 0, -40)))]
    return out


@acc('cad_manguera', 'bombero', 'Hips')
def _manguera(c):
    # rollo de manguera con lanza de bronce, y una hachuela del otro lado
    b = flanco(c, 8, 0.965, 0.034); A = np.linspace(0, 2 * math.pi * 2.6, 34); R_ = 0.044 + 0.0125 * A / 6.283; C = np.stack([R_ * np.cos(A), R_ * np.sin(A), 0.004 * np.sin(A * 0.5)], 1)
    out = [barrido('D', C, redonda(0.0135, 4, 1.5), normal=(0, 0, 1), ang=80, esc=np.interp(np.arange(34), (0, 33), (0.9, 1.0))).pintar(lambda V: 0.72 + 0.28 * suave(0.0, 0.016, V[:, 2])).tr(b)]
    p = C[-1]; t = uni(C[-1] - C[-2]); m = np.eye(4); m[:3, 2] = t; m[:3, 0] = (0, 0, 1); m[:3, 1] = np.cross(t, (0, 0, 1)); m[:3, 3] = p
    out.append(torno('Metal', [(0, 0.017, -0.004), (0, 0.018, 0.012), (0, 0.012, 0.018), (0, 0.010, 0.050), (0, 0.015, 0.060), (0, 0.010, 0.060)], 0, 7, ang=45).tr(b @ m))
    out += [caja('C', (0.024, 0.190, 0.007), 0.002, (0, 0.012, 0.020)).tr(b), caja('C', (0.024, 0.010, 0.030), 0.002, (0, 0.100, 0.006)).tr(b)]
    b = flanco(c, 176, 0.990, 0.014) @ matriz(rot=(0, 0, 8)); out += [barrido('B', [(0, 0.060, 0), (0.003, -0.05, 0), (-0.004, -0.170, 0)], redonda(1.0, 5), esc=[0.011, 0.010, 0.013], ang=70).tr(b)]
    for s in (1, -1):
        out.append(placa('Metal', [(-0.014, 0.022), (0.026, 0.022), (0.062, 0.004), (0.066, 0.074), (0.026, 0.056), (-0.014, 0.056), (-0.060, 0.040)], 0.010, 0.003).mover(esc=(1, 1, s)).tr(b))
    return out + [caja('C', (0.040, 0.030, 0.030), 0.004, (0, -0.012, -0.002)).tr(b)]


# ---- vaquero
def bandolera(c, mat, s=1, ancho=0.05, grosor=0.008, n=26, z0=1.12, aire=0.004):
    # correa cruzada: del hombro de un lado (s = 1 su izquierda) a la cadera del otro, dando toda la vuelta
    P = [(s * 0.105, 0.0, 1.57), (s * 0.075, -0.14, 1.46), (0.0, -0.22, 1.33), (-s * 0.09, -0.2, 1.21), (-s * 0.17, -0.02, z0), (-s * 0.10, 0.17, 1.19), (0.0, 0.2, 1.32), (s * 0.08, 0.14, 1.48)]
    return correa(c, mat, P, ancho, grosor, n, aire, cerrado=True, centro=(0, 0, 1.30))


@acc('pecho_canana', 'vaquero', 'Spine2')
def _canana(c):
    # canana con balas y estrella de comisario
    q, C, N = bandolera(c, 'B', 1, 0.052, 0.008, 26); out = [q]; fr = [i for i in range(26) if N[i][1] < -0.35 and C[i][2] < 1.50]; T = tangentes(C, True)
    for i in fr:
        for f in (0.0, 0.5):
            j = (i + 1) % 26; p = C[i] * (1 - f) + C[j] * f; n = uni(N[i] * (1 - f) + N[j] * f); b = base(n, np.cross(n, T[i]), p + n * 0.0125)
            out.append(torno('Metal', [(0, 0.0072, -0.020), (0, 0.0072, 0.010), (0, 0, 0.026)], 0, 5, ang=70).mover(rot=(-90, 0, 0)).tr(b))
    out.append(barrido('C', C[fr] + N[fr] * 0.012, cinta(0.018, 0.0085, 0.003), normal=N[fr], tapas=False, ang=50))
    b = pegar(c, -0.112, 1.405, aire=0.008); est = [((0.040 if k % 2 == 0 else 0.018) * math.sin(k * math.pi / 5), (0.040 if k % 2 == 0 else 0.018) * math.cos(k * math.pi / 5)) for k in range(10)]
    P = [(x, y, 0.002) for x, y in est] + [(0, 0, 0.011)]; out.append(Pieza(P, [(10, (k + 1) % 10, k) for k in range(10)], 'Metal', 8).tr(b)); out += [domo('Metal', 0.0055, 0.005, 5).mover((*est[k], 0.001)).tr(b) for k in range(0, 10, 2)]
    return out


@acc('cad_vaquero', 'vaquero', 'Hips')
def _cad_vaquero(c):
    # cinto caído por arriba del tapado, hebilla grande, cartuchera con revólver y lazo
    f, C, N = cinto(c, 'B', 1.015, 0.050, 0.008, 24, 0.006, inclina=0.010); out = [f]
    b = flanco(c, -90, 1.005, 0.014); o = marco_oval(10, 0.046, 0.034); out += [placa('Metal', o, 0.010, 0.004, hundido=(0.006, 0.003)).tr(b), gema('D', 0.012, 0.006, 6).mover((0, 0, 0.007)).tr(b)]
    b = flanco(c, 184, 0.985, 0.016) @ matriz(rot=(0, 0, -6)); out.append(caja('A', (0.078, 0.165, 0.040), 0.012, (0, -0.070, 0.012), fina=(1, 1)).deformar(lambda V: np.column_stack([V[:, 0] * np.interp(V[:, 1], (-0.15, 0.0), (0.62, 1.0)), V[:, 1], V[:, 2]])).tr(b))
    out += [barrido('C', [(0, 0.012, 0.016), (-0.012, 0.050, 0.018), (-0.038, 0.080, 0.018)], redonda(1.0, 5), esc=[0.013, 0.015, 0.017], ang=60).tr(b), caja('Metal', (0.034, 0.034, 0.026), 0.006, (0.002, 0.022, 0.016)).tr(b), caja('B', (0.084, 0.018, 0.047), 0.005, (0, -0.045, 0.012)).tr(b)]
    b = flanco(c, 0, 0.930, 0.022)                                # lazo
    for R_, z, g in ((0.066, 0.0, 0), (0.062, 0.018, 25)):
        out.append(aro('D', R_, 0.0100, 11, 4, (0, 0, z), (0, 0, g), (0.92, 1.12, 1)).pintar(lambda V: 0.78 + 0.22 * (np.arange(len(V)) % 2)).tr(b))
    return out + [caja('B', (0.022, 0.050, 0.046), 0.005, (0, 0.074, 0.010)).tr(b)]


# ---- exploradora
@acc('pecho_brujula', 'explorador', 'Spine2')
def _brujula(c):
    # correa cruzada con brújula, y un prismático colgado
    q, C, N = bandolera(c, 'B', 1, 0.042, 0.007, 24); out = [q]; b = pegar(c, 0.062, 1.405, aire=0.013)
    out += [torno('Metal', [(0, 0.031, 0), (0, 0.034, 0.005), (0, 0.032, 0.012), (0, 0.027, 0.013)], 0, 10, ang=50).tr(b), cilindro('D', 0.027, 0.010, 10, tapa0=False).tr(b), aro('Metal', 0.010, 0.0028, 6, 3, (0, 0.041, 0.005)).tr(b)]
    for s, k in ((1, 'C'), (-1, 'Ojo')):
        out.append(Pieza([(-0.0055, 0, 0.0108), (0.0055, 0, 0.0108), (0, s * 0.021, 0.0112), (0, 0, 0.0145)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)] if s > 0 else [(1, 0, 3), (0, 2, 3), (2, 1, 3)], k, 8).tr(b @ matriz(rot=(0, 0, 32))))
    b = pegar(c, 0, 1.235, aire=0.032, suaviza=0.8) @ matriz(esc=1.28)
    for s in (1, -1):
        out += [torno('C', [(0, 0.017, -0.040), (0, 0.020, -0.034), (0, 0.018, 0.0), (0, 0.027, 0.018), (0, 0.027, 0.044), (0, 0.023, 0.046)], 0, 9, ang=45).mover((s * 0.029, 0, 0), (90, 0, 0)).tr(b), cilindro('Vidrio', 0.023, 0.044, 8, tapa0=False).mover((s * 0.029, 0, 0), (90, 0, 0)).tr(b)]
        p0 = (b @ np.array([s * 0.045, 0.030, 0.0, 1]))[:3]; out.append(correa(c, 'B', [p0, (s * 0.075, -0.2, 1.36), (s * 0.080, -0.12, 1.48)], 0.013, 0.004, 6, 0.012)[0])
    return out + [caja('Metal', (0.030, 0.034, 0.018), 0.004).tr(b)]


@acc('cad_rinonera', 'explorador', 'Hips')
def _rinonera(c):
    # riñonera con cierre y cantimplora
    f, C, N = cinto(c, 'B', 0.995, 0.036, 0.007, 24, 0.005); out = [f]; b = flanco(c, -62, 0.985, 0.032); q = caja('A', (0.135, 0.092, 0.060), 0.016, panza=0.006).tr(b); out.append(q.pintar(lambda V: 0.72 + 0.28 * suave(0.94, 1.02, V[:, 2])))
    out += [caja('B', (0.139, 0.040, 0.064), 0.014, (0, 0.030, 0.002)).tr(b), caja('Metal', (0.020, 0.026, 0.008), 0.003, (0, 0.006, 0.036)).tr(b), caja('B', (0.022, 0.030, 0.010), 0.003, (0.0, -0.016, 0.031)).tr(b)]
    b = flanco(c, 10, 0.935, 0.032); out += [torno('C', [(0, 0, -0.028), (0, 0.040, -0.026), (0, 0.055, -0.012), (0, 0.055, 0.012), (0, 0.040, 0.026), (0, 0, 0.028)], 0, 10, ang=60).tr(b), cilindro('Metal', 0.013, 0.026, 7, 0.003).mover((0, 0.050, 0), (-90, 0, 0)).tr(b), caja('B', (0.020, 0.150, 0.062), 0.006, (0, 0.022, -0.002)).tr(b)]
    return out


@acc('lumbar_rollo', 'explorador', 'Hips')
def _rollo(c):
    # bolsa de dormir enrollada en la cintura, con las dos correas y un mapa
    b = pegar(c, 0, 1.075, 1, 0.050, suaviza=1.0); X = np.linspace(-0.165, 0.165, 7); g = 1 - 0.10 * (np.abs(np.abs(X) - 0.11) < 0.02); out = [barrido('A', np.stack([X, 0 * X, 0 * X], 1), redonda(1.0, 10), normal=(0, 0, 1), esc=0.054 * g, tapas=False, ang=70).pintar(lambda V: 0.72 + 0.28 * suave(-0.05, 0.03, V[:, 1]))]
    for s in (1, -1):
        a = np.linspace(0, 2 * math.pi * 1.9, 14); R_ = 0.052 - 0.0036 * a; e = np.stack([np.full(14, s * 0.166), R_ * np.cos(a), R_ * np.sin(a)], 1)
        out += [torno('C', [(0, 0.054, 0), (0, 0.030, 0.003), (0, 0, 0.004)], 0, 10, ang=80).tr(base((s, 0, 0), (0, 1, 0), (s * 0.165, 0, 0))), barrido('A', e, [(-0.0035, 0), (0, 0.004), (0.0035, 0)] if s > 0 else [(0.0035, 0), (0, 0.004), (-0.0035, 0)], normal=np.stack([0 * a, np.cos(a), np.sin(a)], 1), seccerrada=False, ang=70).pintar(0.75)]
        out += [torno('B', [(0, 0.052, -0.013), (0, 0.058, -0.010), (0, 0.058, 0.010), (0, 0.052, 0.013)], 0, 10, ang=50).tr(base((1, 0, 0), (0, 1, 0), (s * 0.110, 0, 0))), caja('Metal', (0.024, 0.026, 0.008), 0.002, (s * 0.110, 0, 0.060))]
    out = [p.tr(b) for p in out]; out += [cilindro('D', 0.016, 0.30, 8, 0.003).tr(b @ matriz((-0.150, 0.056, 0.022), (0, 90, 0)))]
    return out


# ---- buzo
@acc('pecho_buzo', 'buzo', 'Spine2')
def _pecho_buzo(c):
    # plomo de buzo colgado del peto, manguera que baja del casco y manómetro
    out = []; b = pegar(c, 0, 1.335, aire=0.016, suaviza=0.8); cor = [(0, -0.062), (0.045, -0.012), (0.055, 0.022), (0.040, 0.046), (0.018, 0.044), (0, 0.030), (-0.018, 0.044), (-0.040, 0.046), (-0.055, 0.022), (-0.045, -0.012)]
    out += [placa('C', cor, 0.026, 0.009).pintar(lambda V: 0.8 + 0.2 * suave(-0.05, 0.03, V[:, 1])).tr(b), placa('B', recortar(cor[::1], 0.014), 0.029, 0.002).tr(b)] + [tubo('B', [(s * 0.036, 0.040, 0.012), (s * 0.055, 0.085, 0.010), (s * 0.070, 0.130, 0.000)], 0.0055, 4, 5).tr(b) for s in (1, -1)]
    for s in (1, -1):
        q, C, N = correa(c, 'A', [(s * 0.12, 0.1, 1.45), (s * 0.115, 0.0, 1.56), (s * 0.110, -0.12, 1.46), (s * 0.105, -0.2, 1.34), (s * 0.13, -0.16, 1.22), (s * 0.18, 0.0, 1.17), (s * 0.11, 0.15, 1.25), (0, 0.2, 1.33), (-s * 0.07, 0.17, 1.41), (-s * 0.11, 0.08, 1.52)], 0.044, 0.008, 18); out.append(q); out += hebilla('B', pegar(c, s * 0.108, 1.375, aire=0.014), 0.060, 0.044, 0.006)
    P, N = c.apoyar(curva([(-0.12, 0.05, 1.53), (-0.165, -0.08, 1.45), (-0.115, -0.2, 1.30), (-0.05, -0.2, 1.215), (0.03, -0.2, 1.195)], 12), uni(np.array([(-0.8, 0.0, 0.6)] * 2 + [(-0.8, -0.6, 0.2)] * 3 + [(-0.2, -1, 0)] * 7)), 0.018); P[1:-1] = (P[:-2] + P[1:-1] * 2 + P[2:]) / 4
    out.append(tubo('D', P, 0.0135 * (1 + 0.14 * (np.arange(12) % 2)), 6, 0)); b = base(N[-1], (0, 0, 1), P[-1]); out += [cilindro('B', 0.034, 0.020, 10, 0.005).tr(b), cilindro('Ojo', 0.024, 0.0215, 9, tapa0=False).tr(b), placa('A', [(-0.003, -0.006), (0.003, -0.006), (0, 0.019)], 0.023, 0.0004).tr(b @ matriz(rot=(0, 0, 50)))]
    return out


@acc('cad_plomos', 'buzo', 'Hips')
def _plomos(c):
    f, C, N = cinto(c, 'A', 1.010, 0.050, 0.007, 24, 0.006); out = [f]; out += hebilla('B', flanco(c, -90, 1.010, 0.012), 0.068, 0.062, 0.010)
    for a in (-52, -24, 6, 45, 90, 135, 174, 204, 232):
        out.append(caja('C', (0.052, 0.066, 0.030), 0.009, (0, 0, 0.004), sin=('-z',)).pintar(lambda V: 0.78 + 0.22 * suave(-0.03, 0.03, V[:, 1])).tr(flanco(c, a, 1.010, 0.014)))
    return out


@acc('pierna_cuchillo_R', 'buzo', 'LowerLegR')
def _cuchillo(c):
    m, R, L = miembro(c, 'LowerLegR', 'FootR', 0.42); out = []; ang = 190
    for z in (-0.045, 0.045):
        C, N = anillo(m @ matriz((0, 0, z)), R(z - 0.015, z + 0.015, 0.004), 12); out.append(barrido('A', C, cinta(0.022, 0.006, 0.002), normal=N, cerrado=True))
    C, N = anillo(m, R(-0.05, 0.05, 0.006), 2, ang, ang + 2); b = base(N[0], m[:3, 2], C[0] + N[0] * 0.008)
    return out + [placa('C', [(-0.017, 0.060), (-0.015, -0.080), (0, -0.105), (0.015, -0.080), (0.017, 0.060)], 0.018, 0.005).tr(b), caja('B', (0.052, 0.012, 0.022), 0.004, (0, 0.066, 0.008)).tr(b), tubo('A', [(0, 0.070, 0.008), (0, 0.100, 0.008), (0, 0.135, 0.008)], [0.012, 0.0105, 0.013], 6, 5).tr(b), domo('B', 0.014, 0.010, 6).tr(b @ matriz((0, 0.134, 0.008), (-90, 0, 0)))]


# ---- maga
def monio(mat, mat2, w=0.075, al=0.032, g=0.018):
    # moño gordo de raso: dos lazos con pliegue y el nudo (mira a +Z)
    out = []
    for s in (-1, 1):
        q = barrido(mat, [(s * 0.004, 0, g * 0.45), (s * w * 0.35, 0.002, g * 0.8), (s * w * 0.78, 0.003, g * 0.85), (s * w, 0.002, g * 0.5)], [(0.9, -0.6), (0.45, 0), (0.9, 0.6), (0, 1), (-0.6, 0), (0, -1)], normal=(0, 0, 1), esc=np.array([[g * 0.35, al * 0.32], [g * 0.65, al * 0.75], [g * 0.65, al * 1.05], [g * 0.30, al * 0.95]]), ang=50)
        out.append(q.pintar(lambda V: 0.55 + 0.45 * suave(0.006, w * 0.5, np.abs(V[:, 0]))))
    return out + [caja(mat2, (0.024, al * 1.05, g * 1.2), 0.006, (0, 0, g * 0.65), sin=('-z',))]


@acc('pecho_monio', 'mago', 'Spine2')
def _monio(c):
    # moño grande con broche de luna y dos colas
    b = pegar(c, 0, 1.455, aire=0.010, suaviza=0.8); out = [placa('B', [(s * 0.004, 0), (s * 0.024, -0.004), (s * 0.064, -0.105), (s * 0.042, -0.092), (s * 0.026, -0.112)][::s], 0.006, 0.002, atras=True).pintar(lambda V: 0.72 + 0.28 * suave(0, -0.08, V[:, 1])).tr(b) for s in (1, -1)]
    return out + [p.tr(b) for p in monio('A', 'B', 0.092, 0.046, 0.026)] + [gema('D', 0.013, 0.009, 7).mover((0, 0, 0.030)).tr(b), cilindro('B', 0.017, 0.0035, 8, 0.001, tapa0=False).mover((0, 0, 0.0300)).tr(b)]


@acc('cad_pociones', 'mago', 'Hips', tope=900)
def _pociones(c):
    # cinto con frascos de colores, un mazo de cartas y la varita
    f, C, N = cinto(c, 'A', 1.050, 0.042, 0.007, 22, 0.005, inclina=0.012); out = [f]; out += hebilla('Metal', flanco(c, -90, 1.040, 0.012), 0.060, 0.054, 0.008)
    for a, mat, r, al, fo in ((-55, 'C', 0.029, 0.082, 0), (-30, 'D', 0.024, 0.090, 2), (-4, 'Luz', 0.028, 0.075, 1), (222, 'Luz', 0.030, 0.085, 0)):
        b = flanco(c, a, 1.000, 0.026 + 0.004); q = matriz(b[:3, 3] + np.array([0, 0, -0.075])); out += [p.tr(q) for p in frasco(mat, r, al, fo)]; out.append(caja('A', (0.024, 0.075, 0.010), 0.003).tr(flanco(c, a, 1.030, 0.010)))
    b = flanco(c, 188, 0.985, 0.022); out += [caja('A', (0.062, 0.070, 0.036), 0.006, (0, -0.012, 0)).tr(b), caja('Ojo', (0.050, 0.070, 0.024), 0.002, (0, 0.012, 0)).tr(b), placa('D', [(0, -0.020), (0.012, -0.006), (0, 0.008), (-0.012, -0.006)], 0.0195, 0.0008).tr(b)]
    out.append(tubo('B', [b[:3, 3] + np.array(p) for p in ((-0.012, -0.055, 0.075), (-0.012, -0.055, -0.150))], [0.0075, 0.0055], 5, 2)); out.append(tubo('Ojo', [b[:3, 3] + np.array(p) for p in ((-0.012, -0.055, 0.075), (-0.012, -0.055, 0.105))], 0.0085, 5, 2))
    return out


# ---- astronauta
@acc('pecho_consola', 'astronauta', 'Spine2')
def _consola(c):
    # consola de vida: pantalla con pulso, perillas, luces y dos mangueras al cuello
    b = pegar(c, 0, 1.335, aire=0.016, suaviza=1.0); out = [caja('A', (0.165, 0.112, 0.050), 0.012, sin=('-z',)).pintar(lambda V: 0.84 + 0.16 * suave(-0.05, 0.04, V[:, 1])).tr(b), caja('B', (0.169, 0.018, 0.053), 0.007, (0, 0.047, 0), sin=('-z',)).tr(b)]
    out += [placa('C', [(-0.070, -0.040), (0.018, -0.040), (0.018, 0.028), (-0.070, 0.028)], 0.030, 0.003, hundido=(0.004, 0.003)).tr(b)]
    p = np.array([(-0.062, -0.006), (-0.044, -0.006), (-0.036, 0.018), (-0.026, -0.028), (-0.018, 0.004), (-0.012, -0.006), (0.010, -0.006)]); out.append(barrido('Luz', np.column_stack([p, np.full(7, 0.0278)]), [(0, -0.0022), (0, 0.0022)], normal=(0, 0, 1), seccerrada=False, tapas=False)); out[-1] = out[-1] if out[-1].normales()[:, 2].mean() > 0 else out[-1].dar_vuelta(); out[-1].tr(b)
    for y, m in ((0.016, 'B'), (-0.022, 'Metal')):
        out.append(torno(m, [(0, 0.015, 0.024), (0, 0.0135, 0.036), (0, 0.010, 0.038), (0, 0, 0.037)], 0, 8, ang=45).mover((0.050, y, 0)).tr(b))
    for s in (1, -1):
        p0 = (b @ np.array([s * 0.060, -0.055, 0.0, 1]))[:3]; P = [p0, p0 + (s * 0.022, -0.010, -0.052), p0 + (s * 0.075, 0.030, -0.045), p0 + (s * 0.112, 0.085, -0.010)]; C = curva(P, 11); out += [barrido('C', C, redonda(1.0, 6), esc=0.0125 * (1 + 0.16 * (np.arange(11) % 2)), ang=80, tapas=False), cilindro('B', 0.018, 0.014, 7, 0.003).tr(base((0, 0, -1), (0, -1, 0), p0 + (0, 0, 0.004)))]
    return out


@acc('espalda_vital', 'astronauta', 'Spine2', tope=900)
def _vital(c):
    # mochilita de soporte vital, para cuando no lleva otra puesta
    b = pegar(c, 0, 1.325, 1, 0.050, suaviza=1.0); out = [caja('A', (0.250, 0.330, 0.105), 0.030, panza=0.010).pintar(lambda V: 0.78 + 0.22 * suave(-0.15, 0.1, V[:, 1])).tr(b), caja('B', (0.256, 0.030, 0.111), 0.024, (0, 0.085, 0)).tr(b), placa('C', [(-0.055, -0.040), (0.055, -0.040), (0.055, 0.050), (-0.055, 0.050)], 0.070, 0.004, hundido=(0.006, 0.005)).tr(b)]
    out += [caja('Luz', (0.080, 0.006, 0.006), 0.001, (0, y, 0.066)).tr(b) for y in (-0.018, 0.005, 0.028)]
    for s in (1, -1):
        out += [torno('Metal', [(0, 0, -0.130), (0, 0.030, -0.122), (0, 0.036, -0.10), (0, 0.036, 0.075), (0, 0.022, 0.100), (0, 0, 0.102)], 0, 9, ang=60).mover((s * 0.140, 0, 0.010), (-90, 0, 0)).tr(b), torno('C', [(0, 0.024, 0.0), (0, 0.040, -0.050), (0, 0.034, -0.050), (0, 0.014, -0.006)], 0, 9, ang=50).mover((s * 0.070, -0.165, 0), (-90, 0, 0)).tr(b), torno('Luz', [(0, 0, -0.018), (0, 0.030, -0.036)], 0, 8).dar_vuelta().mover((s * 0.070, -0.165, 0), (-90, 0, 0)).tr(b)]
        out.append(torno('B', [(0, 0.0365, -0.010), (0, 0.040, 0), (0, 0.0365, 0.010)], 0, 9, ang=80).mover((s * 0.140, -0.02, 0.010), (-90, 0, 0)).tr(b))
    return out


@acc('antebrazo_panel_L', 'astronauta', 'LowerArmL')
def _panel(c):
    p, m, f = pulsera(c, 'B', 0.58, 0.090, 0.008, 12); C, N = anillo(m, f, 2, -40, -38, sale=0.012); b = base(N[0], m[:3, 2], C[0]); return [p, caja('A', (0.070, 0.082, 0.020), 0.007, sin=('-z',)).tr(b), placa('C', [(-0.026, -0.030), (0.026, -0.030), (0.026, 0.014), (-0.026, 0.014)], 0.0130, 0.0015).tr(b), placa('Luz', [(-0.021, -0.025), (0.016, -0.025), (-0.021, 0.009)], 0.0140, 0.0004).tr(b)] + [domo('Luz' if x else 'B', 0.0065, 0.004, 6).mover((x * 0.020, 0.026, 0.010)).tr(b) for x in (-1, 0, 1)]


# ---- DJ
def colgante(c, mat, z, caida, ancho=0.028, r=0.0048, seg=6, aire=0.006, **k):
    # cadena gruesa alrededor del cuello; devuelve las piezas y el marco de donde cuelga la medalla
    C, N = cuello(c, mat, z, caida, ancho, aire=aire, n=30, **k); D = np.roll(C, -15, 0); E = np.roll(N, -15, 0); D, E = np.vstack([D, D[:1]]), np.vstack([E, E[:1]]); return cadena(mat, D, E, ancho * 1.55, ancho, r, seg, 3, 0.80), base(uni(N[0] * (1, 1, 0.3)), (0, 0, 1), C[0] + N[0] * 0.004)


@acc('pecho_cadena', 'dj', 'Spine2', tope=900)
def _cadena_dj(c):
    # cadenón con un disco que brilla
    out, b = colgante(c, 'Metal', 1.525, 0.105, 0.043, 0.0066); b = b @ matriz((0, -0.050, 0.006))
    return out + [aro('Metal', 0.011, 0.0035, 7, 3, (0, 0.048, 0)).tr(b), torno('C', [(0, 0.050, 0), (0, 0.054, 0.005), (0, 0.050, 0.010), (0, 0.044, 0.008), (0, 0.038, 0.010), (0, 0.031, 0.008), (0, 0.022, 0.010)], 0, 14, ang=35).tr(b), torno('Luz', [(0, 0.021, 0.0095), (0, 0.019, 0.013), (0, 0.006, 0.013)], 0, 10, ang=50).tr(b), torno('Metal', [(0, 0.052, 0.002), (0, 0.058, 0.004), (0, 0.052, 0.009)], 0, 14, ang=60).tr(b)]


@acc('antebrazo_luz', 'dj', 'LowerArmL')
def _luz(c):
    out = []
    for t, m_ in ((0.44, 'Luz'), (0.58, 'D'), (0.72, 'Luz')):
        m, R, L = miembro(c, 'LowerArmL', 'HandL', t); C, N = anillo(m, R(-0.032, 0.032, 0.007), 12); out.append(barrido(m_, C, [(-0.004, -0.013), (0.009, -0.007), (0.009, 0.007), (-0.004, 0.013)], normal=N, cerrado=True, ang=80))
    return dos(out)


# ---- momia
@acc('pecho_usej', 'momia', 'Spine2')
def _usej(c):
    # collar ancho de faraón: tres vueltas de cuentas sobre una pechera de oro, con un escarabajo
    n = 22; A = np.radians(np.linspace(-90, 270, n, endpoint=False)); fr = np.maximum(-np.sin(A), 0); G = []
    for r_, z in ((0.075, 1.540), (0.105, 1.515), (0.138, 1.480), (0.168, 1.440)):
        G.append(np.stack([r_ * np.cos(A) * 1.06, 0.004 + r_ * np.sin(A) * 0.95, z - 0.030 * fr * (r_ / 0.1)], 1))
    D = lambda P: uni(np.stack([P[:, 0], P[:, 1], np.full(len(P), 0.10)], 1)); G = [c.apoyar(g, D(g), 0.009, 0.2, 0.15)[0] for g in G]
    for _ in range(2):
        G = [(np.roll(g, 1, 0) + 2 * g + np.roll(g, -1, 0)) / 4 for g in G]
    nn = lambda g: uni(np.stack([g[:, 0], g[:, 1], np.full(len(g), 0.13)], 1)); G = [despegar(c, g, nn(g), 0.02, 0.006, True) for g in G]
    p = engrosar(rejilla('Metal', np.array(G)[::-1], cu=True, ang=60), 0.006); out = [p.pintar(lambda V: 0.78 + 0.22 * suave(1.38, 1.5, V[:, 2]))]
    for (i, j), m in zip(((0, 1), (1, 2), (2, 3)), ('D', 'A', 'D')):
        for k in range(n):
            q = [G[i][k] * 0.86 + G[j][k] * 0.14, G[i][(k + 1) % n] * 0.86 + G[j][(k + 1) % n] * 0.14, G[i][(k + 1) % n] * 0.16 + G[j][(k + 1) % n] * 0.84, G[i][k] * 0.16 + G[j][k] * 0.84]; ce = np.mean(q, 0); v = uni(np.cross(q[1] - q[0], q[3] - q[0])); v = v if v @ (ce - (0, 0, 1.40)) > 0 else -v
            if m == 'A' and k % 2: continue
            q = [x + (ce - x) * 0.14 + v * 0.0015 for x in q]; f = (0, 1, 2, 3); f = f if np.cross(q[1] - q[0], q[2] - q[0]) @ v > 0 else f[::-1]; out.append(Pieza(q, [f], m, 20, oc=0.4).pintar(0.78 + 0.22 * (k % 2)))
    b = pegar(c, 0, G[3][0][2] + 0.010, aire=0.016, suaviza=0.6); out += [esfera('D', (0, 0, 0.004), (0.026, 0.036, 0.016), 8, 5).tr(b), esfera('Metal', (0, 0.036, 0.004), (0.017, 0.013, 0.013), 7, 4).tr(b)]
    for s in (1, -1):
        out.append(placa('Metal', [(s * 0.018, -0.010), (s * 0.046, -0.026), (s * 0.090, 0.004), (s * 0.098, 0.042), (s * 0.056, 0.022), (s * 0.018, 0.022)][::s], 0.007, 0.0025, atras=True).tr(b))
    return out


def venda(c, mat, a, b, t0, t1, vueltas, ancho=0.030, sale=0.004, cola=0.12, n=11, ph=0.0):
    # venda que da vueltas en espiral por un miembro y termina en una punta suelta
    A, B = c.H[a], c.H[b]; z = uni(A - B); P, N = [], []; m = max(8, int(n * vueltas)); L = np.linalg.norm(B - A)
    for i in range(m):
        u = i / (m - 1); an = ph + u * vueltas * 2 * math.pi; mm = base(z, (0, -1, 0), A + (B - A) * (t0 + (t1 - t0) * u)); d = mm[:3, 0] * math.cos(an) + mm[:3, 1] * math.sin(an); q = c.rayo(mm[:3, 3] + d * 0.16, -d, 0.16); r = np.linalg.norm(q[0] - mm[:3, 3]) if q else 0.05; P.append(mm[:3, 3] + d * (r + sale)); N.append(d)
    P, N = np.array(P), np.array(N); r = np.linalg.norm(P - (A + np.outer((P - A) @ -z, -z)), axis=1); P = P + N * (np.convolve(np.pad(r, 1, 'edge'), [0.3, 0.4, 0.3], 'valid') - r)[:, None]
    out = [barrido(mat, P, [(-0.003, -ancho / 2), (0.004, -ancho / 2 + 0.003), (0.004, ancho / 2 - 0.003), (-0.003, ancho / 2)], normal=N, seccerrada=False, tapas=False, ang=50).pintar(lambda V: 0.80 + 0.20 * (np.arange(len(V)) % 4 > 1))]
    if cola:
        p, d = P[-1], N[-1]; s = np.linspace(0, 1, 6); C = p + np.outer(s, d * 0.45 + np.array([0, 0.25, 0])) * cola * 0.6 + np.outer(s ** 1.3, (0, 0, -1)) * cola + np.outer(np.sin(s * 6), np.cross(d, z)) * 0.012
        out.append(barrido(mat, C, tela(1.0, 0.004), normal=d, esc=np.column_stack([np.ones(6), ancho * np.array([1, 0.95, 0.9, 0.95, 0.8, 0.35])]), giro=25 * np.sin(s * 4), ang=60).pintar(lambda V: 1.0 - 0.25 * suave(0, cola, (p - V) @ (0, 0, 1))))
    return out


@acc('antebrazo_vendas', 'momia', 'LowerArmL')
def _vendas(c):
    return dos(venda(c, 'A', 'LowerArmL', 'HandL', 0.15, 0.95, 3.2, 0.034, 0.005, 0.16) + venda(c, 'B', 'LowerArmL', 'HandL', 0.5, 0.7, 1.0, 0.026, 0.010, 0.10, ph=2.0))


@acc('muslo_vendas', 'momia', 'UpperLegL')
def _vendas_muslo(c):
    q = venda(c, 'A', 'UpperLegL', 'LowerLegL', 0.30, 0.72, 2.0, 0.042, 0.006, 0.20, ph=0.4); return dos(q)


# ---- zombi
@acc('pecho_costillas', 'zombi', 'Spine2')
def _costillas(c):
    # remera rota: se ven las costillas, con jirones alrededor y un parche cosido
    b = pegar(c, 0.070, 1.285, aire=0.004, suaviza=0.5); r = random.Random(3); n = 14; g = np.linspace(0, 2 * math.pi, n, endpoint=False); R_ = np.array([1.0 if k % 2 else 0.78 for k in range(n)]) * 0.082; bo = np.column_stack([R_ * np.cos(g) * 0.95, R_ * np.sin(g) * 1.25])
    inv = np.linalg.inv(b); P = []
    for x, y in bo:                                                # el borde sigue el pecho
        p = (b @ np.array([x, y, 0.10, 1]))[:3]; q = c.rayo(p, -b[:3, 2], 0.25); P.append((inv @ np.append(q[0], 1))[:3] if q else np.array([x, y, 0]))
    P = np.array(P) + (0, 0, 0.0035); ce = P.mean(0) + (0, 0, 0.002); out = [Pieza(np.vstack([P, ce]), [(k, (k + 1) % n, n) for k in range(n)], 'C', 80).pintar(lambda V: np.append(np.full(n, 0.9), 0.55)).tr(b)]
    zz = lambda x, y: P[np.argmin((P[:, 0] - x) ** 2 + (P[:, 1] - y) ** 2), 2]
    for k, y in enumerate((-0.062, -0.022, 0.018, 0.058)):
        w = 0.070 * math.sqrt(1 - (y / 0.100) ** 2); X = np.linspace(-w, w, 6); C = [(x, y + 0.012 * (x / 0.05) ** 2 * -1 + 0.004, 0.5 * (zz(x, y) + ce[2]) + 0.005) for x in X]; out.append(tubo('Ojo', C, [0.007, 0.0105, 0.0115, 0.0115, 0.010, 0.006], 5, 6).pintar(0.92).tr(b))
    for k in range(0, n):                                          # jirones doblados para afuera
        p = P[k]; q = P[(k + 1) % n]; d = uni((p + q) / 2 * (1, 1, 0)); L = r.uniform(0.020, 0.040); t = (p + q) / 2 + d * L + np.array([0, 0, r.uniform(0.004, 0.014)]); out.append(Pieza([p + (0, 0, 0.001), q + (0, 0, 0.001), t, (p + q) / 2 - (0, 0, 0.004)], [(0, 2, 1), (0, 1, 2)], 'A', 20).pintar(0.80 if k % 2 else 1.0).tr(b))
    b = pegar(c, -0.095, 1.385, aire=0.005, suaviza=0.4) @ matriz(rot=(0, 0, 12)); out.append(placa('B', [(-0.034, -0.030), (0.030, -0.034), (0.034, 0.028), (-0.030, 0.032)], 0.005, 0.002).tr(b))
    out += [caja('Ojo', (0.0035, 0.018, 0.003), 0.001, (x, y, 0.005), (0, 0, a), sin=('-z',)).tr(b) for x, y, a in ((-0.032, -0.012, 85), (-0.031, 0.014, 95), (0.032, -0.014, 88), (0.032, 0.010, 92), (-0.010, 0.030, 5), (0.014, -0.032, -6))]
    return out


@acc('hombro_algas_R', 'zombi', 'UpperArmR')
def _algas(c):
    # algas del pantano colgadas del hombro, con dos hongos
    r = random.Random(6); o = c.H['UpperArmR'] + np.array([0.03, 0, -0.035]); out = []
    for i in range(8):
        a, e = math.radians(r.uniform(88, 268)), math.radians(r.uniform(38, 80)); d = np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)]); q = c.rayo(o + d * 0.35, -d, 0.35)
        if q:
            u = uni(np.array([math.cos(a), math.sin(a), 0])); L = r.uniform(0.10, 0.20); t = np.linspace(0, 1, 6); C = q[0] + d * 0.006 + np.outer(np.sin(t * 1.4) * 0.055, u) + np.outer(t ** 1.6 * L, (0, 0, -1)); C, N = c.apoyar(C, u, 0.007, 0.10, 0.06); out.append(barrido('A', C, tela(1.0, 0.004), normal=u + (0, 0, 0.5), esc=np.column_stack([np.ones(6), 0.036 * np.array([0.8, 1.1, 0.8, 1.05, 0.7, 0.1])]), giro=20 * np.sin(t * 8 + i), ang=60).pintar(r.uniform(0.62, 1.0)))
    for a, e, k in ((150, 55, 1.0), (200, 66, 0.75)):
        a, e = math.radians(a), math.radians(e); d = np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)]); q = c.rayo(o + d * 0.35, -d, 0.35); b = base(uni(d + (0, 0, 0.6)), (0, 1, 0), q[0]) @ matriz(esc=k); out += [cilindro('Ojo', 0.010, 0.030, 6, r2=0.007).tr(b), torno('D', [(0, 0.010, 0.024), (0, 0.030, 0.022), (0, 0.026, 0.036), (0, 0, 0.046)], 0, 8, ang=60).tr(b)]
    return out


@acc('pierna_grillete_R', 'zombi', 'LowerLegR')
def _grillete(c):
    p, m, f = pulsera(c, 'Metal', 0.74, 0.044, 0.012, 11, 'R', 0.005, 'LowerLeg', 'Foot'); C, N = anillo(m, f, 2, 20, 22, sale=0.016); q = C[0]; P = np.array([q, q + (0.006, 0.006, -0.040), q + (0.010, 0.014, -0.082), q + (0.010, 0.020, -0.125)]) if N[0][0] > 0 else np.array([q, q + (-0.006, 0.006, -0.040), q + (-0.010, 0.014, -0.082), q + (-0.010, 0.020, -0.125)])
    return [p.pintar(0.85), caja('Metal', (0.022, 0.050, 0.020), 0.004).tr(base(N[0], m[:3, 2], C[0]))] + cadena('Metal', P, N[0], 0.048, 0.028, 0.006, 6, 4, 0.8)


# ---- vampiro
@acc('pecho_jabot', 'vampiro', 'Spine2')
def _jabot(c):
    # pañuelo de encaje en cascada con un rubí engarzado
    b = pegar(c, 0, 1.395, aire=0.008, suaviza=0.8) @ matriz(esc=1.4); out = []
    for k, (y, w, L) in enumerate(((-0.105, 0.062, 0.060), (-0.060, 0.056, 0.060), (-0.015, 0.046, 0.055))):
        n = 9; x = np.linspace(-1, 1, n); on = 0.010 * np.cos(x * math.pi * 3); G = np.array([np.column_stack([x * w * s, y + yy - 0.010 * np.abs(x) ** 2 * t + 0.4 * on * t, 0.010 + 0.006 * k + (0.012 + on) * t - 0.012 * np.abs(x) ** 2]) for t, s, yy in ((1.0, 1.0, -L * 0.6), (0.6, 0.85, -L * 0.22), (0.0, 0.45, L * 0.3))])
        out.append(rejilla('A', G, ang=80).pintar(lambda V, y=y, L=L: 0.70 + 0.30 * suave(y + L * 0.2, y - L * 0.5, V[:, 1])).tr(b)); out.append(barrido('A', G[0], [(0.0028, 0), (0, 0.003), (-0.0028, 0)], normal=(0, 0, 1), ang=80, tapas=False).tr(b))
    q, bb = colgante(c, 'Metal', 1.530, 0.080, 0.027, 0.0042, 5, aire=0.012); q = [p for p in q if p.V[:, 1].mean() < -0.02]
    m = b @ matriz((0, 0.012, 0.034)); return out + q[::1] + [torno('Metal', [(0, 0.024, 0), (0, 0.027, 0.005), (0, 0.021, 0.009)], 0, 10, ang=50).mover(esc=(0.85, 1.15, 1)).tr(m), gema('D', 0.020, 0.012, 8, (0.85, 1.15), (0.45, 1.0), True).mover((0, 0, 0.007)).tr(m)]


# ---- ninja
@acc('hombro_ninja_L', 'ninja', 'UpperArmL')
def _hombro_ninja(c):
    # tres láminas de armadura encimadas, atadas con cordón
    out = []
    for k, (e0, e1, s) in enumerate(((-22, 14, 0.010), (2, 40, 0.019), (28, 72, 0.026))):
        p, en_ = hombrera(c, 'A', [(e0, s + 0.008), ((e0 + e1) / 2, s + 0.006), (e1, s - 0.004)], -78, 78, 6, k=(0.62, 1.0), grosor=0.006, mat2='B'); out += p
        for a in (-38, 38):
            q, d = en_(a, e0 + 12, s + 0.009); out.append(caja('B', (0.010, 0.028, 0.006), 0.002, sin=('-z',)).tr(base(d, (0, 0, 1), q)))
    q, d = en_(0, 52, 0.028); out.append(placa('Metal', [(0.008, 0.024), (-0.020, -0.002), (-0.004, 0.0), (-0.010, -0.022), (0.020, 0.006), (0.004, 0.004)], 0.007, 0.002).tr(base(d, (0, 0, 1), q))); return out


@acc('muslo_kunai_R', 'ninja', 'UpperLegR')
def _kunai(c):
    # funda con tres kunais en el muslo
    m, R, L = miembro(c, 'UpperLegR', 'LowerLegR', 0.62); out = []
    for z in (-0.045, 0.045):
        C, N = anillo(m @ matriz((0, 0, z)), R(z - 0.015, z + 0.015, 0.004), 14); out.append(barrido('B', C, cinta(0.022, 0.005, 0.002), normal=N, cerrado=True))
    C, N = anillo(m, R(-0.06, 0.06, 0.006), 2, 195, 197); C, N = (C, N) if N[0][0] < 0 else anillo(m, R(-0.06, 0.06, 0.006), 2, -15, -13); b = base(N[0], m[:3, 2], C[0] + N[0] * 0.012); out.append(caja('A', (0.088, 0.110, 0.030), 0.008).tr(b))
    for x, g in ((-0.027, 7), (0, 0), (0.027, -7)):
        k = b @ matriz((x, 0.050, 0.004), (0, 0, g)); out += [barrido('C', [(0, 0, 0), (0, 0.055, 0)], redonda(0.0072, 5), ang=60).tr(k), aro('Metal', 0.011, 0.0034, 7, 3, (0, 0.066, 0)).tr(k), caja('Metal', (0.020, 0.012, 0.012), 0.003, (0, 0.004, 0)).tr(k)]
    return out


@acc('antebrazo_ninja', 'ninja', 'LowerArmL')
def _brazal(c):
    # brazal con tres placas de acero sobre vendas
    out = venda(c, 'A', 'LowerArmL', 'HandL', 0.22, 0.90, 2.6, 0.044, 0.004, 0); m, R, L = miembro(c, 'LowerArmL', 'HandL', 0.55); f = R(-0.08, 0.08, 0.012); C, N = anillo(m, f, 3, -14, 14)
    b = base(N[1], m[:3, 2], C[1]); out.append(placa('Metal', [(-0.022, -0.085), (0.022, -0.085), (0.028, 0.050), (0, 0.095), (-0.028, 0.050)], 0.012, 0.005).deformar(lambda V: np.column_stack([V[:, 0], V[:, 1], V[:, 2] - 9 * V[:, 0] ** 2])).tr(b)); out.append(placa('B', [(-0.004, -0.060), (0.004, -0.060), (0.004, 0.050), (0, 0.066), (-0.004, 0.050)], 0.0135, 0.001).tr(b)); return dos(out)


# ---- vikingo
@acc('espalda_escudo', 'vikingo', 'Spine2')
def _escudo(c):
    # escudo redondo de tablas con aro de hierro, umbo y remaches
    b = pegar(c, 0, 1.315, 1, 0.016, suaviza=1.0); R_ = 0.205; out = []; co = lambda x, y: 0.030 - 0.62 * (x * x + y * y)
    for k in range(5):
        x0, x1 = -R_ + k * 2 * R_ / 5 + 0.0015, -R_ + (k + 1) * 2 * R_ / 5 - 0.0015; G = []
        for x in (x0, (x0 + x1) / 2, x1):
            y = math.sqrt(max(R_ ** 2 - x * x, 0)) * 0.985; Y = np.linspace(-y, y, 5); G.append(np.column_stack([np.full(5, x), Y, co(x, Y)]))
        p = rejilla('B' if k % 2 else 'A', np.array(G), ang=80); p = p if p.normales()[:, 2].mean() > 0 else p.dar_vuelta(); out.append(p.pintar(lambda V, x0=x0, x1=x1: 0.72 + 0.28 * (np.abs(V[:, 0] - (x0 + x1) / 2) < 0.02)).pintar(lambda V: 0.8 + 0.2 * suave(-0.2, 0.05, V[:, 1])))
    out.append(torno('C', [(0, R_, -0.004), (0, 0, -0.004)], 0, 20).dar_vuelta() if False else torno('C', [(0, 0, -0.004), (0, R_, -0.004)], 0, 16, ang=80))
    out.append(torno('Metal', [(0, R_ - 0.004, -0.010), (0, R_ + 0.010, -0.004), (0, R_ + 0.010, 0.008), (0, R_ - 0.012, 0.014)], 0, 22, ang=45)); out.append(torno('Metal', [(0, 0.062, 0.024), (0, 0.060, 0.032), (0, 0.044, 0.033), (0, 0.036, 0.052), (0, 0, 0.066)], 0, 12, ang=50).pintar(lambda V: 0.75 + 0.25 * suave(0.03, 0.06, V[:, 2])))
    a = np.radians(np.arange(0, 360, 45) + 22); out += remaches('Metal', np.column_stack([(R_ - 0.002) * np.cos(a), (R_ - 0.002) * np.sin(a), np.full(8, 0.012)]), (0, 0, 1), 0.0085, 0.006, 5)
    return [p.tr(b) for p in out]


@acc('cad_vikingo', 'vikingo', 'Hips')
def _cad_vikingo(c):
    # cinto ancho con hebilla de disco, cuerno de tomar y piel
    f, C, N = cinto(c, 'B', 1.045, 0.056, 0.008, 22, 0.007); out = [f]; b = flanco(c, -90, 1.045, 0.014); out += [torno('Metal', [(0, 0.046, 0), (0, 0.048, 0.006), (0, 0.038, 0.012), (0, 0.032, 0.008), (0, 0.016, 0.010), (0, 0, 0.018)], 0, 12, ang=40).tr(b)]
    for a in (-56, -30, 210, 236):
        out.append(cilindro('Metal', 0.0125, 0.005, 7, 0.002, tapa0=False).tr(flanco(c, a, 1.045, 0.014)))
    p = flanco(c, 5, 0.990, 0.030)[:3, 3]; q = [p + (0, 0.040, 0.035), p + (0.010, 0.022, -0.045), p + (0.012, -0.030, -0.095), p + (0.004, -0.090, -0.095)]; out += [cuerno('A', q, 0.034, 7, 6, 0.10, 0, 1.0, 0.45), torno('Metal', [(0, 0.034, -0.012), (0, 0.040, -0.004), (0, 0.040, 0.006), (0, 0.030, 0.008), (0, 0.026, -0.002)], 0, 9, ang=50).tr(base(uni(q[0] - q[1]), (0, -1, 0), q[0]))]
    r = random.Random(4)
    for i in range(5):
        b = flanco(c, 150 + 15 * i, 1.030, 0.010); out.append(mechon('C', b[:3, 3], uni(b[:3, 2] * 0.35 + (0, 0, -1)), 0.10 * r.uniform(0.85, 1.15), 0.030, (0, 0, -0.2), 0.62, 1.0))
    return out


# ---- realeza, monstruos, animales y robots: algo chico que los distinga
@acc('pecho_real', 'rey', 'Spine2')
def _real(c):
    # collar de medallones con un rubí grande al medio
    C, N = cuello(c, 'Metal', 1.520, 0.115, 0.03, 0.115, 0.095, n=16, aire=0.008); out = [barrido('Metal', C, [(-0.002, -0.007), (0.006, 0), (-0.002, 0.007)], normal=N, cerrado=True, seccerrada=False, ang=70)]
    for i in range(16):
        b = base(N[i], (0, 0, 1), C[i]); out += [torno('Metal', [(0, 0.0215, 0), (0, 0.019, 0.007), (0, 0.012, 0.007)], 0, 6, ang=40).tr(b)] + ([gema('D' if i % 2 else 'C', 0.0125, 0.008, 5).mover((0, 0, 0.005)).tr(b)] if i % 3 != 1 else [domo('Metal', 0.011, 0.008, 5).mover((0, 0, 0.005)).tr(b)])
    b = base(uni(N[0] * (1, 1, 0.2)), (0, 0, 1), C[0]) @ matriz((0, -0.050, 0.006)); return out + [torno('Metal', [(0, 0.038, 0), (0, 0.040, 0.007), (0, 0.030, 0.012)], 0, 10, ang=45).mover(esc=(0.85, 1.1, 1)).tr(b), gema('C', 0.028, 0.016, 8, (0.85, 1.1), (0.45, 1.0), True).mover((0, 0, 0.009)).tr(b)]


@acc('espalda_espada', 'caballero', 'Spine2')
def _espada(c):
    # mandoble cruzado en la espalda
    b = pegar(c, 0.0, 1.33, 1, 0.026, suaviza=1.0) @ matriz(rot=(0, 0, 30)); y0, y1 = 0.13, -0.46; sec = [(0.011, 0), (0, 1), (-0.011, 0), (0, -1)]
    q = [barrido('Metal', [(0, y0, 0), (0, -0.30, 0), (0, y1 + 0.06, 0), (0, y1, 0)], sec, normal=(0, 0, 1), esc=np.array([[1, 0.034], [0.9, 0.028], [0.7, 0.024], [0.05, 0.001]]), ang=20)]
    q += [placa('B', [(-0.115, 0.150), (-0.098, 0.128), (0, 0.122), (0.098, 0.128), (0.115, 0.150), (0.098, 0.160), (0, 0.150), (-0.098, 0.160)], 0.030, 0.007, atras=True).mover((0, 0, -0.015)), barrido('A', curva([(0, 0.145, 0), (0, 0.22, 0), (0, 0.285, 0)], 7), redonda(1.0, 6), esc=0.0135 * (1 + 0.10 * (np.arange(7) % 2)), ang=60), esfera('B', (0, 0.302, 0), 0.024, 7, 5), gema('A', 0.016, 0.010, 6).mover((0, 0.140, 0.014))]
    out = [p.tr(b) for p in q]; out.append(correa(c, 'A', [(-0.15, 0.10, 1.20), (-0.17, -0.05, 1.22), (-0.06, -0.22, 1.33), (0.06, -0.2, 1.44), (0.115, -0.08, 1.52), (0.11, 0.08, 1.52), (0.05, 0.18, 1.42)], 0.046, 0.008, 14, 0.006)[0]); return out


@acc('pecho_medalla', 'gallo', 'Spine2')
def _medalla(c):
    # medalla de campeón con cinta
    b = pegar(c, 0.0, 1.300, aire=0.012, suaviza=0.8); out = []
    for s in (1, -1):
        p0 = (b @ np.array([s * 0.006, 0.034, 0.002, 1]))[:3]; out.append(correa(c, 'A' if s > 0 else 'B', [p0, (s * 0.045, -0.2, 1.42), (s * 0.075, -0.12, 1.50)], 0.030, 0.004, 6, 0.006)[0])
    est = [((0.024 if k % 2 == 0 else 0.011) * math.sin(k * math.pi / 5), (0.024 if k % 2 == 0 else 0.011) * math.cos(k * math.pi / 5), 0.012) for k in range(10)] + [(0, 0, 0.019)]
    return out + [torno('Metal', [(0, 0.043, 0), (0, 0.046, 0.006), (0, 0.040, 0.013), (0, 0.034, 0.010), (0, 0, 0.010)], 0, 12, f=lambda A, k, x, y, z: (x * (1 + 0.04 * np.cos(6 * A) * (k == 1)), y * (1 + 0.04 * np.cos(6 * A) * (k == 1)), z), ang=45).tr(b), Pieza(est, [(10, (k + 1) % 10, k) for k in range(10)], 'Metal', 8).tr(b), caja('Metal', (0.040, 0.014, 0.012), 0.003, (0, 0.042, 0.004)).tr(b)]


@acc('cad_miel', 'oso', 'Hips')
def _miel(c):
    # frasco de miel chorreando, con su palito
    f, C, N = cinto(c, 'C', 1.000, 0.040, 0.007, 22, 0.006); b = flanco(c, 14, 0.985, 0.060); m = matriz(b[:3, 3] + np.array([0, 0, -0.100]), esc=1.22); P = [torno('D', [(0, 0, 0), (0, 0.040, 0), (0, 0.052, 0.018), (0, 0.054, 0.060), (0, 0.042, 0.086), (0, 0.042, 0.092)], 0, 11, ang=60).pintar(lambda V: 0.70 + 0.30 * suave(0, 0.07, V[:, 2]))]
    P += [torno('A', [(0, 0.044, 0.050), (0, 0.0555, 0.050), (0, 0.050, 0.088), (0, 0.048, 0.098), (0, 0, 0.100)], 0, 12, f=lambda A, k, x, y, z: (x, y, z - (0.022 * (0.5 + 0.5 * np.cos(3 * A + 1)) ** 2 if k < 2 else 0)), ang=70), tubo('B', [(0.010, 0, 0.09), (0.030, 0.004, 0.165)], 0.006, 5, 2), esfera('B', (0.033, 0.005, 0.178), (0.015, 0.015, 0.020), 7, 5)]
    e = placa('B', [(-0.026, -0.016), (0.026, -0.016), (0.026, 0.016), (-0.026, 0.016)], 0.004, 0.0015).tr(base((1, -0.55, 0), (0, 0, 1), (0.0475, -0.026, 0.030))); return [f] + [p.tr(m) for p in P + [e]] + [caja('C', (0.030, 0.060, 0.012), 0.004).tr(flanco(c, 14, 0.995, 0.008))] + hebilla('Metal', flanco(c, -90, 1.0, 0.013), 0.056, 0.050, 0.008)


@acc('pecho_cascabel', 'gato', 'Spine2')
def _cascabel(c):
    b = pegar(c, 0, 1.360, aire=0.030, suaviza=1.0); return [esfera('Metal', (0, 0, 0), 0.033, 10, 7).tr(b), torno('Metal', [(0, 0.0325, -0.006), (0, 0.037, 0), (0, 0.0325, 0.006)], 0, 10, ang=80).mover(rot=(90, 0, 0)).tr(b), aro('Metal', 0.011, 0.004, 7, 3, (0, 0.038, 0)).tr(b), caja('C', (0.034, 0.0055, 0.010), 0.001, (0, -0.018, 0.0268), (28, 0, 0)).tr(b), cilindro('C', 0.007, 0.006, 6).mover((0, -0.008, 0.028)).tr(b)] + [p.tr(b @ matriz((0, 0.058, 0.0), esc=1.0)) for p in monio('A', 'A', 0.055, 0.030, 0.018)]


@acc('cad_pescado', 'gato', 'Hips')
def _pescado(c):
    # espina de pescado colgada del cinto
    b = flanco(c, 10, 0.945, 0.020); out = [tubo('B', [(0, 0.050, 0), (0, -0.075, 0.004)], 0.0055, 4, 2).tr(b)]
    for k, w in enumerate((0.034, 0.040, 0.036, 0.026)):
        out.append(tubo('B', [(-w, 0.012 - 0.024 * k, 0.0), (0, 0.020 - 0.024 * k, 0.006), (w, 0.012 - 0.024 * k, 0.0)], 0.0045, 4, 4).tr(b))
    out += [placa('B', [(-0.030, 0.046), (0.030, 0.046), (0.022, 0.082), (0, 0.100), (-0.022, 0.082)], 0.018, 0.006, atras=True).mover((0, 0, -0.006)).tr(b), cilindro('C', 0.007, 0.0135, 7).mover((0.009, 0.068, 0)).tr(b), placa('B', [(0, -0.070), (0.034, -0.112), (0, -0.098), (-0.034, -0.112)], 0.008, 0.003, atras=True).tr(b), caja('A', (0.010, 0.050, 0.006), 0.002, (0, 0.110, 0)).tr(b)]
    return out


@acc('pecho_nenufar', 'rana', 'Spine2')
def _nenufar(c):
    # flor de nenúfar sobre su hoja, prendida al buzo
    b = pegar(c, 0.085, 1.380, aire=0.007, suaviza=0.5) @ matriz(esc=1.55); A = np.radians(np.linspace(15, 345, 12)); hoja = [(0.004, 0.0)] + [(0.052 * math.cos(a), 0.052 * math.sin(a)) for a in A]; out = [placa('A', hoja, 0.007, 0.003).tr(b)]
    for n, r_, L, k in ((7, 0.012, 0.036, 0.85), (5, 0.006, 0.030, 1.0)):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * (n == 5)) / n; d = np.array([math.cos(a), math.sin(a), 0.55 if n == 7 else 1.3]); p = np.array([math.cos(a) * r_, math.sin(a) * r_, 0.008]); out.append(mechon('B', p, d, L, 0.0125, (0, 0, 0.35), 0.62, k, 4, 4).tr(b))
    return out + [domo('D', 0.010, 0.014, 6).mover((0, 0, 0.012)).tr(b)]


@acc('pecho_alforja', 'zorro', 'Spine2')
def _alforja(c):
    # correa de ladrón: morral, ganzúas y soga con gancho
    q, C, N = bandolera(c, 'A', 1, 0.046, 0.008, 24); b = pegar(c, -0.105, 1.205, aire=0.040, suaviza=0.4) @ matriz(rot=(0, 0, -10)); out = [q, caja('A', (0.115, 0.100, 0.056), 0.014, panza=0.007).pintar(lambda V: 0.76 + 0.24 * suave(-0.04, 0.04, V[:, 1])).tr(b), caja('B', (0.119, 0.050, 0.060), 0.012, (0, 0.028, 0.002)).tr(b), cilindro('Metal', 0.011, 0.008, 7, 0.002, tapa0=False).mover((0, 0.010, 0.030)).tr(b)]
    b = pegar(c, 0.058, 1.390, aire=0.016) @ matriz(rot=(0, 0, -38)); out.append(caja('B', (0.060, 0.050, 0.010), 0.003).tr(b))
    for x, g in ((-0.018, 0.006), (0, -0.005), (0.018, 0.006)):
        out.append(tubo('Metal', [(x, -0.020, 0.008), (x, 0.045, 0.008), (x + g, 0.058, 0.008)], 0.0038, 4, 4).tr(b))
    return out


@acc('pecho_corbata', 'pinguino', 'Spine2')
def _corbata(c):
    # moño de gala, botones y el reloj de bolsillo con su cadena
    out = [p.tr(pegar(c, 0, 1.440, aire=0.012, suaviza=0.9)) for p in monio('A', 'A', 0.082, 0.044, 0.026)]; out += [domo('Metal', 0.0105, 0.007, 7).tr(pegar(c, 0, z, aire=0.005)) for z in (1.345, 1.285, 1.225)]
    P, N = c.apoyar(curva([(0.0, -0.2, 1.285), (0.045, -0.2, 1.235), (0.095, -0.2, 1.255)], 7), (0.2, -1, 0), 0.008); b = base(N[-1], (0, 0, 1), P[-1] + (0, 0, -0.022)) @ matriz((0, 0, 0.008)); return out + cadena('Metal', P, N, 0.030, 0.018, 0.0036, 5, 3, 0.8) + [torno('Metal', [(0, 0.029, 0), (0, 0.032, 0.006), (0, 0.027, 0.011)], 0, 10, ang=50).tr(b), cilindro('Ojo', 0.027, 0.0095, 10, tapa0=False).tr(b), placa('C', [(-0.002, 0), (0.014, 0.010), (0.0, 0.004), (0.0, 0.020), (-0.003, 0.0)], 0.0108, 0.0004).tr(b)]


@acc('pecho_placas', 'lobo', 'Spine2')
def _placas(c):
    q, b = colgante(c, 'Metal', 1.520, 0.120, 0.034, 0.0050, 5); q = [p for p in q if p.V[:, 1].mean() < 0.03]; out = q
    for g, x, z in ((-14, -0.008, 0.004), (10, 0.012, 0.011)):
        m = b @ matriz((x, -0.004, z), (0, 0, g)); L = [(0.0165 * math.cos(a), -0.042 + 0.0165 * math.sin(a) - (0.012 if math.sin(a) < 0 else -0.012)) for a in np.linspace(0, 2 * math.pi, 12, endpoint=False)]; out.append(placa('Metal', L, 0.005, 0.0018, hundido=(0.0025, 0.0014)).tr(m))
    return out


@acc('pecho_ancla', 'tiburon', 'Spine2')
def _ancla(c):
    # soga trenzada con un ancla de bronce
    C, N = cuello(c, 'A', 1.535, 0.120, 0.02, n=26, aire=0.007); s = np.arange(26); out = [barrido('A', C + N * 0.004, redonda(1.0, 5), normal=N, cerrado=True, esc=0.0105 * (1 + 0.16 * (s % 2)), ang=80).pintar(lambda V: 0.75 + 0.25 * (np.arange(len(V)) % 2))]
    b = base(uni(N[0] * (1, 1, 0.2)), (0, 0, 1), C[0]) @ matriz((0, -0.012, 0.010)); P = [(-0.007, 0.004), (-0.008, -0.070), (-0.030, -0.060), (-0.036, -0.038), (-0.050, -0.056), (-0.036, -0.084), (0, -0.102), (0.036, -0.084), (0.050, -0.056), (0.036, -0.038), (0.030, -0.060), (0.008, -0.070), (0.007, 0.004)]
    return out + [placa('Metal', P, 0.014, 0.0045, atras=True).tr(b), tubo('Metal', [(-0.030, -0.018, 0.007), (0.030, -0.018, 0.007)], 0.0062, 5, 2).tr(b), aro('Metal', 0.013, 0.0045, 8, 4, (0, 0.012, 0.006)).tr(b)]


@acc('cad_farol', 'calabaza', 'Hips')
def _farol(c):
    # enredadera de cinto con hojas y un farolito encendido
    C, N = alrededor(c, 1.055, 24, aire=0.010); C[:, 2] += 0.010 * np.sin(np.arange(24) * 1.6); out = [barrido('B', C, redonda(1.0, 5), normal=N, cerrado=True, esc=0.0105 * (1 + 0.12 * (np.arange(24) % 2)), ang=80)]; r = random.Random(9)
    hoja = [(0, 0), (0.020, 0.004), (0.034, 0.018), (0.022, 0.026), (0.026, 0.044), (0, 0.056), (-0.026, 0.044), (-0.022, 0.026), (-0.034, 0.018), (-0.020, 0.004)]
    for i in (1, 4, 8, 15, 19, 22):
        out.append(placa('B', hoja, 0.005, 0.002, atras=True).deformar(lambda V: np.column_stack([V[:, 0], V[:, 1], V[:, 2] + 0.25 * np.abs(V[:, 0]) + 3 * V[:, 1] ** 2])).pintar(lambda V: 0.72 + 0.28 * suave(0, 0.04, V[:, 1])).tr(base(N[i], (0, 0, 1), C[i] + N[i] * 0.008) @ matriz(rot=(0, 0, r.uniform(-70, 70)))))
    b = flanco(c, 8, 1.000, 0.060); m = matriz(b[:3, 3] + np.array([0, 0, -0.145]), esc=1.35); q = [torno('C', [(0, 0, 0), (0, 0.042, 0), (0, 0.042, 0.012), (0, 0.034, 0.014)], 0, 8, ang=40), torno('Luz', [(0, 0.030, 0.012), (0, 0.034, 0.030), (0, 0.030, 0.062)], 0, 8, ang=80).pintar(lambda V: 0.8 + 0.2 * suave(0.06, 0.02, V[:, 2])), torno('C', [(0, 0.030, 0.060), (0, 0.044, 0.062), (0, 0.022, 0.086), (0, 0, 0.088)], 0, 8, ang=40), aro('C', 0.015, 0.0036, 8, 3, (0, 0, 0.100), (90, 0, 0))]
    q += [tubo('C', [(0.035 * math.cos(a), 0.035 * math.sin(a), 0.010), (0.035 * math.cos(a), 0.035 * math.sin(a), 0.064)], 0.0040, 4, 2, tapas=False) for a in np.radians((45, 135, 225, 315))]; return out + [p.tr(m) for p in q]


@acc('pecho_alien', 'alien', 'Spine2')
def _alien(c):
    # gorguera de su nave: aro ancho con tres esferas de luz y un emblema
    C, N = cuello(c, 'A', 1.525, 0.070, 0.05, 0.110, 0.100, n=24, aire=0.007); out = [barrido('A', C, [(-0.004, -0.030), (0.010, -0.024), (0.016, -0.006), (0.012, 0.016), (-0.004, 0.026)], normal=N, cerrado=True, seccerrada=False, ang=50), barrido('Luz', C + N * 0.0145, [(0, -0.004), (0.003, 0), (0, 0.004)], normal=N, cerrado=True, seccerrada=False, ang=80)]
    for i, r_ in ((0, 0.026), (4, 0.017), (20, 0.017)):
        b = base(N[i], (0, 0, 1), C[i] + N[i] * 0.008); out += [torno('A', [(0, r_ * 1.35, 0), (0, r_ * 1.35, 0.008), (0, r_ * 0.95, 0.012)], 0, 9, ang=45).tr(b), domo('Luz', r_, r_ * 0.9, 8).mover((0, 0, 0.008)).tr(b)]
    b = pegar(c, 0, 1.290, aire=0.008, suaviza=0.6); return out + [placa('A', [(0, -0.052), (0.040, 0.030), (0.018, 0.022), (0, 0.044), (-0.018, 0.022), (-0.040, 0.030)], 0.012, 0.004).tr(b), gema('Luz', 0.013, 0.007, 6).mover((0, 0, 0.012)).tr(b)]


@acc('pecho_flores', 'calavera', 'Spine2')
def _flores(c):
    # guirnalda de flores de cempasúchil
    C, N = cuello(c, 'B', 1.525, 0.120, 0.03, 0.100, 0.095, n=13, aire=0.010); out = [barrido('B', C, redonda(0.008, 4), normal=N, cerrado=True, ang=80)]
    for i in range(13):
        g = 1.25 if i == 0 else 1.0 + 0.10 * (i % 2); b = base(uni(N[i] + (0, 0, 0.1)), (0, 0, 1), C[i] + N[i] * 0.004); m = 'A' if i % 2 == 0 else 'D'; q = torno(m, [(0, 0.031, 0.002), (0, 0.024, 0.015), (0, 0, 0.024)], 0, 12, f=lambda A, k, x, y, z: (x * (1 - 0.24 * (np.arange(12) % 2) * (k < 2)), y * (1 - 0.24 * (np.arange(12) % 2) * (k < 2)), z + 0.004 * (np.arange(12) % 2) * (k < 3)), ang=25)
        out.append(q.mover(esc=g).pintar(lambda V, g=g: 0.62 + 0.38 * suave(0.004, 0.032 * g, np.hypot(V[:, 0], V[:, 1]))).tr(b))
    return out


@acc('pecho_hielo', 'yeti', 'Spine2')
def _hielo(c):
    # cuerda con cristales de hielo y colmillos
    b = pegar(c, 0, 1.40, aire=0.0); C, N = cuello(c, 'C', 1.500, 0.120, 0.02, 0.115, 0.105, n=22, aire=0.010); out = [barrido('C', C, redonda(0.0085, 4), normal=N, cerrado=True, ang=80)]
    for i, L in ((0, 0.092), (2, 0.060), (20, 0.060), (4, 0.046), (18, 0.046)):
        d = uni(np.array([0, -0.10, -1.0])); m = np.eye(4); m[:3, 2] = d; m[:3, 0] = (1, 0, 0); m[:3, 1] = np.cross(d, (1, 0, 0)); m[:3, 3] = C[i] + N[i] * 0.012; g = 0.30 if i == 0 else 0.26
        out += [torno('A', [(0, L * 0.12, -L * 0.12), (0, L * g, L * 0.18), (0, L * g * 0.8, L * 0.55), (0, 0, L)], 0, 6, ang=10).pintar(lambda V: 0.62 + 0.38 * (np.arange(len(V)) % 2)).tr(m), torno('B', [(0, L * 0.22, -L * 0.14), (0, L * 0.26, 0), (0, L * 0.18, L * 0.10)], 0, 6, ang=60).tr(m)]
    for i in (1, 3, 5, 17, 19, 21):
        p = C[i] + N[i] * 0.008; out.append(cuerno('B', [p, p + N[i] * 0.010 + (0, 0, -0.022), p + (0, 0, -0.044)], 0.0115, 5, 4, 0.05, 0, 0.75, 1.0))
    return out


@acc('hombro_demonio', 'demonio', 'UpperArmL')
def _hombro_demonio(c):
    # placas de obsidiana con púas curvas
    out, e = hombrera(c, 'A', [(-14, 0.010), (14, 0.026), (44, 0.026), (74, 0.012)], n=7, k=(0.5, 1.0))
    for a, el, L in ((-48, 34, 0.075), (0, 50, 0.115), (50, 34, 0.085), (0, 8, 0.060)):
        p, d = e(a, el, 0.016); u = uni(d + (0, 0, 0.5)); out.append(cuerno('A', [p, p + d * L * 0.5 + (0, 0, L * 0.12), p + u * L + (0, 0, L * 0.25)], 0.024 if L > 0.08 else 0.018, 6, 6, 0.04, 0.05, 0.5, 1.0))
    return dos(out)


@acc('hombro_cristal', 'espectro', 'UpperArmL')
def _hombro_cristal(c):
    # esquirlas de cristal que flotan sobre el hombro
    out = []; o = c.H['UpperArmL'] + np.array([-0.02, 0, -0.03])
    for a, e, R_, L in ((-60, 30, 0.135, 0.060), (-18, 48, 0.150, 0.105), (28, 34, 0.145, 0.075), (70, 44, 0.140, 0.052), (4, 6, 0.140, 0.050)):
        a, e = math.radians(a), math.radians(e); d = np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)]); u = uni(d + (0.0, 0.15, 0.9)); m = base(u, (0, 1, 0), o + d * R_)
        out += [torno('A', [(0, 0, -L * 0.45), (0, L * 0.26, 0), (0, L * 0.20, L * 0.25), (0, 0, L)], 0, 5, ang=10).pintar(lambda V: 0.45 + 0.55 * (np.arange(len(V)) % 2)).tr(m), torno('Luz', [(0, L * 0.262, -0.0015), (0, L * 0.275, L * 0.06), (0, L * 0.247, L * 0.12)], 0, 5, ang=10).tr(m)]
    return dos(out)


@acc('hombro_dragon', 'dragon', 'UpperArmL')
def _hombro_dragon(c):
    # escamas grandes encimadas con filo de hueso y una cresta
    out = []
    for e0, e1, s, w in ((-16, 22, 0.010, 80), (10, 46, 0.018, 72), (38, 78, 0.024, 62)):
        p, en_ = hombrera(c, 'A', [(e0, s + 0.008), ((e0 + e1) / 2, s + 0.007), (e1, s - 0.004)], -w, w, 7, k=(0.62, 1.0), mat2='B'); out += p
    for a, L in ((-34, 0.045), (0, 0.070), (34, 0.055)):
        q, d = en_(a, 56, 0.024); out.append(cuerno('B', [q, q + d * L * 0.6, q + uni(d + (0, 0.3, 0.6)) * L], 0.017, 5, 5, 0.04, 0, 0.65, 1.0))
    return dos(out)


@acc('espalda_escapes', 'robot', 'Spine2')
def _escapes(c):
    # caldera con dos caños de escape, radiador y luz
    b = pegar(c, 0, 1.320, 1, 0.045, suaviza=1.0); out = [caja('A', (0.230, 0.260, 0.095), 0.022, panza=0.006).pintar(lambda V: 0.74 + 0.26 * suave(-0.12, 0.08, V[:, 1])).tr(b)] + [caja('C', (0.140, 0.012, 0.012), 0.003, (0, y, 0.054)).tr(b) for y in (-0.085, -0.062, -0.039, -0.016)] + [torno('Metal', [(0, 0.032, 0.046), (0, 0.032, 0.058), (0, 0.024, 0.060)], 0, 9, ang=45).mover((0, 0.055, 0)).tr(b), domo('Luz', 0.024, 0.012, 8).mover((0, 0.055, 0.056)).tr(b)]
    for s in (1, -1):
        P = [(s * 0.090, 0.10, 0.030), (s * 0.120, 0.170, 0.050), (s * 0.128, 0.245, 0.062)]; out += [tubo('Metal', P, [0.020, 0.020, 0.024], 8, 6).tr(b), cilindro('C', 0.019, 0.003, 8, tapa0=False).tr(b @ base(uni(np.subtract(P[2], P[1])), (0, 0, 1), P[2])), torno('C', [(0, 0.021, -0.008), (0, 0.027, 0), (0, 0.021, 0.008)], 0, 8, ang=60).tr(b @ base(uni(np.subtract(P[1], P[0])), (0, 0, 1), P[1]))]
        out += remaches('Metal', [(b @ np.array([s * 0.098, y, 0.040, 1]))[:3] for y in (-0.10, -0.03, 0.04)], b[:3, 2], 0.008, 0.007, 5)
    return out


@acc('pecho_tele', 'tele', 'Spine2')
def _pecho_tele(c):
    # comando de la tele vieja: parlante, perilla de canales y botones
    b = pegar(c, 0.075, 1.340, aire=0.006, suaviza=0.4) @ matriz(esc=1.2); out = [caja('A', (0.105, 0.120, 0.030), 0.009, (0, 0, 0.010), sin=('-z',)).pintar(lambda V: 0.8 + 0.2 * suave(-0.05, 0.05, V[:, 1])).tr(b)] + [caja('C', (0.074, 0.006, 0.006), 0.001, (0, y, 0.024), sin=('-z',)).tr(b) for y in (-0.044, -0.032, -0.020, -0.008)]
    out += [torno('Metal', [(0, 0.023, 0.022), (0, 0.021, 0.034), (0, 0, 0.036)], 0, 9, ang=45).mover((-0.020, 0.030, 0)).tr(b), caja('C', (0.006, 0.034, 0.010), 0.002, (-0.020, 0.030, 0.036), (0, 0, -35)).tr(b)] + [domo('Luz' if y > 0.03 else 'B', 0.0095, 0.008, 6).mover((0.028, y, 0.024)).tr(b) for y in (0.042, 0.018)]; return out


@acc('pecho_nucleo', 'androide', 'Spine2')
def _nucleo(c):
    # núcleo de energía con aletas
    b = pegar(c, 0, 1.375, aire=0.006, suaviza=0.8); out = [torno('Metal', [(0, 0.062, -0.004), (0, 0.062, 0.010), (0, 0.050, 0.018), (0, 0.042, 0.012)], 0, 14, ang=40).tr(b), torno('Luz', [(0, 0.043, 0.012), (0, 0.034, 0.018), (0, 0.026, 0.012)], 0, 12, ang=70).tr(b), torno('B', [(0, 0.027, 0.012), (0, 0.020, 0.022), (0, 0, 0.024)], 0, 10, ang=50).tr(b)]
    for a in (35, 145, 215, 325, 270):
        out.append(placa('Metal', [(0.060, -0.016), (0.110, -0.007), (0.122, 0.0), (0.110, 0.007), (0.060, 0.016)], 0.010, 0.004).deformar(lambda V: np.column_stack([V[:, 0], V[:, 1], V[:, 2] - 1.6 * np.maximum(V[:, 0] - 0.05, 0) ** 1.5])).tr(b @ matriz(rot=(0, 0, a))))
    return out


@acc('hombro_androide', 'androide', 'UpperArmL')
def _hombro_androide(c):
    out, e = hombrera(c, 'Metal', [(-10, 0.012), (20, 0.024), (50, 0.026), (78, 0.014)], -88, 88, 8, k=(0.7, 1.0), mat2='B')
    L = np.array([e(a, 26, 0.031)[0] for a in np.linspace(-62, 62, 7)]); D = np.array([e(a, 26)[1] for a in np.linspace(-62, 62, 7)]); out.append(barrido('Luz', L, [(-0.004, -0.007), (0.002, 0), (-0.004, 0.007)], normal=D, seccerrada=False, tapas=False, ang=80)); q, d = e(0, 52, 0.026); return dos(out + [torno('B', [(0, 0.022, -0.002), (0, 0.018, 0.012), (0, 0, 0.015)], 0, 8, ang=45).tr(base(d, (0, 1, 0), q))])
