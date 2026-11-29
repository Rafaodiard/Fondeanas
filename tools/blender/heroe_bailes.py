# Bailes del héroe que se compran en la tienda (animaciones_bailes.glb). Todos originales, hechos por código.
# Requiere heroe_anim.py y heroe_clips.py ejecutados antes en el mismo espacio de nombres (Pose, reposo, grabar,
# Claves, columna, pierna, brazo, desde_hombro, rot_mano...). El esqueleto se trae del juego con heroe_importar.py.
#
# Cada baile es una tabla de claves por cuadro (24 cuadros por segundo, como el resto) que lee pose_libre():
#   c    cadera (x, y, z) en metros (X izquierda, -Y adelante, Z arriba)
#   h    cadera (giro, ladeo, inclinación) en grados
#   gy   giro de todo el cuerpo (grados; el Trompo da la vuelta entera)
#   col  columna (giro, inclinación, ladeo) y cab cabeza (inclinación, giro, ladeo)
#   pL/pR  tobillo (afuera, adelante, alto): "afuera" es positivo hacia el lado de ese pie; alto 0 = pie en el piso
#   fL/fR  pie (punta: + talón arriba / - punta arriba, giro hacia afuera, dedos)
#   mL/mR  muñeca desde el hombro (afuera, adelante, alto), en los ejes del pecho
#   oL/oR  hacia dónde apunta el codo (afuera, atrás, alto), en los ejes del pecho
#   rL/rR  mano: (nudillos, dorso), dos vectores en los ejes del pecho (afuera positivo); sin esto sigue al antebrazo
#   dL/dR  dedos (cerrar, pulgar, índice, meñique)
#   sh   hombros (izquierdo, derecho): cuánto sube cada clavícula
# Los bailes vuelven al cuadro 0 al terminar (se repiten) y arrancan y terminan cerca de la pose de reposo.
import bpy, math, os
from mathutils import Vector, Matrix

FPS_BAILE = 24
POR_DEFECTO = dict(
    c=(0.0, 0.0, -0.03), h=(0.0, 0.0, 0.0), gy=0.0, col=(0.0, 0.0, 0.0), cab=(0.0, 0.0, 0.0),
    pL=(0.12, 0.0, 0.0), pR=(0.12, 0.0, 0.0), fL=(0.0, 0.0, 0.0), fR=(0.0, 0.0, 0.0),
    mL=(0.08, -0.08, -0.51), mR=(0.08, -0.08, -0.51), oL=(0.45, 0.85, 0.0), oR=(0.45, 0.85, 0.0),
    dL=(20.0, 12.0, None), dR=(20.0, 12.0, None), sh=(0.0, 0.0), kL=(0.15, -1.0, 0.0), kR=(0.15, -1.0, 0.0),
)


def _mx(v, s):
    # vector con la X "hacia afuera" de ese lado pasado a los ejes del personaje
    return V(v[0] * s, v[1], v[2])


def pie_girado(p, l, pitch=0.0, toe=0.0, yaw=0.0):
    # como Pose.pie pero el giro va primero: con el cuerpo dado vuelta (Trompo) la punta se levanta sobre el eje del pie
    f = 'Foot.' + l
    R = GIRO(yaw) @ INCL(pitch) @ p.rest_world(f)
    p._set_world_rot(f, R)
    p.fk()
    t = 'Toe.' + l
    p._set_world_rot(t, GIRO(yaw) @ INCL(pitch + toe) @ p.rest_world(t))
    p.fk()


def tobillo_girado(l, Ap, pitch, yaw):
    # dónde va el tobillo para que el pie gire sobre el talón (pitch < 0) o la bola (pitch > 0) sin moverse del piso
    A0 = base()['A'][l]
    c = contacto(l, 'talon' if pitch < 0 else 'bola')
    Rz = GIRO(yaw)
    R = Rz @ INCL(pitch)
    piv = Vector(Ap) + Rz @ (c - A0)
    return piv - R @ (c - A0)


def pose_libre(k):
    q = dict(POR_DEFECTO)
    q.update({a: b for a, b in k.items() if b is not None})
    p = reposo()
    gy = q['gy']
    Rg = GIRO(gy)
    p.mover_cadera(Rg @ V(*q['c']))
    hg, hl, hi = q['h']
    p.orientar('Hips', Rg @ GIRO(hg) @ LADEO(hl) @ INCL(hi))
    cg, ci, cl = q['col']
    ca, cgi, cla = q['cab']
    acc = 0.0
    for n, f in zip(('Spine', 'Spine1', 'Spine2'), (0.25, 0.35, 0.4)):
        acc += f
        p.orientar(n, Rg @ GIRO(lerp(hg, cg, acc)) @ LADEO(lerp(hl, cl, acc)) @ INCL(lerp(hi, ci, acc)))
    p.orientar('Neck', Rg @ GIRO(lerp(cg, cgi, 0.5)) @ LADEO(lerp(cl, cla, 0.5)) @ INCL(lerp(ci, ca, 0.5)))
    p.orientar('Head', Rg @ GIRO(cgi) @ LADEO(cla) @ INCL(ca))
    for l, sh in zip('LR', q['sh']):
        if sh:
            hombro(p, l, sh)
    # piernas
    for l in 'LR':
        s = S(l)
        x, y, z = q['p' + l]
        pitch, yaw, toe = q['f' + l]
        A0 = base()['A'][l]
        yaw_m = gy + s * yaw
        Ap = Rg @ V(s * x, A0.y + y, A0.z + max(0.0, z))
        if z <= 0.002:
            A = tobillo_girado(l, Ap, pitch, yaw_m)
        else:
            A = Ap
        pierna(p, l, A, polo=Rg @ _mx(q['k' + l], s), pie=False)
        pie_girado(p, l, pitch, toe if z > 0.002 else toe - max(0.0, pitch) * 0.95, yaw_m)
    # brazos
    D3 = p.delta('Spine2').to_3x3()
    for l in 'LR':
        s = S(l)
        W = desde_hombro(p, l, _mx(q['m' + l], s))
        brazo(p, l, W, D3 @ _mx(q['o' + l], s))
        r = q.get('r' + l)
        if r:
            nud, dor = r[:3], r[3:]
            mano(p, l, D3 @ rot_mano(_mx(nud, s), _mx(dor, s)), reparto=0.5)
        d = tuple(q['d' + l]) + (None, None)
        p.dedos(l, d[0], d[1], indice=d[2], menique=d[3])
    return p


def _plano(v):
    # Claves interpola números o listas de números: la mano (dos vectores) va en 6 números y el índice sin dar es
    # igual al resto de los dedos
    out = {}
    for a, b in v.items():
        if a in ('rL', 'rR'):
            b = tuple(b[0]) + tuple(b[1])
        elif a in ('dL', 'dR'):
            b = tuple(b) + (None,) * (4 - len(b))
            b = (b[0], b[1], b[0] if b[2] is None else b[2], b[0] if b[3] is None else b[3])
        out[a] = b
    return out


class Baile:
    # T cuadros, tabla de claves {cuadro: dict}. extra(f, k) puede tocar las claves calculadas antes de armar la pose.
    def __init__(self, T, tabla, extra=None):
        self.T = T
        self.claves = Claves({f: _plano(v) for f, v in tabla.items()}, periodo=T)
        self.extra = extra

    def __call__(self, f):
        k = self.claves(f)
        if self.extra:
            self.extra(f, k)
        return pose_libre(k)


def repetir(tabla, cada, veces):
    # copia las claves de un tramo 'veces' veces, corridas 'cada' cuadros
    out = {}
    for i in range(veces):
        for f, v in tabla.items():
            out[f + i * cada] = dict(v)
    return out


def juntar(*tablas):
    # une tablas: las claves del mismo cuadro se mezclan
    out = {}
    for t in tablas:
        for f, v in t.items():
            out.setdefault(f, {}).update(v)
    return out


# ---------------------------------------------------------------------------
# PALMAS (Común): paso al costado y cierre, aplaudiendo adelante del pecho y después arriba de la cabeza.
# 120 bpm: un tiempo = 12 cuadros. Las piernas repiten cada 4 tiempos; el clip son 8 (aplausos adelante y arriba).
_ABRE = 0.24
PALMAS_PIERNAS = {
    0: dict(c=(-0.10, 0.0, -0.085), pR=(_ABRE, 0, 0), fR=(0, 6, 0), pL=(_ABRE, 0, 0), fL=(0, 6, 0), h=(-4, 3, 2), col=(-6, 3, -3)),
    6: dict(c=(-0.12, 0.0, -0.045), pL=(0.11, -0.02, 0.07), fL=(10, 0, 0)),
    12: dict(c=(-0.13, 0.0, -0.085), pL=(-0.02, -0.03, 0.0), fL=(28, 0, 0), h=(-8, 4, 2), col=(-12, 4, -4)),
    18: dict(c=(-0.02, 0.0, -0.045), pL=(0.12, -0.02, 0.07), fL=(10, 6, 0), fR=(12, 6, 0)),
    24: dict(c=(0.10, 0.0, -0.085), pL=(_ABRE, 0, 0), fL=(0, 6, 0), fR=(0, 6, 0), h=(4, -3, 2), col=(6, -3, -3)),
    30: dict(c=(0.12, 0.0, -0.045), pR=(0.11, -0.02, 0.07), fR=(10, 0, 0)),
    36: dict(c=(0.13, 0.0, -0.085), pR=(-0.02, -0.03, 0.0), fR=(28, 0, 0), h=(8, -4, 2), col=(12, -4, -4)),
    42: dict(c=(0.02, 0.0, -0.045), pR=(0.12, -0.02, 0.07), fR=(10, 6, 0), fL=(12, 6, 0)),
}
# las manos: palmas enfrentadas; en cada tiempo se juntan
_NUD_ADEL = (0.0, -0.55, 0.83)
_DOR_AFUERA = (1.0, 0.0, 0.0)
_PALMA = ((0.0, -0.55, 0.83), (1.0, 0.0, 0.0))
_PALMA_ARRIBA = ((0.0, -0.1, 1.0), (1.0, 0.0, 0.0))
PALMAS_MANOS = {}
for _b in range(8):
    f = _b * 12
    arriba = _b >= 4
    if arriba:
        junta = dict(mL=(-0.155, -0.10, 0.47), mR=(-0.155, -0.10, 0.47), rL=_PALMA_ARRIBA, rR=_PALMA_ARRIBA,
                     oL=(1.0, 0.2, -0.3), oR=(1.0, 0.2, -0.3), sh=(10, 10))
        abre = dict(mL=(0.02, -0.12, 0.44), mR=(0.02, -0.12, 0.44), rL=_PALMA_ARRIBA, rR=_PALMA_ARRIBA,
                    oL=(1.0, 0.2, -0.3), oR=(1.0, 0.2, -0.3), sh=(12, 12))
    else:
        junta = dict(mL=(-0.165, -0.36, -0.07), mR=(-0.165, -0.36, -0.07), rL=_PALMA, rR=_PALMA,
                     oL=(0.9, 0.5, -0.5), oR=(0.9, 0.5, -0.5), sh=(2, 2))
        abre = dict(mL=(0.04, -0.33, -0.05), mR=(0.04, -0.33, -0.05), rL=_PALMA, rR=_PALMA,
                    oL=(0.9, 0.5, -0.5), oR=(0.9, 0.5, -0.5), sh=(4, 4))
    PALMAS_MANOS[f] = dict(junta, dL=(6, 8, None), dR=(6, 8, None), cab=(8, 0, 0))
    PALMAS_MANOS[f + 6] = dict(abre, cab=(-2, 0, 0))
PALMAS = Baile(96, juntar(repetir(PALMAS_PIERNAS, 48, 2), PALMAS_MANOS))


# ---------------------------------------------------------------------------
# ROBOT (Poco común): poses quietas que cambian de golpe (3 cuadros) en cada tiempo, manos planas y la cabeza que
# gira con el pecho como un motor. 120 bpm, 8 tiempos.
_PLANA = ((0.0, -1.0, 0.0), (0.0, 0.0, 1.0))          # nudillos adelante, palma abajo
_PLANA_ARRIBA = ((0.0, 0.0, 1.0), (0.0, 1.0, 0.0))    # nudillos arriba, palma adelante
_ANTEBRAZO = dict(m=(0.02, -0.27, -0.25), o=(0.1, 1.0, -0.2), r=_PLANA)       # codo pegado, antebrazo adelante
_ARCO = dict(m=(0.27, -0.04, 0.24), o=(0.9, 0.0, -1.0), r=_PLANA_ARRIBA)    # brazo al costado, antebrazo arriba
_ESTIRADO = dict(m=(0.02, -0.52, 0.02), o=(0.2, 1.0, -0.5), r=_PLANA)        # brazo estirado adelante
_ABAJO = dict(m=(0.05, -0.03, -0.52), o=(0.4, 1.0, 0.0), r=((0.0, 0.0, -1.0), (1.0, 0.0, 0.0)))


def _brazos(L, R):
    out = {}
    for l, b in (('L', L), ('R', R)):
        out['m' + l] = b['m']
        out['o' + l] = b['o']
        out['r' + l] = b['r']
        out['d' + l] = (0.0, 0.0, None)
    return out


_POSES_ROBOT = [
    # (brazo izq, brazo der, giro del pecho, cabeza (incl, giro, ladeo), cadera z, pie que sube el talón)
    (_ANTEBRAZO, _ANTEBRAZO, 0, (0, 0, 0), -0.04, None),
    (_ARCO, _ANTEBRAZO, 22, (0, 50, 0), -0.04, 'R'),
    (_ANTEBRAZO, _ARCO, -22, (0, -50, 0), -0.04, 'L'),
    (_ARCO, _ARCO, 0, (-6, 0, 0), -0.11, None),
    (_ESTIRADO, _ABAJO, 30, (0, 30, 14), -0.04, 'R'),
    (_ABAJO, _ESTIRADO, -30, (0, -30, -14), -0.04, 'L'),
    (_ESTIRADO, _ESTIRADO, 0, (8, 0, 0), -0.11, None),
    (_ABAJO, _ABAJO, 0, (0, 0, 0), -0.04, None),
]
ROBOT_T = {}
for _i, (bl, br, giro, cab, cz, talon) in enumerate(_POSES_ROBOT):
    f0 = _i * 12
    clave = dict(_brazos(bl, br), col=(giro, 0, 0), h=(giro * 0.25, 0, 0), cab=cab, c=(0.0, 0.0, cz),
                 pL=(0.13, 0.0, 0.0), pR=(0.13, 0.0, 0.0),
                 fL=(14 if talon == 'L' else 0, 4, 0), fR=(14 if talon == 'R' else 0, 4, 0),
                 kL=(0.35, -1.0, 0.0), kR=(0.35, -1.0, 0.0))
    ROBOT_T[f0 + 3] = clave
    ROBOT_T[f0 + 11] = dict(clave)
ROBOT = Baile(96, ROBOT_T)


# ---------------------------------------------------------------------------
# CUMBIA (Poco común): un pie va atrás y vuelve, después el otro; la cadera se hamaca, los hombros se turnan y las
# manos (puños sueltos a la altura de la cintura) van hacia el lado del pie que pisa atrás. 90 bpm: tiempo = 16.
def _cumbia(lado):
    # medio ciclo: el pie 'lado' va atrás y vuelve (32 cuadros)
    s = 1 if lado == 'L' else -1          # hacia qué lado (X) se va la cadera
    o = 'R' if lado == 'L' else 'L'
    hacia = dict(L=(0.24, -0.30, -0.24), R=(-0.10, -0.26, -0.33)) if lado == 'L' else dict(L=(-0.10, -0.26, -0.33), R=(0.24, -0.30, -0.24))
    return {
        0: {'c': (0.0, 0.0, -0.05), 'p' + lado: (0.11, 0.0, 0.0), 'f' + lado: (0, 5, 0), 'p' + o: (0.11, 0.0, 0.0),
            'f' + o: (0, 5, 0), 'h': (0, 0, 2), 'col': (0, 2, 0), 'cab': (4, 0, 0),
            'mL': (0.06, -0.27, -0.30), 'mR': (0.06, -0.27, -0.30), 'sh': (2, 2)},
        8: {'c': (s * 0.02, 0.04, -0.035), 'p' + lado: (0.12, 0.14, 0.06), 'f' + lado: (18, 5, 0)},
        16: {'c': (s * 0.04, 0.08, -0.095), 'p' + lado: (0.14, 0.30, 0.0), 'f' + lado: (34, 10, 0),
             'h': (s * 22, -s * 8, 5), 'col': (-s * 12, 6, s * 5), 'cab': (8, s * 10, -s * 6),
             'm' + o: hacia[o], 'm' + lado: hacia[lado],
             'sh': (14, 0) if lado == 'L' else (0, 14)},
        24: {'c': (s * 0.015, 0.03, -0.035), 'p' + lado: (0.12, 0.10, 0.05), 'f' + lado: (15, 5, 0),
             'h': (s * 4, -s * 2, 2), 'col': (-s * 2, 2, 0), 'cab': (2, 0, 0),
             'mL': (0.06, -0.27, -0.28), 'mR': (0.06, -0.27, -0.28), 'sh': (3, 3)},
    }


_CUMBIA_BRAZOS = dict(oL=(0.8, 0.8, -0.4), oR=(0.8, 0.8, -0.4), dL=(58, 10), dR=(58, 10))
CUMBIA_T = juntar(_cumbia('R'), {f + 32: v for f, v in _cumbia('L').items()}, {0: _CUMBIA_BRAZOS})
CUMBIA = Baile(64, CUMBIA_T)


# ---------------------------------------------------------------------------
# TWIST (Poco común): sobre las bolas de los pies, la cadera gira para un lado y los hombros para el otro, como
# secándose la espalda con una toalla. Baja doblando las rodillas y vuelve a subir. 132 bpm: tiempo = 11 (2 giros).
def _twist():
    t = {}
    for i in range(8):
        f = i * 11
        s = 1 if i % 2 == 0 else -1
        baja = [0.0, 0.03, 0.07, 0.11, 0.13, 0.11, 0.07, 0.03][i]
        t[f] = dict(c=(0.0, -0.02, -0.05 - baja), h=(s * 32, 0, 6 + baja * 40), col=(-s * 10, 8 + baja * 40, 0),
                    cab=(4, -s * 6, s * 3), fL=(26, s * 30, 0), fR=(26, -s * 30, 0),
                    pL=(0.11, 0.0, 0.0), pR=(0.11, 0.0, 0.0),
                    mL=(0.16 + s * 0.05, -0.30 + s * 0.10, -0.24), mR=(0.16 - s * 0.05, -0.30 - s * 0.10, -0.24),
                    kL=(0.25, -1.0, 0.0), kR=(0.25, -1.0, 0.0))
    t[0].update(oL=(0.9, 0.5, -0.5), oR=(0.9, 0.5, -0.5), dL=(62, 10), dR=(62, 10))
    return t


TWIST = Baile(88, _twist())


# ---------------------------------------------------------------------------
# DISCO (Rara): la mano derecha apunta arriba a la derecha y después abajo cruzando hasta la cadera izquierda, la
# cadera empuja para cada lado y la rodilla de atrás se mete. La izquierda en la cintura. 120 bpm: tiempo = 12.
_CINTURA = dict(mL=(0.02, 0.0, -0.42), oL=(1.0, 0.3, 0.1), rL=((-0.2, -0.3, -0.93), (1.0, 0.0, 0.0)), dL=(20, 25))
_ARRIBA_DER = dict(mR=(0.32, -0.16, 0.40), dR=(88, 0, 0), oR=(0.6, 0.6, -0.6),
                   c=(-0.08, 0.0, -0.05), h=(-10, -6, 0), col=(-14, -4, -8), cab=(-16, -22, -8),
                   fL=(22, -12, 0), fR=(0, 8, 0), kL=(-0.3, -1.0, 0.0))
_ABAJO_IZQ = dict(mR=(-0.33, -0.40, -0.30), dR=(88, 0, 0), oR=(0.9, 0.3, -0.2),
                  c=(0.08, 0.0, -0.08), h=(14, 6, 4), col=(18, 8, 8), cab=(18, 24, 6),
                  fL=(0, 8, 0), fR=(22, -12, 0), kL=(0.15, -1.0, 0.0), kR=(-0.3, -1.0, 0.0))
_MEDIO = dict(mR=(0.05, -0.45, 0.04), c=(0.0, 0.0, -0.04), h=(0, 0, 0), col=(0, 0, 0), cab=(0, 0, 0))
DISCO_T = {0: dict(_ARRIBA_DER, **_CINTURA, pL=(0.15, 0, 0), pR=(0.15, 0, 0), kR=(0.15, -1.0, 0.0)),
           5: dict(_ARRIBA_DER), 9: dict(_MEDIO), 12: dict(_ABAJO_IZQ), 17: dict(_ABAJO_IZQ), 21: dict(_MEDIO),
           24: dict(_ARRIBA_DER, kR=(0.15, -1.0, 0.0)), 29: dict(_ARRIBA_DER), 33: dict(_MEDIO), 36: dict(_ABAJO_IZQ),
           41: dict(_ABAJO_IZQ), 45: dict(_MEDIO, kR=(0.15, -1.0, 0.0))}
DISCO = Baile(48, DISCO_T)


# ---------------------------------------------------------------------------
# OLA (Rara): los brazos abiertos y una onda que entra por los dedos de la izquierda, sube por el codo y el hombro,
# cruza el pecho y sale por la derecha; después vuelve. 2 segundos (48 cuadros), la onda tarda 20.
def _campana(x, ancho=0.13):
    return math.exp(-(x / ancho) ** 2)


class Ola:
    T = 48

    def __call__(self, f):
        f = f % self.T
        ida = f < 24
        t = (f if ida else f - 24) / 20.0
        w = -0.15 + 1.3 * t                      # dónde está la onda (0 = dedos izq, 0.5 = pecho, 1 = dedos der)
        if not ida:
            w = 1.0 - w
        b = lambda u: _campana(u - w)
        k = dict(pL=(0.14, 0, 0), pR=(0.14, 0, 0), fL=(0, 6, 0), fR=(0, 6, 0))
        pecho = b(0.5)
        lado = 1 if ida else -1
        k['c'] = (lado * 0.03 * (b(0.62) - b(0.38)), 0.0, -0.05 + 0.025 * pecho)
        k['col'] = (0.0, -7 * pecho, lado * 10 * (b(0.62) - b(0.38)))
        k['cab'] = (-4 * pecho, 35 * (0.5 - min(1.0, max(0.0, w))) * 1.2, 0.0)
        sh = []
        for l, u0 in (('L', 0.0), ('R', 1.0)):
            d = (lambda x: x) if l == 'L' else (lambda x: 1.0 - x)
            mano_b = b(d(0.0))
            mun = b(d(0.12))
            codo = b(d(0.26))
            homb = b(d(0.40))
            # la muñeca sube, el codo sube (la muñeca baja un poco) y el hombro se levanta
            k['m' + l] = (0.47 - 0.08 * codo, -0.10, -0.02 + 0.26 * mun - 0.12 * codo + 0.08 * homb)
            k['o' + l] = (0.2, 0.3 - 0.3 * codo, -1.0 + 2.0 * codo)
            a = math.radians(-12 + 65 * mano_b - 45 * mun)
            k['r' + l] = ((math.cos(a), -0.1, math.sin(a)), (-math.sin(a), 0.0, math.cos(a)))
            k['d' + l] = (6 + 10 * mun, 8)
            sh.append(28 * homb)
        k['sh'] = tuple(sh)
        return pose_libre({a: (_desplano(v) if a in ('rL', 'rR') else v) for a, v in _plano(k).items()})


def _desplano(r):
    return tuple(r)


OLA = Ola()


# ---------------------------------------------------------------------------
# ROCKERO (Épica): guitarra invisible. Piernas abiertas y dobladas, el torso y la cabeza cabecean en cada tiempo, la
# izquierda en el mástil y la derecha rasguea; al final levanta los cuernos. 144 bpm: tiempo = 10, 8 tiempos.
def _rockero():
    t = {}
    for i in range(6):
        f = i * 10
        x = 0.02 * (i % 3)                       # la mano del mástil cambia de traste
        t[f] = dict(col=(-8, 26, 0), cab=(32, -4, 0), c=(0.0, 0.03, -0.15), h=(-10, 0, 10),
                    mL=(0.30 + x, -0.34, -0.14), mR=(-0.10, -0.26, -0.46), sh=(4, 10),
                    fR=(0, 10, 0))
        t[f + 3] = dict(mR=(-0.10, -0.27, -0.34))
        t[f + 5] = dict(col=(-8, 6, 0), cab=(-8, -4, 0), c=(0.0, 0.03, -0.12), h=(-10, 0, 4),
                        mR=(-0.10, -0.26, -0.44), sh=(2, 4), fR=(-18, 10, 0))
        t[f + 8] = dict(mR=(-0.10, -0.27, -0.33))
    # cuernos: la derecha sube, la cabeza mira arriba
    t[60] = dict(col=(-12, 0, 0), cab=(-14, -8, 0), c=(0.0, 0.0, -0.10), h=(-6, 0, 0), mR=(0.18, -0.12, 0.48),
                 oR=(0.9, 0.3, -0.4), dR=(85, 70, 0, 0), sh=(2, 14), fR=(0, 10, 0),
                 mL=(0.22, -0.30, -0.20))
    t[66] = dict(t[60], c=(0.0, 0.0, -0.13), cab=(-4, -8, 0))
    t[72] = dict(t[60])
    t[76] = dict(t[66], mR=(0.18, -0.15, 0.40))
    t[0].update(pL=(0.24, -0.02, 0.0), pR=(0.24, 0.04, 0.0), fL=(0, 14, 0), kL=(0.6, -1.0, 0.0), kR=(0.6, -1.0, 0.0),
                oL=(0.8, 0.6, -0.5), oR=(0.8, 0.8, -0.3), dL=(45, 30), dR=(70, 45, 55))
    for f in range(0, 60, 10):
        t[f].setdefault('dR', (70, 45, 55))
    t[56] = dict(dR=(70, 45, 55))
    return t


ROCKERO = Baile(80, _rockero())


# ---------------------------------------------------------------------------
# MALAMBO (Épica): zapateo criollo. El torso derecho y orgulloso, los brazos sueltos al costado, y los pies golpean
# rápido: talón adelante, planta, cepillado adelante y atrás, rodilla arriba y golpe. 120 bpm: tiempo = 12, cada
# golpe 3 cuadros. Dos compases: el segundo con el otro pie.
def _malambo(a, b):
    # a: pie que trabaja, b: pie de apoyo; 48 cuadros
    s = 1 if a == 'L' else -1
    pa, fa, pb, fb = 'p' + a, 'f' + a, 'p' + b, 'f' + b
    plano = (0.11, 0.0, 0.0)
    t = {
        0: {pa: plano, fa: (0, 6, 0), pb: plano, fb: (0, 6, 0), 'c': (0.0, 0.0, -0.06), 'h': (0, 0, 0)},
        3: {pa: (0.12, -0.05, 0.16), fa: (-10, 6, 0), 'c': (-s * 0.02, 0.0, -0.04), 'h': (s * 6, 0, 0)},
        6: {pa: (0.13, -0.17, 0.0), fa: (-28, 8, 0), 'c': (-s * 0.02, 0.0, -0.075)},
        9: {pa: (0.12, -0.04, 0.09), fa: (-5, 6, 0), 'c': (-s * 0.02, 0.0, -0.04)},
        12: {pa: plano, fa: (0, 6, 0), 'c': (0.0, 0.0, -0.07), 'h': (0, 0, 0)},
        15: {pa: (0.11, -0.10, 0.04), fa: (-8, 6, 0), 'c': (-s * 0.025, 0.0, -0.05)},
        18: {pa: (0.11, -0.26, 0.035), fa: (-18, 6, 0)},
        21: {pa: (0.11, 0.08, 0.05), fa: (12, 6, 0)},
        24: {pa: (0.11, 0.20, 0.03), fa: (30, 6, 0), 'h': (s * 8, 0, 2)},
        27: {pa: (0.11, -0.04, 0.32), fa: (-8, 6, 0), 'c': (-s * 0.03, 0.0, -0.035), 'h': (s * 4, 0, 0)},
        30: {pa: plano, fa: (0, 6, 0), 'c': (0.0, 0.0, -0.08)},
        33: {pb: (0.11, 0.02, 0.07), fb: (5, 6, 0), 'c': (s * 0.02, 0.0, -0.05)},
        36: {pb: plano, fb: (0, 6, 0), 'c': (0.0, 0.0, -0.08)},
        39: {pa: (0.06, -0.06, 0.09), fa: (10, -10, 0), 'c': (-s * 0.02, 0.0, -0.05)},
        42: {pa: (0.0, -0.10, 0.0), fa: (35, -14, 0), 'c': (-s * 0.025, 0.0, -0.07)},
        45: {pa: (0.07, -0.03, 0.09), fa: (10, 0, 0), 'c': (-s * 0.01, 0.0, -0.045)},
    }
    # los brazos reaccionan apenas a cada golpe
    for f in (0, 12, 30, 36):
        t[f].update({'m' + a: (0.16, -0.06, -0.47), 'm' + b: (0.16, -0.06, -0.47)})
    for f in (6, 24, 42):
        t[f].update({'m' + a: (0.13, -0.10, -0.45), 'm' + b: (0.18, -0.02, -0.48)})
    return t


MALAMBO_T = juntar(_malambo('R', 'L'), {f + 48: v for f, v in _malambo('L', 'R').items()},
                   {0: dict(col=(0, -5, 0), cab=(-7, 0, 0), oL=(0.6, 0.8, 0.0), oR=(0.6, 0.8, 0.0), dL=(65, 10), dR=(65, 10),
                            sh=(-2, -2))})
MALAMBO = Baile(96, MALAMBO_T)


# ---------------------------------------------------------------------------
# TROMPO (Legendaria): se agacha y toma envión, da una vuelta entera sobre la bola del pie izquierdo con la rodilla
# derecha arriba y los brazos cerrados, cae abierto con los brazos en V y vuelve. 4 segundos.
_TROMPO_PIERNA = dict(pR=(0.0, -0.06, 0.38), fR=(30, 0, 0), kR=(0.9, -0.6, 0.0))
TROMPO_T = {
    0: dict(gy=0.0, c=(0.0, 0.0, -0.035), pL=(0.12, 0, 0), pR=(0.12, 0, 0), fL=(0, 6, 0), fR=(0, 6, 0), col=(0, 0, 0),
            mL=(0.08, -0.08, -0.51), mR=(0.08, -0.08, -0.51), oL=(0.45, 0.85, 0.0), oR=(0.45, 0.85, 0.0), dL=(20, 12), dR=(20, 12),
            cab=(0, 0, 0), h=(0, 0, 0), sh=(0, 0), kR=(0.15, -1.0, 0.0)),
    10: dict(c=(0.03, 0.0, -0.13), col=(-35, 12, 0), h=(-14, 0, 8), cab=(6, 20, 0), pL=(0.07, 0, 0),
             mL=(-0.12, -0.40, -0.14), mR=(0.38, -0.12, -0.12), oL=(0.6, 0.6, -0.6), oR=(0.6, 0.6, -0.6), dL=(50, 30), dR=(50, 30)),
    16: dict(gy=8.0, c=(0.02, 0.0, 0.0), col=(10, 0, 0), h=(6, 0, 0), cab=(-4, 0, 0), pL=(0.02, 0, 0), fL=(30, 0, 0),
             mL=(-0.12, -0.28, -0.06), mR=(-0.12, -0.28, -0.06), oL=(0.9, 0.6, -0.4), oR=(0.9, 0.6, -0.4), **_TROMPO_PIERNA),
    44: dict(gy=352.0, c=(0.02, 0.0, 0.01), col=(6, 0, 0), h=(2, 0, 0), cab=(-4, 0, 0), pL=(0.02, 0, 0), fL=(30, 0, 0),
             mL=(-0.12, -0.28, -0.06), mR=(-0.12, -0.28, -0.06), **_TROMPO_PIERNA),
    50: dict(gy=360.0, c=(0.0, 0.0, -0.12), col=(0, 4, 0), h=(0, 0, 4), cab=(2, 0, 0), pL=(0.17, 0, 0), fL=(0, 8, 0),
             pR=(0.17, 0, 0), fR=(0, 8, 0), kR=(0.4, -1.0, 0.0), kL=(0.4, -1.0, 0.0),
             mL=(0.20, -0.20, 0.30), mR=(0.20, -0.20, 0.30), dL=(6, 10), dR=(6, 10), sh=(6, 6)),
    56: dict(c=(0.0, 0.0, -0.02), col=(0, -10, 0), cab=(-14, 0, 0), mL=(0.28, -0.06, 0.45), mR=(0.28, -0.06, 0.45),
             oL=(1.0, 0.3, -0.3), oR=(1.0, 0.3, -0.3), sh=(12, 12)),
    68: dict(c=(0.0, 0.0, -0.04), col=(0, -8, 0), cab=(-12, 0, 0), mL=(0.29, -0.07, 0.44), mR=(0.29, -0.07, 0.44)),
    80: dict(c=(0.0, 0.0, -0.05), col=(0, 2, 0), cab=(3, 0, 0), pL=(0.13, 0, 0), pR=(0.13, 0, 0),
             mL=(0.10, -0.10, -0.48), mR=(0.10, -0.10, -0.48), oL=(0.45, 0.85, 0.0), oR=(0.45, 0.85, 0.0), dL=(20, 12),
             dR=(20, 12), sh=(0, 0), kL=(0.15, -1.0, 0.0), kR=(0.15, -1.0, 0.0)),
    95: dict(gy=360.0, c=(0.0, 0.0, -0.035), col=(0, 0, 0), cab=(0, 0, 0), h=(0, 0, 0), pL=(0.12, 0, 0), pR=(0.12, 0, 0),
             mL=(0.08, -0.08, -0.51), mR=(0.08, -0.08, -0.51)),
}
TROMPO = Baile(96, TROMPO_T)


# ---------------------------------------------------------------------------
# CAMPEÓN (Legendaria): dos saltos con el puño arriba, bíceps de los dos lados mirando a la tribuna, señala el
# cielo con el índice y vuelve. 120 bpm: tiempo = 12, 8 tiempos.
_PUNO_ARRIBA = ((0.0, -0.1, 1.0), (0.3, 1.0, 0.0))     # nudillos arriba, el dorso mira atrás
_PUNO_ABAJO = ((0.0, -0.3, -1.0), (1.0, 0.2, 0.0))
_PUNO_ADEL = ((0.0, -1.0, 0.3), (0.6, 0.0, 1.0))


def _salto(f0, puno):
    # salto de 12 cuadros: despega en +2, arriba en +6, cae en +10
    arriba = dict(mR=(0.06, -0.10, 0.53), oR=(0.9, 0.4, -0.3), rR=_PUNO_ARRIBA, mL=(0.16, 0.06, -0.34), oL=(0.6, 1.0, 0.0),
                  rL=_PUNO_ABAJO, sh=(0, 14))
    return {
        f0: dict(c=(0.0, 0.0, -0.13), pL=(0.13, 0, 0), pR=(0.13, 0, 0), fL=(0, 6, 0), fR=(0, 6, 0), col=(0, 14, 0),
                 h=(0, 0, 8), cab=(8, 0, 0), mR=(0.10, -0.24, -0.18), oR=(0.8, 0.8, -0.4), mL=(0.12, -0.20, -0.30),
                 oL=(0.8, 0.8, -0.4), sh=(0, 0), rR=_PUNO_ADEL, rL=_PUNO_ADEL),
        f0 + 2: dict(c=(0.0, 0.0, -0.02), fL=(35, 6, 0), fR=(35, 6, 0), col=(0, 0, 0), h=(0, 0, 0)),
        f0 + 6: dict(c=(0.0, 0.0, 0.14), pL=(0.13, 0.02, 0.15), pR=(0.13, 0.02, 0.15), fL=(25, 6, 0), fR=(25, 6, 0),
                     col=(0, -6, 0), cab=(-12, 0, 0), **arriba),
        f0 + 9: dict(c=(0.0, 0.0, 0.02), pL=(0.13, 0, 0.02), pR=(0.13, 0, 0.02), fL=(10, 6, 0), fR=(10, 6, 0)),
        f0 + 10: dict(c=(0.0, 0.0, -0.06), pL=(0.13, 0, 0), pR=(0.13, 0, 0), fL=(0, 6, 0), fR=(0, 6, 0)),
    }


_PUNO_BICEPS = ((-0.2, 0.1, 1.0), (1.0, 0.3, 0.0))      # nudillos arriba, la palma mira a la cabeza
_BICEPS = dict(mL=(0.30, 0.0, 0.18), mR=(0.30, 0.0, 0.18), oL=(1.0, 0.1, -1.0), oR=(1.0, 0.1, -1.0), dL=(90, 5),
               dR=(90, 5), sh=(8, 8), rL=_PUNO_BICEPS, rR=_PUNO_BICEPS)
CAMPEON_T = juntar(_salto(0, 'R'), _salto(12, 'R'), {
    0: dict(dL=(88, 5), dR=(88, 5)),
    23: dict(c=(0.0, 0.0, -0.06), pL=(0.13, 0, 0), pR=(0.13, 0, 0)),
    28: dict(_BICEPS, c=(0.0, 0.0, -0.13), pL=(0.22, 0, 0), pR=(0.22, 0, 0), fL=(0, 14, 0), fR=(0, 14, 0),
             col=(0, -10, 0), h=(0, 0, -2), cab=(-6, 28, 0), kL=(0.6, -1.0, 0.0), kR=(0.6, -1.0, 0.0)),
    34: dict(_BICEPS, c=(0.0, 0.0, -0.11), cab=(-6, 22, 0), mL=(0.29, 0.0, 0.16), mR=(0.29, 0.0, 0.16)),
    40: dict(_BICEPS, c=(0.0, 0.0, -0.13), cab=(-6, -28, 0)),
    46: dict(_BICEPS, c=(0.0, 0.0, -0.11), cab=(-6, -22, 0), mL=(0.29, 0.0, 0.16), mR=(0.29, 0.0, 0.16)),
    52: dict(c=(0.0, 0.0, -0.04), pL=(0.14, 0, 0), pR=(0.14, 0, 0), fL=(0, 8, 0), fR=(0, 8, 0), col=(0, -8, 0),
             cab=(-22, -6, 0), mR=(0.12, -0.18, 0.49), oR=(0.9, 0.3, -0.3), dR=(88, 0, 0),
             rR=((0.0, -0.15, 1.0), (0.2, 1.0, 0.0)), rL=((-0.9, -0.2, 0.3), (0.0, -1.0, 0.0)),
             mL=(-0.12, -0.20, -0.17), oL=(0.9, 0.6, -0.6), dL=(10, 10), sh=(0, 10),
             kL=(0.15, -1.0, 0.0), kR=(0.15, -1.0, 0.0)),
    58: dict(c=(0.0, 0.0, -0.01), fL=(18, 8, 0), fR=(18, 8, 0), cab=(-24, -6, 0), mR=(0.12, -0.20, 0.50)),
    66: dict(c=(0.0, 0.0, -0.03), fL=(10, 8, 0), fR=(10, 8, 0), cab=(-20, -6, 0)),
    76: dict(c=(0.0, 0.0, -0.06), pL=(0.13, 0, 0), pR=(0.13, 0, 0), fL=(0, 6, 0), fR=(0, 6, 0), col=(0, 4, 0),
             cab=(6, 0, 0), mL=(0.10, -0.14, -0.46), mR=(0.10, -0.14, -0.46), oL=(0.5, 0.85, 0.0), oR=(0.5, 0.85, 0.0),
             dL=(25, 10), dR=(25, 10), sh=(0, 0)),
    88: dict(c=(0.0, 0.0, -0.10), col=(0, 10, 0), h=(0, 0, 6), cab=(6, 0, 0), mL=(0.12, -0.20, -0.30), mR=(0.10, -0.24, -0.20),
             dL=(88, 5), dR=(88, 5), rL=_PUNO_ADEL, rR=_PUNO_ADEL),
})
CAMPEON = Baile(96, CAMPEON_T)


# ---------------------------------------------------------------------------
CLIPS_BAILES = {
    'Palmas': (96, PALMAS),
    'Robot': (96, ROBOT),
    'Cumbia': (64, CUMBIA),
    'Twist': (88, TWIST),
    'Disco': (48, DISCO),
    'Ola': (48, OLA),
    'Rockero': (80, ROCKERO),
    'Malambo': (96, MALAMBO),
    'Trompo': (96, TROMPO),
    'Campeon': (96, CAMPEON),
}


def hacer_baile(nombre, paso=1):
    T, fn = CLIPS_BAILES[nombre]
    DIAG.clear()
    poses = [(f, fn(f)) for f in range(0, T + 1, paso)]
    grabar(nombre, poses, loop=True)
    return {k: round(v, 3) for k, v in DIAG.items()}


def exportar_bailes(ruta):
    # el esqueleto solo, con estos clips (el juego los suma a los de personaje.glb por nombre de hueso)
    arm = bpy.data.objects[ARM]
    for n in CLIPS_BAILES:
        hacer_baile(n)
    nombres = set(CLIPS_BAILES)
    for a in list(bpy.data.actions):
        if a.name not in nombres:
            bpy.data.actions.remove(a)
    for a in bpy.data.actions:
        a.use_fake_user = True
    arm.animation_data_create()
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)
    loc0 = arm.location.copy()
    arm.location.z = loc0.z + 0.032          # igual que heroe_export.py: la suela en y = 0
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        o.select_set(False)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    try:
        bpy.ops.export_scene.gltf(
            filepath=ruta, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
            export_skins=True, export_def_bones=False, export_leaf_bone=False, export_rest_position_armature=True,
            export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
            export_optimize_animation_size=True, export_anim_single_armature=True, export_reset_pose_bones=True,
            export_anim_slide_to_zero=True, export_bake_animation=False, export_frame_step=1,
            export_materials='NONE', export_extras=False)
    finally:
        arm.location = loc0
        bpy.context.view_layer.update()
    return os.path.getsize(ruta)
