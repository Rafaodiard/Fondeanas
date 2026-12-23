# Segunda tanda de armas de Salto Final (diseños propios): escopeta táctica, revólver y rifle de ráfaga.
# Requiere armas_base.py y armas_modelos.py ejecutados antes; mismas medidas y convenciones.
# La táctica y el de ráfaga comparten los pivotes de las piezas móviles con la escopeta y el rifle: en el juego usan
# los mismos clips de recarga y bombeo (rig.js). El revólver tiene el suyo (RecargaRevolver, heroe_recargas_nuevas.py).


def tactica():
    # corredera corta de polímero, con empuñadura de pistola, culata regulable, riel y linterna
    A = Arma('tactica')
    z = ANIMA
    cut = cortador(A, 'cajon', cajas=[((0.0215, 0.088, 0.066), (0.012, 0.068, 0.026), 0.004, 'x'),
                                      ((0, 0.104, 0.004), (0.026, 0.080, 0.02), 0.006, 'z')] +
                   espejo_x([((0.0225, 0.004 + 0.012 * i, 0.086), (0.004, 0.0055, 0.014), 0.0, 'x') for i in range(3)]))
    prisma(A, 'cajon', [(-0.054, 0.018, 0.006), (-0.054, 0.090, 0.006), (-0.040, 0.100, 0.006), (0.168, 0.100, 0.004),
                        (0.180, 0.088, 0.004), (0.180, 0.010, 0.004), (0.060, 0.006), (0.0, 0.004), (-0.030, 0.008, 0.01)],
           -0.0225, 0.0225, 'Grafito', bisel=0.0025, cortes=[cut])
    # placa lateral en ángulo (oliva) y pasadores
    for sx in (1, -1):
        prisma(A, 'placa%d' % sx, [(-0.046, 0.024, 0.004), (0.046, 0.024, 0.004), (0.034, 0.056, 0.004), (-0.046, 0.066, 0.004)],
               sx * 0.0215, sx * 0.0240, 'Oliva', n=4, bisel=0.0007)
        for y, zz in ((-0.034, 0.040), (0.026, 0.036), (0.160, 0.024)):
            tornillo(A, 'pas%d_%d' % (sx, int(y * 1000)), (sx * (0.0236 if y < 0.1 else 0.0222), y, zz), 'x', 0.0034,
                     0.0012, signo=sx)
    gatillo_y_guarda(A, 'Polimero')
    empunadura(A, 'empunadura', 'Polimero', panel='Goma')
    # cañón corto con choque dentado, almacén casi del mismo largo y abrazadera con linterna
    dientes = cortador(A, 'choque', cilindros=[((0, 0.588, z), 0.0034, 0.07, e) for e in ('x', 'z')] +
                       [((0, 0.572, z), 0.0030, 0.07, e) for e in ('x', 'z')],
                       cajas=[((0, 0.612, z), (0.07, 0.012, 0.0085), 0.002, 'x'), ((0, 0.612, z), (0.0085, 0.012, 0.07), 0.002, 'z')])
    torno(A, 'canon', [(0.172, 0.0), (0.172, 0.0180), (0.192, 0.0180), (0.196, 0.0158), (0.560, 0.0158), (0.560, 0.0)],
          'Pavonado', centro=(0, z), segs=28)
    torno(A, 'choque', [(0.552, 0.0), (0.552, 0.0180), (0.560, 0.0198), (0.615, 0.0198), (0.615, 0.0125), (0.590, 0.0125),
                        (0.590, 0.0)], 'AceroOscuro', centro=(0, z), segs=28, cortes=[dientes])
    torno(A, 'almacen', [(0.172, 0.0), (0.172, 0.0140), (0.540, 0.0140), (0.540, 0.0)], 'Pavonado', centro=(0, 0.028),
          segs=24)
    torno(A, 'almacen_tapa', [(0.538, 0.0), (0.538, 0.0158), (0.556, 0.0158), (0.562, 0.0125), (0.562, 0.0)],
          'AceroOscuro', centro=(0, 0.028), segs=24)
    caja(A, 'abrazadera', (0, 0.505, 0.048), (0.034, 0.024, 0.062), 'Grafito', r=0.007, eje='y')
    tornillo(A, 'abrazadera_t', (0.017, 0.505, 0.048), 'x', 0.0038, 0.0012)
    torno(A, 'linterna', [(0.450, 0.0), (0.450, 0.0098), (0.505, 0.0098), (0.515, 0.0130), (0.534, 0.0130), (0.534, 0.0108),
                          (0.531, 0.0108), (0.531, 0.0)], 'Polimero', centro=(-0.030, 0.050), segs=20)
    torno(A, 'linterna_lente', [(0.5312, 0.0), (0.5312, 0.0108), (0.5318, 0.0108), (0.5318, 0.0)], 'Lente',
          centro=(-0.030, 0.050), segs=20, bisel=0.0)
    # riel, mira de anillo atrás y guion con punto de rareza
    riel(A, 'riel', -0.046, 0.166, 0.100, mat='Grafito')
    aro = cortador(A, 'alza', cilindros=[((0, -0.020, 0.127), 0.0062, 0.05, 'y')])
    prisma(A, 'alza', [(-0.012, 0.108), (0.012, 0.108), (0.011, 0.134, 0.006), (-0.011, 0.134, 0.006)], -0.026, -0.014,
           'Polimero', eje='y', bisel=0.0012, cortes=[aro])
    prisma(A, 'guion', [(0.520, 0.082), (0.548, 0.082), (0.544, 0.120, 0.002), (0.536, 0.124, 0.002)], -0.003, 0.003,
           'Pavonado', bisel=0.0008)
    torno(A, 'guion_punto', [(0.5345, 0.0), (0.5345, 0.0026), (0.5380, 0.0026), (0.5380, 0.0)], 'Rareza', centro=(0, 0.1215),
          segs=10, bisel=0.0)
    # bomba de polímero con canales cruzados y topes: mismo pivote y recorrido que la de la escopeta
    sec_b = [(-0.022, -0.001, 0.008), (0.022, -0.001, 0.008), (0.0325, 0.018, 0.006), (0.0325, 0.044, 0.006),
             (0.0245, 0.060, 0.006), (-0.0245, 0.060, 0.006), (-0.0325, 0.044, 0.006), (-0.0325, 0.018, 0.006)]
    canales = cortador(A, 'bomba', cajas=espejo_x([((0.0330, 0.226 + 0.024 * i, 0.031), (0.007, 0.012, 0.030), 0.004, 'x')
                                                   for i in range(6)]) +
                       [((0, 0.226 + 0.024 * i, -0.001), (0.030, 0.012, 0.006), 0.003, 'z') for i in range(6)])
    prisma(A, 'bomba', sec_b, 0.202, 0.372, 'Oliva', eje='y', bisel=0.0026, segs=3, cortes=[canales], grupo='bomba')
    prisma(A, 'bomba_tope', [(x * 1.06, 0.030 + (zz - 0.030) * 1.08, r) for x, zz, r in sec_b], 0.370, 0.382, 'Polimero',
           eje='y', bisel=0.002, grupo='bomba')
    prisma(A, 'bomba_tapa', [(x * 0.94, 0.030 + (zz - 0.030) * 0.94, r) for x, zz, r in sec_b], 0.194, 0.203, 'Polimero',
           eje='y', bisel=0.0012, grupo='bomba')
    prisma(A, 'bomba_filete', [(x * 1.012, 0.030 + (zz - 0.030) * 1.012, r) for x, zz, r in sec_b], 0.3625, 0.3685,
           'Rareza', eje='y', bisel=0.0, grupo='bomba')
    for sx in (1, -1):
        caja(A, 'barra%d' % sx, (sx * 0.0155, 0.182, 0.033), (0.004, 0.044, 0.006), 'Pavonado', r=0.002, grupo='bomba')
    caja(A, 'cierre', (0.0180, 0.088, 0.066), (0.008, 0.064, 0.022), 'Acero', r=0.003, grupo='bomba')
    # portacartuchos chico a la izquierda
    caja(A, 'porta', (-0.0245, 0.094, 0.047), (0.0065, 0.052, 0.044), 'Polimero', r=0.005)
    for i, y in enumerate((0.082, 0.106)):
        torno(A, 'cart%d' % i, [(0.030, 0.0), (0.030, 0.0088), (0.074, 0.0088), (0.076, 0.0074), (0.076, 0.0)],
              'Cartucho', eje='z', centro=(-0.0315, y), segs=14, bisel=0.0)
        torno(A, 'base%d' % i, [(0.018, 0.0), (0.018, 0.0094), (0.031, 0.0094), (0.031, 0.0)], 'Laton', eje='z',
              centro=(-0.0315, y), segs=14, bisel=0.0)
    # culata regulable: tubo con muescas, cuerpo con apoyo de mejilla y cantonera
    torno(A, 'tubo_culata', [(-0.205, 0.0), (-0.205, 0.0155), (-0.052, 0.0155), (-0.052, 0.0)], 'Pavonado',
          centro=(0, 0.064), segs=20)
    hueco = cortador(A, 'culata', cajas=[((0, -0.178, 0.018), (0.06, 0.040, 0.034), 0.010, 'x')])
    prisma(A, 'culata', [(-0.112, 0.088, 0.006), (-0.222, 0.092, 0.006), (-0.222, -0.050, 0.008), (-0.196, -0.054, 0.01),
                         (-0.146, 0.022, 0.02), (-0.112, 0.040, 0.008)], -0.0205, 0.0205, 'Oliva', bisel=0.0025, segs=3,
           cortes=[hueco])
    prisma(A, 'mejilla', [(-0.120, 0.086), (-0.212, 0.089), (-0.206, 0.102, 0.008), (-0.128, 0.099, 0.008)], -0.0165, 0.0165,
           'Polimero', bisel=0.002)
    prisma(A, 'cantonera', [(-0.2215, 0.094, 0.003), (-0.234, 0.092, 0.005), (-0.234, -0.052, 0.005),
                            (-0.2215, -0.055, 0.003)], -0.0220, 0.0220, 'Goma', bisel=0.0015)
    for sx in (1, -1):
        prisma(A, 'culata_filete%d' % sx, [(-0.120, 0.064), (-0.210, 0.067), (-0.210, 0.0715), (-0.120, 0.0685)],
               sx * 0.0200, sx * 0.0214, 'Rareza', n=0, bisel=0.0)
    # cartucho suelto para la recarga (oculto hasta que la mano lo trae)
    torno(A, 'cartucho', [(0.108, 0.0), (0.108, 0.0088), (0.152, 0.0088), (0.154, 0.0074), (0.154, 0.0)], 'Cartucho',
          centro=(0, 0.010), segs=14, bisel=0.0, grupo='cartucho')
    torno(A, 'cartucho_base', [(0.096, 0.0), (0.096, 0.0094), (0.109, 0.0094), (0.109, 0.0)], 'Laton', centro=(0, 0.010),
          segs=14, bisel=0.0, grupo='cartucho')
    A.punto('boca', (0, 0.615, z))
    A.punto('mira', (0, -0.020, 0.127))
    A.punto('apoyo', (0, 0.28, 0.002))
    return A, finalizar(A, {'bomba': (0, 0.28, 0.030), 'cartucho': (0, 0.124, 0.010)})


TAMBOR = (0.0, 0.055, 0.044)      # centro del tambor (gira sobre Y con cada tiro)
GRUA = (-0.012, 0.055, 0.019)     # bisagra de la grúa: el tambor sale hacia la izquierda
MARTILLO = (0, -0.030, 0.046)


def revolver():
    # de armazón grande, cañón pesado con costilla ventilada, tambor acanalado de seis tiros
    A = Arma('revolver')
    zb = TAMBOR[2] + 0.0150       # el ánima, en línea con la recámara de arriba
    ventana = cortador(A, 'armazon', cajas=[((0, 0.055, 0.0445), (0.06, 0.0520, 0.0535), 0.003, 'x')])
    prisma(A, 'armazon', [(-0.046, 0.024, 0.008), (-0.040, 0.046, 0.006), (-0.014, 0.068, 0.010), (0.004, 0.0805, 0.006),
                          (0.112, 0.0805, 0.003), (0.112, 0.022, 0.006), (0.092, 0.006, 0.008), (0.060, 0.003),
                          (0.020, 0.002), (-0.020, 0.004, 0.008), (-0.040, 0.012, 0.006)],
           -0.0115, 0.0115, 'Acero', bisel=0.0024, segs=3, cortes=[ventana])
    # escudo de recámara (más ancho, atrás del tambor) y tapa lateral
    prisma(A, 'escudo', arco(0, TAMBOR[2], 0.0, 0.0225, -60, 240, 24), 0.0215, 0.0292, 'Acero', eje='y', n=0, bisel=0.0012)
    prisma(A, 'tapa', [(-0.034, 0.016, 0.006), (0.018, 0.012, 0.005), (0.018, 0.036, 0.008), (-0.026, 0.046, 0.008)],
           0.0108, 0.0126, 'Acero', bisel=0.0006)
    for y, zz in ((-0.026, 0.024), (0.012, 0.018), (0.100, 0.018)):
        tornillo(A, 'torD%d' % int(y * 1000), (0.0122 if y < 0.05 else 0.0112, y, zz), 'x', 0.0030, 0.0010, 'Pavonado')
        tornillo(A, 'torI%d' % int(y * 1000), (-0.0112, y, zz), 'x', 0.0030, 0.0010, 'Pavonado', signo=-1)
    caja(A, 'pestillo', (-0.0135, 0.004, 0.036), (0.005, 0.018, 0.010), 'Pavonado', r=0.003)
    tubo(A, 'guardamonte', [(0, 0.068, 0.006), (0, 0.068, -0.020), (0, 0.058, -0.032), (0, 0.020, -0.033),
                             (0, 0.004, -0.022), (0, 0.001, -0.002)], 0.0042, 'Acero', segs=12, paso=0.004, achatar=1.7)
    prisma(A, 'gatillo', [(0.026, 0.004), (0.035, 0.004), (0.040, -0.010, 0.006), (0.037, -0.025, 0.003),
                          (0.032, -0.024), (0.032, -0.010, 0.005)], -0.0036, 0.0036, 'Pavonado', n=4, bisel=0.0008)
    # cañón pesado con contrapeso hasta la boca y costilla ventilada
    corte_c = cortador(A, 'canon', cajas=[((0, 0.136 + 0.030 * i, zb + 0.0168), (0.05, 0.018, 0.0062), 0.003, 'x')
                                          for i in range(4)] +
                       espejo_x([((0.0125, 0.182, 0.0315), (0.006, 0.108, 0.0062), 0.003, 'x')]))
    prisma(A, 'canon', [(-0.0085, 0.0215, 0.004), (0.0085, 0.0215, 0.004), (0.0112, 0.032, 0.003), (0.0128, zb, 0.006),
                        (0.0090, zb + 0.0125, 0.003), (0.0055, zb + 0.0200), (0.0055, zb + 0.0225, 0.001),
                        (-0.0055, zb + 0.0225, 0.001), (-0.0055, zb + 0.0200), (-0.0090, zb + 0.0125, 0.003),
                        (-0.0128, zb, 0.006), (-0.0112, 0.032, 0.003)], 0.110, 0.258, 'Acero', eje='y', bisel=0.0018,
           cortes=[corte_c])
    torno(A, 'boca', [(0.250, 0.0), (0.250, 0.0108), (0.262, 0.0108), (0.265, 0.0090), (0.265, 0.0062), (0.254, 0.0062),
                      (0.254, 0.0)], 'Pavonado', centro=(0, zb), segs=24)
    torno(A, 'cono', [(0.0795, 0.0), (0.0795, 0.0088), (0.090, 0.0088), (0.090, 0.0)], 'Pavonado', centro=(0, zb), segs=20)
    torno(A, 'expulsor', [(0.112, 0.0), (0.112, 0.0036), (0.248, 0.0036), (0.252, 0.0024), (0.252, 0.0)], 'Pavonado',
          centro=(0, 0.0195), segs=14)
    # guion en rampa con punto de rareza y alza regulable
    prisma(A, 'guion', [(0.214, 0.0805), (0.254, 0.0805), (0.252, 0.0940, 0.002), (0.244, 0.0940)], -0.0026, 0.0026,
           'Pavonado', bisel=0.0007)
    prisma(A, 'guion_punto', [(0.2225, 0.0838), (0.2432, 0.0935), (0.2422, 0.0950), (0.2212, 0.0852)], -0.0017, 0.0017,
           'Rareza', n=0, bisel=0.0)
    caja(A, 'alza', (0, 0.010, 0.0850), (0.021, 0.014, 0.0100), 'Pavonado', r=0.002,
         cortes=[cortador(A, 'alza', cajas=[((0, 0.010, 0.0895), (0.0045, 0.03, 0.007), 0.0, 'z')])])
    # filete de rareza en el flanco del cañón
    filetes(A, 'filete', 0.182, 0.0315, 0.100, 0.0098, alto=0.0036)
    # empuñadura de madera con lomo de acero, moldura para los dedos y medallón
    empunadura(A, 'empunadura', 'Pavonado', panel='Goma', ancho=0.0105, escala=0.94)
    cachas = [(0.0125, -0.006, 0.006), (0.0115, -0.030, 0.012), (0.0035, -0.047, 0.010), (0.0060, -0.064, 0.012),
              (-0.0055, -0.083, 0.010), (-0.0060, -0.106, 0.010), (-0.062, -0.112, 0.012), (-0.055, -0.084, 0.03),
              (-0.037, -0.030, 0.04), (-0.033, 0.000, 0.010), (-0.010, 0.006, 0.010)]
    for sx in (1, -1):
        prisma(A, 'cacha%d' % sx, cachas, sx * 0.0075, sx * 0.0178, 'Madera', bisel=0.0048, segs=4)
        torno(A, 'medalla%d' % sx, [(sx * 0.0172, 0.0), (sx * 0.0172, 0.0058), (sx * 0.0186, 0.0052), (sx * 0.0186, 0.0)],
              'Laton', eje='x', centro=(-0.014, -0.014), segs=18, bisel=0.0004)
    # martillo (pieza móvil: se amartilla con el tiro)
    prisma(A, 'martillo', [(-0.026, 0.044), (-0.034, 0.044), (-0.040, 0.062, 0.006), (-0.058, 0.074, 0.003),
                           (-0.056, 0.079, 0.002), (-0.040, 0.076, 0.006), (-0.022, 0.074, 0.003), (-0.020, 0.060, 0.004)],
           -0.0044, 0.0044, 'Pavonado', n=4, bisel=0.0009, grupo='martillo')
    # tambor de seis recámaras, acanalado, con culotes de latón a la vista; gira sobre su eje
    cx, cy, cz = TAMBOR
    cil = []
    for i in range(6):
        a = math.radians(90 + 60 * i)
        cil.append(((0.0150 * math.cos(a), cy + 0.020, cz + 0.0150 * math.sin(a)), 0.0056, 0.020, 'y'))
        b = a + math.radians(30)
        cil.append(((0.0262 * math.cos(b), cy + 0.010, cz + 0.0262 * math.sin(b)), 0.0062, 0.032, 'y'))
    torno(A, 'tambor', [(cy - 0.0245, 0.0), (cy - 0.0245, 0.0226), (cy + 0.0205, 0.0226), (cy + 0.0245, 0.0205),
                        (cy + 0.0245, 0.0)], 'Pavonado', centro=(0, cz), segs=48, bisel=0.0008,
          cortes=[cortador(A, 'tambor', cilindros=cil)], grupo='tambor')
    for i in range(6):
        a = math.radians(90 + 60 * i)
        torno(A, 'culote%d' % i, [(cy - 0.0258, 0.0), (cy - 0.0258, 0.0062), (cy - 0.0240, 0.0062), (cy - 0.0240, 0.0)],
              'Laton', centro=(0.0150 * math.cos(a), cz + 0.0150 * math.sin(a)), segs=14, bisel=0.0, grupo='tambor')
    # grúa: el brazo que sostiene el tambor cuando se abre
    prisma(A, 'grua', [(-0.0165, 0.0125, 0.004), (-0.0070, 0.0125, 0.004), (0.0045, 0.040, 0.004), (0.0045, 0.0485, 0.004),
                       (-0.0045, 0.0485, 0.004), (-0.0045, 0.040, 0.003)], 0.0800, 0.0880, 'Acero', eje='y', bisel=0.0010,
           grupo='grua')
    torno(A, 'grua_eje', [(0.0765, 0.0), (0.0765, 0.0036), (0.0895, 0.0036), (0.0895, 0.0)], 'Pavonado', centro=(0, cz),
          segs=14, grupo='grua')
    # cargador rápido (oculto hasta la recarga): seis balas con su perilla
    torno(A, 'cargador', [(-0.0330, 0.0), (-0.0330, 0.0080), (-0.0200, 0.0080), (-0.0180, 0.0200), (-0.0080, 0.0200),
                          (-0.0080, 0.0)], 'Polimero', centro=(0, 0), segs=24, grupo='cargador')
    for i in range(6):
        a = math.radians(90 + 60 * i)
        c = (0.0150 * math.cos(a), 0.0150 * math.sin(a))
        torno(A, 'vaina%d' % i, [(-0.0080, 0.0), (-0.0080, 0.0050), (0.0140, 0.0050), (0.0140, 0.0)], 'Laton', centro=c,
              segs=12, bisel=0.0, grupo='cargador')
        torno(A, 'punta%d' % i, [(0.0138, 0.0), (0.0138, 0.0046), (0.0200, 0.0036), (0.0235, 0.0)], 'Cobre', centro=c,
              segs=12, bisel=0.0, grupo='cargador')
    A.punto('boca', (0, 0.265, zb))
    A.punto('mira', (0, 0.010, 0.0885))
    return A, finalizar(A, {'tambor': TAMBOR, 'grua': GRUA, 'martillo': MARTILLO, 'cargador': (0, 0, 0)})


def rafaga():
    # rifle de ráfaga: asa de transporte con mira adentro, guardamanos largo facetado y cargador recto
    A = Arma('rafaga')
    z = ANIMA
    prisma(A, 'inferior', [(-0.056, 0.048), (0.158, 0.048), (0.158, 0.010, 0.004), (0.146, -0.004),
                           (0.146, -0.040, 0.003), (0.058, -0.040, 0.003), (0.054, -0.002, 0.005), (0.000, -0.003),
                           (-0.030, 0.000, 0.01), (-0.056, 0.014, 0.012)], -0.0215, 0.0215, 'Polimero', bisel=0.0022)
    gatillo_y_guarda(A, 'Polimero')
    empunadura(A, 'empunadura', 'Polimero', panel='Goma')
    for sx in (1, -1):
        prisma(A, 'inf_panel%d' % sx, [(0.066, 0.004, 0.004), (0.138, 0.004, 0.004), (0.138, 0.040, 0.004), (0.050, 0.040, 0.004)],
               sx * 0.0208, sx * 0.0230, 'Grafito', n=4, bisel=0.0007)
        for y, zz in ((-0.042, 0.032), (0.030, 0.020)):
            tornillo(A, 'pas%d_%d' % (sx, int(y * 1000)), (sx * 0.0214, y, zz), 'x', 0.0034, 0.0012, signo=sx)
    # selector de tres posiciones con marcas de rareza (la ráfaga)
    torno(A, 'selector_eje', [(-0.0210, 0.0), (-0.0210, 0.0062), (-0.0250, 0.0062), (-0.0250, 0.0)], 'AceroOscuro', eje='x',
          centro=(0.006, 0.030), segs=14)
    prisma(A, 'selector', [(0.004, 0.028), (0.024, 0.033), (0.023, 0.037), (0.003, 0.034)], -0.0268, -0.0240, 'Acero',
           n=3, bisel=0.0006)
    for i in range(3):
        caja(A, 'marca%d' % i, (0.0216, 0.002 + 0.0065 * i, 0.034), (0.0012, 0.0034, 0.0090), 'Rareza', r=0.0008, bisel=0.0)
    # cajón superior con ventana de expulsión
    corte = cortador(A, 'superior', cajas=[((0.0245, 0.055, 0.070), (0.012, 0.064, 0.020), 0.004, 'x')] +
                     espejo_x([((0.0258, 0.140, 0.070), (0.008, 0.070, 0.010), 0.004, 'x')]))
    prisma(A, 'superior', [(-0.0245, 0.046), (0.0245, 0.046), (0.0255, 0.078, 0.003), (0.0165, 0.096, 0.004),
                           (-0.0165, 0.096, 0.004), (-0.0255, 0.078, 0.003)], -0.058, 0.212, 'Arena', eje='y', bisel=0.0022,
           cortes=[corte])
    caja(A, 'cerrojo', (0.0170, 0.055, 0.070), (0.010, 0.060, 0.017), 'Acero', r=0.003, grupo='cerrojo')
    prisma(A, 'manija', [(-0.022, -0.060), (0.022, -0.060), (0.026, -0.068, 0.004), (0.019, -0.075, 0.003),
                         (-0.019, -0.075, 0.003), (-0.026, -0.068, 0.004)], 0.083, 0.093, 'Polimero', eje='z', bisel=0.0012,
           grupo='cerrojo')
    # asa de transporte: arco facetado con la mira adentro
    hueco = cortador(A, 'asa', cajas=[((0, 0.074, 0.1165), (0.06, 0.130, 0.024), 0.009, 'x')])
    prisma(A, 'asa', [(-0.036, 0.094), (-0.026, 0.128, 0.008), (0.000, 0.146, 0.010), (0.130, 0.146, 0.010),
                      (0.172, 0.126, 0.012), (0.196, 0.094)], -0.0125, 0.0125, 'Polimero', bisel=0.0026, segs=3, cortes=[hueco])
    caja(A, 'asa_canal', (0, 0.066, 0.1465), (0.010, 0.120, 0.004), 'Grafito', r=0.0015, eje='y', bisel=0.0006)
    aro = cortador(A, 'mira', cajas=[((0, 0.030, 0.1625), (0.0225, 0.08, 0.0205), 0.005, 'y')])
    prisma(A, 'mira', [(0.006, 0.145), (0.056, 0.145), (0.052, 0.176, 0.006), (0.016, 0.178, 0.006)], -0.0155, 0.0155,
           'Grafito', bisel=0.0016, cortes=[aro])
    caja(A, 'mira_lente', (0, 0.048, 0.1625), (0.0232, 0.0016, 0.0212), 'Lente', r=0.004, eje='y', bisel=0.0)
    torno(A, 'mira_punto', [(0.0468, 0.0), (0.0468, 0.0017), (0.0472, 0.0017), (0.0472, 0.0)], 'Rareza', centro=(0, 0.1625),
          segs=12, bisel=0.0)
    # guardamanos largo de sección facetada, con aletas y ranuras inclinadas
    sec = [(-0.017, 0.028, 0.004), (0.017, 0.028, 0.004), (0.0285, 0.046, 0.005), (0.0285, 0.070, 0.005),
           (0.017, 0.098, 0.005), (-0.017, 0.098, 0.005), (-0.0285, 0.070, 0.005), (-0.0285, 0.046, 0.005)]
    ran = []
    for i in range(6):
        ran += espejo_x([((0.0290, 0.246 + 0.044 * i, 0.058), (0.010, 0.026, 0.0105), 0.005, 'x')])
    ran += [((0, 0.250 + 0.044 * i, 0.098), (0.010, 0.026, 0.012), 0.0048, 'z') for i in range(6)]
    prisma(A, 'guardamanos', sec, 0.206, 0.500, 'Arena', eje='y', bisel=0.0024, cortes=[cortador(A, 'gm', cajas=ran)])
    prisma(A, 'gm_aro', [(x * 1.05, 0.063 + (zz - 0.063) * 1.05, r) for x, zz, r in sec], 0.200, 0.214, 'Polimero', eje='y',
           bisel=0.0018)
    prisma(A, 'gm_tapa', [(x * 0.95, 0.063 + (zz - 0.063) * 0.95, r) for x, zz, r in sec], 0.496, 0.510, 'Polimero', eje='y',
           bisel=0.0018)
    prisma(A, 'gm_filete', [(x * 1.012, 0.063 + (zz - 0.063) * 1.012, r) for x, zz, r in sec], 0.4865, 0.4925, 'Rareza',
           eje='y', bisel=0.0)
    # cañón fino, tubo de gases, guion y bocacha larga de tres lumbreras
    torno(A, 'canon', [(0.490, 0.0), (0.490, 0.0135), (0.520, 0.0135), (0.524, 0.0108), (0.660, 0.0108), (0.660, 0.0)],
          'Pavonado', centro=(0, z), segs=24)
    torno(A, 'gases', [(0.500, 0.0), (0.500, 0.0062), (0.556, 0.0062), (0.556, 0.0)], 'Pavonado', centro=(0, z + 0.022), segs=16)
    prisma(A, 'guion_base', [(0.545, 0.054), (0.578, 0.054), (0.574, 0.094, 0.003), (0.566, 0.128, 0.002), (0.558, 0.128, 0.002),
                             (0.549, 0.094, 0.003)], -0.0075, 0.0075, 'Pavonado', bisel=0.0016)
    boc = cortador(A, 'bocacha', cajas=[((0, 0.682 + 0.022 * i, z), (0.06, 0.013, 0.0070), 0.003, 'x') for i in range(3)] +
                   [((0, 0.682 + 0.022 * i, z), (0.0070, 0.013, 0.06), 0.003, 'z') for i in range(3)])
    torno(A, 'bocacha', [(0.652, 0.0), (0.652, 0.0140), (0.662, 0.0165), (0.742, 0.0165), (0.750, 0.0135), (0.750, 0.0064),
                         (0.736, 0.0064), (0.736, 0.0)], 'AceroOscuro', centro=(0, z), segs=24, cortes=[boc])
    # culata recta y angulosa con apoyo de mejilla, filete y cantonera
    hq = cortador(A, 'culata', cajas=[((0, -0.176, 0.010), (0.06, 0.046, 0.040), 0.010, 'x')])
    prisma(A, 'culata', [(-0.056, 0.092, 0.006), (-0.120, 0.098, 0.02), (-0.222, 0.098, 0.006), (-0.222, -0.052, 0.008),
                         (-0.198, -0.056, 0.008), (-0.128, 0.010, 0.012), (-0.056, 0.024, 0.006)], -0.0205, 0.0205, 'Arena',
           bisel=0.0026, segs=3, cortes=[hq])
    prisma(A, 'mejilla', [(-0.110, 0.096), (-0.212, 0.097), (-0.206, 0.112, 0.008), (-0.122, 0.110, 0.008)], -0.0165, 0.0165,
           'Polimero', bisel=0.002)
    prisma(A, 'cantonera', [(-0.2215, 0.100, 0.003), (-0.234, 0.098, 0.005), (-0.234, -0.054, 0.005),
                            (-0.2215, -0.057, 0.003)], -0.0220, 0.0220, 'Goma', bisel=0.0015)
    for sx in (1, -1):
        prisma(A, 'culata_filete%d' % sx, [(-0.070, 0.058), (-0.206, 0.066), (-0.206, 0.0705), (-0.070, 0.0625)],
               sx * 0.0200, sx * 0.0214, 'Rareza', n=0, bisel=0.0)
    # cargador recto con ventanas (mismo pivote y largo que el del rifle)
    prisma(A, 'cargador', [(0.071, 0.030), (0.131, 0.030), (0.139, -0.164), (0.080, -0.170)], -0.0125, 0.0125, 'Grafito', n=0,
           bisel=0.0018, grupo='cargador')
    prisma(A, 'cargador_base', [(0.075, -0.164), (0.143, -0.157), (0.145, -0.170, 0.003), (0.077, -0.178, 0.003)], -0.0148,
           0.0148, 'Polimero', bisel=0.0018, grupo='cargador')
    for sx in (1, -1):
        prisma(A, 'cargador_vent%d' % sx, [(0.092, -0.056, 0.003), (0.118, -0.056, 0.003), (0.123, -0.146, 0.003),
                                           (0.097, -0.146, 0.003)], sx * 0.0120, sx * 0.0133, 'Laton', n=4, bisel=0.0005,
               grupo='cargador')
    A.punto('boca', (0, 0.750, z))
    A.punto('mira', (0, 0.048, 0.1625))
    A.punto('apoyo', (0, 0.26, 0.028))
    return A, finalizar(A, {'cargador': (0, 0.101, 0.0), 'cerrojo': (0, -0.064, 0.090)})


MODELOS.update(tactica=tactica, revolver=revolver, rafaga=rafaga)
