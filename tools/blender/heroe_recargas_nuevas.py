# Recarga del revólver (44 cuadros, 1,8 s): inclina el cañón hacia arriba y abre el tambor hacia la izquierda, golpea
# el expulsor, saca del cinturón un cargador rápido, lo mete con el cañón hacia abajo y cierra el tambor con la palma.
# Requiere heroe_anim.py, heroe_clips.py, heroe_recargas.py y, para los pivotes, TAMBOR y GRUA de armas_nuevas.py.
# La táctica y el rifle de ráfaga no tienen clip propio: usan los de la escopeta y el rifle.
ABIERTO = -106.0        # grados que gira la grúa


def _tambor(t, giro=0.0):
    # posición y giro del tambor con la grúa abierta en t (0 a 1)
    a = ABIERTO * t
    return Vector(GRUA) + ROT(0, a, 0) @ (Vector(TAMBOR) - Vector(GRUA)), (0.0, a + giro, 0.0)


def recarga_revolver(G1=V(-0.03, -0.32, 1.26), d1=V(0.30, -1, 0.62), rol1=-14.0,
                     G2=V(-0.05, -0.33, 1.27), d2=V(0.34, -1, -0.42), rol2=-24.0):
    T = 44
    u1, u2 = girar(V(0, 0.4, 1), d1, rol1), girar(V(0, -0.2, 1), d2, rol2)
    claves = {
        0: dict(),
        6: dict(G=G1, d=d1, u=u1, giro=-6.0, incl=8.0, cab=(16.0, 6.0, 0.0), poloL=V(0.8, 0.2, -0.9)),
        12: dict(G=G1), 13: dict(G=G1 + V(0, 0.010, -0.018)), 15: dict(G=G1, d=d1, u=u1),
        22: dict(G=G2, d=d2, u=u2, giro=-8.0, incl=11.0, cab=(20.0, 8.0, 0.0), poloL=V(0.9, 0.1, -0.8)),
        28: dict(G=G2), 30: dict(G=G2 + V(0, -0.004, -0.014)), 32: dict(G=G2, d=d2, u=u2, giro=-8.0, incl=11.0),
        36: dict(G=G2 + V(-0.018, 0, 0.004), cab=(12.0, 4.0, 0.0)),
        44: vuelta('Pistola'),
    }
    # pesos de la izquierda: a = envolviendo la derecha, x = suelta, c = cargador rápido
    poner_pesos(claves, {0: (1, 0, 0), 3: (0, 1, 0), 18: (0, 1, 0), 19: (0, 0, 1), 31: (0, 0, 1), 32.5: (0, 1, 0),
                         39: (0, 1, 0), 43: (1, 0, 0)}, ('wa', 'wx', 'wc'))
    ab, _ = _tambor(1.0)
    bolsa = a_arma(G2, d2, u2, CARTUCHERA_L + V(0.01, -0.02, 0.11))
    empuja = (V(0.35, 0.75, 0.55), V(-1, 0.1, 0.1))         # palma contra el costado izquierdo del tambor
    poner_sueltas(claves, {
        3: (V(-0.085, 0.045, -0.005), *empuja, (25.0, 12.0, 5.0)),
        6: (Vector(TAMBOR) + V(-0.040, 0.0, 0.004), *empuja, (22.0, 12.0, 5.0)),
        9: (ab + V(-0.046, 0.004, 0.006), *empuja, (18.0, 10.0, 6.0)),
        # adelante del tambor, para golpear el expulsor hacia atrás
        11.5: (ab + V(-0.030, 0.098, 0.004), V(0.85, 0.1, 0.5), V(-0.1, 1, 0.1), (12.0, 8.0, 6.0)),
        13: (ab + V(-0.010, 0.052, 0.0), V(0.85, 0.1, 0.5), V(-0.1, 1, 0.1), (12.0, 8.0, 6.0)),
        14.5: (ab + V(-0.050, 0.090, -0.01), V(0.7, 0.4, 0.2), V(-0.5, 0.8, 0.1), (25.0, 15.0, 4.0)),
        18: (bolsa, V(0.2, 0.3, -1), V(-1, 0, 0), (55.0, 30.0, 4.0)),
        32.5: (ab + V(-0.060, -0.040, 0.004), V(0.4, 0.9, 0.1), V(-1, 0.2, 0.2), (30.0, 15.0, 5.0)),
        34: (ab + V(-0.050, -0.002, 0.004), *empuja, (18.0, 10.0, 5.0)),
        37: (Vector(TAMBOR) + V(-0.038, 0.0, 0.0), *empuja, (18.0, 10.0, 5.0)),
        39: (V(-0.072, 0.030, 0.012), V(0.2, 0.7, -0.2), V(-1, 0, 0), (28.0, 14.0, 4.0)),
    })
    for f, dd in ((19, (62.0, 38.0, 0.0)), (30, (62.0, 38.0, 0.0)), (31, (40.0, 25.0, 3.0)), (43, (42.0, 18.0, 4.0))):
        claves.setdefault(f, {})['dL'] = dd
    # la grúa y el tambor siguen el mismo arco (una clave por cuadro mientras se mueven)
    grua, tambor = {0: dict()}, {0: dict()}
    curso = [(5, 0.0), (6, 0.12), (7, 0.45), (8, 0.86), (9, 1.05), (10, 1.0), (34, 1.0), (35, 0.62), (36, 0.18), (37, 0.0),
             (44, 0.0)]
    for f, t in curso:
        pos, rot = _tambor(t)
        grua[f] = dict(dp=(0, 0, 0), rot=(0.0, ABIERTO * t, 0.0))
        tambor[f] = dict(pos=pos, rot=rot)
    # en su lugar: el culote del cargador rápido apoyado atrás del tambor abierto
    puesto = ab + V(0, -0.0245 + 0.0080, 0)
    gb = rot_arma(G2, d2, u2, marco(V(0, 0, 0), V(0.1, -0.4, 1), V(0, 1, 0.3)).to_3x3())
    fin = (0.0, ABIERTO, 0.0)
    cargador = Pieza((0, 0, 0), {
        0: dict(s=0.0), 17: dict(pos=bolsa, rot=gb, s=0.0), 18: dict(pos=bolsa, rot=gb, s=0.0),
        19: dict(pos=bolsa + V(0, 0, 0.02), rot=gb, s=1.0),
        24: dict(pos=puesto + V(-0.045, -0.085, 0.015), rot=(0.0, ABIERTO, 24.0)),
        27: dict(pos=puesto + V(0, -0.036, 0.0), rot=fin),
        30: dict(pos=puesto, rot=fin), 31: dict(pos=puesto, rot=fin), 32: dict(pos=puesto + V(0, -0.012, 0), rot=fin),
    }, caidas=[(32, 38)], giro_caida=(220, 60, 0))
    # el martillo se amartilla un poco cuando la palma cierra el tambor
    martillo = Pieza(MARTILLO, {0: dict(), 35: dict(), 37: dict(rot=(-14.0, 0.0, 0.0)), 40: dict(rot=(0.0, 0.0, 0.0))})
    ag_carg = Agarre(V(0, -0.030, 0), ROT(0, -ABIERTO, 0) @ rot_mano(V(0.55, 0.85, 0.0), V(-0.8, 0.45, 0.4)), OFF_PUNO)

    def mano_L(C, f, kk, Mg):
        return pesos(kk, {
            'wa': AG_PISTOLA_L().en(Mg),
            'wx': AG_LIBRE(kk['PL'], kk['yL'], kk['zL']).en(Mg),
            'wc': C.toma('cargador', f, ag_carg),
        })

    return Recarga('RecargaRevolver', 'revolver', 'Pistola', T, claves,
                   {'cargador': cargador, 'tambor': Pieza(TAMBOR, tambor), 'grua': Pieza(GRUA, grua), 'martillo': martillo},
                   mano_L)


RECARGAS['RecargaRevolver'] = recarga_revolver
