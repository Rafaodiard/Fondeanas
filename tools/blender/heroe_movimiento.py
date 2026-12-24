# Clips de movimiento del héroe, segunda versión: locomoción con más carácter, agachado, nado, trepar, derribado,
# reanimar, armas llevadas al esprintar y gestos de espera.
# Requiere heroe_anim.py, heroe_clips.py y heroe_caida.py ejecutados antes en el mismo espacio de nombres
# (Pose, reposo, grabar, columna, pierna, poner_mano, rot_agarre, arma_en_manos, mezcla...).
#
# Espacio del personaje: X izquierda, -Y adelante, Z arriba, piso en z = SUELO. 24 cuadros por segundo.
#
# Los ciclos de pasos (clase Ciclo) los maneja el juego por fase: fase 0 = el pie izquierdo toca el piso, 0,5 = el
# derecho. El largo del clip no fija la velocidad; lo que importa es cuántos metros avanza el pie apoyado en una vuelta
# (Ciclo.metros). Diferencias con Marcha (heroe_clips.py):
#   - el vuelo de la pierna se escribe en ángulos (muslo, rodilla, tobillo), así el arco sale de las articulaciones y la
#     rodilla no salta; empalma en posición y velocidad con el apoyo;
#   - los brazos también van en ángulos (vaivén, codo, separación, giro), con el codo que se abre al pasar por la cadera;
#   - todas las curvas son splines C2: no hay quiebres de velocidad.
import bpy, math, os
import numpy as np
from mathutils import Vector, Matrix, Quaternion

W2 = 2 * math.pi


# ---------------------------------------------------------------------------
# Curvas
class Esp:
    # Spline cúbica C2 por puntos (t, valor o tupla). periodo: se repite. Sin periodo: d0 y d1 son las velocidades en los
    # extremos (por defecto 0) y afuera del rango se sostiene el borde.
    def __init__(self, claves, periodo=None, d0=None, d1=None):
        ks = sorted(claves, key=lambda c: c[0])
        self.esc = not hasattr(ks[0][1], '__len__')
        t = np.array([k[0] for k in ks], float)
        v = np.array([[k[1]] if self.esc else list(k[1]) for k in ks], float)
        n = len(t)
        self.P = periodo
        if n == 1:
            self.t, self.v, self.m = t, v, np.zeros_like(v)
            return
        if periodo:
            t = np.append(t, t[0] + periodo)
            v = np.vstack([v, v[:1]])
            h = np.diff(t)
            A = np.zeros((n, n))
            b = np.zeros((n, v.shape[1]))
            for i in range(n):
                a, c = h[i - 1], h[i]
                A[i, (i - 1) % n] += 1 / a
                A[i, i] += 2 * (1 / a + 1 / c)
                A[i, (i + 1) % n] += 1 / c
                va = v[i - 1] if i else v[n - 1]
                b[i] = 3 * ((v[i] - va) / a ** 2 + (v[i + 1] - v[i]) / c ** 2)
            m = np.linalg.solve(A, b)
            m = np.vstack([m, m[:1]])
        else:
            h = np.diff(t)
            A = np.eye(n)
            b = np.zeros_like(v)
            b[0] = 0 if d0 is None else d0
            b[-1] = 0 if d1 is None else d1
            for i in range(1, n - 1):
                a, c = h[i - 1], h[i]
                A[i, i - 1], A[i, i], A[i, i + 1] = 1 / a, 2 * (1 / a + 1 / c), 1 / c
                b[i] = 3 * ((v[i] - v[i - 1]) / a ** 2 + (v[i + 1] - v[i]) / c ** 2)
            m = np.linalg.solve(A, b)
        self.t, self.v, self.m = t, v, m

    def __call__(self, x):
        t, v, m = self.t, self.v, self.m
        if len(t) == 1:
            r = v[0]
        else:
            if self.P:
                x = t[0] + (x - t[0]) % self.P
            x = min(max(x, t[0]), t[-1])
            i = int(min(max(np.searchsorted(t, x, 'right') - 1, 0), len(t) - 2))
            h = t[i + 1] - t[i]
            s = (x - t[i]) / h
            r = ((2 * s ** 3 - 3 * s ** 2 + 1) * v[i] + (s ** 3 - 2 * s ** 2 + s) * h * m[i]
                 + (3 * s ** 2 - 2 * s ** 3) * v[i + 1] + (s ** 3 - s ** 2) * h * m[i + 1])
        return float(r[0]) if self.esc else [float(q) for q in r]


class Tabla:
    # {t: dict(a=1, b=(..))}: una Esp por nombre. Cada nombre usa solo las claves donde aparece.
    def __init__(self, tabla, periodo=None):
        ns = []
        for t in sorted(tabla):
            ns += [k for k in tabla[t] if k not in ns]
        self.c = {k: Esp([(t, tabla[t][k]) for t in sorted(tabla) if k in tabla[t]], periodo) for k in ns}

    def __call__(self, t):
        return {k: c(t) for k, c in self.c.items()}


# ---------------------------------------------------------------------------
# Brazo en ángulos, en los ejes del pecho (Spine2)
def brazo_ang(p, l, vaiven, codo, abre=8.0, giro=0.0, pron=0.0, muneca=0.0, desvio=0.0, ejes=None):
    # vaiven: brazo adelante (+) o atrás (-); codo: 0 estirado; abre: separación del cuerpo; giro: el antebrazo hacia el
    # centro (+); pron: palma hacia abajo (+) desde 'pulgar arriba'; muneca: cierra (+) la mano hacia la palma;
    # desvio: baja (+) el canto de la mano. ejes: matriz de referencia (por defecto el pecho).
    s = S(l)
    D3 = p.delta('Spine2').to_3x3() if ejes is None else ejes
    B = M3(IZQ, -vaiven) @ M3(V(0, 1, 0), -s * abre)
    u = B @ V(0, 0, -1)
    h = B @ IZQ
    h = q_eje(u, s * giro) @ h
    f = q_eje(h, -codo) @ u
    # sin IK: con el codo abajo y el brazo adelante el polo de Pose.ik queda paralelo al brazo y la torsión saltaría
    p.frame('UpperArm.' + l, D3 @ u, IZQ, D3 @ h)
    p.frame('LowerArm.' + l, D3 @ f, IZQ, D3 @ h)
    dorso = q_eje(f, s * pron) @ (h * s)
    eje = f.cross(dorso).normalized()              # eje de cerrar la muñeca
    y = q_eje(eje, -muneca) @ f
    z = q_eje(eje, -muneca) @ dorso
    if desvio:
        q = q_eje(z, s * desvio)
        y = q @ y
    mano(p, l, D3 @ rot_mano(y, z), reparto=0.5)


# ---------------------------------------------------------------------------
BOLA = 0.025          # altura de la articulación de los dedos (cabeza de Toe) con el pie plano


def tobillo_rueda(l, Ap, pitch, yaw=0.0):
    # Dónde va el tobillo si el pie plano lo tendría en Ap. Con pitch < 0 rueda sobre el talón; con pitch > 0 levanta el
    # talón alrededor de la articulación de los dedos, que quedan planos y quietos en el piso (toe = -pitch).
    A0 = base()['A'][l]
    c = contacto(l, 'talon') if pitch < 0 else V(S(l) * 0.22, -0.08, BOLA)
    Rz = GIRO(yaw)
    piv = Vector(Ap) + Rz @ (c - A0)
    return piv - INCL(pitch) @ Rz @ (c - A0)


# ---------------------------------------------------------------------------
class Ciclo:
    # Un ciclo de pasos. Parámetros en las tablas de abajo (fase en vueltas, ángulos en grados, metros).
    def __init__(self, nombre, **k):
        self.nombre = nombre
        self.T = 32
        self.ancho = 0.12              # tobillo desde el centro
        self.giro_pie = -8.0
        self.polo_x = 0.15
        self.pies = (-5.0, 0.0, 55.0)  # inclinación del pie al apoyar, en el medio y al despegar
        self.roll = (0.2, 0.42)        # hasta dónde apoya entero y desde dónde levanta el talón
        self.exp_off = 1.6
        self.cadera = [(0.0, -0.05)]   # altura de la cadera en medio ciclo (0 a 0,5)
        self.cadera_y = [(0.0, 0.0)]
        self.balanceo = 0.012
        self.fase_giro = -0.10         # cuándo la cadera izquierda está más adelante
        self.giro_cadera, self.ladeo_cadera = 9.0, 4.0
        self.incl_cadera, self.bob_cadera = 6.0, 0.0
        self.incl, self.bob = 12.0, 1.5
        self.giro_pecho, self.ladeo_pecho = 13.0, 3.0
        self.retraso_pecho = 0.03
        self.mira = 2.0                # inclinación de la cabeza
        self.fase_brazo = -0.10        # cuándo el brazo derecho está más adelante
        self.brazos_t = None           # {ψ: dict(v, c, a, g, p, m)}: ψ 0 adelante del todo, 0,5 atrás del todo
        self.clavicula = (4.0, 2.0)    # adelanta con el vaivén, rebote vertical
        self.dedos = (52.0, 34.0)
        self.abre_R = 2.5              # el brazo derecho un poco más afuera: rodea la funda del muslo
        self.vuelo = {}
        self.__dict__.update(k)
        self.metros = (self.y_off - self.y_land) / self.duty
        self.zc = Esp(self.cadera, 0.5)
        self.yc = Esp(self.cadera_y, 0.5)
        self.br = Tabla(self.brazos_t, 1.0) if self.brazos_t else None
        self._sw = {}

    # ---- cadera
    def poner_cadera(self, p, fase):
        # fase de cada pata; la mitad del ciclo se repite espejada
        c = math.cos(W2 * (fase - self.fase_giro))
        a = math.cos(W2 * (fase - self.duty * 0.5))
        b = math.cos(2 * W2 * (fase - self.duty * 0.5))          # 1 en el medio de cada apoyo
        p.mover_cadera(V(self.balanceo * a, self.yc(fase), self.zc(fase)))
        self.yaw, self.rol = -self.giro_cadera * c, self.ladeo_cadera * a
        p.orientar('Hips', GIRO(self.yaw) @ LADEO(self.rol) @ INCL(self.incl_cadera + self.bob_cadera * b))
        return b

    # ---- apoyo: el pie queda fijo en el mundo y rueda (talón, planta, bola)
    def apoyo(self, l, u):
        A0 = base()['A'][l]
        Ap = V(S(l) * self.ancho, A0.y + lerp(self.y_land, self.y_off, u), A0.z)
        a, b = self.roll
        p0, p1, p2 = self.pies
        if u < a:
            pitch = lerp(p0, p1, ss(0, a, u))
        elif u < b:
            pitch = p1
        else:
            pitch = lerp(p1, p2, ((u - b) / (1 - b)) ** self.exp_off)
        A = tobillo_rueda(l, Ap, pitch, S(l) * self.giro_pie)
        return A, pitch, -max(0.0, pitch)

    # ---- pierna en ángulos: muslo (+ adelante) y rodilla (0 estirada) en el plano adelante-abajo
    def a_angulos(self, H, A):
        L1, L2 = 0.418, 0.425
        D = A - H
        d = min(D.length, (L1 + L2) * 0.9995)
        rod = 180 - math.degrees(math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)))
        al = math.degrees(math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)))
        return math.degrees(math.atan2(-D.y, -D.z)) + al, rod

    def a_tobillo(self, H, muslo, rod, x):
        L1, L2 = 0.418, 0.425
        d2 = L1 * L1 + L2 * L2 + 2 * L1 * L2 * math.cos(rad(rod))
        d = math.sqrt(d2)
        al = math.degrees(math.acos(clamp((L1 * L1 + d2 - L2 * L2) / (2 * L1 * d), -1, 1)))
        ds = math.sqrt(max(d2 - (x - H.x) ** 2, 1e-6))
        q = rad(muslo - al)
        return V(x, H.y - ds * math.sin(q), H.z - ds * math.cos(q))

    def _estado_apoyo(self, l, u):
        f = u * self.duty + (0.0 if l == 'L' else 0.5)
        p = reposo()
        self.poner_cadera(p, f)
        A, pitch, toe = self.apoyo(l, u)
        m, r = self.a_angulos(p.head('UpperLeg.' + l), A)
        return np.array([m, r, A.x * S(l), pitch, toe])

    def curva_vuelo(self, l):
        if l not in self._sw:
            h = 2e-3
            k = (1 - self.duty) / self.duty
            e0, e1 = self._estado_apoyo(l, 1.0), self._estado_apoyo(l, 0.0)
            d0 = (e0 - self._estado_apoyo(l, 1 - h)) / h * k
            d1 = (self._estado_apoyo(l, h) - e1) / h * k
            d0[4], d1[4] = -d0[3] * 0.0, 0.0
            ks = [(0.0, e0)]
            for u in sorted(self.vuelo):
                m, r, tob, dx = self.vuelo[u][:4]
                toe = self.vuelo[u][4] if len(self.vuelo[u]) > 4 else 0.0
                ks.append((u, [m, r, self.ancho + dx, r - m + tob, toe]))      # tob: 0 = pie a 90° de la pierna
            ks.append((1.0, e1))
            self._sw[l] = Esp(ks, d0=d0, d1=d1)
        return self._sw[l]

    def poner_pie(self, p, l, fase):
        f = fase % 1.0
        if f < self.duty or f > 1 - 1e-9:
            A, pitch, toe = self.apoyo(l, f / self.duty if f < self.duty else 0.0)
        else:
            m, r, x, pitch, toe = self.curva_vuelo(l)((f - self.duty) / (1 - self.duty))
            A = self.a_tobillo(p.head('UpperLeg.' + l), m, max(r, 3.0), x * S(l))
        pierna(p, l, A, pitch, toe, S(l) * self.giro_pie, polo=V(S(l) * self.polo_x, -1.0, 0.0))

    # ---- torso
    def poner_torso(self, p, fase, b):
        ch = math.cos(W2 * (fase - self.fase_giro - self.retraso_pecho))
        ys = self.giro_pecho * ch
        b2 = math.cos(2 * W2 * (fase - self.duty * 0.5 - 0.035))          # el pecho llega un poco después que la cadera
        b3 = math.cos(2 * W2 * (fase - self.duty * 0.5 - 0.07))
        inc = self.incl + self.bob * b2
        lp = -self.ladeo_pecho * math.cos(W2 * (fase - self.duty * 0.5 - 0.03))
        p.orientar('Spine', GIRO(lerp(self.yaw, ys, 0.25)) @ LADEO(lerp(self.rol, lp, 0.35)) @ INCL(lerp(self.incl_cadera, inc, 0.45)))
        p.orientar('Spine1', GIRO(lerp(self.yaw, ys, 0.65)) @ LADEO(lerp(self.rol, lp, 0.7)) @ INCL(lerp(self.incl_cadera, inc, 0.8)))
        p.orientar('Spine2', GIRO(ys) @ LADEO(lp) @ INCL(inc))
        p.orientar('Neck', GIRO(ys * 0.35) @ LADEO(lp * 0.3) @ INCL(lerp(inc, self.mira, 0.6)))
        p.orientar('Head', GIRO(ys * 0.08) @ LADEO(-lp * 0.15) @ INCL(self.mira - self.bob * 0.6 * b3))
        return b3

    def poner_brazo(self, p, l, fase):
        psi = fase - self.fase_brazo - (0.0 if l == 'R' else 0.5)
        k = self.br(psi)
        s = math.cos(W2 * (psi + 0.03))
        hombro(p, l, self.clavicula[1] * math.cos(2 * W2 * (fase - self.duty * 0.5 - 0.30)), self.clavicula[0] * s)
        brazo_ang(p, l, k['v'], k['c'], k['a'] + (self.abre_R if l == 'R' else 0.0), k['g'], k['p'], k.get('m', 0.0) + 6 * math.sin(W2 * psi))
        p.dedos(l, self.dedos[0], self.dedos[1], indice=self.dedos[0] * 0.92, menique=self.dedos[0] * 1.08)

    def pose(self, fase, brazos='LR'):
        p = reposo()
        b = self.poner_cadera(p, fase)
        self.poner_torso(p, fase, b)
        self.poner_pie(p, 'L', fase)
        self.poner_pie(p, 'R', fase - 0.5)
        for l in brazos:
            self.poner_brazo(p, l, fase)
        return p


# ---------------------------------------------------------------------------
# Tablas de los ciclos.  vuelo: {u: (muslo, rodilla, tobillo, dx[, dedos])}, u de 0 (despega) a 1 (apoya).
CICLOS = {}

CICLOS['Correr'] = dict(
    duty=0.186, y_land=-0.318, y_off=0.482, ancho=0.095, giro_pie=-10.0, polo_x=0.10,
    pies=(-4.0, 0.0, 62.0), roll=(0.16, 0.36),
    cadera=[(0.0, -0.068), (0.09, -0.110), (0.186, -0.068), (0.345, -0.012)],
    cadera_y=[(0.0, -0.01), (0.10, 0.008), (0.22, 0.0), (0.36, -0.012)],
    balanceo=0.012, giro_cadera=11.0, ladeo_cadera=5.0, incl_cadera=9.0, bob_cadera=1.5,
    incl=14.0, bob=2.0, giro_pecho=14.0, ladeo_pecho=4.0, mira=3.0,
    vuelo={0.16: (-20, 64, 26, 0.0, -6), 0.36: (2, 116, 16, 0.004), 0.52: (34, 120, 8, 0.005),
           0.68: (62, 94, 2, 0.006), 0.82: (57, 54, 0, 0.004), 0.94: (36, 21, -2, 0.0)},
    brazos_t={0.0: dict(v=38, c=116, a=16, g=38, p=10), 0.25: dict(v=-14, c=82, a=23, g=14, p=16),
              0.5: dict(v=-62, c=92, a=30, g=8, p=24), 0.75: dict(v=-14, c=104, a=24, g=16, p=16)},
    clavicula=(6.0, 2.5), dedos=(64.0, 42.0))

CICLOS['Sprint'] = dict(
    duty=0.172, y_land=-0.318, y_off=0.508, ancho=0.080, giro_pie=-11.0, polo_x=0.08,
    pies=(7.0, 5.0, 66.0), roll=(0.15, 0.30),
    cadera=[(0.0, -0.078), (0.083, -0.118), (0.172, -0.074), (0.335, -0.014)],
    cadera_y=[(0.0, -0.01), (0.10, 0.008), (0.22, 0.0), (0.36, -0.012)],
    balanceo=0.008, giro_cadera=13.0, ladeo_cadera=5.0, incl_cadera=15.0, bob_cadera=1.5,
    incl=23.0, bob=2.0, giro_pecho=15.0, ladeo_pecho=4.0, mira=6.0,
    vuelo={0.15: (-24, 70, 26, 0.0, -6), 0.35: (4, 126, 16, 0.004), 0.50: (42, 132, 8, 0.005),
           0.65: (76, 108, 2, 0.006), 0.80: (70, 64, 2, 0.004), 0.93: (43, 24, 8, 0.0)},
    brazos_t={0.0: dict(v=50, c=118, a=14, g=36, p=6), 0.25: dict(v=-8, c=78, a=22, g=14, p=12),
              0.5: dict(v=-72, c=88, a=30, g=8, p=20), 0.75: dict(v=-8, c=104, a=22, g=16, p=12)},
    clavicula=(8.0, 2.5), dedos=(38.0, 24.0), abre_R=6.5)

CICLOS['Trote'] = dict(
    duty=0.33, y_land=-0.330, y_off=0.430, ancho=0.115, giro_pie=-6.0, polo_x=0.18,
    pies=(-9.0, 0.0, 48.0), roll=(0.18, 0.45),
    cadera=[(0.0, -0.105), (0.14, -0.128), (0.33, -0.098), (0.42, -0.090)],
    balanceo=0.012, fase_giro=-0.06, giro_cadera=8.0, ladeo_cadera=3.0, incl_cadera=7.0, bob_cadera=0.8,
    incl=11.0, bob=1.0, giro_pecho=9.0, ladeo_pecho=2.0, mira=2.0, fase_brazo=-0.05,
    vuelo={0.18: (-14, 58, 20, 0.0, -5), 0.42: (18, 92, 4, 0.004), 0.68: (47, 80, -7, 0.004),
           0.88: (41, 38, -5, 0.0)},
    brazos_t={0.0: dict(v=24, c=102, a=8, g=24, p=14), 0.25: dict(v=-10, c=86, a=13, g=8, p=18),
              0.5: dict(v=-42, c=86, a=18, g=3, p=24), 0.75: dict(v=-10, c=94, a=13, g=10, p=18)},
    clavicula=(4.0, 1.2), dedos=(46.0, 30.0))

CICLOS['Caminar'] = dict(
    duty=0.57, y_land=-0.400, y_off=0.475, ancho=0.105, giro_pie=-3.0, polo_x=0.16,
    pies=(-20.0, 0.0, 46.0), roll=(0.16, 0.42), exp_off=1.8,
    cadera=[(0.035, -0.050), (0.27, -0.014)],
    balanceo=0.022, fase_giro=0.0, giro_cadera=8.0, ladeo_cadera=4.0, incl_cadera=2.0,
    incl=1.5, bob=0.6, giro_pecho=9.0, ladeo_pecho=2.5, mira=1.0, fase_brazo=0.02,
    vuelo={0.22: (6, 60, 14, 0.0, -4), 0.50: (30, 58, 0, 0.004), 0.80: (33, 20, -3, 0.002)},
    brazos_t={0.0: dict(v=24, c=36, a=11, g=24, p=18), 0.25: dict(v=-2, c=22, a=13, g=12, p=18),
              0.5: dict(v=-28, c=15, a=14, g=6, p=16), 0.75: dict(v=-4, c=24, a=13, g=12, p=18)},
    clavicula=(3.0, 1.0), dedos=(26.0, 14.0), abre_R=7.0)

# ---------------------------------------------------------------------------
# Pasos hacia cualquier lado con el pecho mirando a la mira. 'rumbo': hacia dónde se avanza visto desde la cadera
# (grados, + a la derecha, 180 = para atrás). El juego pone el resto del ángulo girando la cadera (cuerpoVivo.js) y mezcla
# los dos rumbos vecinos, así que todos los de una misma marcha comparten 'duty' y fase con el ciclo que va para adelante.
# Solo llevan cadera, Spine y piernas: arriba van la pose del arma o los brazos del ciclo de frente.
class CicloRumbo(Ciclo):
    # vuelo: {u: (ángulo cadera-tobillo hacia el rumbo, largo de la pierna 0..1, inclinación del pie en el mundo, dx[, dedos])}
    def __init__(self, nombre, **k):
        self.rumbo, self.alcance, self.empuje = 0.0, 0.3, 0.4      # m que el pie apoya adelante y despega atrás (en el rumbo)
        self.gira_pie, self.gira_rodilla = 0.5, 0.45               # cuánto acompañan el pie y la rodilla al rumbo
        self.recuesta = 0.0                                        # el cuerpo se tira hacia el rumbo (grados)
        self.canto = 14.0                                          # el pie se apoya de canto en las puntas del paso
        self.rodea = 0.0                                           # la pata que cruza pasa por adelante de la otra (m)
        self.centro = (0.0, 0.0)
        super().__init__(nombre, **dict(dict(y_land=0, y_off=1), **k))
        self.metros = (self.alcance + self.empuje) / self.duty
        r = rad(self.rumbo)
        self.d, self.n = V(-math.sin(r), -math.cos(r), 0), V(math.cos(r), -math.sin(r), 0)
        # para atrás la rodilla y la punta siguen adelante: acompañan al rumbo contrario
        q = self.rumbo if abs(self.rumbo) <= 90 else self.rumbo - math.copysign(180, self.rumbo)
        self.yaw_pie, self.yaw_rod = -q * self.gira_pie, -q * self.gira_rodilla

    def poner_cadera(self, p, fase):
        b = super().poner_cadera(p, fase)
        lat = math.sin(rad(self.rumbo))
        self.rol += self.recuesta * lat
        p.orientar('Hips', GIRO(self.yaw) @ LADEO(self.rol) @ INCL(self.incl_cadera + self.bob_cadera * b))
        return b

    def apoyo(self, l, u):
        A0 = base()['A'][l]
        Ap = V(S(l) * self.ancho + self.centro[0], A0.y + self.centro[1], A0.z) + self.d * lerp(self.alcance, -self.empuje, u)
        a, b = self.roll
        p0, p1, p2 = self.pies
        pitch = lerp(p0, p1, ss(0, a, u)) if u < a else p1 if u < b else lerp(p1, p2, ((u - b) / (1 - b)) ** self.exp_off)
        canto = self.canto * math.sin(rad(self.rumbo)) * lerp(-0.7, 1, u)
        return self.rodar(l, Ap, pitch, canto), pitch, canto

    def poner_brazo(self, p, l, fase):
        pass

    def giro_de(self, l):
        return GIRO(self.yaw_pie + S(l) * self.giro_pie)

    def rodar(self, l, Ap, pitch, canto):
        # como tobillo_rueda, pero inclinando en los ejes del pie: la bola (o el talón) no se mueve del piso
        A0 = base()['A'][l]
        c = (contacto(l, 'talon') if pitch < 0 else V(S(l) * 0.22, -0.08, BOLA)) - A0
        Rz = self.giro_de(l)
        return Ap + Rz @ c - Rz @ LADEO(canto) @ INCL(pitch) @ c

    def polar(self, H, A):
        D = A - H
        return math.degrees(math.atan2(D.dot(self.d), -D.z)), D.length / base()['pierna']

    def _estado_apoyo(self, l, u):
        p = reposo()
        self.poner_cadera(p, u * self.duty + (0.0 if l == 'L' else 0.5))
        A, pitch, canto = self.apoyo(l, u)
        q, largo = self.polar(p.head('UpperLeg.' + l), A)
        return np.array([q, largo, A.dot(self.n), pitch, -max(0.0, pitch), canto])

    def curva_vuelo(self, l):
        if l not in self._sw:
            h = 2e-3
            k = (1 - self.duty) / self.duty
            e0, e1 = self._estado_apoyo(l, 1.0), self._estado_apoyo(l, 0.0)
            d0 = (e0 - self._estado_apoyo(l, 1 - h)) / h * k
            d1 = (self._estado_apoyo(l, h) - e1) / h * k
            d0[4], d1[4] = 0.0, 0.0
            # la pata de adelante en el rumbo cruza por atrás y la otra por adelante
            lado = -S(l) * math.sin(rad(self.rumbo)) * self.rodea
            ks = [(0.0, e0)]
            for u in sorted(self.vuelo):
                q, largo, pitch, dx = self.vuelo[u][:4]
                toe = self.vuelo[u][4] if len(self.vuelo[u]) > 4 else 0.0
                # n apunta a la izquierda-adelante según el rumbo: 'lado' se mide hacia adelante del cuerpo
                adel = -self.n.y
                ks.append((u, [q, largo, lerp(e0[2], e1[2], u) + S(l) * dx - lado * math.sin(math.pi * u) * (1 if adel >= 0 else -1),
                               pitch, toe, lerp(e0[5], e1[5], u)]))
            ks.append((1.0, e1))
            self._sw[l] = Esp(ks, d0=d0, d1=d1)
        return self._sw[l]

    def poner_pie(self, p, l, fase):
        f = fase % 1.0
        if f < self.duty or f > 1 - 1e-9:
            A, pitch, canto = self.apoyo(l, f / self.duty if f < self.duty else 0.0)
            toe = -max(0.0, pitch)
        else:
            q, largo, e, pitch, toe, canto = self.curva_vuelo(l)((f - self.duty) / (1 - self.duty))
            H = p.head('UpperLeg.' + l)
            d2, e = (largo * base()['pierna']) ** 2, e - H.dot(self.n)
            r = math.sqrt(max(d2 - e * e, 1e-4))
            A = H + self.d * (r * math.sin(rad(q))) + self.n * e - V(0, 0, r * math.cos(rad(q)))
        pierna(p, l, A, polo=GIRO(self.yaw_rod) @ V(S(l) * self.polo_x, -1.0, 0.0), pie=False)
        Rz = self.giro_de(l)
        p.orientar('Foot.' + l, Rz @ LADEO(canto) @ INCL(pitch))
        p.orientar('Toe.' + l, Rz @ LADEO(canto) @ INCL(pitch + toe))


# De frente al rumbo (costado) y de espaldas (atrás): lo que cambia entre la marcha al trote, a la carrera y agachado
_LADO = dict(
    Trote=dict(duty=0.33, alcance=0.32, empuje=0.38, ancho=0.115, giro_pie=-4.0, polo_x=0.16, pies=(-8.0, 0.0, 48.0), roll=(0.18, 0.45),
               cadera=[(0.0, -0.118), (0.14, -0.142), (0.33, -0.112), (0.42, -0.104)], balanceo=0.010, fase_giro=-0.05,
               giro_cadera=13.0, ladeo_cadera=3.5, incl_cadera=8.0, incl=10.0, giro_pecho=5.0, ladeo_pecho=2.0, recuesta=4.0, rodea=0.09,
               vuelo={0.18: (-36, 0.87, 80, 0.0, -5), 0.42: (-22, 0.71, 72, 0.0), 0.68: (9, 0.74, 24, 0.0), 0.88: (22, 0.93, -4, 0.0)}),
    Correr=dict(duty=0.186, alcance=0.31, empuje=0.42, ancho=0.105, giro_pie=-6.0, polo_x=0.12, pies=(-3.0, 0.0, 61.0), roll=(0.16, 0.36),
                cadera=[(0.0, -0.092), (0.09, -0.130), (0.186, -0.090), (0.345, -0.036)], balanceo=0.008,
                giro_cadera=17.0, ladeo_cadera=5.0, incl_cadera=10.0, bob_cadera=1.5, incl=13.0, giro_pecho=6.0, ladeo_pecho=3.0, recuesta=6.0, rodea=0.11,
                vuelo={0.16: (-46, 0.86, 98, 0.0, -6), 0.36: (-46, 0.58, 112, 0.0), 0.52: (-20, 0.54, 82, 0.0),
                       0.68: (11, 0.67, 32, 0.0), 0.82: (25, 0.87, 0, 0.0), 0.94: (23, 0.97, -8, 0.0)}),
    Agachado=dict(duty=0.46, alcance=0.36, empuje=0.37, ancho=0.165, giro_pie=2.0, polo_x=0.34, pies=(-6.0, 0.0, 44.0), roll=(0.16, 0.44),
                  cadera=[(0.0, -0.326), (0.17, -0.340), (0.36, -0.324)], cadera_y=[(0.0, 0.03)], balanceo=0.012, fase_giro=-0.03,
                  giro_cadera=11.0, ladeo_cadera=3.0, incl_cadera=17.0, bob_cadera=0.6, incl=23.0, giro_pecho=4.0, ladeo_pecho=1.5, recuesta=2.0, rodea=0.10,
                  vuelo={0.22: (-24, 0.54, 52, 0.0, -8), 0.50: (4, 0.49, 32, 0.0), 0.80: (27, 0.65, 4, 0.0)}),
)
# para atrás se pisa con la punta, el talón baja y se empuja desde adelante: cadera más baja y pasos más cortos
_ATRAS = dict(
    Trote=dict(alcance=0.34, empuje=0.24, pies=(34.0, 0.0, 20.0), roll=(0.34, 0.70), incl_cadera=9.0, incl=12.0, giro_cadera=7.0, recuesta=2.0,
               cadera=[(0.0, -0.140), (0.14, -0.160), (0.33, -0.136), (0.42, -0.130)],
               vuelo={0.22: (-14, 0.73, 24, 0.0, -4), 0.48: (5, 0.62, 40, 0.0), 0.74: (26, 0.68, 52, 0.0), 0.92: (28, 0.80, 42, 0.0, -14)}),
    Correr=dict(alcance=0.40, empuje=0.24, pies=(38.0, 0.0, 24.0), roll=(0.40, 0.72), incl_cadera=11.0, incl=15.0, giro_cadera=9.0, recuesta=3.0,
                cadera=[(0.0, -0.120), (0.09, -0.150), (0.186, -0.116), (0.345, -0.076)],
                vuelo={0.18: (-17, 0.74, 28, 0.0, -4), 0.40: (-4, 0.60, 46, 0.0), 0.60: (18, 0.56, 64, 0.0), 0.80: (33, 0.66, 66, 0.0), 0.94: (31, 0.80, 50, 0.0, -20)}),
    Agachado=dict(alcance=0.38, empuje=0.28, pies=(30.0, 4.0, 22.0), roll=(0.30, 0.66), recuesta=1.0, giro_cadera=7.0,
                  vuelo={0.22: (-16, 0.52, 24, 0.0, -4), 0.50: (6, 0.47, 34, 0.0), 0.80: (30, 0.58, 36, 0.0, -10)}),
)
RUMBO = 60.0                 # ángulo de los costados: los clips quedan cada 60°, así mezclar dos vecinos casi no acorta el paso
for _g, _t in _LADO.items():
    for _s, _l in ((1, 'Der'), (-1, 'Izq')):
        CICLOS[_g + _l] = dict(_t, rumbo=_s * RUMBO)
        CICLOS[_g + 'Atras' + _l] = dict(_t, **dict(_ATRAS[_g], rumbo=_s * (180 - RUMBO)))
    CICLOS[_g + 'Atras'] = dict(_t, **dict(_ATRAS[_g], rumbo=180.0, canto=0.0, rodea=0.0))
RUMBOS = [n for n in CICLOS if 'rumbo' in CICLOS[n]]


_CIC = {}


def ciclo(nombre):
    if nombre not in _CIC:
        _CIC[nombre] = (CicloRumbo if 'rumbo' in CICLOS[nombre] else Ciclo)(nombre, **CICLOS[nombre])
    return _CIC[nombre]


def pose_ciclo(nombre):
    g = ciclo(nombre)
    return lambda f: g.pose(f / g.T)


# ---------------------------------------------------------------------------
# IK de brazo con la torsión sacada de la bisagra del codo (Pose.ik la saca del polo y salta si el polo queda paralelo
# al brazo en reposo, cosa que pasa con los brazos arriba, adelante o nadando).
def brazo2(p, l, W, polo):
    a, b = 'UpperArm.' + l, 'LowerArm.' + l
    H = p.head(a)
    L1, L2 = p.bones[a].length, p.bones[b].length
    D = Vector(W) - H
    DIAG['brazo'] = max(DIAG.get('brazo', 0.0), D.length / (L1 + L2))
    DIAG['brazo' + l] = max(DIAG.get('brazo' + l, 0.0), D.length / (L1 + L2))
    d = min(max(D.length, abs(L1 - L2) + 0.03), (L1 + L2) * 0.998)
    n = D.normalized()
    e = Vector(polo)
    e = (e - n * e.dot(n)).normalized()
    ca = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)
    C = n * (L1 * ca) + e * (L1 * math.sqrt(1 - ca * ca))
    h = n.cross(e)
    p.frame(a, C, IZQ, h)
    p.frame(b, n * d - C, IZQ, h)


def poner_mano2(p, l, P, R, polo, off=OFF_PUNO, reparto=0.5):
    brazo2(p, l, Vector(P) - R @ off, polo)
    mano(p, l, R, reparto)


def arma2(p, G, d, u, tipo='largo', polo_R=V(-0.6, 0.8, -0.5), polo_L=V(0.6, 0.0, -1.0), gatillo=12.0, izq=True, apoyo=APOYO):
    # como arma_en_manos (mismos agarres): G centro del puño derecho, d cañón, u arriba del arma; espacio del personaje
    G, d, u = Vector(G), Vector(d).normalized(), Vector(u)
    u = (u - d * u.dot(d)).normalized()
    r = d.cross(u)
    poner_mano2(p, 'R', G, rot_agarre('R', d, u), polo_R)
    p.dedos('R', 68, 28, indice=gatillo)
    if not izq:
        return
    if tipo == 'largo':
        poner_mano2(p, 'L', G + d * apoyo + u * 0.035, rot_mano(r * 0.8 + d * 0.55, -u), polo_L, off=OFF_PALMA)
        p.dedos('L', 42, 18, abre=4)
    elif tipo == 'vertical':
        poner_mano2(p, 'L', G + d * apoyo, rot_agarre('L', d, u), polo_L)
        p.dedos('L', 70, 35)


# ---------------------------------------------------------------------------
# Piernas sueltas
def pie_fijo(p, l, x, y, afuera=0.0, pitch=0.0, rodilla=0.25):
    # pie apoyado: tobillo a x del centro (hacia su lado) y a y del reposo; afuera: punta girada hacia afuera;
    # pitch > 0 levanta el talón con los dedos planos
    A0 = base()['A'][l]
    yaw = S(l) * afuera
    A = tobillo_rueda(l, V(S(l) * x, A0.y + y, A0.z), pitch, yaw)
    pierna(p, l, A, pitch, -max(0.0, pitch), yaw, polo=V(S(l) * rodilla, -1, 0))


def pierna_ang(p, l, muslo, rod, x=0.12, tob=0.0, toe=0.0, yaw=0.0, polo_x=0.15):
    # pierna en el aire por ángulos (como el vuelo de Ciclo); tob: pie respecto de la pierna (+ punta abajo)
    A = Ciclo.a_tobillo(None, p.head('UpperLeg.' + l), muslo, max(rod, 3.0), S(l) * x)
    pierna(p, l, A, rod - muslo + tob, toe, S(l) * yaw, polo=V(S(l) * polo_x, -1.0, 0.0) if muslo < 80 else V(S(l) * polo_x, -0.6, 0.8))


# ---------------------------------------------------------------------------
# Quieto: el peso en la pierna derecha, la izquierda suelta adelante. La cadera pasa el peso despacio, el pecho respira
# y la cabeza mira apenas a los costados. La columna baja (Spine) queda casi derecha: arriba se pone la pose del pico.
QUIETO_T = 96


def cuerpo_quieto(peso=0.0, resp=0.0, mira=0.0, sube=0.0, pecho=(0.0, 0.0, 0.0), cabeza=(0.0, 0.0, 0.0), cadera_giro=0.0,
                  hombros=(0.0, 0.0, 0.0, 0.0)):
    # peso: -1 todo a la derecha .. +1 hacia la izquierda; resp: respiración (-1..1); pecho y cabeza: (incl, giro, ladeo)
    # de más; hombros: (izq arriba, izq adelante, der arriba, der adelante) de más
    p = reposo()
    p.mover_cadera(V(-0.046 + 0.013 * peso, 0.004 * peso - 0.006, -0.020 - 0.003 * peso + 0.002 * resp + sube))
    p.orientar('Hips', GIRO(-7 + 1.2 * peso + cadera_giro) @ LADEO(-5.0 + 1.8 * peso) @ INCL(1.5))
    pi, pg, pl = pecho
    p.orientar('Spine', GIRO(-3.0 + 0.5 * peso + cadera_giro * 0.6 + pg * 0.2) @ LADEO(-0.5 + pl * 0.25) @ INCL(0.0 - 0.3 * resp + pi * 0.3))
    p.orientar('Spine1', GIRO(0.5 + pg * 0.6) @ LADEO(2.0 - 0.6 * peso + pl * 0.65) @ INCL(-1.0 - 1.0 * resp + pi * 0.7))
    p.orientar('Spine2', GIRO(3.0 - 0.5 * peso + pg) @ LADEO(2.8 - 0.9 * peso + pl) @ INCL(-2.0 - 1.9 * resp + pi))
    ci, cg, cl = cabeza
    p.orientar('Neck', GIRO(1.5 + 3.0 * mira + lerp(pg, cg, 0.55)) @ LADEO(0.5 + lerp(pl, cl, 0.55)) @ INCL(1.0 + 0.4 * resp + lerp(pi, ci, 0.6)))
    p.orientar('Head', GIRO(1.0 + 6.5 * mira + cg) @ LADEO(-1.5 + cl) @ INCL(1.0 + 0.8 * resp + ci))
    for l, a, b in (('L', hombros[0], hombros[1]), ('R', hombros[2], hombros[3])):
        hombro(p, l, 1.6 * resp + a - 1.5, b)
    pie_fijo(p, 'R', 0.128, 0.035, 6.0, rodilla=0.22)
    pie_fijo(p, 'L', 0.205, -0.085, 12.0, rodilla=0.42)
    return p


def brazo_colgado(p, l, resp=0.0, vaiven=0.0):
    if l == 'L':
        brazo_ang(p, 'L', 3 + vaiven, 24 + 1.5 * resp, abre=14, giro=20, pron=24, muneca=6)
    else:
        brazo_ang(p, 'R', 7 + vaiven, 26 + 1.5 * resp, abre=17, giro=16, pron=22, muneca=6)
    p.dedos(l, 26 + 2 * resp, 14, abre=2, indice=18, menique=32)


def onda_quieto(f, T=QUIETO_T):
    t = f / T
    return (math.sin(W2 * t), math.sin(W2 * t - 1.1), 0.75 * math.sin(W2 * t + 2.3) + 0.35 * math.sin(2 * W2 * t + 0.4))


def pose_quieto2(f, T=QUIETO_T):
    peso, resp, mira = onda_quieto(f, T)
    p = cuerpo_quieto(peso, resp, mira)
    v = 1.2 * math.sin(W2 * f / T - 0.6)
    brazo_colgado(p, 'L', resp, v)
    brazo_colgado(p, 'R', resp, -v)
    return p


# ---------------------------------------------------------------------------
# Parado con un arma: pie izquierdo adelante, rodillas dobladas, cadera baja. Arriba manda la pose del arma.
def pose_quieto_arma(f, T=QUIETO_T):
    peso, resp, mira = onda_quieto(f, T)
    p = reposo()
    p.mover_cadera(V(0.004 * peso, -0.005 + 0.006 * peso, -0.066 + 0.004 * resp))
    p.orientar('Hips', GIRO(-14 + 0.8 * peso) @ LADEO(-0.8 * peso) @ INCL(6))
    p.orientar('Spine', GIRO(-6) @ INCL(4.0 - 0.3 * resp))
    p.orientar('Spine1', GIRO(-10) @ INCL(4 - 0.8 * resp))
    p.orientar('Spine2', GIRO(-14) @ INCL(4 - 1.4 * resp))
    p.orientar('Neck', GIRO(-6 + mira) @ INCL(4))
    p.orientar('Head', GIRO(2 * mira) @ INCL(3 + 0.6 * resp))
    pie_fijo(p, 'L', 0.165, -0.165, 4.0, rodilla=0.22)
    pie_fijo(p, 'R', 0.180, 0.110, 26.0, rodilla=0.55)
    brazo_ang(p, 'L', 14, 62 + 2 * resp, abre=16, giro=30, pron=20)
    brazo_ang(p, 'R', 6, 58 + 2 * resp, abre=20, giro=22, pron=20)
    for l in 'LR':
        p.dedos(l, 40, 24)
    return p


# ---------------------------------------------------------------------------
# Salto. El juego lo recorre por la velocidad vertical: 0 a 13 subiendo, 13 = arriba de todo, 13 a 24 cayendo.
SALTO2 = Tabla({
    0: dict(z=0.0, y=0.0, hg=9, hi=10, pi=13, pg=-10, ci=0, mL=-20, rL=14, tL=34, mR=52, rR=88, tR=6,
            L=(52, 88, 18, 20, 10), R=(-46, 70, 22, 8, 20)),
    4: dict(z=0.02, y=0.0, hg=11, hi=6, pi=6, pg=-11, ci=-5, mL=-27, rL=28, tL=30, mR=82, rR=98, tR=8,
            L=(84, 72, 34, 14, 14), R=(-18, 62, 48, 6, 30)),
    8: dict(z=0.03, y=0.0, hg=9, hi=2, pi=0, pg=-7, ci=-3, mL=-27, rL=48, tL=26, mR=90, rR=96, tR=10,
            L=(76, 66, 50, 8, 28), R=(-6, 66, 62, 2, 40)),
    13: dict(z=0.03, y=0.0, hg=6, hi=0, pi=-5, pg=-3, ci=2, mL=-18, rL=66, tL=24, mR=80, rR=88, tR=12,
             L=(48, 70, 56, 6, 40), R=(0, 70, 68, 0, 48)),
    18: dict(z=0.015, y=0.0, hg=3, hi=3, pi=2, pg=1, ci=9, mL=4, rL=48, tL=20, mR=48, rR=58, tR=14,
             L=(28, 64, 66, 2, 54), R=(14, 66, 74, 0, 54)),
    24: dict(z=0.0, y=0.0, hg=2, hi=8, pi=10, pg=2, ci=12, mL=10, rL=22, tL=16, mR=27, rR=33, tR=12,
             L=(30, 64, 46, 12, 42), R=(16, 62, 54, 8, 46)),
})


def pose_salto2(f, espejo=False):
    # espejo: empuja el pie derecho y sube la rodilla izquierda (el juego elige según el pie que va adelante)
    k = SALTO2(f)
    e = -1 if espejo else 1
    piv, sube = ('R', 'L') if espejo else ('L', 'R')
    hg, pg = k['hg'] * e, k['pg'] * e
    p = reposo()
    p.mover_cadera(V(0, k['y'], k['z']))
    p.orientar('Hips', GIRO(hg) @ LADEO(hg * 0.4) @ INCL(k['hi']))
    p.orientar('Spine', GIRO(lerp(hg, pg, 0.3)) @ INCL(lerp(k['hi'], k['pi'], 0.4)))
    p.orientar('Spine1', GIRO(lerp(hg, pg, 0.7)) @ INCL(lerp(k['hi'], k['pi'], 0.8)))
    p.orientar('Spine2', GIRO(pg) @ INCL(k['pi']))
    p.orientar('Neck', GIRO(pg * 0.4) @ INCL(lerp(k['pi'], k['ci'], 0.6)))
    p.orientar('Head', INCL(k['ci']))
    pierna_ang(p, piv, k['mL'], k['rL'], 0.115, k['tL'], -4, -4)
    pierna_ang(p, sube, k['mR'], k['rR'], 0.135, k['tR'], 0, -4)
    for l, de in ((piv, 'L'), (sube, 'R')):
        v, c, a, g, pr = k[de]
        hombro(p, l, clamp(a / 8.0, 0, 11), 0)
        brazo_ang(p, l, v, c, a, g, pr, muneca=-8)
        p.dedos(l, 18, 10, abre=7)
    return p


# ---------------------------------------------------------------------------
# Frenar de golpe: clava un pie adelante con el talón, la cadera se queda atrás y abajo, los brazos abren para no irse de
# boca. Termina cerca de Quieto. adelante: qué pie clava.
FRENA_T = 12
FRENA = Tabla({
    0: dict(z=-0.105, y=0.10, hi=-4, pi=-9, ci=3, ya=-0.47, pa=-24, yb=0.17, pb=34, A=(26, 58, 24, 14, 20), B=(-34, 62, 26, 4, 30)),
    3: dict(z=-0.200, y=0.13, hi=4, pi=2, ci=2, ya=-0.43, pa=-2, yb=0.15, pb=42, A=(44, 50, 34, 10, 26), B=(6, 58, 34, 10, 34)),
    7: dict(z=-0.115, y=0.05, hi=5, pi=6, ci=2, ya=-0.31, pa=0, yb=0.10, pb=22, A=(24, 40, 22, 12, 20), B=(8, 46, 22, 12, 26)),
    12: dict(z=-0.030, y=0.0, hi=2, pi=0, ci=1, ya=-0.17, pa=0, yb=0.06, pb=4, A=(6, 26, 14, 12, 18), B=(4, 26, 14, 12, 18)),
})


def pose_frena(f, adelante='R'):
    k = FRENA(f)
    a, b = adelante, 'L' if adelante == 'R' else 'R'
    g = 10.0 * S(b) * (1 - f / FRENA_T)            # la cadera acompaña al pie de adelante
    p = reposo()
    p.mover_cadera(V(0.012 * S(b), k['y'], k['z']))
    p.orientar('Hips', GIRO(g) @ INCL(k['hi']))
    p.orientar('Spine', GIRO(g * 0.5) @ INCL(lerp(k['hi'], k['pi'], 0.4)))
    p.orientar('Spine1', GIRO(-g * 0.2) @ INCL(lerp(k['hi'], k['pi'], 0.8)))
    p.orientar('Spine2', GIRO(-g * 0.6) @ INCL(k['pi']))
    p.orientar('Neck', GIRO(-g * 0.2) @ INCL(lerp(k['pi'], k['ci'], 0.6)))
    p.orientar('Head', INCL(k['ci']))
    pie_fijo(p, a, 0.150, k['ya'], 6.0, pitch=k['pa'])
    pie_fijo(p, b, 0.150, k['yb'], 12.0, pitch=k['pb'])
    for l, q in ((b, 'A'), (a, 'B')):              # el brazo contrario al pie va adelante
        hombro(p, l, clamp(k[q][2] / 7.0, 0, 8), 0)
        brazo_ang(p, l, *k[q])
        p.dedos(l, 22, 12, abre=6)
    return p


# ---------------------------------------------------------------------------
# Caer de alto a la carrera: rueda hacia adelante. La cadera da la vuelta entera (th) y su altura se resuelve para que lo
# que esté más abajo del cuerpo apoye justo en el piso.
RODADA_T = 16
RODADA = Tabla({
    0: dict(th=22, fl=16, m=62, r=84, v=66, c=46, a=10),
    3: dict(th=80, fl=42, m=92, r=88, v=104, c=62, a=16),
    6: dict(th=170, fl=62, m=124, r=128, v=74, c=104, a=14),
    9: dict(th=262, fl=58, m=126, r=132, v=58, c=112, a=12),
    11.5: dict(th=330, fl=44, m=112, r=122, v=52, c=96, a=12),
    13.7: dict(th=376, fl=26, m=100, r=112, v=40, c=80, a=16),
    16: dict(th=374, fl=8, m=48, r=62, v=16, c=78, a=14),
})
BULTOS = (('Head', 0.14, 0.09), ('Neck', 0.09, 0.0), ('Spine2', 0.17, 0.0), ('Spine1', 0.17, 0.0), ('Hips', 0.17, 0.0), ('LowerLeg.L', 0.07, 0.0), ('LowerLeg.R', 0.07, 0.0),
          ('Foot.L', 0.095, 0.0), ('Foot.R', 0.095, 0.0), ('Toe.L', 0.03, 0.0), ('Toe.R', 0.03, 0.0))


def _rodada(f, z):
    k = RODADA(f)
    th, fl = k['th'], k['fl']
    p = reposo()
    p.mover_cadera(V(0, 0, z))
    lado = 9.0 * math.sin(math.pi * clamp(f / RODADA_T, 0, 1))      # rueda sobre un hombro, no sobre la nuca
    G = GIRO(lado) @ LADEO(lado * 0.8)
    p.orientar('Hips', G @ INCL(th))
    p.orientar('Spine', G @ INCL(th + fl * 0.35))
    p.orientar('Spine1', G @ INCL(th + fl * 0.7))
    p.orientar('Spine2', G @ INCL(th + fl))
    p.orientar('Neck', G @ INCL(th + fl * 1.25))
    p.orientar('Head', G @ INCL(th + fl * 1.45))
    for l in 'LR':
        m = k['m'] + (6 if l == 'R' else -6) - th
        A = Ciclo.a_tobillo(None, p.head('UpperLeg.' + l), m, k['r'], S(l) * 0.13)
        pierna(p, l, A, k['r'] - m + 10, 0, S(l) * -4, polo=INCL(th) @ V(S(l) * 0.2, -1.0, 0.0 if k['m'] < 80 else 0.8))
        hombro(p, l, 4, 6)
        brazo_ang(p, l, k['v'], k['c'], k['a'], 34, 20)
        p.dedos(l, 50, 34)
    return p


def pose_rodada(f):
    p = _rodada(f, 0.0)
    abajo = min(min(p.head(n).z, (p.tail(n).z if n == 'Head' else 9.0)) - r for n, r, _ in BULTOS)
    return _rodada(f, SUELO - abajo)


# ---------------------------------------------------------------------------
# Caer de alto parado: una rodilla y una mano en el piso, y se levanta.
CAIDA_T = 20
_CAE = Esp([(0, 0.55), (2.5, 1.0), (6, 0.97), (10, 0.80), (15, 0.25), (20, 0.0)])


def _rodilla_y_mano():
    p = reposo()
    p.mover_cadera(V(-0.012, 0.115, -0.468))
    p.orientar('Hips', GIRO(-10) @ LADEO(-2) @ INCL(30))
    p.orientar('Spine', GIRO(-12) @ INCL(42))
    p.orientar('Spine1', GIRO(-16) @ INCL(52))
    p.orientar('Spine2', GIRO(-20) @ LADEO(4) @ INCL(58))
    p.orientar('Neck', GIRO(-8) @ INCL(36))
    p.orientar('Head', GIRO(0) @ INCL(10))
    rodilla_piso(p, 'R', 0.150, 0.140, tob=(0.03, 0.41, 0.115), pitch=88, toe=-86)
    pie_fijo(p, 'L', 0.205, -0.330, 10.0, rodilla=0.45)
    hombro(p, 'L', 2, 10)
    palma_piso(p, 'L', 0.06, -0.52, afuera=-20)
    hombro(p, 'R', 6, -8)
    brazo_ang(p, 'R', -48, 34, 34, 0, 40)
    p.dedos('R', 40, 24)
    return p


def pose_cae_fuerte(f):
    q = cuerpo_quieto()
    for l in 'LR':
        brazo_colgado(q, l)
    w = clamp(_CAE(f), 0.0, 1.0)
    return mezcla(q, _rodilla_y_mano(), w)


# ---------------------------------------------------------------------------
# Agachado
def torso_agachado(p, incl=22.0, giro=0.0, mira=0.0, resp=0.0):
    # la columna baja lleva poca inclinación: arriba se ponen las poses de arma
    p.orientar('Spine', GIRO(giro * 0.3) @ INCL(incl * 0.68))
    p.orientar('Spine1', GIRO(giro * 0.7) @ INCL(incl * 0.9 - 0.6 * resp))
    p.orientar('Spine2', GIRO(giro) @ INCL(incl - 1.4 * resp))
    p.orientar('Neck', GIRO(giro * 0.4 + mira) @ INCL(incl * 0.45))
    p.orientar('Head', GIRO(2 * mira) @ INCL(3.0 + 0.6 * resp))


def pose_agachado(f, T=72):
    t = f / T
    peso, resp, mira = math.sin(W2 * t), math.sin(W2 * t - 0.9), math.sin(W2 * t + 2.0)
    p = reposo()
    p.mover_cadera(V(0.008 * peso, 0.045 + 0.004 * peso, -0.375 + 0.006 * resp))
    p.orientar('Hips', GIRO(-12 + 0.8 * peso) @ LADEO(-0.8 * peso) @ INCL(17))
    torso_agachado(p, 23.0, -4.0, mira, resp)
    pie_fijo(p, 'L', 0.185, -0.205, 8.0, rodilla=0.42)
    pie_fijo(p, 'R', 0.175, 0.225, 12.0, pitch=34.0, rodilla=0.50)
    brazo_ang(p, 'L', 34, 68 + 2 * resp, abre=14, giro=30, pron=30)
    brazo_ang(p, 'R', 14, 74 + 2 * resp, abre=24, giro=22, pron=26)
    for l in 'LR':
        p.dedos(l, 38, 22, abre=3)
    return p


CICLOS['AgachadoCaminar'] = dict(
    duty=0.46, y_land=-0.400, y_off=0.475, ancho=0.165, giro_pie=2.0, polo_x=0.36,
    pies=(-8.0, 0.0, 44.0), roll=(0.16, 0.44),
    cadera=[(0.0, -0.318), (0.17, -0.332), (0.36, -0.316)], cadera_y=[(0.0, 0.03)],
    balanceo=0.016, fase_giro=-0.03, giro_cadera=9.0, ladeo_cadera=3.0, incl_cadera=17.0, bob_cadera=0.6,
    incl=23.0, bob=0.9, giro_pecho=6.0, ladeo_pecho=1.5, mira=3.0, fase_brazo=-0.03,
    vuelo={0.22: (35, 118, -12, 0.0, -10), 0.50: (68, 120, -10, 0.006), 0.80: (79, 88, -10, 0.004)},
    brazos_t={0.0: dict(v=46, c=88, a=15, g=24, p=20), 0.25: dict(v=16, c=94, a=24, g=10, p=22),
              0.5: dict(v=-20, c=102, a=30, g=2, p=24), 0.75: dict(v=16, c=98, a=24, g=12, p=22)},
    clavicula=(3.0, 0.8), dedos=(44.0, 28.0), abre_R=10.0)


# ---------------------------------------------------------------------------
# Armas llevadas al esprintar. Mismos cuadros y misma fase que Sprint: la capa de piernas es la de Sprint y de acá sale
# el torso. El arma cuelga del pecho pero llega tarde: rebota ATRASO vueltas después que la cadera (2 a 3 cuadros a
# 9,5 m/s) y gira menos que el pecho, así se siente que pesa.
ATRASO = 0.16


def cuerpo_sprint(fase, giro=11.0, incl=None, brazos='L'):
    if ('arma', giro, incl) not in _CIC:
        k = dict(CICLOS['Sprint'], giro_pecho=giro)
        if incl is not None:
            k['incl'] = incl
        _CIC[('arma', giro, incl)] = Ciclo('Sprint', **k)
    return _CIC[('arma', giro, incl)].pose(fase, brazos)


def ondas_arma(fase):
    # (rebote vertical, vaivén lateral), atrasados: rebote 1 = arriba, dos veces por vuelta; vaivén 1 = hacia la izquierda
    g = ciclo('Sprint')
    r = -math.cos(2 * W2 * (fase - g.duty * 0.5 - ATRASO * 0.7))
    v = math.cos(W2 * (fase - g.fase_giro - ATRASO))
    return r, v


def en_pecho(p, sigue=0.6):
    # ejes del pecho con parte de su giro lateral descontado: lo que se sostiene con las dos manos no gira tanto
    D = p.delta('Spine2')
    f = D.to_3x3() @ ADELANTE
    yaw = math.degrees(math.atan2(f.x, -f.y))
    return D, GIRO(-yaw * (1 - sigue)) @ D.to_3x3()


def pose_rifle_sprint(f, T=32):
    # rifle cruzado bajo el pecho: culata junto a las costillas derechas, cañón abajo y a su izquierda
    r, v = ondas_arma(f / T)
    p = cuerpo_sprint(f / T, giro=12.0, brazos='')
    D, R3 = en_pecho(p, 0.7)
    hombro(p, 'R', 2.0 + 2.0 * r, 5.0)
    hombro(p, 'L', 1.0 + 2.0 * r, 9.0)
    G = D @ V(-0.165 + 0.018 * v, -0.285, 1.225 + 0.016 * r)
    f1 = R3 @ ADELANTE
    Y = GIRO(math.degrees(math.atan2(f1.x, -f1.y)) + 4 * v)      # solo el giro del pecho: la caída del cañón no depende de la inclinación
    d = Y @ LADEO(-3.5 * r) @ V(0.78, -0.46, -0.46)
    u = Y @ LADEO(3 * v) @ V(0.45, -0.30, 1.0)
    arma2(p, G, d, u, 'largo', polo_R=R3 @ V(-0.9, 0.75, -0.35), polo_L=R3 @ V(1.0, 0.35, -0.6))
    return p


def pose_pistola_sprint(f, T=32):
    # la pistola pegada al pecho, cañón arriba y adelante, con un bombeo corto; el izquierdo bombea entero
    r, v = ondas_arma(f / T)
    p = cuerpo_sprint(f / T, giro=13.0)
    c = math.cos(W2 * (f / T - ciclo('Sprint').fase_brazo - 0.04))      # 1 = brazo derecho adelante
    D, R3 = en_pecho(p, 0.8)
    hombro(p, 'R', 2.0 * r, 5.0 * c)
    G = D @ V(-0.205 + 0.03 * c, -0.235 - 0.085 * c, 1.185 + 0.055 * c + 0.012 * r)
    d = R3 @ GIRO(10 + 6 * c) @ INCL(-32 - 12 * c + 4 * r) @ ADELANTE
    u = R3 @ GIRO(10 + 6 * c) @ LADEO(-12) @ INCL(-32 - 12 * c) @ ARRIBA
    arma2(p, G, d, u, 'pistola', polo_R=R3 @ V(-0.75, 0.9, -0.35), izq=False)
    return p


def pose_lanza_sprint(f, T=32):
    # el tubo sobre el hombro derecho, casi horizontal; el brazo izquierdo bombea
    r, v = ondas_arma(f / T)
    p = cuerpo_sprint(f / T, giro=8.0, incl=19.0)
    D, R3 = en_pecho(p, 0.5)
    hombro(p, 'R', 6.0 + 1.5 * r, 3.0)
    p.orientar('Head', GIRO(-2) @ LADEO(5) @ INCL(7 - r))
    G = D @ V(-0.235 + 0.006 * v, -0.215, 1.455 + 0.014 * r)
    d = GIRO(3 + 3 * v) @ INCL(-7 + 3.0 * r) @ ADELANTE
    u = GIRO(3 + 3 * v) @ LADEO(2 * v) @ INCL(-7) @ ARRIBA
    arma2(p, G, d, u, 'vertical', polo_R=R3 @ V(-0.8, 0.2, -0.8), izq=False)
    return p


def pose_pico_sprint(f, T=32):
    # el pico bajo y colgando atrás: palma hacia afuera, el mango sale hacia atrás y afuera, la cabeza cerca del piso
    r, v = ondas_arma(f / T)
    p = cuerpo_sprint(f / T, giro=16.0)
    c = math.cos(W2 * (f / T - ciclo('Sprint').fase_brazo - 0.05))      # 1 = brazo derecho adelante
    ct = math.cos(W2 * (f / T - ciclo('Sprint').fase_brazo - 0.13))     # la cabeza del pico pesa: llega tarde
    D, R3 = en_pecho(p, 0.6)
    hombro(p, 'R', 1.5 * r, 7.0 * c - 3.0)
    # el brazo bombea de verdad (adelante sube con el codo doblado, atrás se estira)
    G = D @ V(-0.355 - 0.03 * abs(c), 0.00 - 0.20 * c, 0.955 + 0.014 * r + 0.055 * c)
    h = GIRO(4 * v - 7 * ct) @ INCL(-4 * r + 13 * ct) @ V(-0.36, 0.84, -0.30)
    k = V(-0.10, -0.45, -1.0)
    poner_mano2(p, 'R', G, rot_agarre('R', k - h * k.dot(h) / h.length_squared, h), R3 @ V(-0.8, 0.9, 0.1))
    p.dedos('R', 78, 50)
    return p


# ---------------------------------------------------------------------------
# Trepar un borde. El código mueve la raíz en línea recta con el avance u (0 a 1): TREPA_ALTO hacia arriba y TREPA_LARGO
# hacia adelante. El filo está a TREPA_FILO adelante de la raíz en u = 0 y sus cosas quietas (manos, pies) se escriben
# en el mundo y se pasan a la raíz. Para un borde más bajo (alto h) conviene arrancar en u = 1 - h / TREPA_ALTO: lo que
# falta subir coincide y las manos caen justo arriba del borde. Termina con el pie izquierdo tocando (fase 0 del trote).
TREPA_T = 16
TREPA_ALTO, TREPA_LARGO, TREPA_FILO = 1.2, 0.75, 0.50


def en_raiz(P, u):
    # punto fijo del mundo (raíz en u = 0) visto desde la raíz que sube y avanza
    return Vector(P) + V(0, TREPA_LARGO * u, -TREPA_ALTO * u)


TREPAR = Tabla({
    0.0: dict(y=0.02, z=-0.05, hi=10, pi=12, pg=8, pl=0, ci=-12, sub=(8, 6),
              HL=(0.20, -0.44, 1.38), HR=(-0.24, -0.32, 1.16), AL=(0.10, 0.26, 0.12), pL=(52, -20),
              AR=(-0.12, -0.10, 0.27), pR=(26, -6, -8), kR=(-0.25, -1.0, 0.0)),
    0.14: dict(y=-0.01, z=-0.055, hi=16, pi=20, pg=2, pl=0, ci=-12, sub=(12, 9),
               HL=(0.24, -0.47, 1.10), HR=(-0.24, -0.47, 1.10), AL=(0.11, 0.21, 0.06), pL=(58, -12),
               AR=(-0.15, 0.02, 0.32), pR=(30, -4, -14), kR=(-0.40, -1.0, 0.0)),
    0.30: dict(y=-0.01, z=-0.075, hi=33, pi=42, pg=-4, pl=-4, ci=4, sub=(10, 6),
               HL=(0.25, -0.35, 0.90), HR=(-0.27, -0.35, 0.90), AL=(0.12, 0.16, 0.13), pL=(50, -6),
               AR=(-0.30, 0.06, 0.56), pR=(26, 0, -40), kR=(-1.0, -0.45, 0.25)),
    0.42: dict(y=-0.01, z=-0.085, hi=46, pi=57, pg=-9, pl=-6, ci=12, sub=(8, 5),
               HL=(0.25, -0.26, 0.76), HR=(-0.38, -0.36, 0.98), AL=(0.13, 0.27, 0.22), pL=(62, 0),
               AR=(-0.27, -0.10, 0.76), pR=(14, 0, -30), kR=(-1.0, -0.90, 0.45)),
    0.58: dict(y=-0.01, z=-0.045, hi=42, pi=52, pg=-8, pl=-3, ci=12, sub=(3, 0),
               HL=(0.30, -0.20, 0.72), HR=(-0.42, -0.22, 0.98), AL=(0.13, 0.42, 0.34), pL=(84, 6),
               AR=(-0.13, -0.14, 0.60), pR=(4, 0, -12), kR=(-0.45, -1.0, 0.2)),
    0.76: dict(y=-0.02, z=-0.050, hi=27, pi=35, pg=3, pl=-1, ci=7, sub=(0, 0),
               HL=(0.37, -0.04, 0.90), HR=(-0.39, -0.24, 1.02), AL=(0.12, 0.26, 0.47), pL=(60, 0),
               AR=(-0.13, -0.06, 0.39), pR=(4, 0, -8), kR=(-0.30, -1.0, 0.0)),
    0.90: dict(y=-0.02, z=-0.055, hi=15, pi=23, pg=9, pl=1, ci=3, sub=(0, 0),
               HL=(0.35, 0.08, 1.0), HR=(-0.30, -0.34, 1.10), AL=(0.12, -0.22, 0.36), pL=(4, 0),
               AR=(-0.12, 0.10, 0.27), pR=(20, 0, -8), kR=(-0.25, -1.0, 0.0)),
    1.0: dict(y=0.0, z=-0.100, hi=9, pi=15, pg=10, pl=1, ci=2, sub=(0, 0),
              HL=(0.33, 0.20, 1.0), HR=(-0.20, -0.36, 1.16), AL=(0.12, -0.33, 0.10), pL=(-6, 0),
              AR=(-0.12, 0.30, 0.34), pR=(60, -10, -6), kR=(-0.20, -1.0, 0.0)),
})


def pose_trepar(f, T=TREPA_T):
    u = f / T
    k = TREPAR(u)
    A0 = base()['A']
    p = reposo()
    p.mover_cadera(V(-0.02 * math.sin(math.pi * u), k['y'], k['z']))
    p.orientar('Hips', GIRO(-0.6 * k['pg']) @ LADEO(-k['pl']) @ INCL(k['hi']))
    p.orientar('Spine', GIRO(-0.1 * k['pg']) @ INCL(lerp(k['hi'], k['pi'], 0.4)))
    p.orientar('Spine1', GIRO(0.5 * k['pg']) @ LADEO(k['pl'] * 0.6) @ INCL(lerp(k['hi'], k['pi'], 0.8)))
    p.orientar('Spine2', GIRO(k['pg']) @ LADEO(k['pl']) @ INCL(k['pi']))
    p.orientar('Neck', GIRO(0.4 * k['pg']) @ INCL(lerp(k['pi'], k['ci'], 0.6)))
    p.orientar('Head', INCL(k['ci']))
    # pie derecho: pisa arriba del borde desde u = 0,6 hasta 0,86 y despega
    top = SUELO + TREPA_ALTO
    pisa = en_raiz(V(-0.125, -TREPA_FILO - 0.17, A0['R'].z + TREPA_ALTO), u)
    w = ss(0.46, 0.60, u) * (1 - ss(0.86, 0.96, u))
    pitch, toe, yaw = k['pR']
    A = Vector(k['AR']).lerp(tobillo_rueda('R', pisa, max(0.0, pitch), 0.0), w)
    pierna(p, 'R', A, pitch, lerp(toe, -max(0.0, pitch), w), yaw, polo=Vector(k['kR']))
    # pie izquierdo: empuja contra el piso, un toque contra la pared y pasa doblado por arriba del filo
    pitch, toe = k['pL']
    pierna(p, 'L', Vector(k['AL']), pitch, toe, 6, polo=V(0.28, -1.0, 0.1))
    # manos: golpean el borde en u = 0,14, quedan clavadas mientras el cuerpo pasa; la derecha suelta cuando
    # llega la rodilla (0,38) y la izquierda empuja hasta 0,46
    for l in 'LR':
        s = S(l)
        hombro(p, l, k['sub'][0], k['sub'][1])
        w = ss(0.04, 0.14, u) * (1 - ss(0.38 if l == 'R' else 0.46, 0.52 if l == 'R' else 0.60, u))
        C = en_raiz(V(s * 0.255, -TREPA_FILO - 0.075, top + 0.034), u)
        P = Vector(k['H' + l]).lerp(C, w)
        R_borde = rot_mano(V(-s * 0.22, -1, 0.02), V(0, 0.02, 1))
        D3 = p.delta('Spine2').to_3x3()
        R_libre = rot_mano(D3 @ V(-s * 0.25, -0.8, lerp(0.7, -0.1, u)), D3 @ V(s * 0.75, 0.1 - 0.5 * (1 - u), 0.5))
        q = R_libre.to_quaternion().slerp(R_borde.to_quaternion(), w)
        poner_mano2(p, l, P, q.to_matrix(), V(s * 0.75, 1.0, lerp(-0.5, 0.35, ss(0.15, 0.5, u))), off=OFF_PALMA)
        p.dedos(l, lerp(lerp(14, 45, u), 8, w), lerp(20, 4, w), abre=lerp(4, 9, w))
    fin = ss(0.84, 1.0, u)                    # sale corriendo: el último cuadro es el primero del trote
    return mezcla(p, pose_ciclo('Trote')(0), fin) if fin else p


# ---------------------------------------------------------------------------
# Nado. La raíz va 1,30 m debajo de la superficie: el agua queda en AGUA (espacio del personaje).
AGUA = SUELO + 1.30
NADAR_T = 24
# mano respecto del hombro en una brazada: (adelante, arriba, afuera), hacia dónde va el codo y hacia dónde mira el
# dorso, en los mismos ejes. 0 entra al agua, 0,15 agarra, 0,32 tira, 0,5 empuja, 0,6 sale, 0,75 vuelve con el codo alto.
BRAZADA = Tabla({
    0.00: dict(P=(0.495, 0.02, -0.03), c=(0.10, 0.45, 1.0), z=(0.10, 1.0, 0.10)),
    0.15: dict(P=(0.46, -0.16, 0.00), c=(0.25, 0.55, 1.0), z=(0.55, 0.85, 0.05)),
    0.32: dict(P=(0.09, -0.40, -0.05), c=(0.35, 0.25, 1.0), z=(1.0, 0.10, 0.00)),
    0.48: dict(P=(-0.27, -0.33, 0.02), c=(-0.20, 0.45, 1.0), z=(0.90, 0.10, 0.45)),
    0.60: dict(P=(-0.38, -0.03, 0.14), c=(-0.25, 1.0, 0.75), z=(0.45, 0.45, 0.90)),
    0.74: dict(P=(-0.06, 0.16, 0.27), c=(0.00, 1.0, 0.45), z=(0.45, 0.75, 0.50)),
    0.88: dict(P=(0.30, 0.14, 0.12), c=(0.10, 0.90, 0.75), z=(0.40, 1.0, 0.20)),
}, 1.0)


def pose_nadar(f, T=NADAR_T):
    t = f / T                                   # el derecho entra en 0, el izquierdo en 0,5
    p = reposo()
    rolar = 30 * math.cos(W2 * (t - 0.10))      # + el hombro derecho abajo (el del brazo estirado)
    rolar_c = 15 * math.cos(W2 * (t - 0.16))
    b = math.cos(2 * W2 * (t - 0.30))           # sube un poco con cada tirón
    p.mover_cadera(V(0.012 * math.sin(W2 * t), 0.12, 0.135 + 0.012 * b))
    p.orientar('Hips', GIRO(2 * math.sin(W2 * t)) @ INCL(77 - 1.5 * b) @ GIRO(rolar_c))
    p.orientar('Spine', INCL(74 - 1.5 * b) @ GIRO(lerp(rolar_c, rolar, 0.35)))
    p.orientar('Spine1', INCL(70 - 1.5 * b) @ GIRO(lerp(rolar_c, rolar, 0.7)))
    p.orientar('Spine2', INCL(66 - 2 * b) @ GIRO(rolar))
    p.orientar('Neck', INCL(46) @ GIRO(rolar * 0.35))
    p.orientar('Head', GIRO(-0.18 * rolar) @ LADEO(-0.12 * rolar) @ INCL(22 - 2 * b))
    for l in 'LR':
        s = S(l)
        ps = t - (0.0 if l == 'R' else 0.5)
        k = BRAZADA(ps)
        # la clavícula acompaña: se estira al entrar y se levanta en la vuelta
        p.rot('Shoulder.' + l, p.delta('Spine2').to_3x3() @ ADELANTE, s * (10 + 12 * math.cos(W2 * (ps - 0.98))))
        ej = lambda q: V(s * q[2], -q[0], q[1])
        W = p.head('UpperArm.' + l) + ej(k['P'])
        brazo2(p, l, W, ej(k['c']))
        y = p.dir('LowerArm.' + l)
        z = ej(k['z'])
        flex = 14 * math.sin(W2 * (ps - 0.02))   # muñeca: quebrada al agarrar, suelta en la vuelta
        R = rot_mano(y, z)
        mano(p, l, R @ M3(V(1, 0, 0), -flex), reparto=0.5)
        cerr = 0.5 - 0.5 * math.cos(W2 * (ps - 0.25))
        p.dedos(l, 6 + 16 * cerr, 8, abre=1)
    D3 = p.delta('Hips').to_3x3()
    for l in 'LR':
        # patada: sale de la cadera, la rodilla y el tobillo llegan después
        w = 3 * W2 * t + (0.0 if l == 'L' else math.pi)
        muslo, rod, tob = 13 * math.sin(w), 20 + 17 * math.sin(w - 1.5), 52 - 14 * math.sin(w - 2.1)
        q = muslo + 2
        L1, L2 = p.bones['UpperLeg.L'].length, p.bones['LowerLeg.L'].length
        H = p.head('UpperLeg.' + l)
        A = H + D3 @ V(S(l) * 0.015, -L1 * math.sin(rad(q)) - L2 * math.sin(rad(q - rod)),
                       -L1 * math.cos(rad(q)) - L2 * math.cos(rad(q - rod)))
        pierna(p, l, A, polo=D3 @ V(S(l) * 0.10, -1.0, 0.0), pie=False)
        for n, a in (('Foot.' + l, tob), ('Toe.' + l, 10)):
            p.rot(n, D3 @ IZQ, a)
    return p


NADARQ_T = 48


def pose_nadar_quieto(f, T=NADARQ_T):
    # flotando parado: las manos reman en ocho cerca de la superficie y las piernas pedalean en círculos alternados
    t = f / T
    w = W2 * t
    p = reposo()
    b = math.sin(2 * w - 0.6)
    p.mover_cadera(V(0.014 * math.sin(w), 0.03, -0.095 + 0.020 * b))
    p.orientar('Hips', GIRO(4 * math.sin(w)) @ LADEO(2.5 * math.cos(w)) @ INCL(16))
    p.orientar('Spine', GIRO(2 * math.sin(w)) @ INCL(13))
    p.orientar('Spine1', GIRO(-1 * math.sin(w)) @ LADEO(-1.5 * math.cos(w)) @ INCL(11 - b))
    p.orientar('Spine2', GIRO(-3 * math.sin(w)) @ LADEO(-2.5 * math.cos(w)) @ INCL(10 - 2 * b))
    p.orientar('Neck', GIRO(-1 * math.sin(w)) @ INCL(4))
    p.orientar('Head', GIRO(5 * math.sin(w - 0.8)) @ LADEO(1.5 * math.cos(w)) @ INCL(-4 - 1.5 * b))
    for l in 'LR':
        s = S(l)
        a = 2 * w + (0.0 if l == 'L' else 0.9)
        fuera = math.sin(a)                      # + la mano va hacia afuera
        hombro(p, l, 7 + 2 * b, 4 - 3 * fuera)
        W = V(s * (0.41 + 0.12 * fuera), -0.34 + 0.07 * fuera, AGUA - 0.17 + 0.028 * math.sin(2 * a + 0.5))
        brazo2(p, l, W, V(s * 0.8, 0.55, -0.75))
        # la palma empuja hacia donde va: se inclina con la velocidad
        inc = 26 * math.cos(a)
        y = V(s * 0.35 + s * 0.25 * fuera, -1.0, 0.0)
        mano(p, l, rot_mano(y, V(s * math.sin(rad(-inc)), 0, math.cos(rad(inc)))), reparto=0.5)
        p.dedos(l, 9, 8, abre=4)
        c = 2 * w + (0.0 if l == 'L' else math.pi)
        # tobillo en círculo (visto de arriba): afuera adelante, adentro atrás; la rodilla más alta cuando se junta
        H = p.head('UpperLeg.' + l)
        A = H + V(s * (0.10 + 0.13 * math.cos(c)), 0.13 - 0.17 * math.sin(c), -0.64 - 0.07 * math.sin(c - 0.9))
        pierna(p, l, A, 38 + 16 * math.sin(c + 0.8), 8, s * (-14 - 8 * math.cos(c)), polo=V(s * 0.55, -1.0, 0.15))
    return p


# ---------------------------------------------------------------------------
# Derribado: en cuatro patas. La rodilla apoyada manda: se le da x, y y cuánto se levanta, y la altura sale del largo del
# muslo; la cadera sube y baja para que no se despegue del piso.
RODILLA_Z = SUELO + 0.075       # articulación de la rodilla con la rodillera contra el piso
PALMA_Z = SUELO + 0.042         # OFF_PALMA con la mano plana en el piso


def rodilla_piso(p, l, x, y, sube=0.0, tob=(0.0, 0.415, 0.035), pitch=146.0, toe=6.0, apoya=True):
    # tob: del tobillo respecto de la rodilla (hacia adentro, atrás, arriba). apoya: la altura de la rodilla sale del muslo
    s = S(l)
    H = p.head('UpperLeg.' + l)
    L1, L2 = p.bones['UpperLeg.' + l].length, p.bones['LowerLeg.' + l].length
    K = V(s * x, y, 0)
    dz = math.sqrt(max(L1 * L1 - (K.x - H.x) ** 2 - (K.y - H.y) ** 2, 1e-4))
    K.z = H.z - dz
    if not sube:                # cuánto queda despegada (+) o hundida (-)
        DIAG['rodilla ' + l] = max(DIAG.get('rodilla ' + l, -9), K.z - RODILLA_Z)
        DIAG['rodilla- ' + l] = min(DIAG.get('rodilla- ' + l, 9), K.z - RODILLA_Z)
        DIAG['cad_y'] = H.y
    if sube:                    # en el aire: la rodilla se levanta doblando la cadera hacia adelante y afuera
        K.z += sube
        K = H + (K - H).normalized() * L1
    d = V(-s * tob[0], tob[1], tob[2] + max(0.0, RODILLA_Z - K.z)).normalized()
    A = K + d * L2
    pierna(p, l, A, pitch, toe, s * -6, polo=K - (H + A) / 2)
    return K


def palma_piso(p, l, x, y, sube=0.0, afuera=0.0, polo=(0.55, 0.8, 0.25), cae=0.0, dedos=(8, 8, 6)):
    # mano abierta apoyada (sube = altura sobre el piso, cae = la muñeca se quiebra al levantarla)
    s = S(l)
    R = GIRO(s * afuera) @ INCL(cae) @ rot_mano(V(0, -1, 0), V(0, 0, 1))
    poner_mano2(p, l, V(s * x, y, PALMA_Z + sube), R, V(s * polo[0], polo[1], polo[2]), off=OFF_PALMA)
    p.dedos(l, dedos[0], dedos[1], abre=dedos[2])


DERRIBADO_T = 72


def pose_derribado(f, T=DERRIBADO_T):
    # sostenido con el brazo derecho, la mano izquierda contra la panza; respira hondo y la cabeza se le cae y la levanta
    t = f / T
    w = W2 * t
    resp = math.sin(2 * w)                       # dos respiraciones pesadas por vuelta
    resp2 = math.sin(2 * w - 0.7)
    vence = 0.5 - 0.5 * math.cos(w - 0.5)        # el cuerpo se vence de a poco y vuelve
    p = reposo()
    p.mover_cadera(V(-0.030 - 0.012 * math.sin(w), 0.225 + 0.012 * vence, -0.492 - 0.004 * resp))
    p.orientar('Hips', GIRO(5) @ LADEO(-1) @ INCL(76 + 1.5 * vence))
    p.orientar('Spine', GIRO(4) @ LADEO(5) @ INCL(80 + 2 * vence - 2.5 * resp))
    p.orientar('Spine1', GIRO(3) @ LADEO(8) @ INCL(86 + 3 * vence + 0.5 * resp))
    p.orientar('Spine2', GIRO(2) @ LADEO(11 + 2 * vence) @ INCL(88 + 4 * vence + 3 * resp))
    p.orientar('Neck', GIRO(3) @ LADEO(4) @ INCL(74 + 14 * vence + 2 * resp2))
    p.orientar('Head', GIRO(5 + 5 * math.sin(w + 0.6)) @ LADEO(-3 - 3 * math.sin(w)) @ INCL(48 + 24 * vence + 3 * resp2))
    rodilla_piso(p, 'L', 0.150, 0.235)
    rodilla_piso(p, 'R', 0.125, 0.300)
    hombro(p, 'R', 0, 0)
    p.rot('Shoulder.R', p.delta('Spine2').to_3x3() @ ADELANTE, -(7 + 3 * vence))       # el hombro cargado se hunde en el cuello
    palma_piso(p, 'R', 0.235, -0.245, afuera=14, polo=(0.75, 0.6, 0.3))
    D = p.delta('Spine1')
    D3 = D.to_3x3()
    poner_mano2(p, 'L', D @ V(0.075, -0.235 - 0.006 * resp, 1.075), D3 @ rot_mano(V(-1.0, -0.12, -0.25), V(0.1, -1.0, 0.0)),
                D3 @ V(1.0, 0.0, -0.45), off=OFF_PALMA)
    p.dedos('L', 24, 14, abre=2)
    return p


def paso_lineal(fase, duty, a):
    # apoyo exactamente lineal de -a a +a (hacia atrás) y vuelta suave por el aire: (y, altura 0..1)
    f = fase % 1.0
    if f < duty:
        return lerp(-a, a, f / duty), 0.0
    t = (f - duty) / (1 - duty)
    m = 2 * a / duty * (1 - duty)
    h00, h10 = 2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t
    h01, h11 = -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2
    return h00 * a + h10 * m - h01 * a + h11 * m, math.sin(math.pi * t) ** 2


GATEO = dict(duty=0.58, a=0.195)
GATEO_METROS = 2 * GATEO['a'] / GATEO['duty']       # 0,672 m por vuelta


def pose_gatear(f, T=32):
    # en diagonal: rodilla izquierda con mano derecha. Fase 0 = apoya la rodilla izquierda, 0,5 la derecha.
    t = f / T
    w = W2 * t
    du, a = GATEO['duty'], GATEO['a']
    mitad = du * 0.5
    b = math.cos(2 * w - 2 * W2 * mitad)         # 1 con una rodilla justo debajo de la cadera (lo más alto)
    c = math.cos(w + 0.35)                       # 1 = rodilla izquierda y mano derecha adelante
    lado = math.cos(w - W2 * mitad)              # 1 = peso en la rodilla izquierda
    p = reposo()
    p.mover_cadera(V(0.018 * lado, 0.250, -0.508 + 0.021 * b))
    p.orientar('Hips', GIRO(-9 * c) @ LADEO(-3.0 * lado) @ INCL(80))
    p.orientar('Spine', GIRO(-4 * c) @ LADEO(-1.0 * lado) @ INCL(85 - 1.5 * b))
    p.orientar('Spine1', GIRO(3 * c) @ LADEO(2.5 * lado) @ INCL(89 - 1.0 * b))
    p.orientar('Spine2', GIRO(9 * c) @ LADEO(5.0 * lado) @ INCL(91 + 1.5 * b))
    p.orientar('Neck', GIRO(4 * c) @ LADEO(2 * lado) @ INCL(68 + 2 * b))
    p.orientar('Head', GIRO(1.5 * c) @ LADEO(-2 * lado) @ INCL(34 + 4 * math.cos(2 * w - 2 * W2 * mitad - 1.0)))
    for l, ph in (('L', 0.0), ('R', 0.5)):
        y, z = paso_lineal(t - ph, du, a)
        rodilla_piso(p, l, 0.130 + 0.02 * z, 0.318 + y, 0.045 * z, tob=(0.02, 0.415, 0.030 + 0.03 * z), pitch=148 - 10 * z)
    for l, ph in (('R', -0.04), ('L', 0.46)):
        y, z = paso_lineal(t - ph, du, a)
        # el hombro que carga se hunde hacia el cuello, el que avanza se estira
        carga = math.cos(W2 * (t - ph - mitad))
        D3 = p.delta('Spine2').to_3x3()
        p.rot('Shoulder.' + l, D3 @ ADELANTE, S(l) * (4 - 9 * carga))
        palma_piso(p, l, 0.205 + 0.03 * z, -0.275 + y, 0.085 * z, afuera=-8 + 10 * z, cae=34 * z * (1 if y < 0 else 1),
                   polo=(0.65, 0.75, 0.3), dedos=(8 + 22 * z, 8 + 8 * z, 6 - 4 * z))
    return p


REVIVE_T = 48


def pose_reviviendo(f, T=REVIVE_T):
    # rodilla derecha en el piso, pie izquierdo adelante; las dos manos trabajan abajo: aprietan, cruzan y tiran
    t = f / T
    w = W2 * t
    p = reposo()
    emp = math.sin(2 * w)                        # aprieta dos veces por vuelta
    p.mover_cadera(V(-0.012 + 0.008 * math.sin(w), 0.115 - 0.012 * emp, -0.468 - 0.006 * emp))
    p.orientar('Hips', GIRO(-9 + 1.5 * math.sin(w)) @ LADEO(-2) @ INCL(26 + 1.0 * emp))
    p.orientar('Spine', GIRO(-5 + 2 * math.sin(w)) @ INCL(37 + 1.5 * emp))
    p.orientar('Spine1', GIRO(0 + 3.5 * math.sin(w)) @ LADEO(1.5 * math.sin(w)) @ INCL(48 + 2.0 * emp))
    p.orientar('Spine2', GIRO(2 + 5 * math.sin(w)) @ LADEO(3 * math.sin(w)) @ INCL(54 + 3.0 * math.sin(2 * w - 0.3)))
    p.orientar('Neck', GIRO(2) @ INCL(52))
    p.orientar('Head', GIRO(3 + 5 * math.sin(w - 0.7)) @ LADEO(-3 * math.sin(w)) @ INCL(46 + 3 * math.sin(2 * w - 0.8)))
    rodilla_piso(p, 'R', 0.150, 0.140, tob=(0.03, 0.41, 0.115), pitch=88, toe=-86)      # dedos del pie doblados contra el piso
    pie_fijo(p, 'L', 0.205, -0.330, 10.0, rodilla=0.45)
    # manos: vaivén cruzado, una sostiene mientras la otra trabaja
    for l, ph in (('L', 0.0), ('R', math.pi)):
        s = S(l)
        q = w + ph
        hombro(p, l, 3 + 2 * math.sin(q), 6 + 4 * math.sin(q))
        P = V(s * (0.095 + 0.035 * math.cos(q)), -0.455 - 0.05 * math.sin(q), 0.415 - 0.018 * emp + 0.045 * max(0.0, math.cos(q)) ** 2)
        giro = 16 * math.cos(q)
        y = V(-s * 0.55, -1.0, -0.62)
        z = V(s * 0.70, -0.35, 0.75)
        R = M3(y.normalized(), giro) @ rot_mano(y, z)
        poner_mano2(p, l, P, R, V(s * 0.9, 0.5, 0.05), off=OFF_PALMA)
        p.dedos(l, 34 + 16 * math.sin(q + 0.8), 20 + 10 * math.sin(q + 0.8), abre=2, indice=26 + 12 * math.sin(q + 0.4))
    return p


# ---------------------------------------------------------------------------
# Lanzacohetes a la cadera: el tubo al costado derecho, debajo del brazo; deja la cara a la vista. Mismo formato que ARMAS
# (heroe_clips.py) y mismos agarres que Lanzacohetes, así el cambio entre las dos es solo levantarlo al hombro.
ARMAS['LanzacohetesCadera'] = (V(-0.300, -0.105, 1.045), V(0.20, -1, 0.02), V(0.10, 0, 1), 'vertical', V(-0.8, 0.75, 0.35),
                               V(0.7, 0.1, -0.9), (3.0, 0.0, 0.0), (-33.0, 4.0), -2.0)


def pose_lanza_cadera(f, T=90):
    return pose_arma('LanzacohetesCadera', f, T)


# ---------------------------------------------------------------------------
# Gestos de espera: empiezan y terminan en el primer cuadro de Quieto, con el pico en la mano derecha como SostenerPico.
PICO_G, PICO_ALFA = V(-0.22, -0.25, 1.13), 32.0
FIDGET1_T, FIDGET2_T = 60, 66


def base_gesto(k, resp=0.0):
    # k: claves de más sobre pose_quieto2(0); en 0 da exactamente ese cuerpo
    peso0, resp0, mira0 = onda_quieto(0)
    p = cuerpo_quieto(peso0 + k['peso'], resp0 + k['resp'], mira0, sube=k['sube'], pecho=k['pecho'], cabeza=k['cab'],
                      cadera_giro=k['cg'], hombros=k['hom'])
    v = 1.2 * math.sin(-0.6)
    brazo_ang(p, 'L', 3 + v + k['iz'][0], 24 + 1.5 * resp0 + k['iz'][1], abre=14 + k['iz'][2], giro=20 + k['iz'][3], pron=24, muneca=6)
    p.dedos('L', 26 + 2 * resp0, 14, abre=2, indice=18, menique=32)
    g = k['pico']
    pico_en_mano(p, PICO_G + V(*g[:3]), PICO_ALFA + g[3])
    return p


CERO = dict(peso=0.0, resp=0.0, sube=0.0, pecho=(0.0, 0.0, 0.0), cab=(0.0, 0.0, 0.0), cg=0.0, hom=(0.0,) * 4,
            iz=(0.0,) * 4, pico=(0.0,) * 4)
# afloja los hombros (dos vueltas: arriba, atrás, abajo) y después el cuello (izquierda, adelante, derecha)
FIDGET1 = Tabla({
    0: CERO,
    7: dict(peso=0.6, resp=0.6, sube=0.0, pecho=(3, 0, 0), cab=(3, 0, 0), cg=0.5, hom=(7, 9, 5, 6), iz=(5, 8, 3, 0), pico=(0, -0.01, 0.015, 0)),
    13: dict(peso=1.2, resp=1.5, pecho=(-3, 0, -1), cab=(-3, 0, 0), hom=(22, -3, 17, 0), iz=(-3, 16, 9, -4), pico=(-0.01, 0.0, 0.035, -3)),
    19: dict(peso=1.4, resp=1.2, pecho=(-7, 0, -1), cab=(-5, 2, -2), hom=(5, -19, 4, -14), iz=(-13, 13, 10, -8), pico=(-0.02, 0.015, 0.0, -5)),
    25: dict(peso=1.2, resp=0.2, pecho=(1, 1, 0), cab=(0, 4, -8), hom=(-1, 6, -2, 4), iz=(4, 7, 3, 0), pico=(0, 0.0, -0.01, 0)),
    30: dict(peso=0.8, resp=0.4, pecho=(-1, 3, -2), cab=(-1, 5, -25), cg=1.5, hom=(12, 0, 4, 2), iz=(-1, 10, 6, 0), pico=(0, 0, 0.005, 0)),
    36: dict(peso=0.2, resp=-0.6, pecho=(3, 2, 0), cab=(17, 2, -12), hom=(2, -7, 0, 0), iz=(-3, 4, 4, 0), pico=(0, 0, 0, 0)),
    43: dict(peso=-0.3, resp=-0.6, pecho=(3, -2, 1), cab=(14, -7, 15), cg=-1.0, hom=(-2, 0, 1, 2), iz=(1, 0, 1, 0), pico=(0, 0, 0, 0)),
    49: dict(peso=-0.4, resp=0.5, sube=0.0, pecho=(-1, -2, 1), cab=(-3, -6, 21), hom=(-2, 0, 4, 0), iz=(2, -2, 0, 0), pico=(0, 0, 0.004, 0)),
    60: CERO,
})
# se tapa el sol con la mano izquierda y mira de derecha a izquierda. mano: 0 colgando, 1 en la frente
FIDGET2 = Tabla({
    0: dict(CERO, mano=0.0),
    8: dict(peso=0.8, resp=0.5, sube=-0.004, pecho=(2, -5, 0), cab=(4, -14, 2), cg=-1.0, hom=(0, 4, 0, 0), iz=(12, 30, 2, 8), pico=(0, 0, 0, 0), mano=0.0),
    19: dict(peso=1.8, resp=0.8, sube=0.0, pecho=(5, -10, -1), cab=(-1, -30, 3), cg=-2.5, hom=(9, 6, 0, 0), iz=(30, 60, 6, 10), pico=(0, 0.0, -0.01, 0), mano=1.0),
    29: dict(peso=2.0, resp=0.2, pecho=(6, -10, -1), cab=(-2, -32, 4), cg=-2.5, hom=(9, 6, 0, 0), pico=(0, 0, -0.01, 0), mano=1.0),
    42: dict(peso=1.4, resp=0.6, pecho=(5, 9, 0), cab=(-3, 27, -4), cg=2.5, hom=(9, 3, 0, 0), pico=(0, 0, -0.005, 0), mano=1.0),
    49: dict(peso=1.2, resp=0.3, sube=0.0, pecho=(4, 10, 0), cab=(-2, 30, -4), cg=2.5, hom=(8, 3, 0, 0), iz=(30, 60, 6, 10), pico=(0, 0, 0, 0), mano=1.0),
    59: dict(peso=0.3, resp=-0.6, pecho=(1, 2, 0), cab=(3, 7, 0), cg=0.5, hom=(0, 0, 0, 0), iz=(6, 14, 3, 2), mano=0.0),
    66: dict(CERO, mano=0.0),
})


def pose_fidget1(f):
    return base_gesto(FIDGET1(f))


def pose_fidget2(f):
    k = FIDGET2(f)
    p = base_gesto(k)
    w = clamp(k['mano'])
    if w > 1e-3:
        # visera: palma abajo, los dedos cruzan la frente hacia su derecha y el canto toca las cejas
        q = p_copia(p)
        H = p.delta('Head')
        H3 = H.to_3x3()
        R = H3 @ rot_mano(V(-1.0, -0.40, 0.06), V(0.02, -0.12, 1.0))
        poner_mano2(q, 'L', H @ V(0.082, -0.212, 1.783), R, V(1.0, -0.25, -0.75), off=OFF_PALMA)
        q.dedos('L', 9, 10, abre=0)
        # a mitad de camino la mano pasa por adelante de la cara con el codo doblado, no por adentro del pecho
        p = mezcla(p, q, w)
    return p


def p_copia(a):
    b = reposo()
    b.base = {n: x.copy() for n, x in a.base.items()}
    b.locs = {n: x.copy() for n, x in a.locs.items()}
    b.loc = a.loc.copy()
    return b.fk()


# ---------------------------------------------------------------------------
# Registro de clips: nombre: (cuadros, repite, función cuadro -> Pose)
def _fijo(nombre):
    return lambda f: pose_ciclo(nombre)(f)


CLIPS_REEMPLAZO = {          # pisan a los del mismo nombre en personaje.glb (heroe_reemplazar_clips.mjs)
    'Quieto': (QUIETO_T, True, pose_quieto2),
    'Caminar': (32, True, _fijo('Caminar')),
    'Trote': (32, True, _fijo('Trote')),
    'Correr': (32, True, _fijo('Correr')),
    'Sprint': (32, True, _fijo('Sprint')),
    'Salto': (24, False, pose_salto2),
}
CLIPS_MOV = {                # nuevos: public/models/animaciones_movimiento.glb
    'QuietoArma': (QUIETO_T, True, pose_quieto_arma),
    'Agachado': (72, True, pose_agachado),
    'AgachadoCaminar': (32, True, _fijo('AgachadoCaminar')),
    'RifleSprint': (32, True, pose_rifle_sprint),
    'PicoSprint': (32, True, pose_pico_sprint),
    'PistolaSprint': (32, True, pose_pistola_sprint),
    'LanzacohetesSprint': (32, True, pose_lanza_sprint),
    'Trepar': (TREPA_T, False, pose_trepar),
    'Nadar': (NADAR_T, True, pose_nadar),
    'NadarQuieto': (NADARQ_T, True, pose_nadar_quieto),
    'Derribado': (DERRIBADO_T, True, pose_derribado),
    'DerribadoGatear': (32, True, pose_gatear),
    'Reviviendo': (REVIVE_T, True, pose_reviviendo),
    'LanzacohetesCadera': (90, True, pose_lanza_cadera),
    'Fidget1': (FIDGET1_T, False, pose_fidget1),
    'Fidget2': (FIDGET2_T, False, pose_fidget2),
    'SaltoIzq': (24, False, lambda f: pose_salto2(f, True)),
    'FrenaDer': (FRENA_T, False, lambda f: pose_frena(f, 'R')),
    'FrenaIzq': (FRENA_T, False, lambda f: pose_frena(f, 'L')),
    'Rodada': (RODADA_T, False, pose_rodada),
    'CaeFuerte': (CAIDA_T, False, pose_cae_fuerte),
}


for _n in RUMBOS:            # los pasos hacia los costados y para atrás (solo cadera, Spine y piernas)
    CLIPS_MOV[_n] = (32, True, _fijo(_n))
DE_PIERNAS = ('Hips', 'Spine', 'UpperLeg.L', 'UpperLeg.R', 'LowerLeg.L', 'LowerLeg.R', 'Foot.L', 'Foot.R', 'Toe.L', 'Toe.R')


def grabar_clip(nombre, fn, T, loop=True, huesos=None):
    # graba la acción muestreando fn(f) -> Pose en 0..T; DIAG > 1 = un objetivo de IK quedó fuera de alcance
    DIAG.clear()
    act = grabar(nombre, [(f, fn(f)) for f in range(T + 1)], loop=loop, huesos=huesos)
    return act, {k: round(v, 3) for k, v in DIAG.items()}


def exportar_clips(ruta, nombres):
    # exporta solo el esqueleto con estas acciones. Las pistas que no se mueven y son iguales al reposo no viajan.
    a_ = bpy.data.objects[ARM]
    for a in list(bpy.data.actions):
        if a.name not in nombres:
            bpy.data.actions.remove(a)
        else:
            a.use_fake_user = True
    a_.animation_data_create()
    a_.animation_data.action = None
    for pb in a_.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion, pb.location, pb.scale = (1, 0, 0, 0), (0, 0, 0), (1, 1, 1)
    loc0 = a_.location.copy()
    a_.location.z = loc0.z + 0.032          # la suela en y = 0
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        o.select_set(False)
    a_.select_set(True)
    bpy.context.view_layer.objects.active = a_
    try:
        bpy.ops.export_scene.gltf(
            filepath=ruta, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
            export_skins=True, export_def_bones=False, export_leaf_bone=False, export_rest_position_armature=True,
            export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
            export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
            export_anim_single_armature=True, export_reset_pose_bones=True,
            export_anim_slide_to_zero=True, export_bake_animation=False, export_frame_step=1,
            export_materials='NONE', export_extras=False)
    finally:
        a_.location = loc0
        bpy.context.view_layer.update()
    return os.path.getsize(ruta)


def exportar_movimiento(ruta, tabla, nombres=None):
    # graba y exporta solo la animación. El GLB que sale se suma al del juego con heroe_reemplazar_clips.mjs
    # (todo junto: heroe_exportar_clips.sh).
    nombres = list(nombres or tabla)
    for n in nombres:
        T, loop, fn = tabla[n]
        act, d = grabar_clip(n, fn, T, loop=loop, huesos=DE_PIERNAS if n in RUMBOS else None)
        print('   grabado %-20s %3d cuadros %s %s' % (n, T, 'repite' if loop else 'una vez', d), flush=True)
    return exportar_clips(ruta, nombres)
