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
    out = [torno(pf, 12, m=m2, c=(0, -0.012, 0))]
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
    ms = z.mallas({0: ('C', lambda V, N: mezcla('#23262d', '#0e0f13', suave(0.3, -0.6, N[:, 2])))}, 280)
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
    # nuca: espina roja al medio y ranuras de ventilación inclinadas a los lados (dos toberas y una guarda parecían una cara)
    ms.append(P([(172.5, 58), (187.5, 58), (190, 10), (186, -36), (174, -36), (170, 10)], al=0.012, bi=0.004, col=rojo, m='B'))
    ms += E2([(196, -20), (222, -20), (216, -40), (194, -42)], al=0.005, bi=0.003, col='#8a94a3', m='Metal')
    for k in range(3):
        ms += E2([(197, 5 - k * 7), (226, 9 - k * 7), (226, 6 - k * 7), (197, 2 - k * 7)], al=0.0062, bi=0.0004, col='#15161b', m='C')
    ms += E2([(27, -42), (48, -42), (74, -31), (100, -17), (100, -30), (70, -46), (30, -54)], al=0.004, col='#8a94a3', m='Metal')
    for k in range(3):                                                 # rejilla de la boca
        ms.append(P([(-13 + k * 1.5, -17.5 - k * 4.6), (13 - k * 1.5, -17.5 - k * 4.6), (12 - k * 1.5, -20 - k * 4.6), (-12 + k * 1.5, -20 - k * 4.6)], al=0.0052, bi=0.0004, col='#15161b', m='C', hundir=0))
    # oídos: tambor con luz, y antenas en V
    for s in (-1, 1):
        c = np.array([s * 0.100, 0.000, 1.775]); e = np.array([s, 0, 0.04])
        ms.append(torno([(0.040, 0, '#6c7480'), (0.040, 0.016, '#aeb6c0'), (0.035, 0.022, '#d5dbe3'), (0.027, 0.022, '#aeb6c0'), (0.024, 0.016, '#3a3f47'), (0.015, 0.016, '#3a3f47')], 10, c=c, eje=e))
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
        return cruza(0.004, np.maximum(z - np.minimum(arr, 1.794), aba - z), np.maximum(y + 0.060, x - 0.086))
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


def encia(fn, z, angs, c=(0, -0.12), hundir=0.004):
    # puntos del borde de la boca a la altura z(ángulo), por ángulo desde el frente (dientes): [(punto, dirección de salida)]
    out = []
    for a in angs:
        t = math.radians(a); d = np.array([math.sin(t), -math.cos(t), 0.0]); o = np.array([c[0], c[1], z(a) if callable(z) else z])
        out.append((o + d * (rayo(fn, o, [d], 0.0, 0.16)[0] - hundir), d))
    return out


def tajo(p, cuerpo, zm, alto, atras, hondo=0.018, k=0.004):
    # boca abierta: una ranura de `hondo` metros de profundidad que sigue la línea zm(|x|, y) con altura alto(|x|, y), hasta y = atras
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    return np.maximum(cruza(k, np.abs(z - zm(x, y)) - alto(x, y) * 0.5, y - atras), -(cuerpo(p) + hondo))


# ===========================================================================================================
@cabeza('lobo', bajar=0.024, escala=1.08, A='#94806c', B='#f0e4cf', C='#2a2024', D='#a8323c', Ojo='#ffffff')
def _lobo():
    EO, RO = (0.051, -0.108, 1.806), 0.030; MIRA = (0.22, -1, 0.0)
    def nariz(p):
        return suma(0.010, elip(p, (0, -0.232, 1.768), (0.026, 0.017, 0.015)), elip(p, (0, -0.233, 1.754), (0.012, 0.012, 0.012)))
    def orej(p):
        return oreja(sim(p), (0.074, 0.004, 1.856), 0.142, 0.047, 0.0115, rot(4, 20, 22), 0.95, 0.72, 0.75)
    def cuerpo(p):
        q = sim(p)
        d = suma(0.05, elip(p, (0, -0.010, 1.800), (0.114, 0.116, 0.098)), elip(p, (0, -0.055, 1.735), (0.094, 0.086, 0.070)))
        d = suma(0.026, d, cono(q, (0.085, -0.030, 1.765), (0.172, 0.022, 1.752), 0.046, 0.005, ((0.2, 1, 0), 0.65)))       # patillas de pelo
        d = suma(0.012, d, cono(q, (0.085, -0.030, 1.735), (0.172, 0.012, 1.692), 0.046, 0.005, ((0.2, 1, 0), 0.65)))
        d = suma(0.012, d, cono(q, (0.066, -0.036, 1.705), (0.138, -0.002, 1.640), 0.046, 0.005, ((0.2, 1, 0), 0.70)))
        d = suma(0.040, d, cono(p, (0, -0.090, 1.778), (0, -0.206, 1.755), 0.060, 0.0290))                          # hocico ancho
        d = suma(0.018, d, cono(q, (0.018, -0.200, 1.744), (0.040, -0.140, 1.748), 0.018, 0.030))                    # belfos
        d = suma(0.016, d, cono(p, (0, -0.090, 1.690), (0, -0.186, 1.704), 0.048, 0.0210))                          # mandíbula
        d = suma(0.018, d, cinta(q, [(0.014, -0.150, 1.822), (0.048, -0.132, 1.842), (0.092, -0.088, 1.872)], [0.013, 0.0170, 0.007]))   # ceño fruncido
        for k in (0, 1):
            d = suma(0.006, d, cinta(q, [(0.0, -0.176 + k * 0.022, 1.792 + k * 0.008), (0.020, -0.168 + k * 0.022, 1.790 + k * 0.010), (0.036, -0.160 + k * 0.02, 1.776 + k * 0.010)], [0.0055, 0.006, 0.002]))   # arrugas del gruñido
        d = suma(0.03, d, cuello_pelo(p, 0.058, 0.090, 1.69, -0.015)); d = suma(0.04, d, elip(p, (0, 0.035, 1.735), (0.084, 0.066, 0.075)))
        d = resta(0.010, d, elip(q, EO, RO * 1.02))
        return suma(0.004, d, parpados(q, EO, RO, MIRA, 12, -34, 26))
    ZM = lambda x, y: 1.7265 + 0.013 * suave(-0.13, -0.085, y) + 0.006 * suave(-0.14, -0.17, y) * suave(0.010, 0.030, x)
    AL = lambda x, y: 0.0045 + 0.018 * suave(-0.095, -0.155, y) * (0.45 + 0.55 * suave(0.004, 0.026, x))
    boca = lambda p: tajo(p, cuerpo, ZM, AL, -0.088, 0.0125)
    def piel(p):
        d = suma(0.018, resta(0.005, cuerpo(p), boca(p)), orej(p)[0])
        return suma(0.004, resta(0.005, d, orej(p)[1]), nariz(p))
    def peso(P):
        q = sim(P.astype(F))
        return 1 + 1.4 * (1 - suave(0.004, 0.02, np.abs(elip(q, EO, RO * 1.2)))) + 0.7 * (1 - suave(0.0, 0.01, boca(P.astype(F)))) - 0.5 * (P[:, 1] > 0.02)
    def crema(p):
        x, y, z = sim(p).T
        li = 1.757 + 0.012 * suave(0.02, 0.06, x) - 0.16 * np.maximum(x - 0.085, 0) + 0.0055 * np.sin(x * 210) * suave(0.06, 0.09, x)
        return np.maximum(np.maximum(z - li, y + 0.012 - 0.30 * (1.76 - z)), 0.0035 - nariz(p))
    zs = Piel(piel)
    zs.cortar(crema, 1).cortar(lambda p: nariz(p) - 0.0012, 2, (0, 1)).cortar(lambda p: np.maximum(boca(p) - 0.0016, cuerpo(p) + 0.0030), 3, (0, 1)).cortar(lambda p: np.maximum(orej(p)[1] - 0.002, 1.868 - p[:, 2]), 4)
    def lomo(V, N):
        c = mezcla('#94806c', '#5d4d42', suave(1.78, 1.88, V[:, 2] + 0.25 * V[:, 1]))
        c = mezcla(c, '#4a3c36', 0.8 * (1 - suave(0.012, 0.036, np.abs(V[:, 0]) + 0.004 * ruido(V, 90))) * (V[:, 1] < 0.03))        # raya del hocico y la frente
        c = mezcla(c, '#33282a', 0.8 * (1 - suave(0.0, 0.020, np.abs(elip(sim(V), EO, RO)))))
        c = mezcla(c, '#2d2328', suave(1.945, 1.985, V[:, 2])); return mezcla(c, '#4a3c33', 0.7 * suave(1.66, 1.58, V[:, 2]))
    ms = zs.mallas({0: ('A', lomo), 1: ('B', lambda V, N: mezcla(mezcla('#f0e4cf', '#c2a98c', suave(1.71, 1.62, V[:, 2])), '#d8b89a', 0.6 * (1 - suave(0.0, 0.009, boca(V.astype(F)))))),
                    2: ('C', lambda V, N: mezcla('#0f0a0c', '#4a3c44', suave(0.2, 0.95, N[:, 2]))), 3: ('D', '#5a1420'),
                    4: ('B', lambda V, N: mezcla('#d9b9a0', '#5a3a34', suave(1.96, 1.875, V[:, 2]) * 0.9))}, 1500, peso)
    ms += [x for o in ojo(EO, RO, (0.17, -1, -0.02), ('#b06a00', '#ffd84a'), pupila=0.32, tam=0.72, borde='#1d120a', seg=15) for x in par(o)]
    # dientes: arriba los chicos y dos colmillos que asoman; abajo dos que suben por afuera del labio
    for a, la, r in ((-34, 0.031, 0.0082), (34, 0.031, 0.0082), (-14, 0.011, 0.0055), (0, 0.010, 0.0055), (14, 0.011, 0.0055), (-58, 0.012, 0.0058), (58, 0.012, 0.0058)):
        (b, d), = encia(cuerpo, 1.7420, [a], (0, -0.165)); ms.append(diente(b, b + np.array([0, 0, -la]) + d * 0.002, r, 5, ach=0.8, curva=(0, 0.004, 0) if la > 0.02 else (0, 0, 0)))
    for a, la, r in ((-20, 0.020, 0.0062), (20, 0.020, 0.0062), (-46, 0.010, 0.005), (46, 0.010, 0.005), (0, 0.007, 0.005)):
        (b, d), = encia(cuerpo, 1.7120, [a], (0, -0.150), 0.006); ms.append(diente(b, b + np.array([0, 0, la]) + d * 0.003, r, 5, ach=0.8))
    os_, cl, cr = ('#4a3c33', '#8a745f'), ('#6b5a4a', '#a8937c'), ('#c8b196', '#f6ecd9')
    ms += [x for o in peinar(piel, [(0.112, 0.020, 1.800, (0.7, 0.6, -0.2), 0.080, 0.036), (0.108, 0.045, 1.765, (0.6, 0.6, -0.6), 0.100, 0.038), (0.092, 0.070, 1.735, (0.4, 0.6, -0.9), 0.105, 0.040),
                                     (0.046, 0.095, 1.800, (0.25, 0.6, -0.8), 0.090, 0.046), (0.050, 0.095, 1.745, (0.2, 0.5, -1.0), 0.105, 0.050)], os_, sep=0.20) for x in par(o)]
    ms += peinar(piel, [(0.0, -0.100, 1.888, (0.1, 1, 0.6), 0.075, 0.026, (0.01, -0.01, 0.02)), (-0.028, -0.080, 1.890, (-0.4, 1, 0.5), 0.065, 0.024), (0.028, -0.078, 1.892, (0.4, 1, 0.5), 0.065, 0.024),
                       ], os_, sep=0.6)
    ms += peinar(piel, [(0.0, -0.045, 1.900, (0.0, 1, 0.3), 0.090, 0.040), (-0.030, -0.005, 1.895, (-0.2, 1, 0), 0.090, 0.040), (0.030, -0.005, 1.895, (0.2, 1, 0), 0.090, 0.040), (0.0, 0.050, 1.885, (0.0, 1, -0.3), 0.095, 0.044), (0.0, 0.100, 1.820, (0.0, 0.6, -0.8), 0.100, 0.048)], os_, sep=0.22)
    # melena: cae sobre la campera por los costados y sobre el pecho adelante
    ms += gorguera([(a, 0.074, 1.660, la, 0.044) for a, la in ((-62, 0.10), (-22, 0.135), (22, 0.135), (62, 0.10))], ('#a98f74', '#e6d6bb'), 'B')
    ms += gorguera([(a, 0.080, 1.690, la, 0.044) for a, la in ((-84, 0.09), (-42, 0.10), (0, 0.125), (42, 0.10), (84, 0.09))], cr, 'B')
    ms += gorguera([(a, 0.082, 1.690, 0.105, 0.050) for a in (118, 152, 180, 208, 242)], cl)
    def gesto(V):                                                                                                    # el labio izquierdo se levanta más
        k = suave(0.004, 0.03, V[:, 0]) * suave(-0.10, -0.15, V[:, 1]) * (1 - suave(0.004, 0.022, np.abs(V[:, 2] - 1.745))); V = V.copy(); V[:, 2] += 0.006 * k; return V
    return torcer(ms, gesto)


# ===========================================================================================================
@cabeza('oso', bajar=0.026, escala=1.08, A='#a8683a', B='#f2d3a6', C='#2a1a18', D='#e8707a', Ojo='#ffffff')
def _oso():
    EO, RO = (0.055, -0.108, 1.812), 0.031; MIRA = (0.22, -1, 0.02); HO = (0, -0.128, 1.752)
    def nariz(p):
        return suma(0.010, elip(p, (0, -0.186, 1.779), (0.030, 0.018, 0.018)), elip(p, (0, -0.188, 1.763), (0.013, 0.012, 0.012)))
    ORE = (0.104, 0.006, 1.898)
    def orej(p):
        q = sim(p); R = rot(0, 26, 22)
        return elip(q, ORE, (0.048, 0.021, 0.046), R), elip(q, np.array(ORE) + R @ np.array([0, -0.021, -0.003]), (0.030, 0.017, 0.029), R)
    def cara(p):
        q = sim(p)
        d = suma(0.05, elip(p, (0, -0.005, 1.805), (0.128, 0.118, 0.106)), elip(q, (0.062, -0.052, 1.738), (0.076, 0.074, 0.064)))      # cachetes
        for a, b, r in (((0.088, -0.030, 1.760), (0.158, 0.010, 1.738), 0.050), ((0.086, -0.032, 1.728), (0.150, 0.004, 1.690), 0.048), ((0.070, -0.034, 1.700), (0.118, -0.010, 1.642), 0.046)):
            d = suma(0.016, d, cono(q, a, b, r, 0.009, ((0.2, 1, 0), 0.70)))                                     # patillas
        d = suma(0.022, d, elip(p, HO, (0.066, 0.054, 0.044)))
        d = suma(0.016, d, elip(p, (0, -0.118, 1.712), (0.044, 0.044, 0.026)))                                      # pera
        d = suma(0.020, d, elip(q, (0.024, -0.160, 1.748), (0.030, 0.022, 0.024)))                                   # belfos
        d = suma(0.018, d, cinta(q, [(0.026, -0.120, 1.872), (0.058, -0.112, 1.876), (0.092, -0.082, 1.850)], [0.011, 0.0125, 0.006]))   # cejas mansas
        d = suma(0.03, d, cuello_pelo(p, 0.064, 0.094, 1.68, -0.012)); d = suma(0.024, d, elip(p, (0, 0.01, 1.655), (0.096, 0.090, 0.050)))
        d = resta(0.010, d, elip(q, EO, RO * 1.02))
        d = suma(0.004, d, parpados(q, EO, RO, MIRA, 36, -42, -12))
        a, b = orej(p); return resta(0.007, suma(0.016, d, a), b)
    BO = sobre(cara, [(0, -0.180, 1.7300), (0.016, -0.176, 1.7225), (0.034, -0.164, 1.7205), (0.052, -0.142, 1.7265), (0.066, -0.122, 1.7380), (0.075, -0.110, 1.7500)])
    def boca(p):
        return np.minimum(cinta(sim(p), BO, [0.0042, 0.0050, 0.0052, 0.0052, 0.0046, 0.0032]), cono(sim(p), (0, -0.189, 1.752), (0, -0.182, 1.730), 0.0032, 0.0040))
    def risa(p):                                                       # la boca entreabierta, con la lengua
        x, y, z = sim(p).T; return np.maximum(cruza(0.004, z - 1.7225 + 0.05 * x, 1.7035 + 13.0 * x * x - z), np.maximum(y + 0.115, -(cara(p) + 0.014)))
    def piel(p):
        return suma(0.004, resta(0.005, resta(0.006, cara(p), boca(p)), risa(p)), nariz(p))
    def peso(P):
        q = sim(P.astype(F))
        return 1 + 1.4 * (1 - suave(0.004, 0.02, np.abs(elip(q, EO, RO * 1.2)))) + 0.9 * (1 - suave(0.0, 0.01, boca(P.astype(F)))) - 0.4 * (P[:, 1] > 0.02)
    def claro(p):
        q = sim(p); return np.maximum(np.minimum(elip(p, (0, -0.150, 1.742), (0.078, 0.075, 0.047)), elip(p, (0, -0.13, 1.708), (0.050, 0.06, 0.034))), 0.0035 - nariz(p))
    zs = Piel(piel)
    zs.cortar(claro, 1).cortar(lambda p: nariz(p) - 0.0012, 2, (0, 1)).cortar(lambda p: boca(p) - 0.0010, 3, (0, 1)).cortar(lambda p: np.maximum(risa(p) - 0.0014, cara(p) + 0.0030), 5, (0, 1, 3)).cortar(lambda p: orej(p)[1] - 0.0015, 4)
    def pardo(V, N):
        c = mezcla('#a8683a', '#6e3d20', suave(1.80, 1.90, V[:, 2] + 0.45 * V[:, 1]) * 0.85)
        c = mezcla(c, '#7a4022', 0.6 * suave(0.0, 0.10, V[:, 1])); c = mezcla(c, '#c9634a', 0.55 * (1 - suave(0.4, 1.2, lar((sim(V) - np.array([0.096, -0.095, 1.752])) / np.array([0.034, 0.05, 0.026])))))
        c = mezcla(c, '#5a2f1a', 0.7 * (1 - suave(0.0, 0.020, np.abs(elip(sim(V), EO, RO))))); return mezcla(c, '#5a311b', 0.8 * suave(1.68, 1.59, V[:, 2]))
    ms = zs.mallas({0: ('A', pardo), 1: ('B', lambda V, N: mezcla(mezcla('#f2d3a6', '#d09a66', suave(1.745, 1.70, V[:, 2]) * 0.7), '#fbe6c4', 0.0 * V[:, 0])),
                    2: ('C', lambda V, N: mezcla('#120a0a', '#6a4a48', suave(0.2, 0.95, N[:, 2]))), 3: ('C', '#24100f'),
                    4: ('B', lambda V, N: mezcla('#e8b98a', '#8a4a30', suave(1.92, 1.87, V[:, 2]) * 0.8)), 5: ('C', '#2a0d10')}, 1700, peso)
    ms.append(tubo([(0, -0.118, 1.7060), (0, -0.140, 1.7100), (0, -0.158, 1.7090), (0, -0.168, 1.7060)], [0.020, 0.024, 0.021, 0.008], 8, ['#b84a58', '#e8707a', '#e8707a', '#e8707a'], 'D', ach=0.40))
    ms += [x for o in ojo(EO, RO, (0.16, -1, 0.02), ('#3a1c0a', '#a86428'), pupila=0.60, tam=0.80, borde='#1d0f08', seg=16, brillo=0.28) for x in par(o)]
    n, o2 = ('#7a4524', '#b87440'), ('#6e3d20', '#a8683a')
    ms += peinar(piel, [(0.0, -0.090, 1.900, (0.1, -0.2, 1), 0.055, 0.022, (0.012, -0.035, -0.01)), (-0.024, -0.078, 1.902, (-0.6, 0, 1), 0.046, 0.020, (-0.012, -0.02, 0)), (0.024, -0.075, 1.903, (0.7, 0, 1), 0.042, 0.020, (0.01, -0.01, 0))], n, sep=0.9)
    ms += gorguera([(a, 0.082, 1.672, 0.075, 0.044) for a in (-150, -112, -72, -36, 0, 36, 72, 112, 150, 180)], ('#7a4524', '#b06e3e'))
    return ms


# ===========================================================================================================
@cabeza('gato', bajar=0.026, escala=1.07, A='#a9abb4', B='#f6b3b3', C='#2a2628', D='#ffffff', Ojo='#ffffff')
def _gato():
    EO, RO = (0.056, -0.098, 1.798), 0.040; MIRA = (0.26, -1, 0.02)
    def nariz(p):
        return suma(0.006, elip(p, (0, -0.1590, 1.7630), (0.0135, 0.010, 0.0075)), elip(p, (0, -0.1590, 1.7560), (0.006, 0.008, 0.007)))
    def orej(p):
        a, b = oreja(sim(p), (0.074, -0.004, 1.862), 0.122, 0.058, 0.0105, rot(4, 24, 20), 0.95, 0.76, 0.7)
        m = np.minimum(elip(p, (-0.150, -0.02, 1.945), (0.019, 0.06, 0.015), rot(0, 30, 0)), elip(p, (-0.143, -0.02, 1.922), (0.011, 0.06, 0.009)))      # el mordisco de la derecha
        return resta(0.002, a, m), b
    def cara(p):
        q = sim(p)
        d = suma(0.05, elip(p, (0, -0.010, 1.800), (0.118, 0.106, 0.094)), elip(p, (0, -0.050, 1.742), (0.088, 0.074, 0.056)))
        d = suma(0.026, d, cono(q, (0.075, -0.030, 1.752), (0.160, 0.010, 1.735), 0.046, 0.005, ((0.2, 1, 0), 0.65)))
        d = suma(0.012, d, cono(q, (0.070, -0.034, 1.728), (0.142, 0.004, 1.684), 0.042, 0.005, ((0.2, 1, 0), 0.65)))
        d = suma(0.026, d, cono(p, (0, -0.080, 1.775), (0, -0.142, 1.764), 0.038, 0.015))                             # puente de la nariz
        d = suma(0.016, d, elip(q, (0.021, -0.128, 1.742), (0.0275, 0.026, 0.021)))                                  # bigoteras
        d = suma(0.014, d, elip(p, (0, -0.112, 1.717), (0.022, 0.026, 0.017)))                                      # pera
        d = suma(0.018, d, cinta(q, [(0.020, -0.120, 1.826), (0.052, -0.118, 1.848), (0.094, -0.078, 1.852)], [0.008, 0.0115, 0.005]))
        d = suma(0.03, d, cuello_pelo(p, 0.050, 0.070, 1.69, -0.014)); d = suma(0.04, d, elip(p, (0, 0.025, 1.740), (0.076, 0.062, 0.068)))
        d = resta(0.010, d, elip(q, EO, RO * 1.02))
        d = suma(0.004, d, parpados(q, EO, RO, MIRA, 26, -30, 16, g=0.0055))
        a, b = orej(p); return resta(0.005, suma(0.016, d, a), b)
    BO = sobre(cara, [(0, -0.150, 1.7345), (0.010, -0.146, 1.7265), (0.022, -0.142, 1.7225), (0.036, -0.128, 1.7245), (0.047, -0.114, 1.7315), (0.055, -0.104, 1.7400)])
    def boca(p):
        return np.minimum(cinta(sim(p), BO, [0.0034, 0.0038, 0.0040, 0.0038, 0.0034, 0.0024]), cono(p, (0, -0.155, 1.752), (0, -0.150, 1.734), 0.0026, 0.0034))
    def piel(p):
        return suma(0.003, resta(0.005, cara(p), boca(p)), nariz(p))
    def peso(P):
        q = sim(P.astype(F))
        return 1 + 1.4 * (1 - suave(0.004, 0.02, np.abs(elip(q, EO, RO * 1.2)))) + 1.0 * (1 - suave(0.0, 0.01, boca(P.astype(F)))) - 0.5 * (P[:, 1] > 0.02)
    def blanco(p):
        q = sim(p); x, y, z = q.T
        a = np.minimum(elip(q, (0.020, -0.135, 1.738), (0.036, 0.040, 0.0265)), np.maximum(z - 1.722 + 0.35 * x, y + 0.03))
        b = np.maximum(np.maximum(x - 0.002 - 0.11 * np.maximum(1.850 - z, 0), 1.75 - z), y + 0.05)                   # y la lista de la frente al hocico
        return np.maximum(np.minimum(a, b), 0.003 - nariz(p))
    def rayas(p):                                                      # atigrado: la M de la frente, los cachetes, el lomo
        q = sim(p); x, y, z = q.T; d = None
        for pts, w in (([(0.017, -0.12, 1.850), (0.015, -0.09, 1.890), (0.012, -0.03, 1.905), (0.012, 0.05, 1.880)], (0.004, 0.0075, 0.0065, 0.003)),
                       ([(0.040, -0.12, 1.858), (0.042, -0.08, 1.885), (0.038, -0.02, 1.898), (0.036, 0.05, 1.870)], (0.003, 0.0070, 0.0065, 0.003)),
                       ([(0.092, -0.085, 1.780), (0.118, -0.040, 1.784), (0.128, 0.010, 1.795)], (0.002, 0.0075, 0.003)), ([(0.088, -0.085, 1.758), (0.112, -0.040, 1.756), (0.140, -0.005, 1.758)], (0.002, 0.0075, 0.003)),
                       ([(0.0, 0.09, 1.850), (0.05, 0.08, 1.845), (0.10, 0.03, 1.840)], (0.009, 0.008, 0.002)), ([(0.0, 0.10, 1.810), (0.06, 0.08, 1.800), (0.11, 0.03, 1.790)], (0.009, 0.008, 0.002)), ([(0.0, 0.09, 1.765), (0.06, 0.07, 1.755), (0.10, 0.03, 1.740)], (0.009, 0.008, 0.002))):
            a = sobre(cara, pts); e = cinta(q, a, w); d = e if d is None else np.minimum(d, e)
        return d
    zs = Piel(piel, simetrica=False, paso=0.0037)
    zs.cortar(blanco, 1).cortar(rayas, 5).cortar(lambda p: nariz(p) - 0.0010, 2, (0, 1)).cortar(lambda p: boca(p) - 0.0010, 3, (0, 1)).cortar(lambda p: np.maximum(orej(p)[1] - 0.002, 1.850 - p[:, 2]), 4, (0, 5))
    def gris(V, N):
        c = mezcla('#a9abb4', '#71737f', suave(1.80, 1.90, V[:, 2] + 0.3 * V[:, 1]) * 0.8); c = mezcla(c, '#5d5f6b', 0.6 * suave(0.0, 0.10, V[:, 1]))
        c = mezcla(c, '#1f1a22', 0.95 * (1 - suave(0.0005, 0.0075, np.abs(elip(sim(V), EO, RO)))))                    # delineado
        return mezcla(c, '#55565f', 0.7 * suave(1.66, 1.58, V[:, 2]))
    ms = zs.mallas({0: ('A', gris), 1: ('D', lambda V, N: mezcla('#ffffff', '#c9ccd8', suave(1.72, 1.66, V[:, 2]) * 0.8)), 2: ('B', lambda V, N: mezcla('#d9707c', '#ffb0b4', suave(0.0, 0.9, N[:, 2]))), 3: ('C', '#2a1216'),
                    4: ('B', lambda V, N: mezcla('#f6b3b3', '#8a4a58', suave(1.95, 1.875, V[:, 2]) * 0.85)), 5: ('C', lambda V, N: mezcla('#4a4a56', '#33323c', suave(0, 0.08, V[:, 1])))}, 1650, peso)
    for m in ms:
        if m.m == 'C': m.C = np.minimum(m.C, 1)
    ms += [x for o in ojo(EO, RO, (0.19, -1, 0.0), ('#2f7a12', '#c8ff4a'), pupila=0.58, tam=0.80, forma=0.5, borde='#142008', seg=16, brillo=0.26) for x in par(o)]
    # pestañas en la punta del ojo y bigotes finos
    for s in (-1, 1):
        for (dz, la) in ((0.012, 0.030), (0.002, 0.024)):
            b = np.array(EO) * np.array([s, 1, 1]) + np.array([s * 0.036, -0.012, 0.014 + dz * 0.6]); ms.append(mechon(b, (s * 1.0, -0.15, 0.55 + dz * 20), la, 0.0065, (0, -1, 0.2), ('#1f1a22', '#1f1a22'), 0.5, (0, 0, 0.006), 2, 'C'))
        for k, (z0, dz) in enumerate(((1.750, 0.020), (1.743, 0.000), (1.736, -0.022))):
            b, no = poner(piel, s * 0.036, -0.145, z0, 0.002); e = b + np.array([s * 0.115, 0.012 + k * 0.004, dz]); m_ = (b + e) / 2 + np.array([0, -0.014, 0.008])
            ms.append(tubo([b, m_, e], [0.0018, 0.0016, 0.0005], 3, '#ffffff', 'D', tapas=False)); ms[-1].ao = 0
    n = ('#6a6c78', '#b4b6c0')
    ms += [x for o in peinar(piel, [(0.104, 0.020, 1.780, (0.75, 0.45, -0.4), 0.070, 0.030), (0.094, 0.045, 1.745, (0.55, 0.5, -0.8), 0.075, 0.032)], n, sep=0.22) for x in par(o)]
    ms += peinar(piel, [(0.0, -0.095, 1.882, (0.4, 0.2, 1), 0.048, 0.018, (0.02, -0.025, 0)), (-0.020, -0.085, 1.884, (-0.3, 0.3, 1), 0.040, 0.017, (0.012, -0.02, 0))], n, sep=0.8)
    ms += gorguera([(a, 0.060, 1.690, 0.070, 0.036) for a in (-72, -36, 0, 36, 72)], ('#c9ccd8', '#ffffff'), 'D')
    def gesto(V):                                                      # sonrisa torcida, ceja izquierda en alto
        k = suave(0.010, 0.045, V[:, 0]) * (1 - suave(0.060, 0.085, V[:, 0])) * (1 - suave(0.0, 0.028, np.abs(V[:, 2] - 1.730))) * suave(-0.07, -0.10, V[:, 1])
        V = V.copy(); V[:, 2] += 0.010 * k; return V
    ms.append(diente((0.026, BO[2][1] + 0.003, 1.7245), (0.0262, BO[2][1] + 0.002, 1.7110), 0.0042, 5))
    return torcer(ms, gesto)


# ===========================================================================================================
@cabeza('dragon', bajar=0.030, escala=1.08, A='#46b877', B='#ffd978', C='#1a1014', D='#fff0d0', Ojo='#ffffff')
def _dragon():
    EO, RO = (0.060, -0.106, 1.812), 0.027; MIRA = (0.40, -1, 0.0)
    def cuerpo(p):
        q = sim(p, 0.003)
        d = suma(0.05, elip(p, (0, 0.000, 1.798), (0.104, 0.116, 0.088)), elip(p, (0, -0.030, 1.735), (0.090, 0.090, 0.060)))
        d = suma(0.040, d, cono(p, (0, -0.090, 1.785), (0, -0.226, 1.764), 0.060, 0.037, ((0, 0, 1), 0.80)))               # trompa
        d = suma(0.020, d, elip(q, (0.022, -0.236, 1.782), (0.0175, 0.022, 0.0165)))                                   # ollares
        d = suma(0.014, d, cinta(p, [(0, -0.255, 1.768), (0, -0.20, 1.796), (0, -0.13, 1.822)], [0.006, 0.010, 0.006]))
        d = suma(0.014, d, cono(p, (0, -0.075, 1.700), (0, -0.206, 1.706), 0.054, 0.028, ((0, 0, 1), 0.72)))                # mandíbula
        d = suma(0.018, d, cinta(q, [(0.026, -0.156, 1.822), (0.058, -0.128, 1.850), (0.100, -0.068, 1.868), (0.140, 0.000, 1.892)], [0.010, 0.0165, 0.0150, 0.003]))   # arco de la ceja, termina en púa
        d = suma(0.022, d, cono(q, (0.082, -0.030, 1.755), (0.158, 0.050, 1.768), 0.030, 0.003)); d = suma(0.014, d, cono(q, (0.078, -0.025, 1.722), (0.138, 0.042, 1.700), 0.028, 0.003))   # púas de la quijada
        d = suma(0.05, d, cono(p, (0, 0.012, 1.50), (0, 0.000, 1.730), 0.062, 0.088))
        d = resta(0.004, d, elip(q, (0.026, -0.256, 1.786), (0.0075, 0.010, 0.0060)))
        d = resta(0.008, d, elip(q, EO, RO * 1.02))
        return suma(0.004, d, parpados(q, EO, RO, MIRA, 14, -36, 24, g=0.0058))
    ZM = lambda x, y: 1.7295 + 0.016 * suave(-0.125, -0.080, y) + 0.004 * np.sin(-y * 60)
    AL = lambda x, y: 0.0045 + 0.0135 * suave(-0.085, -0.19, y)
    boca = lambda p: tajo(p, cuerpo, ZM, AL, -0.075, 0.018)
    def piel(p):
        return resta(0.005, cuerpo(p), boca(p))
    def peso(P):
        q = sim(P.astype(F))
        return 1 + 1.4 * (1 - suave(0.004, 0.02, np.abs(elip(q, EO, RO * 1.2)))) + 0.7 * (1 - suave(0.0, 0.01, boca(P.astype(F)))) - 0.4 * (P[:, 1] > 0.03)
    def panza(p):
        x, y, z = sim(p).T; return np.maximum(np.maximum(z - 1.716 + 0.10 * np.maximum(-y - 0.12, 0), x - 0.046 - 0.012 * suave(1.70, 1.60, z)), y + 0.0)
    def junta(p):                                                      # entre placa y placa del cuello
        x, y, z = sim(p).T; t = z + 0.35 * x * x / 0.05 + 0.55 * np.maximum(-y - 0.075, 0); w = (t - 1.500) / 0.0215; return np.maximum(panza(p) - 0.0, np.abs(w - np.round(w)) * 0.0215 - 0.0026)
    zs = Piel(piel)
    zs.cortar(panza, 1).cortar(junta, 2, (1,)).cortar(lambda p: np.maximum(boca(p) - 0.0016, cuerpo(p) + 0.0030), 3, (0, 1, 2)).cortar(lambda p: elip(sim(p), (0.026, -0.256, 1.786), (0.0085, 0.011, 0.0070)), 4)
    def verde(V, N):
        c = mezcla('#46b877', '#1f7a4c', suave(1.77, 1.88, V[:, 2] + 0.2 * V[:, 1])); c = mezcla(c, '#17603c', 0.7 * suave(0.02, 0.11, V[:, 1]))
        q = sim(V); c = mezcla(c, '#f2c552', 0.9 * np.maximum(suave(0.112, 0.150, q[:, 0]), 0)); c = mezcla(c, '#0f4a30', 0.85 * (1 - suave(0.0, 0.018, np.abs(elip(q, EO, RO)))))
        return mezcla(c, '#2e8b57', 0.7 * suave(1.68, 1.58, V[:, 2]))
    ms = zs.mallas({0: ('A', verde), 1: ('B', lambda V, N: mezcla('#ffd978', '#d99a3c', suave(1.71, 1.58, V[:, 2]) * 0.7)), 2: ('B', '#8a5a1e'),
                    3: ('D', lambda V, N: mezcla('#4a1014', '#ff7a1a', suave(0.008, 0.017, -cuerpo(V.astype(F))))), 4: ('D', '#ff7a1a')}, 1450, peso)
    ms += [x for o in ojo(EO, RO, (0.33, -1, -0.02), ('#d94a00', '#ffe14a'), pupila=0.52, tam=0.78, forma=0.36, borde='#3a1400', seg=15, blanco='#ffe9a8') for x in par(o)]
    # cuernos grandes con anillos, y dos chicos
    def cuerno(pts, r, n, seg=7):
        P = spline(pts, n); K = len(P); rs, cs = [], []
        for i in range(K):
            t = i / (K - 1); rs.append(max(r * (1 - t) ** 0.8, 0.0012) * (1.07 if i % 2 == 0 and t < 0.75 else 0.95)); cs.append(mezcla('#8a5f34', '#fff0d0', suave(0.0, 0.55, t)) * (1.0 if i % 2 == 0 or t > 0.75 else 0.86))
        return tubo(P, rs, seg, cs, 'D')
    ms += [x for o in (cuerno([(0.054, -0.010, 1.868), (0.078, 0.046, 1.930), (0.100, 0.120, 1.962), (0.108, 0.185, 2.020)], 0.0235, 9), cuerno([(0.088, 0.030, 1.835), (0.120, 0.078, 1.855), (0.146, 0.128, 1.890)], 0.0145, 4, 6)) for x in par(o)]
    # cresta de placas por el medio, de la frente a la nuca
    for y, z, dy, la, r in ((-0.112, 1.858, 0.25, 0.026, 0.0065), (-0.074, 1.880, 0.35, 0.040, 0.0080), (-0.026, 1.888, 0.45, 0.056, 0.0090), (0.028, 1.880, 0.6, 0.064, 0.0095), (0.076, 1.850, 0.9, 0.062, 0.0095), (0.106, 1.800, 1.3, 0.054, 0.0090), (0.100, 1.735, 2.2, 0.046, 0.0085)):
        b, no = poner(cuerpo, 0, y, z, 0.008); d = np.array([0, dy, 1.0]); d /= np.linalg.norm(d); ms.append(planos(diente(b, b + d * (la + 0.008), r, 4, ('#d9701e', '#ffd978'), 'B', ach=2.6), 50))
    # dientes
    for z, sg, L in ((1.7385, -1, ((0, 0.009), (16, 0.010), (34, 0.026), (56, 0.010), (72, 0.014), (81, 0.010))), (1.7190, 1, ((10, 0.009), (26, 0.019), (48, 0.009), (66, 0.012)))):
        for a, la in L:
            for s in ((-1, 1) if a else (1,)):
                (b, d), = encia(cuerpo, z, [a * s], (0, -0.185 if a < 50 else -0.13), 0.005); ms.append(diente(b, b + np.array([0, 0, sg * la]) + d * 0.003, 0.0048 + la * 0.09, 5, ach=0.8))
    return ms


# ===========================================================================================================
@cabeza('gallo', bajar=0.012, escala=1.06, A='#ffffff', B='#ff3a34', C='#1c1412', D='#ffb62e', Ojo='#ffffff')
def _gallo():
    EO, RO = (0.066, -0.090, 1.822), 0.030; MIRA = (0.55, -1, -0.02)
    def cresta(p):
        d = None
        for (y0, z0), (y1, z1), r in (((-0.092, 1.892), (-0.126, 1.944), 0.0170), ((-0.060, 1.905), (-0.078, 1.985), 0.0210), ((-0.018, 1.912), (-0.018, 2.006), 0.0220), ((0.026, 1.905), (0.045, 1.990), 0.0210), ((0.062, 1.888), (0.098, 1.948), 0.0190)):
            e = cono(p, (0, y0, z0), (0, y1, z1 - 0.008), r * 0.9, r * 0.98, ((1, 0, 0), 0.50)); d = e if d is None else suma(0.012, d, e)
        return suma(0.012, d, cinta(p, [(0, -0.100, 1.888), (0, -0.055, 1.918), (0, 0.0, 1.926), (0, 0.040, 1.914), (0, 0.080, 1.878)], [0.018, 0.026, 0.028, 0.026, 0.016], ((1, 0, 0), 0.50)))
    def barbas(p):
        q = sim(p); return suma(0.012, cono(q, (0.017, -0.122, 1.762), (0.026, -0.132, 1.698), 0.013, 0.0205, ((0, 1, 0), 0.60)), elip(q, (0.026, -0.132, 1.700), (0.0215, 0.013, 0.025)))
    def pico(p):
        a = cinta(p, [(0, -0.090, 1.812), (0, -0.148, 1.812), (0, -0.186, 1.794), (0, -0.202, 1.768)], [0.038, 0.0270, 0.0170, 0.0035], ((1, 0, 0), 0.82))
        b = cono(p, (0, -0.095, 1.786), (0, -0.168, 1.773), 0.029, 0.0080, ((0, 0, 1), 0.8)); return np.maximum(suma(0.004, a, b), p[:, 1] + 0.088)
    def cara(p):
        q = sim(p)
        d = suma(0.05, elip(p, (0, -0.012, 1.822), (0.098, 0.106, 0.096)), cono(p, (0, 0.010, 1.52), (0, 0.004, 1.760), 0.060, 0.082))
        d = suma(0.012, d, elip(q, (0.070, -0.066, 1.808), (0.036, 0.044, 0.040)))                                    # carúncula roja
        d = suma(0.012, d, cinta(q, [(0.030, -0.122, 1.848), (0.066, -0.112, 1.858), (0.098, -0.064, 1.848)], [0.007, 0.0115, 0.006]))
        d = resta(0.008, d, elip(q, EO, RO * 1.02))
        return suma(0.004, d, parpados(q, EO, RO, MIRA, 4, -38, 6, g=0.0058))                                          # mira de arriba, entrecerrado
    BO = sobre(pico, [(0, -0.186, 1.7755), (0.010, -0.170, 1.7805), (0.018, -0.145, 1.7850), (0.026, -0.115, 1.7835), (0.031, -0.100, 1.7780)])
    boca = lambda p: cinta(sim(p), BO, [0.0026, 0.0034, 0.0036, 0.0034, 0.0026])
    hoyo = lambda p: elip(sim(p), (0.021, -0.142, 1.822), (0.006, 0.009, 0.004))
    def piel(p):
        d = suma(0.007, cara(p), pico(p)); d = suma(0.010, d, cresta(p)); d = suma(0.006, d, barbas(p)); return resta(0.003, resta(0.004, d, boca(p)), hoyo(p))
    def peso(P):
        q = sim(P.astype(F))
        return 1 + 1.4 * (1 - suave(0.004, 0.02, np.abs(elip(q, EO, RO * 1.2)))) + 0.8 * (1 - suave(0.0, 0.01, boca(P.astype(F)))) - 0.4 * (P[:, 1] > 0.02) * (P[:, 2] < 1.88)
    zs = Piel(piel)
    def rojo(p):
        q = sim(p); a = elip(q, (0.076, -0.082, 1.812), (0.050, 0.062, 0.047), rot(0, 0, 25)); b = np.maximum(np.maximum(p[:, 1] + 0.075, q[:, 0] - 0.05), np.abs(p[:, 2] - 1.80) - 0.045)
        return np.minimum(np.minimum(np.minimum(a, b), cresta(p) - 0.0035), barbas(p) - 0.003)
    zs.cortar(rojo, 1).cortar(lambda p: np.maximum(pico(p) - 0.0025, -(barbas(p) - 0.001)), 2, (0, 1)).cortar(lambda p: np.minimum(boca(p), hoyo(p)) - 0.0008, 3, (0, 1, 2))
    def carne(V, N):
        c = mezcla('#ff3a34', '#b3121c', suave(1.95, 1.89, V[:, 2]) * (V[:, 2] > 1.87) * 0.75 + suave(1.735, 1.77, V[:, 2]) * (V[:, 2] < 1.80) * (V[:, 1] < -0.1) * 0.5)
        c = mezcla(c, '#ff6a50', 0.6 * suave(1.965, 2.01, V[:, 2])); return mezcla(c, '#8f0f1a', 0.75 * (1 - suave(0.0, 0.014, np.abs(elip(sim(V), EO, RO)))))
    ms = zs.mallas({0: ('A', lambda V, N: mezcla('#ffffff', '#e2cfae', suave(1.78, 1.60, V[:, 2]) * 0.9)), 1: ('B', carne),
                    2: ('D', lambda V, N: mezcla(mezcla('#ffb62e', '#d9731a', suave(-0.15, -0.09, V[:, 1])), '#ffd873', 0.6 * suave(0.3, 0.95, N[:, 2]))), 3: ('C', '#4a1a0c')}, 1550, peso)
    ms += [x for o in ojo(EO, RO, (0.42, -1, -0.10), ('#b84a00', '#ffb52e'), pupila=0.44, tam=0.72, borde='#2a1005', seg=15) for x in par(o)]
    # plumas: copete en la nuca y esclavina en tres vueltas, doradas en la raíz
    bl, do = ('#e8c48a', '#ffffff'), ('#d98a2e', '#ffe9b8')
    ms += [x for o in peinar(piel, [(0.080, 0.030, 1.830, (0.3, 0.9, -0.5), 0.085, 0.032), (0.088, 0.010, 1.785, (0.4, 0.7, -0.8), 0.085, 0.034), (0.040, 0.085, 1.840, (0.15, 0.8, -0.6), 0.085, 0.034), (0.045, 0.085, 1.785, (0.2, 0.6, -0.9), 0.095, 0.036)], bl, sep=0.25) for x in par(o)]
    ms += gorguera([(a, 0.066, 1.655, 0.125, 0.044) for a in range(-160, 200, 40)], do, 'D')
    ms += gorguera([(a, 0.072, 1.700, 0.110, 0.042) for a in range(-140, 200, 40)], bl)
    ms += gorguera([(a, 0.074, 1.745, 0.095, 0.036) for a in (-105, -65, -28, 28, 65, 105)], ('#f0d8ae', '#ffffff'), fuera=0.25)
    return ms


def calco(poli, f, alto=0.002, bisel=0.001, paso=0.035, m='C', col='#ffffff', hundir=0.002, borde=0.55, filo=35):
    # chapita recortada [(x, z)] apoyada sobre el frente y = f(x, z), con el canto biselado
    P = np.asarray(poli, float); n = len(P)
    if 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]) < 0: P = P[::-1]
    tg = np.roll(P, -1, 0) - np.roll(P, 1, 0); ni = np.stack([-tg[:, 1], tg[:, 0]], 1); ni /= np.maximum(np.linalg.norm(ni, axis=1, keepdims=True), 1e-9)
    I = P + ni * bisel; lo, hi = I.min(0), I.max(0)
    def dentro(q):
        s = False
        for i in range(n):
            (x1, y1), (x2, y2) = I[i], I[(i + 1) % n]
            if (y1 > q[1]) != (y2 > q[1]) and q[0] < (x2 - x1) * (q[1] - y1) / (y2 - y1) + x1: s = not s
        return s
    g = [(x, y) for x in np.arange(lo[0] + paso * 0.6, hi[0], paso) for y in np.arange(lo[1] + paso * 0.6, hi[1], paso)]
    g = [q for q in g if dentro(q) and np.linalg.norm(I - q, axis=1).min() > paso * 0.4]
    r = delaunay_2d_cdt([Vector(q) for q in I] + [Vector(q) for q in g], [(i, (i + 1) % n) for i in range(n)], [list(range(n))], 1, 1e-7)
    uv = np.array([(q.x, q.y) for q in r[0]]); T = [(t[0], t[k], t[k + 1]) for t in r[2] for k in range(1, len(t) - 1)]; k1 = len(uv); k0 = k1 + n
    y = lambda q: np.array([f(*a) for a in q]); V = np.concatenate([np.stack([uv[:, 0], y(uv) - alto, uv[:, 1]], 1), np.stack([P[:, 0], y(P) - alto + bisel * 0.8, P[:, 1]], 1), np.stack([P[:, 0], y(P) + hundir, P[:, 1]], 1)])
    ii = [int(np.argmin(np.linalg.norm(uv - q, axis=1))) for q in I]
    for i in range(n):
        j = (i + 1) % n; T += [(k1 + i, k1 + j, ii[j]), (k1 + i, ii[j], ii[i]), (k0 + i, k0 + j, k1 + j), (k0 + i, k1 + j, k1 + i)]
    C = col(V) if callable(col) else np.tile(hx(col), (len(V), 1)); C = np.array(C, float); C[k1:] *= borde
    return planos(Malla(V, np.array([t for t in T if len(set(t)) == 3]), None, C, m), filo)


def redondo(cx, cz, rx, rz, n=12, a0=0, a1=360, e=2.0):
    # contorno de óvalo (e = 2), de rectángulo de puntas redondas (e = 4) o un arco de él
    A = np.radians(np.linspace(a0, a1, n, endpoint=a1 - a0 < 360)); c, s = np.cos(A), np.sin(A)
    return [(cx + rx * np.sign(u) * abs(u) ** (2 / e), cz + rz * np.sign(v) * abs(v) ** (2 / e)) for u, v in zip(c, s)]


# ===========================================================================================================
@cabeza('robot', bajar=0.026, escala=1.07, A='#ffa24a', B='#3a3d44', C='#1c1e23', D='#9a4a1c', Metal='#ffffff', Luz='#eaffff')
def _robot():
    def cuerpo(p):
        q = sim(p); d = caja(p, (0, 0.000, 1.815), (0.112, 0.102, 0.084), 0.030)
        d = suma(0.020, d, caja(p, (0, 0.004, 1.885), (0.070, 0.066, 0.030), 0.022))
        d = suma(0.016, d, caja(q, (0.052, -0.080, 1.866), (0.048, 0.034, 0.011), 0.009, rot(0, 9, 0)))                # visera de chapa sobre los faros
        d = suma(0.004, d, caja(p, (0, 0.004, 1.770), (0.1155, 0.106, 0.006), 0.005))                              # costilla de refuerzo
        for c, r in (((0.128, -0.045, 1.850), 0.030), ((-0.040, -0.030, 1.940), 0.036), ((-0.130, 0.050, 1.815), 0.034), ((0.060, 0.125, 1.840), 0.040), ((-0.095, -0.122, 1.745), 0.020), ((0.105, 0.020, 1.905), 0.026)):
            d = resta(0.014, d, elip(p, c, r))                                                                     # abolladuras
        return d
    def quijada(p):
        d = caja(p, (0.004, -0.014, 1.706), (0.090, 0.090, 0.030), 0.018, rot(0, 2.5, 0)); return resta(0.012, d, elip(p, (-0.095, -0.080, 1.690), 0.024))
    def nucleo(p):
        return caja(p, (0, 0.0, 1.735), (0.078, 0.080, 0.025), 0.01)
    piel = lambda p: suma(0.003, cuerpo(p), quijada(p), nucleo(p))
    borde = lambda p: ruido(p, 34) + 0.45 * ruido(p, 90, 3)
    oxido = lambda p: 0.60 + 2.2 * np.clip(np.abs(p[:, 2] - 1.790) - 0.05, -0.05, 0.02) * -10 * 0.6 - borde(p)
    zs = Piel(piel, simetrica=False, paso=0.0042)
    zs.cortar(lambda p: np.maximum(p[:, 2] - 1.7385, 0.0) + quijada(p) - 0.0012, 1).cortar(lambda p: np.maximum(nucleo(p) - 0.001, -np.minimum(cuerpo(p), quijada(p)) + 0.001), 2, (0, 1))
    zs.cortar(oxido, 3).cortar(lambda p: 0.25 - ruido(p, 34) - 0.45 * ruido(p, 90, 3) + oxido(p) * 0 + 0.72, 4, (3,))
    def nar(V, N):
        c = mezcla('#ff9a3c', '#d9661a', suave(1.86, 1.74, V[:, 2])); c = mezcla(c, '#b04a14', 0.55 * suave(0.02, 0.10, V[:, 1])); return mezcla(c, '#7a3412', 0.55 * suave(0.05, 0.5, -oxido(V.astype(F)) + 0.1) + 0.4 * suave(1.76, 1.735, V[:, 2]))
    ms = zs.mallas({0: ('A', nar), 1: ('Metal', lambda V, N: mezcla('#c9d0d9', '#7d7f86', suave(1.73, 1.68, V[:, 2]))), 2: ('B', '#23252a'),
                    3: ('D', lambda V, N: mezcla('#8a4218', '#5a2a14', suave(-0.3, 0.6, ruido(V, 120)))), 4: ('Metal', '#a5a7ab')}, 1150, pc=0.35)
    # faros: uno grande y sano, el otro más chico, con el párpado de chapa caído
    for x, z, r, lu, ab in ((0.050, 1.812, 0.043, ('#a8fbff', '#2fc4de'), 128), (-0.052, 1.808, 0.036, ('#8ff0fa', '#1f9fba'), 168)):
        c = (x, -0.094, z); e = (0.10 if x > 0 else -0.16, -1, -0.02)
        ms.append(torno([(r * 1.10, 0, '#6d747e'), (r * 1.14, 0.012, '#dfe5ec'), (r * 1.06, 0.020, '#ffffff'), (r * 0.90, 0.020, '#8a919b'), (r * 0.84, 0.010, '#2a2d33')], 16, c=c, eje=e, arriba=(0, 0, 1)))
        ms.append(torno([(r * 0.86, 0.0100, '#0e2a33'), (r * 0.62, 0.0150, lu[1]), (r * 0.30, 0.0185, lu[0]), (0, 0.0195, '#eaffff')], 14, m='Luz', c=c, eje=e, arriba=(0, 0, 1), filo=80)); ms[-1].ao = 0.2
        B = base_de(e, (0, 0, 1)); a0, a1 = math.radians(90 - ab / 2), math.radians(90 + ab / 2); n = 8; V, C = [], []
        gi = math.radians(8 if x > 0 else -14)
        for g, k in ((0.021, '#ffa24a'), (0.028, '#ff9a3c'), (0.012, '#7a3412')):                                   # párpado: medio disco con canto
            for i in range(n + 1):
                a = a0 + (a1 - a0) * i / n + gi; V.append(np.asarray(c) + B @ np.array([math.cos(a) * r * (1.12 if g != 0.028 else 0.98), math.sin(a) * r * (1.12 if g != 0.028 else 0.98), g])); C.append(hx(k))
        T = [(n + 1, n + 1 + i, n + 2 + i) for i in range(1, n)]
        for i in range(n): T += [(i, i + 1, n + 2 + i), (i, n + 2 + i, n + 1 + i)]
        T += [(n + 1, 2 * n + 1, 2 * n + 2), (n + 1, 2 * n + 2, 3 * n + 2)]
        o = Malla(V, T, None, np.array(C), 'A'); f = np.cross(o.V[o.T[:, 1]] - o.V[o.T[:, 0]], o.V[o.T[:, 2]] - o.V[o.T[:, 0]]); o.T = np.where(((f @ np.asarray(e)) < 0)[:, None], o.T[:, ::-1], o.T); ms.append(planos(o, 30))
    # boca: parrilla torcida, con una barra que falta
    fr = lambda x, z: -0.1035 + 0.0 * x
    ms.append(calco([(-0.058, 1.722), (0.055, 1.727), (0.066, 1.716), (0.058, 1.694), (-0.050, 1.690), (-0.062, 1.700)], fr, 0.0012, 0.0008, 0.09, 'C', '#141519'))
    for k in range(8):
        x = -0.047 + k * 0.0145
        if k != 2: ms.append(calco([(x - 0.0042, 1.6935 + k * 0.0004), (x + 0.0042, 1.6935 + k * 0.0004), (x + 0.0042 + (0.002 if k == 5 else 0), 1.7205 + k * 0.0006), (x - 0.0042 + (0.002 if k == 5 else 0), 1.7205 + k * 0.0006)], fr, 0.0060, 0.0018, 0.09, 'Metal', '#e6ebf1'))
    # parche atornillado en la frente, remaches, bulones en las orejas, escape y antena torcida
    ms.append(panel(cuerpo, (0, 0, 1.80), [(-58, 28), (-26, 30), (-22, 46), (-52, 44)], 0.004, 0.0015, m='Metal', col='#aeb5be', paso=30))
    for u, v in ((-53, 30.5), (-29, 32), (-27, 43.5), (-49, 41.5), (16, 40), (50, 36), (-80, 0), (80, 0), (-80, -10), (80, -10), (180, 12), (150, 12), (-150, 12)):
        d = dirs([(u, v)])[0]; o = np.array([0, 0, 1.80]); b = o + d * rayo(cuerpo, o, [d])[0]; n_ = unidad(grad(cuerpo, b[None], 0.004))[0]; ms.append(torno([(0.0066, 0.0002, '#7d848e'), (0.0050, 0.0045 + 0.002 * (v > 25 and u < 0), '#e6ebf1'), (0, 0.0060 + 0.002 * (v > 25 and u < 0), '#ffffff')], 6, c=b, eje=n_, filo=60))
    for s in (-1, 1):
        ms.append(torno([(0.034, 0, '#5c5f66'), (0.034, 0.012, '#aeb5be'), (0.026, 0.016, '#c9d0d9'), (0.026, 0.026, '#c9d0d9'), (0.020, 0.030, '#ffffff'), (0, 0.030, '#dfe5ec')], 6 if s > 0 else 10, c=(s * 0.106, 0.006, 1.812), eje=(s, 0, 0)))
    ms.append(torno([(0.013, 0, '#5c4a3c'), (0.013, 0.050, '#a5a7ab'), (0.016, 0.052, '#c9d0d9'), (0.016, 0.060, '#8a6a50'), (0.011, 0.060, '#1c1e23'), (0.010, 0.045, '#0e0f12'), (0, 0.045, '#0e0f12')], 8, c=(-0.070, 0.062, 1.880), eje=(-0.18, 0.35, 1)))
    ms.append(torno([(0.016, 0, '#5c5f66'), (0.015, 0.012, '#c9d0d9'), (0.007, 0.016, '#8a919b')], 8, c=(0.040, 0.020, 1.908), eje=(0.1, 0, 1)))
    ms.append(tubo([(0.040, 0.020, 1.915), (0.046, 0.022, 1.955), (0.034, 0.024, 1.980), (0.056, 0.026, 2.020)], [0.0042, 0.0038, 0.0036, 0.0034], 5, '#aeb5be', 'Metal', tapas=False))
    ms.append(torno([(0.004, -0.013, '#3aa0b0'), (0.0125, -0.006, '#7df9ff'), (0.0140, 0.002, '#b8ffff'), (0.009, 0.011, '#eaffff'), (0, 0.014, '#ffffff')], 8, m='Luz', c=(0.060, 0.026, 2.030), eje=(0.35, 0, 1), filo=80)); ms[-1].ao = 0
    return ms + cuello_mec(c1='#8a9099', r=0.058)


# ===========================================================================================================
@cabeza('androide', bajar=0.020, escala=1.07, A='#ffd76a', B='#1a1b22', C='#0c0d12', Metal='#fff3c4', Luz='#d8ffff')
def _androide():
    def craneo(p):
        q = sim(p)
        d = suma(0.05, elip(p, (0, 0.002, 1.818), (0.098, 0.118, 0.100)), cono(p, (0, -0.052, 1.775), (0, -0.082, 1.698), 0.072, 0.030))
        d = suma(0.025, d, elip(q, (0.050, -0.086, 1.764), (0.030, 0.030, 0.018), rot(0, 28, 0)))                      # pómulos
        d = suma(0.016, d, cinta(p, [(0, -0.126, 1.800), (0, -0.138, 1.762)], [0.007, 0.0105]))                    # nariz
        d = suma(0.007, d, elip(p, (0, -0.119, 1.7325), (0.0185, 0.011, 0.0050)), elip(p, (0, -0.117, 1.7225), (0.0155, 0.011, 0.0055)))   # labios
        d = suma(0.014, d, elip(p, (0, -0.101, 1.698), (0.016, 0.012, 0.010)))
        return suma(0.016, d, cinta(q, [(0.012, -0.124, 1.836), (0.052, -0.110, 1.842), (0.090, -0.060, 1.836)], [0.006, 0.010, 0.006]))
    def alas(p):                                                       # dos aletas que peinan hacia atrás y la cresta
        q = sim(p); a = cono(q, (0.094, 0.004, 1.806), (0.112, 0.150, 1.912), 0.027, 0.003, ((1, 0, 0), 0.34)); b = cono(q, (0.092, 0.010, 1.784), (0.108, 0.122, 1.826), 0.018, 0.002, ((1, 0, 0), 0.40))
        c = cinta(p, [(0, -0.098, 1.880), (0, -0.040, 1.918), (0, 0.040, 1.925), (0, 0.140, 1.935)], [0.004, 0.016, 0.020, 0.002], ((1, 0, 0), 0.42)); return suma(0.006, suma(0.008, a, b), c)
    def visor(p):
        x, y, z = sim(p).T; return np.maximum(np.maximum(np.abs(z - 1.7985 - 0.16 * x) - 0.0175 + 0.05 * np.maximum(x - 0.07, 0) + 0.10 * np.maximum(0.018 - x, 0), y + 0.022), x - 0.12)
    cuello = lambda p: suma(0.02, cono(p, (0, 0.012, 1.50), (0, 0.004, 1.74), 0.048, 0.050), cono(p, (0, 0.012, 1.50), (0, 0.010, 1.60), 0.062, 0.050))
    LI = [sobre(craneo, l) for l in ([(0.0, -0.115, 1.868), (0.022, -0.110, 1.872), (0.050, -0.085, 1.880), (0.075, -0.030, 1.880), (0.080, 0.040, 1.868), (0.060, 0.090, 1.850)],
                                     [(0.072, -0.070, 1.782), (0.066, -0.080, 1.756), (0.045, -0.095, 1.728), (0.040, -0.085, 1.700)], [(0.0, 0.118, 1.800), (0.050, 0.100, 1.790), (0.090, 0.050, 1.775), (0.088, 0.0, 1.750)])]
    lineas = lambda p: np.minimum(np.minimum(cinta(sim(p), LI[0], [0.0032] * 6), cinta(sim(p), LI[1], [0.0032] * 4)), cinta(sim(p), LI[2], [0.0032] * 4))
    def piel(p):
        d = suma(0.008, craneo(p), alas(p)); d = resta(0.003, d, np.maximum(visor(p), -(craneo(p) + 0.0055))); d = resta(0.003, d, lineas(p)); return suma(0.004, d, cuello(p))
    peso = lambda P: 1 + 1.0 * (P[:, 1] < -0.07) * (P[:, 2] < 1.84) - 0.3 * (P[:, 1] > 0.05)
    zs = Piel(piel)
    zs.cortar(lambda p: np.maximum(visor(p) - 0.0008, craneo(p) + 0.0022), 1).cortar(lambda p: np.maximum(cuello(p) - 0.0012, -(np.minimum(craneo(p), alas(p)) - 0.0005)), 2)
    zs.cortar(lambda p: lineas(p) - 0.0002, 3)
    zs.cortar(lambda p: np.maximum(-p[:, 1] + 0.012 - 0.5 * (p[:, 2] - 1.76), p[:, 2] - 1.768), 4)                      # nuca y quijada negras
    oro = lambda V, N: mezcla(mezcla('#ffe08a', '#dca63c', suave(1.86, 1.69, V[:, 2])), '#fff3c4', 0.7 * suave(0.35, 0.95, N[:, 2]))
    ms = zs.mallas({0: ('Metal', oro), 1: ('C', '#0c0d12'), 2: ('B', lambda V, N: mezcla('#1a1b22', '#0e0f14', suave(1.68, 1.60, V[:, 2]))), 3: ('Luz', '#19a9c4'), 4: ('B', '#1a1b22')}, 1900, peso)
    # la mirada: dos trazos de luz adentro del visor, y una línea fina que los une
    dv = lambda p: craneo(p) + 0.0050; O = (0, -0.02, 1.79); Pz = lambda poli, al, col: panel(dv, O, poli, al, 0.0008, paso=22, m='Luz', col=col, redondeo=1.6)
    for s in (-1, 1): ms.append(Pz([(s * u, v) for u, v in ((9, 3.2), (24, 1.6), (44, 5.2), (50, 9.0), (28, 8.2), (12, 5.6))], 0.0026, '#4fdcf2')); ms[-1].ao = 0
    # vértebras doradas en el cuello, discos en las sienes y rombo en la frente
    for k in range(4):
        z = 1.590 + k * 0.026; ms.append(torno([(0.0545, 0, '#c98a2a'), (0.0585, 0.005, '#ffe08a'), (0.0545, 0.010, '#c98a2a')], 14, c=(0, 0.010 - k * 0.002, z), filo=80))
    for s in (-1, 1):
        ms.append(torno([(0.028, -0.004, '#c98a2a'), (0.028, 0.008, '#ffe08a'), (0.022, 0.012, '#fff3c4'), (0.017, 0.012, '#1a1b22'), (0.015, 0.008, '#1a1b22')], 14, c=(s * 0.094, -0.002, 1.803), eje=(s, 0, 0)))
        ms.append(torno([(0.014, 0.0085, '#1a9cb8'), (0.009, 0.012, '#4fdcf2'), (0, 0.013, '#b8ffff')], 10, m='Luz', c=(s * 0.094, -0.002, 1.803), eje=(s, 0, 0), filo=80)); ms[-1].ao = 0
    ms.append(panel(craneo, O, [(-4.2, 26), (0, 18), (4.2, 26), (0, 38)], 0.0035, 0.0015, paso=30, m='Luz', col='#4fdcf2')); ms[-1].ao = 0
    return ms


# ===========================================================================================================
@cabeza('tele', bajar=0.022, escala=1.06, A='#fff3d6', B='#5a4030', C='#5c5f66', D='#d08050', Metal='#ffffff', Luz='#ffffff', Vidrio='#2a6a62')
def _tele():
    Y0 = -0.100; CX = -0.024
    def caja_(p):
        d = caja(p, (0, -0.005, 1.812), (0.142, 0.095, 0.108), 0.030); d = suma(0.030, d, caja(p, (0, 0.085, 1.808), (0.095, 0.062, 0.075), 0.034))
        d = suma(0.006, d, caja(p, (CX, -0.094, 1.812), (0.103, 0.016, 0.093), 0.014))                                # marco de la pantalla
        return suma(0.006, d, caja(p, (0.112, -0.094, 1.812), (0.021, 0.012, 0.088), 0.010))                         # tablero de las perillas
    hueco = lambda p: caja(p, (CX, -0.112, 1.812), (0.090, 0.020, 0.079), 0.019)
    piel = lambda p: resta(0.005, caja_(p), hueco(p))
    zs = Piel(piel, simetrica=False, paso=0.0044)
    zs.cortar(lambda p: np.maximum(hueco(p) - 0.002, -(p[:, 1] + 0.1085)), 1)
    zs.cortar(lambda p: np.maximum(-(np.abs(p[:, 0]) - 0.1280), np.maximum(np.abs(p[:, 1] - 0.000) - 0.070, np.abs(p[:, 2] - 1.812) - 0.082)), 2)       # costados de madera
    def crema(V, N):
        c = mezcla('#efdcb4', '#c9a877', suave(1.90, 1.71, V[:, 2])); c = mezcla(c, '#b08a5a', 0.6 * suave(0.05, 0.13, V[:, 1])); return mezcla(c, '#fff3d6', 0.6 * suave(0.4, 0.95, N[:, 2]))
    ms = zs.mallas({0: ('A', crema), 1: ('C', '#24262c'), 2: ('D', lambda V, N: mezcla('#a85f2e', '#7a3f1c', 0.5 + 0.5 * np.sin(V[:, 2] * 260 + 5 * np.sin(V[:, 1] * 30))))}, 900, pc=0.3)
    ms += [caja_malla((0, 0.1462, 1.768 + 0.020 * k), (0.052 - 0.004 * abs(k - 2), 0.0016, 0.0045), None, '#2a1d16', 'B') for k in range(5)]
    # vidrio panzón: más claro al medio
    def fv(x, z):
        u, v = (x - CX) / 0.094, (z - 1.812) / 0.083; return -0.0960 - 0.0215 * max(0, 1 - 0.75 * u * u - 0.75 * v * v)
    def verde(V):
        k = np.clip(((V[:, 0] - CX) / 0.090) ** 2 + ((V[:, 2] - 1.812) / 0.080) ** 2, 0, 1); return mezcla('#2a6a62', '#071a1e', suave(0.05, 0.95, k))
    ms.append(calco(redondo(CX, 1.812, 0.0885, 0.0775, 24, e=5), fv, 0.0, 0.0004, 0.030, 'Vidrio', verde, borde=0.6, filo=80)); ms[-1].ao = 0.3
    # la cara prendida: ojos altos, uno guiña; sonrisa abierta con lengua, cachetes
    Lz = lambda poli, col, al=0.0022, pa=0.05: (ms.append(calco(poli, fv, al, 0.0008, pa, 'Luz', col, borde=0.8)), setattr(ms[-1], 'ao', 0))
    me = lambda V: mezcla('#1fc878', '#6fffb4', suave(1.77, 1.86, V[:, 2]))
    Lz(redondo(CX - 0.036, 1.838, 0.0135, 0.0225, 14), me); Lz(redondo(CX - 0.040, 1.846, 0.0045, 0.0065, 8), '#0a3a34', 0.0030)
    arco = lambda cx, cz, r, g, a0, a1, n: redondo(cx, cz, r, r * 0.85, n, a0, a1) + redondo(cx, cz - 0.002, r - g, (r - g) * 0.85, n, a0, a1)[::-1]
    Lz(arco(CX + 0.036, 1.824, 0.021, 0.0075, 12, 168, 9), me, pa=0.2)
    Lz([(CX - 0.042, 1.806), (CX - 0.020, 1.801), (CX, 1.7995), (CX + 0.022, 1.803), (CX + 0.046, 1.812), (CX + 0.041, 1.788), (CX + 0.024, 1.769), (CX + 0.002, 1.762), (CX - 0.020, 1.768), (CX - 0.036, 1.785)], me, pa=0.026)
    Lz([(CX - 0.018, 1.7765), (CX + 0.002, 1.7825), (CX + 0.024, 1.7785), (CX + 0.020, 1.7705), (CX + 0.002, 1.7650), (CX - 0.016, 1.7710)], '#e8406a', 0.0030)
    Lz([(CX - 0.055, 1.870), (CX - 0.045, 1.876), (CX - 0.026, 1.876), (CX - 0.027, 1.8705), (CX - 0.044, 1.8700), (CX - 0.052, 1.8655)], me); Lz([(CX + 0.020, 1.866), (CX + 0.036, 1.8705), (CX + 0.054, 1.867), (CX + 0.053, 1.861), (CX + 0.036, 1.8645), (CX + 0.021, 1.860)], me)
    for s in (-1, 1): Lz(redondo(CX + s * 0.063, 1.796, 0.0095, 0.0060, 8), '#e8507a')
    # reflejo pintado en la esquina del vidrio
    ms.append(calco([(CX + 0.050, 1.880), (CX + 0.078, 1.876), (CX + 0.080, 1.850), (CX + 0.073, 1.868)], fv, 0.0016, 0.0005, 0.2, 'Metal', '#ffffff')); ms[-1].ao = 0
    # perillas, parlante, antenas
    for z, r, g in ((1.866, 0.0155, 40), (1.824, 0.0155, -25)):
        ms.append(torno([(r * 1.15, 0, '#3a3d44'), (r * 1.15, 0.004, '#8a919b'), (r, 0.005, '#f2f5f8'), (r * 0.88, 0.017, '#d8dde4'), (0, 0.018, '#ffffff')], 10, c=(0.112, -0.105, z), eje=(0, -1, 0), arriba=(0, 0, 1)))
        a = math.radians(g); ms.append(caja_malla((0.112 - math.sin(a) * r * 0.45, -0.1235, z + math.cos(a) * r * 0.45), (0.0016, 0.0016, r * 0.45), rot(0, -g, 0), '#a8281e', 'D'))
    for k in range(4):
        z = 1.790 - k * 0.0125; ms.append(calco([(0.100, z - 0.0032), (0.124, z - 0.0032), (0.124, z + 0.0032), (0.100, z + 0.0032)], lambda x, z_: -0.1060, 0.0008, 0.0004, 0.2, 'C', '#2a1d16'))
    ms.append(torno([(0.034, -0.004, '#24262c'), (0.031, 0.012, '#4a4d55'), (0.020, 0.018, '#5c5f66'), (0, 0.020, '#5c5f66')], 12, m='C', c=(0, 0.015, 1.918)))
    for s, pts in ((-1, [(-0.010, 0.015, 1.930), (-0.060, 0.022, 2.000), (-0.105, 0.030, 2.062)]), (1, [(0.010, 0.015, 1.930), (0.052, 0.018, 1.990), (0.070, 0.020, 2.028), (0.112, 0.020, 2.040)])):
        ms.append(tubo(pts, [0.0044, 0.0036, 0.0030, 0.0030][:len(pts)], 5, '#d8dde4', 'Metal', tapas=False))
        ms.append(torno([(0.004, -0.010, '#d9303a'), (0.0110, -0.003, '#ff5a5a'), (0.0100, 0.005, '#ff7a70'), (0, 0.011, '#ffb0a0')], 8, m='A', c=pts[-1], eje=(s * 0.6, 0, 0.7), filo=80))
    for s in (-1, 1): ms.append(torno([(0.012, 0.0, '#3a2a20'), (0.015, 0.016, '#5a4030')], 6, m='B', c=(s * 0.100, -0.030, 1.694)))
    return ms + cuello_mec(c1='#8a9099')


def caja_malla(c, m, R=None, col='#ffffff', ran='A'):
    V = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * m; R = np.eye(3) if R is None else R
    T = [(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)]
    return planos(Malla(V @ R.T + np.asarray(c), T, None, col, ran), 30)


# ===========================================================================================================
@cabeza('alien', bajar=0.020, escala=1.05, A='#d2ff9e', C='#1f4a1a', Ojo='#ffffff')
def _alien():
    CO = np.array([0.057, -0.098, 1.792]); RE = np.array([0.038, 0.027, 0.054]); RO_ = rot(0, 30, 0) ; RO_ = rot(8, 0, 26) @ RO_
    def cuerpo(p):
        q = sim(p)
        d = suma(0.05, elip(p, (0, 0.018, 1.855), (0.136, 0.142, 0.108)), elip(q, (0.050, -0.030, 1.880), (0.078, 0.090, 0.070)))      # cerebro de dos lóbulos
        d = suma(0.05, d, cono(p, (0, -0.040, 1.785), (0, -0.092, 1.692), 0.082, 0.028))
        d = suma(0.022, d, elip(q, (0.056, -0.080, 1.736), (0.026, 0.028, 0.018)))                                   # pómulos
        d = suma(0.020, d, cinta(q, [(0.012, -0.112, 1.812), (0.044, -0.116, 1.848), (0.100, -0.076, 1.856)], [0.008, 0.015, 0.008]))        # ceño blando
        d = suma(0.012, d, elip(p, (0, -0.122, 1.746), (0.013, 0.012, 0.016)), elip(p, (0, -0.116, 1.712), (0.024, 0.012, 0.009)))
        d = suma(0.05, d, suma(0.03, cono(p, (0, 0.010, 1.50), (0, 0.004, 1.74), 0.040, 0.044), cono(p, (0, 0.010, 1.48), (0, 0.010, 1.585), 0.066, 0.044)))
        for a in (0.0,):
            d = resta(0.020, d, cinta(p, [(0, -0.130, 1.880), (0, -0.090, 1.955), (0, 0.020, 1.985), (0, 0.130, 1.940), (0, 0.170, 1.860)], [0.004, 0.012, 0.014, 0.012, 0.004]))      # surco
        d = resta(0.012, d, elip(q, CO + np.array([0, -0.004, 0]), RE * 1.0, RO_)); return resta(0.004, d, elip(q, (0.0055, -0.136, 1.742), (0.0025, 0.008, 0.0048), rot(0, -18, 0)))
    BO = sobre(cuerpo, [(-0.026, -0.110, 1.7145), (-0.012, -0.120, 1.7115), (0.004, -0.122, 1.7115), (0.020, -0.116, 1.7155), (0.034, -0.100, 1.7245)])
    boca = lambda p: cinta(p, BO, [0.0022, 0.0034, 0.0038, 0.0036, 0.0022])
    piel = lambda p: resta(0.004, cuerpo(p), boca(p))
    oj = lambda p: elip(sim(p), CO, RE * 1.12, RO_)
    def pecas(p):                                                      # manchas del cráneo
        q = sim(p); d = None
        for c, r in (((0.066, 0.020, 1.958), 0.021), ((0.105, 0.062, 1.915), 0.017), ((0.072, 0.120, 1.905), 0.019), ((0.112, -0.028, 1.908), 0.013)):
            c = sobre(cuerpo, [c])[0]; e = elip(q, c, r); d = e if d is None else np.minimum(d, e)
        return d
    zs = Piel(piel, lo=(-0.2, -0.26, 1.48), hi=(0.2, 0.22, 2.05), simetrica=False, paso=0.0040)
    zs.cortar(pecas, 1).cortar(lambda p: boca(p) - 0.0010, 2)
    def verde(V, N):
        c = mezcla('#9cf07a', '#4fb04a', suave(1.84, 1.97, V[:, 2])); c = mezcla(c, '#3f9a48', 0.6 * suave(0.03, 0.14, V[:, 1])); c = mezcla(c, '#d2ff9e', 0.6 * suave(1.78, 1.70, V[:, 2]) * (V[:, 1] < -0.05))
        c = mezcla(c, '#2f7a3a', 0.85 * (1 - suave(0.0, 0.020, oj(V.astype(F))))); return mezcla(c, '#5fc23a', suave(1.67, 1.615, V[:, 2]))
    ms = zs.mallas({0: ('A', verde), 1: ('A', '#3f9a4a'), 2: ('C', '#16351a')}, 1650, lambda P: 1 + 2.0 * (np.abs(pecas(P.astype(F))) < 0.003) + 1.0 * (oj(P.astype(F)) < 0.02) + 0.8 * (P[:, 1] < -0.09) * (P[:, 2] < 1.77))
    for s in (1, -1):                                                  # ojos: negro con un fondo violeta y el brillo grande
        for o in ojo((0, 0, 0), 1.0, (0, -1, 0), ('#0a0812', '#5a3fb8'), blanco='#0a0812', pupila=0.55, tam=0.90, borde='#0d0a18', seg=18, brillo=0.0, abertura=110, sombra=0.2, pup_col='#050408'):
            V = o.V * RE; N = o.N / RE; N /= np.linalg.norm(N, axis=1, keepdims=True); R = RO_; o.V, o.N = V @ R.T + CO, N @ R.T
            if s < 0: o = o.espejo()
            ms.append(o)
        for (u, w, a, b) in ((-0.30, 0.46, 0.0105, 0.0145), (0.26, -0.42, 0.0045, 0.0065)):                             # el brillo va del mismo lado en los dos
            u = u * s if s < 0 else u; d = np.array([u, -math.sqrt(1 - u * u - w * w), w]); n = 10
            P = np.array([d * RE * 1.03] + [(d * RE * 1.02 + np.array([math.cos(t) * a, 0, math.sin(t) * b])) for t in 2 * np.pi * np.arange(n) / n]); P[1:, 1] = -np.sqrt(np.maximum(1 - (P[1:, 0] / RE[0]) ** 2 - (P[1:, 2] / RE[2]) ** 2, 0)) * RE[1] * 1.03
            nn = d / RE; nn /= np.linalg.norm(nn); V = P @ RO_.T + CO; o = Malla(V, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], np.tile(RO_ @ nn, (n + 1, 1)), '#ffffff', 'Ojo', ao=0); ms.append(o if s > 0 else o.espejo())
    return ms


# ===========================================================================================================
@cabeza('calavera', bajar=0.012, escala=1.04, A='#fff8ea', B='#ff4fa8', C='#1a1016', D='#ff8a1e', Pinta='#19c2b0', Ojo='#fffdf2', Luz='#ff5fb0')
def _calavera():
    OC, OR = np.array([0.0465, -0.118, 1.7830]), np.array([0.0315, 0.040, 0.0285]); OG = rot(0, 10, 0)
    orb = lambda p: elip(sim(p), OC, OR, OG)
    nar = lambda p: suma(0.004, cono(sim(p), (0.0065, -0.140, 1.7385), (0.0015, -0.140, 1.7580), 0.0072, 0.0030))
    def hueso(p):
        q = sim(p)
        d = suma(0.03, elip(p, (0, -0.030, 1.808), (0.108, 0.112, 0.096)), elip(p, (0, -0.075, 1.765), (0.070, 0.055, 0.048)))
        d = suma(0.016, d, cinta(q, [(0.036, -0.112, 1.748), (0.066, -0.092, 1.752), (0.094, -0.046, 1.764)], [0.014, 0.0165, 0.011]))      # pómulo
        d = suma(0.018, d, cinta(q, [(0.010, -0.128, 1.818), (0.048, -0.122, 1.826), (0.084, -0.082, 1.818)], [0.010, 0.0135, 0.009]))      # arco de la ceja
        d = suma(0.014, d, cono(p, (0, -0.082, 1.750), (0, -0.090, 1.722), 0.052, 0.045))                             # maxilar
        j = cinta(q, [(0.088, -0.026, 1.752), (0.078, -0.036, 1.700), (0.050, -0.088, 1.676), (0.0, -0.106, 1.672)], [0.013, 0.0165, 0.0185, 0.0235]); d = suma(0.006, d, j)
        d = suma(0.010, d, elip(p, (0, -0.070, 1.706), (0.048, 0.046, 0.030)))                                      # el fondo oscuro de la boca
        d = resta(0.018, d, elip(q, (0.116, -0.062, 1.795), (0.018, 0.034, 0.026))); d = resta(0.014, d, elip(q, (0.078, -0.082, 1.716), (0.018, 0.030, 0.013)))
        ve = np.sin((p[:, 2] - 1.60) * 2 * math.pi / 0.028); d = suma(0.008, d, cono(p, (0, 0.004, 1.50), (0, 0.000, 1.75), 0.046, 0.042) - 0.0042 * ve)         # vértebras
        return d
    piel = lambda p: resta(0.004, resta(0.006, hueso(p), np.maximum(orb(p), -(hueso(p) + 0.030))), np.maximum(nar(p), -(hueso(p) + 0.014)))
    def pol(p, c, G=None):
        q = sim(p); x, z = q[:, 0] - c[0], q[:, 2] - c[1]
        return np.sqrt(x * x + z * z), np.arctan2(z, x)
    fr = lambda p: p[:, 1] + 0.035
    def petalos(p):                                                    # corona de pétalos alrededor de cada cuenca
        q = loc(sim(p), OC, OG); e = np.sqrt((q[:, 0] / OR[0]) ** 2 + (q[:, 2] / OR[2]) ** 2); a = np.arctan2(q[:, 2] / OR[2], q[:, 0] / OR[0]); return np.maximum((e - 1.17 - 0.20 * np.abs(np.cos(a * 4.5 + 0.4)) ** 0.7) * 0.028, fr(p))
    def flor(p, c, r, n, h=0.35, g=0.0):
        rr, a = np.sqrt((p[:, 0] - c[0]) ** 2 + (p[:, 2] - c[1]) ** 2), np.arctan2(p[:, 2] - c[1], p[:, 0] - c[0]); return np.maximum(rr - r * (1 - h + h * np.abs(np.cos((a + g) * n / 2))), fr(p))
    HC = (0, 1.8235)
    rulo = [sobre(hueso, [(x, y, z) for x, y, z in l]) for l in ([(0.052, -0.110, 1.734), (0.070, -0.090, 1.731), (0.086, -0.066, 1.739), (0.089, -0.058, 1.752), (0.080, -0.075, 1.756)],
                                                                 [(0.024, -0.118, 1.681), (0.040, -0.104, 1.676), (0.056, -0.086, 1.681), (0.060, -0.078, 1.692), (0.053, -0.085, 1.697)])]
    def lineas(p):
        q = sim(p); return np.minimum(cinta(q, rulo[0], [0.0014, 0.0030, 0.0030, 0.0026, 0.0014]), cinta(q, rulo[1], [0.0014, 0.0028, 0.0028, 0.0024, 0.0014]))
    boc = lambda p: np.maximum(np.maximum(np.abs(p[:, 2] - 1.7030 - 1.2 * p[:, 0] ** 2) - 0.0150, fr(p) + 0.020), np.abs(p[:, 0]) - 0.058)
    puntos = lambda p: np.minimum.reduce([np.maximum(np.sqrt((np.abs(p[:, 0]) - x) ** 2 + (p[:, 2] - z) ** 2) - r, fr(p)) for x, z, r in ((0.0, 1.7985, 0.0042), (0.014, 1.688 - 0.028, 0.0034), (0.090, 1.808, 0.0040), (0.094, 1.794, 0.0032))])
    zs = Piel(piel, paso=0.0030)
    zs.cortar(petalos, 1).cortar(lambda p: flor(p, HC, 0.0205, 5, 0.42, 0.31), 2).cortar(lambda p: flor(p, HC, 0.0070, 9, 0.0), 1, (2,)).cortar(lambda p: flor(p, (0, 1.6700), 0.0165, 4, 0.55, 0.785), 5).cortar(puntos, 2, (0,)).cortar(lineas, 5)
    zs.cortar(boc, 3, (0, 1, 2, 5)).cortar(lambda p: np.minimum(orb(p), nar(p)) - 0.0022, 3, (0, 1, 2, 5))
    def marfil(V, N):
        c = mezcla('#fff8ea', '#d9c3a0', suave(1.75, 1.63, V[:, 2]) * 0.8); return mezcla(c, '#cdb08a', 0.6 * suave(0.0, 0.08, V[:, 1]))
    def peso(P):
        p = P.astype(F); b = np.minimum.reduce([np.abs(f) for f in (petalos(p), flor(p, HC, 0.0205, 5, 0.42, 0.31), flor(p, (0, 1.6700), 0.0165, 4, 0.55, 0.785), puntos(p), lineas(p))])
        return 1 + 3.0 * (b < 0.0022) * (P[:, 1] < -0.04) + 0.8 * (P[:, 1] < -0.08) * (P[:, 2] < 1.83) - 0.85 * (P[:, 2] > 1.875) - 0.4 * (P[:, 1] > 0.02)
    ms = zs.mallas({0: ('A', marfil), 1: ('D', lambda V, N: mezcla('#ff8a1e', '#ffd23f', suave(1.785, 1.815, V[:, 2]))), 2: ('B', '#ff4fa8'), 3: ('C', '#120a0e'), 5: ('Pinta', '#19c2b0')}, 2560, peso, pc=1.0)
    # dientes redondeados, dos hileras que siguen el arco
    for z0, z1, n, R1, cy in ((1.7225, 1.7036, 8, 0.0590, -0.0790), (1.6860, 1.7018, 8, 0.0540, -0.0700)):
        for k in range(n):
            t = math.radians((k - (n - 1) / 2) * 17.5); d = np.array([math.sin(t), -math.cos(t), 0]); l = np.array([math.cos(t), math.sin(t), 0]); w = R1 * math.radians(17.5) * 0.47; up = 1.2 * (d[0] * R1) ** 2
            c = np.array([0, cy, 0]) + d * R1; V, C = [], []
            for f, u, dd, co in ((0.0, 0.86, 0, '#d9c49c'), (0.0, 0.7, -0.010, '#b89a70'), (0.35, 1.0, 0.0030, '#fffdf2'), (0.9, 0.92, 0.0022, '#ffffff'), (1.0, 0.75, -0.003, '#e8dcc0')):
                for s in (-1, 1): V.append(c + l * w * u * s + d * dd + np.array([0, 0, z0 + (z1 - z0) * f + up])); C.append(hx(co))
            T = [(0, 1, 5), (0, 5, 4), (4, 5, 7), (4, 7, 6), (6, 7, 9), (6, 9, 8), (0, 4, 2), (4, 8, 2), (4, 6, 8), (1, 3, 5), (5, 3, 9), (5, 9, 7)]
            o = Malla(V, T, None, np.array(C), 'Ojo'); f = np.cross(o.V[o.T[:, 1]] - o.V[o.T[:, 0]], o.V[o.T[:, 2]] - o.V[o.T[:, 0]]); m_ = o.V[o.T].mean(1) - (c - d * 0.008 + np.array([0, 0, (z0 + z1) / 2 + up])); o.T = np.where(((f * m_).sum(1) < 0)[:, None], o.T[:, ::-1], o.T); o.N = normales(o.V, o.T); ms.append(o)
    # brasa rosa en el fondo de cada cuenca
    for s in (-1, 1): ms.append(torno([(0.0125, 0, '#5a0a35'), (0.0085, 0.0030, '#e8207a'), (0.004, 0.0050, '#ff5fb0'), (0, 0.0055, '#ffffff')], 10, m='Luz', c=(s * 0.0440, -0.094, 1.7815), eje=(s * 0.08, -1, 0.0), filo=80)); ms[-1].ao = 0
    return ms


def poli(p, pts):
    # distancia con signo al polígono [(x, z)] mirado de frente
    P = np.asarray(pts, F); x = np.stack([p[:, 0], p[:, 2]], 1); d = np.full(len(x), 1e9, F); s = np.ones(len(x), F)
    for i in range(len(P)):
        a, b = P[i], P[i - 1]; e = b - a; w = x - a; k = np.clip((w @ e) / (e @ e), 0, 1); q = w - k[:, None] * e; d = np.minimum(d, (q * q).sum(1))
        c = np.stack([x[:, 1] >= a[1], x[:, 1] < b[1], e[0] * w[:, 1] > e[1] * w[:, 0]]); s = np.where(c.all(0) | (~c).all(0), -s, s)
    return s * np.sqrt(d)


# ===========================================================================================================
@cabeza('rana', bajar=0.014, escala=1.06, A='#7fe06a', B='#fbffdc', C='#16301a', D='#3f9a44', Pinta='#ff7f96', Ojo='#ffffff')
def _rana():
    EO, RO = (0.075, -0.062, 1.862), 0.043; MIRA = (0.30, -1, 0.05)
    def cara(p):
        q = sim(p)
        d = suma(0.05, elip(p, (0, -0.015, 1.782), (0.134, 0.122, 0.074)), elip(p, (0, -0.070, 1.790), (0.092, 0.078, 0.046)))
        d = suma(0.035, d, elip(p, (0, -0.040, 1.722), (0.112, 0.098, 0.056)))                                         # papada
        d = suma(0.030, d, elip(q, (0.098, -0.052, 1.752), (0.040, 0.046, 0.032)))                                    # cachetes
        d = suma(0.026, d, elip(q, (0.074, -0.042, 1.852), 0.050)); d = suma(0.03, d, cuello_pelo(p, 0.056, 0.082, 1.70, -0.012))
        d = resta(0.008, d, elip(q, EO, RO * 1.02)); return suma(0.004, d, parpados(q, EO, RO, MIRA, 40, -34, -8, g=0.0068))
    ZB = lambda x: 1.7430 - 0.012 * suave(0.0, 0.05, x) + 0.040 * suave(0.060, 0.125, x)
    XB = np.linspace(0, 0.122, 9); BO = sobre(cara, [(x, -math.sqrt(max(0.0, 1 - (x / 0.142) ** 2)) * 0.140 - 0.004, ZB(x)) for x in XB])
    boca = lambda p: cinta(sim(p), BO, [0.0046, 0.0050, 0.0052, 0.0054, 0.0054, 0.0052, 0.0050, 0.0044, 0.0026])
    hoyo = lambda p: elip(sim(p), (0.017, -0.146, 1.806), (0.0048, 0.009, 0.0036), rot(0, 24, 0))
    piel = lambda p: resta(0.003, resta(0.007, cara(p), boca(p)), hoyo(p))
    zb = np.array([b[2] for b in BO]); panza = lambda p: np.maximum(p[:, 2] - np.interp(np.abs(p[:, 0]), BO[:, 0], zb) - 0.0, p[:, 1] - 0.012 + 0.45 * (p[:, 2] - 1.70))
    PE = [sobre(cara, [c])[0] for c in ((0.0, -0.070, 1.845), (0.030, -0.030, 1.850), (0.104, 0.030, 1.822), (0.070, 0.070, 1.830), (0.022, 0.045, 1.850), (0.112, 0.060, 1.775), (0.050, 0.100, 1.785), (0.0, 0.105, 1.810), (0.135, -0.005, 1.790))]
    def manchas(p):
        q = sim(p); d = None
        for c, r in zip(PE, (0.016, 0.012, 0.021, 0.017, 0.015, 0.018, 0.020, 0.013, 0.012)): e = elip(q, c, r) + 0.002 * ruido(q, 160); d = e if d is None else np.minimum(d, e)
        return d
    zs = Piel(piel); zs.cortar(panza, 1).cortar(manchas, 2, (0,)).cortar(lambda p: np.minimum(boca(p) - 0.0012, hoyo(p) - 0.0008), 3, (0, 1, 2))
    def verde(V, N):
        c = mezcla('#4fb84e', '#7fe06a', suave(0.0, 0.9, N[:, 2])); c = mezcla(c, '#368f42', 0.7 * suave(0.02, 0.12, V[:, 1])); c = mezcla(c, '#2a6b34', 0.75 * (1 - suave(0.0, 0.014, np.abs(elip(sim(V), EO, RO)))))
        return mezcla(c, '#ff9c7a', 0.55 * (1 - suave(0.3, 1.0, lar((sim(V) - np.array([0.108, -0.082, 1.775])) / np.array([0.026, 0.05, 0.016])))))
    peso = lambda P: 1 + 1.4 * (1 - suave(0.004, 0.02, np.abs(elip(sim(P.astype(F)), EO, RO * 1.2)))) + 1.0 * (1 - suave(0.0, 0.01, boca(P.astype(F)))) + 1.0 * (np.abs(manchas(P.astype(F))) < 0.003) - 0.3 * (P[:, 1] > 0.03)
    ms = zs.mallas({0: ('A', verde), 1: ('B', lambda V, N: mezcla('#fbffdc', '#bfdc8a', suave(1.74, 1.64, V[:, 2]))), 2: ('D', lambda V, N: mezcla('#2f8a3e', '#3f9a44', suave(0, 0.8, N[:, 2]))), 3: ('C', '#16301a')}, 1900, peso)
    ms += [x for o in ojo(EO, RO, (0.20, -1, 0.05), ('#d9720a', '#ffe04a'), pupila=0.60, tam=0.80, borde='#2a1a08', seg=18, brillo=0.28) for x in par(o)]
    # la lengua asoma de costado
    b = BO[3]; ms.append(tubo([b + np.array([0, 0.012, 0.001]), b + np.array([0.001, -0.006, -0.002]), b + np.array([0.003, -0.012, -0.014]), b + np.array([0.004, -0.010, -0.027])], [0.013, 0.0145, 0.0140, 0.0070], 8, ['#c84a62', '#ff7f96', '#ff7f96', '#ff7f96'], 'Pinta', ach=0.36, arriba=(0, -0.3, 1)))
    def gesto(V):
        k = suave(0.06, 0.115, V[:, 0]) * (1 - suave(0.0, 0.03, np.abs(V[:, 2] - 1.770))) * (V[:, 1] < 0.0); V = V.copy(); V[:, 2] += 0.007 * k; return V
    return torcer(ms, gesto)


# ===========================================================================================================
@cabeza('pinguino', bajar=0.022, escala=1.07, A='#4a4f70', B='#ffffff', C='#120c10', D='#ffd84a', Pinta='#ff7a2e', Ojo='#ffffff')
def _pinguino():
    EO, RO = (0.053, -0.092, 1.812), 0.031; MIRA = (0.30, -1, 0.0)
    pico = lambda p: np.maximum(suma(0.004, cinta(p, [(0, -0.085, 1.790), (0, -0.140, 1.789), (0, -0.174, 1.778), (0, -0.192, 1.758)], [0.036, 0.0225, 0.0140, 0.0035], ((1, 0, 0), 0.85)), cono(p, (0, -0.090, 1.768), (0, -0.165, 1.760), 0.027, 0.0075, ((0, 0, 1), 0.8))), p[:, 1] + 0.084)
    def cara(p):
        q = sim(p); d = suma(0.05, elip(p, (0, -0.008, 1.808), (0.111, 0.110, 0.104)), elip(q, (0.040, -0.050, 1.752), (0.062, 0.062, 0.052)))
        d = suma(0.05, d, cono(p, (0, 0.012, 1.50), (0, 0.0, 1.730), 0.066, 0.090))
        d = suma(0.018, d, cinta(q, [(0.018, -0.112, 1.846), (0.054, -0.104, 1.856), (0.092, -0.062, 1.852)], [0.009, 0.0125, 0.007]))
        d = resta(0.008, d, elip(q, EO, RO * 1.02)); return suma(0.004, d, parpados(q, EO, RO, MIRA, 20, -40, 4, g=0.0056))
    BO = sobre(pico, [(0, -0.176, 1.7620), (0.010, -0.160, 1.7705), (0.018, -0.130, 1.7760), (0.026, -0.105, 1.7770), (0.031, -0.092, 1.7800)])
    boca = lambda p: cinta(sim(p), BO, [0.0024, 0.0034, 0.0036, 0.0034, 0.0024]); hoyo = lambda p: elip(sim(p), (0.0135, -0.142, 1.800), (0.004, 0.009, 0.003))
    piel = lambda p: resta(0.003, resta(0.004, suma(0.006, cara(p), pico(p)), boca(p)), hoyo(p))
    def blanco(p):
        q = sim(p); a = elip(q, (0.044, -0.085, 1.792), (0.056, 0.070, 0.068), rot(0, -14, 0)); b = np.maximum(elip(p, (0, -0.075, 1.690), (0.072, 0.070, 0.115)), p[:, 2] - 1.78); return np.maximum(suma(0.02, a, b), p[:, 1] + 0.012)
    oreja_ = lambda p: elip(sim(p), (0.112, -0.022, 1.752), (0.030, 0.028, 0.036), rot(0, -20, 0))
    zs = Piel(piel); zs.cortar(blanco, 1).cortar(oreja_, 4, (0,)).cortar(lambda p: pico(p) - 0.0022, 2, (0, 1)).cortar(lambda p: np.minimum(boca(p), hoyo(p)) - 0.0008, 3, (0, 1, 2))
    def negro(V, N):
        c = mezcla('#1c1d2a', '#4a4f70', 0.85 * suave(0.35, 1.0, N[:, 2]) + 0.25 * suave(0.6, 1.0, np.abs(N[:, 0]))); return mezcla(c, '#101018', suave(1.70, 1.60, V[:, 2]))
    def nieve(V, N):
        c = mezcla('#ffffff', '#c9d3e8', suave(1.74, 1.66, V[:, 2]) * 0.7); return mezcla(c, '#5a5f78', 0.75 * (1 - suave(0.0, 0.010, np.abs(elip(sim(V), EO, RO)))))
    peso = lambda P: 1 + 1.4 * (1 - suave(0.004, 0.02, np.abs(elip(sim(P.astype(F)), EO, RO * 1.2)))) + 0.8 * (1 - suave(0.0, 0.01, boca(P.astype(F)))) - 0.3 * (P[:, 1] > 0.02)
    ms = zs.mallas({0: ('A', negro), 1: ('B', nieve), 2: ('Pinta', lambda V, N: mezcla(mezcla('#ff7a2e', '#c23a12', suave(-0.15, -0.09, V[:, 1]) * 0.7), '#ff7a2e', 0.5 * suave(0.3, 0.95, N[:, 2]))), 3: ('C', '#3a0f0a'), 4: ('D', lambda V, N: mezcla('#ffd84a', '#ff9a1e', suave(1.76, 1.73, V[:, 2])))}, 1500, peso)
    ms += [x for o in ojo(EO, RO, (0.22, -1, 0.0), ('#a81c14', '#ff6a3a'), pupila=0.50, tam=0.74, borde='#1d0a08', seg=16) for x in par(o)]
    # penacho: cejas de plumas doradas que caen hacia atrás, y copete negro
    am = [(0.026, -0.114, 1.858, (0.50, 0.35, 0.75), 0.100, 0.0170, (0.03, 0.03, -0.015)), (0.040, -0.108, 1.862, (0.65, 0.45, 0.62), 0.125, 0.0185, (0.03, 0.045, -0.030)), (0.054, -0.100, 1.864, (0.75, 0.55, 0.45), 0.140, 0.0195, (0.02, 0.06, -0.050)),
          (0.068, -0.088, 1.862, (0.80, 0.65, 0.22), 0.145, 0.0195, (0.015, 0.06, -0.065)), (0.080, -0.074, 1.857, (0.80, 0.75, 0.0), 0.140, 0.0185, (0.01, 0.05, -0.070)), (0.090, -0.060, 1.850, (0.75, 0.8, -0.25), 0.120, 0.0170, (0.0, 0.04, -0.060))]
    ms += [x for o in peinar(piel, am, ('#ff9a1e', '#ffe36a'), 'D', 0.32, 3, 0.004, 0.55) for x in par(o)]
    ne = ('#14141e', '#3c4060')
    ms += peinar(piel, [(0.0, -0.085, 1.900, (0.05, 0.5, 1), 0.070, 0.024, (0.0, 0.02, 0)), (-0.026, -0.070, 1.902, (-0.4, 0.7, 1), 0.062, 0.022, (0, 0.02, 0)), (0.026, -0.070, 1.902, (0.4, 0.7, 1), 0.062, 0.022, (0, 0.02, 0)), (0.0, -0.035, 1.912, (0, 1, 0.9), 0.075, 0.026, (0, 0.02, -0.01)),
                       (-0.032, -0.020, 1.905, (-0.4, 1, 0.6), 0.062, 0.024), (0.032, -0.020, 1.905, (0.4, 1, 0.6), 0.062, 0.024), (0.0, 0.025, 1.905, (0, 1, 0.3), 0.072, 0.028, (0, 0, -0.012))], ne, sep=0.55)
    return ms


# ===========================================================================================================
@cabeza('yeti', bajar=0.026, escala=1.08, A='#ffffff', B='#8cc4ee', C='#14202e', D='#6fd0ff', Ojo='#ffffff')
def _yeti():
    EO, RO = (0.050, -0.106, 1.806), 0.029; MIRA = (0.22, -1, 0.0)
    nariz = lambda p: suma(0.012, elip(sim(p), (0.013, -0.150, 1.774), (0.0175, 0.016, 0.0125)), elip(p, (0, -0.150, 1.782), (0.016, 0.014, 0.014)))
    def cuerpo(p):
        q = sim(p); d = suma(0.05, elip(p, (0, 0.000, 1.812), (0.126, 0.118, 0.112)), elip(p, (0, -0.030, 1.735), (0.112, 0.092, 0.062)))
        d = suma(0.030, d, elip(p, (0, -0.092, 1.742), (0.064, 0.050, 0.038))); d = suma(0.014, d, elip(p, (0, -0.112, 1.714), (0.052, 0.040, 0.0190)))          # hocico y mandíbula salida
        d = suma(0.020, d, cinta(q, [(0.0, -0.126, 1.832), (0.046, -0.128, 1.848), (0.092, -0.086, 1.846)], [0.014, 0.0185, 0.011])); d = suma(0.020, d, elip(q, (0.068, -0.090, 1.766), (0.028, 0.026, 0.020)))
        d = suma(0.03, d, cuello_pelo(p, 0.058, 0.088, 1.69, -0.010)); d = resta(0.008, d, elip(q, EO, RO * 1.02))
        return suma(0.004, d, parpados(q, EO, RO, MIRA, 16, -38, 14, g=0.0058))
    ZM = lambda x, y: 1.7285 + 0.012 * suave(0.030, 0.056, x); AL = lambda x, y: 0.0060 + 0.0070 * (1 - suave(0.028, 0.052, x)); boca = lambda p: np.maximum(tajo(p, cuerpo, ZM, AL, -0.080, 0.013), np.abs(p[:, 0]) - 0.056)
    piel = lambda p: suma(0.005, resta(0.005, cuerpo(p), boca(p)), nariz(p))
    rostro = lambda p: np.maximum(suma(0.03, elip(sim(p), (0.040, -0.110, 1.800), (0.058, 0.080, 0.046)), elip(p, (0, -0.120, 1.742), (0.074, 0.080, 0.046))), p[:, 1] + 0.04)
    zs = Piel(piel); zs.cortar(rostro, 1).cortar(lambda p: np.maximum(boca(p) - 0.0014, cuerpo(p) + 0.0028), 2, (0, 1)).cortar(lambda p: nariz(p) - 0.0012, 3, (0, 1))
    def azul(V, N):
        c = mezcla('#8cc4ee', '#4f86bd', suave(1.76, 1.70, V[:, 2]) * 0.7 + 0.3 * suave(1.82, 1.85, V[:, 2])); c = mezcla(c, '#2c568c', 0.8 * (1 - suave(0.0, 0.016, np.abs(elip(sim(V), EO, RO))))); return mezcla(c, '#ff9db0', 0.40 * (1 - suave(0.3, 1.0, lar((sim(V) - np.array([0.076, -0.108, 1.768])) / np.array([0.022, 0.05, 0.014])))))
    nieve = lambda V, N: mezcla('#ffffff', '#a9c6e4', 0.35 * suave(0.2, -0.8, N[:, 2]) + 0.45 * suave(0.0, 0.10, V[:, 1]))
    peso = lambda P: 1 + 1.6 * (1 - suave(0.004, 0.02, np.abs(elip(sim(P.astype(F)), EO, RO * 1.2)))) + 0.9 * (1 - suave(0.0, 0.01, boca(P.astype(F)))) - 0.6 * (rostro(P.astype(F)) > 0.01)
    ms = zs.mallas({0: ('A', nieve), 1: ('B', azul), 2: ('C', '#1c1a2e'), 3: ('C', lambda V, N: mezcla('#14202e', '#4a627e', suave(0.2, 0.95, N[:, 2])))}, 1150, peso)
    ms += [x for o in ojo(EO, RO, (0.16, -1, 0.0), ('#1a5fae', '#7fe0ff'), pupila=0.46, tam=0.72, borde='#0a1c30', seg=15) for x in par(o)]
    for s in (-1, 1):                                                  # colmillos de abajo para arriba, y los de arriba chicos
        for a, z, la, r in ((30, 1.7185, 0.034, 0.0098), (11, 1.7180, 0.012, 0.0068)): (b, d), = encia(cuerpo, z, [a * s], (0, -0.075), 0.006); ms.append(diente(b, b + np.array([s * 0.003 * (la > 0.02), 0, la]) + d * 0.005, r, 6, ach=0.8))
    # cuernitos con anillos
    P = spline([(0.070, 0.0, 1.888), (0.104, -0.006, 1.925), (0.122, -0.022, 1.962), (0.116, -0.040, 1.995)], 9); K = len(P)
    ms += par(tubo(P, [max(0.0205 * (1 - i / (K - 1)) ** 0.75, 0.0015) * (1.08 if i % 2 == 0 else 0.94) for i in range(K)], 7, [mezcla('#3a6a9a', '#dff4ff', suave(0.1, 0.9, i / (K - 1))) * (1 if i % 2 == 0 else 0.85) for i in range(K)], 'A'))
    # pelambre: del contorno de la cara hacia afuera, copete, cejas, barba y melena
    cl, os_ = ('#bcd6f0', '#ffffff'), ('#8fb2d6', '#f2f8ff'); lado = []
    for x, y, z, d, la, an in ((0.040, -0.108, 1.872, (0.5, -0.1, 1), 0.075, 0.032), (0.080, -0.082, 1.862, (0.9, 0.0, 0.7), 0.075, 0.034), (0.106, -0.062, 1.830, (1, 0.2, 0.15), 0.075, 0.036), (0.112, -0.060, 1.792, (1, 0.25, -0.35), 0.080, 0.038), (0.106, -0.060, 1.752, (0.9, 0.25, -0.75), 0.080, 0.038), (0.090, -0.062, 1.716, (0.6, 0.1, -1), 0.080, 0.038),
                               (0.120, -0.010, 1.850, (0.8, 0.7, 0.1), 0.085, 0.042), (0.126, -0.005, 1.795, (0.8, 0.7, -0.4), 0.090, 0.044), (0.114, 0.0, 1.740, (0.6, 0.6, -0.9), 0.090, 0.044), (0.092, 0.065, 1.860, (0.5, 0.9, -0.1), 0.090, 0.046), (0.095, 0.070, 1.795, (0.4, 0.9, -0.6), 0.095, 0.048), (0.075, 0.075, 1.740, (0.3, 0.7, -0.9), 0.095, 0.048),
                               (0.036, 0.100, 1.850, (0.15, 1, -0.2), 0.090, 0.046), (0.036, 0.108, 1.790, (0.15, 0.9, -0.7), 0.100, 0.048), (0.032, 0.090, 1.730, (0.1, 0.6, -1), 0.095, 0.048), (0.050, -0.030, 1.915, (0.4, 0.5, 1), 0.080, 0.038), (0.044, 0.030, 1.915, (0.4, 1, 0.6), 0.085, 0.042)):
        lado.append((x, y, z, d, la, an))
    ms += [x for o in peinar(piel, lado, cl, grosor=0.30, n=2, sep=0.32) for x in par(o)]
    ms += peinar(piel, [(0.0, -0.112, 1.878, (0.2, -0.2, 1), 0.085, 0.034, (0.02, -0.045, -0.01)), (-0.024, -0.100, 1.890, (-0.4, 0, 1), 0.080, 0.032, (-0.01, -0.03, 0)), (0.026, -0.095, 1.892, (0.6, 0, 1), 0.075, 0.032, (0.02, -0.02, 0)), (0.0, -0.060, 1.918, (0, 0.5, 1), 0.085, 0.038), (0.0, 0.010, 1.925, (0, 1, 0.7), 0.090, 0.044)], cl, sep=0.8, n=3)
    ms += [x for o in peinar(piel, [(0.020, -0.146, 1.846, (0.9, 0.0, 0.35), 0.036, 0.0130), (0.046, -0.144, 1.852, (1, 0.1, 0.35), 0.042, 0.0140), (0.074, -0.122, 1.852, (1, 0.35, 0.15), 0.040, 0.0125)], os_, sep=0.35, n=2) for x in par(o)]
    ms += peinar(piel, [(x, y, 1.700, (x * 6, -0.15, -1), la, 0.032) for x, y, la in ((-0.050, -0.110, 0.055), (-0.026, -0.128, 0.065), (0.0, -0.132, 0.075), (0.026, -0.128, 0.065), (0.050, -0.110, 0.055))], cl, sep=0.25, n=3)
    for m in ms:                                                       # la nieve no se ensucia con la oclusión
        if m.m == 'A': m.ao = 0.35
    return ms


# ===========================================================================================================
@cabeza('calabaza', bajar=0.018, escala=1.04, A='#ffa02e', B='#6fae3a', C='#ffd98a', Luz='#ffe27a')
def _calabaza():
    O = np.array([0, -0.010, 1.798], F)
    def cuerpo(p):
        q = p - O; a = np.arctan2(q[:, 0], -q[:, 1]); r = np.hypot(q[:, 0], q[:, 1]); s = np.abs(np.cos(a * 5)) ** 0.55                     # gajos
        k = 1 - 0.105 * (1 - s); k = k * (1 - 0.0 * r); w = np.stack([q[:, 0] / k, q[:, 1] / k, q[:, 2] + 0.030 * np.exp(-(r / 0.050) ** 2) * np.sign(q[:, 2])], 1); return elip(w.astype(F), (0, 0, 0), (0.152, 0.144, 0.112)) * 0.85
    OJ = [(0.018, 1.806), (0.034, 1.798), (0.066, 1.800), (0.094, 1.812), (0.088, 1.842), (0.076, 1.864)]; NA = [(0.0, 1.794), (0.014, 1.772), (0.0, 1.777), (-0.014, 1.772)]
    BO = [(-0.110, 1.784), (-0.088, 1.762), (-0.068, 1.757), (-0.062, 1.769), (-0.044, 1.767), (-0.040, 1.752), (0.012, 1.750), (0.016, 1.764), (0.036, 1.765), (0.040, 1.753), (0.066, 1.757), (0.090, 1.768), (0.116, 1.796),
          (0.104, 1.760), (0.082, 1.735), (0.062, 1.725), (0.056, 1.738), (0.036, 1.734), (0.032, 1.719), (0.0, 1.716), (-0.020, 1.718), (-0.024, 1.732), (-0.042, 1.734), (-0.048, 1.720), (-0.074, 1.731), (-0.096, 1.750)]
    forma = lambda p: np.maximum(np.minimum(np.minimum(poli(sim(p), OJ), poli(p, NA)), poli(p, BO)), p[:, 1] + 0.02) - 0.0015
    HON = 0.020; hueco = lambda p: np.maximum(forma(p), -(cuerpo(p) + HON)); piel = lambda p: resta(0.0025, cuerpo(p), hueco(p))
    zs = Piel(piel, simetrica=False, paso=0.0034)
    zs.cortar(lambda p: forma(p) - 0.0008, 1, pegar=0.4).cortar(lambda p: np.maximum(forma(p) + 0.0004, cuerpo(p) + HON - 0.0030), 2, (1,))
    def nar(V, N):
        q = V - O; s = np.abs(np.cos(np.arctan2(q[:, 0], -q[:, 1]) * 5)) ** 0.55; c = mezcla('#c9520c', '#ffa02e', suave(0.15, 0.95, s)); c = mezcla(c, '#a83c0a', 0.7 * suave(1.76, 1.69, V[:, 2])); c = mezcla(c, '#7d8a2a', 0.6 * suave(0.045, 0.020, np.hypot(q[:, 0], q[:, 1])) * (q[:, 2] > 0)); return mezcla(c, '#ffb84a', 0.35 * suave(0.5, 0.95, N[:, 2]))
    peso = lambda P: 1 + 2.5 * (np.abs(forma(P.astype(F))) < 0.003) - 0.45 * (P[:, 1] > 0.03)
    ms = zs.mallas({0: ('A', nar), 1: ('C', lambda V, N: mezcla('#ffd98a', '#ff9a2e', suave(-0.003, -0.018, cuerpo(V.astype(F))))), 2: ('Luz', lambda V, N: mezcla('#ff9a18', '#d84400', suave(1.79, 1.86, V[:, 2]) * 0.6 + 0.7 * suave(1.750, 1.715, V[:, 2])))}, 2250, peso, pc=0.35)
    for m in ms:
        if m.m != 'A': m.ao = 0.0 if m.m == 'Luz' else 0.3
    # cabo retorcido, hoja y zarcillo
    P = spline([(0, -0.010, 1.875), (0.004, -0.006, 1.920), (0.016, 0.004, 1.950), (0.044, 0.014, 1.966)], 9); V, C, T = [], [], []; sg = 10
    for i, p in enumerate(P):
        t = i / (len(P) - 1); r = 0.036 * (1 - t) ** 2.2 + 0.0165 + 0.003 * (t > 0.95); d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; B = base_de(d, (0, 1, 0))
        for k in range(sg): a = 2 * math.pi * k / sg + t * 0.9; rr = r * (1.0 if k % 2 else 0.74); V.append(p + B @ np.array([math.cos(a) * rr, math.sin(a) * rr, 0])); C.append(mezcla('#4a8a2a' if k % 2 else '#2c5a1a', '#8fae4a', 0.6 * t))
    for i in range(len(P) - 1):
        for k in range(sg): a, b = i * sg + k, i * sg + (k + 1) % sg; T += [(a, b, b + sg), (a, b + sg, a + sg)]
    n = len(V); V.append(P[-1] + (P[-1] - P[-2]) * 0.1); C.append(hx('#d9c98a')); T += [(n, n - sg + (k + 1) % sg, n - sg + k) for k in range(sg)]
    o = Malla(V, T, None, np.clip(np.array(C), 0, 1), 'B'); f = np.cross(o.V[o.T[:, 1]] - o.V[o.T[:, 0]], o.V[o.T[:, 2]] - o.V[o.T[:, 0]]); c = o.V[o.T].mean(1); near = P[np.argmin(np.linalg.norm(c[:, None] - P[None], axis=2), axis=1)]
    if (f * (c - near)).sum(1).sum() < 0: o.T = o.T[:, ::-1]; o.N = normales(o.V, o.T)
    ms.append(o)
    for b, d, la, an, cu in (((-0.012, -0.024, 1.902), (-0.9, -0.35, 0.25), 0.105, 0.040, (-0.01, -0.01, -0.045)), ((0.010, 0.012, 1.900), (0.5, 0.9, 0.30), 0.090, 0.036, (0, 0.01, -0.040))):
        ms.append(mechon(b, d, la, an, (0, 0, 1), ('#2f6a1c', '#6fae3a'), 0.16, cu, 4, 'B', raiz=0.35))
    z = [np.array([0.040 + 0.013 * math.cos(t * 4.4) * (1 - 0.25 * t) + 0.012 * t, -0.040 - 0.016 * t * 1.6, 1.912 - 0.006 * t + 0.012 * math.sin(t * 4.4) * (1 - 0.25 * t)]) for t in np.linspace(0, 3.0, 15)]
    ms.append(tubo([(0.012, -0.020, 1.905)] + z, 0.0030, 4, '#5f9a34', 'B', tapas=False))
    # cuello: enredadera trenzada
    ms.append(tubo([(0, 0.010, 1.52), (0, 0.004, 1.60), (0, 0, 1.71)], [0.056, 0.050, 0.060], 12, ['#2c5a1a', '#3f7a24', '#2c5a1a'], 'B', tapas=False))
    for k in range(3): ms.append(tubo([(math.cos(t * 2.6 + k * 2.09) * 0.054, 0.005 + math.sin(t * 2.6 + k * 2.09) * 0.054, 1.545 + 0.055 * t) for t in np.linspace(0, 3, 10)], 0.0125, 5, '#5f9a34', 'B', tapas=False))
    return ms


# ===========================================================================================================
@cabeza('momia', bajar=0.018, escala=1.06, A='#fff0cc', B='#a8956b', C='#7a6442', Ojo='#fff6dc', Luz='#9dff7a')
def _momia():
    EO, RO = (0.046, -0.098, 1.800), 0.029
    def craneo(p):
        q = sim(p); d = suma(0.05, elip(p, (0, -0.002, 1.815), (0.104, 0.116, 0.104)), cono(p, (0, -0.045, 1.765), (0, -0.070, 1.695), 0.076, 0.046))
        d = suma(0.020, d, cinta(p, [(0, -0.114, 1.808), (0, -0.134, 1.768)], [0.010, 0.0145])); d = suma(0.020, d, cinta(q, [(0.012, -0.118, 1.838), (0.050, -0.108, 1.842), (0.084, -0.068, 1.832)], [0.009, 0.013, 0.008]))
        d = suma(0.016, d, elip(q, (0.056, -0.082, 1.756), (0.026, 0.024, 0.016))); d = suma(0.04, d, cono(p, (0, 0.012, 1.50), (0, 0.004, 1.74), 0.052, 0.060)); return resta(0.012, d, elip(q, (0.046, -0.120, 1.799), (0.032, 0.030, 0.021)))
    zs = Piel(lambda p: craneo(p) + 0.0045, paso=0.0042)
    ms = zs.mallas({0: ('C', lambda V, N: mezcla('#7a6442', '#140d08', np.maximum((1 - suave(0.030, 0.050, lar(V - np.array([0.046, -0.105, 1.800])))), (1 - suave(0.040, 0.060, lar(V - np.array([0.006, -0.105, 1.728])))))))}, 420)
    O = np.array([0, -0.004, 0.0])
    def venda(h, tx, ty, w, alto=0.0045, a0=-180, a1=180, tono=0.0, n=18, giro=0.0, abre=0.0):
        # tira alrededor de la cabeza a la altura h, inclinada tx (hacia un costado) y ty (hacia adelante); a0..a1: grados desde el frente
        cer = a1 - a0 >= 360; A = np.radians(np.linspace(a0, a1, n, endpoint=not cer)); D = np.stack([np.sin(A), -np.cos(A), np.zeros(n)], 1); m = 1 + abre * np.cos(A); filas = []; G = lambda p: np.minimum(craneo(p), 1e3)
        for k, (u, al) in enumerate(((-0.5, -0.004), (-0.5, alto), (0.0, alto * 0.75), (0.5, alto * 0.45), (0.5, -0.004))):
            R_ = []
            for i in range(n):
                z = h + tx * D[i, 0] + ty * -D[i, 1] + u * w * m[i]; o = np.array([O[0], O[1], z]); R_.append(o + D[i] * (rayo(craneo, o, [D[i]], 0.0, 0.2)[0] + al + 0.0010 * math.sin(i * 2.3 + h * 200)))
            filas.append(R_)
        V = np.array([q for f in filas for q in f]); C = np.concatenate([np.tile(mezcla('#8a744c', '#fff0cc', np.array([c]))[0], (n, 1)) for c in (0.15, 0.55 - tono, 1.0 - tono, 0.62 - tono, 0.1)]); T = []
        for f in range(4):
            for i in range(n if cer else n - 1): a, b = f * n + i, f * n + (i + 1) % n; T += [(a, b, b + n), (a, b + n, a + n)]
        ma = Malla(V, T, None, np.clip(C, 0, 1), 'A'); s = np.cross(ma.V[ma.T[:, 1]] - ma.V[ma.T[:, 0]], ma.V[ma.T[:, 2]] - ma.V[ma.T[:, 0]]); c = ma.V[ma.T].mean(1); c[:, 2] = 0
        if (s * c).sum() < 0: ma.T = ma.T[:, ::-1]
        return planos(ma, 48)
    # del cuello al casquete; a la altura del ojo izquierdo queda la ventana
    for q in ((1.592, -0.008, 0.0, 0.044, 0.0045), (1.624, 0.010, 0.0, 0.044, 0.0055), (1.656, -0.006, 0.004, 0.044, 0.0045), (1.692, 0.010, -0.008, 0.042, 0.0065), (1.752, 0.008, 0.004, 0.036, 0.0050), (1.776, -0.008, -0.002, 0.032, 0.0075, -180, 180, 0.10)): ms.append(venda(*q))
    ms.append(venda(1.722, -0.010, -0.004, 0.040, 0.0040, 34, 322, 0.08, 16))                                        # deja ver un tajo de boca
    ms += [venda(1.806, 0.004, 0.0, 0.044, 0.0045, 58, 322, 0.05, 16), venda(1.838, 0.012, 0.004, 0.038, 0.0065), venda(1.864, -0.012, 0.0, 0.036, 0.0055, tono=0.08), venda(1.886, 0.010, 0.004, 0.034, 0.0060), venda(1.904, -0.006, 0.0, 0.026, 0.0045, tono=0.1, n=14)]
    ms.append(tubo([(0, 0.0, 1.900), (0, 0.0, 1.924)], [0.060, 0.030], 10, ['#d9c08a', '#fff0cc'], 'A'))
    # la vincha cruzada, que tapa el ojo derecho a medias
    B = [venda(1.822, 0.040, 0.000, 0.030, 0.0165, -120, 95, 0.0, 16)]; ms += B
    ms += ojo(EO, RO, (0.12, -1, 0.0), ('#1f9a2a', '#7dff6a'), pupila=0.36, tam=0.80, borde='#0c3a10', seg=16, ranura='Luz', blanco='#1c5a22', brillo=0.24)
    ms += ojo((-0.046, -0.094, 1.796), 0.024, (-0.12, -1, 0.0), ('#125a1a', '#3fae3a'), pupila=0.36, tam=0.80, borde='#0c3a10', seg=10, ranura='Luz', blanco='#123a16', brillo=0)
    for m in ms[-4:]: m.ao = 0
    for x, la in ((-0.016, 0.011), (-0.004, 0.012), (0.009, 0.010)): (b, d), = encia(craneo, 1.7300, [math.degrees(math.atan2(x, 0.06))], (0, -0.06), 0.001); ms.append(diente(b, b + np.array([0, 0, -la]), 0.0062, 5, ('#a8925a', '#fff6dc'), ach=0.6))
    # puntas sueltas: una flamea atrás, otra cuelga del cachete
    def tira(pts, w, c=('#b89c66', '#fff0cc')):
        P = spline(pts, 8); n = len(P); return tubo(P, [w * (1 if i < n - 1 else 0.75) for i in range(n)], 6, [mezcla(c[0], c[1], i / (n - 1)) for i in range(n)], 'A', ach=0.13, arriba=(1, 0, 0.25))
    ms.append(tira([(-0.080, 0.070, 1.850), (-0.092, 0.120, 1.840), (-0.075, 0.175, 1.790), (-0.098, 0.215, 1.750), (-0.085, 0.240, 1.690)], 0.0150)); ms.append(tira([(0.082, 0.050, 1.700), (0.104, 0.075, 1.660), (0.100, 0.095, 1.600), (0.118, 0.110, 1.545)], 0.0130))
    return ms
