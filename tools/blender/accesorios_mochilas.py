# Mochilas rígidas (nodos acc_mochila_*): se modelan sobre la espalda del cuerpo 'm' con el chaleco puesto y el juego las corre unos
# milímetros según el cuerpo (MEDIDAS.espalda en aspecto.js). Mismo método que accesorios.py. Las blandas (capa y alas de dragón) siguen
# en skins.glb.


def espalda(c, z=1.32, aire=0.004):
    # marco apoyado en la espalda: X a la derecha de quien la mira, Y arriba, Z para afuera
    y = max(q[0][1] for q in (c.rayo((x, 0.6, zz), (0, -1, 0)) for x in (-0.08, 0, 0.08) for zz in (z - 0.12, z, z + 0.10)) if q); return base((0, 1, 0), (0, 0, 1), (0, y + aire, z))


@acc('mochila_tanque', 'recluta', 'Spine2', tope=1800)
def _tanque(c):
    # botella de buceo con chaleco compensador, grifería, regulador con manguera y manómetro
    b = espalda(c); out = [placa('B', [(-0.105, -0.17), (0.105, -0.17), (0.130, -0.05), (0.115, 0.14), (0.060, 0.185), (-0.060, 0.185), (-0.115, 0.14), (-0.130, -0.05)], 0.034, 0.014).pintar(lambda V: 0.75 + 0.25 * suave(-0.15, 0.1, V[:, 1]))]
    for s in (1, -1):
        out.append(caja('C', (0.052, 0.200, 0.066), 0.020, (s * 0.118, -0.045, 0.030), (0, 0, -s * 4), panza=0.006).pintar(0.92))
    m = matriz((0, 0, 0.098), (-90, 0, 0)); T = [torno('A', [(0, 0.030, -0.215), (0, 0.066, -0.212), (0, 0.078, -0.190), (0, 0.078, 0.135), (0, 0.070, 0.170), (0, 0.045, 0.196), (0, 0.022, 0.206)], 0, 16, ang=60).pintar(lambda V: 0.72 + 0.28 * suave(-0.2, 0.05, V[:, 2])), torno('C', [(0, 0, -0.232), (0, 0.072, -0.230), (0, 0.084, -0.218), (0, 0.084, -0.165), (0, 0.0785, -0.160)], 0, 16, ang=45)]
    T += [torno('B', [(0, 0.0785, z - 0.017), (0, 0.086, z - 0.011), (0, 0.086, z + 0.011), (0, 0.0785, z + 0.017)], 0, 16, ang=50) for z in (-0.075, 0.085)] + [torno('B', [(0, 0.0785, 0.005), (0, 0.0800, 0.008), (0, 0.0800, 0.022), (0, 0.0785, 0.025)], 0, 16, ang=80)]
    T += [torno('Metal', [(0, 0.024, 0.200), (0, 0.024, 0.222), (0, 0.017, 0.228), (0, 0.017, 0.262), (0, 0, 0.266)], 0, 9, ang=45), barrido('Metal', [(-0.052, 0, 0.243), (0.060, 0, 0.243)], redonda(0.013, 7), ang=60)]
    T += [torno('C', [(0, 0.014, -0.004), (0, 0.027, 0.0), (0, 0.027, 0.018), (0, 0.016, 0.022), (0, 0, 0.022)], 0, 8, f=lambda A, k, x, y, z: (x * (1 + 0.12 * np.cos(4 * A) * (k in (1, 2))), y * (1 + 0.12 * np.cos(4 * A) * (k in (1, 2))), z), ang=50).tr(base((-1, 0, 0), (0, 0, 1), (-0.052, 0, 0.243))), cilindro('Metal', 0.020, 0.034, 9, 0.004).tr(base((1, 0, 0), (0, 0, 1), (0.046, 0, 0.243)))]
    out += [p.tr(m) for p in T]; out += [caja('Metal', (0.034, 0.030, 0.010), 0.003, (0.0, y, 0.186)) for y in (-0.075, 0.085)]
    P = [(-0.060, 0.243, 0.098), (-0.105, 0.220, 0.092), (-0.150, 0.140, 0.055), (-0.158, 0.030, 0.045), (-0.150, -0.050, 0.075)]; C = curva(P, 15); out.append(barrido('C', C, redonda(1.0, 6), esc=0.0105 * (1 + 0.10 * (np.arange(15) % 2)), ang=80, tapas=False))
    q = matriz(P[-1], (0, 0, 10)); out += [torno('C', [(0, 0.030, -0.014), (0, 0.040, -0.006), (0, 0.040, 0.012), (0, 0.030, 0.020)], 0, 11, ang=50).mover((0, -0.024, 0)).tr(q), cilindro('A', 0.029, 0.023, 9, 0.003, tapa0=False).mover((0, -0.024, 0)).tr(q), caja('C', (0.044, 0.024, 0.020), 0.005, (0, -0.066, 0.0)).tr(q)]
    P = [(0.066, 0.243, 0.098), (0.120, 0.205, 0.080), (0.150, 0.090, 0.060), (0.146, -0.02, 0.078)]; out.append(tubo('C', P, 0.0080, 5, 10)); q = matriz((0.146, -0.055, 0.074)); out += [torno('Metal', [(0, 0.030, -0.008), (0, 0.034, 0.004), (0, 0.028, 0.012)], 0, 10, ang=50).tr(q), cilindro('A', 0.027, 0.0095, 9, tapa0=False).tr(q), placa('C', [(-0.003, -0.006), (0.003, -0.006), (0, 0.021)], 0.0110, 0.0004).mover(rot=(0, 0, 40)).tr(q)]
    return [p.tr(b) for p in out]


@acc('mochila_osito', 'recluta', 'Spine2', tope=1800)
def _osito(c):
    # osito de peluche abrazado a la espalda: esculpido, con costuras, parche y moño
    b = espalda(c, 1.30, 0.0); E = lambda p, r_, rot=(0, 0, 0): esfera('A', p, r_, 20, 12, rot); cu = [E((0, -0.045, 0.088), (0.098, 0.112, 0.086)), E((0, 0.118, 0.096), (0.103, 0.092, 0.088))]
    for s in (1, -1):
        cu += [E((s * 0.080, 0.190, 0.082), (0.039, 0.039, 0.024)), E((s * 0.112, 0.012, 0.074), (0.036, 0.072, 0.036), (0, 0, s * 38)), E((s * 0.082, -0.140, 0.120), (0.044, 0.050, 0.070), (0, s * 12, 0))]
    f = fundir('A', cu, 760, 0.0075, 5); out = [f.pintar(lambda V: 0.74 + 0.26 * suave(-0.16, 0.12, V[:, 1])).pintar(lambda V: 0.92 + 0.08 * np.sin(V[:, 0] * 260 + 4 * np.sin(V[:, 1] * 90)))]
    out += [esfera('B', (0, 0.092, 0.166), (0.048, 0.037, 0.030), 11, 7), esfera('C', (0, 0.110, 0.192), (0.018, 0.0125, 0.011), 8, 5), tubo('C', [(0, 0.100, 0.1955), (0, 0.084, 0.1955)], 0.0026, 4, 2), tubo('C', [(-0.019, 0.076, 0.186), (0, 0.082, 0.1955), (0.019, 0.076, 0.186)], 0.0026, 4, 5)]
    out += [esfera('B', (0, -0.050, 0.108), (0.066, 0.076, 0.073), 12, 7).pintar(lambda V: 0.82 + 0.18 * suave(-0.12, 0.0, V[:, 1]))]
    for s in (1, -1):
        out += [esfera('C', (s * 0.041, 0.137, 0.168), (0.0135, 0.0155, 0.011), 8, 5), Pieza([(s * 0.041 - 0.007, 0.1425, 0.1785), (s * 0.041 - 0.001, 0.1405, 0.1800), (s * 0.041 - 0.001, 0.1465, 0.1785), (s * 0.041 - 0.006, 0.1475, 0.1770)], [(0, 1, 2, 3)], 'B', oc=0)]
        out += [esfera('B', (s * 0.081, 0.190, 0.096), (0.025, 0.025, 0.014), 9, 5), esfera('B', (s * 0.090, -0.142, 0.178), (0.029, 0.033, 0.014), 9, 5, (0, s * 12, 0))]
    out += [p.tr(matriz((0.0, 0.034, 0.158), (14, 0, 0))) for p in monio('D', 'D', 0.070, 0.036, 0.024)]
    q = matriz((-0.058, 0.150, 0.165), (-24, -26, 8)); out += [placa('D', [(-0.020, -0.017), (0.018, -0.019), (0.020, 0.016), (-0.018, 0.019)], 0.006, 0.002).tr(q)] if False else []
    return [p.tr(b) for p in out]


@acc('mochila_guitarra', 'recluta', 'Spine2', tope=1800)
def _guitarra(c):
    # criolla cruzada con boca, roseta, cuerdas y clavijas; la correa asoma por el hombro
    b = espalda(c, 1.30) @ matriz(rot=(0, 0, -28)); med = np.array([(0, -0.225), (0.060, -0.218), (0.108, -0.190), (0.128, -0.140), (0.118, -0.085), (0.088, -0.040), (0.080, -0.005), (0.092, 0.035), (0.094, 0.075), (0.072, 0.110), (0.034, 0.122), (0, 0.120)]); cont = np.vstack([med, (med * (-1, 1))[1:-1][::-1]]); n = len(cont)
    g = 0.068; ce = np.array([0, -0.06]); an = [(cont, 0.0), (cont, g)]
    lados = rejilla('B', np.array([np.column_stack([cont, np.full(n, z)]) for z in (0.0, 0.004, g)]), cu=True, ang=50); out = [lados.pintar(lambda V: 0.72 + 0.28 * suave(0, g, V[:, 2])), placa('A', cont, 0.004, 0.0015).mover((0, 0, g - 0.001)).pintar(lambda V: 0.70 + 0.30 * suave(0.155, 0.02, np.hypot(V[:, 0] * 1.1, V[:, 1] + 0.05))), placa('B', cont, 0.003, 0.001).mover((0, 0, -0.003), (0, 180, 0))]
    fil = np.column_stack([cont, np.full(n, g + 0.001)]); out.append(barrido('C', fil, [(0.003, -0.003), (0.0045, 0.0025), (-0.004, 0.0035)], normal=uni(np.column_stack([recortar(cont, -0.01) - cont, 0 * cont[:, :1]])), cerrado=True, seccerrada=False, ang=60))
    z = g + 0.003; out += [torno('C', [(0, 0.040, 0), (0, 0.040, 0.0014), (0, 0.032, 0.0018)], 0, 14, ang=60).mover((0, 0.018, z)), torno('Metal', [(0, 0.0335, 0.0016), (0, 0.031, 0.0022), (0, 0.0285, 0.0016)], 0, 14, ang=80).mover((0, 0.018, z)), cilindro('C', 0.0285, 0.0020, 14, tapa0=False).pintar(0.45).mover((0, 0.018, z)), caja('B', (0.092, 0.018, 0.012), 0.004, (0, -0.122, z + 0.004), sin=('-z',))]
    out.append(caja('B', (0.044, 0.320, 0.024), 0.008, (0, 0.250, z - 0.012), fina=(0.98, 1))); out.append(caja('C', (0.043, 0.345, 0.006), 0.002, (0, 0.235, z + 0.003), sin=('-z',))); out += [caja('Metal', (0.041, 0.0030, 0.0022), 0.0006, (0, y, z + 0.0068), sin=('-z', '+x', '-x')) for y in (0.385, 0.345, 0.308, 0.273, 0.240, 0.210, 0.182)]
    out.append(placa('B', [(-0.022, 0.400), (0.022, 0.400), (0.036, 0.420), (0.036, 0.505), (0.012, 0.518), (0, 0.508), (-0.012, 0.518), (-0.036, 0.505), (-0.036, 0.420)], 0.018, 0.005, atras=True).mover((0, 0, z - 0.018)))
    for s in (1, -1):
        out += [p for y in (0.430, 0.460, 0.490) for p in (cilindro('Metal', 0.0045, 0.018, 5).tr(base((s, 0, 0), (0, 1, 0), (s * 0.034, y, z - 0.009))), esfera('C', (s * 0.056, y, z - 0.009), (0.007, 0.0095, 0.006), 6, 4))]
    out += [barrido('Ojo' if False else 'Metal', [(x * 1.4, -0.122, z + 0.0105), (x, 0.40, z + 0.0085)], [(0, -0.0010), (0.0008, 0), (0, 0.0010)], normal=(0, 0, 1), seccerrada=False, tapas=False) for x in np.linspace(-0.015, 0.015, 6)]
    out = [p.tr(b) for p in out]; out.append(correa(c, 'C', [(-0.12, 0.16, 1.18), (-0.17, -0.02, 1.21), (-0.07, -0.22, 1.31), (0.05, -0.2, 1.44), (0.10, -0.08, 1.53), (0.09, 0.08, 1.53), (0.05, 0.18, 1.45)], 0.036, 0.006, 14, 0.006)[0]); return out


@acc('mochila_caparazon', 'recluta', 'Spine2', tope=1800)
def _caparazon(c):
    # caparazón de tortuga: placas en relieve con surcos, borde festoneado y panza
    b = espalda(c, 1.31, 0.002); R_ = np.array([0.178, 0.238]); H_ = 0.125; dom = lambda x, y: H_ * np.sqrt(np.maximum(1 - (x / R_[0]) ** 2 - (y / R_[1]) ** 2, 0)) ** 0.85; out = []
    N = 26; A = np.linspace(0, 2 * math.pi, N, endpoint=False); fe = 1 + 0.030 * (np.arange(N) % 2); G = [np.column_stack([R_[0] * k * f * np.cos(A), R_[1] * k * f * np.sin(A), np.full(N, z)]) for k, f, z in ((0.80, 1, -0.004), (1.05, fe, 0.006), (1.08, fe, 0.018), (0.98, 1, 0.034), (0.90, 1, 0.045))]; out.append(rejilla('B', np.array(G), cu=True, ang=60).pintar(lambda V: 0.72 + 0.28 * suave(0.85, 1.08, np.hypot(V[:, 0] / R_[0], V[:, 1] / R_[1]))))
    base_ = lambda r_, n=20: np.column_stack([R_[0] * r_ * np.cos(np.linspace(0, 2 * math.pi, n, endpoint=False)), R_[1] * r_ * np.sin(np.linspace(0, 2 * math.pi, n, endpoint=False))]); K = [np.column_stack([q, dom(q[:, 0], q[:, 1]) + 0.004]) for q in (base_(0.95), base_(0.72), base_(0.42), base_(0.0))]; out.append(rejilla('B', np.array(K), cu=True, ang=80).pintar(0.45))
    hexa = [(0, 0.128), (0, 0.0), (0, -0.128)]; P = []
    for x, y in hexa:
        P.append(np.array([(x + 0.058 * math.cos(a) * (1.0 if abs(math.sin(a)) > 0.5 else 1.10), y + 0.066 * math.sin(a) * 0.98) for a in np.radians((0, 60, 120, 180, 240, 300))]))
    for s in (1, -1):
        for y0, y1, x0, x1 in ((0.066, 0.170, 0.040, 0.135), (-0.064, 0.064, 0.066, 0.158), (-0.170, -0.066, 0.040, 0.135)):
            q = [(x0, y1), (x0 + 0.030, (y0 + y1) / 2 + (0.0 if y0 * y1 < 0 else (0.030 if y0 > 0 else -0.030))), (x0, y0), (x1, y0), (x1 + 0.006, (y0 + y1) / 2), (x1, y1)] if y0 * y1 < 0 else ([(0.032, 0.190), (0.064, 0.130), (0.036, 0.069), (0.150, 0.069), (0.135, 0.125), (0.085, 0.182)] if y0 > 0 else [(0.036, -0.069), (0.064, -0.130), (0.032, -0.190), (0.085, -0.182), (0.135, -0.125), (0.150, -0.069)])
            P.append(np.array([(s * x, y) for x, y in q]))
    for q in P:
        q = np.array(q); q = q if np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1]) > 0 else q[::-1]; lim = np.hypot(q[:, 0] / R_[0], q[:, 1] / R_[1]); q = q * np.minimum(1, 0.93 / np.maximum(lim, 1e-6))[:, None]; q = np.concatenate([[a, (a + d) / 2] for a, d in zip(q, np.roll(q, -1, 0))]); m = q.mean(0); capas = [(0.93, 0.0), (0.88, 0.011), (0.55, 0.017), (0.0, 0.020)]
        G = [np.column_stack([m + (q - m) * k, dom(*(m + (q - m) * k).T) + e]) for k, e in capas]; p = rejilla('A', np.array(G), cu=True, ang=55); d0 = lambda V, m=m, L=np.linalg.norm(q - m, axis=1).max(): np.hypot(V[:, 0] - m[0], V[:, 1] - m[1]) / L; out.append(p.pintar(lambda V: 0.60 + 0.40 * suave(1.0, 0.25, d0(V))).pintar(lambda V: 1 - 0.13 * bulto(d0(V), 0.52, 0.07)))
    return [p.tr(b) for p in out]


@acc('mochila_katana', 'recluta', 'Spine2', tope=1800)
def _katana(c):
    # katana y wakizashi en sus vainas, cruzadas, con cordón trenzado, guarda calada y rayo
    b = espalda(c, 1.33, 0.004); out = []
    def sable(L, La, g, z, k=1.0):
        q = []; t = np.linspace(0, 1, 9); C = np.stack([0.030 * k * (2 * t - 1) ** 2, 0.02 - L * t, 0 * t], 1); q.append(barrido('A', C, redonda(1.0, 8), normal=(0, 0, 1), esc=np.column_stack([np.full(9, 0.0135 * k), np.interp(t, (0, 0.95, 1), (0.024, 0.020, 0.016)) * k]), ang=70).pintar(lambda V: 0.78 + 0.22 * suave(-L, 0, V[:, 1])))
        q += [barrido(m_, C[i:i + 2] * 1.0, redonda(1.0, 8), normal=(0, 0, 1), esc=np.array([[0.0155, 0.0265]] * 2) * k * f_, ang=60) for i, m_, f_ in ((0, 'Metal', 1.0), (7, 'Metal', 0.92))]
        T = uni(C[0] - C[1]); m = np.eye(4); m[:3, 2] = T; m[:3, 0] = np.cross((0, 0, 1), T); m[:3, 1] = (0, 0, 1); m[:3, 0] = np.cross(m[:3, 1], T); m[:3, 3] = C[0]
        q.append(torno('Metal', [(0, 0.020, 0), (0, 0.046, 0.0), (0, 0.049, 0.005), (0, 0.046, 0.010), (0, 0.020, 0.010)], 0, 12, f=lambda A, j, x, y, z: (x * (1 + 0.07 * np.cos(4 * A)), y * 0.86 * (1 + 0.07 * np.cos(4 * A)), z), ang=45).mover(esc=(k, k, 1)).tr(m))
        q.append(barrido('B', [(0, 0, 0.010), (0, 0, La)], redonda(1.0, 8), normal=(0, 1, 0), esc=np.array([[0.0125, 0.0195]] * 2) * k, ang=60).tr(m)); q.append(torno('Metal', [(0, 0.019, La - 0.004), (0, 0.021, La + 0.004), (0, 0.016, La + 0.014), (0, 0, La + 0.016)], 0, 8, ang=60).mover(esc=(k, 0.72 * k, 1)).tr(m))
        nd = max(4, int(La / 0.030))
        for s in (1, -1):
            zz = np.linspace(0.012, La - 0.006, 2 * nd + 1); X = 0.0205 * k * np.where(np.arange(2 * nd + 1) % 2, -1, 1) * s; q.append(barrido('C', np.stack([X, np.full(len(zz), 0.0132 * k) * (1 - 0.35 * (np.abs(X) > 0.0) * 1), zz], 1), [(0.0, -0.0050), (0.0050, 0), (0.0, 0.0050)], normal=(0, 1, 0), seccerrada=False, tapas=False, ang=70).tr(m))
        q.append(barrido('Metal', [(0, 0.0128 * k, 0.03), (0, 0.0128 * k, La * 0.6)], [(0, -0.004), (0.003, 0), (0, 0.004)], normal=(0, 1, 0), seccerrada=False, tapas=False).tr(m))
        for y in (-0.10 * k, -0.125 * k):                          # cordón en la vaina
            q.append(torno('C', [(0, 0.0255, -0.008), (0, 0.030, 0), (0, 0.0255, 0.008)], 0, 8, f=lambda A, j, x, yy, z: (x * k, yy * 0.66 * k, z), ang=80).mover(rot=(-90, 0, 0)).mover((0.030 * k * (1 + 2 * y / L) ** 2, y, 0)))
        return [p.tr(b @ matriz((0, 0, z), (0, 0, g)) @ matriz((0, 0.16 * k, 0))) for p in q]
    out += sable(0.50, 0.185, 36, 0.052) + sable(0.36, 0.115, -40, 0.022, 0.86)
    m = b @ matriz((0.030, -0.06, 0.066), (0, 0, 36)); out += [tubo('C', [(-0.010, 0.05, 0.004), (-0.055, 0.0, 0.006), (-0.030, -0.075, 0.004), (-0.050, -0.125, 0.002)], [0.0075, 0.0075, 0.0075, 0.011], 5, 9).tr(m), tubo('C', [(0.010, 0.05, 0.004), (0.050, -0.010, 0.006), (0.036, -0.105, 0.002)], [0.0075, 0.0075, 0.011], 5, 7).tr(m)]
    out.append(placa('D', [(0.010, 0.040), (-0.030, -0.006), (-0.006, -0.002), (-0.016, -0.040), (0.032, 0.012), (0.008, 0.008)], 0.007, 0.002).tr(b @ matriz((0.0, 0.015, 0.072)))); return out + [caja('A', (0.075, 0.110, 0.030), 0.010, (0, 0.0, 0.012)).tr(b)]


@acc('mochila_aleta', 'recluta', 'Spine2', tope=1800)
def _aleta(c):
    # aleta de tiburón gorda y lisa, con muescas y cicatriz, montada en una placa con correas
    b = espalda(c, 1.33, 0.002); n = 9; T = np.linspace(0, 1, n); out = []; G = []
    for t in T:                                                    # secciones paralelas a la espalda: gota que se afina hacia la punta y se inclina hacia abajo
        z = 0.006 + 0.245 * t; arriba = 0.165 * (1 - t) ** 0.62 - 0.085 * t; abajo = -0.150 + 0.020 * t - 0.060 * t * t + 0.030 * math.sin(t * math.pi); w = 0.036 * (1 - t) ** 0.8 + 0.022 * (1 - t) ** 6 + 0.0015
        a = np.linspace(0, 2 * math.pi, 12, endpoint=False); u = (1 - np.cos(a)) / 2; G.append(np.column_stack([w * np.sin(a) * (1 - 0.55 * u ** 1.5), arriba + (abajo - arriba) * u, np.full(12, z)]))
    G = np.array(G); p = rejilla('A', G, cu=True, ang=80); p = orientar(p, G.mean(1)); out.append(p.pintar(lambda V: 0.66 + 0.34 * suave(0.0, 0.16, V[:, 2])).pintar(lambda V: 1 - 0.25 * suave(-0.09, -0.16, V[:, 1])))
    k = lambda y, z, s: s * (np.interp(z, G[:, 0, 2], [np.interp(-y, -G[i, :7, 1], np.abs(G[i, :7, 0])) for i in range(n)]))
    for s in (1, -1):
        for y0, z0, y1, z1 in ((0.050, 0.060, -0.055, 0.085), (0.030, 0.085, -0.060, 0.110), (0.012, 0.110, -0.066, 0.133)):
            t = np.linspace(0, 1, 5); Y, Z = y0 + (y1 - y0) * t, z0 + (z1 - z0) * t; C = np.array([(k(y, z, s), y, z) for y, z in zip(Y, Z)]); out.append(barrido('B', C, [(0.0, -0.0055), (0.0028, 0), (0.0, 0.0055)], normal=(s, 0, 0), esc=[0.3, 1, 1.1, 1, 0.3], seccerrada=False, tapas=False, ang=80))
    out += [placa('B', [(-0.075, -0.185), (0.075, -0.185), (0.100, -0.10), (0.090, 0.13), (0.045, 0.195), (-0.045, 0.195), (-0.090, 0.13), (-0.100, -0.10)], 0.018, 0.008, hundido=(0.012, 0.004)).mover((0, 0, -0.006))] + [domo('B', 0.0105, 0.009, 6).mover((s * 0.074, y, 0.010)) for s in (1, -1) for y in (-0.115, 0.0, 0.110)]
    out += [barrido('B', [(-0.074, y, 0.013), (-0.045, y, 0.022), (0, y, 0.026), (0.045, y, 0.022), (0.074, y, 0.013)], cinta(0.026, 0.006, 0.002), normal=(0, 0, 1), tapas=False, ang=50) for y in (-0.170,)]; return [p.tr(b) for p in out]


@acc('mochila_jetpack', 'recluta', 'Spine2', tope=1800)
def _jetpack(c):
    # dos cohetes panzones con toberas encendidas, cuerpo central con medidores y aletas
    b = espalda(c, 1.29); out = [caja('A', (0.150, 0.300, 0.080), 0.026, (0, 0.020, 0.042), panza=0.008).pintar(lambda V: 0.76 + 0.24 * suave(-0.12, 0.1, V[:, 1])), caja('B', (0.156, 0.034, 0.086), 0.016, (0, 0.110, 0.042)), placa('C', [(-0.050, -0.045), (0.050, -0.045), (0.050, 0.060), (-0.050, 0.060)], 0.012, 0.004, hundido=(0.006, 0.004)).mover((0, 0.0, 0.080)), torno('Metal', [(0, 0.026, 0), (0, 0.027, 0.008), (0, 0.021, 0.012)], 0, 10, ang=45).mover((0, 0.026, 0.088)), cilindro('Luz', 0.021, 0.010, 9, tapa0=False).mover((0, 0.026, 0.088))]
    out += [caja('Luz', (0.014, 0.020, 0.008), 0.002, (x, -0.022, 0.088), sin=('-z',)) for x in (-0.026, 0, 0.026)]
    for s in (1, -1):
        m = matriz((s * 0.118, 0, 0.070), (-90, 0, 0), (1, 1, 1)); T = [torno('A', [(0, 0.044, -0.150), (0, 0.062, -0.120), (0, 0.068, -0.02), (0, 0.062, 0.110), (0, 0.054, 0.140)], 0, 14, ang=60).pintar(lambda V: 0.74 + 0.26 * suave(-0.14, 0.06, V[:, 2])), torno('B', [(0, 0.055, 0.137), (0, 0.058, 0.146), (0, 0.046, 0.186), (0, 0.024, 0.218), (0, 0, 0.228)], 0, 14, ang=60), torno('B', [(0, 0.0665, -0.045), (0, 0.0705, -0.040), (0, 0.0700, -0.012), (0, 0.0660, -0.006)], 0, 14, ang=50)]
        T += [torno('Metal', [(0, 0.046, -0.146), (0, 0.040, -0.160), (0, 0.040, -0.172), (0, 0.062, -0.226), (0, 0.056, -0.228), (0, 0.034, -0.176)][::-1], 0, 14, ang=45).dar_vuelta() if False else torno('Metal', [(0, 0.034, -0.176), (0, 0.055, -0.228), (0, 0.062, -0.224), (0, 0.042, -0.172), (0, 0.040, -0.158), (0, 0.047, -0.146)], 0, 14, ang=45), torno('Luz', [(0, 0, -0.268), (0, 0.022, -0.238), (0, 0.040, -0.206), (0, 0.030, -0.180)], 0, 9, ang=80).pintar(lambda V: 0.72 + 0.28 * suave(-0.27, -0.2, V[:, 2])), esfera('Metal', (0, 0, 0.232), 0.009, 6, 4)]
        out += [p.tr(m) for p in T]
        out.append(placa('B', [(0.055, -0.020), (0.055, -0.135), (0.130, -0.190), (0.118, -0.100)], 0.014, 0.005, atras=True).mover((0, 0, -0.007)).tr(matriz((s * 0.118, 0, 0.070), (0, -35 if s > 0 else 215, 0))))
        out += [tubo('C', [(s * 0.050, 0.150, 0.060), (s * 0.075, 0.185, 0.085), (s * 0.095, 0.150, 0.110)], 0.0095, 6, 7), caja('Metal', (0.040, 0.026, 0.030), 0.006, (s * 0.068, -0.070, 0.066))]
        out += remaches('Metal', [(s * 0.055, y, 0.0895) for y in (-0.10, 0.150)], (0, 0, 1), 0.0075, 0.006, 5)
    return [p.tr(b) for p in out]


@acc('mochila_alas_mecha', 'recluta', 'Spine2', tope=1800)
def _alas_mecha(c):
    # alas de acero: seis plumas por lado como navajas, articulación, propulsor central
    b = espalda(c, 1.37); out = [caja('A', (0.120, 0.190, 0.070), 0.022, (0, -0.02, 0.036), fina=(0.8, 1)).pintar(lambda V: 0.76 + 0.24 * suave(-0.1, 0.06, V[:, 1])), torno('Metal', [(0, 0.036, 0), (0, 0.040, 0.010), (0, 0.032, 0.016), (0, 0.027, 0.010)], 0, 12, ang=45).mover((0, 0.010, 0.068)), domo('Luz', 0.027, 0.012, 10).mover((0, 0.010, 0.076)), caja('Luz', (0.012, 0.060, 0.008), 0.003, (0, -0.075, 0.070))]
    der = [tubo('Metal', [(0.045, 0.020, 0.040), (0.100, 0.055, 0.050), (0.165, 0.110, 0.055)], [0.021, 0.018, 0.022], 8, 6), torno('A', [(0, 0.036, -0.022), (0, 0.040, -0.014), (0, 0.040, 0.014), (0, 0.030, 0.024), (0, 0, 0.026)], 0, 11, ang=50).mover((0.165, 0.110, 0.055)), cilindro('Luz', 0.017, 0.030, 8, tapa0=False).mover((0.165, 0.110, 0.055))]
    for i, (g, L, w) in enumerate(((60, 0.300, 0.040), (38, 0.385, 0.046), (17, 0.400, 0.047), (-4, 0.350, 0.045), (-25, 0.285, 0.041), (-47, 0.215, 0.036))):
        P = [(0.020, -0.012), (L * 0.30, -w * 0.62), (L * 0.78, -w * 0.55), (L, 0.004), (L * 0.80, w * 0.40), (L * 0.32, w * 0.45), (0.020, 0.012)]; m = matriz((0.165, 0.110, 0.050 - 0.009 * i), (0, 10, g)); hoja = placa('A', P, 0.013, 0.006, atras=True).deformar(lambda V, L=L: np.column_stack([V[:, 0], V[:, 1], V[:, 2] - 0.10 * (V[:, 0] / 0.4) ** 2 * 0.4])).pintar(lambda V, L=L: 0.58 + 0.42 * suave(0.03, L * 0.75, V[:, 0])); der.append(hoja.tr(m))
        der.append(placa('Metal', [(0.016, -0.015), (L * 0.34, -0.012), (L * 0.42, 0.0), (L * 0.34, 0.010), (0.016, 0.013)], 0.0185, 0.004).tr(m)); lz = np.array([(L * 0.46, 0.0), (L * 0.66, -0.002), (L * 0.86, 0.001)]); der.append(barrido('Luz', np.column_stack([lz, 0.0136 - 0.25 * lz[:, 0] ** 2]), [(0, -0.0045), (0.0022, 0), (0, 0.0045)], normal=(0, 0, 1), esc=[1, 0.8, 0.15], seccerrada=False, tapas=False, ang=80).tr(m))
    return [p.tr(b) for p in out + espejos(*der)]
