# Decorados de las pistas de Kartazo, por pista. Cada entrada: nombre: (función que devuelve la Pieza, opciones de la sombra).
# El origen está en el piso y el frente mira a -Y. Los que se repiten mucho (árboles, rocas) son livianos.
from base import *

MADERA, MADERA2 = '#a9744a', '#8a5a36'
HOJA, HOJA2, HOJA3 = '#3f9e4a', '#58b84f', '#2f7f43'
LUZ = (0, 0, .0)     # aspereza 0 = luz propia: el juego la hace brillar de noche


def ruido(v, f=1.0, s=0):
    return noise.noise(Vector((v.x * f + s, v.y * f - s * 2, v.z * f + s * 3)))


def roca(dim, col, col2, semilla, det=2, aspero=.35, plano=True, loc=(0, 0, 0), p=None, tapa=None):
    p = p or Pieza('roca')
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=det, radius=1)
    for v in bm.verts:
        n = v.co.normalized(); k = 1 + aspero * ruido(n, 1.3, semilla) + aspero * .4 * ruido(n, 3.1, semilla + 5)
        v.co = Vector((n.x * k * dim[0], n.y * k * dim[1], max(-.12 * dim[2], n.z * k * dim[2])))
    def pi(c, n):
        if tapa and n.z > .55: return tapa
        return col2 if n.z < .1 and ruido(c, .6, semilla) > .05 else None
    return p.sumar(bm, col, MATE, not plano, T(loc), pi)


def copa(p, loc, dim, col, col2, semilla, det=2):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=det, radius=1)
    for v in bm.verts:
        n = v.co.normalized(); k = 1 + .22 * ruido(n, 2.2, semilla)
        v.co = Vector((n.x * k * dim[0], n.y * k * dim[1], n.z * k * dim[2]))
    return p.sumar(bm, col, MATE, True, T(loc), lambda c, n: col2 if n.z > .45 else None)


def ventana(p, x, y, z, a, h, marco='#ffffff', vidrio='#7fd0ee', rot=0, luz=False):
    tf = T((x, y, z), (0, 0, rot)); q = Pieza('q')
    caja(q, (a + .24, .16, h + .24), (0, 0, 0), marco, MATE, bisel=.03, seg=1)
    caja(q, (a, .18, h), (0, -.02, 0), '#ffe39a' if luz else vidrio, LUZ if luz else BRILLO, bisel=0)
    caja(q, (.07, .2, h), (0, -.03, 0), marco, MATE, bisel=0); caja(q, (a, .2, .07), (0, -.03, 0), marco, MATE, bisel=0)
    p.juntar(q, tf)


def toldo(p, x, y, z, a, sale, c1, c2='#ffffff', rot=0, n=8):
    q = Pieza('q')
    for k in range(n):
        w = a / n
        loft(q, [(0, -a / 2 + w * (k + .5), 0, w / 2, .04, 6), (-sale, -a / 2 + w * (k + .5), -sale * .42, w / 2, .04, 6)], c1 if k % 2 else c2, MATE, seg=8, n=1)
        cil(q, w / 2, .05, (-a / 2 + w * (k + .5), -sale, -sale * .42 - .03), c1 if k % 2 else c2, MATE, rot=(90, 0, 0), seg=10, bisel=0)
    p.juntar(q, T((x, y, z), (0, 0, rot)))


# ================================================================ costanera
def palmera(alto=8.5, inc=1.3, semilla=1):
    p = Pieza('palmera'); r = random.Random(semilla)
    pts = [(0, 0, -.3), (inc * .1, 0, alto * .3), (inc * .45, 0, alto * .7), (inc, 0, alto)]
    tubo(p, pts, lambda t: .34 - .17 * t + .025 * math.sin(t * 70), '#b08455', MATE, seg=8, n=7, pintar=lambda c, n: '#94693f' if int(c.z * 2.6) % 2 else None)
    for k in range(5): bola(p, (.20, .20, .22), (inc + math.cos(k * 1.26) * .26, math.sin(k * 1.26) * .26, alto - .25), '#7a4d2a', MATE, seg=8, an=6)
    for k in range(11):
        a = k * 2.399; l = 3.3 + r.random() * .9; cae = .5 + (k % 3) * .42 + r.random() * .2
        bm = bmesh.new(); N = 7; filas = []
        for i in range(N + 1):
            t = i / N; x = l * t * (1 - .12 * t); z = .55 * math.sin(t * 2.0) * (1.2 - cae * .5) - cae * 2.2 * t * t
            w = .62 * math.sin(math.pi * min(1, .12 + t * .95)) ** .7 * (1 - .15 * (i % 2))
            filas.append([bm.verts.new((x, w, z - w * .55)), bm.verts.new((x, 0, z)), bm.verts.new((x, -w, z - w * .55))])
        for f, g in zip(filas, filas[1:]):
            for j in (0, 1):
                bm.faces.new((f[j], f[j + 1], g[j + 1], g[j]))
        # doble cara
        g = bmesh.ops.duplicate(bm, geom=bm.faces[:]); bmesh.ops.reverse_faces(bm, faces=[x for x in g['geom'] if isinstance(x, bmesh.types.BMFace)])
        p.sumar(bm, (HOJA2, HOJA, HOJA3)[k % 3], MATE, True, T((inc, 0, alto), (0, 0, math.degrees(a))))
    return p


def sombrilla(c1='#ff4f5e', c2='#ffffff'):
    p = Pieza('sombrilla')
    tubo(p, [(0, 0, -.2), (.12, 0, 2.5)], .045, '#f2f2f2', PLAST, seg=6, n=1)
    torno(p, [(0, .55), (.7, .42), (1.3, .12), (1.55, -.12), (1.5, -.12), (1.25, .08), (.7, .36), (0, .48)], (.12, 0, 2.0), c1, MATE, rot=(0, 5, 0), seg=16, pintar=lambda c, n: c2 if int((math.atan2(c.y, c.x - .12) / math.pi + 1) * 8) % 2 else None)
    q = Pieza('q')
    caja(q, (.72, 1.7, .06), (1.5, .1, .16), '#38b6d8', MATE, bisel=.03); caja(q, (.72, .7, .06), (1.5, .75, .40), '#38b6d8', MATE, rot=(38, 0, 0), bisel=.03)
    p.juntar(q); cil(p, .3, .03, (-1.0, -.5, .03), '#ffd23f', MATE, bisel=0)
    bola(p, (.26, .26, .26), (-1.3, .5, .26), '#ffffff', PLAST, seg=12, an=8, pintar=lambda c, n: ('#ff4f5e', '#38b6d8', '#ffd23f')[int((math.atan2(c.y - .5, c.x + 1.3) / math.pi + 1) * 3) % 3] if int((math.atan2(c.y - .5, c.x + 1.3) / math.pi + 1) * 6) % 2 else None)
    return p


def casa_playa(col, techo, semilla=1, pisos=2):
    p = Pieza('casa'); a, f, h = 7.5, 6.5, 3.1
    caja(p, (a, f, h * pisos), (0, 0, h * pisos / 2), col, MATE, bisel=.08, seg=1)
    caja(p, (a + .5, f + .5, .35), (0, 0, .15), '#d9cfbd', MATE, bisel=.05, seg=1)
    if semilla % 2:  # techo a dos aguas
        placa(p, [(-a / 2 - .5, 0), (a / 2 + .5, 0), (0, 2.3)], f + 1, (0, 0, h * pisos - .05), techo, MATE, bisel=.08, seg=1, pintar=lambda c, n: col if abs(n.y) > .9 else None)
        for s in (1, -1):
            for k in range(6): caja(p, (.12, f + 1.1, .12), (s * (a / 2 + .3) * (1 - (k + .4) / 6), 0, h * pisos + 2.3 * (k + .4) / 6 + .1), techo, MATE, rot=(0, s * 31, 0), bisel=.02, seg=1)
    else:       # terraza con baranda y tanque
        caja(p, (a + .4, f + .4, .3), (0, 0, h * pisos + .1), '#ffffff', MATE, bisel=.05, seg=1)
        for s in (1, -1): caja(p, (.12, f + .3, .7), (s * (a / 2 + .1), 0, h * pisos + .5), '#ffffff', MATE, bisel=.02, seg=1); caja(p, (a + .3, .12, .7), (0, s * (f / 2 + .1), h * pisos + .5), '#ffffff', MATE, bisel=.02, seg=1)
        cil(p, .8, 1.3, (1.8, 1.4, h * pisos + 1.3), '#5fa8d8', MATE, bisel=.12, seg=14)
    for k in range(pisos):
        for x in (-2.2, 2.2):
            if k or x > 0: ventana(p, x, -f / 2 - .02, h * k + 1.75, 1.3, 1.4, '#ffffff')
        for s in (1, -1): ventana(p, s * (a / 2 + .02), .6, h * k + 1.75, 1.3, 1.3, '#ffffff', rot=90 * s)
    caja(p, (1.4, .2, 2.3), (-2.0, -f / 2 - .02, 1.25), '#3b6f8f', MATE, bisel=.04, seg=1); bola(p, (.07, .07, .07), (-1.5, -f / 2 - .16, 1.2), '#ffd23f', CROMO, seg=8, an=6)
    if pisos > 1:
        caja(p, (3.2, 1.3, .16), (0.4, -f / 2 - .6, h + .1), '#ffffff', MATE, bisel=.04, seg=1)
        for k in range(9): caja(p, (.07, .07, .8), (-1.1 + k * .375, -f / 2 - 1.18, h + .55), '#ffffff', MATE, bisel=0)
        caja(p, (3.2, .1, .1), (.4, -f / 2 - 1.18, h + .98), '#ffffff', MATE, bisel=.02, seg=1)
    toldo(p, 1.9, -f / 2, 2.75, 3.0, 1.3, techo)
    # macetas con flores
    for x in (-3.2, -.7): cil(p, .28, .45, (x, -f / 2 - .5, .4), '#c8643c', MATE, r2=.36, bisel=.03, seg=10); copa(p, (x, -f / 2 - .5, .85), (.42, .42, .36), HOJA2, '#ff6f91', x, 1)
    return p


def faro():
    p = Pieza('faro')
    torno(p, [(3.4, 0), (3.4, .8), (2.5, .9), (2.25, 6), (1.95, 12), (1.75, 16.5), (2.5, 16.9), (2.5, 17.3), (0, 17.3)], (0, 0, 0), '#ffffff', MATE, seg=26, pintar=lambda c, n: '#e8413c' if 3.4 < c.z < 6.4 or 9.4 < c.z < 12.6 else '#9a9aa5' if c.z < .9 else None)
    cil(p, 1.35, 2.3, (0, 0, 18.4), '#ffe9a0', LUZ, seg=14, bisel=.05)
    for k in range(8): a = k * math.pi / 4; tubo(p, [(1.4 * math.cos(a), 1.4 * math.sin(a), 17.2), (1.4 * math.cos(a), 1.4 * math.sin(a), 19.6)], .06, '#3a4152', MATE, seg=5, n=1)
    torno(p, [(1.9, 19.5), (1.95, 19.7), (1.2, 20.6), (.25, 21.2), (.2, 21.9), (0, 22.0)], (0, 0, 0), '#e8413c', MATE, seg=20)
    for k in range(18): a = k * math.pi / 9; tubo(p, [(2.4 * math.cos(a), 2.4 * math.sin(a), 17.2), (2.4 * math.cos(a), 2.4 * math.sin(a), 18.1)], .045, '#ffffff', MATE, seg=4, n=1)
    toro(p, 2.4, .06, (0, 0, 18.1), '#ffffff', MATE, seg=26, an=5)
    for z in (4.8, 10.8): ventana(p, 0, -2.28 + z * .03, z, .8, 1.2, '#ffffff', '#3b6f8f')
    caja(p, (1.5, .6, 2.6), (0, -2.55, 2.1), '#3b6f8f', MATE, bisel=.1)
    return p


def puesto(c1='#ff8a1f', cartel='#ffd23f', cosa='choripan'):
    p = Pieza('puesto')
    caja(p, (4.2, 2.4, 1.15), (0, 0, .6), MADERA, MATE, bisel=.04, seg=1, pintar=lambda c, n: MADERA2 if int((c.x + 9) * 1.6) % 2 and abs(n.y) > .5 else None)
    caja(p, (4.6, 1.0, .12), (0, -1.0, 1.24), '#e8c88f', MATE, bisel=.03, seg=1)
    for x in (-2.0, 2.0):
        for y in (-1.1, 1.1): tubo(p, [(x, y, 0), (x, y, 3.2)], .07, '#ffffff', MATE, seg=6, n=1)
    toldo(p, 0, 1.3, 3.6, 4.8, 3.0, c1, n=10)
    caja(p, (3.2, .14, .8), (0, -1.75, 3.55), cartel, MATE, bisel=.06)
    if cosa == 'choripan':
        tubo(p, [(-.9, -1.9, 3.55), (0, -1.95, 3.5), (.9, -1.9, 3.55)], .20, '#d99845', MATE, seg=10); tubo(p, [(-1.05, -1.98, 3.66), (0, -2.02, 3.62), (1.05, -1.98, 3.66)], .13, '#a5361d', PLAST, seg=8)
        caja(p, (1.7, .8, .5), (.8, -.2, 1.45), '#3a3f4a', MATE, bisel=.05)
        for k in range(5): tubo(p, [(.2 + k * .3, -.5, 1.76), (.2 + k * .3, .1, 1.76)], .07, '#a5361d', PLAST, seg=6, n=1)
    else:
        for k, c in enumerate(('#ff9ec4', '#fff3dc', '#8fd8a8')): bola(p, (.26, .26, .26), (-.35 + k * .35, -1.95, 3.55 + (k % 2) * .2), c, PLAST, seg=12, an=8)
        cil(p, .02, .6, (0, -1.95, 3.1), '#d99845', MATE, r2=.4, seg=12, bisel=0)
    return p


def barco():
    p = Pieza('barco')
    loft(p, [(-5.0, 0, 1.6, .08, .6, 2), (-3.4, 0, .9, 1.1, .95, 2.4), (-.5, 0, .7, 1.8, 1.05, 3), (2.6, 0, .75, 1.7, 1.0, 3.4), (3.8, 0, .95, 1.4, .8, 4)], '#ffffff', PLAST, seg=22, pintar=lambda c, n: '#2f7fc8' if c.z < .55 else '#e8413c' if .55 < c.z < .8 else MADERA if n.z > .8 else None)
    caja(p, (2.0, 2.4, 1.5), (0, 1.5, 2.3), '#ffffff', MATE, bisel=.12); caja(p, (2.4, 2.8, .2), (0, 1.4, 3.15), '#ff8a1f', MATE, bisel=.06)
    ventana(p, 0, .3, 2.5, 1.3, .7); tubo(p, [(0, -.6, 1.4), (0, -.6, 7)], .08, MADERA, MATE, seg=6, n=1)
    for k in range(9): caja(p, (.05, .34, .3), (0, -.4 + k * .34, 6.6 - k * .42), ('#ff4f5e', '#ffd23f', '#38b6d8')[k % 3], MATE, rot=(-50, 0, 0), bisel=0)
    toro(p, .42, .11, (1.06, 1.5, 2.2), '#ff4f5e', PLAST, rot=(0, 90, 0), seg=14, an=6)
    return p


def lancha(col='#ff4f5e'):
    p = Pieza('lancha')
    loft(p, [(-2.4, 0, .7, .05, .2, 2), (-1.5, 0, .45, .7, .4, 2.6), (.4, 0, .4, .95, .42, 3), (1.8, 0, .45, .85, .4, 4)], '#ffffff', PLAST, seg=18, pintar=lambda c, n: col if c.z > .5 and n.z < .7 else MADERA if n.z > .8 and c.y > -.3 else None)
    caja(p, (1.3, .08, .5), (0, -.35, 1.0), '#9fe0f5', BRILLO, rot=(-28, 0, 0), bisel=.02); caja(p, (.4, .5, .7), (0, 1.95, .8), '#2b2f3a', PLAST, bisel=.08)
    return p


def arbusto(c1=HOJA, c2=HOJA2, flor=None, semilla=1):
    p = Pieza('arbusto'); r = random.Random(semilla)
    for k in range(4): a = k * 1.7; copa(p, (math.cos(a) * .5 * (k > 0), math.sin(a) * .5 * (k > 0), .45 + .1 * r.random()), (.75, .75, .62), c1, c2, semilla + k, 1)
    if flor:
        for k in range(12): a = r.random() * 6.3; e = .5 + r.random() * .9; bola(p, (.1, .1, .08), (math.cos(a) * math.cos(e) * 1.05, math.sin(a) * math.cos(e) * 1.05, .35 + math.sin(e) * .78), flor, MATE, seg=6, an=4)
    return p


def tribuna():
    p = Pieza('tribuna'); r = random.Random(7)
    for k in range(5):
        caja(p, (14, 1.1, .5), (0, k * 1.1, .5 + k * .62), '#c9ced8', MATE, bisel=.04, seg=1); caja(p, (13.6, .5, .1), (0, k * 1.1 + .1, .80 + k * .62), ('#ff4f5e', '#ffd23f')[k % 2], MATE, bisel=.02, seg=1)
        for i in range(17):   # público
            if r.random() < .22: continue
            x = -6.5 + i * .81 + r.random() * .2; c = r.choice(('#ff4f5e', '#3fa7ff', '#ffd23f', '#5ad65a', '#c77dff', '#ffffff', '#ff9f1c')); z = 1.05 + k * .62
            bola(p, (.26, .2, .36), (x, k * 1.1 + .05, z + .1), c, MATE, seg=7, an=5); bola(p, (.18, .18, .2), (x, k * 1.1 + .02, z + .6), r.choice(('#f2c79b', '#c98b5e', '#8a5a3a', '#ffe0c0')), MATE, seg=7, an=5, pintar=lambda c, n: '#3a2718' if n.z > .35 else None)
            if r.random() < .4:
                for s in (1, -1): tubo(p, [(x + s * .22, k * 1.1, z + .2), (x + s * .36, k * 1.1 - .05, z + .85)], .055, c, MATE, seg=5, n=1)
    for x in (-6.9, 6.9): caja(p, (.2, 5.6, 3.2), (x, 2.2, 1.6), '#8d95a5', MATE, bisel=.03, seg=1)
    for x in (-6.6, 0, 6.6): tubo(p, [(x, 5.0, 0), (x, 5.0, 6.4)], .1, '#8d95a5', MATE, seg=6, n=1)
    loft(p, [(-.9, 0, 6.1, 7.4, .07, 8), (2.6, 0, 6.6, 7.4, .08, 8), (5.4, 0, 6.5, 7.4, .07, 8)], '#ffffff', MATE, seg=16, n=2, pintar=lambda c, n: '#ff4f5e' if int((c.x + 20) / 1.85) % 2 else None)
    return p


# ================================================================ quebrada
def cardon(alto=5.5, brazos=3, semilla=1):
    p = Pieza('cardon'); r = random.Random(semilla)
    surco = lambda c, n: '#3c7a45' if int((math.atan2(n.y, n.x) / math.pi + 1) * 8) % 2 else None
    tubo(p, [(0, 0, -.3), (.04, 0, alto * .5), (0, 0, alto)], lambda t: .42 * min(1, (1.02 - t) * 7) ** .5 + .01, '#5b9e57', MATE, seg=12, n=6, pintar=surco)
    for k in range(brazos):
        a = k * 2.2 + r.random(); z = alto * (.35 + .13 * k); d = Vector((math.cos(a), math.sin(a), 0)); l = 1.2 + r.random() * .9
        tubo(p, [Vector((0, 0, z)) + d * .2, Vector((0, 0, z + .1)) + d * .85, Vector((0, 0, z + .55)) + d * 1.0, Vector((0, 0, z + .5 + l)) + d * .98], lambda t: .29 * min(1, (1.02 - t) * 6) ** .5 + .01, '#5b9e57', MATE, seg=10, n=5, pintar=surco)
    for k in range(5): bola(p, (.12, .12, .14), (math.cos(k * 1.26) * .2, math.sin(k * 1.26) * .2, alto - .02), '#ffdf6b' if k % 2 else '#ff7aa8', MATE, seg=7, an=5)
    return p


CAPAS = ('#b5533c', '#d9824e', '#e8b26a', '#a8475a', '#7d6a8f', '#d98f5a', '#c25a3a', '#e3c08a', '#8c5570')


def cerro(R=30, H=26, semilla=1, seg=30, an=11):
    """Cerro con las capas de colores de la quebrada."""
    p = Pieza('cerro'); bm = bmesh.new(); filas = []
    for i in range(an + 1):
        t = i / an; fila = []
        for k in range(seg):
            a = 2 * math.pi * k / seg; d = Vector((math.cos(a), math.sin(a), 0))
            rr = R * ((1 - t) ** .75 * .92 + .06) * (1 + .26 * noise.noise(d * 1.4 + Vector((semilla, 0, t * .7))) + .15 * noise.noise(d * 4 + Vector((0, semilla, t * 1.4))))
            fila.append(bm.verts.new((d.x * rr, d.y * rr, H * t * (1 + .12 * noise.noise(d * 2 + Vector((semilla, 3, 0)))) - .8)))
        filas.append(fila)
    for a, b in zip(filas, filas[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(filas[-1])
    def pi(c, n):
        z = c.z + 1.4 * noise.noise(Vector((c.x * .06, c.y * .06, semilla))) + (c.x + c.y) * .05
        return CAPAS[int(z / 2.3 + 40) % len(CAPAS)]
    return p.sumar(bm, CAPAS[0], MATE, False, None, pi)


def arco_piedra():
    p = Pieza('arco')
    bm = bmesh.new(); filas = []; N, S = 16, 10
    for i in range(N + 1):
        a = math.pi * i / N; c = Vector((-math.cos(a) * 12.5, 0, math.sin(a) * 11 - .5)); d = Vector((-math.cos(a), 0, math.sin(a)))
        g = 2.6 + 1.6 * abs(math.cos(a)); fila = []
        for k in range(S):
            w = 2 * math.pi * k / S; o = d * math.cos(w) * g + Vector((0, 1, 0)) * math.sin(w) * g * 1.25
            q = c + o; fila.append(bm.verts.new(q * (1 + .06 * ruido(q, .3, 4)) + o * .22 * ruido(q, .55, 2)))
        filas.append(fila)
    for a, b in zip(filas, filas[1:]):
        for k in range(S): bm.faces.new((a[k], a[(k + 1) % S], b[(k + 1) % S], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return p.sumar(bm, CAPAS[1], MATE, False, None, lambda c, n: CAPAS[int(c.z / 1.7 + ruido(c, .2, 1) + 20) % len(CAPAS)])


def casa_adobe(semilla=1):
    p = Pieza('adobe'); c = '#d9a06b'
    caja(p, (7, 5.5, 3.2), (0, 0, 1.5), c, MATE, bisel=.25, afina=(.95, .95)); caja(p, (3.6, 3.6, 5.0), (1.9, .6, 2.4), '#cf935c', MATE, bisel=.25, afina=(.93, .93))
    caja(p, (1.3, .3, 2.2), (-1.6, -2.7, 1.1), '#3b8f8a', MATE, bisel=.08); ventana(p, .5, -2.68, 1.8, 1.0, 1.0, '#3b8f8a', '#40302a'); ventana(p, 1.9, -1.22, 4.0, .9, .9, '#3b8f8a', '#40302a')
    for k in range(6): tubo(p, [(-3 + k * .72, -3.0, 2.75), (-3 + k * .72, -2.3, 2.75)], .1, MADERA2, MATE, seg=6, n=1)
    for x, z in ((-3.4, .5), (3.6, .4)): torno(p, [(0, 0), (.35, .05), (.5, .4), (.32, .8), (.36, .9)], (x, -3.1, 0), '#b5533c', MATE, seg=12)
    # tejido colgado
    for k in range(5): caja(p, (.34, .05, 1.5), (-.62 + 3.2 + k * .34, -2.76, 1.7), ('#e8413c', '#ffd23f', '#2f9e8a', '#8a4fb0', '#ff8a1f')[k], MATE, bisel=.01, seg=1)
    return p


def iglesia():
    p = Pieza('iglesia'); c = '#fff4e0'
    caja(p, (6, 11, 5), (0, 2, 2.4), c, MATE, bisel=.2); placa(p, [(-3.4, 0), (3.4, 0), (0, 2.6)], 11.6, (0, 2, 4.8), '#b5533c', MATE, bisel=.08, seg=1)
    for x in (-2.9, 2.9):
        caja(p, (2.3, 2.3, 8.4), (x, -3.4, 4.1), c, MATE, bisel=.15); caja(p, (2.7, 2.7, .3), (x, -3.4, 8.4), '#e8d2ac', MATE, bisel=.08, seg=1)
        bola(p, (1.05, 1.05, 1.2), (x, -3.4, 8.6), '#3b8f8a', MATE, seg=14, an=10); tubo(p, [(x, -3.4, 9.7), (x, -3.4, 10.9)], .06, '#3a3030', MATE, seg=5, n=1); caja(p, (.6, .08, .1), (x, -3.4, 10.5), '#3a3030', MATE, bisel=0)
        caja(p, (.8, .2, 1.3), (x, -4.52, 6.8), '#40302a', MATE, bisel=.08)
    caja(p, (3.6, .8, 6.0), (0, -3.5, 3.0), c, MATE, bisel=.1); caja(p, (1.7, .3, 2.8), (0, -3.95, 1.4), '#7a4a2a', MATE, bisel=.2); cil(p, .6, .2, (0, -3.92, 4.4), '#3b8f8a', BRILLO, rot=(90, 0, 0), seg=16)
    return p


def llama_parada(col='#f2e2c4'):
    p = Pieza('llama'); r = random.Random(1)
    loft(p, [(-.7, 0, 1.15, .22, .28, 2.2), (-.2, 0, 1.15, .36, .40, 2.3), (.5, 0, 1.15, .36, .38, 2.3), (.85, 0, 1.2, .18, .22, 2)], col, MATE, seg=12, n=3)
    for x in (-.2, .2):
        for y in (-.5, .6): tubo(p, [(x, y, .9), (x, y, 0)], .09, '#c9a878', MATE, seg=6, n=1)
    tubo(p, [(0, -.55, 1.3), (0, -.85, 1.8), (0, -.85, 2.3)], .17, col, MATE, seg=9); loft(p, [(-1.35, 0, 2.32, .07, .06, 2.4), (-1.0, 0, 2.4, .14, .14, 2.4), (-.75, 0, 2.42, .12, .13, 2)], col, MATE, seg=10, n=2)
    for s in (1, -1): loft(p, [(0, 0, 0, .05, .03, 2), (.3, 0, 0, .02, .02, 2)], '#e0a070', MATE, seg=6, eje='z', n=1, tf=T((s * .09, -.85, 2.5), (0, s * 12, 0))); bola(p, (.03, .03, .03), (s * .13, -1.05, 2.45), '#15121a', BRILLO, seg=6, an=4)
    caja(p, (.8, .8, .08), (0, .15, 1.55), '#e8413c', MATE, bisel=.03, pintar=lambda c, n: ('#ffd23f', '#2f9e8a')[int(c.y * 9 + 20) % 2] if int(c.y * 9 + 20) % 3 else None)
    return p


# ================================================================ glaciar
def lenga(alto=9, nieve=True, semilla=1):
    """Pino patagónico nevado, en pisos."""
    p = Pieza('pino'); tubo(p, [(0, 0, -.3), (0, 0, alto * .4)], .28, '#6b4a34', MATE, seg=7, n=1); r = random.Random(semilla)
    for k in range(5):
        t = k / 5; R = alto * .27 * (1 - t * .78); z = alto * (.17 + t * .66); S = 12
        def f(R, z0, z1, col, dz=0):
            bm = bmesh.new(); pu = bm.verts.new((0, 0, z1 + dz)); an = []
            for i in range(S):
                a = 2 * math.pi * i / S + k * .4; q = R * (1 if i % 2 else .78) * (.93 + .14 * r.random()); an.append(bm.verts.new((math.cos(a) * q, math.sin(a) * q, z0 + dz + (0 if i % 2 else .22))))
            for i in range(S): bm.faces.new((an[i], an[(i + 1) % S], pu))
            c = bm.verts.new((0, 0, z0 + .3 + dz))
            for i in range(S): bm.faces.new((an[(i + 1) % S], an[i], c))
            p.sumar(bm, col, MATE, True)
        f(R, z, z + alto * .30, '#2f6b5a')
        if nieve: f(R * .80, z + alto * .062, z + alto * .315, '#f4fbff')
    return p


def tempano(semilla=1, dim=(6, 5, 9)):
    p = roca(dim, '#a9def5', '#6fbbe6', semilla, 2, .55, True, tapa='#f4fcff'); return p


def pared_hielo():
    """Frente del glaciar: agujas de hielo celeste."""
    p = Pieza('glaciar'); r = random.Random(5)
    for k in range(26):
        x = -26 + k * 2.1; h = 13 + 6 * noise.noise(Vector((k * .5, 0, 0))) + r.random() * 4; a = 1.9 + r.random() * .7
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            u = v.co.z > 0; e = .55 if u else 1
            v.co = Vector((v.co.x * a * 1.6 * e + r.random() * .5, v.co.y * 9 * e + (2.5 if u else 0) + r.random() * .8, (h + r.random() * 2.5) if u else -1))
        p.sumar(bm, '#8fd0f0', MATE, False, T((x, r.random() * 2.4, 0)), lambda c, n: '#f2fbff' if n.z > .5 else '#5fb2e2' if n.x > .3 else None)
    return p


def montania(R=60, H=60, semilla=1):
    p = Pieza('montania'); bm = bmesh.new(); filas = []; seg, an = 34, 12
    for i in range(an + 1):
        t = i / an; fila = []
        for k in range(seg):
            a = 2 * math.pi * k / seg; d = Vector((math.cos(a), math.sin(a), 0)); cr = abs(noise.noise(d * 2.4 + Vector((semilla, semilla, t * .6))))
            rr = R * (1 - t) ** 1.12 * (1 + .55 * (cr - .25)) + .5
            fila.append(bm.verts.new((d.x * rr, d.y * rr, H * t * (1 + .1 * noise.noise(d * 3 + Vector((0, 0, semilla)))) - 1)))
        filas.append(fila)
    for a, b in zip(filas, filas[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(filas[-1])
    return p.sumar(bm, '#7d8ba6', MATE, False, None, lambda c, n: '#f6fbff' if c.z > H * (.36 + .16 * noise.noise(c * .09)) and n.z > .12 else '#66748f' if n.x > .2 else None)


def cabania():
    p = Pieza('cabania'); r = random.Random(2)
    for k in range(9):
        for y in (-2.6, 2.6): tubo(p, [(-3.6, y, .3 + k * .33), (3.6, y, .3 + k * .33)], .19, MADERA if k % 2 else MADERA2, MATE, seg=7, n=1)
        for x in (-3.2, 3.2): tubo(p, [(x, -3, .45 + k * .33), (x, 3, .45 + k * .33)], .19, MADERA if k % 2 else MADERA2, MATE, seg=7, n=1)
    placa(p, [(-4.4, 0), (4.4, 0), (0, 3.6)], 6.8, (0, 0, 3.1), MADERA2, MATE, bisel=.05, seg=1)
    placa(p, [(-4.7, .1), (4.7, .1), (4.5, .7), (0, 4.3), (-4.5, .7)], 7.2, (0, 0, 3.15), '#f6fbff', MATE, bisel=.25, seg=2, pintar=lambda c, n: MADERA if abs(n.y) > .95 else None)
    caja(p, (1.3, .3, 2.2), (-1.2, -2.85, 1.2), '#c8413c', MATE, bisel=.06); ventana(p, 1.4, -2.8, 1.7, 1.2, 1.1, MADERA, luz=True); caja(p, (.9, .9, 2.4), (2.4, .8, 6.0), '#8d95a5', MATE, bisel=.08); caja(p, (1.1, 1.1, .3), (2.4, .8, 7.3), '#f6fbff', MATE, bisel=.1)
    return p


def munieco():
    p = Pieza('munieco')
    for z, R in ((.7, .85), (1.9, .62), (2.75, .44)): bola(p, (R, R, R * .95), (0, 0, z), '#f6fbff', MATE, seg=14, an=10)
    cil(p, .09, .6, (0, -.65, 2.75), '#ff8a1f', MATE, rot=(90, 0, 0), r2=.01, seg=8, bisel=0)
    for s in (1, -1): bola(p, (.05, .05, .06), (s * .15, -.40, 2.9), '#15121a', PLAST, seg=6, an=5); tubo(p, [(s * .5, 0, 2.0), (s * 1.2, -.1, 2.5), (s * 1.4, -.1, 2.9)], .04, MADERA2, MATE, seg=5, n=2)
    toro(p, .44, .10, (0, 0, 2.38), '#e8413c', MATE, seg=16, an=7); caja(p, (.2, .1, .8), (.25, -.5, 2.0), '#e8413c', MATE, bisel=.03)
    cil(p, .42, .08, (0, 0, 3.12), '#23283a', MATE, seg=14, bisel=.02); cil(p, .28, .5, (0, 0, 3.38), '#23283a', MATE, seg=14, bisel=.03)
    return p


def pinguino_parado():
    p = Pieza('pingui')
    bola(p, (.42, .38, .62), (0, 0, .68), '#23283a', MATE, seg=14, an=10, pintar=lambda c, n: '#ffffff' if n.y < -.35 else None); bola(p, (.27, .27, .27), (0, -.02, 1.42), '#23283a', MATE, seg=12, an=9, pintar=lambda c, n: '#ffffff' if abs(n.x) > .55 and n.y < .1 else None)
    cil(p, .07, .26, (0, -.32, 1.40), '#ff9f3c', PLAST, rot=(90, 0, 0), r2=.01, seg=7, bisel=0)
    for s in (1, -1): loft(p, [(0, 0, 0, .05, .13, 2.4), (.6, 0, 0, .03, .07, 2)], '#23283a', MATE, seg=8, eje='z', n=1, tf=T((s * .38, 0, 1.0), (0, s * 155, 0))); bola(p, (.13, .2, .05), (s * .17, -.12, .06), '#ff9f3c', MATE, seg=8, an=5); bola(p, (.04, .03, .04), (s * .10, -.26, 1.48), '#ffffff', BRILLO, seg=6, an=4)
    return p


# ================================================================ feria
def vuelta_mundo_base():
    p = Pieza('noria_base')
    for s in (1, -1):
        for x in (-7, 7): tubo(p, [(x, s * 2.2, 0), (0, s * 1.5, 16)], .38, '#ffffff', MATE, seg=8, n=1)
        tubo(p, [(-4.2, s * 1.95, 6.4), (4.2, s * 1.95, 6.4)], .2, '#ffffff', MATE, seg=6, n=1)
    caja(p, (18, 7, .8), (0, 0, .3), '#7d3fb0', MATE, bisel=.2); cil(p, 1.1, 4, (0, 0, 16), '#ffd23f', LUZ, rot=(90, 0, 0), seg=16, bisel=.15)
    return p


def vuelta_mundo():
    p = Pieza('noria'); R, N = 13.5, 14
    for s in (1, -1):
        toro(p, R, .22, (0, s * 1.1, 0), '#ff4fa0', MATE, rot=(90, 0, 0), seg=42, an=6); toro(p, R * .55, .14, (0, s * 1.1, 0), '#4fd8ff', MATE, rot=(90, 0, 0), seg=28, an=5)
        for k in range(N): a = 2 * math.pi * k / N; tubo(p, [(0, s * 1.1, 0), (R * math.cos(a), s * 1.1, R * math.sin(a))], .11, '#ffffff', MATE, seg=5, n=1)
        for k in range(N * 4): a = 2 * math.pi * k / (N * 4); bola(p, (.24, .24, .24), (R * math.cos(a), s * 1.42, R * math.sin(a)), ('#ffe36b', '#ff5fb8', '#5fe0ff', '#8cff7a')[k % 4], LUZ, seg=6, an=4)
    for k in range(N): a = 2 * math.pi * k / N; tubo(p, [(R * math.cos(a), -1.1, R * math.sin(a)), (R * math.cos(a), 1.1, R * math.sin(a))], .1, '#ffffff', MATE, seg=5, n=1)
    return p


def cabina():
    p = Pieza('cabina')
    torno(p, [(0, -2.6), (.8, -2.5), (1.1, -2.1), (1.15, -1.5), (1.05, -1.5), (.95, -2.0), (0, -2.2)], (0, 0, 0), '#ffffff', (1, 0, .5), seg=12)
    for k in range(4): a = k * math.pi / 2 + .78; tubo(p, [(1.05 * math.cos(a), 1.05 * math.sin(a), -1.6), (1.05 * math.cos(a), 1.05 * math.sin(a), -.45)], .05, '#ffffff', MATE, seg=4, n=1)
    torno(p, [(1.3, -.5), (.8, -.1), (0, .1)], (0, 0, 0), '#ffffff', (1, 0, .5), seg=12); return p


def calesita():
    p = Pieza('calesita')
    cil(p, 5.2, .6, (0, 0, .3), '#7d3fb0', MATE, seg=26, bisel=.1); cil(p, 1.1, 4.4, (0, 0, 2.7), '#ffffff', MATE, seg=14, bisel=.05, pintar=lambda c, n: '#ffd23f' if int((math.atan2(c.y, c.x) / math.pi + 1) * 7) % 2 else None)
    torno(p, [(5.5, 4.7), (5.6, 5.2), (3.2, 6.6), (.5, 7.8), (0, 8.4), ], (0, 0, 0), '#ff4f7a', MATE, seg=28, pintar=lambda c, n: '#ffffff' if int((math.atan2(c.y, c.x) / math.pi + 1) * 7) % 2 else None)
    cil(p, 5.4, .1, (0, 0, 4.75), '#c23a68', MATE, seg=28, bisel=0)
    for k in range(28): a = 2 * math.pi * k / 28; bola(p, (.17, .17, .17), (5.62 * math.cos(a), 5.62 * math.sin(a), 4.95), ('#ffe36b', '#ffffff')[k % 2], LUZ, seg=6, an=4)
    bola(p, (.4, .4, .4), (0, 0, 8.5), '#ffe36b', LUZ, seg=10, an=8)
    for k in range(8):
        a = 2 * math.pi * k / 8; x, y = 3.8 * math.cos(a), 3.8 * math.sin(a); z = 1.7 + .35 * math.sin(k * 2.2); M = T((x, y, z), (0, 0, math.degrees(a)))
        q = Pieza('q'); col = ('#ffffff', '#ffd9a0', '#c9a0ff', '#a0e8ff')[k % 4]
        tubo(q, [(0, 0, -1.5), (0, 0, 3)], .05, '#ffd23f', CROMO, seg=5, n=1)
        loft(q, [(-.75, 0, .05, .16, .2, 2.2), (0, 0, 0, .24, .27, 2.3), (.6, 0, .05, .2, .24, 2.2)], col, MATE, seg=8, n=2); tubo(q, [(0, -.6, .15), (0, -.95, .65), (0, -1.0, .8)], .15, col, MATE, seg=6, n=2); loft(q, [(-1.35, 0, .72, .07, .08, 2), (-.9, 0, .85, .12, .14, 2)], col, MATE, seg=6, n=1)
        for sx in (.14, -.14): tubo(q, [(sx, -.5, -.1), (sx, -.9, -.4)], .06, col, MATE, seg=4, n=1); tubo(q, [(sx, .5, -.1), (sx, .85, -.5)], .06, col, MATE, seg=4, n=1)
        caja(q, (.5, .5, .08), (0, 0, .28), ('#e8413c', '#2f9e8a')[k % 2], MATE, bisel=.03, seg=1); p.juntar(q, M)
    return p


def carpa(c1='#e8413c', c2='#fff3dc', R=8):
    p = Pieza('carpa'); S = 16; pi = lambda c, n: c2 if int((math.atan2(c.y, c.x) / math.pi + 1) * S / 2) % 2 else None
    torno(p, [(R, 0), (R, 3.6), (R * 1.07, 3.5), (R * .55, 6.2), (R * .16, 9), (0, 9.6)], (0, 0, 0), c1, MATE, seg=S * 2, pintar=pi)
    for k in range(S): a = 2 * math.pi * k / S; bola(p, (.2, .2, .2), (R * 1.09 * math.cos(a), R * 1.09 * math.sin(a), 3.4), '#ffe36b', LUZ, seg=6, an=4)
    tubo(p, [(0, 0, 9), (0, 0, 11.5)], .08, '#ffffff', MATE, seg=5, n=1); placa(p, [(0, 0), (1.6, .45), (0, .9)], .06, (0, 0, 10.5), '#ffd23f', MATE, bisel=0)
    loft(p, [(-R - .3, 0, 1.5, 1.4, 1.5, 3), (-R + 1, 0, 1.5, 1.4, 1.5, 3)], '#3a1626', MATE, seg=16, n=1); return p


def farol_feria():
    p = Pieza('farol')
    cil(p, .28, .5, (0, 0, .25), '#3a2a5a', MATE, r2=.18, seg=10, bisel=.04); tubo(p, [(0, 0, .3), (0, 0, 4.4)], .08, '#3a2a5a', MATE, seg=7, n=1)
    for s in (1, -1): tubo(p, [(0, 0, 4.0), (s * .5, 0, 4.3), (s * .75, 0, 4.0)], .05, '#3a2a5a', MATE, seg=5, n=3); bola(p, (.27, .27, .30), (s * .75, 0, 3.75), '#ffe9a0', LUZ, seg=10, an=8)
    bola(p, (.32, .32, .36), (0, 0, 4.75), '#ffe9a0', LUZ, seg=10, an=8); return p


def kiosco(c1='#2fb8c8', letra='#ffe36b'):
    p = Pieza('kiosco')
    caja(p, (4.6, 3.2, 1.2), (0, 0, .6), c1, MATE, bisel=.08, pintar=lambda c, n: '#ffffff' if int((c.x + 9) * 1.4) % 2 and n.y < -.5 else None); caja(p, (4.6, .3, 3.4), (0, 1.5, 1.7), '#3a2a5a', MATE, bisel=.05)
    for x in (-2.2, 2.2): caja(p, (.2, 3.2, 3.4), (x, 0, 1.7), '#3a2a5a', MATE, bisel=.05)
    r = random.Random(3)
    for k in range(10): bola(p, (.26, .24, .28), (-1.7 + (k % 5) * .85, 1.1, 1.75 + (k // 5) * .85), r.choice(('#ff9ec4', '#ffd23f', '#8fd8ff', '#b8f08a', '#d0a0ff')), MATE, seg=8, an=6)
    toldo(p, 0, -1.4, 3.7, 5.0, 1.2, '#ff4fa0', n=10); caja(p, (4.8, .3, 1.1), (0, -1.3, 4.35), '#3a1650', MATE, bisel=.08)
    for k in range(5): placa(p, [(.36 * math.cos(math.pi / 2 + i * math.pi / 5) * (1 if i % 2 == 0 else .45), .36 * math.sin(math.pi / 2 + i * math.pi / 5) * (1 if i % 2 == 0 else .45)) for i in range(10)], .06, (-1.8 + k * .9, -1.5, 4.35), letra, LUZ, bisel=0)
    return p


def globos():
    p = Pieza('globos'); r = random.Random(1)
    for k in range(9):
        x, y, z = r.gauss(0, .55), r.gauss(0, .55), 3.4 + r.random() * 1.6; tubo(p, [(0, 0, .3), (x * .5, y * .5, 2), (x, y, z - .4)], .012, '#ffffff', MATE, seg=3, n=2)
        bola(p, (.36, .36, .44), (x, y, z), ('#ff4f7a', '#ffd23f', '#4fd8ff', '#8cff7a', '#c77dff')[k % 5], BRILLO, seg=10, an=8)
    cil(p, .3, .3, (0, 0, .15), '#7d3fb0', MATE, seg=10, bisel=.05); return p


def montania_rusa():
    p = Pieza('rusa'); N = 60
    f = lambda t: Vector((-42 + 84 * t, 5 * math.sin(t * 9), 9 + 6.5 * math.cos(t * 15) * (.4 + .6 * math.sin(math.pi * t)) + 3 * math.sin(math.pi * t)))
    P = [f(k / N) for k in range(N + 1)]
    for s in (.7, -.7): tubo(p, [q + Vector((0, s, 0)) for q in P], .14, '#ff4fa0', MATE, seg=5, n=1)
    tubo(p, [q + Vector((0, 0, -.5)) for q in P], .2, '#7d3fb0', MATE, seg=6, n=1)
    for k in range(0, N + 1, 3):
        q = P[k]
        for s in (1.4, -1.4): tubo(p, [(q.x, q.y + s * 1.5, 0), (q.x, q.y + s * .4, q.z - .5)], .11, '#ffffff', MATE, seg=5, n=1)
        bola(p, (.2, .2, .2), q + Vector((0, 0, .25)), ('#ffe36b', '#5fe0ff')[k % 2], LUZ, seg=6, an=4)
    return p


# ================================================================ comunes
def largada():
    """Arco de la meta: mide 1 de ancho por lado y el juego lo estira."""
    p = Pieza('largada')
    for x in (-10.2, 10.2):
        for dx in (-.5, .5):
            for dy in (-.5, .5): tubo(p, [(x + dx, dy, 0), (x + dx, dy, 7.4)], .09, '#ffffff', MATE, seg=6, n=1)
        for k in range(7):
            for dy in (-.5, .5): tubo(p, [(x - .5, dy, k), (x + .5, dy, k + 1)], .05, '#d5dbe6', MATE, seg=5, n=1)
        caja(p, (1.7, 1.7, .5), (x, 0, .25), '#3a4152', MATE, bisel=.08)
    caja(p, (22, .7, 2.2), (0, 0, 7.2), '#ffffff', (1, 0, .6), bisel=.15)
    for i in range(22):
        for j in range(2):
            for s in (1, -1): caja(p, (1, .06, .42), (-10.5 + i, s * .37, 6.4 + j * .42), '#15171f' if (i + j) % 2 else '#ffffff', MATE, bisel=0)
    for k in range(5): cil(p, .42, .3, (-2.4 + k * 1.2, -.5, 5.35), '#15171f', MATE, rot=(90, 0, 0), seg=14, bisel=.04)
    caja(p, (6.4, .3, 1.1), (0, -.25, 5.35), '#23283a', MATE, bisel=.1)
    return p


def cubiertas():
    p = Pieza('cubiertas')
    for x in range(3):
        for z in range(3): torno(p, [(.24, -.14), (.46, -.16), (.5, -.08), (.5, .08), (.46, .16), (.24, .14)], (x * 1.0 - 1, 0, .17 + z * .33), ('#e8413c', '#ffffff')[(x + z) % 2], MATE, seg=12)
    return p


def cartel_curva():
    p = Pieza('cartel')
    for x in (-1.5, 1.5): tubo(p, [(x, 0, 0), (x, 0, 1.6)], .08, '#8d95a5', MATE, seg=6, n=1)
    caja(p, (4, .14, 1.3), (0, 0, 1.7), '#ffd23f', MATE, bisel=.08)
    for k in range(3): placa(p, [(-.45, .45), (-.05, .45), (.35, 0), (-.05, -.45), (-.45, -.45), (-.05, 0)], .05, (-1.15 + k * 1.15, -.1, 1.7), '#15171f', MATE, bisel=0)
    return p


def barrera(col='#ffffff'):
    p = Pieza('cono'); torno(p, [(.34, 0), (.34, .06), (.22, .07), (.05, .75), (0, .76)], (0, 0, 0), '#ff7a1f', MATE, seg=12, pintar=lambda c, n: '#ffffff' if .30 < c.z < .48 else None); return p


chico = dict(dist=1.0)
grande = dict(dist=6, rayos=24)
DECORADO = dict(
    comun=dict(largada=(largada, {}), cubiertas=(cubiertas, chico), cartel=(cartel_curva, chico), cono=(barrera, chico), tribuna=(tribuna, {})),
    costanera=dict(
        palmera1=(lambda: palmera(8.5, 1.3, 1), {}), palmera2=(lambda: palmera(6.6, -.9, 2), {}), sombrilla1=(sombrilla, chico), sombrilla2=(lambda: sombrilla('#ffb21f'), chico),
        casa1=(lambda: casa_playa('#ffb8a0', '#e8604c', 1), {}), casa2=(lambda: casa_playa('#ffe08a', '#3fa0c8', 2, 3), {}), casa3=(lambda: casa_playa('#a8e0d0', '#f08a3c', 3), {}), casa4=(lambda: casa_playa('#ffffff', '#4f7fd0', 4), {}),
        faro=(faro, grande), choripanes=(puesto, {}), helados=(lambda: puesto('#ff7ab0', '#a8f0e0', 'helado'), {}), barco=(barco, {}), lancha=(lancha, chico),
        arbusto=(arbusto, chico), flores=(lambda: arbusto(HOJA3, HOJA, '#ff5f9a', 3), chico), roca=(lambda: roca((1.5, 1.2, 1), '#d8c3a0', '#b39a78', 2, 1), chico)),
    quebrada=dict(
        cardon1=(cardon, {}), cardon2=(lambda: cardon(4.2, 2, 5), {}), cerro1=(cerro, grande), cerro2=(lambda: cerro(22, 34, 6), grande), cerro3=(lambda: cerro(40, 18, 9), grande), arco=(arco_piedra, grande),
        adobe=(casa_adobe, {}), iglesia=(iglesia, {}), llama1=(llama_parada, chico), llama2=(lambda: llama_parada('#a9744a'), chico),
        roca1=(lambda: roca((2.2, 1.8, 1.7), '#c9704a', '#a8475a', 1, 2), {}), roca2=(lambda: roca((1.2, 1.4, .9), '#d9905a', '#b5533c', 7, 1), chico), mata=(lambda: arbusto('#a8a04a', '#c8c060', None, 4), chico)),
    glaciar=dict(
        pino1=(lenga, {}), pino2=(lambda: lenga(6.5, True, 3), {}), tempano1=(tempano, {}), tempano2=(lambda: tempano(4, (3.5, 4, 5)), {}), hielo=(pared_hielo, grande), montania1=(montania, grande), montania2=(lambda: montania(48, 78, 5), grande),
        cabania=(cabania, {}), munieco=(munieco, chico), pingui=(pinguino_parado, chico), roca=(lambda: roca((2, 1.7, 1.4), '#8a96ad', '#6c7890', 3, 2, tapa='#f6fbff'), {})),
    feria=dict(
        noria_base=(vuelta_mundo_base, {}), noria=(vuelta_mundo, dict(piso=None)), cabina=(cabina, dict(piso=None, dist=1)), calesita=(calesita, {}), carpa1=(carpa, {}), carpa2=(lambda: carpa('#7d3fb0', '#ffd23f', 6), {}),
        farol=(farol_feria, chico), kiosco1=(kiosco, {}), kiosco2=(lambda: kiosco('#e8703c', '#8cff7a'), {}), globos=(globos, dict(piso=None)), rusa=(montania_rusa, grande),
        arbol=(lambda: copa(copa(tubo(Pieza('a'), [(0, 0, -.2), (0, 0, 3)], .25, '#5a4038', MATE, seg=7, n=1), (0, 0, 4.4), (2.0, 2.0, 1.9), '#2f7f6a', '#3f9e7a', 3, 2), (.9, .3, 3.3), (1.2, 1.2, 1.0), '#2a705f', '#3f9e7a', 5, 1), {}), arbusto=(lambda: arbusto('#2f7f6a', '#3f9e7a', '#ffd23f', 6), chico)),
)
