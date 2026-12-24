# Los objetos de los poderes, la caja sorpresa y el alfajor de Kartazo. Miran a -Y y están centrados en el origen.
from base import *

VIDRIO = (0, 0, .15)


def alfajor():
    p = Pieza('alfajor')
    pr = lambda z0, h, r: [(0, z0), (r * .92, z0), (r, z0 + h * .3), (r, z0 + h * .7), (r * .92, z0 + h), (0, z0 + h)]
    q = Pieza('q')
    torno(q, pr(-.17, .13, .42), (0, 0, 0), '#8a4b22', (0, 0, .5), seg=22); torno(q, pr(-.045, .09, .405), (0, 0, 0), '#e8a04a', BRILLO, seg=22); torno(q, pr(.04, .13, .42), (0, 0, 0), '#8a4b22', (0, 0, .5), seg=22)
    for k in range(20): a = k * 2.4; r = .05 * math.sqrt(k) * 1.7; bola(q, (.025, .025, .012), (r * math.cos(a), r * math.sin(a), .172), '#fff3dc', MATE, seg=5, an=4)
    p.juntar(q, T((0, 0, 0), (90, 0, 0))); return p


def caja_sorpresa():
    """Paquete de regalo: el juego le pone brillo y lo hace girar."""
    p = Pieza('caja')
    caja(p, (1.0, 1.0, 1.0), (0, 0, 0), '#ffffff', (1, 0, .25), bisel=.12, seg=3)
    for r in ((0, 0, 0), (0, 0, 90)): caja(p, (.24, 1.03, 1.03), (0, 0, 0), '#fff3b0', (0, .3, .25), rot=r, bisel=.11, seg=3)
    for s in (1, -1):
        toro(p, .17, .055, (s * .17, 0, .60), '#fff3b0', (0, .3, .25), rot=(90, 0, s * 20), seg=14, an=7)
    bola(p, (.09, .09, .08), (0, 0, .55), '#fff3b0', (0, .3, .25), seg=10, an=7)
    return p


def nitro():
    """Termo de mate cebado: el turbo."""
    p = Pieza('nitro')
    cil(p, .21, .62, (0, 0, -.04), '#e8413c', BRILLO, seg=20, bisel=.05); cil(p, .215, .10, (0, 0, .08), '#ffffff', BRILLO, seg=20, bisel=.01); cil(p, .12, .16, (0, 0, .34), '#e8ecf4', CROMO, seg=16, bisel=.03); cil(p, .15, .05, (0, 0, .43), '#23283a', PLAST, seg=16, bisel=.015)
    placa(p, [(-.03, .16), (.10, .16), (.03, .03), (.11, .03), (-.06, -.18), (-.01, -.03), (-.09, -.03)], .03, (0, -.21, .02), '#ffd23f', BRILLO, bisel=.004)
    tubo(p, [(.20, 0, .20), (.34, 0, .14), (.34, 0, -.12), (.20, 0, -.18)], .035, '#23283a', PLAST, seg=8); return p


def bombucha():
    p = Pieza('bombucha')
    bola(p, (.36, .36, .38), (0, 0, 0), '#38c0f0', VIDRIO, seg=22, an=16, forma=lambda v: Vector((v.x, v.y, v.z * (1 + .18 * max(0, v.z) ** 3))), pintar=lambda c, n: '#8fe4ff' if n.z > .35 and n.y < -.1 and n.x < 0 else None)
    torno(p, [(.05, .40), (.045, .45), (.10, .52), (.08, .53), (0, .47)], (0, 0, 0), '#2090d0', PLAST, seg=12); toro(p, .05, .022, (0, 0, .43), '#1a78b8', PLAST, seg=10, an=6); return p


def barrilete():
    """Barrilete enojado: persigue al de adelante."""
    p = Pieza('barrilete')
    placa(p, [(0, .62), (.46, .12), (0, -.62), (-.46, .12)], .05, (0, 0, 0), '#ff4f5e', PLAST, bisel=.015, pintar=lambda c, n: '#ffd23f' if c.x * (c.z - .12) > 0 else None)
    tubo(p, [(0, -.03, .62), (0, -.03, -.62)], .018, '#8a5a36', MATE, seg=5, n=1); tubo(p, [(-.46, -.03, .12), (.46, -.03, .12)], .018, '#8a5a36', MATE, seg=5, n=1)
    for s in (1, -1): bola(p, (.09, .04, .11), (s * .13, -.05, .20), '#ffffff', BRILLO, seg=12, an=8); bola(p, (.045, .03, .06), (s * .11, -.085, .19), '#15121a', BRILLO, seg=8, an=6); caja(p, (.17, .03, .045), (s * .14, -.07, .315), '#15121a', PLAST, rot=(0, -s * 24, 0), bisel=.01)
    placa(p, [(-.12, .02), (.12, .02), (.08, -.05), (-.08, -.05)], .03, (0, -.04, .02), '#ffffff', PLAST, bisel=.005)
    pts = [(0, 0, -.62), (.10, .1, -.80), (-.06, .22, -.98), (.08, .34, -1.14), (0, .46, -1.28)]; tubo(p, pts, .012, '#ffffff', MATE, seg=5, n=4)
    for k, q in enumerate(pts[1:]):
        for s in (1, -1): placa(p, [(0, 0), (.13, .07), (.13, -.07)], .02, q, ('#38c0f0', '#8cff7a', '#ffd23f', '#ff4f5e')[k], PLAST, rot=(0, 0 if s > 0 else 180, 0), bisel=0)
    return p


def dulce():
    """Frasco de dulce de leche (para el cartel del poder)."""
    p = Pieza('dulce')
    torno(p, [(0, -.32), (.26, -.32), (.30, -.27), (.30, .12), (.24, .20), (.22, .24), (0, .24)], (0, 0, 0), '#c06a20', VIDRIO, seg=22, pintar=lambda c, n: '#fff3dc' if -.18 < c.z < .06 and math.hypot(n.x, n.y) > .8 else None)
    cil(p, .25, .11, (0, 0, .28), '#3fa0d8', PLAST, seg=20, bisel=.025); bola(p, (.10, .03, .09), (0, -.30, -.06), '#8a4b22', PLAST, seg=12, an=8); return p


def charco():
    """El dulce de leche derramado en la pista."""
    p = Pieza('charco')
    f = lambda a: 1 + .16 * math.sin(a * 3 + 1) + .10 * math.sin(a * 5) + .06 * math.sin(a * 8 + 2)
    bm = bmesh.new(); filas = []
    for r, z in ((1.0, 0), (.97, .06), (.86, .11), (.6, .125), (.3, .14)):
        filas.append([bm.verts.new((r * 1.15 * f(a) * math.cos(a), r * 1.15 * f(a) * math.sin(a), z)) for a in (2 * math.pi * k / 34 for k in range(34))])
    for a, b in zip(filas, filas[1:]):
        for k in range(34): bm.faces.new((a[k], a[(k + 1) % 34], b[(k + 1) % 34], b[k]))
    bm.faces.new(filas[-1]); p.sumar(bm, '#b8651e', (0, 0, .08), True)
    tubo(p, [(-.4, -.2, .13), (-.1, .25, .17), (.3, .1, .16), (.1, -.25, .16), (-.12, -.05, .19)], lambda t: .07 * (1 - .6 * t), '#d98a3a', (0, 0, .08), seg=7, n=5); return p


def burbuja():
    p = Pieza('burbuja'); bola(p, (.40, .40, .40), (0, 0, 0), '#a8f0ff', VIDRIO, seg=24, an=16, pintar=lambda c, n: '#ffffff' if (c - Vector((-.18, -.26, .24))).length < .12 else '#e0a8ff' if n.z < -.5 else None); return p


def espuma():
    """Lata de nieve loca de carnaval."""
    p = Pieza('espuma')
    cil(p, .20, .56, (0, 0, -.08), '#ffffff', BRILLO, seg=20, bisel=.03, pintar=lambda c, n: ('#ff4fa0', '#ffd23f', '#38c0f0')[int((c.z + .4 + .12 * math.sin(math.atan2(c.y, c.x) * 2)) * 7) % 3]); torno(p, [(.19, .20), (.13, .27), (.06, .29), (.06, .36), (0, .36)], (0, 0, 0), '#e8ecf4', CROMO, seg=16)
    for k in range(9): a = k * 2.4; bola(p, (.09, .09, .08), (math.cos(a) * .10, math.sin(a) * .10 - .02, .42 + (k % 3) * .05), '#ffffff', MATE, seg=8, an=6)
    return p


def bombo():
    """Bombo de murga con platillo: pasa a los que se crucen."""
    p = Pieza('bombo')
    q = Pieza('q'); cil(q, .36, .34, (0, 0, 0), '#ff4fa0', BRILLO, seg=24, bisel=.01, pintar=lambda c, n: '#ffd23f' if int((math.atan2(c.y, c.x) / math.pi + 1) * 8) % 2 and abs(n.z) < .5 else '#fff8e8' if abs(n.z) > .5 else None)
    for z in (.17, -.17): toro(q, .37, .03, (0, 0, z), '#38c0f0', PLAST, seg=24, an=7)
    p.juntar(q, T((0, 0, 0), (90, 0, 0)))
    for k in range(5): a = 2 * math.pi * k / 5 + math.pi / 2; placa(p, [(.05, 0), (0, .16), (-.05, 0)], .02, (.0, -.19, 0), '#ff4fa0', PLAST, rot=(0, math.degrees(a) - 90, 0), bisel=0)
    torno(p, [(.20, 0), (.08, .02), (.05, .06), (0, .07)], (0, 0, .42), '#ffd23f', CROMO, seg=18); tubo(p, [(0, 0, .34), (0, 0, .44)], .02, '#8d95a5', ACERO, seg=5, n=1); return p


def bondi():
    """El bondi: el que va último se sube y pasa a todos."""
    p = Pieza('bondi')
    def pi(c, n):
        if abs(n.x) > .6 or abs(n.y) > .6:
            if 1.55 < c.z < 1.72: return '#ffd23f'
            if c.z < .75: return '#2440a0'
            if c.z > 2.75: return '#2440a0'
        return None
    loft(p, [(-3.5, 0, 1.75, 1.15, 1.2, 5), (-3.35, 0, 1.75, 1.3, 1.38, 6), (0, 0, 1.75, 1.32, 1.42, 8), (3.2, 0, 1.75, 1.3, 1.38, 6), (3.4, 0, 1.75, 1.15, 1.2, 5)], '#e8413c', PINTURA2, seg=36, n=6, pintar=pi)
    for s in (1, -1):
        for k in range(5): caja(p, (.06, 1.02, .85), (s * 1.31, -1.7 + k * 1.16, 2.25), '#8fd8f0', BRILLO, bisel=.02, seg=1)
        for y in (-2.1, 2.0): cil(p, .50, .34, (s * 1.18, y, .5), '#1b1d23', GOMA, rot=(0, 90, 0), seg=20, bisel=.06); cil(p, .27, .38, (s * 1.18, y, .5), '#e8ecf4', CROMO, rot=(0, 90, 0), seg=14, bisel=.04)
        for k in range(4): tubo(p, [(s * 1.34, -1.9 + k * 1.2, 1.28), (s * 1.345, -1.6 + k * 1.2, 1.42), (s * 1.345, -1.3 + k * 1.2, 1.18), (s * 1.345, -1.5 + k * 1.2, 1.1), (s * 1.34, -1.0 + k * 1.2, 1.30)], .03, '#ffd23f', BRILLO, seg=5, n=4)
        cil(p, .20, .14, (s * .85, -3.48, 1.05), '#fff6cf', (0, 0, 0), rot=(90, 0, 0), seg=14, bisel=.03); tubo(p, [(s * 1.25, -3.1, 2.7), (s * 1.7, -3.4, 2.6), (s * 1.7, -3.4, 2.3)], .035, '#cfd5e0', CROMO, seg=5); caja(p, (.24, .08, .42), (s * 1.7, -3.4, 2.15), '#cfd5e0', CROMO, bisel=.03)
    caja(p, (2.0, .08, .95), (0, -3.50, 2.20), '#8fd8f0', BRILLO, bisel=.05); caja(p, (1.3, .10, .36), (0, -3.44, 2.86), '#15171f', PLAST, bisel=.03); caja(p, (1.3, .08, .4), (0, -3.55, 1.02), '#cfd5e0', CROMO, bisel=.05)
    for x, forma in ((-.2, ((0, .1, .2, .04), (-.1, .0, .04, .24), (0, 0, .2, .04), (.1, -.05, .04, .1), (0, -.1, .2, .04))), (.2, ((0, .1, .2, .04), (-.1, 0, .04, .24), (.1, 0, .04, .24), (0, -.1, .2, .04)))):
        for dx, dz, a, b in forma: caja(p, (a, .012, b), (x + dx, -3.50, 2.86 + dz), '#ffc93c', (0, 0, 0), bisel=0)
    tubo(p, [(-1.1, -3.6, .55), (0, -3.72, .55), (1.1, -3.6, .55)], .09, '#cfd5e0', CROMO, seg=8); return p


PODERES = dict(alfajor=alfajor, caja=caja_sorpresa, nitro=nitro, bombucha=bombucha, barrilete=barrilete, dulce=dulce, charco=charco, burbuja=burbuja, espuma=espuma, bombo=bombo, bondi=bondi)
