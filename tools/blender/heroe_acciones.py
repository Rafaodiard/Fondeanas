# Acciones del héroe (animaciones_acciones.glb): golpes de pico, sacar armas, tomar escudos, vendarse, planos de
# construcción, cofres, lanzar, quedar eliminado, festejos y poses del menú. Todas originales, hechas por código.
# Requiere heroe_anim.py, heroe_clips.py y heroe_bailes.py ejecutados antes en el mismo espacio de nombres (Pose,
# reposo, grabar, V, brazo, mano, rot_agarre, pose_arma, pie_girado...) y el héroe traído con heroe_importar.py.
#
# Cómo se arma un clip (de pose a pose, como trabaja un animador):
# - postura(...) arma UNA pose con parámetros cómodos: cadera, columna, cabeza, pies y cada mano puesta en un punto del
#   pecho, de la cabeza, del mundo o del objeto que lleva la otra mano.
# - Secuencia({cuadro: pose, ...}, T) hace los cuadros del medio. No mezcla ángulos sueltos: interpola la muñeca en arco
#   alrededor del hombro y resuelve el codo con IK, los pies quedan clavados donde los ponen las claves y en cada clave
#   la pose sale exacta (por eso un clip puede empezar o terminar justo en SostenerPico o Rifle). Con 'seco' una clave
#   frena de golpe (el impacto), con 'retraso' el pecho, la cabeza y las manos llegan más tarde que la cadera
#   (arrastre) y con 'junta' la mano izquierda queda pegada al objeto de la derecha.
# - Los clips de medio cuerpo cargan el giro en Spine1 y Spine2 (rep): en el juego Hips y Spine son de las piernas, así
#   que corriendo se pierde muy poco del gesto.
# Espacio: metros, X = izquierda del héroe, -Y adelante, Z arriba, piso en z = -0,032. 24 cuadros por segundo.
import bpy, math, os
from mathutils import Vector, Matrix, Quaternion

OFF_MUNECA = Vector((0, 0, 0))
REP_TORSO = (0.0, 0.45, 0.55)      # la cadera y Spine casi quietos: el gesto se lee igual corriendo
REP_CUERPO = (0.25, 0.35, 0.4)     # clips de cuerpo entero

PIES_PICO = dict(pL=(0.165, -0.035, 0.0), pR=(0.165, 0.025, 0.0), kL=(0.3, -1.0, 0.0), kR=(0.3, -1.0, 0.0))     # Quieto
PIES_ARMA = dict(pL=(0.185, -0.06, 0.0), pR=(0.185, 0.05, 0.0), kL=(0.3, -1.0, 0.0), kR=(0.3, -1.0, 0.0))       # pose_arma


# ---------------------------------------------------------------------------
# Una pose
def _marco_mano(p, en):
    # matriz del espacio en el que se dan el punto y las direcciones de una mano
    if en == 'mundo':
        return Matrix.Identity(4)
    if en == 'pecho':
        return p.delta('Spine2')
    if en == 'cabeza':
        return p.delta('Head')
    if en == 'cadera':
        return p.delta('Hips')
    return p.M[en]                 # un hueso, en sus ejes propios ('Arma.R', 'LowerArm.L', 'Hand.L'...)


def colocar_mano(p, l, m):
    # m: en (espacio), P (punto) y la orientación: a=(alfa, giro, ladeo) como mango(); h y k (mango hacia el índice y
    # nudillos); o nud y dor (nudillos y dorso). off: qué punto de la mano va en P. polo: hacia dónde va el codo.
    X = _marco_mano(p, m.get('en', 'pecho'))
    X3 = X.to_3x3()
    if 'a' in m:
        h, k = mango(*m['a'])
        R = rot_agarre(l, X3 @ k, X3 @ h)
    elif 'h' in m:
        R = rot_agarre(l, X3 @ Vector(m['k']), X3 @ Vector(m['h']))
    else:
        R = rot_mano(X3 @ Vector(m['nud']), X3 @ Vector(m['dor']))
    off = Vector(m.get('off', OFF_PUNO))
    polo = Vector(m.get('polo', (S(l) * 0.6, 0.5, -0.6)))
    polo = p.delta('Spine2').to_3x3() @ polo if m.get('polo_en', 'pecho') == 'pecho' else polo
    poner_mano(p, l, X @ Vector(m['P']), R, polo, off=off, reparto=m.get('reparto', 0.5))


def postura(**k):
    # c cadera (m), h cadera (giro, ladeo, incl), gy giro de todo el cuerpo, col columna (giro, incl, ladeo),
    # cab cabeza (incl, giro, ladeo), rep reparto de la columna, p/f/k pies como en heroe_bailes.py (afuera, adelante,
    # alto), sh y sa hombros (izq, der) que suben y se adelantan, L y R manos (ver colocar_mano) o mL/mR muñeca desde
    # el hombro con oL/oR codo (ejes del pecho, afuera positivo), wL/wR=(muñeca, codo) lo mismo pero en ejes del
    # personaje (brazos que cuelgan), dL y dR dedos (cerrar, pulgar, índice, meñique).
    q = dict(POR_DEFECTO, rep=REP_CUERPO, sa=(0.0, 0.0), L=None, R=None)
    q.update(k)
    p = reposo()
    gy = q['gy']
    Rg = GIRO(gy)
    p.mover_cadera(Rg @ V(*q['c']))
    hg, hl, hi = q['h']
    p.orientar('Hips', Rg @ GIRO(hg) @ LADEO(hl) @ INCL(hi))
    cg, ci, cl = q['col']
    ca, cgi, cla = q['cab']
    acc = 0.0
    for n, f in zip(('Spine', 'Spine1', 'Spine2'), q['rep']):
        acc += f
        p.orientar(n, Rg @ GIRO(lerp(hg, cg, acc)) @ LADEO(lerp(hl, cl, acc)) @ INCL(lerp(hi, ci, acc)))
    p.orientar('Neck', Rg @ GIRO(lerp(cg, cgi, 0.5)) @ LADEO(lerp(cl, cla, 0.5)) @ INCL(lerp(ci, ca, 0.5)))
    p.orientar('Head', Rg @ GIRO(cgi) @ LADEO(cla) @ INCL(ca))
    for l, sh, sa in zip('LR', q['sh'], q['sa']):
        if sh or sa:
            hombro(p, l, sh, sa)
    for l in 'LR':
        s = S(l)
        x, y, z = q['p' + l]
        pitch, yaw, toe = q['f' + l]
        A0 = base()['A'][l]
        yaw_m = gy + s * yaw
        Ap = Rg @ V(s * x, A0.y + y, A0.z + max(0.0, z))
        A, d = apoyo_pie(l, Ap, z, pitch, yaw_m)
        pierna(p, l, A, polo=Rg @ _mx(q['k' + l], s), pie=False)
        pie_girado(p, l, pitch, toe + d, yaw_m)
    orden = 'LR' if q['R'] and q['R'].get('en', '').endswith('.L') else 'RL'
    D3 = p.delta('Spine2').to_3x3()
    for l in orden:
        s = S(l)
        if q[l]:
            colocar_mano(p, l, q[l])
        else:
            w = q.get('w' + l)
            if w:                 # brazo flojo: muñeca y codo en ejes del personaje (cuelga hacia abajo de verdad)
                brazo(p, l, p.head('UpperArm.' + l) + Rg @ _mx(w[0], s), Rg @ _mx(w[1], s))
            else:
                brazo(p, l, desde_hombro(p, l, _mx(q['m' + l], s)), D3 @ _mx(q['o' + l], s))
            r = q.get('r' + l)
            if r:
                mano(p, l, D3 @ rot_mano(_mx(r[0], s), _mx(r[1], s)), reparto=0.5)
        d = tuple(q['d' + l]) + (None, None)
        p.dedos(l, d[0], d[1], indice=d[2], menique=d[3])
    return p


# ---------------------------------------------------------------------------
# Entre poses
class Canal:
    # Curva cúbica por claves (vectorial) que no se pasa de las claves, como Curva, pero la tangente de llegada y la de
    # salida pueden ser distintas: en las claves 'secas' se llega a toda velocidad y se frena ahí (golpe).
    def __init__(self, ts, vs, periodo=None, secas=(), signo=1):
        # signo -1: cada vuelta del loop cambia de signo (cuaterniones que cierran por la otra rama)
        self.signo = signo
        self.t = [float(t) for t in ts]
        self.v = [[float(x) for x in v] for v in vs]
        self.P = periodo
        n = len(ts)
        dim = len(self.v[0])
        self.ent, self.sal = [], []
        for i in range(n):
            a = self._k(i - 1) if (periodo or i > 0) else None
            c = self._k(i + 1) if (periodo or i < n - 1) else None
            tb, pb = self._k(i)
            ent, sal = [0.0] * dim, [0.0] * dim
            if a and c:
                for j in range(dim):
                    d1 = (pb[j] - a[1][j]) / (tb - a[0])
                    d2 = (c[1][j] - pb[j]) / (c[0] - tb)
                    if d1 * d2 > 0:
                        m = (c[1][j] - a[1][j]) / (c[0] - a[0])
                        m = math.copysign(min(abs(m), 3 * min(abs(d1), abs(d2))), m)
                        ent[j] = sal[j] = m
            if a and self.t[i] in secas:
                ent = [1.4 * (pb[j] - a[1][j]) / (tb - a[0]) for j in range(dim)]
            self.ent.append(ent)
            self.sal.append(sal)

    def _k(self, i):
        n = len(self.t)
        q, r = divmod(i, n)
        v = self.v[r]
        if self.signo < 0 and q % 2:
            v = [-x for x in v]
        return self.t[r] + (q * self.P if self.P else 0.0), v

    def __call__(self, t):
        n = len(self.t)
        if n == 1:
            return self.v[0]
        if self.P:
            t = self.t[0] + (t - self.t[0]) % self.P
            i = n - 1
            for j in range(1, n):
                if self.t[j] > t:
                    i = j - 1
                    break
        else:
            if t <= self.t[0]:
                return self.v[0]
            if t >= self.t[-1]:
                return self.v[-1]
            i = 0
            while self.t[i + 1] <= t:
                i += 1
        t0, p0 = self._k(i)
        t1, p1 = self._k(i + 1)
        m0, m1 = self.sal[i], self.ent[(i + 1) % n]
        if self.signo < 0 and i + 1 == n:
            m1 = [-x for x in m1]
        h = t1 - t0
        s = (t - t0) / h
        a = 2 * s ** 3 - 3 * s ** 2 + 1
        b = (s ** 3 - 2 * s ** 2 + s) * h
        c = -2 * s ** 3 + 3 * s ** 2
        d = (s ** 3 - s ** 2) * h
        return [a * x + b * mx + c * y + d * my for x, y, mx, my in zip(p0, p1, m0, m1)]


TRONCO = ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'Shoulder.L', 'Shoulder.R')
CADENAS = {'brazo': ('UpperArm.', 'LowerArm.', 'Hand.'), 'pierna': ('UpperLeg.', 'LowerLeg.', 'Foot.')}
# cuántos cuadros después llega cada parte (arrastre): la cadera manda, la sigue el pecho, después cabeza y manos
RETRASO = {'Hips': 0.0, 'Spine': 0.0, 'Spine1': 0.25, 'Spine2': 0.5, 'Neck': 0.7, 'Head': 0.9, 'Shoulder.L': 0.5,
           'Shoulder.R': 0.5, 'brazoL': 0.6, 'brazoR': 0.5, 'manoL': 1.1, 'manoR': 0.8, 'dedos': 0.5}


def _quats(qs, cerrar=False):
    # la misma rama de cuaternión de una clave a la otra
    out = []
    for q in qs:
        q = q.copy()
        if out and out[-1].dot(q) < 0:
            q.negate()
        out.append(q)
    return out


class Secuencia:
    # claves: {cuadro: Pose}. loop: se repite cada T (la clave 0 se usa también en T).
    # junta: {cuadro: 0/1}, cuánto está la mano izquierda pegada al objeto de la derecha (Arma.R).
    # secas: cuadros de golpe. retraso: 0 lo apaga, 1 = RETRASO. extra(f, p): retoque final.
    def __init__(self, claves, T, loop=False, junta=None, secas=(), retraso=1.0, extra=None):
        self.T, self.loop, self.retraso, self.extra = T, loop, retraso, extra
        ts = sorted(t for t in claves if not (loop and t >= T))
        ps = [claves[t] for t in ts]
        P = T if loop else None
        secas = {float(s) for s in secas}

        def canal(vals):
            return Canal(ts, vals, P, secas)

        def giros(qs):
            qs = _quats(qs)
            # en loop, si la vuelta cambia de rama se cierra con el cuaternión opuesto (es el mismo giro)
            return Canal(ts, qs, P, secas, -1 if loop and len(qs) > 1 and qs[-1].dot(qs[0]) < 0 else 1)
        self.loc = canal([p.loc for p in ps])
        self.g = {n: giros([p.base[n] for p in ps]) for n in TRONCO}
        otros = [n for n in ps[0].orden if n[:-1] not in ('UpperArm.', 'LowerArm.', 'Hand.', 'UpperLeg.', 'LowerLeg.', 'Foot.')
                 and n not in TRONCO]
        # los que nunca cambian no necesitan curva
        self.fijos, self.o = {}, {}
        for n in otros:
            if all(abs(p.base[n].dot(ps[0].base[n])) > 0.9999999 for p in ps):
                self.fijos[n] = ps[0].base[n].copy()
            else:
                self.o[n] = giros([p.base[n] for p in ps])
        self.locs = {n: canal([p.locs.get(n, Vector()) for p in ps]) for n in {n for p in ps for n in p.locs}}
        self.ext = {}
        for tipo, (a, b, c) in CADENAS.items():
            for l in 'LR':
                F = [p.delta('Spine2' if tipo == 'brazo' else 'Hips').to_3x3() for p in ps]
                H = [p.head(a + l) for p in ps]
                W = [p.head(c + l) for p in ps]
                E = [p.head(b + l) for p in ps]
                e = {}
                if tipo == 'brazo':
                    v = [f.inverted() @ (w - h) for f, w, h in zip(F, W, H)]
                    e['dir'] = canal([x.normalized() for x in v])
                    e['rad'] = canal([(x.length,) for x in v])
                else:
                    e['pos'] = canal(W)
                pol = []
                for f, w, h, k in zip(F, W, H, E):
                    d = (w - h).normalized()
                    x = (k - h) - d * (k - h).dot(d)
                    pol.append((f.inverted() @ x).normalized())
                e['polo'] = canal(pol)
                e['qa'] = giros([(f.inverted() @ p.M[a + l].to_3x3()).to_quaternion() for f, p in zip(F, ps)])
                e['qb'] = giros([(f.inverted() @ p.M[b + l].to_3x3()).to_quaternion() for f, p in zip(F, ps)])
                if tipo == 'brazo':
                    e['qc'] = giros([(f.inverted() @ p.M[c + l].to_3x3()).to_quaternion() for f, p in zip(F, ps)])
                else:
                    e['qc'] = giros([p.M[c + l].to_quaternion() for p in ps])
                self.ext[tipo, l] = e
        self.junta = None
        if junta:
            tj = sorted(junta)
            self.junta = Canal(tj, [(junta[t],) for t in tj], None)
            Xi = [p.M['Arma.R'].inverted() @ p.M['Hand.L'] for p in ps]
            self.jp = canal([x.to_translation() for x in Xi])
            self.jq = giros([x.to_quaternion() for x in Xi])

    def _t(self, f, parte):
        d = RETRASO.get(parte, 0.0) * self.retraso
        if not d:
            return f
        if self.loop:
            return f - d
        # en los clips de una vez el arrastre se apaga en las puntas: empieza y termina justo en las claves
        return f - d * clamp(min(f, self.T - f) / 2.0)

    def __call__(self, f):
        q = lambda c, parte: Quaternion(c(self._t(f, parte))).normalized()
        p = reposo()
        p.loc = Vector(self.loc(f))
        for n in TRONCO:
            p.base[n] = q(self.g[n], n)
        for n, b in self.fijos.items():
            p.base[n] = b.copy()
        for n, c in self.o.items():
            p.base[n] = q(c, 'dedos' if n[:-1] not in ('Toe.',) and n != 'Arma.R' else '')
        for n, c in self.locs.items():
            p.locs[n] = Vector(c(f))
        p.fk()
        for l in 'LR':
            self._cadena(p, f, 'pierna', l, q)
        self._cadena(p, f, 'brazo', 'R', q)
        self._cadena(p, f, 'brazo', 'L', q)
        if self.extra:
            self.extra(f, p)
        return p

    def _cadena(self, p, f, tipo, l, q):
        a, b, c = (n + l for n in CADENAS[tipo])
        e = self.ext[tipo, l]
        F = p.delta('Spine2' if tipo == 'brazo' else 'Hips').to_3x3()
        pa = tipo + l if tipo == 'brazo' else ''
        H = p.head(a)
        tp = self._t(f, pa)
        if tipo == 'brazo':
            W = H + F @ (Vector(e['dir'](tp)).normalized() * e['rad'](tp)[0])
            Rc = F @ q(e['qc'], 'mano' + l).to_matrix()
            w = clamp(self.junta(f)[0]) if self.junta and l == 'L' else 0.0
            if w > 0:
                X = p.M['Arma.R']
                W = W.lerp(X @ Vector(self.jp(f)), w)
                Rj = (X.to_3x3() @ q(self.jq, '').to_matrix()).to_quaternion()
                Rc = Rc.to_quaternion().slerp(Rj, w).to_matrix()
        else:
            W = Vector(e['pos'](tp))
            Rc = q(e['qc'], '').to_matrix()
        L1, L2 = p.bones[a].length, p.bones[b].length
        D = W - H
        DIAG[tipo] = max(DIAG.get(tipo, 0.0), D.length / (L1 + L2))
        d = min(max(D.length, abs(L1 - L2) + 1e-3), (L1 + L2) * 0.9995)
        Dn = D.normalized()
        pol = F @ Vector(e['polo'](tp))
        perp = (pol - Dn * pol.dot(Dn)).normalized()
        ca = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)
        va = Dn * ca + perp * math.sqrt(max(0.0, 1 - ca * ca))
        vb = (H + Dn * d - (H + va * L1)).normalized()
        for n, qn, v in ((a, 'qa', va), (b, 'qb', vb)):
            R = F @ q(e[qn], pa).to_matrix()
            R = (R @ Vector((0, 1, 0))).rotation_difference(v).to_matrix() @ R
            p._set_world_rot(n, R)
            p.fk()
        p._set_world_rot(c, Rc)
        p.fk()


# ---------------------------------------------------------------------------
# 1. GOLPES DE PICO. 12 cuadros cada uno (0,5 s), en cadena A, B, A, B: un ocho. A baja en diagonal de arriba a la
# derecha hacia abajo a la izquierda; el pico sigue de largo, sube por la izquierda y B baja al revés. El impacto cae en
# el cuadro 5 (0,208 s) y queda clavado hasta el 6,5. a = (alfa, giro, ladeo): ángulo del mango en el plano del golpe
# (0 arriba, 90 adelante), giro del plano y cuánto se acuesta (ladeo + = de la derecha).
_PIES_GOLPE = dict(pL=(0.21, -0.15, 0.0), pR=(0.215, 0.12, 0.0), fL=(0, 4, 0), fR=(0, 16, 0), kL=(0.35, -1.0, 0.0),
                   kR=(0.45, -1.0, 0.0), rep=(0.15, 0.4, 0.45), dR=(78, 50))
_MANO_GUARDIA = ((-0.35, -1.0, 0.25), (0.8, 0.0, 0.6))      # la izquierda de contrapeso: nudillos adelante, dorso arriba y afuera


def _golpe(P, a, polo, **k):
    return postura(**dict(_PIES_GOLPE, R=dict(P=P, a=a, polo=polo, reparto=0.6), **k))


def _claves_golpe():
    g = {}
    # arranque de A = final de B: el pico arriba a la derecha, el pecho ya girado
    g['A0'] = _golpe((-0.33, -0.12, 1.50), (-8, 0, 22), (-0.9, 0.3, -0.5), c=(-0.015, 0.02, -0.035), h=(-8, 0, 0),
                     col=(-24, 0, 3), cab=(2, 2, 0), mL=(-0.02, -0.36, -0.20), oL=(0.8, 0.4, -0.6), dL=(35, 20), rL=_MANO_GUARDIA,
                     sh=(0, 8), sa=(4, -4))
    g['A2'] = _golpe((-0.35, 0.05, 1.60), (-62, 10, 38), (-0.9, 0.0, -0.4), c=(-0.03, 0.045, -0.02), h=(-14, 0, -3),
                     col=(-37, -8, 6), cab=(3, 6, 0), mL=(-0.04, -0.42, -0.04), oL=(0.9, 0.3, -0.5), dL=(12, 10), rL=_MANO_GUARDIA,
                     sh=(4, 16), sa=(8, -8), fR=(0, 10, 0))
    g['A5'] = _golpe((-0.13, -0.46, 1.27), (96, -16, 32), (-0.9, 0.3, -0.6), c=(0.03, -0.085, -0.125), h=(15, 0, 11),
                     col=(28, 27, -7), cab=(12, 4, 0), mL=(0.17, 0.10, -0.30), oL=(0.5, 1.0, 0.1), dL=(60, 30),
                     sh=(6, 0), sa=(-6, 10), fR=(24, 14, 0))
    g['A6'] = _golpe((-0.13, -0.45, 1.285), (91, -16, 32), (-0.9, 0.3, -0.6), c=(0.03, -0.083, -0.12), h=(15, 0, 11),
                     col=(29, 26, -7), cab=(10, 4, 0), mL=(0.17, 0.12, -0.28), oL=(0.5, 1.0, 0.1), dL=(60, 30),
                     sh=(6, 0), sa=(-6, 10), fR=(25, 14, 0))
    g['A9'] = _golpe((0.09, -0.36, 1.12), (128, 26, 30), (-0.7, 0.2, -0.9), c=(0.03, -0.05, -0.095), h=(16, 0, 7),
                     col=(36, 17, -7), cab=(8, 6, 0), mL=(0.18, 0.12, -0.30), oL=(0.5, 1.0, 0.0), dL=(50, 25),
                     sh=(4, 0), sa=(-6, 10), fR=(17, 14, 0))
    # arranque de B = final de A: el pico sube cruzado por la izquierda
    g['B0'] = _golpe((0.12, -0.36, 1.42), (38, 30, -20), (-0.5, -0.3, -1.0), c=(0.02, 0.005, -0.045), h=(9, 0, 2),
                     col=(28, 3, -3), cab=(3, 2, 0), mL=(0.20, 0.06, -0.36), oL=(0.6, 0.9, 0.0), dL=(40, 20),
                     sh=(2, 6), sa=(-4, 12), fR=(4, 12, 0))
    g['B2'] = _golpe((0.11, -0.31, 1.56), (-32, 20, -46), (-0.5, -0.6, -0.8), c=(0.03, 0.03, -0.025), h=(14, 0, -2),
                     col=(38, -5, -6), cab=(3, -4, 0), mL=(0.24, 0.10, -0.26), oL=(0.7, 0.8, 0.0), dL=(25, 15),
                     sh=(2, 12), sa=(-8, 16), fR=(8, 12, 0))
    g['B5'] = _golpe((-0.16, -0.45, 1.27), (98, 14, -34), (-0.9, 0.2, -0.6), c=(-0.02, -0.085, -0.125), h=(-14, 0, 11),
                     col=(-25, 27, 7), cab=(12, -4, 0), mL=(0.06, -0.30, -0.26), oL=(0.9, 0.6, -0.4), dL=(45, 25), rL=_MANO_GUARDIA,
                     sh=(0, 4), sa=(8, 0), fL=(12, 6, 0))
    g['B6'] = _golpe((-0.16, -0.44, 1.285), (93, 14, -34), (-0.9, 0.2, -0.6), c=(-0.02, -0.083, -0.12), h=(-14, 0, 11),
                     col=(-26, 26, 7), cab=(10, -4, 0), mL=(0.06, -0.32, -0.24), oL=(0.9, 0.6, -0.4), dL=(45, 25), rL=_MANO_GUARDIA,
                     sh=(0, 4), sa=(8, 0), fL=(12, 6, 0))
    g['B9'] = _golpe((-0.37, -0.29, 1.12), (118, -28, -24), (-0.9, 0.5, -0.4), c=(-0.03, -0.04, -0.09), h=(-15, 0, 6),
                     col=(-35, 15, 7), cab=(8, -4, 0), mL=(0.0, -0.36, -0.20), oL=(0.9, 0.5, -0.4), dL=(40, 20), rL=_MANO_GUARDIA,
                     sh=(0, 4), sa=(8, -4), fL=(8, 6, 0))
    return g


def _arma_golpes():
    g = _claves_golpe()
    fin = pose_sostener_pico(0)
    A = Secuencia({0: g['A0'], 2: g['A2'], 5: g['A5'], 6.5: g['A6'], 9: g['A9'], 12: g['B0']}, 12, secas=(5,), retraso=0.5)
    B = Secuencia({0: g['B0'], 2: g['B2'], 5: g['B5'], 6.5: g['B6'], 9: g['B9'], 12: g['A0']}, 12, secas=(5,), retraso=0.5)
    FA = Secuencia({0: g['B0'], 6: fin}, 6, retraso=0.5)
    FB = Secuencia({0: g['A0'], 6: fin}, 6, retraso=0.5)
    return A, B, FA, FB


GOLPE_A, GOLPE_B, GOLPE_FIN_A, GOLPE_FIN_B = _arma_golpes()


# ---------------------------------------------------------------------------
# 2. SACAR LO QUE VA EN LA MANO. Medio cuerpo; el último cuadro es exactamente el primero de la pose de destino. El arma
# ya está en la mano desde el cuadro 0 (el juego la muestra ahí) y viene de atrás del hombro o de la funda del muslo.
_EN_GUARDAMANOS = dict(en='Arma.R', P=(0.0, APOYO, 0.035), nud=(0.8, 0.55, 0.0), dor=(0.0, 0.0, -1.0), off=OFF_PALMA,
                       polo=(0.4, 0.0, -1.0), polo_en='mundo')
_EN_VERTICAL = dict(en='Arma.R', P=(0.0, APOYO, 0.0), k=(0.0, 1.0, 0.0), h=(0.0, 0.0, 1.0), polo=(0.4, 0.1, -1.0),
                    polo_en='mundo')
_EN_PISTOLA = dict(en='Arma.R', P=(-0.045, 0.005, -0.02), nud=(0.0, 0.5, -0.85), dor=(-1.0, 0.0, 0.0), off=OFF_PALMA,
                   polo=(0.6, 0.3, -1.0), polo_en='mundo')


def _arma(P, d, u, polo=(-0.8, 0.4, -0.6), en='mundo'):
    # la derecha empuñando: d cañón, u arriba del arma
    return dict(en=en, P=P, k=d, h=u, polo=polo, polo_en='mundo')


_TORSO_ARMA = dict(PIES_ARMA, rep=REP_TORSO, c=(-0.012, 0.0, -0.03), h=(-2, -1.2, 0), dR=(68, 28, 30))


def _arma_sacar():
    f = {}
    fin = pose_arma('Rifle', 0)
    f['SacarLargo'] = (9, Secuencia({
        # la mano atrás del hombro, el arma parada en la espalda
        0: postura(**dict(_TORSO_ARMA, c=(-0.012, 0.01, -0.035), col=(-44, -5, 7), cab=(4, 6, 2), sh=(0, 14), sa=(6, -10),
                          R=_arma((-0.33, 0.09, 1.50), (0.05, 0.45, 1.0), (-0.1, 1.0, -0.45), (-1.0, 0.1, -0.3)),
                          mL=(-0.02, -0.34, -0.22), oL=(0.8, 0.4, -0.6), rL=((-0.3, -1, 0.3), (0.5, 0.0, 1.0)), dL=(20, 15))),
        # la saca por arriba del hombro
        3: postura(**dict(_TORSO_ARMA, c=(-0.005, -0.005, -0.025), col=(-34, -2, 3), cab=(3, 2, 0), sh=(4, 16), sa=(8, 4),
                          R=_arma((-0.36, -0.17, 1.53), (0.12, -0.35, 1.0), (0.0, 1.0, 0.35), (-1.0, 0.2, -0.5)),
                          mL=(-0.10, -0.42, -0.14), oL=(0.7, 0.2, -1.0), rL=((-0.6, -0.8, 0.0), (0.1, 0.2, -1.0)), dL=(10, 10))),
        # se pasa de largo, la izquierda la ataja
        6: postura(**dict(_TORSO_ARMA, c=(-0.012, -0.02, -0.055), col=(-22, 10, -2), cab=(7, 0, 0), sh=(-3, -3), sa=(8, 8),
                          R=_arma((-0.20, -0.31, 1.07), (0.20, -1.0, -0.26), (0, 0, 1)), L=_EN_GUARDAMANOS, dL=(42, 18))),
        7.6: postura(**dict(_TORSO_ARMA, c=(-0.012, 0.0, -0.026), col=(-32, 2, 0), cab=(2, 0, 0), sh=(1, 1), sa=(7, 0),
                            R=_arma((-0.21, -0.265, 1.142), (0.26, -1.0, -0.06), (0, 0, 1)), L=_EN_GUARDAMANOS, dL=(42, 18))),
        9: fin}, 9, junta={0: 0, 4: 0, 5.6: 1, 9: 1}, retraso=0.6))

    fin = pose_arma('Pistola', 0)
    f['SacarCorto'] = (6, Secuencia({
        0: postura(**dict(_TORSO_ARMA, c=(-0.02, 0.0, -0.05), col=(-16, 7, 10), cab=(8, -6, 3), sh=(2, -6), sa=(4, -4),
                          R=_arma((-0.29, -0.03, 0.88), (0.0, -0.12, -1.0), (0.0, -1.0, 0.12), (-0.6, 1.0, 0.1)),
                          mL=(-0.02, -0.30, -0.28), oL=(0.8, 0.6, -0.5), rL=((-0.4, -1, 0.1), (0.6, 0.0, 0.8)), dL=(30, 15))),
        2: postura(**dict(_TORSO_ARMA, c=(-0.012, 0.0, -0.035), col=(-10, 2, 4), cab=(4, 0, 0), sh=(2, 8), sa=(4, 2),
                          R=_arma((-0.27, -0.24, 1.14), (0.02, -0.75, -0.8), (0.0, -0.6, 0.8), (-0.7, 0.8, -0.3)),
                          mL=(-0.09, -0.36, -0.24), oL=(0.8, 0.4, -0.7), rL=((-0.5, -0.8, 0.0), (0.7, -0.3, 0.6)), dL=(25, 15))),
        4: postura(**dict(_TORSO_ARMA, c=(-0.012, -0.02, -0.042), col=(5, 7, -1), cab=(6, 0, 0), sh=(2, 2), sa=(6, 8),
                          R=_arma((-0.05, -0.41, 1.17), (0.03, -1.0, -0.08), (0, 0, 1), (-0.6, 0.3, -1.0)), L=_EN_PISTOLA,
                          dL=(58, 12))),
        6: fin}, 6, junta={0: 0, 2: 0, 3.6: 1, 6: 1}, retraso=0.5))

    fin = pose_arma('Lanzacohetes', 0)
    f['SacarTubo'] = (14, Secuencia({
        # el tubo parado atrás del hombro: se agacha un poco para tomarlo
        0: postura(**dict(_TORSO_ARMA, c=(-0.03, 0.02, -0.07), col=(-34, 8, 10), cab=(6, 4, 4), sh=(2, 4), sa=(6, -8),
                          R=_arma((-0.41, 0.03, 1.38), (-0.12, 0.30, 1.0), (-0.75, 0.8, -0.35), (-1.0, 0.3, -0.5)),
                          mL=(0.00, -0.32, -0.16), oL=(0.8, 0.4, -0.6), rL=((-0.3, -1, 0.3), (0.5, 0.0, 1.0)), dL=(20, 15))),
        # lo revolea hacia arriba con todo el cuerpo
        5: postura(**dict(_TORSO_ARMA, c=(0.0, 0.0, -0.01), col=(-30, -9, 2), cab=(-8, -4, 0), sh=(10, 22), sa=(6, 2),
                          R=_arma((-0.365, -0.19, 1.73), (-0.06, -0.25, 1.0), (-0.25, 1.0, 0.25), (-1.0, -0.2, -0.3)),
                          mL=(-0.12, -0.36, 0.12), oL=(0.9, 0.1, -0.7), rL=((-0.5, -0.5, 0.8), (0.3, -1.0, 0.0)), dL=(10, 10))),
        # cae sobre el hombro y el peso lo hunde
        8.5: postura(**dict(_TORSO_ARMA, c=(-0.03, -0.01, -0.105), col=(-8, 11, 5), cab=(10, -4, 9), sh=(4, -4), sa=(8, 4),
                            R=_arma((-0.235, -0.21, 1.375), (0.03, -1.0, -0.13), (0, 0, 1), (-0.9, 0.3, -0.5)), L=_EN_VERTICAL,
                            dL=(70, 35))),
        11.3: postura(**dict(_TORSO_ARMA, c=(-0.005, 0.0, -0.018), col=(-13, 0, 0), cab=(6, -3, 5), sh=(0, 8), sa=(7, 2),
                             R=_arma((-0.22, -0.20, 1.488), (0.03, -1.0, 0.07), (0, 0, 1), (-0.9, 0.3, -0.5)), L=_EN_VERTICAL,
                             dL=(70, 35))),
        14: fin}, 14, junta={0: 0, 5.5: 0, 8: 1, 14: 1}, retraso=0.7))

    # el pico da una vuelta entera en la mano mientras pasa de la espalda al frente
    fin = pose_sostener_pico(0)
    _tp = dict(PIES_PICO, rep=REP_TORSO, dR=(78, 50))

    def vuelta(f, p):
        g = Canal([0, 1, 5.6, 7], [(0,), (-15,), (-385,), (-360,)])(f)[0]
        p.rot_local('Arma.R', (1, 0, 0), g)
        p.fk()
    f['SacarPico'] = (8, Secuencia({
        0: postura(**dict(_tp, c=(-0.014, 0.01, -0.03), h=(-3, -1.8, 0), col=(-38, -4, 6), cab=(3, 4, 2), sh=(0, 12), sa=(4, -8),
                          R=dict(P=(-0.40, 0.03, 1.60), a=(-48, 0, 34), polo=(-1.0, 0.3, -0.5)),
                          mL=(0.02, -0.32, -0.26), oL=(0.8, 0.5, -0.5), rL=_MANO_GUARDIA, dL=(35, 15))),
        3.5: postura(**dict(_tp, c=(-0.01, -0.005, -0.015), h=(-3, -1.8, 0), col=(-14, -3, 1), cab=(0, 0, 0), sh=(2, 10), sa=(2, 6),
                            R=dict(P=(-0.38, -0.30, 1.42), a=(5, -8, 8), polo=(-0.9, 0.5, -0.6)),
                            mL=(0.10, -0.24, -0.36), oL=(0.7, 0.7, -0.3), dL=(28, 14))),
        6: postura(**dict(_tp, c=(-0.014, -0.012, -0.04), h=(-3, -1.8, 0), col=(6, 6, 0), cab=(5, 0, 0), sh=(1, -3), sa=(0, 6),
                          R=dict(P=(-0.23, -0.30, 1.09), a=(50, 0, 0), polo=(-0.6, 0.5, -0.6)),
                          mL=(0.13, -0.10, -0.49), oL=(0.5, 0.85, 0.0), dL=(22, 12))),
        8: fin}, 8, retraso=0.6, extra=vuelta))
    return f


SACAR = _arma_sacar()


# ---------------------------------------------------------------------------
# 3. TOMAR Y CURARSE. Medio cuerpo (con piernas para cuando está quieto). Empiezan y terminan en la pose 'Objeto'.
# Objetos: el frasco y el bidón cuelgan de Arma.R con la boca hacia +Z (ver UTILERIA); en la cara, la boca del objeto
# apunta a la del héroe (BOCA_HEROE, en los ejes de la cabeza) y es la cabeza la que se echa atrás.
BOCA_HEROE = Vector((0.0, -0.18, 1.652))
_OBJ = dict(PIES_ARMA, rep=REP_TORSO, h=(-2, -1.2, 0))
_SUELTA_L = dict(mL=(0.095, -0.10, -0.515), oL=(0.45, 0.85, 0.0), dL=(20, 12))


def _frasco_en_boca(baja=0.12, lejos=0.0):
    # el frasco (escala 0,5: pico a 7,5 cm del centro) contra la boca; 'baja': cuánto apunta para abajo el pico
    u = Vector((0.0, 1.0, -baja)).normalized()
    k = Vector((0.55, 0.0, 0.85))
    k = (k - u * k.dot(u)).normalized()
    dorso = (-u).cross(k)                       # el +X de Arma.R
    P = BOCA_HEROE - u * (0.078 + lejos) + dorso * 0.03
    return dict(en='cabeza', P=tuple(P), h=tuple(u), k=tuple(k), polo=(-1.0, 0.0, 0.25))


def _arma_frasco():
    fin = pose_arma('Objeto', 0)
    dR = (52, 30, 46)
    # el frasco adelante del pecho y el pulgar izquierdo abajo del corcho
    pecho = dict(P=(-0.045, -0.335, 1.245), h=(0.10, -0.15, 1.0), k=(0.75, -0.75, 0.0), polo=(-1.0, 0.2, -0.35))
    corcho = dict(en='Arma.R', P=(-0.055, -0.035, 0.115), h=(-0.15, -0.25, 1.0), k=(0.45, -0.9, 0.0), polo=(1.0, 0.2, -0.3))
    t = {
        0: fin,
        6: postura(**dict(_OBJ, c=(-0.012, 0.0, -0.045), col=(2, 7, 0), cab=(16, 0, 0), sh=(4, 4), sa=(6, 6), dR=dR,
                          R=pecho, L=corcho, dL=(72, 10))),
        8: postura(**dict(_OBJ, c=(-0.012, 0.0, -0.05), col=(2, 9, 0), cab=(18, 0, 0), sh=(6, 6), sa=(8, 8), dR=dR,
                          R=pecho, L=corcho, dL=(76, 14))),
        # ¡pop! el corcho sale volando y las manos se separan
        10: postura(**dict(_OBJ, c=(-0.012, 0.01, -0.02), col=(6, -5, -2), cab=(4, 10, -3), sh=(10, 6), sa=(0, 0), dR=dR,
                           R=dict(pecho, P=(-0.10, -0.33, 1.21)), mL=(0.24, -0.24, 0.20), oL=(1.0, 0.3, -0.6),
                           rL=((0.35, -0.3, 1.0), (0.5, 0.8, 0.0)), dL=(66, -10))),
        13: postura(**dict(_OBJ, c=(-0.012, 0.01, -0.025), col=(5, -2, -1), cab=(2, 6, -2), sh=(8, 6), dR=dR,
                           R=dict(pecho, P=(-0.10, -0.33, 1.23)), mL=(0.25, -0.23, 0.13), oL=(1.0, 0.3, -0.6),
                           rL=((0.35, -0.4, 0.9), (0.5, 0.8, 0.0)), dL=(50, 0))),
        # a la boca: el codo sale alto (se ve de atrás)
        19: postura(**dict(_OBJ, c=(-0.012, 0.015, -0.03), col=(4, -7, 2), cab=(-20, -3, 2), sh=(2, 15), sa=(0, 6), dR=dR,
                           R=_frasco_en_boca(0.0), mL=(0.17, -0.08, -0.44), oL=(0.8, 0.8, 0.0), dL=(40, 20))),
        24: postura(**dict(_OBJ, c=(-0.012, 0.025, -0.03), col=(4, -13, 2), cab=(-34, -3, 2), sh=(3, 18), sa=(0, 6), dR=dR,
                           R=_frasco_en_boca(0.12), mL=(0.19, -0.05, -0.43), oL=(0.9, 0.8, 0.0), dL=(48, 25))),
        33: postura(**dict(_OBJ, c=(-0.012, 0.03, -0.03), col=(4, -15, 2), cab=(-39, -3, 2), sh=(3, 19), sa=(0, 6), dR=dR,
                           R=_frasco_en_boca(0.20), mL=(0.20, -0.04, -0.43), oL=(0.9, 0.8, 0.0), dL=(55, 28))),
        # baja el frasco de golpe y se limpia con el dorso de la otra mano
        38: postura(**dict(_OBJ, c=(-0.012, 0.0, -0.05), col=(-6, 7, 0), cab=(9, 3, 0), sh=(8, 0), dR=dR,
                           R=dict(P=(-0.24, -0.30, 1.16), h=(-0.1, 0.0, 1.0), k=(0.35, -1.0, 0.0), polo=(-0.9, 0.5, -0.4)),
                           L=dict(en='cabeza', P=(-0.005, -0.215, 1.650), nud=(-1.0, -0.05, 0.12), dor=(0.0, 1.0, 0.1),
                                  off=(0, 0.045, 0.012), polo=(1.0, 0.0, 0.1)), dL=(55, 25))),
        41: postura(**dict(_OBJ, c=(-0.012, 0.0, -0.04), col=(-8, 4, -1), cab=(4, 14, -3), sh=(10, 0), dR=dR,
                           R=dict(P=(-0.23, -0.29, 1.15), h=(-0.1, 0.0, 1.0), k=(0.35, -1.0, 0.0), polo=(-0.9, 0.5, -0.4)),
                           L=dict(en='cabeza', P=(0.075, -0.20, 1.645), nud=(-1.0, -0.25, 0.15), dor=(-0.2, 1.0, 0.1),
                                  off=(0, 0.045, 0.012), polo=(1.0, 0.0, 0.0)), dL=(55, 25))),
        48: fin,
    }

    def trago(f, p):
        # dos tragos: la cabeza y el pecho empujan un poco
        for c in (25, 31):
            x = _campana(f - c, 1.5)
            if x > 0.01:
                p.rot('Head', IZQ, -5 * x)
                p.fk()
    return 48, Secuencia(t, 48, retraso=0.8, secas=(10,), extra=trago)


BIDON_GIRO = 40.0                  # el bidón va girado en la mano (eje X de Arma.R): se lo abraza con los nudillos en diagonal
BIDON_RADIO, BIDON_PICO = 0.109, 0.225     # a escala 0,9: del centro a la palma y del centro a la boca


def _bidon(C, u, f=None, en='pecho', polo=(-1.0, 0.15, -0.45)):
    # la derecha para que el bidón quede con el centro en C, la boca hacia 'u' y su frente hacia 'f'
    u = Vector(u).normalized()
    f = Vector(f or (0.0, -1.0, 0.0))
    f = (f - u * f.dot(u)).normalized()
    b = math.radians(BIDON_GIRO)
    k = f * math.cos(b) - u * math.sin(b)
    h = f * math.sin(b) + u * math.cos(b)
    P = Vector(C) + k.cross(h) * BIDON_RADIO + h * 0.01
    return dict(en=en, P=tuple(P), h=tuple(h), k=tuple(k), polo=polo)


# la izquierda del otro lado del bidón, palma contra palma
_EN_BIDON = dict(en='Arma.R', P=(-2 * BIDON_RADIO, 0.0, -0.01), nud=(0.0, 1.0, 0.0), dor=(-1.0, 0.0, 0.0), off=(0, 0.085, -0.035),
                 polo=(1.0, 0.15, -0.45))


def _bidon_en_boca(cab, empina):
    # la boca del bidón en los labios; 'empina': grados que apunta para abajo (en el mundo), con la cabeza en 'cab'
    a = math.radians(empina)
    u = INCL(-cab) @ Vector((0.0, math.cos(a), -math.sin(a)))
    f = INCL(-cab) @ Vector((0.0, math.sin(a), math.cos(a)))
    c = BOCA_HEROE + Vector((0, -0.004, -0.006)) - u * BIDON_PICO
    return _bidon(tuple(c), u, f, 'cabeza', (-1.0, 0.05, -0.12))


def _arma_bidon():
    fin = pose_arma('Objeto', 0)
    dR = dL = (26, 10)
    k2 = dict(_OBJ, L=_EN_BIDON, dR=dR, dL=dL)
    kb = dict(k2, L=dict(_EN_BIDON, polo=(1.0, 0.05, -0.12)))

    def tr(inc, cab, c, sh, empina, lad=0.0):
        return postura(**dict(kb, c=c, col=(0, inc, lad), cab=(cab, 0, lad), sh=(sh, sh), sa=(5, 5), R=_bidon_en_boca(cab, empina)))
    t = {
        0: fin,
        # lo agarra con las dos y el peso lo dobla
        9: postura(**dict(k2, c=(-0.005, -0.01, -0.085), col=(0, 16, 0), cab=(24, 0, 0), sh=(-4, -4), sa=(8, 8),
                          R=_bidon((0.0, -0.37, 1.06), (0.0, -0.10, 1.0)))),
        17: postura(**dict(k2, c=(-0.005, 0.02, -0.015), col=(0, -6, 0), cab=(6, 0, 0), sh=(9, 9), sa=(5, 5),
                           R=_bidon((0.0, -0.37, 1.34), (0.0, 0.30, 1.0)))),
        25: tr(-5, -6, (-0.005, 0.015, -0.035), 10, -14),
        31: tr(-8, -12, (-0.005, 0.025, -0.035), 12, 2),
    }
    # cuatro tragos: en cada uno se hunde y suelta, y entre uno y otro empina un poco más
    for i, f in enumerate((36, 53, 70, 87)):
        e = i * 1.8
        ld = (2.5, -2.5)[i % 2]
        t[f] = tr(-5 - e, -8 - e, (-0.005, 0.01, -0.065), 8, 2 + i * 5, ld)
        t[f + 4] = tr(-12 - e, -20 - e, (-0.005, 0.035, -0.02), 17, 12 + i * 5, ld)
        t[f + 11] = tr(-10 - e, -16 - e, (-0.005, 0.028, -0.03), 13, 9 + i * 5, 0.0)
    t.update({
        104: postura(**dict(k2, c=(-0.005, -0.01, -0.08), col=(0, 14, 0), cab=(18, 0, 0), sh=(-2, -2), sa=(6, 6),
                            R=_bidon((-0.005, -0.36, 1.11), (0.0, 0.0, 1.0)))),
        # se limpia la boca con el dorso de la izquierda
        109: postura(**dict(_OBJ, c=(-0.012, 0.0, -0.045), col=(-8, 5, 2), cab=(8, 3, 0), sh=(9, 0), dR=(40, 20),
                            R=_bidon((-0.10, -0.36, 1.08), (0.0, 0.0, 1.0), (0.25, -1.0, 0.0)),
                            L=dict(en='cabeza', P=(-0.005, -0.215, 1.650), nud=(-1.0, -0.05, 0.12), dor=(0.0, 1.0, 0.1),
                                   off=(0, 0.045, 0.012), polo=(1.0, 0.0, 0.1)), dL=(55, 25))),
        113: postura(**dict(_OBJ, c=(-0.012, 0.0, -0.035), col=(-9, 2, 1), cab=(2, 14, -3), sh=(11, 0), dR=(40, 20),
                            R=_bidon((-0.10, -0.36, 1.08), (0.0, 0.0, 1.0), (0.25, -1.0, 0.0)),
                            L=dict(en='cabeza', P=(0.08, -0.20, 1.645), nud=(-1.0, -0.25, 0.15), dor=(-0.2, 1.0, 0.1),
                                   off=(0, 0.045, 0.012), polo=(1.0, 0.0, 0.0)), dL=(55, 25))),
        120: fin})
    return 120, Secuencia(t, 120, retraso=0.8, junta={0: 0, 5: 0, 9: 1, 104: 1, 106.5: 0, 120: 0})


# Vendarse el antebrazo izquierdo: el antebrazo cruza adelante del pecho y la derecha, con el rollo, le da vueltas
# alrededor de la muñeca pasando por delante del puño. 12 cuadros la vuelta; del 14 al 62 son 4 vueltas justas (ese
# tramo se puede repetir). Después da dos tirones para ajustar el nudo.
VENDA_BUCLE = (14, 62)


def _pose_venda(f):
    v = 2 * math.pi * (f - 14) / 12.0             # la vuelta
    u = 2 * math.pi * (f - 14) / 48.0             # el vaivén lento que corre la venda a lo largo del antebrazo
    W = Vector((0.045, -0.396, 1.230 + 0.012 * math.sin(v + 0.6)))
    q = dict(_OBJ, c=(-0.012 + 0.008 * math.cos(v), 0.004 * math.sin(v), -0.042 + 0.006 * math.sin(v)),
             col=(5 + 3.0 * math.cos(v), 7 + 1.5 * math.sin(v), -3), cab=(23 + 2 * math.sin(v), 9 + 2.5 * math.cos(u), -5),
             sh=(5 + 2 * math.sin(v), 5 + 5 * math.sin(v)), sa=(5, 8 + 4 * math.cos(v)),
             L=dict(P=tuple(W + Vector((-0.085, -0.02, 0.012))), nud=(-1.0, -0.22, 0.12 + 0.06 * math.sin(v)), dor=(0.0, -0.25, 1.0),
                    polo=(0.9, 0.5, -0.35)), dL=(80, 20), dR=(48, 30, 40))
    # el rollo gira en el plano que corta al antebrazo: cos adelante, sen arriba
    r = 0.108
    ey, ez = -math.cos(v), math.sin(v)
    x = 0.012 + 0.018 * math.sin(u)             # (el antebrazo va en diagonal: el centro lo sigue)
    P = W + Vector((x - 0.02, 0.6 * x + r * ey, r * ez + 0.004))
    radial = Vector((0.0, ey, ez))
    nud = Vector((1.0, -0.10, 0.0)) - radial * 0.30
    dor = Vector((-0.25, -0.75, 0.55)) + radial * 0.75
    q['R'] = dict(P=tuple(P), nud=tuple(nud), dor=tuple(dor), polo=(-1.0, 0.35, -0.35 + 0.25 * math.sin(v)), reparto=0.6)
    return postura(**q)


def _arma_vendar():
    fin = pose_arma('Objeto', 0)
    a, b = VENDA_BUCLE
    t = {0: fin}
    # levanta el brazo y lo mira antes de empezar
    t[7] = postura(**dict(_OBJ, c=(-0.012, 0.0, -0.03), col=(8, 1, -3), cab=(16, 12, -4), sh=(8, 2), sa=(5, 5),
                          L=dict(P=(0.0, -0.36, 1.27), nud=(-1.0, -0.3, 0.25), dor=(0.0, -0.4, 1.0), polo=(0.9, 0.5, -0.35)), dL=(70, 20),
                          R=dict(P=(-0.17, -0.38, 1.17), nud=(0.75, -0.65, 0.0), dor=(-0.5, -0.4, 0.7), polo=(-1.0, 0.35, -0.5)),
                          dR=(48, 30, 40)))
    f = a - 1.5                       # una clave de más en cada punta: el tramo que se repite cierra justo
    while f <= b + 1.5:
        t[f] = _pose_venda(f)
        f += 1.5
    tenso = dict(_OBJ, dL=(86, 22), dR=(72, 40, 60))

    def tiron(sep, z, incl, cz, sh):
        return postura(**dict(tenso, c=(-0.012, 0.0, cz), col=(3, incl, 2), cab=(20 + incl, 4, 5), sh=(sh, sh), sa=(2, 2),
                              L=dict(P=(0.03 + sep, -0.36, z), nud=(-0.95, -0.4, 0.1), dor=(0.0, -0.2, 1.0), polo=(1.0, 0.4, -0.1)),
                              R=dict(P=(-0.09 - sep, -0.375, z + 0.03), nud=(0.9, -0.5, 0.0), dor=(-0.35, -0.3, 0.9), polo=(-1.0, 0.4, 0.0))))
    t[66] = tiron(-0.005, 1.21, 8, -0.045, 3)
    t[69] = tiron(0.075, 1.24, 1, -0.022, 10)
    t[72] = tiron(0.020, 1.21, 7, -0.040, 4)
    t[75] = tiron(0.095, 1.25, -1, -0.018, 12)
    t[84] = fin
    return 84, Secuencia(t, 84, retraso=0.35, secas=(69, 75))


# Botiquín: la caja abrazada contra la panza con el brazo izquierdo y la derecha que revuelve adentro. Se repite (2 s).
BOTIQUIN_ESCALA = 0.70


def _caja_botiquin(f=0):
    # la caja en los ejes del pecho en reposo (centro del modelo)
    w = 2 * math.pi * f / 48
    return Matrix.Translation((-0.005, -0.300 - 0.004 * math.sin(2 * w), 1.125 + 0.006 * math.sin(2 * w + 1))) @ \
        (GIRO(14) @ INCL(8 + 1.5 * math.sin(2 * w)) @ LADEO(-3 + 2.5 * math.sin(w))).to_4x4()


def _pose_botiquin(f):
    f = f % 48
    w = 2 * math.pi * f / 48
    C = _caja_botiquin(f)
    X = C.to_3x3()
    # la mano: entra, revuelve, sale a mirar lo que agarró, vuelve a entrar más a la izquierda
    pos = _MANO_BOTIQUIN(f)
    P = C @ Vector(pos[:3])
    nud = X @ Vector((pos[3], pos[4], pos[5]))
    dor = X @ Vector((-0.75, -0.65, 0.12))
    L = C @ Vector((0.060, -0.090, -0.035))
    return postura(**dict(
        _OBJ, c=(-0.012 + 0.006 * math.sin(w), 0.0, -0.045 + 0.005 * math.sin(2 * w)),
        col=(3 - 3 * math.sin(w), 6 + pos[6] * 0.25, -2 + 2 * math.sin(w)),
        cab=(20 + pos[6] * 0.6, 3 + 6 * math.sin(w + 0.6), -3), sh=(4, 3 + pos[7]), sa=(8, 6),
        L=dict(P=tuple(L), nud=tuple(X @ Vector((-1.0, 0.03, -0.08))), dor=tuple(X @ Vector((0.0, -1.0, -0.25))), off=OFF_PALMA,
               polo=(1.0, 0.30, -0.35)), dL=(24, 18),
        R=dict(P=tuple(P), nud=tuple(nud), dor=tuple(dor), polo=(-1.0, 0.35, 0.05 + pos[7] * 0.03)), dR=(pos[8], 26, pos[8] - 8)))


# x, y, z sobre la caja, nudillos (3), cuánto se agacha a mirar, hombro, dedos
_MANO_BOTIQUIN = Canal([0, 5, 9, 13, 20, 27, 32, 36, 40, 44], [
    (-0.055, -0.005, 0.150, 0.25, -0.15, -1.0, 6, 0, 30),
    (-0.020, -0.010, 0.140, 0.45, -0.10, -1.0, 7, 1, 52),
    (-0.065, -0.005, 0.146, 0.15, -0.20, -1.0, 6, 0, 30),
    (-0.030, -0.010, 0.142, 0.40, -0.10, -1.0, 6, 1, 58),
    (-0.075, -0.040, 0.262, 0.75, -0.55, -0.35, -6, 7, 62),
    (-0.065, -0.040, 0.250, 0.70, -0.60, -0.45, -5, 6, 62),
    (0.015, -0.005, 0.152, 0.35, -0.15, -1.0, 6, 1, 24),
    (0.040, -0.010, 0.142, 0.50, -0.10, -1.0, 7, 0, 54),
    (-0.005, -0.005, 0.148, 0.20, -0.20, -1.0, 6, 1, 30),
    (-0.035, -0.010, 0.143, 0.45, -0.10, -1.0, 7, 0, 50)], 48)


CURAR = {'BeberFrasco': _arma_frasco(), 'BeberBidon': _arma_bidon(), 'Vendar': _arma_vendar(), 'Botiquin': (48, _pose_botiquin)}


# ---------------------------------------------------------------------------
# 4. ELIMINADO. Cuerpo entero, una vez. El golpe lo congela dos cuadros, se desarma, y a los 0,46 s (cuadro 11) el dron
# de rescate lo engancha del pecho con el haz: el pecho tira para arriba y el resto cuelga (cada parte llega tarde).
# Desde 0,8 s el juego lo deshace en luz; igual sigue subiendo hasta el final.
_FLOJA = dict(dL=(28, 14), dR=(24, 12))


def _flotar(s, **k):
    # colgado del haz: s (0..1) cuánto subió. El pecho queda arriba, la cabeza caída atrás, brazos y piernas colgando.
    z = lerp(-0.18, 0.58, s)
    q = dict(_FLOJA, c=(0.0, lerp(0.02, -0.10, s), z), h=(lerp(2, 7, s), 2, lerp(-6, -30, s)),
             col=(lerp(2, 5, s), lerp(-24, -52, s), 4), cab=(lerp(-30, -84, s), 10, 9),
             pL=(0.17, lerp(0.04, -0.02, s), z + 0.02), pR=(0.10, lerp(0.12, 0.20, s), z + lerp(0.08, 0.17, s)), fL=(50, 10, 14),
             fR=(72, 0, 18),
             kL=(0.25, -1.0, 0.1), kR=(0.1, -1.0, 0.1), sh=(-8, -8),
             wL=((lerp(0.17, 0.30, s), lerp(0.05, 0.14, s), lerp(-0.49, -0.42, s)), (0.5, 0.8, 0.0)),
             wR=((lerp(0.22, 0.24, s), lerp(0.09, 0.22, s), lerp(-0.46, -0.41, s)), (0.6, 0.9, 0.0)))
    q.update(k)
    return postura(**q)


def _arma_eliminado():
    de_rodillas = dict(pL=(0.14, 0.27, 0.07), pR=(0.17, 0.24, 0.07), fL=(72, 4, -52), fR=(72, 10, -52),
                       kL=(0.5, -1.0, -0.5), kR=(0.6, -1.0, -0.5))
    t = {
        0: postura(c=(0.0, 0.01, -0.05), h=(0, 0, -2), col=(8, -6, 4), cab=(6, -4, 0), pL=(0.14, -0.05, 0), pR=(0.15, 0.05, 0),
                   mL=(0.20, -0.20, -0.30), mR=(0.20, -0.20, -0.30), oL=(1, .5, 0), oR=(1, .5, 0), dL=(20, 10), dR=(20, 10)),
        # el golpe: arqueado, en puntas de pie, los brazos y los dedos abiertos
        1.5: postura(c=(0.0, 0.05, -0.02), h=(4, 0, 6), col=(14, -20, 7), cab=(-26, -10, -8), pL=(0.15, -0.06, 0),
                     pR=(0.16, 0.06, 0), fL=(14, 8, 0), fR=(26, 10, 0), mL=(0.37, -0.10, 0.10), mR=(0.40, -0.04, -0.02),
                     oL=(0.4, 0.5, -1), oR=(0.4, 0.5, -1), dL=(-4, -8), dR=(-4, -8), sh=(16, 14),
                     rL=((0.6, -0.4, 0.9), (0.2, 1.0, 0.2)), rR=((0.8, -0.3, 0.7), (0.0, 1.0, 0.3))),
        3.5: postura(c=(0.0, 0.055, -0.03), h=(5, 0, 7), col=(15, -22, 8), cab=(-30, -10, -9), pL=(0.15, -0.06, 0),
                     pR=(0.16, 0.06, 0), fL=(12, 8, 0), fR=(28, 10, 0), mL=(0.38, -0.08, 0.12), mR=(0.41, -0.02, 0.0),
                     oL=(0.4, 0.5, -1), oR=(0.4, 0.5, -1), dL=(-4, -8), dR=(-4, -8), sh=(17, 15),
                     rL=((0.6, -0.4, 0.9), (0.2, 1.0, 0.2)), rR=((0.8, -0.3, 0.7), (0.0, 1.0, 0.3))),
        # se aflojan las rodillas (los brazos se quedan arriba: los arrastra la caída)
        6: postura(c=(-0.01, 0.04, -0.27), h=(6, 3, 4), col=(8, 2, 6), cab=(4, -4, -4), pL=(0.15, 0.02, 0.0),
                   pR=(0.17, 0.06, 0.0), fL=(38, 6, 0), fR=(44, 10, 0), kL=(-0.1, -1, 0), kR=(-0.1, -1, 0),
                   mL=(0.32, -0.12, -0.02), mR=(0.36, -0.10, -0.05), oL=(0.8, 0.2, 0.6), oR=(0.8, 0.2, 0.6), dL=(14, 6), dR=(14, 6),
                   sh=(14, 12)),
        # rodillas al piso: rebota y se desploma para adelante
        8.5: postura(**dict(de_rodillas, c=(-0.01, 0.10, -0.555), h=(4, 2, 8), col=(4, 22, 4), cab=(26, 0, 4),
                            wL=((0.24, -0.20, -0.34), (0.9, 0.3, 0.2)), wR=((0.26, -0.18, -0.34), (0.9, 0.3, 0.2)), sh=(4, 4),
                            **_FLOJA)),
        11: postura(**dict(de_rodillas, c=(-0.01, 0.13, -0.57), h=(3, 2, 14), col=(2, 42, 6), cab=(66, 2, 9),
                           wL=((0.10, -0.12, -0.50), (0.7, 0.7, 0.0)), wR=((0.13, -0.08, -0.50), (0.7, 0.7, 0.0)), sh=(-10, -8),
                           **_FLOJA)),
        # ¡zas! el haz tira del pecho: primero se endereza el torso, la cabeza queda colgando
        14: postura(**dict(de_rodillas, c=(0.0, 0.05, -0.47), h=(3, 2, 2), col=(3, 2, 5), cab=(34, 4, 10),
                           wL=((0.13, -0.10, -0.51), (0.7, 0.7, 0.0)), wR=((0.16, -0.05, -0.50), (0.7, 0.7, 0.0)), sh=(-4, -4),
                           **_FLOJA)),
        # despega: las puntas de los pies se arrastran
        19: _flotar(0.0, pL=(0.14, 0.20, 0.11), pR=(0.15, 0.24, 0.14), fL=(74, 6, -30), fR=(76, 6, -30), cab=(-22, 8, 10)),
        25: _flotar(0.45, pR=(0.12, 0.14, 0.24)),
        31: _flotar(0.82),
        36: _flotar(1.0, h=(9, 3, -34), col=(7, -55, 5), cab=(-88, 12, 10)),
    }
    el = Secuencia(t, 36, secas=(1.5, 8.5), retraso=1.0)

    # hacia atrás: el golpe lo levanta de los pies, cae sentado y rebota la espalda, patas para arriba
    t2 = {
        0: t[0],
        1.5: postura(c=(0.0, 0.07, -0.06), h=(0, 0, -6), col=(-6, 14, 0), cab=(24, 0, 0), pL=(0.14, -0.06, 0), pR=(0.15, 0.04, 0),
                     fL=(-6, 8, 0), fR=(-4, 8, 0), mL=(0.16, -0.46, 0.02), mR=(0.18, -0.46, -0.03), oL=(1, .3, -.3), oR=(1, .3, -.3),
                     dL=(-4, -8), dR=(-4, -8), sh=(6, 6), sa=(12, 12)),
        3: postura(c=(0.0, 0.10, -0.08), h=(0, 0, -8), col=(-6, 14, 0), cab=(26, 0, 0), pL=(0.14, -0.06, 0), pR=(0.15, 0.04, 0),
                   fL=(-14, 8, 0), fR=(-10, 8, 0), mL=(0.16, -0.47, 0.04), mR=(0.18, -0.47, -0.01), oL=(1, .3, -.3), oR=(1, .3, -.3),
                   dL=(-4, -8), dR=(-4, -8), sh=(6, 6), sa=(12, 12)),
        5.5: postura(c=(0.0, 0.26, -0.40), h=(0, 0, -30), col=(-4, -14, 0), cab=(6, 0, 0), pL=(0.16, -0.14, 0.10), pR=(0.16, -0.02, 0.04),
                     fL=(-34, 8, 0), fR=(-26, 8, 0), kL=(0.3, -0.9, 0.6), kR=(0.3, -0.9, 0.6), mL=(0.24, -0.42, 0.14), mR=(0.27, -0.40, 0.10), oL=(1, .3, -.3), oR=(1, .3, -.3),
                     dL=(0, -4), dR=(0, -4), sh=(8, 8), sa=(8, 8)),
        # cola al piso
        8: postura(c=(0.0, 0.36, -0.895), h=(0, 0, -62), col=(-2, -46, 2), cab=(-20, 0, 0), pL=(0.20, -0.32, 0.50), pR=(0.19, -0.36, 0.30),
                   fL=(-62, 10, 0), fR=(-54, 10, 0), kL=(0.5, -0.5, 1), kR=(0.5, -0.5, 1), wL=((0.38, -0.10, 0.20), (0.6, 0.4, -0.4)), wR=((0.40, -0.06, 0.12), (0.6, 0.4, -0.4)),
                   dL=(4, 0), dR=(4, 0), sh=(8, 8)),
        11: postura(c=(0.0, 0.36, -0.86), h=(0, 0, -76), col=(0, -70, 4), cab=(-58, 4, 6), pL=(0.22, -0.36, 0.24), pR=(0.20, -0.36, 0.03), kL=(0.6, -0.4, 1), kR=(0.6, -0.4, 1),
                    fL=(-30, 14, 0), fR=(-22, 16, 0), wL=((0.42, -0.05, -0.12), (0.5, 0.6, 0.2)), wR=((0.44, 0.0, -0.13), (0.5, 0.6, 0.2)),
                    **_FLOJA),
        # el haz lo levanta del pecho como un muñeco: talones a la rastra
        14: postura(kL=(0.5, -0.7, 0.8), kR=(0.6, -0.7, 0.8), c=(0.0, 0.26, -0.70), h=(2, 0, -52), col=(2, -50, 5), cab=(-74, 6, 8), pL=(0.18, -0.34, 0.0), pR=(0.17, -0.40, 0.0),
                    fL=(-8, 14, 0), fR=(-8, 16, 0), wL=((0.26, 0.10, -0.43), (0.6, 0.8, 0.0)), wR=((0.28, 0.13, -0.42), (0.6, 0.8, 0.0)),
                    **_FLOJA),
        19: _flotar(0.0, pL=(0.15, -0.14, 0.09), pR=(0.14, -0.08, 0.11), fL=(34, 8, 6), fR=(44, 8, 6), c=(0.0, 0.06, -0.12),
                    h=(2, 2, -26), col=(2, -40, 4), cab=(-70, 8, 9)),
        25: _flotar(0.45, cab=(-76, 10, 9)),
        31: _flotar(0.82),
        36: t[36],
    }
    at = Secuencia(t2, 36, secas=(1.5, 8), retraso=1.0)
    return {'Eliminado': (36, el), 'EliminadoAtras': (36, at)}


ELIMINADO = _arma_eliminado()


# ---------------------------------------------------------------------------
# 5. PLANOS. La izquierda sostiene el tablero (42 x 30 x 1,2 cm) de canto, con los dedos abajo y el pulgar arriba; la
# derecha lleva el lápiz como para escribir. El tablero manda: la mano izquierda se calcula desde él (PLANO_EN_MANO,
# en los ejes de Hand.L) y la derecha pone la punta del lápiz sobre el papel. Ejes del tablero: X ancho (hacia la
# izquierda del héroe), Y largo (hacia afuera, arriba de la hoja), Z la cara dibujada.
TABLERO = (0.42, 0.30, 0.012)
LAPIZ = 0.13                                    # de los dedos a la punta


def _tablero(C, incl, giro=0.0, ladeo=0.0):
    # centro (ejes del pecho en reposo) y cuánto se levanta el borde de arriba hacia el héroe (0 = acostado)
    R = GIRO(giro) @ LADEO(ladeo) @ INCL(-incl) @ Matrix(((-1, 0, 0), (0, -1, 0), (0, 0, 1)))
    # X del tablero = derecha del dibujo; el héroe lo mira desde +Y: derecha de la hoja = su derecha (-X)
    return Matrix.Translation(Vector(C)) @ R.to_4x4()


def _mano_tablero():
    # la izquierda en el borde izquierdo del héroe: palma arriba, los dedos abajo hacia el centro y adelante, y el
    # pulgar por afuera del canto, encima de la hoja
    R = rot_mano(Vector((0.62, 0.78, -0.10)), Vector((-0.35, 0.0, -1.0)))
    P = Vector((-0.190, -0.035, -0.045))
    return Matrix.Translation(P - R @ Vector((0, 0.075, -0.012))) @ R.to_4x4()


DEDOS_TABLERO = (-9, 42)
PLANO_EN_MANO = _mano_tablero().inverted()      # el tablero en los ejes de Hand.L (cabeza del hueso)


def _pose_plano(C, incl, punta, giro=0.0, ladeo=0.0, alto=0.0, **k):
    # punta: (x, y) sobre la hoja en metros desde el centro (x a la derecha del héroe, y hacia arriba de la hoja)
    q = dict(PIES_ARMA, rep=REP_TORSO, c=(-0.012, 0.0, -0.03), h=(-2, -1.2, 0), dL=DEDOS_TABLERO, dR=(46, 34, 40, 62), sa=(4, 5))
    q.update(k)
    p0 = postura(**q)                           # solo para saber dónde queda el pecho
    D = p0.delta('Spine2')
    T = D @ _tablero(C, incl, giro, ladeo)
    ML = T @ _mano_tablero()
    X = T.to_3x3()
    n = X @ Vector((0, 0, 1))
    eje = (X @ Vector((0.42, -0.50, 0.85))).normalized()        # el lápiz acostado hacia la derecha y el cuerpo
    pt = T @ Vector((punta[0], punta[1], TABLERO[2] / 2 + alto))
    agarre = pt + eje * LAPIZ
    nud = (X @ Vector((-0.55, 0.75, -0.35))).normalized()
    dor = (X @ Vector((0.55, 0.25, 0.85))).normalized()
    RR = rot_mano(nud, dor)
    q['L'] = dict(en='mundo', P=tuple(ML.to_translation()), nud=tuple(ML.to_3x3().col[1]), dor=tuple(ML.to_3x3().col[2]), off=(0, 0, 0),
                  polo=(0.7, 0.5, -0.9))
    q['R'] = dict(en='mundo', P=tuple(agarre), nud=tuple(RR.col[1]), dor=tuple(RR.col[2]), off=OFF_LAPIZ, polo=(-0.9, 0.3, -0.7))
    return postura(**q)


OFF_LAPIZ = (-0.012, 0.115, -0.045)             # las yemas de índice y pulgar, en los ejes de Hand.R


def _arma_planos():
    C = (0.055, -0.40, 1.235)
    w = 2 * math.pi

    def sostener(f):
        t = f / 72
        br = math.sin(w * t)
        # la punta espera y da dos toquecitos
        toque = sum(_campana(f - c, 1.6) for c in (40, 46))
        return _pose_plano((C[0], C[1] - 0.003 * br, C[2] + 0.006 * br), 22, (0.075 + 0.012 * math.sin(w * t + 1), -0.01),
                           alto=0.035 - 0.033 * toque, ladeo=1.2 * math.sin(w * t + 0.8),
                           c=(-0.012 + 0.005 * math.sin(w * t + 0.7), 0.0, -0.03 + 0.003 * br), col=(-4, 5 - 0.8 * br, 0),
                           cab=(15 + 1.2 * math.sin(w * t - 0.6) + 2 * toque, 3 + 3 * math.sin(w * t), 0), sh=(1.5 + br, 1.5 + br))

    s0 = sostener(0)
    # clava la pieza: la derecha firma y suelta un golpe seco hacia adelante, el tablero salta
    colocar = Secuencia({
        0: s0,
        1.6: _pose_plano((C[0] + 0.015, C[1] - 0.055, C[2] + 0.055), 38, (0.12, 0.10), alto=0.09, c=(-0.012, -0.012, -0.045),
                         col=(9, 9, -2), cab=(4, 2, 0), sh=(5, 7), sa=(7, 13)),
        5: s0}, 5, secas=(1.6,), retraso=0.0)

    def editar(f):
        t = f / 36
        # traza una línea de ida, levanta, y otra de vuelta más abajo
        x = 0.075 * math.cos(w * t)
        y = 0.045 * math.sin(w * t) + 0.02 * math.sin(2 * w * t)
        lev = 0.022 * max(0.0, math.sin(w * t - 0.3)) ** 2
        return _pose_plano((0.05, -0.355, 1.30), 42, (0.03 + x, 0.01 + y), alto=0.001 + lev, ladeo=1.5 * math.sin(w * t),
                           c=(-0.012 + 0.004 * math.sin(w * t), 0.0, -0.036 + 0.002 * math.cos(2 * w * t)),
                           col=(-5 - 2.5 * math.cos(w * t), 9, 0), sh=(3, 4 - 1.5 * math.cos(w * t)),
                           cab=(22 + 1.5 * math.sin(2 * w * t), 2 - 5 * math.cos(w * t), 3))
    return {'PlanoSostener': (72, sostener), 'PlanoColocar': (5, colocar), 'PlanoEditar': (36, editar)}


PLANOS = _arma_planos()


# ---------------------------------------------------------------------------
# 6. VICTORIA. Cuerpo entero, 4 s y se repite (120 pulsos por minuto): salto con el puño, los dos puños al cielo, el
# "¡vamos!" con los codos atrás, y señala al cielo con una mano y después con las dos.
_PIE_AFUERA = dict(fL=(0, 12, 0), fR=(0, 12, 0), kL=(0.5, -1.0, 0.0), kR=(0.5, -1.0, 0.0))
_PUNO_CIELO = ((0.05, -0.15, 1.0), (0.5, 0.9, 0.0))
_PUNO_CODO = ((-0.15, -1.0, 0.35), (0.8, -0.1, 0.5))
_INDICE_CIELO = ((0.12, -0.18, 1.0), (0.3, 1.0, 0.1))


def _arma_victoria():
    puno = (88, 6)
    dedo = (86, 45, 2, 86)
    t = {
        # toma envión
        0: postura(**dict(_PIE_AFUERA, c=(0.0, 0.02, -0.17), h=(-6, 0, 10), col=(-12, 20, 4), cab=(10, -4, 0), pL=(0.17, -0.04, 0),
                          pR=(0.17, 0.04, 0), mR=(0.10, -0.12, -0.26), oR=(0.5, 1, 0), rR=_PUNO_CODO, mL=(0.05, -0.32, -0.20),
                          oL=(0.9, 0.5, -0.3), rL=_PUNO_CODO, dL=puno, dR=puno, sh=(4, -2))),
        # se estira: el puño sube pegado al cuerpo
        3: postura(**dict(_PIE_AFUERA, c=(0.0, 0.0, -0.01), h=(0, 0, 3), col=(6, 4, 6), cab=(-8, -6, 0), pL=(0.17, -0.04, 0),
                          pR=(0.17, 0.04, 0), fL=(26, 10, 0), fR=(34, 10, 0), mR=(0.06, -0.31, 0.10), oR=(0.7, 0.5, -0.8), rR=((-0.1, -0.45, 1.0), (0.6, 0.7, 0.3)),
                          mL=(0.13, -0.08, -0.32), oL=(0.8, 0.8, -0.1), rL=_PUNO_CODO, dL=puno, dR=puno, sh=(0, 9))),
        # salto con el puño al cielo
        6: postura(**dict(_PIE_AFUERA, c=(0.0, -0.01, 0.13), h=(5, 0, -4), col=(20, -10, 8), cab=(-22, -8, 0), pL=(0.17, 0.02, 0.10),
                          pR=(0.13, 0.16, 0.26), fL=(38, 8, 0), fR=(58, 8, 0), mR=(0.03, -0.10, 0.53), oR=(0.9, 0.3, -0.2), rR=_PUNO_CIELO,
                          mL=(0.16, 0.12, -0.30), oL=(0.6, 1, 0.1), rL=_PUNO_CODO, dL=puno, dR=puno, sh=(-4, 20))),
        # cae y baja el codo con todo
        11: postura(**dict(_PIE_AFUERA, c=(0.0, 0.0, -0.13), h=(-2, 0, 6), col=(-6, 14, 2), cab=(6, 0, 0), pL=(0.21, -0.05, 0),
                           pR=(0.21, 0.05, 0), mR=(0.20, -0.18, -0.02), oR=(0.9, 0.5, -0.8), rR=_PUNO_CIELO, mL=(0.18, -0.06, -0.24),
                           oL=(0.8, 0.9, -0.2), rL=_PUNO_CODO, dL=puno, dR=puno, sh=(2, 4))),
        14: postura(**dict(_PIE_AFUERA, c=(0.0, 0.01, -0.18), h=(0, 0, 11), col=(0, 22, 0), cab=(16, 0, 0), pL=(0.21, -0.05, 0),
                           pR=(0.21, 0.05, 0), mR=(0.12, -0.22, -0.16), oR=(0.9, 0.7, -0.5), rR=_PUNO_CODO, mL=(0.12, -0.22, -0.16),
                           oL=(0.9, 0.7, -0.5), rL=_PUNO_CODO, dL=puno, dR=puno, sh=(2, 2))),
        # los dos puños arriba, en V, en puntas de pie
        20: postura(**dict(_PIE_AFUERA, c=(0.0, -0.03, 0.0), h=(0, 0, -3), col=(0, -15, 0), cab=(-28, 0, 0), pL=(0.21, -0.05, 0),
                           pR=(0.21, 0.05, 0), fL=(26, 12, 0), fR=(26, 12, 0), mR=(0.26, -0.03, 0.46), oR=(1, 0.3, -0.3), rR=_PUNO_CIELO,
                           mL=(0.26, -0.03, 0.46), oL=(1, 0.3, -0.3), rL=_PUNO_CIELO, dL=puno, dR=puno, sh=(18, 18))),
        27: postura(**dict(_PIE_AFUERA, c=(0.0, -0.03, -0.02), h=(0, 0, -3), col=(3, -17, 0), cab=(-31, 4, 0), pL=(0.21, -0.05, 0),
                           pR=(0.21, 0.05, 0), fL=(18, 12, 0), fR=(18, 12, 0), mR=(0.29, 0.0, 0.44), oR=(1, 0.3, -0.3), rR=_PUNO_CIELO,
                           mL=(0.29, 0.0, 0.44), oL=(1, 0.3, -0.3), rL=_PUNO_CIELO, dL=puno, dR=puno, sh=(20, 20))),
        # ¡vamos!: se clava abajo con los codos atrás
        33: postura(**dict(_PIE_AFUERA, c=(0.0, 0.02, -0.21), h=(0, 0, 9), col=(0, 14, 0), cab=(-6, 0, 0), pL=(0.23, -0.05, 0),
                           pR=(0.23, 0.05, 0), mR=(0.19, -0.03, -0.22), oR=(0.7, 1, 0.1), rR=_PUNO_CODO, mL=(0.19, -0.03, -0.22),
                           oL=(0.7, 1, 0.1), rL=_PUNO_CODO, dL=puno, dR=puno, sh=(6, 6))),
        37: postura(**dict(_PIE_AFUERA, c=(0.0, 0.02, -0.17), h=(0, 0, 7), col=(0, 8, 0), cab=(-10, 0, 0), pL=(0.23, -0.05, 0),
                           pR=(0.23, 0.05, 0), mR=(0.20, 0.0, -0.21), oR=(0.7, 1, 0.1), rR=_PUNO_CODO, mL=(0.20, 0.0, -0.21),
                           oL=(0.7, 1, 0.1), rL=_PUNO_CODO, dL=puno, dR=puno, sh=(9, 9))),
        40: postura(**dict(_PIE_AFUERA, c=(0.03, 0.02, -0.20), h=(6, 0, 9), col=(16, 16, -4), cab=(12, 4, 0), pL=(0.23, -0.05, 0),
                           pR=(0.23, 0.05, 0), mR=(0.02, -0.28, -0.32), oR=(0.9, 0.6, -0.2), rR=_PUNO_CODO, mL=(0.13, 0.0, -0.36),
                           oL=(0.9, 0.7, 0), dL=(40, 20), dR=dedo, sh=(2, 0))),
        # señala al cielo, la izquierda en la cintura, el peso en la derecha
        47: postura(**dict(_PIE_AFUERA, c=(-0.085, 0.0, -0.045), h=(-8, -6, 0), col=(-18, -13, -7), cab=(-32, -20, -6), pL=(0.23, -0.05, 0),
                           pR=(0.21, 0.05, 0), fL=(24, -4, 0), kL=(-0.1, -1, 0), mR=(0.17, -0.12, 0.50), oR=(0.9, 0.3, -0.4),
                           rR=_INDICE_CIELO, dR=dedo, sh=(4, 18), **_MANO_CINTURA)),
        53: postura(**dict(_PIE_AFUERA, c=(-0.08, 0.0, -0.075), h=(-8, -5, 0), col=(-16, -9, -6), cab=(-24, -18, -5), pL=(0.23, -0.05, 0),
                           pR=(0.21, 0.05, 0), fL=(20, -4, 0), kL=(-0.1, -1, 0), mR=(0.18, -0.20, 0.40), oR=(0.9, 0.3, -0.4),
                           rR=_INDICE_CIELO, dR=dedo, sh=(3, 11), **_MANO_CINTURA)),
        58: postura(**dict(_PIE_AFUERA, c=(-0.09, 0.0, -0.035), h=(-9, -6, 0), col=(-20, -15, -8), cab=(-35, -20, -6), pL=(0.23, -0.05, 0),
                           pR=(0.21, 0.05, 0), fL=(26, -4, 0), kL=(-0.1, -1, 0), mR=(0.19, -0.10, 0.50), oR=(0.9, 0.3, -0.4),
                           rR=_INDICE_CIELO, dR=dedo, sh=(4, 20), **_MANO_CINTURA)),
        66: postura(**dict(_PIE_AFUERA, c=(-0.09, 0.0, -0.045), h=(-9, -6, 0), col=(-20, -14, -8), cab=(-32, -14, -6), pL=(0.23, -0.05, 0),
                           pR=(0.21, 0.05, 0), fL=(24, -4, 0), kL=(-0.1, -1, 0), mR=(0.20, -0.08, 0.49), oR=(0.9, 0.3, -0.4),
                           rR=_INDICE_CIELO, dR=dedo, sh=(4, 19), **_MANO_CINTURA)),
        # junta y señala con las dos
        72: postura(**dict(_PIE_AFUERA, c=(0.0, 0.01, -0.16), h=(0, 0, 8), col=(0, 16, 0), cab=(8, 0, 0), pL=(0.21, -0.05, 0),
                           pR=(0.21, 0.05, 0), mR=(-0.02, -0.33, -0.12), oR=(0.9, 0.6, -0.5), rR=((0, -.5, .85), (1, 0, .3)), dR=dedo,
                           mL=(-0.02, -0.33, -0.12), oL=(0.9, 0.6, -0.5), rL=((0, -.5, .85), (1, 0, .3)), dL=dedo, sh=(4, 4))),
        78: postura(**dict(_PIE_AFUERA, c=(0.0, -0.03, -0.005), h=(0, 0, -3), col=(0, -17, 0), cab=(-34, 0, 0), pL=(0.21, -0.05, 0),
                           pR=(0.21, 0.05, 0), fL=(24, 12, 0), fR=(24, 12, 0), mR=(0.18, -0.08, 0.50), oR=(1, 0.3, -0.3), rR=_INDICE_CIELO,
                           dR=dedo, mL=(0.18, -0.08, 0.50), oL=(1, 0.3, -0.3), rL=_INDICE_CIELO, dL=dedo, sh=(19, 19))),
        86: postura(**dict(_PIE_AFUERA, c=(0.0, -0.03, -0.03), h=(0, 0, -3), col=(-3, -18, 0), cab=(-35, -5, 0), pL=(0.21, -0.05, 0),
                           pR=(0.21, 0.05, 0), fL=(14, 12, 0), fR=(14, 12, 0), mR=(0.21, -0.06, 0.48), oR=(1, 0.3, -0.3), rR=_INDICE_CIELO,
                           dR=dedo, mL=(0.21, -0.06, 0.48), oL=(1, 0.3, -0.3), rL=_INDICE_CIELO, dL=dedo, sh=(20, 20))),
    }
    t[91] = postura(**dict(_PIE_AFUERA, c=(0.0, 0.0, -0.10), h=(-3, 0, 4), col=(-6, 4, 2), cab=(-8, -4, 0), pL=(0.19, -0.045, 0),
                           pR=(0.19, 0.045, 0), fL=(4, 12, 0), fR=(4, 12, 0), mR=(0.12, -0.29, 0.06), oR=(0.8, 0.6, -0.7), rR=((-0.1, -0.5, 1.0), (0.8, 0.5, 0.2)),
                           mL=(0.08, -0.33, 0.04), oL=(0.8, 0.6, -0.7), rL=((-0.1, -0.6, 0.9), (0.8, 0.4, 0.3)), dL=puno, dR=puno, sh=(8, 6)))
    v = Secuencia(t, 96, loop=True, retraso=0.8)

    # con el pico: lo levanta al cielo y lo sacude dos veces; piernas abiertas y pecho afuera
    def pic(z, y, c, inc, cab, sh, a, ml, giro=-8, fl=0, x=-0.30, lad=4, hi=0):
        return postura(**dict(_PIE_AFUERA, c=c, h=(giro * 0.4, 0, hi), col=(giro, inc, lad), cab=cab, pL=(0.23, -0.08, 0), pR=(0.23, 0.07, 0),
                              fL=(fl, 12, 0), fR=(fl * 0.6, 14, 0), R=dict(P=(x, y, z), a=a, polo=(-1.0, 0.3, -0.3)), dR=(78, 50),
                              mL=ml, oL=(0.8, 1, 0.0), rL=_PUNO_CODO, dL=(88, 6), sh=(4, sh)))
    atras, abajo = (0.20, 0.02, -0.24), (0.14, -0.20, -0.20)
    tp = {
        0: pic(1.98, -0.10, (0, -0.02, -0.03), -14, (-28, -10, 0), 20, (-6, 0, 10), atras, fl=14),
        6: pic(1.95, -0.09, (0, -0.02, -0.05), -13, (-26, -8, 0), 18, (-4, 0, 12), atras, fl=8),
        12: pic(1.66, -0.27, (0, 0.02, -0.17), 13, (2, -2, 0), 4, (12, 0, 6), abajo, hi=7),
        17: pic(1.99, -0.11, (0, -0.03, -0.015), -16, (-30, -10, 0), 22, (-10, 0, 8), atras, fl=20),
        21: pic(1.95, -0.10, (0, -0.02, -0.05), -13, (-26, -8, 0), 18, (-3, 0, 10), atras, fl=8),
        27: pic(1.64, -0.27, (0, 0.02, -0.19), 15, (4, -2, 0), 4, (14, 0, 6), abajo, hi=8),
        32: pic(2.00, -0.11, (0, -0.04, 0.0), -19, (-35, -12, 0), 24, (-12, 0, 8), atras, fl=26),
        40: pic(1.98, -0.08, (-0.03, -0.03, -0.03), -19, (-36, -4, 2), 22, (-6, 0, 14), (0.24, 0.0, -0.20), fl=14, giro=-4),
        50: pic(1.98, -0.08, (0.03, -0.03, -0.035), -18, (-34, 10, -2), 22, (-7, 0, 4), (0.24, 0.0, -0.20), fl=10, giro=6, lad=-1),
        60: pic(1.70, -0.25, (0, 0.01, -0.15), 9, (0, 2, 0), 6, (10, 0, 6), abajo, giro=0, hi=6),
        66: pic(1.99, -0.11, (0, -0.03, -0.015), -16, (-30, -10, 0), 22, (-10, 0, 8), atras, fl=20),
    }
    vp = Secuencia(tp, 72, loop=True, retraso=0.8)
    return {'Victoria': (96, v), 'VictoriaPico': (72, vp)}


# la izquierda en la cintura con el codo afuera
_MANO_CINTURA = dict(mL=(0.02, 0.0, -0.42), oL=(1.0, 0.3, 0.1), rL=((-0.2, -0.3, -0.93), (1.0, 0.0, 0.0)), dL=(20, 25))
VICTORIA = _arma_victoria()


# ---------------------------------------------------------------------------
# 7. LANZAR (medio cuerpo, con piernas para cuando está quieto) y 8. COFRE Y AGARRAR.
# LanzarApunta es la espera con el brazo cargado; Lanzar arranca en su cuadro 0, suelta en el cuadro 6 (0,25 s) y
# termina en 'Objeto'.
LANZAR_SUELTA = 6
_PIES_LANZAR = dict(pL=(0.19, -0.13, 0.0), pR=(0.20, 0.13, 0.0), fL=(0, 2, 0), fR=(0, 22, 0), kL=(0.3, -1.0, 0.0), kR=(0.4, -1.0, 0.0),
                    rep=REP_TORSO)


def _pose_lanzar_apunta(f):
    w = 2 * math.pi * f / 24
    br = math.sin(w)
    return postura(**dict(
        _PIES_LANZAR, c=(-0.02, 0.03, -0.06 + 0.005 * br), h=(-10, 0, -2), col=(-36, -7 - 0.8 * br, 7), cab=(2, 3, -2),
        fL=(4, 2, 0), sh=(6, 12 + 1.5 * br), sa=(8, -8),
        R=dict(P=(-0.40, 0.09, 1.60 + 0.008 * br), nud=(0.12, 0.45, 0.9), dor=(-0.25, 0.9, -0.45), polo=(-1.0, 0.05, -0.55)), dR=(50, 26),
        # la izquierda estirada marca a dónde va
        mL=(-0.20, -0.47, 0.07 + 0.008 * br), oL=(0.8, 0.0, -0.7), rL=((-0.5, -1.0, 0.25), (0.35, 0.1, 1.0)), dL=(8, 6)))


def _arma_lanzar():
    q = _PIES_LANZAR
    t = {
        0: _pose_lanzar_apunta(0),
        # un poco más atrás para tomar impulso
        2: postura(**dict(q, c=(-0.03, 0.05, -0.085), h=(-13, 0, -4), col=(-46, -13, 10), cab=(4, 4, -3), fL=(10, 2, 0), sh=(8, 14),
                          sa=(10, -14), R=dict(P=(-0.40, 0.15, 1.54), nud=(0.2, 0.75, 0.6), dor=(-0.3, 0.6, -0.8), polo=(-1.0, 0.0, -0.4)),
                          dR=(52, 26), mL=(-0.22, -0.48, 0.12), oL=(0.8, 0.0, -0.7), rL=((-0.5, -1.0, 0.25), (0.35, 0.1, 1.0)), dL=(4, 4))),
        # primero gira el pecho y adelanta el codo; la mano queda atrás
        4.2: postura(**dict(q, c=(0.0, -0.01, -0.07), h=(2, 0, 3), col=(-4, 1, 4), cab=(3, 2, 0), fR=(14, 20, 0), sh=(2, 18), sa=(2, 8),
                            R=dict(P=(-0.42, -0.10, 1.72), nud=(0.1, 0.35, 1.0), dor=(-0.1, 1.0, -0.3), polo=(-1.0, -0.45, -0.35)),
                            dR=(50, 26), mL=(-0.04, -0.44, -0.02), oL=(0.9, 0.1, -0.7), rL=((-0.35, -1.0, 0.12), (0.4, 0.08, 1.0)), dL=(20, 10))),
        # suelta: brazo estirado arriba y adelante, la izquierda tira para atrás
        6: postura(**dict(q, c=(0.02, -0.055, -0.085), h=(10, 0, 8), col=(24, 15, -4), cab=(6, 0, 0), fR=(28, 18, 0), sh=(-2, 16), sa=(-6, 16),
                          R=dict(P=(-0.25, -0.52, 1.70), nud=(0.05, -0.75, 0.75), dor=(-0.15, 0.7, 0.75), polo=(-1.0, 0.2, -0.4)),
                          dR=(12, 4), mL=(0.17, -0.18, -0.26), oL=(0.8, 0.8, -0.3), dL=(55, 20))),
        # la mano sigue de largo cruzando el cuerpo
        8: postura(**dict(q, c=(0.03, -0.06, -0.11), h=(14, 0, 9), col=(38, 25, -7), cab=(8, 2, 0), fR=(34, 18, 0), sh=(0, 4), sa=(-6, 18),
                          R=dict(P=(0.03, -0.47, 1.22), nud=(0.45, -0.7, -0.5), dor=(-0.4, -0.45, 0.8), polo=(-1.0, 0.1, 0.0)),
                          dR=(8, 2), mL=(0.18, 0.05, -0.30), oL=(0.6, 1.0, 0.0), dL=(60, 22))),
        10: postura(**dict(q, c=(0.025, -0.045, -0.10), h=(12, 0, 7), col=(36, 18, -6), cab=(6, 2, 0), fR=(24, 18, 0), sh=(0, 0), sa=(-4, 12),
                           R=dict(P=(0.06, -0.37, 1.06), nud=(0.5, -0.5, -0.8), dor=(-0.4, -0.7, 0.6), polo=(-1.0, 0.3, 0.0)),
                           dR=(20, 10), mL=(0.16, 0.03, -0.38), oL=(0.6, 1.0, 0.0), dL=(45, 18))),
        13: pose_arma('Objeto', 0),
    }
    return {'LanzarApunta': (24, _pose_lanzar_apunta), 'Lanzar': (13, Secuencia(t, 13, retraso=0.3))}


def _pose_abrir_cofre(f):
    # forcejea la tapa: dos tirones por vuelta; las manos agarran el borde a 0,65 m del piso
    w = 2 * math.pi * f / 24
    tira = 0.5 - 0.5 * math.cos(2 * w)
    tira = tira ** 1.6
    lad = math.sin(w)
    z = 0.605 + 0.030 * tira
    man = lambda s: dict(en='mundo', P=(s * 0.185 + 0.006 * lad, -0.475 + 0.012 * tira, z + s * 0.010 * lad), nud=(-s * 0.35, -1.0, -0.15),
                         dor=(s * 0.45, -0.25, 1.0), polo=(s * 1.0, 0.5, 0.05 + 0.2 * tira), polo_en='mundo')
    return postura(c=(0.018 * lad, 0.10 + 0.030 * tira, -0.30 + 0.035 * tira), h=(3 * lad, 2 * lad, 26 - 5 * tira),
                   col=(4 * lad, 56 - 9 * tira, 3 * lad), cab=(30 - 8 * tira, 5 * lad, -5 * lad), rep=REP_CUERPO,
                   pL=(0.21, -0.17, 0.0), pR=(0.20, 0.12, 0.0), fL=(0, 10, 0), fR=(20 + 6 * tira, 14, 0), kL=(0.55, -1.0, 0.0), kR=(0.6, -1.0, 0.0),
                   sh=(3 + 8 * tira, 3 + 8 * tira), sa=(12, 12), L=man(1), R=man(-1), dL=(52, 22), dR=(52, 22))


def _arma_agarrar():
    fin = pose_arma('Objeto', 0)
    d = dict(R=dict(en='mundo', P=(-0.13, -0.27, 1.125), k=(0.15, -1.0, 0.2), h=(0.0, 0.2, 1.0), polo=(-0.6, 0.4, -1.0)), dR=(50, 30))
    t = {
        0: fin,
        # estira la zurda con la palma para arriba y barre
        2.5: postura(**dict(_OBJ, **d, c=(-0.005, -0.02, -0.065), col=(-16, 19, -5), cab=(20, 4, 0), sh=(-4, 0), sa=(16, 0),
                            L=dict(en='mundo', P=(0.13, -0.60, 0.98), nud=(-0.2, -1.0, -0.15), dor=(0.35, 0.1, -1.0), polo=(0.8, 0.5, -0.5)), dL=(2, -4))),
        3.6: postura(**dict(_OBJ, **d, c=(-0.005, -0.02, -0.06), col=(-14, 16, -4), cab=(17, 3, 0), sh=(0, 0), sa=(14, 0),
                            L=dict(en='mundo', P=(0.06, -0.57, 1.05), nud=(-0.45, -1.0, 0.2), dor=(0.35, -0.2, -1.0), polo=(0.9, 0.5, -0.4)), dL=(55, 28))),
        5: postura(**dict(_OBJ, **d, c=(-0.012, 0.0, -0.035), col=(4, 4, 0), cab=(9, 2, 0), sh=(8, 0), sa=(2, 0),
                          L=dict(en='mundo', P=(0.13, -0.29, 1.16), nud=(-0.7, -0.6, 0.35), dor=(0.4, -0.7, -0.4), polo=(1.0, 0.7, -0.2)), dL=(80, 30))),
        7: fin}
    return {'Agarrar': (7, Secuencia(t, 7, retraso=0.3))}


LANZAR = dict(_arma_lanzar(), AbrirCofre=(24, _pose_abrir_cofre), **_arma_agarrar())


# ---------------------------------------------------------------------------
# 9. POSES DEL MENÚ (cuerpo entero, 4 s, se repiten), saludo y señalar. Respiración, peso que pasa de una pierna a la
# otra y alguna mirada: nada queda congelado, pero la silueta se mantiene.
def _mirada(*claves):
    c = Canal([k[0] for k in claves], [k[1:] for k in claves], 96)
    return lambda f: c(f % 96)


_MIRA1 = _mirada((0, 4, -8, -3), (30, 4, -8, -3), (40, -2, 22, 2), (62, -2, 22, 2), (74, 5, -6, -3))


def _pose_posa1(f):
    # de brazos cruzados, el peso en la derecha y la pierna izquierda adelante
    w = 2 * math.pi * f / 96
    br = math.sin(2 * w)
    sw = math.sin(w)
    ca = _MIRA1(f)
    a = 0.006 * br
    # un golpecito con los dedos de la izquierda y con la punta del pie
    dedos = 6 * (_campana(f - 80, 1.5) + _campana(f - 85, 1.5))
    return postura(
        c=(-0.055 + 0.010 * sw, 0.015, -0.035 + 0.003 * br), h=(-10, -5 - sw, -3), col=(-3 + 1.5 * sw, -7 - 1.6 * br, 5 + sw),
        cab=(ca[0] - 0.6 * br, ca[1], ca[2]), pL=(0.20, -0.13, 0.0), pR=(0.125, 0.05, 0.0),
        fL=(-10 * _campana(f - 80, 2) - 10 * _campana(f - 85, 2), 16, 0), fR=(0, 10, 0), kL=(0.35, -1.0, 0.0), kR=(0.15, -1.0, 0.0),
        sh=(2 + 1.5 * br, 2 + 1.5 * br), sa=(10, 10),
        R=dict(P=(0.125, -0.252 - a, 1.222 + a), nud=(1.0, 0.22, 0.16), dor=(0.0, -1.0, 0.1), off=OFF_PALMA, polo=(-1.0, 0.25, -0.75)),
        L=dict(P=(-0.140, -0.300 - a, 1.278 + a), nud=(-1.0, 0.42, 0.12), dor=(-0.35, -1.0, 0.25), off=OFF_PALMA, polo=(1.0, 0.15, -0.8)),
        dR=(14, 10), dL=(22 + dedos, 14, 20 + 2 * dedos))


_MIRA2 = _mirada((0, -4, 14, 4), (34, -4, 14, 4), (44, -3, -16, -4), (66, -3, -16, -4), (78, -6, 10, 3))


def _pose_posa2(f):
    # el pico al hombro y la otra mano en la cintura
    w = 2 * math.pi * f / 96
    br, sw = math.sin(2 * w), math.sin(w)
    ca = _MIRA2(f)
    # sacude el pico una vez sobre el hombro
    bot = _campana(f - 84, 2.2) - 0.4 * _campana(f - 89, 2.0)
    h = Vector((0.06, 0.78, 0.60 + 0.10 * bot))
    return postura(
        c=(0.050 + 0.010 * sw, 0.0, -0.035 + 0.003 * br - 0.006 * bot), h=(9, 5 + sw, -2), col=(4 + 1.5 * sw, -6 - 1.5 * br, -5 + sw),
        cab=(ca[0], ca[1], ca[2]), pL=(0.125, 0.05, 0.0), pR=(0.22, -0.11, 0.0), fL=(0, 10, 0), fR=(0, 20, 0), kR=(0.35, -1.0, 0.0),
        sh=(3, 5 + 1.5 * br + 4 * bot), sa=(-2, 4),
        R=dict(P=(-0.185, -0.262, 1.335 + 0.004 * br + 0.022 * bot), h=tuple(h), k=(0.10, -0.60, 0.78), polo=(-0.75, 0.0, -1.0)),
        dR=(78, 50), **_MANO_CINTURA)


_MIRA3 = _mirada((0, 2, 6, 4), (26, 2, 6, 4), (38, -4, 26, 8), (58, -4, 26, 8), (72, 3, -10, 2))
_PICO_PISO = Vector((-0.415, -0.20, SUELO + 0.668))       # el puño del pico con la cabeza apoyada en el piso


def _pose_posa3(f):
    # apoyado en el pico parado, el tobillo cruzado y la otra mano en la cintura
    w = 2 * math.pi * f / 96
    br, sw = math.sin(2 * w), math.sin(w)
    ca = _MIRA3(f)
    h = Vector((-0.10 + 0.012 * sw, -0.05, -1.0)).normalized()        # hacia la cabeza del pico
    cabeza_pico = _PICO_PISO + Vector((-0.0668, -0.033, -0.665))
    puno = cabeza_pico - h * 0.668
    X = Matrix((Vector((0, -1, 0)).cross(h).normalized(), h.cross(Vector((0, -1, 0)).cross(h).normalized()), h)).transposed()
    punta = puno - h * 0.150                    # el extremo del mango, adentro de la palma
    p = postura(
        c=(-0.040 + 0.008 * sw, 0.0, -0.085 + 0.003 * br), h=(-6, -7 - sw, -2), col=(-7 + sw, 3 - 1.2 * br, 14 + 1.2 * sw),
        cab=(ca[0], ca[1], ca[2] - 6), pL=(0.115, 0.02, 0.0), pR=(0.02, -0.16, 0.0), fL=(0, 12, 0), fR=(34, 4, 0), kL=(0.1, -1.0, 0.0),
        kR=(0.5, -1.0, 0.0), sh=(-2, 11 + br), sa=(-2, 4),
        R=dict(en='mundo', P=tuple(punta + Vector((0.0, 0.004, 0.012))), nud=(-0.05, -0.9, -0.45), dor=(-0.15, -0.45, 0.9), off=OFF_PALMA,
               polo=(-1.0, 0.7, 0.0), polo_en='mundo'), dR=(52, 34), **_MANO_CINTURA)
    # el pico no gira con la mano: queda parado en el piso
    W = Matrix.Translation(puno) @ X.to_4x4()
    B = (p.M['Hand.R'] @ p.rest_rel['Arma.R']).inverted() @ W
    p.base['Arma.R'] = B.to_quaternion()
    p.locs['Arma.R'] = B.to_translation()
    return p.fk()


def _arma_saludo():
    fin = pose_quieto(0)
    q = dict(pL=PIES_PICO['pL'], pR=PIES_PICO['pR'], rep=REP_CUERPO, dR=(4, -2), dL=(20, 12), mL=(0.13, -0.04, -0.50), oL=(0.5, 0.85, 0))
    # el antebrazo va y viene con la palma al frente
    def ola(x, c, cab, z=0.27, **k):
        return postura(**dict(q, c=c, col=(-6, -5, 5 + x * 5), cab=cab, sh=(-3, 13), mR=(0.24 + x * 0.14, -0.14, z), oR=(1.0, 0.1, -0.9),
                              rR=((0.12 + x * 0.62, -0.12, 1.0), (0.0, 1.0, 0.1)), **k))
    t = {
        0: fin,
        5: postura(**dict(q, c=(0.01, 0.0, -0.06), col=(8, 6, -4), cab=(6, -4, 0), sh=(0, 0), mR=(0.10, -0.24, -0.34), oR=(0.7, 0.8, -0.2), dR=(24, 12))),
        10: ola(0.75, (-0.03, 0.0, -0.012), (-8, -10, 7), 0.29, fL=(10, 4, 0)),
        15: ola(-0.6, (-0.035, 0.0, -0.028), (-5, -8, 3), fL=(6, 4, 0)),
        20: ola(0.8, (-0.03, 0.0, -0.015), (-7, -10, 7), 0.28, fL=(10, 4, 0)),
        25: ola(-0.6, (-0.035, 0.0, -0.028), (-5, -8, 3), fL=(6, 4, 0)),
        30: ola(0.7, (-0.025, 0.0, -0.02), (-6, -8, 6), 0.27, fL=(6, 4, 0)),
        36: postura(**dict(q, c=(0.0, 0.0, -0.05), col=(2, 5, 0), cab=(9, -3, 2), sh=(0, 2), mR=(0.14, -0.20, -0.28), oR=(0.7, 0.8, -0.2), dR=(20, 10))),
        43: fin}
    sal = Secuencia(t, 43, retraso=1.0)

    dedo = (84, 45, 2, 84)
    apunta = dict(q, pL=(0.17, -0.16, 0.0), pR=(0.17, 0.10, 0.0), fR=(20, 14, 0), dR=dedo, mL=(0.17, 0.06, -0.40), oL=(0.6, 1, 0), dL=(60, 20),
                  rR=((0.0, -1.0, 0.08), (0.35, 0.1, 1.0)), oR=(0.8, 0.3, -0.6))
    s0 = pose_quieto(0)
    t2 = {
        0: s0,
        4: postura(**dict(q, c=(-0.02, 0.035, -0.07), h=(-8, 0, 0), col=(-26, -5, 4), cab=(2, 0, 0), pL=PIES_PICO['pL'], pR=PIES_PICO['pR'],
                          dR=dedo, mR=(0.12, -0.12, -0.02), oR=(0.9, 0.7, -0.3), rR=((-0.2, -1.0, 0.3), (0.6, 0.0, 0.8)), mL=(0.04, -0.28, -0.32),
                          oL=(0.8, 0.6, -0.4), sh=(0, 8))),
        6: postura(**dict(q, c=(0.0, -0.02, -0.04), h=(2, 0, 2), col=(0, 4, 0), cab=(3, 0, 0), pL=(0.17, -0.14, 0.07), pR=(0.17, 0.05, 0.0), fL=(-8, 4, 0),
                          fR=(12, 10, 0), dR=dedo, mR=(0.02, -0.36, 0.02), oR=(0.9, 0.5, -0.5), rR=((0.0, -1.0, 0.1), (0.4, 0.1, 1.0)),
                          mL=(0.14, -0.05, -0.40), oL=(0.6, 1, 0), sh=(0, 6))),
        8: postura(**dict(apunta, c=(0.01, -0.105, -0.095), h=(10, 0, 6), col=(26, 13, -3), cab=(4, 0, 0), mR=(-0.14, -0.515, 0.03), sh=(-3, 4), sa=(-6, 16))),
        11: postura(**dict(apunta, c=(0.01, -0.085, -0.075), h=(9, 0, 4), col=(22, 9, -2), cab=(1, 0, 0), mR=(-0.12, -0.50, 0.02), sh=(-2, 3), sa=(-5, 13))),
        17: postura(**dict(apunta, c=(0.01, -0.09, -0.08), h=(9, 0, 4), col=(23, 10, -2), cab=(0, 0, 0), mR=(-0.12, -0.505, 0.03), sh=(-2, 3), sa=(-5, 14))),
        20: postura(**dict(q, c=(0.0, -0.02, -0.05), h=(3, 0, 1), col=(8, 5, 0), cab=(3, 0, 0), pL=(0.17, -0.09, 0.05), pR=(0.17, 0.05, 0), fL=(6, 4, 0),
                           fR=(8, 8, 0), dR=(45, 25), mR=(0.06, -0.30, -0.26), oR=(0.7, 0.8, -0.2), mL=(0.13, -0.06, -0.46))),
        24: s0}
    return {'Saludo': (43, sal), 'Senalar': (24, Secuencia(t2, 24, retraso=0.4, secas=(8,)))}


POSAS = dict({'Posa1': (96, _pose_posa1), 'Posa2': (96, _pose_posa2), 'Posa3': (96, _pose_posa3)}, **_arma_saludo())


# ---------------------------------------------------------------------------
# UTILERIA: de qué hueso cuelga cada objeto, dónde, girado cuánto y a qué escala. Vale tal cual en three.js para un
# modelo con +Y arriba (los de objetos.glb, o una caja con la cara dibujada en +Y): los ejes de los huesos son los
# mismos en Blender y en el GLB. Giro: cuaternión (x, y, z, w).
UTILERIA = {
    'tablero': ('HandL', (-0.107, 0.215, -0.102), (0.3341, 0.6569, -0.6620, -0.1360), 1.0),    # 0,42 x 0,012 x 0,30
    'lapiz': ('ArmaR', (-0.017, 0.043, 0.008), (0.8433, 0.2744, 0.4614, 0.0247), 1.0),         # largo en Y, punta en -Y a 0,115
    'frasco': ('ArmaR', (-0.030, 0.0, 0.0), (0.7071, 0.0, 0.0, 0.7071), 0.5),
    'bidon': ('ArmaR', (-0.109, 0.0, -0.010), (0.9063, 0.0, 0.0, 0.4226), 0.9),
    'venda': ('ArmaR', (0.0, 0.020, -0.010), (0.7071, 0.0, 0.0, 0.7071), 0.45),
    'botiquin': ('HandL', (0.015, 0.136, -0.120), (-0.0794, 0.0935, -0.7304, 0.6719), 0.7),
    'granada': ('ArmaR', (0.0, 0.012, 0.0), (0.7071, 0.0, 0.0, 0.7071), 1.0),
}


# ---------------------------------------------------------------------------
# GRABADO. nombre: (cuadros, se repite, función)
def _tabla_acciones():
    t = {'GolpeA': (12, False, GOLPE_A), 'GolpeB': (12, False, GOLPE_B), 'GolpeFinA': (6, False, GOLPE_FIN_A),
         'GolpeFinB': (6, False, GOLPE_FIN_B)}
    repetidos = {'PlanoSostener', 'PlanoEditar', 'Botiquin', 'Victoria', 'VictoriaPico', 'LanzarApunta',
                 'AbrirCofre', 'Posa1', 'Posa2', 'Posa3'}
    for d in (ELIMINADO, PLANOS, SACAR, CURAR, VICTORIA, LANZAR, POSAS):
        for n, (T, fn) in d.items():
            t[n] = (T, n in repetidos, fn)
    return t


CLIPS_ACCIONES = _tabla_acciones()


def hacer_accion(nombre):
    T, loop, fn = CLIPS_ACCIONES[nombre]
    DIAG.clear()
    grabar(nombre, [(f, fn(f)) for f in range(T + 1)], loop=loop)
    return {k: round(v, 3) for k, v in DIAG.items()}


def exportar_acciones(ruta, nombres=None):
    # solo el esqueleto con estos clips, igual que exportar_bailes. Después: gltf-transform meshopt.
    arm = bpy.data.objects[ARM]
    nombres = list(nombres or CLIPS_ACCIONES)
    for n in nombres:
        if n in CLIPS_ACCIONES:
            hacer_accion(n)
    for a in list(bpy.data.actions):
        if a.name not in nombres:
            bpy.data.actions.remove(a)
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
