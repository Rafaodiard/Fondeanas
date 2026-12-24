# Los seis karts de Kartazo. Cada función devuelve la Pieza del chasis (sin ruedas) y los puntos de anclaje:
#   ruedas: (x, y, z, radio, ancho) de la delantera y la trasera derechas; asiento, volante (centro), escapes.
# El piloto se sienta con la cadera en `asiento` y las manos en el volante: ver modelos_pilotos.py.
from base import *

ASIENTO = (0, .34, .36)
VOLANTE = (0, -.2, .80)


def asiento(p, col='#2b2f3a', y=.40, z=.30):
    loft(p, [(y - .30, 0, z, .24, .05, 4), (y - .05, 0, z + .01, .27, .07, 4), (y + .12, 0, z + .05, .27, .10, 4)], col, GOMA, seg=16, n=2)
    # respaldo con laterales
    loft(p, [(z - .02, 0, y + .20, .25, .06, 4), (z + .22, 0, y + .23, .29, .075, 4), (z + .46, 0, y + .28, .26, .07, 4), (z + .56, 0, y + .30, .20, .05, 3)], col, GOMA, seg=16, eje='z', n=3)


def volante(p, col='#20242e'):
    tubo(p, [(0, -.52, .52), (0, VOLANTE[1] - .02, VOLANTE[2] - .02)], .022, '#8d95a5', ACERO, n=1)


def motor(p, y=.78, z=.42, col='#c9ced8'):
    caja(p, (.34, .24, .26), (0, y, z), '#3a404d', ACERO, bisel=.03)
    for k in range(4):
        caja(p, (.38, .27, .018), (0, y, z - .06 + k * .045), col, ACERO, bisel=.006, seg=1)
    cil(p, .085, .10, (0, y, z + .17), '#e33b3b', BRILLO, bisel=.02, seg=14)


def escapes(p, xs=(.24,), y=.86, z=.36, r=.055, col='#d9dee8'):
    for x in xs:
        for s in (1, -1):
            tubo(p, [(s * x * .6, y - .14, z - .02), (s * x, y + .02, z), (s * x, y + .20, z + .05)], r, col, CROMO, seg=12, punta=False)
            cil(p, r * 1.18, .05, (s * x, y + .20, z + .05), '#9aa2b2', CROMO, rot=(-76, 0, 0), bisel=.008, seg=12)
            cil(p, r * .85, .02, (s * x, y + .215, z + .055), '#15171c', MATE, rot=(-76, 0, 0), bisel=0, seg=12)
    return [(s * x, y + .24, z + .06) for x in xs for s in (1, -1)]


def ejes(p, yd, yt, zd=.24, zt=.27, xd=.62, xt=.64):
    tubo(p, [(-xd, yd, zd), (xd, yd, zd)], .03, '#7d8595', ACERO, n=1)
    tubo(p, [(-xt, yt, zt), (xt, yt, zt)], .035, '#7d8595', ACERO, n=1)


def paragolpe(p, y, z=.2, ancho=.5, r=.035, col='#cfd5e0', adelante=True):
    s = -1 if adelante else 1
    tubo(p, [(-ancho, y - s * .16, z), (-ancho, y, z), (0, y + s * .06, z), (ancho, y, z), (ancho, y - s * .16, z)], r, col, CROMO, seg=10, n=4)


def farol(p, x, y, z, r=.075, col='#fff6cf'):
    for s in (1, -1):
        cil(p, r * 1.2, .06, (s * x, y, z), '#c8cedb', CROMO, rot=(90, 0, 0), bisel=.012, seg=14)
        bola(p, (r, r * .5, r), (s * x, y - .03, z), col, BRILLO, seg=12, an=8)


# ---------------------------------------------------------------- clásico
def clasico():
    p = Pieza('clasico')
    loft(p, [(-.98, 0, .20, .30, .05, 4), (-.6, 0, .18, .40, .06, 5), (.0, 0, .17, .42, .06, 5), (.8, 0, .19, .42, .07, 5), (.92, 0, .22, .38, .06, 4)], '#2a2e38', PLAST, seg=20)
    # trompa gordita con franja
    fr = lambda c, n: '#ffffff' if abs(c.x) < .085 and n.z > .1 else None
    loft(p, [(-1.14, 0, .28, .10, .05, 2.2), (-1.08, 0, .30, .26, .12, 2.6), (-.86, 0, .36, .37, .18, 3), (-.62, 0, .42, .36, .20, 3), (-.44, 0, .47, .28, .17, 3)], '#ffffff', PINTURA, seg=28, pintar=fr)
    # pontones
    q = Pieza('q')
    loft(q, [(-.42, .50, .26, .07, .07, 3), (-.30, .54, .29, .14, .13, 3.4), (.05, .55, .31, .17, .16, 3.6), (.34, .54, .31, .15, .15, 3.4), (.46, .52, .30, .08, .10, 3)], '#ffffff', PINTURA, seg=18)
    loft(q, [(-.30, .705, .30, .012, .035, 3), (.0, .728, .32, .012, .04, 3), (.34, .70, .31, .012, .035, 3)], '#ffffff', PLAST, seg=10)
    p.juntar(q); p.espejo(q)
    asiento(p); volante(p); motor(p); es = escapes(p); ejes(p, -.66, .66)
    paragolpe(p, -1.16, .20, .34); paragolpe(p, .98, .24, .42, adelante=False)
    farol(p, .25, -1.03, .37, .065)
    placa(p, [(-.15, -.10), (.15, -.10), (.17, .08), (0, .13), (-.17, .08)], .02, (0, -.80, .60), '#ffffff', BRILLO, rot=(-28, 0, 0), bisel=.006)
    return p, dict(ruedas=[(.62, -.66, .24, .24, .20), (.66, .66, .28, .28, .27)], asiento=ASIENTO, volante=VOLANTE, escapes=es)


# ---------------------------------------------------------------- choripán
def choripan():
    p = Pieza('choripan')
    rnd = random.Random(4)
    pan = lambda c, n: ('#f6dfae' if n.z > .55 and abs(c.x) < .44 else '#e8b260' if c.z < .16 else None)
    # pan francés: la mitad de abajo hace de chasis, con la miga a la vista
    loft(p, [(-1.18, 0, .30, .10, .08, 2), (-1.08, 0, .29, .32, .17, 2.4), (-.7, 0, .28, .50, .20, 2.8), (0, 0, .27, .55, .20, 3), (.65, 0, .28, .52, .20, 2.8), (.95, 0, .30, .34, .17, 2.4), (1.06, 0, .32, .12, .09, 2)], '#c98435', (0, 0, .6), seg=26, pintar=pan)
    # tapa del pan, abierta hacia atrás como alerón
    corteza = lambda c, n: '#f3d9a2' if n.y < -.55 else '#a9652a' if int((c.x + 9) * 7) % 3 == 0 and n.z > .3 else None
    loft(p, [(-.50, 0, .98, .10, .07, 2), (-.36, 0, .98, .24, .115, 2.4), (0, 0, 1.0, .28, .13, 2.6), (.36, 0, .98, .24, .115, 2.4), (.50, 0, .98, .10, .07, 2)], '#c07a30', (0, 0, .6), seg=20, eje='x', tf=T((0, .98, 0), (0, 0, 0)), pintar=corteza)
    for s in (1, -1):
        tubo(p, [(s * .26, .78, .42), (s * .27, .92, .66), (s * .26, .98, .90)], .03, '#d9dee8', CROMO, n=3)
    # el chorizo: sale por la trompa y sigue a los costados del piloto
    ch = lambda c, n: ('#8c2c18' if rnd.random() < .02 else '#bb4726' if rnd.random() < .02 else None)
    tubo(p, [(0, -1.36, .47), (0, -1.12, .52), (0, -.80, .53), (0, -.50, .52)], lambda t: .155 * min(1, .35 + 5.5 * t, .35 + 5.5 * (1 - t) + .4), '#a5361d', (0, 0, .35), seg=16, n=8, pintar=ch)
    tubo(p, [(0, -1.44, .46), (0, -1.36, .47)], .03, '#8c2c18', (0, 0, .4), n=1)
    for s in (1, -1):
        tubo(p, [(s * .37, -.52, .49), (s * .41, -.1, .51), (s * .40, .36, .50), (s * .32, .68, .48)], lambda t: .115 * min(1, .4 + 5 * t, .4 + 5 * (1 - t)), '#a5361d', (0, 0, .35), seg=14, n=8, pintar=ch)
    # lechuga, tomate y chimichurri
    for k in range(26):
        t = k / 25; y = -1.0 + t * 1.75
        for s in (1, -1):
            bola(p, (.09, .08, .025), (s * (.40 + .07 * math.sin(k * 2.1) + .08 * math.sin(math.pi * t)), y, .455 + .02 * math.sin(k * 1.7)), '#4fae3a' if k % 3 else '#7bd04f', PLAST, rot=(18 * math.sin(k * 3.1), 24 * s, k * 40), seg=8, an=5)
    for s, y in ((1, -.78), (-1, -.62), (1, .6), (-1, .7)):
        cil(p, .13, .03, (s * .33, y, .485), '#e23b2e', BRILLO, rot=(0, s * 14, 0), bisel=.01, seg=16)
    for k in range(34):
        a = rnd.random() * 6.28; y = -1.2 + rnd.random() * .7
        bola(p, (.018, .018, .01), (math.sin(a) * .06 * rnd.random(), y, .665 + rnd.random() * .01), '#3f8f2c' if k % 3 else '#ffd84d', PLAST, seg=6, an=4)
    # palito con aceituna: antena
    tubo(p, [(-.42, .62, .45), (-.44, .66, 1.25)], .012, '#e8c98a', MATE, seg=6, n=1)
    bola(p, (.055, .055, .065), (-.44, .66, 1.27), '#8fb02d', BRILLO, seg=12, an=8); bola(p, (.02, .02, .02), (-.44, .655, 1.335), '#e23b2e', BRILLO, seg=8, an=6)
    asiento(p, '#6d3a1c', z=.33); volante(p); ejes(p, -.68, .66)
    es = escapes(p, (.2,), .86, .30, .055)
    return p, dict(ruedas=[(.63, -.68, .25, .25, .21), (.66, .66, .28, .28, .26)], asiento=ASIENTO, volante=VOLANTE, escapes=es)


# ---------------------------------------------------------------- colectivo
def colectivo():
    p = Pieza('colectivo')
    def filete(c, n):
        if abs(n.x) > .5 or n.y < -.5 or n.y > .5:
            if .40 < c.z < .47: return '#ffd23f'
            if c.z < .30: return '#1d2130'
        return None
    # carrocería redonda de colectivo viejo, recortada para que se vea el piloto
    loft(p, [(-1.10, 0, .43, .36, .20, 4), (-1.02, 0, .44, .46, .26, 5), (-.72, 0, .45, .50, .28, 6), (-.50, 0, .45, .50, .28, 7)], '#ffffff', PINTURA, seg=28, pintar=filete)
    q = Pieza('q')
    loft(q, [(-.52, .47, .42, .045, .25, 4), (0, .49, .42, .055, .25, 5), (.6, .48, .42, .05, .25, 5), (.98, .44, .42, .045, .24, 4)], '#ffffff', PINTURA, seg=18, pintar=filete)
    # adornos de filete porteño: firuletes dorados y flores
    for k, y in enumerate((-.32, .06, .44, .78)):
        x = .555
        tubo(q, [(x, y - .13, .55), (x + .006, y - .05, .60), (x + .006, y + .02, .54), (x, y - .03, .51), (x + .004, y + .08, .55), (x, y + .13, .60)], .012, '#ffd23f', BRILLO, seg=6, n=4)
        bola(q, (.02, .035, .035), (x - .003, y + .02, .60), '#ff5a7a' if k % 2 else '#ffffff', BRILLO, seg=8, an=6)
    p.juntar(q); p.espejo(q)
    loft(p, [(-1.0, 0, .20, .40, .05, 5), (0, 0, .18, .46, .05, 6), (.95, 0, .20, .42, .06, 5)], '#23262f', PLAST, seg=16)
    # parte de atrás con techito, luneta y cartel de recorrido
    loft(p, [(.90, 0, .52, .47, .32, 5), (.98, 0, .55, .46, .36, 5), (1.04, 0, .52, .40, .28, 4)], '#ffffff', PINTURA, seg=24, pintar=filete)
    for s in (1, -1):
        tubo(p, [(s * .42, .95, .80), (s * .42, .92, 1.20), (s * .41, .70, 1.72)], .03, '#ffffff', PINTURA2, n=3)
        tubo(p, [(s * .42, -.54, .66), (s * .42, -.50, 1.1), (s * .41, -.36, 1.72)], .026, '#ffffff', PINTURA2, n=3)
    loft(p, [(-.60, 0, 1.76, .36, .03, 4), (-.48, 0, 1.79, .47, .055, 5), (.2, 0, 1.81, .49, .065, 6), (.76, 0, 1.79, .47, .055, 5), (.88, 0, 1.76, .36, .03, 4)], '#ffffff', PINTURA, seg=26)
    caja(p, (.62, .07, .17), (0, -.56, 1.90), '#15171f', PLAST, bisel=.025)
    # "60"
    for x, forma in ((-.09, ((0, .05, .1, .02), (-.05, .0, .02, .12), (0, 0, .1, .02), (.05, -.025, .02, .05), (0, -.05, .1, .02))), (.09, ((0, .05, .1, .02), (-.05, 0, .02, .12), (.05, 0, .02, .12), (0, -.05, .1, .02)))):
        for dx, dz, a, b in forma:
            caja(p, (a, .012, b), (x + dx, -.60, 1.90 + dz), '#ffc93c', BRILLO, bisel=0)
    # trompa: parrilla, faroles, espejos
    caja(p, (.44, .05, .16), (0, -1.12, .40), '#cfd5e0', CROMO, bisel=.03)
    for k in range(5):
        caja(p, (.38, .02, .012), (0, -1.15, .345 + k * .028), '#3b4150', ACERO, bisel=0)
    farol(p, .335, -1.08, .42, .08)
    for s in (1, -1):
        tubo(p, [(s * .46, -.66, .66), (s * .60, -.74, .78), (s * .60, -.74, .90)], .014, '#cfd5e0', CROMO, seg=6)
        loft(p, [(-.755, s * .60, .94, .05, .085, 3), (-.72, s * .60, .94, .05, .085, 3)], '#cfd5e0', CROMO, seg=12, n=1)
    asiento(p, '#7a2230'); volante(p); ejes(p, -.70, .62)
    paragolpe(p, -1.20, .20, .42, .04)
    es = escapes(p, (.26,), .92, .26, .05)
    return p, dict(ruedas=[(.60, -.70, .25, .25, .19), (.60, .62, .27, .27, .23)], asiento=ASIENTO, volante=VOLANTE, escapes=es)


# ---------------------------------------------------------------- mate
def mate():
    p = Pieza('mate')
    cuero = lambda c, n: '#5a2f1a' if abs((math.atan2(c.x, (c.y - .20) / 1.12) * 4 / math.pi + .5) % 1 - .5) < .08 else None
    # la calabaza: el piloto va sentado adentro
    torno(p, [(0, .10), (.30, .12), (.50, .22), (.60, .38), (.60, .54), (.52, .68), (.46, .745), (.44, .73), (.47, .62), (.50, .5), (.46, .34), (.3, .26), (0, .25)], (0, .20, 0), '#8a4b25', (0, 0, .4), seg=36, pintar=cuero, esc=(1, 1.12, 1))
    # virola de alpaca con cincelado
    torno(p, [(.47, .70), (.505, .72), (.515, .76), (.49, .79), (.455, .78), (.45, .73)], (0, .20, 0), '#e8ecf4', CROMO, seg=36, esc=(1, 1.12, 1))
    for k in range(24):
        a = 2 * math.pi * k / 24
        bola(p, (.022, .022, .022), (math.cos(a) * .515, .20 + math.sin(a) * .577, .745), '#cfd5e0', CROMO, seg=6, an=4)
    # yerba asomando adelante
    rnd = random.Random(2)
    for k in range(60):
        a = -math.pi / 2 + (rnd.random() - .5) * 2.0; r = .26 + rnd.random() * .16
        bola(p, (.04, .04, .02), (math.cos(a) * r, .20 + math.sin(a) * r * 1.12, .66 + rnd.random() * .05), ('#7ea33c', '#9cbf4e', '#5f8a2e')[k % 3], MATE, rot=(rnd.random() * 90, rnd.random() * 90, 0), seg=6, an=4)
    # bombilla: caño de escape cromado que sale por atrás
    tubo(p, [(.20, .62, .45), (.24, .74, .85), (.28, .92, 1.25), (.30, 1.16, 1.42)], .035, '#e8ecf4', CROMO, seg=12)
    bola(p, (.06, .06, .05), (.255, .81, 1.02), '#ffd23f', CROMO, seg=12, an=8)
    # chasis de caños y trompa
    for s in (1, -1):
        tubo(p, [(s * .34, .92, .22), (s * .42, .3, .17), (s * .40, -.4, .18), (s * .26, -1.0, .24)], .045, '#ffffff', PINTURA, seg=10)
    loft(p, [(-1.12, 0, .27, .10, .06, 2.4), (-1.02, 0, .29, .28, .12, 3), (-.74, 0, .34, .36, .16, 3), (-.48, 0, .40, .30, .15, 3)], '#ffffff', PINTURA, seg=24, pintar=lambda c, n: '#ffffff' if abs(abs(c.x) - .15) < .035 and n.z > 0 else None)
    farol(p, .17, -1.03, .36, .07)
    # termo atrás
    cil(p, .125, .46, (-.22, .92, .62), '#ffffff', PINTURA, bisel=.03, seg=18); cil(p, .08, .10, (-.22, .92, .89), '#cfd5e0', CROMO, bisel=.02, seg=16); cil(p, .13, .05, (-.22, .92, .44), '#2b2f3a', PLAST, bisel=.01, seg=18)
    tubo(p, [(-.35, .92, .76), (-.43, .92, .72), (-.43, .92, .54), (-.35, .92, .50)], .018, '#2b2f3a', PLAST)
    volante(p); ejes(p, -.68, .68)
    paragolpe(p, -1.14, .19, .32)
    es = escapes(p, (.2,), .90, .26, .055)
    return p, dict(ruedas=[(.60, -.68, .24, .24, .19), (.68, .68, .30, .30, .27)], asiento=ASIENTO, volante=VOLANTE, escapes=es)


# ---------------------------------------------------------------- buggy
def buggy():
    p = Pieza('buggy')
    loft(p, [(-1.0, 0, .32, .26, .05, 4), (-.5, 0, .27, .38, .06, 5), (.3, 0, .26, .40, .06, 5), (.9, 0, .32, .34, .07, 4)], '#2b2f3a', PLAST, seg=16)
    loft(p, [(-1.10, 0, .42, .16, .05, 3), (-1.0, 0, .45, .27, .10, 3), (-.72, 0, .50, .33, .13, 3.4), (-.46, 0, .54, .30, .13, 3.4)], '#ffffff', PINTURA, seg=24, pintar=lambda c, n: '#20242e' if n.z > .6 and abs(c.x) < .18 and -.95 < c.y < -.56 else None)
    r, col = .036, '#ffffff'
    q = Pieza('q')
    for pts in ([(.32, -.95, .36), (.42, -.45, .32), (.44, .2, .30), (.38, .86, .36)], [(.34, -.52, .58), (.44, -.30, .60), (.46, .3, .58), (.40, .84, .60)],
                [(.42, -.44, .59), (.38, -.18, 1.20), (.34, .12, 1.66), (.34, .52, 1.66), (.38, .80, 1.10), (.38, .90, .56)], [(.44, .2, .30), (.45, .24, .58)], [(.42, -.45, .32), (.43, -.42, .58)], [(.38, .86, .36), (.40, .84, .60)]):
        tubo(q, pts, r, col, PINTURA, seg=10, n=4)
    # guardabarros
    for y, x, a in ((-.70, .66, .34), (.66, .70, .40)):
        loft(q, [(-.60, 0, .0, .13, .016, 3), (-.35, 0, .18, .15, .02, 3), (0, 0, .25, .155, .02, 3), (.35, 0, .18, .15, .02, 3), (.60, 0, .0, .13, .016, 3)], '#20242e', PLAST, seg=12, tf=T((x, y, a + .17), (0, 0, 0), (1, .62, 1)))
    # amortiguadores
    for y0, y1, z0 in ((-.60, -.68, .34), (.62, .66, .38)):
        tubo(q, [(.36, y0, .60), (.56, y1, z0)], .03, '#ffd23f', BRILLO, seg=8, n=1); 
        for k in range(5): toro(q, .042, .011, (.36 + .2 * (k + .6) / 6, y0 + (y1 - y0) * (k + .6) / 6, .60 + (z0 - .60) * (k + .6) / 6), '#e8ecf4', CROMO, rot=(0, 38, 0), seg=10, an=5)
    p.juntar(q); p.espejo(q)
    tubo(p, [(-.34, .12, 1.66), (.34, .12, 1.66)], r, col, PINTURA, n=1); tubo(p, [(-.34, .52, 1.66), (.34, .52, 1.66)], r, col, PINTURA, n=1); tubo(p, [(-.39, .80, 1.1), (.39, .80, 1.1)], r, col, PINTURA, n=1)
    caja(p, (.60, .46, .025), (0, .32, 1.70), '#20242e', PLAST, bisel=.01)
    for x in (-.24, -.08, .08, .24):
        cil(p, .065, .06, (x, .08, 1.77), '#cfd5e0', CROMO, rot=(90, 0, 0), bisel=.012, seg=12); bola(p, (.052, .02, .052), (x, .05, 1.77), '#fff3b0', BRILLO, seg=10, an=6)
    farol(p, .20, -1.04, .49, .06)
    # rueda de auxilio
    toro(p, .19, .085, (0, 1.02, .78), '#1b1d23', GOMA, rot=(78, 0, 0), seg=22, an=10); cil(p, .13, .06, (0, 1.02, .78), '#cfd5e0', CROMO, rot=(78, 0, 0), bisel=.015, seg=14)
    asiento(p, '#3c4252', z=.33); volante(p); motor(p, .80, .44); ejes(p, -.70, .66, .34, .40, .66, .70)
    paragolpe(p, -1.16, .34, .30, .038, '#3b4150')
    es = escapes(p, (.22,), .92, .40, .05)
    return p, dict(ruedas=[(.68, -.70, .34, .34, .24), (.72, .66, .40, .40, .30)], asiento=ASIENTO, volante=VOLANTE, escapes=es)


# ---------------------------------------------------------------- fórmula
def formula():
    p = Pieza('formula')
    franja = lambda c, n: '#ffffff' if (abs(c.x) < .045 and n.z > .2) else '#1d2130' if n.z < -.5 else None
    loft(p, [(-1.42, 0, .24, .05, .035, 2.4), (-1.30, 0, .26, .10, .06, 2.6), (-.95, 0, .33, .16, .11, 3), (-.58, 0, .42, .24, .17, 3.4), (-.42, 0, .45, .27, .18, 3.6)], '#ffffff', PINTURA, seg=24, pintar=franja)
    loft(p, [(-.6, 0, .17, .36, .035, 6), (0, 0, .15, .46, .035, 6), (.8, 0, .17, .42, .04, 6), (.95, 0, .20, .36, .03, 5)], '#23262f', PLAST, seg=16)
    q = Pieza('q')
    loft(q, [(-.34, .44, .30, .09, .10, 4), (-.26, .47, .31, .15, .135, 4), (.1, .48, .31, .17, .14, 4), (.5, .43, .30, .13, .115, 4), (.84, .30, .28, .05, .07, 3)], '#ffffff', PINTURA, seg=20, pintar=lambda c, n: '#15171f' if n.y < -.75 else '#ffffff' if .30 < c.z < .345 and n.x > .4 else None)
    # suspensión
    for a, b in (((.14, -.90, .36), (.60, -.78, .26)), ((.18, -.62, .36), (.60, -.74, .26)), ((.14, -.86, .27), (.60, -.76, .20)), ((.22, .52, .36), (.62, .64, .30)), ((.20, .80, .34), (.62, .70, .30))):
        tubo(q, [a, b], .016, '#3b4150', ACERO, seg=6, n=1)
    p.juntar(q); p.espejo(q)
    # toma de aire detrás de la cabeza y cubremotor en aleta
    loft(p, [(.62, 0, .74, .10, .28, 3), (.80, 0, .62, .10, .26, 3), (1.02, 0, .42, .05, .12, 2.6)], '#ffffff', PINTURA, seg=18, pintar=franja)
    # alerones
    loft(p, [(-1.44, 0, .17, .60, .012, 6), (-1.34, 0, .185, .62, .02, 6), (-1.20, 0, .20, .60, .012, 6)], '#ffffff', PINTURA, seg=16, n=2)
    for s in (1, -1):
        placa(p, [(-.14, -.05), (.14, -.05), (.14, .10), (-.05, .10)], .025, (s * .61, -1.32, .20), '#ffffff', PINTURA2, rot=(0, 0, 90), bisel=.008)
        placa(p, [(-.17, -.20), (.15, -.20), (.17, .16), (-.12, .16)], .028, (s * .47, 1.04, .82), '#ffffff', PINTURA2, rot=(0, 0, 90), bisel=.01)
        tubo(p, [(s * .13, .92, .40), (s * .15, 1.02, .80)], .022, '#3b4150', ACERO, n=1)
    loft(p, [(.92, 0, .86, .46, .014, 6), (1.02, 0, .89, .46, .026, 6), (1.16, 0, .95, .46, .012, 6)], '#ffffff', PINTURA, seg=16, n=2)
    asiento(p, '#20242e'); volante(p); ejes(p, -.76, .66, .24, .29, .6, .62)
    es = escapes(p, (.10,), .90, .30, .05)
    return p, dict(ruedas=[(.66, -.76, .24, .24, .24), (.68, .66, .29, .29, .32)], asiento=ASIENTO, volante=VOLANTE, escapes=es)


def rueda():
    """Una sola rueda (radio 1, ancho 1) para todos: el juego la estira. La llanta se tiñe con el segundo color."""
    p = Pieza('rueda')
    perfil = [(.60, -.40), (.80, -.47), (.92, -.42), (.985, -.30), (1, -.15), (.965, -.13), (.965, -.10), (1, -.08), (1, .08), (.965, .10), (.965, .13), (1, .15), (.985, .30), (.92, .42), (.80, .47), (.60, .40)]
    torno(p, perfil, (0, 0, 0), '#23252b', GOMA, rot=(0, 90, 0), seg=26, pintar=lambda c, n: '#e9ecf2' if abs(c.x) > .435 and .78 < math.hypot(c.z, c.y) < .90 else None)
    for s in (1, -1):
        torno(p, [(.62, .40 * s), (.58, .43 * s), (.52, .36 * s), (.30, .30 * s), (0, .34 * s)][::s], (0, 0, 0), '#ffffff', (1, .5, .3), rot=(0, 90, 0), seg=20)
        cil(p, .13, .12, (s * .37, 0, 0), '#e8ecf4', CROMO, rot=(0, 90, 0), bisel=.03, seg=10)
        for k in range(5):
            a = 2 * math.pi * k / 5
            caja(p, (.10, .40, .15), (s * .36, math.cos(a) * .32, math.sin(a) * .32), '#ffffff', (1, .4, .3), rot=(math.degrees(a), 0, 0), bisel=.03, seg=1)
    return p


def volante_pieza():
    p = Pieza('volante')
    tf = T((0, 0, 0), (-62, 0, 0))
    q = Pieza('q'); toro(q, .165, .024, (0, 0, 0), '#20242e', GOMA, seg=20, an=8)
    for a in (0, 120, 240):
        tubo(q, [(0, 0, 0), (.16 * math.cos(math.radians(a - 90)), .16 * math.sin(math.radians(a - 90)), 0)], .016, '#cfd5e0', CROMO, seg=6, n=1)
    cil(q, .05, .04, (0, 0, .01), '#ffd23f', BRILLO, bisel=.012, seg=12)
    p.juntar(q, tf)
    return p


KARTS = dict(clasico=clasico, choripan=choripan, colectivo=colectivo, mate=mate, buggy=buggy, formula=formula)
