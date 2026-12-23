# Las 18 cabezas enteras de las skins (acc_cab_<nombre> de public/models/cabezas.glb), esculpidas con cabezas_base.py.
# Reemplazan la cabeza del héroe (aspecto.js la esconde por encima de CORTE_CABEZA) y cuelgan del hueso Head, que las agranda ~1,14.
# Medidas útiles en este espacio: el cuello de la ropa está en z 1,60 (±0,055 de ancho, y de -0,055 a 0,06), las capuchas llegan atrás
# a z 1,645 (y 0,15) y las bufandas a 1,68 (±0,09): la mandíbula apoya ahí y el cuello baja por adentro hasta 1,53.

OP = 0.86     # tono de la raíz de los mechones contra la punta


def cuello_pelo(p, r0=0.050, r1=0.072, z1=1.70, y1=-0.022):
    return cono(p, (0, 0.006, 1.52), (0, y1, z1), r0, r1)


def parpados(p, c, r, mira, alto=22, bajo=-40, giro=12, g=0.0062, k=0.004):
    # párpado de arriba y de abajo: cáscara alrededor del ojo, cortada por planos inclinados. alto/bajo: grados sobre la mirada
    # donde termina cada uno; giro > 0: caen hacia adentro (enojo, picardía); < 0: hacia afuera (bueno, triste).
    c = np.asarray(c, float); B = base_de(mira); q = loc(p, c, B)          # x: derecha del ojo, y: arriba, z: adelante
    casc = np.abs(lar(q) - r - g * 0.45) - g * 0.5
    def corte(ang, gi):
        a, b = math.radians(ang), math.radians(gi)
        n = np.array([-math.sin(b) * math.cos(a), math.cos(b) * math.cos(a), -math.sin(a)])
        return -(q @ n.astype(F))
    ar = cruza(k, casc, corte(alto, giro)); ab = cruza(k, casc, -corte(bajo, giro * 0.3))
    return np.minimum(ar, ab)


def poner(fn, x, y, z, hundir=0.004):
    # punto sobre la piel más cercano, un poco hundido, y su normal
    p = asentar(fn, np.array([[x, y, z]], float), 8, 0.02); g = grad(fn, p, 0.004)[0]; n = g / np.linalg.norm(g)
    return p[0] - n * hundir, n


def sobre(fn, pts, hundir=0.0):
    # lleva una línea de puntos a la piel (bocas, cicatrices, juntas)
    p = asentar(fn, np.array(pts, float), 8, 0.02); return p - unidad(grad(fn, p, 0.004)) * hundir


def gorguera(lista, col, m='A', centro=(0, -0.01), grosor=0.22, n=3, fuera=0.35):
    # collar de pelo: (ángulo en grados desde el frente, radio, z, largo, ancho); cae hacia abajo y un poco hacia afuera
    out = []
    for a, r, z, la, an in lista:
        t = math.radians(a); d = np.array([math.sin(t), -math.cos(t), 0.0]); b = np.array([centro[0], centro[1], z]) + d * r * np.array([1, 1, 0])
        out.append(mechon(b, d * fuera + np.array([0, 0, -1.0]), la, an, d + np.array([0, 0, 0.25]), col, grosor, d * la * 0.10, n, m, raiz=0.95))
    return out


def torcer(ms, f):
    # deforma todo al final: f(V) -> V (gestos torcidos)
    for m in ms:
        m.V = f(m.V)
    return ms


def peinar(fn, lista, col, m='A', grosor=0.26, n=3, hundir=0.005, sep=0.35):
    # mechones sobre la piel. lista: (x, y, z, dirección, largo, ancho[, curva]); la dirección se acuesta sobre la piel y despega `sep`
    out = []
    for q in lista:
        b, no = poner(fn, *q[:3], hundir); d = np.asarray(q[3], float); d = d - no * (d @ no); d = d / np.linalg.norm(d) + no * sep
        out.append(mechon(b, d, q[4], q[5], no, col, grosor, q[6] if len(q) > 6 else (0, 0, 0), n, m))
    return out


# ===========================================================================================================
@cabeza('zorro', bajar=0.022, escala=1.06, A='#ff8a2b', B='#fff8ec', C='#2a2024', Ojo='#ffffff')
def _zorro():
    EO, RO = (0.054, -0.108, 1.792), 0.037; MIRA = (0.20, -1, 0.02)
    def nariz(p):
        return suma(0.008, elip(p, (0, -0.234, 1.754), (0.0215, 0.016, 0.0125)), elip(p, (0, -0.236, 1.744), (0.010, 0.012, 0.011)))
    def orej(p):
        return oreja(sim(p), (0.074, -0.012, 1.850), 0.158, 0.056, 0.0105, rot(6, 22, 24), 1.0, 0.76, 0.75)
    def cara(p):
        q = sim(p)
        d = suma(0.05, elip(p, (0, -0.020, 1.795), (0.116, 0.112, 0.098)), elip(p, (0, -0.070, 1.735), (0.086, 0.080, 0.064)))
        d = suma(0.030, d, cono(q, (0.080, -0.036, 1.752), (0.176, 0.010, 1.722), 0.050, 0.006, ((0.2, 1, 0), 0.70)))      # cachetes peludos: tres puntas
        d = suma(0.012, d, cono(q, (0.075, -0.040, 1.725), (0.158, 0.000, 1.668), 0.044, 0.006, ((0.2, 1, 0), 0.70)))
        d = suma(0.012, d, cono(q, (0.050, -0.045, 1.700), (0.106, -0.020, 1.628), 0.042, 0.006, ((0.2, 1, 0), 0.75)))
        d = suma(0.045, d, cono(p, (0, -0.095, 1.760), (0, -0.212, 1.739), 0.050, 0.0220))              # hocico
        d = suma(0.016, d, cono(p, (0, -0.110, 1.690), (0, -0.200, 1.714), 0.034, 0.0130))             # mandíbula
        d = suma(0.018, d, cono(q, (0.012, -0.203, 1.737), (0.034, -0.150, 1.735), 0.016, 0.025))        # belfos
        d = suma(0.022, d, cinta(q, [(0.018, -0.140, 1.820), (0.050, -0.128, 1.842), (0.086, -0.092, 1.848)], [0.012, 0.0135, 0.006]))        # arco de la ceja
        d = suma(0.03, d, cuello_pelo(p, 0.056, 0.080, 1.69, -0.03))
        d = resta(0.010, d, elip(q, EO, RO * 1.02))
        d = suma(0.004, d, parpados(q, EO, RO, MIRA, 17, -34, 18))
        d = suma(0.018, d, orej(p)[0])
        return resta(0.005, d, orej(p)[1])
    BO = sobre(cara, [(0, -0.232, 1.7275), (0.014, -0.218, 1.7205), (0.026, -0.190, 1.7185), (0.038, -0.165, 1.7195), (0.048, -0.144, 1.7230), (0.057, -0.130, 1.7275), (0.064, -0.120, 1.7335)])
    def boca(p):
        return cinta(sim(p), BO, [0.0040, 0.0044, 0.0046, 0.0046, 0.0044, 0.0040, 0.0030])
    def piel(p):
        return suma(0.004, resta(0.006, cara(p), boca(p)), nariz(p))
    def peso(P):
        q = sim(P.astype(F))
        return 1 + 1.5 * (1 - suave(0.004, 0.02, np.abs(elip(q, EO, RO * 1.2)))) + 1.0 * (1 - suave(0.0, 0.01, boca(P.astype(F)))) - 0.5 * (P[:, 1] > 0.02)
    def blanco(p):
        q = sim(p); x, y, z = q.T
        li = 1.744 + 0.020 * suave(0.015, 0.06, x) - 0.30 * np.maximum(x - 0.085, 0) + 0.005 * np.sin(x * 230) * suave(0.07, 0.09, x)
        return np.maximum(np.maximum(z - li, y + 0.008 - 0.30 * (1.76 - z)), 0.0035 - nariz(p))
    zs = Piel(piel)
    zs.cortar(blanco, 1).cortar(lambda p: nariz(p) - 0.0012, 2, (0, 1)).cortar(lambda p: boca(p) - 0.0012, 3, (0, 1)).cortar(lambda p: np.maximum(orej(p)[1] - 0.002, 1.862 - p[:, 2]), 4)
    def naranja(V, N):
        c = mezcla('#ff8a2b', '#e55a14', suave(1.86, 1.66, V[:, 2]) * 0.55 + 0.45 * suave(-0.02, 0.10, V[:, 1]))
        c = mezcla(c, '#c2400c', 0.65 * (1 - suave(0.0, 0.03, np.abs(elip(sim(V), EO, RO)))))
        c = mezcla(c, '#d9500f', 0.5 * (1 - suave(0.004, 0.022, np.abs(V[:, 0]))) * suave(1.80, 1.86, V[:, 2]) * (V[:, 1] < 0.02))
        c = mezcla(c, '#33161a', suave(1.950, 1.985, V[:, 2]))                                       # puntas de las orejas
        return mezcla(c, '#8f3410', 0.6 * suave(1.64, 1.58, V[:, 2]))
    def crema(V, N):
        c = mezcla('#fff8ec', '#eec6a0', suave(1.70, 1.61, V[:, 2]) * 0.8)
        return mezcla(c, '#ffdcbc', 0.7 * suave(1.738, 1.765, V[:, 2]))
    ms = zs.mallas({0: ('A', naranja), 1: ('B', crema), 2: ('C', lambda V, N: mezcla('#0f0a0c', '#4a3c44', suave(0.2, 0.95, N[:, 2]))), 3: ('C', '#24100f'),
                    4: ('B', lambda V, N: mezcla('#f8cfae', '#6b2a20', suave(1.95, 1.875, V[:, 2]) * 0.9))}, 1700, peso)
    ms += [x for o in ojo(EO, RO, (0.16, -1, 0.0), ('#8a4a08', '#ffc93a'), pupila=0.46, tam=0.70, forma=0.8, giro=-8) for x in par(o)]
    n = ('#e55a14', '#ffa347'); b = ('#eccaa6', '#fffaf0')
    ms += [x for o in peinar(piel, [(0.112, 0.025, 1.785, (0.75, 0.45, -0.45), 0.095, 0.034, (0.01, 0, 0.012)), (0.098, 0.050, 1.750, (0.55, 0.5, -0.8), 0.090, 0.034, (0.012, 0, 0.008))], n, sep=0.22) for x in par(o)]
    ms += peinar(piel, [(0.0, -0.118, 1.872, (0.15, 0.3, 1), 0.060, 0.022, (0.014, -0.035, 0)), (-0.024, -0.105, 1.876, (-0.5, 0.4, 1), 0.050, 0.020, (-0.012, -0.02, 0)), (0.024, -0.100, 1.878, (0.6, 0.4, 1), 0.044, 0.019)], n, sep=0.8)
    # pechera: collar de pelo claro que tapa el cuello y se apoya en el borde del buzo
    ms += gorguera([(a, 0.066, 1.672, 0.088 - abs(a) * 0.0002, 0.036) for a in (-100, -60, -20, 20, 60, 100)], ('#d9ab84', '#fff3e2'), 'B')
    ms += gorguera([(a, 0.070, 1.690, 0.082, 0.036) for a in (-78, -40, 0, 40, 78)], ('#e6bf9a', '#fffaf0'), 'B')
    ms += gorguera([(a, 0.068, 1.695, 0.095, 0.042) for a in (135, 180, 225)], ('#c24a10', '#ff9438'))
    # sonrisa de costado: la comisura izquierda sube y se le ve un colmillo
    def gesto(V):
        k = suave(0.012, 0.055, V[:, 0]) * (1 - suave(0.075, 0.105, V[:, 0])) * (1 - suave(0.0, 0.035, np.abs(V[:, 2] - 1.727))) * suave(-0.09, -0.12, V[:, 1])
        V = V.copy(); V[:, 2] += 0.011 * k; return V
    ms += [diente((s * 0.035, BO[3][1] - 0.0045, 1.7225), (s * 0.036, BO[3][1] - 0.0085, 1.7040), 0.0052) for s in (1,)]
    torcer(ms, gesto)
    return ms


# ===========================================================================================================
# Robots: chasis liso (campo) con chapas encima (panel) y piezas de torno
def cuello_mec(m1='Metal', c1='#8a9099', c2='#2a2d33', r=0.056, aros=3, m2='C'):
    # cuello mecánico: fuelle oscuro, dos pistones y una base que entra en la ropa
    pf = [(r * 0.86, 1.52, c2)]
    for k in range(aros):
        z = 1.612 + k * 0.021; pf += [(r * 0.86, z, c2), (r * 1.08, z + 0.006, '#5a5f69'), (r * 1.08, z + 0.013, '#3a3e47')]
    pf += [(r * 0.88, 1.70, c2)]
    out = [torno(pf, 14, m=m2, c=(0, -0.012, 0))]
    for s in (-1, 1):
        for y in (-0.030,):
            a, b = np.array([s * r * 0.92, y - 0.006, 1.545]), np.array([s * r * 1.02, y - 0.012, 1.690]); d = b - a; L = np.linalg.norm(d)
            out.append(torno([(0.0105, 0, c1), (0.0105, L * 0.55, c1), (0.0060, L * 0.57, '#e6eaf0'), (0.0060, L, '#e6eaf0')], 6, m=m1, c=a, eje=d))
    return out


def tornillo(c, n, r=0.006, m='Metal', col='#aab0b8'):
    return torno([(0, r * 0.75, col), (r * 0.75, r * 0.7, col), (r, r * 0.35, col), (r, -r * 0.4, '#50555e')], 8, m=m, c=c, eje=n)


@cabeza('mecha', bajar=0.045, escala=1.10, A='#f2f6fb', B='#ff3b3b', C='#23262d', Metal='#aeb6c0', Luz='#ff2414', Vidrio='#200608')
def _mecha():
    O = (0, -0.015, 1.775)
    def craneo(p):                                                     # el casco completo, sin huecos
        q = sim(p, 0.01)
        d = suma(0.04, elip(p, (0, -0.005, 1.800), (0.108, 0.128, 0.105)), cono(p, (0, -0.060, 1.760), (0, -0.088, 1.690), 0.078, 0.040, ((0, 1, 0), 0.9)))
        d = suma(0.03, d, caja(q, (0.062, -0.020, 1.735), (0.045, 0.070, 0.050), 0.03))
        return suma(0.03, d, caja(p, (0, 0.045, 1.760), (0.075, 0.070, 0.070), 0.04))
    def adentro(p):                                                    # chasis oscuro que se ve por las juntas
        q = sim(p); d = craneo(p) + 0.003
        v = cruza(0.01, np.abs(p[:, 2] - 1.795 - 0.10 * q[:, 0]) - 0.026, p[:, 1] + 0.045)          # franja del visor, hundida
        return np.maximum(resta(0.004, d, np.maximum(v, -(craneo(p) + 0.016))), 1.645 - p[:, 2])
    z = Piel(adentro)
    ms = z.mallas({0: ('C', lambda V, N: mezcla('#23262d', '#0e0f13', suave(0.3, -0.6, N[:, 2])))}, 440)
    bl, som = '#f2f6fb', '#aab6c6'
    def gris(V):
        c = mezcla(bl, '#c3cede', suave(1.86, 1.68, V[:, 2])); return mezcla(c, som, 0.5 * suave(0.03, 0.12, V[:, 1]))
    def rojo(V):
        return mezcla('#ff3b3b', '#a3131f', suave(1.90, 1.68, V[:, 2]) * 0.8)
    P = lambda poli, al=0.005, bi=0.0035, col=gris, m='A', bo=None, **k: panel(craneo, O, poli, al, bi, m=m, col=col, borde=bo, redondeo=3.0, **k)
    E2 = lambda poli, **k: [P(poli, **k), P([(-u, v) for u, v in poli], **k)]
    # casco: frente, lados, nuca; todo con juntas
    ms += E2([(10.5, 20), (50, 27), (62, 44), (48, 62), (11, 62)], al=0.007)
    ms += E2([(53, 25), (78, 28), (100, 24), (100, 58), (64, 45)], al=0.005)
    ms += E2([(103, 24), (140, 20), (176, 16), (176, 60), (103, 58)], al=0.005)
    ms += E2([(103, 21), (103, -12), (140, -16), (176, -16), (176, 13), (140, 17)], al=0.004)
    ms += E2([(16, 65), (176, 63), (176, 80), (100, 84), (30, 80)], al=0.005, paso=16)
    # cresta central
    ms += [P([(-7.5, 21), (7.5, 21), (8, 74), (-8, 74)], al=0.013, bi=0.005, col=rojo, m='B')]
    # visor: vidrio curvo hundido con la luz adentro
    def visor(p):
        return craneo(p) + 0.0075
    ms.append(panel(visor, O, [(-64, 1), (-40, -3), (0, -6), (40, -3), (64, 1), (64, 17), (40, 14), (10, 11), (0, 7), (-10, 11), (-40, 14), (-64, 17)], 0.001, 0.001, paso=14, m='Vidrio', col='#200608'))
    ms += [panel(visor, O, [(s * u, v) for u, v in [(9, 3.0), (30, 5.5), (52, 9), (52, 12), (30, 11), (12, 8)]], 0.0035, 0.0012, paso=24, m='Luz', col='#ff2414', redondeo=1.5) for s in (-1, 1)]
    # mejillas, trompa y mentón
    ms += E2([(30, -8), (62, -3), (100, -2), (100, -12), (78, -26), (50, -38), (27, -27)], al=0.009, bi=0.005)
    ms.append(P([(-26, -11), (0, -14), (26, -11), (22, -27), (12, -33), (-12, -33), (-22, -27)], al=0.004, col=lambda V: mezcla('#cfd8e4', '#8d99aa', suave(1.75, 1.69, V[:, 2]))))
    ms.append(P([(-17, -36), (17, -36), (24, -45), (13, -56), (-13, -56), (-24, -45)], al=0.010, bi=0.005))
    ms.append(P([(-6, -37), (6, -37), (4, -50), (-4, -50)], al=0.0125, bi=0.002, col=rojo, m='B'))
    # nuca: guarda roja y dos toberas
    ms.append(P([(-150, -20), (-180, -20), (-210, -20), (-207, -38), (-180, -44), (-153, -38)], al=0.006, bi=0.004, col=rojo, m='B'))
    for s in (-1, 1):
        ms.append(torno([(0.017, 0, '#8d95a0'), (0.0165, 0.012, '#d5dbe3'), (0.012, 0.012, '#3a3f47'), (0.010, 0.004, '#15161b'), (0, 0.004, '#15161b')], 9, c=(s * 0.040, 0.108, 1.758), eje=(s * 0.2, 1, -0.25)))
    ms += E2([(27, -42), (48, -42), (74, -31), (100, -17), (100, -30), (70, -46), (30, -54)], al=0.004, col='#8a94a3', m='Metal')
    for k in range(3):                                                 # rejilla de la boca
        ms.append(P([(-13 + k * 1.5, -17.5 - k * 4.6), (13 - k * 1.5, -17.5 - k * 4.6), (12 - k * 1.5, -20 - k * 4.6), (-12 + k * 1.5, -20 - k * 4.6)], al=0.0052, bi=0.0004, col='#15161b', m='C', hundir=0))
    # oídos: tambor con luz, y antenas en V
    for s in (-1, 1):
        c = np.array([s * 0.100, 0.000, 1.775]); e = np.array([s, 0, 0.04])
        ms.append(torno([(0.040, 0, '#6c7480'), (0.040, 0.016, '#aeb6c0'), (0.035, 0.022, '#d5dbe3'), (0.027, 0.022, '#aeb6c0'), (0.024, 0.016, '#3a3f47'), (0.015, 0.016, '#3a3f47')], 12, c=c, eje=e))
        ms.append(torno([(0.015, 0.0155, '#ff2414'), (0.012, 0.021, '#ff2414'), (0, 0.022, '#ff2414')], 8, m='Luz', c=c, eje=e))
        # aleta-antena: hoja facetada roja con filo claro
        b0, d = np.array([s * 0.116, 0.004, 1.792]), np.array([s * 0.42, 0.50, 1.0]); d /= np.linalg.norm(d); w = np.array([0, -1.0, 0.45]); w /= np.linalg.norm(w); nn = np.cross(d, w)
        V, C, T = [], [], []
        for t, an, g, co in ((0, 0.024, 0.0075, '#8f0f1c'), (0.30, 0.031, 0.0085, '#d9242f'), (0.72, 0.020, 0.0055, '#ff3b3b'), (1.0, 0.004, 0.002, '#ff3b3b')):
            for u, v in ((-1, 0), (0.1, 1), (1, 0), (0.1, -1)):
                V.append(b0 + d * 0.165 * t + w * an * u + nn * g * v + w * 0.02 * t); C.append(hx(co) if u != 1 else hx('#ff3b3b'))
        for i in range(3):
            for k in range(4):
                a, b = i * 4 + k, i * 4 + (k + 1) % 4; T += [(a, b, b + 4), (a, b + 4, a + 4)]
        T += [(12, 13, 14), (12, 14, 15)]
        h_ = Malla(V, T, None, np.array(C), 'B'); f = np.cross(h_.V[h_.T[:, 1]] - h_.V[h_.T[:, 0]], h_.V[h_.T[:, 2]] - h_.V[h_.T[:, 0]]); q = h_.V[h_.T].mean(1); eje_ = b0 + np.outer((q - b0) @ d, d) + np.outer((q - b0) @ d, w) * 0.12
        if ((f * (q - eje_)).sum(1) > 0).mean() < 0.5: h_.T = h_.T[:, ::-1]
        ms.append(planos(h_, 25))
    return ms + cuello_mec(c1='#aeb6c0')


# ===========================================================================================================
@cabeza('tiburon', bajar=0.030, escala=1.08, A='#7fa6c8', B='#f7fbff', C='#1a0e14', D='#d85a6a', Ojo='#ffffff')
def _tiburon():
    EO, RO = (0.092, -0.108, 1.812), 0.027; MIRA = (0.62, -1, 0.02)
    def aleta(p):
        q = p - np.array([0, 0.035, 1.90], F); v = np.clip(q[:, 2] / 0.115, -0.4, 1.2)
        c = 0.055 * v + 0.030 * v * v; an = 0.062 * np.sqrt(np.clip(1 - np.clip(v, 0, 1) ** 1.7, 0, 1)) + 0.002
        dy = np.abs(q[:, 1] - c) - an; g = 0.013 * (1 - 0.65 * np.clip(v, 0, 1)) * np.clip(1 - (np.abs(q[:, 1] - c) / np.maximum(an, 0.01)) ** 2, 0, 1) + 0.002
        return cruza(0.006, np.maximum(dy * 0.75, q[:, 2] - 0.115), np.abs(q[:, 0]) - g)
    def cuerpo(p):
        q = sim(p, 0.004)
        d = suma(0.05, elip(p, (0, 0.000, 1.795), (0.118, 0.125, 0.105)), elip(p, (0, -0.100, 1.822), (0.092, 0.120, 0.062), rot(8)))
        d = suma(0.035, d, cono(p, (0, -0.150, 1.826), (0, -0.232, 1.836), 0.048, 0.020, ((0, 0, 1), 0.75)))    # morro
        d = suma(0.05, d, elip(p, (0, -0.045, 1.725), (0.100, 0.110, 0.070)))                                   # papada
        d = suma(0.035, d, cono(p, (0, -0.080, 1.712), (0, -0.150, 1.708), 0.058, 0.040, ((0, 0, 1), 0.7)))      # mandíbula
        d = suma(0.025, d, cinta(q, [(0.040, -0.150, 1.846), (0.080, -0.118, 1.848), (0.112, -0.070, 1.836)], [0.008, 0.014, 0.008]))   # ceño
        d = suma(0.06, d, cono(p, (0, 0.010, 1.50), (0, -0.005, 1.72), 0.056, 0.098))
        d = suma(0.018, d, aleta(p))
        d = resta(0.008, d, elip(q, EO, RO * 1.02))
        return suma(0.004, d, parpados(q, EO, RO, MIRA, 26, -44, 20, g=0.0055))
    def hueco(p):                                                      # la boca abierta
        q = sim(p); x, y, z = q.T
        arr = 1.772 + 3.2 * np.clip(x, 0, 0.2) ** 2 * 1.4 - 0.0; aba = 1.733 + 5.8 * np.clip(x, 0, 0.2) ** 2
        return cruza(0.004, np.maximum(z - arr, aba - z), np.maximum(y + 0.060, 0.022 - (-y) * 0.10))
    def bran(p):
        q = sim(p); d = None
        for k in range(3):
            e = cinta(q, [(0.128 - 0.004 * k, 0.012 + 0.026 * k, 1.800 - 0.004 * k), (0.130, 0.020 + 0.026 * k, 1.770), (0.118, 0.018 + 0.026 * k, 1.735)], [0.002, 0.0045, 0.002])
            d = e if d is None else np.minimum(d, e)
        return d
    def piel(p):
        d = resta(0.007, cuerpo(p), hueco(p))
        d = resta(0.005, d, bran(p))
        q = sim(p); return resta(0.004, d, elip(q, (0.022, -0.222, 1.850), (0.0055, 0.008, 0.004)))
    def peso(P):
        q = sim(P.astype(F))
        return 1 + 1.5 * (1 - suave(0.004, 0.02, np.abs(elip(q, EO, RO * 1.2)))) + 0.9 * (1 - suave(0.0, 0.01, np.abs(hueco(P.astype(F))))) - 0.4 * (P[:, 1] > 0.03)
    zs = Piel(piel)
    panza = lambda p: p[:, 2] - (1.788 + 0.030 * suave(-0.10, -0.22, p[:, 1]) - 0.055 * suave(-0.05, 0.05, p[:, 1]) - 0.10 * suave(0.0, 0.10, p[:, 1]) + 0.0035 * np.sin(np.arctan2(p[:, 0], -p[:, 1]) * 13))
    zs.cortar(panza, 1).cortar(lambda p: np.maximum(hueco(p) - 0.0022, -(cuerpo(p) + 0.0035)), 2, (0, 1)).cortar(lambda p: bran(p) - 0.0012, 3, (0, 1))
    def azul(V, N):
        c = mezcla('#7fa6c8', '#3f6388', suave(1.80, 1.90, V[:, 2] - 0.15 * V[:, 1]) * 0.75)
        c = mezcla(c, '#35557a', 0.45 * suave(0.35, 0.65, ruido(V, 55)) * suave(1.80, 1.86, V[:, 2]))            # manchas del lomo
        c = mezcla(c, '#2c4a6b', suave(1.96, 2.01, V[:, 2]) * 0.8)
        return mezcla(c, '#33557a', 0.6 * (1 - suave(0.0, 0.022, np.abs(elip(sim(V), EO, RO)))))
    ms = zs.mallas({0: ('A', azul), 1: ('B', lambda V, N: mezcla(mezcla('#f7fbff', '#b9cbdc', suave(1.72, 1.62, V[:, 2])), '#f0b9bb', 0.75 * (1 - suave(0.001, 0.010, hueco(V.astype(F)))))),
                    2: ('D', lambda V, N: mezcla('#c84a5c', '#2a0a12', suave(-0.125, -0.075, V[:, 1]))), 3: ('C', '#24374a')}, 1450, peso)
    # lengua
    ms.append(Malla(*[(lambda t: (t.V, t.T, t.N, t.C))(tubo([(0, -0.050, 1.735), (0, -0.090, 1.742), (0, -0.125, 1.744), (0, -0.146, 1.742)], [0.030, 0.034, 0.030, 0.014], 8, ['#7a2030', '#c84a5c', '#d85a6a', '#d85a6a'], 'D', ach=0.45))][0], 'D'))
    # dientes: dos filas que siguen el borde de la boca
    for fila, zf, sg, n, la, in_ in ((0, lambda x: 1.772 + 4.48 * x * x, -1, 11, 0.026, 0.006), (1, lambda x: 1.733 + 5.8 * x * x, 1, 10, 0.021, 0.006)):
        for k in range(n):
            x = (k - (n - 1) / 2) / ((n - 1) / 2) * 0.076; dd = np.array([[x, -1.0, 0]]); L = np.linalg.norm(dd); z = zf(abs(x))
            y = -rayo(cuerpo, (x, 0, z), [(0, -1, 0)])[0]
            t = 1 - 0.35 * abs(x) / 0.076; ms.append(diente((x, y + in_ + 0.004, z - sg * 0.004), (x * 1.0, y + in_ + 0.002, z + sg * la * t), 0.0088 * t, 5, ('#cfc8b8', '#ffffff'), ach=0.6))
    ms += [x for o in ojo(EO, RO, (0.50, -1, 0.02), ('#0d3a5c', '#53d2ff'), pupila=0.50, tam=0.74, forma=0.75, giro=0, borde='#071722', blanco='#eef4f8') for x in par(o)]
    return ms
