# Granadas y caja de suministro de Salto Final (diseños propios). Requiere armas_base.py, armas_horneado.py y
# loot_modelos.py antes. Medidas en metros, arriba +Z, frente +Y (en glTF: arriba +Y, frente -Z).
#
# granadas(): 'objetos_granada' (explosiva: piña verde con espoleta, palanca y anillo) y 'objetos_impulso' (núcleo que
#   brilla entre dos tapas de metal). Van al mismo grupo que los objetos del piso, con el pivote en su centro.
# suministro(): 'suministro_caja' + 'suministro_tapa' (pivote en la bisagra de atrás), con el pivote de la caja en el
#   piso. globo(): 'globo_tela' con las sogas; el pivote queda en el nudo, donde se ata a la caja.
import bpy, bmesh, math
from mathutils import Matrix

PALETA.update({
    'VerdeGranada': dict(c=(0.075, 0.130, 0.040), m=0.15, r=0.48),
    'AzulSuministro': dict(c=(0.020, 0.115, 0.330), m=0.1, r=0.42),
    'BlancoSuministro': dict(c=(0.72, 0.74, 0.76), m=0.0, r=0.45),
    'NaranjaSuministro': dict(c=(0.90, 0.24, 0.02), m=0.0, r=0.45),
    'TelaGlobo': dict(c=(0.030, 0.180, 0.520), m=0.0, r=0.62),
    'TelaGloboClara': dict(c=(0.86, 0.88, 0.90), m=0.0, r=0.62),
    'TelaGloboNaranja': dict(c=(0.95, 0.27, 0.03), m=0.0, r=0.62),
})
DESGASTE.update({
    'VerdeGranada': ((0.34, 0.40, 0.24), 0.7, 0.5), 'AzulSuministro': ((0.28, 0.44, 0.66), 0.6, 0.3),
    'BlancoSuministro': ((0.92, 0.93, 0.94), 0.3, 0.2), 'NaranjaSuministro': ((1.0, 0.52, 0.22), 0.4, 0.2),
})


def granada(A, X):
    g = 'granada'
    r, h = 0.078, 0.088                       # radio y media altura de la piña
    perfil = [(-h, 0.0), (-h, 0.030)]
    # tres canaletas alrededor: la piña queda en cuatro anillos de gajos
    for k in range(29):
        t = -1 + 2 * k / 28
        z = t * h * 0.97
        rr = r * math.sqrt(max(0.0, 1 - (abs(t) ** 2.6) * 0.84))
        if any(abs(t - c) < 0.05 for c in (-0.5, 0.0, 0.5)):
            rr -= 0.006
        perfil.append((z, rr))
    perfil += [(h, 0.030), (h, 0.0)]
    torno(A, 'granada_cuerpo', perfil, 'VerdeGranada', eje='z', centro=(X, 0), segs=24, bisel=0.0015, grupo=g)
    # gajos: costillas verticales apenas salidas entre las canaletas
    for k in range(8):
        a = 2 * math.pi * k / 8
        for z0 in (-0.066, -0.022, 0.022, 0.066):
            rr = r * math.sqrt(1 - (abs(z0 / h) ** 2.6) * 0.84) - 0.001
            b = 0.036 if abs(z0) < 0.05 else 0.030
            c = caja(A, 'granada_gajo%d_%d' % (k, int(z0 * 1000)), (0, 0, 0), (0.012, b, 0.030), 'VerdeGranada', r=0.0,
                     eje='x', bisel=0.003, grupo=g)
            c.matrix_world = Matrix.Translation((X + rr * math.cos(a), rr * math.sin(a), z0)) @ Matrix.Rotation(a, 4, 'Z') \
                @ Matrix.Rotation(-math.asin(max(-1, min(1, z0 / h * 0.55))), 4, 'Y')
    torno(A, 'granada_franja', [(-0.005, 0.0), (-0.005, r + 0.003), (0.005, r + 0.003), (0.005, 0.0)], 'Tinte', eje='z',
          centro=(X, 0), segs=40, bisel=0.0, grupo=g)
    # espoleta, palanca que baja por el costado y anillo
    torno(A, 'granada_cuello', [(h - 0.006, 0.0), (h - 0.006, 0.034), (h + 0.008, 0.034), (h + 0.012, 0.024),
                                (h + 0.034, 0.024), (h + 0.040, 0.018), (h + 0.040, 0.0)], 'AceroOscuro', eje='z',
          centro=(X, 0), segs=24, bisel=0.001, grupo=g)
    prisma(A, 'granada_palanca', [(-0.022, h + 0.036), (-0.022, h + 0.048), (0.030, h + 0.048), (0.074, h + 0.012),
                                  (0.094, 0.030), (0.094, -0.030), (0.086, -0.030), (0.086, 0.026), (0.066, h + 0.004),
                                  (0.026, h + 0.036)], X - 0.012, X + 0.012, 'Acero', eje='x', n=3, bisel=0.0015, grupo=g)
    aro = [(X - 0.030 - 0.026 * math.cos(t) - 0.026, -0.004, h + 0.022 + 0.026 * math.sin(t)) for t in
           [2 * math.pi * k / 20 for k in range(21)]]
    tubo(A, 'granada_anillo', aro, 0.0038, 'Laton', segs=8, grupo=g)
    tubo(A, 'granada_perno', [(X - 0.034, -0.004, h + 0.022), (X + 0.034, -0.004, h + 0.022)], 0.0036, 'Laton', segs=8, grupo=g)
    return 0.0


def impulso(A, X):
    g = 'impulso'
    torno(A, 'impulso_nucleo', [(-0.052, 0.0), (-0.050, 0.050), (-0.028, 0.064), (0.0, 0.069), (0.028, 0.064),
                                (0.050, 0.050), (0.052, 0.0)], 'Tinte', eje='z', centro=(X, 0), segs=32, bisel=0.0, grupo=g)
    for s in (-1, 1):
        # tapas en escalera, con un aro claro y un botón
        p = [(0.044, 0.0), (0.044, 0.073), (0.050, 0.079), (0.066, 0.079), (0.072, 0.073), (0.084, 0.058), (0.100, 0.050),
             (0.106, 0.044), (0.106, 0.0)]
        torno(A, 'impulso_tapa%d' % s, [(z * s, r) for z, r in (p if s > 0 else p[::-1])], 'Grafito', eje='z', centro=(X, 0), segs=36,
              bisel=0.0015, grupo=g)
        q = [(0.055, 0.0), (0.055, 0.0815), (0.061, 0.0815), (0.061, 0.0)]
        torno(A, 'impulso_aro%d' % s, [(z * s, r) for z, r in (q if s > 0 else q[::-1])], 'Acero', eje='z', centro=(X, 0), segs=36,
              bisel=0.0, grupo=g)
        q = [(0.100, 0.0), (0.100, 0.026), (0.116, 0.022), (0.118, 0.0)]
        torno(A, 'impulso_boton%d' % s, [(z * s, r) for z, r in (q if s > 0 else q[::-1])], 'Tinte', eje='z', centro=(X, 0), segs=20,
              bisel=0.0, grupo=g)
    # cuatro puentes que abrazan el núcleo
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        c = caja(A, 'impulso_puente%d' % k, (0, 0, 0), (0.014, 0.026, 0.100), 'AceroOscuro', r=0.005, eje='x', bisel=0.002, grupo=g)
        c.matrix_world = Matrix.Translation((X + 0.071 * math.cos(a), 0.071 * math.sin(a), 0)) @ Matrix.Rotation(a, 4, 'Z')
    return 0.0


def granadas():
    A = Arma('objetos')
    piv = {}
    for k, (nombre, fn) in enumerate((('granada', granada), ('impulso', impulso))):
        X = k * 0.8
        piv[nombre] = (X, 0, fn(A, X))
    return A, finalizar(A, piv)


# Caja de suministro: 1,5 x 1,1 m y 1 m de alto, con patas, esquineros, panel blanco con rayo y cuatro argollas.
def suministro():
    A = Arma('suministro')
    w, d, h0, h1 = 1.50, 1.10, 0.10, 0.74
    zc, alto = (h0 + h1) / 2, h1 - h0
    g = 'caja'
    # cajón abierto arriba: piso y cuatro lados
    caja(A, 's_piso', (0, 0, h0 + 0.03), (w - 0.04, d - 0.04, 0.06), 'Grafito', r=0.01, eje='z', bisel=0.004, grupo=g)
    for s in (-1, 1):
        caja(A, 's_frente%d' % s, (0, s * (d / 2 - 0.03), zc), (w, 0.06, alto), 'AzulSuministro', r=0.02, eje='y', bisel=0.006, grupo=g)
        caja(A, 's_lado%d' % s, (s * (w / 2 - 0.03), 0, zc), (0.06, d - 0.1, alto), 'AzulSuministro', r=0.02, eje='x', bisel=0.006, grupo=g)
        # panel hundido claro con el rayo naranja
        caja(A, 's_panel%d' % s, (0, s * (d / 2 + 0.004), zc), (w * 0.56, 0.018, alto * 0.66), 'BlancoSuministro', r=0.04, eje='y',
             bisel=0.003, grupo=g)
        rayo = [(0.05, 0.19), (-0.13, -0.03), (-0.02, -0.03), (-0.06, -0.19), (0.13, 0.05), (0.02, 0.05)]
        y = s * (d / 2 + 0.014)
        prisma(A, 's_rayo%d' % s, [(x * 1.0, zc + z) for x, z in rayo], min(y, y + s * 0.008), max(y, y + s * 0.008), 'NaranjaSuministro',
               eje='y', n=1, bisel=0.001, grupo=g)
        for sx in (-1, 1):
            caja(A, 's_banda%d%d' % (s, sx), (sx * w * 0.375, s * (d / 2 + 0.002), zc), (0.05, 0.016, alto * 0.98), 'AceroOscuro', r=0.006,
                 eje='y', bisel=0.003, grupo=g)
        caja(A, 's_plano%d' % s, (s * (w / 2 + 0.002), 0, zc), (0.016, d * 0.5, alto * 0.5), 'BlancoSuministro', r=0.04, eje='x',
             bisel=0.003, grupo=g)
        # manija de los costados
        tubo(A, 's_manija%d' % s, [(s * (w / 2 + 0.01), -0.16, zc), (s * (w / 2 + 0.075), -0.13, zc), (s * (w / 2 + 0.075), 0.13, zc),
                                   (s * (w / 2 + 0.01), 0.16, zc)], 0.017, 'Goma', segs=10, grupo=g)
    for sx in (-1, 1):
        for sy in (-1, 1):
            caja(A, 's_esquina%d%d' % (sx, sy), (sx * (w / 2 - 0.045), sy * (d / 2 - 0.045), zc), (0.13, 0.13, alto + 0.03), 'Acero',
                 r=0.03, eje='z', bisel=0.006, grupo=g)
            caja(A, 's_pata%d%d' % (sx, sy), (sx * (w / 2 - 0.1), sy * (d / 2 - 0.1), 0.05), (0.2, 0.2, 0.1), 'Goma', r=0.04, eje='z',
                 bisel=0.008, grupo=g)
    # lo que se ve al abrirla: un fondo que brilla
    caja(A, 's_brillo', (0, 0, h1 - 0.14), (w - 0.14, d - 0.14, 0.02), 'BrilloCofre', r=0.0, eje='z', bisel=0.0, grupo=g)
    # tapa
    g = 'tapa'
    zt = h1 + 0.012
    prisma(A, 's_tapa', [(-d / 2 - 0.01, zt), (-d / 2 - 0.01, zt + 0.10), (-d / 2 + 0.12, zt + 0.19), (d / 2 - 0.12, zt + 0.19),
                         (d / 2 + 0.01, zt + 0.10), (d / 2 + 0.01, zt)], -w / 2 - 0.01, w / 2 + 0.01, 'AzulSuministro', eje='x', n=3, bisel=0.008,
           grupo=g)
    for sx in (-1, 0, 1):
        x = sx * w * 0.375
        prisma(A, 's_tapa_banda%d' % sx, [(-d / 2 - 0.022, zt - 0.02), (-d / 2 - 0.022, zt + 0.105), (-d / 2 + 0.115, zt + 0.203),
                                          (d / 2 - 0.115, zt + 0.203), (d / 2 + 0.022, zt + 0.105), (d / 2 + 0.022, zt - 0.02)],
               x - (0.10 if sx == 0 else 0.03), x + (0.10 if sx == 0 else 0.03), 'NaranjaSuministro' if sx == 0 else 'AceroOscuro', eje='x', n=3, bisel=0.003, grupo=g)
    caja(A, 's_traba', (0, d / 2 + 0.03, zt - 0.01), (0.16, 0.04, 0.14), 'Acero', r=0.02, eje='y', bisel=0.005, grupo=g)
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = (sx * (w / 2 - 0.12), sy * (d / 2 - 0.2), zt + 0.2)
            tubo(A, 's_argolla%d%d' % (sx, sy), [(c[0] + 0.045 * math.cos(t), c[1], c[2] + 0.045 * math.sin(t)) for t in
                                                 [2 * math.pi * k / 16 for k in range(17)]], 0.011, 'Acero', segs=8, grupo=g)
    return A, finalizar(A, {'caja': (0, 0, 0), 'tapa': (0, -d / 2, h1)})


# Globo de 12 gajos: tela de tres colores, boca abajo y sogas hasta las argollas de la caja (que cuelga 2,6 m más abajo).
CUELGA = 2.6


def globo():
    A = Arma('globo')
    g = 'tela'
    R, zc, gajos = 2.1, 2.9, 12

    def radio(t):                              # t: 0 abajo (la boca), 1 arriba
        if t < 0.55:
            return 0.34 + (R - 0.34) * math.sin(math.pi / 2 * t / 0.55) ** 0.9
        return R * math.sqrt(max(0.0, 1 - ((t - 0.55) / 0.45) ** 2.2))

    n, sub = 22, 4
    for k in range(gajos):
        bm = bmesh.new()
        filas = []
        for i in range(n + 1):
            t = i / n
            z = 0.55 + t * 4.3
            fila = []
            for j in range(sub + 1):
                u = j / sub
                a = 2 * math.pi * (k + u) / gajos
                r = radio(t) * (1 + 0.035 * math.sin(math.pi * u))     # cada gajo se infla un poco entre costuras
                fila.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
            filas.append(fila)
        for i in range(n):
            for j in range(sub):
                bm.faces.new((filas[i][j], filas[i][j + 1], filas[i + 1][j + 1], filas[i + 1][j]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if sum((f.calc_center_median() - V(0, 0, zc)).dot(f.normal) for f in bm.faces) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        for f in bm.faces:
            f.smooth = True
        A.add(_obj('globo_gajo%d' % k, bm, ('TelaGlobo', 'TelaGloboClara', 'TelaGlobo', 'TelaGloboNaranja')[k % 4], A.col), g)
    aro = [(0.35 * math.cos(t), 0.35 * math.sin(t), 0.55) for t in [2 * math.pi * k / 24 for k in range(25)]]
    tubo(A, 'globo_boca', aro, 0.04, 'Acero', segs=8, grupo=g)
    for sx in (-1, 1):
        for sy in (-1, 1):
            tubo(A, 'globo_soga%d%d' % (sx, sy), [(sx * 0.24, sy * 0.24, 0.55), (sx * 0.62, sy * 0.35, -CUELGA + 1.0)], 0.014, 'Cuerda', segs=6,
                 grupo=g)
    return A, finalizar(A, {'tela': (0, 0, 0)})
