# Los ocho pilotos de Kartazo: animales de acá, con diseño propio. Cada uno se arma en cuatro piezas que el juego mueve por
# separado: cuerpo (torso y piernas, sentado), cabeza (gira y se ladea; origen en el cuello), brazo (derecho; el izquierdo es
# su espejo; origen en el hombro, con la mano en el volante) y cola (origen en la base).
from base import *

import base
def loft(*a, **k):
    k.setdefault('domo', .75)
    return base.loft(*a, **k)


CUELLO = (0, .30, .98)
HOMBRO = (.215, .30, .86)
MANO = (.155, -.215, .845)
PELO = (0, 0, .8)


def ojos(p, x, y, z, r=.085, giro=16, iris='#2a1a10', parpado=None, mira=0, cerrado=0, abre=.62):
    """Ojos grandes y brillantes de dibujo animado: blanco, iris, brillo y párpado."""
    q = Pieza('q')
    tf = T((x, y, z), (0, 0, giro))
    bola(q, (r * .86, r * abre, r), (0, 0, 0), '#ffffff', BRILLO, seg=16, an=12)
    bola(q, (r * .60, r * .30, r * .72), (-.008 + mira, -r * (abre - .20), 0), iris, BRILLO, seg=14, an=10)
    bola(q, (r * .36, r * .18, r * .46), (-.008 + mira, -r * (abre - .02), 0), '#0b0a0c', BRILLO, seg=12, an=8)
    bola(q, (r * .17, r * .08, r * .19), (.022, -r * (abre + .13), r * .30), '#ffffff', (0, 0, .1), seg=8, an=6)
    if parpado:
        bola(q, (r * .98, r * (abre + .12), r * 1.06), (0, r * .02, 0), parpado, PELO, seg=16, an=12, forma=lambda v: Vector((v.x, v.y, max(v.z, .52 - cerrado))))
    p.juntar(q, tf); e = Pieza('e'); e.juntar(q, tf); p.espejo(e)


def ropa(p, col, panza, pantalon='#2f3a55', bot='#23252b', gordo=1, cinto='#1d2130', piel=None):
    """Torso con mameluco de carrera, piernas para adelante y botas."""
    g = gordo
    def pinta(c, n):
        if n.y < -.35 and abs(c.x) < .012: return '#20242e'                      # cierre
        if abs(c.x) > .10 * g and abs(c.x) < .14 * g and c.z > .44: return '#ffffff'  # tiras
        return None
    loft(p, [(.30, 0, .36, .20 * g, .17 * g, 2.4), (.42, 0, .35, .245 * g, .215 * g, 2.5), (.58, 0, .345, .25 * g, .215 * g, 2.5), (.74, 0, .335, .225 * g, .185 * g, 2.5), (.88, 0, .32, .18, .145, 2.4), (.95, 0, .315, .12, .11, 2.2)], col, (.0, 0, .6) if col != 'jugador' else (1, 0, .6), seg=24, eje='z', pintar=pinta) if col != 'jugador' else \
        loft(p, [(.30, 0, .36, .20 * g, .17 * g, 2.4), (.42, 0, .35, .245 * g, .215 * g, 2.5), (.58, 0, .345, .25 * g, .215 * g, 2.5), (.74, 0, .335, .225 * g, .185 * g, 2.5), (.88, 0, .32, .18, .145, 2.4), (.95, 0, .315, .12, .11, 2.2)], '#ffffff', (1, 0, .55), seg=24, eje='z', pintar=pinta)
    tubo(p, [(-.115, .19, .93), (0, .17, .915), (.115, .19, .93), (.12, .42, .95), (0, .45, .955), (-.12, .42, .95)], .032, '#ffffff', PLAST, seg=8, n=4, cerrada=True)   # cuello
    loft(p, [(.425, 0, .35, .252 * g, .222 * g, 2.5), (.465, 0, .35, .256 * g, .226 * g, 2.5)], cinto, PLAST, seg=24, eje='z', n=1)
    q = Pieza('q')
    tubo(q, [(.11 * g, .30, .42), (.17, .02, .50), (.17, -.20, .44), (.15, -.38, .36)], lambda t: .098 - .028 * t, pantalon, (0, 0, .7), seg=12, n=4)
    loft(q, [(-.62, .15, .335, .055, .05, 2.6), (-.55, .15, .34, .078, .075, 2.8), (-.44, .15, .355, .080, .085, 2.8), (-.36, .15, .38, .070, .07, 2.6)], bot, PLAST, seg=14)
    p.juntar(q); p.espejo(q)


def brazo(col, guante='#ffffff', r=.068, piel=None):
    p = Pieza('brazo')
    d = Vector(MANO) - Vector(HOMBRO)
    codo = d * .45 + Vector((.10, .05, -.12))
    m = (1, 0, .55) if col == 'jugador' else (0, 0, .7)
    tubo(p, [(0, 0, 0), codo * .5 + Vector((.02, 0, 0)), codo, codo.lerp(d, .55), d * .97], lambda t: r * (1.08 - .30 * t), '#ffffff' if col == 'jugador' else col, m, seg=12, n=5)
    bola(p, (r * 1.12, r * 1.12, r * 1.05), (0, 0, 0), '#ffffff' if col == 'jugador' else col, m, seg=12, an=8)
    cil(p, r * .98, .05, d * .86 + codo * .02, '#20242e', PLAST, rot=(70, 0, -8), bisel=.014, seg=12)
    bola(p, (.066, .072, .062), d, guante, (0, 0, .55), seg=12, an=8)
    bola(p, (.026, .045, .026), d + Vector((-.045, -.012, .035)), guante, (0, 0, .55), rot=(20, 0, 30), seg=8, an=6)
    return p


def casco_no(p):
    pass


# ---------------------------------------------------------------- cabezas (origen en el cuello)
def cab_carpincho():
    p = Pieza('cabeza'); c1, c2, osc = '#9a6236', '#b57b48', '#4a2c18'
    pinta = lambda c, n: osc if c.y < -.375 and c.z > .13 else c2 if c.z < .12 and c.y < -.05 else None
    loft(p, [(-.43, 0, .18, .10, .10, 3), (-.41, 0, .185, .165, .145, 3.6), (-.30, 0, .195, .185, .165, 3.6), (-.12, 0, .235, .21, .20, 3), (.08, 0, .27, .235, .235, 2.6), (.24, 0, .26, .20, .20, 2.3), (.32, 0, .24, .09, .10, 2)], c1, PELO, seg=28, pintar=pinta)
    ojos(p, .185, -.12, .335, .064, 40, '#3a2210', c1, cerrado=.42)
    q = Pieza('q')
    bola(q, (.032, .02, .042), (.062, -.432, .245), '#1e100a', MATE, rot=(0, 24, 10), seg=10, an=8)
    bola(q, (.058, .032, .068), (.185, .13, .475), c1, PELO, rot=(-12, 26, 24), seg=12, an=8); bola(q, (.036, .02, .044), (.187, .112, .475), '#e0a37a', PELO, rot=(-12, 26, 24), seg=10, an=8)
    for k in range(3): tubo(q, [(.15, -.36, .15 + .03 * k), (.25, -.36, .14 + .045 * k)], .004, '#efe2cc', MATE, seg=4, n=1)
    p.juntar(q); p.espejo(q)
    tubo(p, [(-.09, -.425, .115), (0, -.44, .10), (.09, -.425, .115)], .010, '#3a2013', MATE, seg=6)
    caja(p, (.066, .02, .05), (0, -.428, .078), '#fff8e6', BRILLO, bisel=.01)
    # naranja en la cabeza, como corresponde
    bola(p, (.105, .105, .098), (0, .06, .575), '#ff8a1f', (0, 0, .4), seg=18, an=12, forma=lambda v: v * (1 + .012 * math.sin(v.x * 40) * math.sin(v.y * 40)))
    bola(p, (.05, .022, .008), (.04, .06, .678), '#3fa535', PLAST, rot=(0, -14, 20), seg=10, an=6); cil(p, .008, .035, (0, .06, .685), '#5b3a1c', MATE, seg=6, bisel=0)
    return p


def manchas(p, centro, radios, n, col, semilla, tam=.05, ok=lambda v: True, anillo=None):
    rnd = random.Random(semilla); puestos = []
    for _ in range(4000):
        if len(puestos) >= n: break
        v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        if not ok(v) or any((v - w).length < tam * 5.2 for w in puestos): continue
        puestos.append(v)
        pos = Vector([centro[i] + v[i] * radios[i] for i in range(3)])
        nn = Vector([v[i] / radios[i] for i in range(3)]).normalized()
        M = Matrix.Translation(pos) @ nn.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        for c, k, h in ((col, 1, .010), (anillo, .52, .014)) if anillo else ((col, 1, .010),):
            bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=9, v_segments=6, radius=1)
            a, b = tam * k * (.85 + .4 * rnd.random()), tam * k * (.8 + .3 * rnd.random())
            p.sumar(bm, c, PELO, True, M @ Matrix.Diagonal((a, b, h, 1)))


def cab_yaguarete():
    p = Pieza('cabeza'); c1, bl = '#f0a02c', '#fff3dc'
    bola(p, (.265, .245, .235), (0, .02, .27), c1, PELO, seg=28, an=20, pintar=lambda c, n: bl if c.z < .17 and c.y < 0 else None)
    # hocico
    bola(p, (.125, .11, .088), (0, -.205, .185), bl, PELO, seg=18, an=12); bola(p, (.075, .07, .05), (0, -.18, .10), bl, PELO, seg=14, an=8)
    bola(p, (.050, .032, .034), (0, -.312, .232), '#d8527a', BRILLO, seg=12, an=8, forma=lambda v: Vector((v.x * (1 + .4 * v.z), v.y, v.z)))
    tubo(p, [(-.07, -.295, .165), (-.03, -.315, .150), (0, -.318, .175), (.03, -.315, .150), (.07, -.295, .165)], .008, '#3a1a10', MATE, seg=6)
    ojos(p, .108, -.175, .315, .074, 20, '#4f9a2c', c1, cerrado=.12)
    q = Pieza('q')
    bola(q, (.085, .040, .085), (.185, .055, .475), c1, PELO, rot=(-8, 20, 14), seg=16, an=10); bola(q, (.054, .024, .054), (.185, .028, .472), '#ffd9b0', PELO, rot=(-8, 20, 14), seg=12, an=8)
    bola(q, (.062, .02, .062), (.19, .088, .485), '#20130c', PELO, rot=(-8, 20, 14), seg=12, an=8)
    for k in range(3): bola(q, (.007, .005, .007), (.05 + .024 * k, -.300 + .012 * k, .19 - .014 * (k % 2)), '#3a1a10', MATE, seg=6, an=4)
    for k in range(3): tubo(q, [(.09, -.27, .17 + .02 * k), (.25, -.27, .14 + .05 * k)], .0045, '#ffffff', MATE, seg=4, n=1)
    p.juntar(q); p.espejo(q)
    manchas(p, (0, .02, .27), (.265, .245, .235), 34, '#3a1c0c', 5, .034, lambda v: (v.y > -.35 or v.z > .62) and v.z > -.45, '#c9741a')
    return p


def cab_llama():
    p = Pieza('cabeza'); c1, c2 = '#f7ead2', '#e8d3ae'
    rnd = random.Random(3)
    tubo(p, [(0, .02, -.06), (0, .03, .12), (0, .0, .30)], lambda t: .135 - .02 * t, c1, PELO, seg=16, n=4)
    for k in range(46):   # lana del cuello
        a = rnd.random() * 6.28; z = -.05 + rnd.random() * .32
        bola(p, (.052, .052, .046), (math.cos(a) * .115, .025 + math.sin(a) * .115, z), c1 if k % 3 else c2, PELO, seg=7, an=5)
    loft(p, [(-.33, 0, .37, .055, .045, 2.6), (-.31, 0, .375, .085, .072, 3), (-.20, 0, .39, .092, .082, 3), (-.06, 0, .44, .13, .125, 2.5), (.08, 0, .46, .145, .145, 2.3), (.17, 0, .45, .08, .08, 2)], c1, PELO, seg=22, pintar=lambda c, n: '#d9b88c' if c.y < -.27 else None)
    for k in range(26):   # flequillo
        a = rnd.random() * 6.28; r = rnd.random() * .10
        bola(p, (.05, .05, .045), (math.cos(a) * r, .02 + math.sin(a) * r, .585 + .03 * rnd.random() - r * .25), c1 if k % 3 else c2, PELO, seg=7, an=5)
    ojos(p, .118, -.055, .475, .062, 42, '#3b2314', c1, cerrado=.22)
    q = Pieza('q')
    loft(q, [(0, 0, 0, .035, .022, 2.4), (.09, .012, 0, .050, .026, 2.4), (.19, .0, .012, .034, .020, 2.2), (.245, -.02, .02, .010, .008, 2)], c1, PELO, seg=12, eje='z', tf=T((.105, .06, .555), (-4, 16, 0)), pintar=lambda c, n: '#f0b9a0' if n.y < -.5 else None)
    bola(q, (.013, .008, .018), (.03, -.338, .40), '#5b3422', MATE, rot=(0, 25, 0), seg=8, an=6)
    # pompones de lana
    tubo(q, [(.13, .04, .56), (.18, .02, .50)], .006, '#e23b5a', MATE, seg=5, n=1)
    for k, c in enumerate(('#ff3d6e', '#ffd23f', '#24c1a0')): bola(q, (.036, .036, .036), (.182 + .004 * k, .02, .475 - .062 * k), c, PELO, seg=10, an=7)
    p.juntar(q); p.espejo(q)
    tubo(p, [(-.045, -.325, .345), (0, -.338, .335), (.045, -.325, .345)], .007, '#7a4a30', MATE, seg=6)
    for z, c in ((-.03, '#e23b5a'), (.005, '#ffd23f'), (.04, '#24a0c1')): toro(p, .150, .020, (0, .028, z), c, PELO, seg=18, an=7)
    return p


def cab_pinguino():
    p = Pieza('cabeza'); n1, bl = '#23283a', '#ffffff'
    def pinta(c, n):
        v = Vector((c.x / .235, (c.y - .02) / .225, (c.z - .25) / .245))
        if v.y < .25 and .50 < abs(v.x) and -.55 < v.z < .55: return bl
        if v.z < -.52 and v.y < 0: return bl
        return None
    bola(p, (.235, .225, .245), (0, .02, .25), n1, PELO, seg=32, an=24, pintar=pinta)
    loft(p, [(-.355, 0, .185, .010, .010, 2), (-.32, 0, .195, .030, .026, 2.2), (-.25, 0, .205, .058, .042, 2.4), (-.16, 0, .215, .085, .055, 2.4)], '#3a3f52', BRILLO, seg=16, pintar=lambda c, n: '#ff8fa0' if c.y > -.20 and c.z > .23 else None)
    ojos(p, .098, -.165, .295, .066, 22, '#6b3f18', n1, cerrado=-.05)
    # gorro de lana con pompón
    loft(p, [(.36, 0, .03, .226, .216, 2), (.42, 0, .035, .212, .202, 2), (.50, 0, .045, .135, .13, 2), (.53, 0, .05, .04, .04, 2)], '#ffffff', (1, 0, .9), seg=24, eje='z', pintar=lambda c, n: '#ffffff' if .445 < c.z < .475 else None)
    toro(p, .222, .036, (0, .03, .365), '#ffffff', PELO, seg=24, an=8)
    bola(p, (.066, .066, .062), (0, .055, .565), '#ffffff', PELO, seg=12, an=8, forma=lambda v: v * (1 + .10 * math.sin(v.x * 14) * math.cos(v.z * 14)))
    return p


def cab_tatu():
    p = Pieza('cabeza'); c1, c2, piel = '#8f7a68', '#6f5d50', '#e2b79c'
    loft(p, [(-.42, 0, .15, .028, .028, 2.4), (-.40, 0, .152, .045, .042, 2.6), (-.28, 0, .175, .070, .066, 2.6), (-.12, 0, .225, .135, .125, 2.5), (.05, 0, .265, .185, .185, 2.3), (.20, 0, .26, .16, .165, 2.2), (.28, 0, .25, .06, .07, 2)], piel, PELO, seg=22, pintar=lambda c, n: '#d88f86' if c.y < -.375 else None)
    # escudo de la frente, con placas
    esc = lambda c, n: c2 if (int((c.x + 5) * 17) + int((c.y + 5) * 15)) % 2 else None
    loft(p, [(-.24, 0, .235, .055, .030, 3), (-.12, 0, .295, .120, .062, 2.8), (.04, 0, .355, .185, .115, 2.5), (.20, 0, .335, .180, .125, 2.4), (.30, 0, .29, .085, .09, 2.2)], c1, (0, 0, .5), seg=22, pintar=esc)
    ojos(p, .125, -.105, .285, .060, 34, '#2a1a10', piel, cerrado=.05)
    q = Pieza('q')
    loft(q, [(0, 0, 0, .028, .018, 2.4), (.08, .01, 0, .058, .022, 2.4), (.17, .012, .005, .052, .020, 2.3), (.235, .0, .01, .014, .010, 2)], piel, PELO, seg=12, eje='z', tf=T((.105, .14, .425), (-14, 24, 0)), pintar=lambda c, n: '#c98474' if n.y < -.55 else None)
    bola(q, (.010, .008, .012), (.018, -.424, .160), '#4a2018', MATE, seg=6, an=5)
    p.juntar(q); p.espejo(q)
    tubo(p, [(-.045, -.33, .118), (0, -.36, .110), (.045, -.33, .118)], .006, '#7a3a30', MATE, seg=6)
    # antiparras de carrera
    toro(p, .205, .016, (0, .04, .30), '#20242e', GOMA, rot=(-14, 0, 0), seg=22, an=6)
    return p


def cab_hornero():
    p = Pieza('cabeza'); c1, c2, gar = '#b5622d', '#8e4a20', '#ffe9c9'
    def pinta(c, n):
        if c.z < .17 and c.y < .0: return gar
        if c.z > .40: return c2
        return None
    bola(p, (.225, .225, .225), (0, .02, .25), c1, PELO, seg=28, an=20, pintar=pinta)
    q = Pieza('q'); bola(q, (.12, .035, .024), (.135, -.145, .365), '#ffdba6', PELO, rot=(0, 14, 40), seg=12, an=6); p.juntar(q); p.espejo(q)
    loft(p, [(-.42, 0, .20, .008, .008, 2), (-.36, 0, .225, .022, .020, 2.2), (-.27, 0, .24, .040, .032, 2.4), (-.16, 0, .245, .062, .045, 2.4)], '#4a3a33', BRILLO, seg=14)
    loft(p, [(-.35, 0, .195, .010, .008, 2), (-.27, 0, .20, .032, .016, 2.4), (-.16, 0, .20, .052, .022, 2.4)], '#e0a070', BRILLO, seg=12)
    ojos(p, .112, -.155, .285, .074, 26, '#c9741a', c1, cerrado=-.1)
    # plumas paradas
    for k, (x, a, l) in enumerate(((0, -8, .19), (.045, -22, .15), (-.045, 6, .15), (.0, -36, .14))):
        loft(p, [(0, 0, 0, .030, .014, 2.2), (l * .6, 0, .02, .034, .012, 2.2), (l, 0, .06, .006, .005, 2)], c2 if k % 2 else c1, PELO, seg=10, eje='z', tf=T((x, .07, .445), (-20 - 12 * k, a + 8, 0)))
    # antiparras de aviador en la frente
    toro(p, .222, .018, (0, .02, .385), '#4a2c18', GOMA, rot=(16, 0, 0), seg=24, an=6)
    q = Pieza('q'); toro(q, .062, .016, (.075, -.165, .425), '#ffc93c', CROMO, rot=(66, 0, 18), seg=16, an=7); bola(q, (.056, .056, .018), (.075, -.165, .425), '#5fd0ff', BRILLO, rot=(66, 0, 18), seg=14, an=6); p.juntar(q); p.espejo(q)
    return p


def cab_zorro():
    p = Pieza('cabeza'); c1, gris, bl = '#c4763a', '#8b8078', '#fff4e4'
    def pinta(c, n):
        if c.z < .175 and c.y < .02: return bl
        if abs(c.x) < .06 + .1 * max(0, c.y + .1) and c.z > .27: return gris
        return None
    loft(p, [(-.385, 0, .185, .020, .020, 2.2), (-.36, 0, .188, .042, .040, 2.4), (-.24, 0, .205, .070, .062, 2.5), (-.13, 0, .24, .150, .115, 2.4), (0, 0, .265, .225, .190, 2.3), (.12, 0, .27, .225, .200, 2.2), (.24, 0, .26, .11, .11, 2)], c1, PELO, seg=28, pintar=pinta)
    bola(p, (.036, .030, .030), (0, -.392, .205), '#15121a', BRILLO, seg=12, an=8)
    ojos(p, .110, -.115, .310, .066, 28, '#c98a1a', c1, cerrado=.20)
    q = Pieza('q')
    loft(q, [(0, 0, 0, .080, .040, 2.4), (.10, .01, .0, .062, .032, 2.3), (.20, .02, .01, .030, .018, 2.1), (.26, .025, .015, .006, .006, 2)], c1, PELO, seg=14, eje='z', tf=T((.125, .06, .405), (-6, 14, 16)), pintar=lambda c, n: '#2a2024' if c.z > .565 else '#ffd9b8' if n.y < -.6 else None)
    loft(q, [(0, 0, 0, .05, .022, 2.2), (.08, .03, 0, .034, .016, 2.2), (.13, .05, 0, .005, .005, 2)], bl, PELO, seg=10, eje='x', tf=T((.175, .0, .185), (0, 24, 20)))
    p.juntar(q); p.espejo(q)
    tubo(p, [(-.045, -.335, .150), (0, -.365, .152), (.055, -.325, .165)], .007, '#3a1a10', MATE, seg=6)
    # pañuelo
    toro(p, .150, .040, (0, .02, .045), '#ffffff', (1, 0, .8), seg=20, an=8)
    placa(p, [(-.10, .04), (.10, .04), (0, -.14)], .03, (0, -.135, .035), '#ffffff', (1, 0, .8), rot=(12, 0, 0), bisel=.01)
    return p


def cab_yacare():
    p = Pieza('cabeza'); c1, c2, pz = '#5d9a3b', '#47802d', '#e9e3a8'
    piel = lambda c, n: c2 if n.z > .35 and math.sin(c.x * 46) * math.sin(c.y * 40) > .35 else None
    # mandíbula de arriba y de abajo, con dientes
    loft(p, [(-.60, 0, .215, .060, .030, 2.8), (-.575, 0, .225, .112, .052, 3), (-.44, 0, .225, .118, .052, 3), (-.26, 0, .245, .125, .066, 3), (-.08, 0, .285, .185, .120, 2.6), (.08, 0, .29, .200, .155, 2.4), (.22, 0, .27, .11, .11, 2.1)], c1, (0, 0, .55), seg=24, pintar=piel)
    loft(p, [(-.57, 0, .150, .060, .020, 2.8), (-.54, 0, .150, .104, .032, 3), (-.26, 0, .145, .118, .040, 3), (.0, 0, .150, .165, .070, 2.6), (.14, 0, .16, .12, .07, 2.4)], pz, (0, 0, .6), seg=20)
    q = Pieza('q')
    for k in range(7):
        y = -.55 + k * .062
        torno(q, [(.013, 0), (.010, -.018), (0, -.036)], (.104 + .004 * k, y, .186), '#fffdf0', BRILLO, seg=7)
        if k % 2: torno(q, [(.012, 0), (0, .034)][::1], (.098, y + .03, .170), '#fffdf0', BRILLO, seg=7)
    bola(q, (.028, .030, .020), (.045, -.575, .272), c2, PELO, seg=10, an=7); bola(q, (.010, .010, .010), (.048, -.592, .282), '#1d2a12', MATE, seg=6, an=5)
    bola(q, (.082, .085, .082), (.108, -.045, .400), c1, (0, 0, .55), seg=16, an=12)
    p.juntar(q); p.espejo(q)
    ojos(p, .112, -.085, .415, .074, 18, '#d9b81f', c1, cerrado=.20)
    for k in range(4):
        for s in (1, -1): torno(p, [(.030, 0), (.018, .025), (0, .05)], (s * .05, .04 + k * .055, .425 - .012 * k * k), c2, (0, 0, .6), rot=(-10 * k, 0, 0), seg=6)
    return p


# ---------------------------------------------------------------- colas (origen en la base, atrás del asiento)
def cola(quien):
    p = Pieza('cola')
    if quien == 'yaguarete':
        tubo(p, [(0, 0, 0), (.05, .16, -.02), (.12, .26, .12), (.10, .27, .32), (.02, .24, .42)], .036, '#f0a02c', PELO, seg=10, n=6, pintar=lambda c, n: '#3a1c0c' if int((c.z + c.y) * 16) % 3 == 0 or c.z > .36 else None)
    elif quien == 'zorro':
        tubo(p, [(0, 0, 0), (-.05, .14, .02), (-.14, .24, .18), (-.12, .26, .40), (-.02, .22, .56)], lambda t: .03 + .085 * math.sin(min(1, t * 1.02) * math.pi) ** .8, '#c4763a', PELO, seg=14, n=7, pintar=lambda c, n: '#2a2024' if c.z > .46 else '#8b8078' if n and n.y > .5 else None)
    elif quien == 'yacare':
        tubo(p, [(0, 0, 0), (.05, .18, -.02), (.10, .32, .08), (.06, .42, .28), (-.04, .44, .46)], lambda t: .105 * (1 - t) + .012, '#5d9a3b', (0, 0, .55), seg=12, n=6)
        for k in range(7):
            t = k / 7; q = curva([(0, 0, 0), (.05, .18, -.02), (.10, .32, .08), (.06, .42, .28), (-.04, .44, .46)], 7)[int(t * 26) + 2]
            torno(p, [(.030, 0), (0, .07)], q + Vector((0, .5, .87)).normalized() * .06 * (1 - t), '#47802d', (0, 0, .6), rot=(-50 + 20 * t, 0, 0), seg=6)
    elif quien == 'tatu':
        # caparazón: bandas que tapan la espalda
        for k in range(7):
            a = math.radians(-6 + k * 21); r = .235 + .02 * math.sin(k / 6 * math.pi)
            toro(p, .205 * (.72 + .28 * math.sin((k + .8) / 7.6 * math.pi)), .040, (0, .03 + math.sin(a) * .06, .05 + k * .072), '#8f7a68' if k % 2 else '#6f5d50', (0, 0, .5), rot=(-14 + k * 5, 0, 0), seg=20, an=7)
        tubo(p, [(0, .20, .02), (0, .36, .02), (.03, .50, .12)], lambda t: .045 * (1 - t) + .008, '#8f7a68', (0, 0, .5), seg=10, n=5)
    elif quien == 'llama':
        for k in range(16):
            a = k * 2.4; bola(p, (.05, .05, .05), (math.cos(a) * .045, .05 + math.sin(a) * .045, .03 + .010 * k), '#f7ead2' if k % 3 else '#e8d3ae', PELO, seg=7, an=5)
    elif quien == 'carpincho':
        bola(p, (.05, .05, .045), (0, .02, .02), '#9a6236', PELO, seg=10, an=7)
    elif quien == 'hornero':
        for a in (-16, 0, 16):
            loft(p, [(0, 0, 0, .040, .012, 3), (.20, 0, .02, .052, .012, 3), (.30, 0, .04, .030, .008, 2.6)], '#b5622d' if a else '#8e4a20', PELO, seg=10, tf=T((0, .02, 0), (24, 0, a)))
    elif quien == 'pinguino':
        loft(p, [(0, 0, 0, .09, .03, 2.6), (.12, 0, .0, .06, .02, 2.6), (.18, 0, .01, .012, .01, 2)], '#23283a', PELO, seg=12, tf=T((0, 0, 0), (-14, 0, 0)))
    return p


PILOTOS = dict(
    carpincho=dict(cab=cab_carpincho, ropa=dict(col='jugador', panza=0, gordo=1.12, pantalon='#33415f'), brazo=dict(col='jugador', guante='#7a4a28')),
    yaguarete=dict(cab=cab_yaguarete, ropa=dict(col='jugador', panza=0, pantalon='#2b2f3a'), brazo=dict(col='jugador', guante='#fff3dc')),
    llama=dict(cab=cab_llama, ropa=dict(col='jugador', panza=0, gordo=.96, pantalon='#6b3f86'), brazo=dict(col='jugador', guante='#f7ead2')),
    pinguino=dict(cab=cab_pinguino, ropa=dict(col='jugador', panza=0, gordo=1.08, pantalon='#23283a', bot='#ff9f3c'), brazo=dict(col='#23283a', guante='#23283a')),
    tatu=dict(cab=cab_tatu, ropa=dict(col='jugador', panza=0, pantalon='#4c5b3a'), brazo=dict(col='jugador', guante='#e2b79c')),
    hornero=dict(cab=cab_hornero, ropa=dict(col='jugador', panza=0, gordo=1.02, pantalon='#6b4a2f', bot='#e0a070'), brazo=dict(col='#b5622d', guante='#8e4a20')),
    zorro=dict(cab=cab_zorro, ropa=dict(col='jugador', panza=0, gordo=.95, pantalon='#38404f'), brazo=dict(col='jugador', guante='#2a2024')),
    yacare=dict(cab=cab_yacare, ropa=dict(col='jugador', panza=0, gordo=1.06, pantalon='#4a3b2a', bot='#5d9a3b'), brazo=dict(col='jugador', guante='#5d9a3b')),
)


PESCUEZO = dict(carpincho='#9a6236', yaguarete='#f0a02c', pinguino='#23283a', tatu='#e2b79c', hornero='#ffe9c9', zorro='#fff4e4', yacare='#e9e3a8', llama='#f7ead2')


def armar_piloto(n):
    d = PILOTOS[n]
    cu = Pieza('cuerpo'); ropa(cu, **d['ropa'])
    cab = d['cab']()
    torno(cab, [(.135, -.10), (.125, -.02), (.12, .06), (.125, .16)], (0, .015, 0), PESCUEZO[n], PELO, seg=16)
    return dict(cuerpo=cu, cabeza=cab, brazo=brazo(**d['brazo']), cola=cola(n))
