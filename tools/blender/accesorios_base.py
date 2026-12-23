# Taller de modelado de los accesorios del personaje (public/models/accesorios.glb): mallas chicas con aspecto de esculpidas.
# Espacio: el del héroe en reposo con Z arriba, mirando a -Y y su izquierda en +X (el mismo de skins_base.py), en metros.
#
# Cómo se logra el volumen con pocos triángulos (sin texturas):
#   - las formas salen de rejillas (torno sobre un contorno medido, barridos con sección biselada, placas con chaflán) y las normales
#     de cada esquina se pesan por el área de las caras, así un solo chaflán se ve como un borde redondeado;
#   - el color por vértice (COLOR_0, blanco = neutro) lleva lo pintado a mano (degradés, costuras, polvo), la oclusión calculada con
#     rayos contra la pieza y el cuerpo, los huecos más oscuros y los filos gastados más claros;
#   - los contornos no se inventan: se miden sobre los trajes ya vestidos (accesorios_maniqui.mjs), así cada cosa apoya donde debe.
import json
import math
import os
import random
import bpy
import numpy as np
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

PALETA = {                                  # de muestra: el juego pinta cada ranura con los colores de la skin
    'A': ((0.55, 0.12, 0.06), 0.0, 0.62), 'B': ((0.80, 0.78, 0.72), 0.0, 0.62), 'C': ((0.05, 0.05, 0.06), 0.0, 0.55),
    'D': ((0.85, 0.55, 0.08), 0.0, 0.55), 'Ojo': ((0.85, 0.85, 0.82), 0.0, 0.3), 'Luz': ((0.3, 0.9, 1.0), 0.0, 0.4),
    'Metal': ((0.62, 0.62, 0.64), 1.0, 0.32), 'Vidrio': ((0.03, 0.05, 0.08), 0.2, 0.08),
}
HC = np.array([0.0, -0.05, 1.77])           # centro de la cabeza


def a3(p):
    return np.asarray(p, dtype=float).reshape(-1, 3)


def uni(v):
    v = np.asarray(v, dtype=float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def h(x=0.0, y=0.0, z=0.0):
    return np.array([HC[0] + x, HC[1] + y, HC[2] + z])


def suave(a, b, x):
    t = np.clip((np.asarray(x, dtype=float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bulto(x, c, ancho):
    return np.exp(-((np.asarray(x, dtype=float) - c) / ancho) ** 2)


def matriz(loc=(0, 0, 0), rot=(0, 0, 0), esc=1.0):
    e = (esc,) * 3 if not hasattr(esc, '__len__') else esc
    return np.array(Matrix.LocRotScale(Vector(loc), Euler([math.radians(g) for g in rot], 'XYZ'), Vector(e)))


def base(n, arriba=(0, 0, 1), loc=(0, 0, 0)):
    # matriz que lleva +Z a n y +Y lo más cerca de 'arriba': para pegar cosas (remaches, hebillas, parches) sobre una superficie
    z = uni(n); y = np.asarray(arriba, float); y = y - z * y.dot(z)
    if np.linalg.norm(y) < 1e-6:
        y = np.cross(z, (1, 0, 0))
    y = uni(y); x = np.cross(y, z)
    m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, y, z, loc
    return m


# ---------------------------------------------------------------------------------------------------------------------------
class Pieza:
    # V vértices, F caras (tuplas), mat ranura, K color pintado (factor en sRGB, 1 = neutro), ang ángulo hasta el que se suaviza,
    # N normales impuestas (las formas esculpidas y simplificadas), oc cuánto le pega la oclusión
    def __init__(s, V, F, mat, ang=42, K=None, N=None, oc=1.0):
        s.V, s.F, s.mat, s.ang, s.N, s.oc = a3(V), [tuple(f) for f in F], mat, ang, N, oc
        s.K = np.ones((len(s.V), 3)) if K is None else np.asarray(K, float)

    def copia(s):
        return Pieza(s.V.copy(), list(s.F), s.mat, s.ang, s.K.copy(), None if s.N is None else s.N.copy(), s.oc)

    def tr(s, m):
        m = np.asarray(m, float)
        s.V = s.V @ m[:3, :3].T + m[:3, 3]
        if s.N is not None:
            s.N = uni(s.N @ np.linalg.inv(m[:3, :3]))
        if np.linalg.det(m[:3, :3]) < 0:
            s.F = [f[::-1] for f in s.F]
        return s

    def mover(s, loc=(0, 0, 0), rot=(0, 0, 0), esc=1.0):
        return s.tr(matriz(loc, rot, esc))

    def deformar(s, f):                      # f(V) -> V, de una
        s.V = a3(f(s.V.copy()))
        return s

    def pintar(s, k):                        # k: número, color o función de V; multiplica
        k = np.asarray(k(s.V) if callable(k) else k, float)
        s.K = s.K * (k[:, None] if k.ndim == 1 and len(k) == len(s.V) and len(k) != 3 else k)
        return s

    def espejo(s):
        return s.copia().tr(np.diag([-1.0, 1, 1, 1]))

    def dar_vuelta(s):
        s.F = [f[::-1] for f in s.F]
        return s

    def tris(s):
        return sum(len(f) - 2 for f in s.F)

    def normales(s):                         # por vértice, suaves (para engrosar o pegar cosas encima)
        N = np.zeros_like(s.V)
        for f in s.F:
            p = s.V[list(f)]
            n = np.cross(p[1] - p[0], p[2] - p[0]) + (np.cross(p[2] - p[0], p[3] - p[0]) if len(f) > 3 else 0)
            for i in f:
                N[i] += n
        return uni(N)


def espejos(*ps):
    return [q for p in ps for q in (p, p.espejo())]


def rejilla(mat, G, cu=False, cv=False, ang=42, K=None):
    # G[v][u] puntos: cu/cv cierran la rejilla en cada sentido. Mira para afuera si u gira en contra de las agujas y v sube.
    G = np.asarray(G, float); nv, nu = G.shape[:2]
    F = []
    for v in range(nv if cv else nv - 1):
        for u in range(nu if cu else nu - 1):
            a, b = v * nu + u, v * nu + (u + 1) % nu
            c, d = ((v + 1) % nv) * nu + (u + 1) % nu, ((v + 1) % nv) * nu + u
            F.append((a, b, c, d))
    return soldar(Pieza(G, F, mat, ang, None if K is None else np.asarray(K, float).reshape(-1, 3)))


def soldar(p, eps=1e-6):                     # junta los vértices repetidos (los polos) y saca las caras que quedan sin área
    q = np.round(p.V / eps).astype(np.int64)
    _, prim, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    F = []
    for f in p.F:
        g = []
        for i in f:
            j = int(inv[i])
            if j not in g:
                g.append(j)
        if len(g) >= 3:
            F.append(tuple(g))
    return Pieza(p.V[prim], F, p.mat, p.ang, p.K[prim], None, p.oc)


def torno(mat, perfil, radio=1.0, seg=28, a0=0, a1=360, f=None, ang=42):
    # perfil: [(mult, suma, z)] de abajo hacia arriba por afuera. radio: número o función(ángulo en radianes) -> radio (un contorno).
    # f(ang, k, x, y, z) puede mover cada anillo k (volados, picos, pliegues).
    cerrado = abs(a1 - a0) >= 359.9
    A = np.radians(np.linspace(a0, a1, seg + (0 if cerrado else 1), endpoint=not cerrado))
    R = radio(A) if callable(radio) else np.full(len(A), float(radio))
    G = []
    for k, (m, s, z) in enumerate(perfil):
        r = R * m + s
        x, y, zz = r * np.cos(A), r * np.sin(A), np.full(len(A), float(z))
        if f:
            x, y, zz = f(A, k, x, y, zz)
        G.append(np.stack([x, y, np.broadcast_to(zz, x.shape)], 1))
    return rejilla(mat, G, cu=cerrado, ang=ang)


def esfera(mat, loc=(0, 0, 0), r=1.0, seg=12, an=7, rot=(0, 0, 0), **k):
    t = np.linspace(-90, 90, an)
    return torno(mat, [(max(math.cos(math.radians(x)), 0) if abs(x) < 90 else 0, 0, math.sin(math.radians(x))) for x in t], 1.0, seg, ang=80, **k).mover(loc, rot, r)


def domo(mat, r=0.006, alto=None, seg=6, pestana=0.0):
    # remache o botón: casquete que apoya en z = 0 y mira a +Z
    alto = r * 0.7 if alto is None else alto
    p = ([(0, r + pestana, 0)] if pestana else []) + [(0, r, 0), (0, r * 0.8, alto * 0.65), (0, 0, alto)]
    return torno(mat, p, 0, seg, ang=80)


def cilindro(mat, r=0.01, alto=0.02, seg=12, bisel=0.0, r2=None, tapa0=True, tapa1=True, ang=42):
    r2 = r if r2 is None else r2
    p = [(0, r - bisel, 0), (0, r, bisel), (0, r2, alto - bisel), (0, r2 - bisel, alto)] if bisel else [(0, r, 0), (0, r2, alto)]
    p = ([(0, 0, 0)] if tapa0 else []) + p + ([(0, 0, alto)] if tapa1 else [])
    return torno(mat, p, 0, seg, ang=ang)


def caja(mat, tam=(1, 1, 1), bisel=0.004, loc=(0, 0, 0), rot=(0, 0, 0), fina=(1, 1), sin=(), ang=60, panza=0.0):
    # caja con chaflán en todos los bordes (44 triángulos). fina: cuánto se angosta arriba (x, y). sin: caras que no van ('-y'...).
    # panza: cuánto se inflan las caras (bolsos): agrega un punto al medio de cada una.
    hx, hy, hz = [t / 2 for t in tam]
    b = min(bisel, hx * 0.98, hy * 0.98, hz * 0.98)
    V, idx = [], {}
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                for e, q in enumerate(((hx, hy - b, hz - b), (hx - b, hy, hz - b), (hx - b, hy - b, hz))):
                    idx[sx, sy, sz, e] = len(V)
                    V.append((sx * q[0], sy * q[1], sz * q[2]))
    V = np.array(V)
    k = (V[:, 2] / hz + 1) / 2
    V[:, 0] *= 1 + (fina[0] - 1) * k; V[:, 1] *= 1 + (fina[1] - 1) * k
    F, i = [], lambda sx, sy, sz, e: idx[sx, sy, sz, e]
    caras = {}
    for s in (-1, 1):
        caras['+x' if s > 0 else '-x'] = [i(s, -1, -1, 0), i(s, 1, -1, 0), i(s, 1, 1, 0), i(s, -1, 1, 0)][::s]
        caras['+y' if s > 0 else '-y'] = [i(1, s, -1, 1), i(-1, s, -1, 1), i(-1, s, 1, 1), i(1, s, 1, 1)][::s]
        caras['+z' if s > 0 else '-z'] = [i(-1, -1, s, 2), i(1, -1, s, 2), i(1, 1, s, 2), i(-1, 1, s, 2)][::s]
    V = list(V)
    for n, c in caras.items():
        if n in sin:
            continue
        if panza:
            m = np.mean([V[j] for j in c], 0); m['xyz'.index(n[1])] += panza * (1 if n[0] == '+' else -1)
            V.append(m); q = len(V) - 1
            F += [(c[j], c[(j + 1) % 4], q) for j in range(4)]
        else:
            F.append(tuple(c))
    for s in (-1, 1):
        for t in (-1, 1):
            F.append(tuple([i(s, t, -1, 0), i(s, t, 1, 0), i(s, t, 1, 1), i(s, t, -1, 1)][::-s * t]))
            F.append(tuple([i(s, -1, t, 0), i(s, 1, t, 0), i(s, 1, t, 2), i(s, -1, t, 2)][::s * t]))
            F.append(tuple([i(-1, s, t, 1), i(1, s, t, 1), i(1, s, t, 2), i(-1, s, t, 2)][::-s * t]))
            for u in (-1, 1):
                F.append(tuple([i(s, t, u, 0), i(s, t, u, 1), i(s, t, u, 2)][::s * t * u]))
    V = np.array(V); c0 = V.mean(0)
    F = [f if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]).dot(V[list(f)].mean(0) - c0) > 0 else f[::-1] for f in F]
    return Pieza(V, F, mat, ang).mover(loc, rot)


def recortar(poli, d):
    # achica (d > 0) o agranda un polígono 2D en contra de las agujas
    p = np.asarray(poli, float); n = len(p); out = []
    for i in range(n):
        a, b, c = p[i - 1], p[i], p[(i + 1) % n]
        e1, e2 = uni(b - a), uni(c - b)
        n1, n2 = np.array([-e1[1], e1[0]]), np.array([-e2[1], e2[0]])
        m = uni(n1 + n2)
        out.append(b + m * d / max(m.dot(n1), 0.45))
    return np.array(out)


def placa(mat, poli, grosor=0.008, bisel=0.003, atras=False, ang=50, hundido=None):
    # chapa recortada: polígono (x, y) en contra de las agujas que mira a +Z, con chaflán adelante. hundido: (borde, hondo) deja un
    # marco y baja el medio. atras: si se ve la cara de atrás.
    p = np.asarray(poli, float); n = len(p)
    if np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]) < 0:
        p = p[::-1]
    capas = [(p, 0), (p, grosor - bisel), (recortar(p, bisel), grosor)]
    if hundido:
        capas += [(recortar(p, bisel + hundido[0]), grosor), (recortar(p, bisel + hundido[0] + hundido[1] * 0.6), grosor - hundido[1])]
    V = np.concatenate([np.column_stack([q, np.full(n, z)]) for q, z in capas])
    F = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(capas) - 1) for i in range(n)]
    ult = (len(capas) - 1) * n
    F += [tuple(ult + i for i in t) for t in triangular(capas[-1][0])]
    if atras:
        F += [tuple(t[::-1]) for t in triangular(p)]
    return Pieza(V, F, mat, ang)


def triangular(p):
    from mathutils.geometry import tessellate_polygon
    T = tessellate_polygon([[Vector((x, y, 0)) for x, y in p]])
    out = []
    for a, b, c in T:
        s = (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[c][0] - p[a][0]) * (p[b][1] - p[a][1])
        out.append((a, b, c) if s > 0 else (a, c, b))
    return out


def curva(pts, n=24, cerrada=False):
    # Catmull-Rom por los puntos y reparto parejo por largo
    P = [np.asarray(p, float) for p in pts]; m = len(P); out = []
    for i in range(m if cerrada else m - 1):
        g = (lambda j: P[j % m]) if cerrada else (lambda j: P[min(max(j, 0), m - 1)])
        p0, p1, p2, p3 = g(i - 1), g(i), g(i + 1), g(i + 2)
        for t in np.linspace(0, 1, 12, endpoint=False):
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    out.append(P[0] if cerrada else P[-1])
    return repartir(np.array(out), n, cerrada)


def repartir(Q, n, cerrada=False):
    Q = np.asarray(Q, float)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))])
    s = np.linspace(0, d[-1], n, endpoint=not cerrada)
    return np.stack([np.interp(s, d, Q[:, k]) for k in range(Q.shape[1])], 1)


def tangentes(C, cerrado):
    return uni(np.roll(C, -1, 0) - np.roll(C, 1, 0)) if cerrado else uni(np.gradient(C, axis=0))


def barrido(mat, C, sec, normal=None, cerrado=False, esc=None, tapas=True, ang=42, seccerrada=True, giro=None):
    # Barre la sección sec [(n, b)] por el camino C: n va para afuera (normal) y b a lo ancho. normal: vector o uno por punto; sin
    # normal, el marco viaja sin torcerse. esc: escala por punto (número, o (n, b)). giro: grados por punto.
    C = a3(C); T = tangentes(C, cerrado); m = len(C)
    if normal is None:
        r = np.array([0, 0, 1.0]) if abs(T[0][2]) < 0.9 else np.array([1.0, 0, 0]); N = []
        for t in T:
            r = uni(r - t * r.dot(t)); N.append(r)
        N = np.array(N)
    else:
        N = np.broadcast_to(np.asarray(normal, float), C.shape); N = uni(N - T * np.sum(N * T, 1, keepdims=True))
    B = np.cross(T, N)
    if giro is not None:
        g = np.radians(np.asarray(giro, float))[:, None]; N, B = N * np.cos(g) + B * np.sin(g), B * np.cos(g) - N * np.sin(g)
    S = np.asarray(sec, float); E = np.ones((m, 2)) if esc is None else np.asarray(esc, float)
    E = np.column_stack([E, E]) if E.ndim == 1 else E
    G = np.stack([C + N * (sn * E[:, :1]) + B * (sb * E[:, 1:]) for sn, sb in S], 1)     # G[punto][sección]
    p = rejilla(mat, G, cu=seccerrada, cv=cerrado, ang=ang)
    if tapas and not cerrado and seccerrada:
        V, F, k = list(p.V), list(p.F), len(S)
        for i, sentido in ((0, -1), (m - 1, 1)):
            if np.max(E[i]) * np.max(np.abs(S)) < 1e-4:
                continue
            q = len(V); V += list(G[i]); F.append(tuple(range(q, q + k))[::sentido])
        p = Pieza(V, F, mat, ang)
    return orientar(p, C)


def orientar(p, C):
    # las caras miran para afuera del camino
    C = a3(C); afuera = 0
    for f in p.F[:: max(1, len(p.F) // 40)]:
        q = p.V[list(f)]; c = q.mean(0); n = np.cross(q[1] - q[0], q[2] - q[0])
        afuera += np.dot(n, c - C[np.argmin(np.sum((C - c) ** 2, 1))])
    return p.dar_vuelta() if afuera < 0 else p


def redonda(r, n=6, achatar=1.0):
    return [(r * math.cos(2 * math.pi * k / n) * achatar, r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def cinta(ancho, grosor, bisel=0.003):       # correa que apoya: sin la cara de adentro (6 triángulos por tramo)
    return [(0, -ancho / 2), (grosor, -ancho / 2 + bisel), (grosor, ancho / 2 - bisel), (0, ancho / 2)]


def tela(ancho, grosor):                     # tira de tela o cuero que se ve de los dos lados
    return [(grosor / 2, -ancho / 2 + grosor), (grosor / 2, ancho / 2 - grosor), (0, ancho / 2), (-grosor / 2, ancho / 2 - grosor), (-grosor / 2, -ancho / 2 + grosor), (0, -ancho / 2)]


def tubo(mat, pts, r, n=6, m=None, cerrado=False, **k):
    # pts: puntos de control (o el camino ya hecho si m es 0). r: radio o lista de radios (se reparten a lo largo)
    C = a3(pts) if m == 0 else curva(pts, m or max(4, len(pts) * 3), cerrado)
    R = np.interp(np.linspace(0, 1, len(C)), np.linspace(0, 1, len(r)), r) if hasattr(r, '__len__') else np.full(len(C), r)
    return barrido(mat, C, redonda(1.0, n), cerrado=cerrado, esc=R, ang=k.pop('ang', 70), **k)


def aro(mat, R_, r, seg=16, n=6, loc=(0, 0, 0), rot=(0, 0, 0), esc=1.0, achatar=1.0):
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    C = np.stack([R_ * np.cos(a), R_ * np.sin(a), 0 * a], 1)
    return barrido(mat, C, redonda(r, n, achatar), normal=uni(C), cerrado=True, ang=80).mover(loc, rot, esc)


def cuerno(mat, pts, r0, n=7, m=7, punta=0.06, anillos=0.0, k0=0.55, k1=1.0):
    # se afina hacia la punta; k0..k1: del color de la raíz al de la punta
    C = curva(pts, m); t = np.linspace(0, 1, m)
    R = r0 * ((1 - t) ** 0.75 * (1 - punta) + punta) * (1 + anillos * np.cos(np.arange(m) * math.pi))
    p = barrido(mat, C, redonda(1.0, n), esc=R, ang=75, tapas=False)
    return p.pintar(lambda V: k0 + (k1 - k0) * t[np.argmin(((V[:, None] - C[None]) ** 2).sum(2), 1)] ** 0.8)


def engrosar(p, g, borde=True):
    # le da espesor a una lámina: la de adentro, g metros para adentro, y el canto redondeado
    N = p.normales(); n = len(p.V); V = [p.V, p.V - N * g]
    F = list(p.F) + [tuple(i + n for i in f[::-1]) for f in p.F]
    ar = {}
    for f in p.F:
        for a, b in zip(f, f[1:] + f[:1]):
            ar[a, b] = 1
    libres = [(a, b) for a, b in ar if (b, a) not in ar]
    if borde and libres:
        ids = sorted({i for e in libres for i in e}); q = {i: 2 * n + k for k, i in enumerate(ids)}
        fuera = np.zeros_like(p.V)
        for a, b in libres:
            d = uni(np.cross(p.V[b] - p.V[a], N[a] + N[b])); fuera[a] += d; fuera[b] += d
        V.append(p.V[ids] - N[ids] * g / 2 + uni(fuera[ids]) * g * 0.45)
        for a, b in libres:
            F += [(b, a, q[a], q[b]), (q[b], q[a], a + n, b + n)]
    k = [p.K, p.K] + ([p.K[ids]] if borde and libres else [])
    return Pieza(np.concatenate(V), F, p.mat, max(p.ang, 60), np.concatenate(k), None, p.oc)


def puntadas(mat, C, N, largo=0.007, hueco=0.006, ancho=0.0022, alto=0.0009, k=1.0):
    # costura: rayitas apoyadas a lo largo de un camino (2 triángulos cada una)
    C, N = a3(C), np.broadcast_to(np.asarray(N, float), a3(C).shape)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); n = max(1, int(d[-1] / (largo + hueco)))
    en = lambda s, Q: np.array([np.interp(s, d, Q[:, j]) for j in range(3)])
    V, F, paso = [], [], d[-1] / n
    for i in range(n):
        s0 = i * paso + hueco / 2; a, b = en(s0, C), en(s0 + paso - hueco, C); nn = uni(en(s0 + paso / 2, N)); w = uni(np.cross(nn, b - a)) * ancho / 2
        q = len(V); V += [a - w + nn * alto, b - w + nn * alto, b + w + nn * alto, a + w + nn * alto]; F.append((q, q + 1, q + 2, q + 3))
    return Pieza(V, F, mat, oc=0.4).pintar(k)


def remaches(mat, C, N, r=0.005, alto=None, seg=6, arriba=(0, 0, 1)):
    return [domo(mat, r, alto, seg).tr(base(n, arriba, c)) for c, n in zip(a3(C), np.broadcast_to(np.asarray(N, float), a3(C).shape))]


def mechon(mat, p, d, largo, ancho, cae=(0, 0, -0.4), k0=0.55, k1=1.0, n=4, m=4):
    # mechón de pelo o pasto: hoja gorda que nace en p, sale hacia d y se cae
    d = uni(d); t = np.linspace(0, 1, m)
    C = np.array(p) + np.outer(t, d) * largo + np.outer(t * t, cae) * largo
    q = barrido(mat, C, [(math.cos(a) * 0.55, math.sin(a)) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)], normal=uni(d + np.array([0, 0, 0.6])),
                esc=ancho * np.array([0.75, 1.0, 0.7, 0.02][:m] if m == 4 else np.sin(np.linspace(0.6, math.pi, m))), tapas=False, ang=80)
    return q.pintar(lambda V: k0 + (k1 - k0) * np.clip(((V - np.array(p)) @ d) / largo, 0, 1))


def gema(mat, r=0.012, alto=0.008, seg=8, esc=(1, 1), k=(0.55, 1.0), fina=False):
    # piedra tallada: facetas planas con dos tonos
    p = torno(mat, [(0, r, 0)] + ([(0, r * 0.92, alto * 0.45)] if fina else []) + [(0, r * 0.55, alto), (0, 0, alto)], 0, seg, ang=8).mover(esc=(esc[0], esc[1], 1))
    return p.pintar(lambda V: k[0] + (k[1] - k[0]) * (0.5 + 0.5 * np.sin(np.arctan2(V[:, 1], V[:, 0]) + 0.8)))


def cadena(mat, C, N, largo=0.022, ancho=0.013, r=0.003, seg=8, n=4, tapa=0.86):
    # eslabones de verdad, uno de canto y otro de plano
    C = a3(C); N = np.broadcast_to(np.asarray(N, float), C.shape)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); m = max(2, int(round(d[-1] / (largo * tapa) / 1.0)))
    out = []
    for i in range(m):
        s = (i + 0.5) * d[-1] / m; e = 0.004
        c, a, b, nn = [np.array([np.interp(q, d, Q[:, j]) for j in range(3)]) for q, Q in ((s, C), (s - e, C), (s + e, C), (s, N))]
        t = uni(b - a)
        an = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        L = np.stack([ancho / 2 * np.sin(an), (largo / 2 - ancho / 4) * np.cos(an) ** 1 * 1.12, 0 * an], 1)
        e_ = aro_libre(mat, L, r, n)
        if i % 2:
            e_.mover(rot=(0, 78, 0))
        out.append(e_.tr(base(nn, t, c)))
    return out


def aro_libre(mat, L, r, n=4):
    return barrido(mat, L, redonda(r, n), normal=(0, 0, 1), cerrado=True, ang=80)


# ---------------------------------------------------------------------------------------------------------------------------
# Esculpir: junta formas, las funde con un remallado fino, las alisa y las baja a pocos triángulos con las normales de la fina
def fundir(mat, piezas, tris, voxel=0.006, alisar=6, simetria=False):
    me = bpy.data.meshes.new('t'); V, F, n = [], [], 0
    for p in piezas:
        V += list(map(tuple, p.V)); F += [tuple(i + n for i in f) for f in p.F]; n += len(p.V)
    me.from_pydata(V, [], F); ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob)
    r = ob.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    if alisar:
        s = ob.modifiers.new('s', 'SMOOTH'); s.iterations = alisar; s.factor = 0.5
    def leer():
        dg = bpy.context.evaluated_depsgraph_get(); m = ob.evaluated_get(dg).to_mesh()
        v = np.array([tuple(x.co) for x in m.vertices]); f = [tuple(q.vertices) for q in m.polygons]
        return Pieza(v, f, mat, 180)
    fina = leer(); total = fina.tris()
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / total); d.use_collapse_triangulate = True
    if simetria:
        d.use_symmetry = True; d.symmetry_axis = 'X'
    p = leer()
    N = fina.normales(); bvh = BVHTree.FromPolygons(fina.V.tolist(), fina.F); nn = []
    for v in p.V:
        c, _, i, _ = bvh.find_nearest(Vector(v)); f = list(fina.F[i]); w = 1 / (np.linalg.norm(fina.V[f] - np.array(c), axis=1) + 1e-5)
        nn.append(uni((N[f] * w[:, None]).sum(0)))
    p.N = np.array(nn)
    bpy.data.objects.remove(ob, do_unlink=True); bpy.data.meshes.remove(me)
    return p


# ---------------------------------------------------------------------------------------------------------------------------
# El cuerpo de abajo: los trajes vestidos que vuelca accesorios_maniqui.mjs
MANIQUI = {}
BRAZO = [('UpperArm', 'LowerArm'), ('LowerArm', 'Hand'), ('Hand', 'Middle1'), ('Middle1', 'Middle3')]


def cargar_maniqui(ruta):
    MANIQUI.update(json.load(open(ruta)))
    a_blender = lambda p: np.column_stack([p[:, 0], -p[:, 2], p[:, 1]])
    MANIQUI['huesos'] = {k: a_blender(np.array([v]))[0] for k, v in MANIQUI['huesos'].items()}
    for t in MANIQUI['trajes'].values():
        for m in t['mallas']:
            m['V'] = a_blender(np.array(m.pop('pos')).reshape(-1, 3)); m['F'] = np.array(m.pop('idx')).reshape(-1, 3); m['Z'] = np.array(m.pop('pz'))


class Cuerpo:
    # Lo que hay debajo de un accesorio en un traje: V, F, Z (pieza) en el espacio del accesorio (sin el agrandado que aplica el juego)
    def __init__(s, traje, hueso='Spine2', brazos=False, solo=None, prendas=True):
        T = MANIQUI['trajes'][traje]; H = MANIQUI['huesos']; V, F, Z, n = [], [], [], 0
        for m in T['mallas']:
            if m['nombre'].startswith('ropa_') and not prendas:
                continue
            V.append(m['V']); F.append(m['F'] + n); Z.append(m['Z']); n += len(m['V'])
        V, F, Z = np.concatenate(V), np.concatenate(F), np.concatenate(Z)
        k = T['medidas']['cabeza'] if hueso == 'Head' else T['medidas']['brazo'] if ('Arm' in hueso or 'Hand' in hueso) else 1.0
        V = H[hueso] + (V - H[hueso]) / k
        deja = np.ones(len(V), bool)
        if solo:
            deja &= np.isin(Z, [v for n_, v in MANIQUI['piezas'].items() if any(n_ == q or (q.endswith('_') and n_.startswith(q)) for q in solo)])
        if not brazos and not solo and hueso != 'Head' and 'Arm' not in hueso and 'Hand' not in hueso:
            deja &= ~s._de_brazo(V, H)
        s.k, s.H, s.V, s.Z = k, {q: H[hueso] + (v - H[hueso]) / k for q, v in H.items()}, V, Z
        s.F = F[deja[F].all(1)]; s.usados = np.unique(s.F); s.P = V[s.usados]
        s.bvh = BVHTree.FromPolygons(V.tolist(), s.F.tolist())

    @staticmethod
    def _de_brazo(V, H):
        d_b, d_t = np.full(len(V), 9.0), np.full(len(V), 9.0)
        def dist(a, b, t0=0.0):
            u = b - a; t = np.clip(((V - a) @ u) / u.dot(u), t0, 1); return np.linalg.norm(V - a - t[:, None] * u, axis=1)
        for l in 'LR':
            for i, (a, b) in enumerate(BRAZO):
                d_b = np.minimum(d_b, dist(H[a + l], H[b + l], 0.28 if i == 0 else 0))
            d_t = np.minimum(d_t, dist(H['UpperLeg' + l], H['LowerLeg' + l]) - 0.02)
            d_t = np.minimum(d_t, dist(H['Spine2'], H['UpperArm' + l] * 0.75 + H['Spine2'] * 0.25) - 0.02)
        for a, b in (('Hips', 'Spine'), ('Spine', 'Spine1'), ('Spine1', 'Spine2'), ('Spine2', 'Neck')):
            d_t = np.minimum(d_t, dist(H[a], H[b]) - 0.07)
        return d_b < d_t

    def contorno(s, m, z0, z1, aire=0.004, solo=None):
        # Contorno tenso (envolvente convexa) del cuerpo entre z0 y z1 del marco m (4x4): devuelve radio(ángulo) alrededor del origen de m
        p = s.P if solo is None else s.V[np.unique(s.F[np.isin(s.Z[s.F[:, 0]], [MANIQUI['piezas'][q] for q in solo])])]
        q = (p - m[:3, 3]) @ np.linalg.inv(m[:3, :3]).T
        q = q[(q[:, 2] >= z0) & (q[:, 2] <= z1)][:, :2]
        return tenso(q, aire)

    def rayo(s, o, d, lejos=1.0):
        # primer punto del cuerpo desde afuera: (punto, normal) o None
        d = uni(d); c, n, _, _ = s.bvh.ray_cast(Vector(o), Vector(d), lejos)
        if c is None:
            return None
        n = np.array(n); return np.array(c), (n if n.dot(d) < 0 else -n)

    def apoyar(s, C, dirs, aire=0.003, lejos=0.35, atras=0.2):
        # lleva cada punto de un camino hasta la superficie, tirando desde afuera en contra de dirs; el que no pega queda donde está
        C = a3(C); D = uni(np.broadcast_to(np.asarray(dirs, float), C.shape)); P, N = [], []
        for c, d in zip(C, D):
            r = s.rayo(c + d * atras, -d, lejos + atras)
            P.append(c if r is None else r[0] + d * aire); N.append(d if r is None else r[1])
        return np.array(P), uni(np.array(N))


def envolvente(q):
    q = sorted(set(map(tuple, np.round(q, 5))))
    def media(q):
        o = []
        for p in q:
            while len(o) >= 2 and (o[-1][0] - o[-2][0]) * (p[1] - o[-2][1]) - (o[-1][1] - o[-2][1]) * (p[0] - o[-2][0]) <= 0:
                o.pop()
            o.append(p)
        return o
    a, b = media(q), media(q[::-1])
    return np.array(a[:-1] + b[:-1])


def tenso(q, aire=0.0):
    # radio(ángulo) de la envolvente convexa, un poco redondeado
    H = envolvente(q); A = np.radians(np.arange(0, 360, 3.0)); R = []
    for a in A:
        d = np.array([math.cos(a), math.sin(a)]); mejor = 0
        for i in range(len(H)):
            p, e = H[i], H[(i + 1) % len(H)] - H[i]; det = d[0] * -e[1] + d[1] * e[0]
            if abs(det) < 1e-12:
                continue
            t = (p[0] * -e[1] + p[1] * e[0]) / det; u = (d[0] * p[1] - d[1] * p[0]) / det
            if t > 0 and -1e-6 <= u <= 1 + 1e-6:
                mejor = max(mejor, t)
        R.append(mejor)
    R = np.array(R)
    for _ in range(3):
        R = np.maximum(R, (np.roll(R, 1) + np.roll(R, -1)) / 2)
        R = R * 0.5 + (np.roll(R, 1) + np.roll(R, -1)) * 0.25
    R = R + aire + 0.0006
    return lambda a: np.interp(np.degrees(a) % 360, np.arange(0, 363, 3.0), np.append(R, R[0]))


def anillo(m, radio, n=36, a0=0, a1=360, z=0.0, sale=0.0):
    # camino y normales sobre un contorno, en el espacio del accesorio
    cer = abs(a1 - a0) >= 359.9; A = np.radians(np.linspace(a0, a1, n, endpoint=not cer)); r = radio(A) + sale
    C = np.stack([r * np.cos(A), r * np.sin(A), np.full(n, float(z)) if not callable(z) else z(A)], 1)
    T = np.gradient(C, axis=0) if not cer else np.roll(C, -1, 0) - np.roll(C, 1, 0)
    N = uni(np.stack([T[:, 1], -T[:, 0], 0 * r], 1))
    return C @ m[:3, :3].T + m[:3, 3], uni(N @ m[:3, :3].T)


# ---------------------------------------------------------------------------------------------------------------------------
# Terminar: normales pesadas por área, oclusión, filos y salida
_rng = np.random.default_rng(7)
_r = _rng.normal(size=(28, 3)); RAYOS = uni(_r)
SOMBRA = {'Metal': (0.50, 0.47, 0.50), 'Vidrio': (0.75, 0.75, 0.8), 'Luz': (0.85, 0.85, 0.85)}


def oclusion(V, N, bvh, lejos=0.10):
    out = np.ones(len(V))
    for i in range(len(V)):
        o = V[i] + N[i] * 0.0025; s = w = 0.0
        for r in RAYOS:
            d = r + N[i] * 1.05; d = d / np.linalg.norm(d)
            c = max(d.dot(N[i]), 0.05); w += c
            _, _, _, dist = bvh.ray_cast(Vector(o), Vector(d), lejos)
            if dist is not None:
                s += c * (1 - dist / lejos) ** 0.6
        out[i] = 1 - s / w
    return out


def esquinas(p):
    # normal de cada esquina: suma de las caras vecinas (por área) que no se doblan más que p.ang; y cuánto sobresale cada vértice
    fn = []
    for f in p.F:
        q = p.V[list(f)]; n = np.cross(q[1] - q[0], q[2] - q[0])
        for k in range(3, len(f)):
            n = n + np.cross(q[k - 1] - q[0], q[k] - q[0])
        fn.append(n)
    fn = np.array(fn); fu = uni(fn); porv = {}
    for i, f in enumerate(p.F):
        for v in f:
            porv.setdefault(v, []).append(i)
    c = math.cos(math.radians(p.ang)); out = []
    for i, f in enumerate(p.F):
        for v in f:
            j = np.array(porv[v]); j = j[fu[j] @ fu[i] >= c]
            out.append(p.N[v] if p.N is not None else uni(fn[j].sum(0)))
    N = p.normales(); filo = np.zeros(len(p.V)); cu = np.zeros(len(p.V))
    for f in p.F:
        for a, b in zip(f, f[1:] + f[:1]):
            d = p.V[b] - p.V[a]; l = np.linalg.norm(d) + 1e-9; x = -N[a].dot(d) / l; filo[a] += x; cu[a] += 1; x = N[b].dot(d) / l; filo[b] += x; cu[b] += 1
    return np.array(out), filo / np.maximum(cu, 1)


def terminar(nombre, piezas, cuerpo=None, lejos=0.10, fuerza=1.0, gasto=0.10, piso=None):
    # Junta las piezas en un objeto con normales por esquina y color por vértice. gasto: cuánto se aclaran los filos.
    V, F, n = [], [], 0
    for p in piezas:
        V += p.V.tolist(); F += [tuple(i + n for i in f) for f in p.F]; n += len(p.V)
    if cuerpo is not None:
        V += cuerpo.V.tolist(); F += (cuerpo.F + n).tolist()
    bvh = BVHTree.FromPolygons(V, F)
    vs, fs, mats, nor, col, mi, n = [], [], [], [], [], [], 0
    for p in piezas:
        ne, filo = esquinas(p)
        oc = oclusion(p.V, p.normales() if p.N is None else p.N, bvh, lejos); oc = np.clip(oc, 0, 1) ** 1.15
        so = np.array(SOMBRA.get(p.mat, (0.36, 0.30, 0.36))); e = (1 - oc)[:, None] * p.oc * fuerza
        k = p.K * (1 - e * (1 - so)) * (1 + np.clip(filo, -0.5, 0.35) * gasto * 2 - gasto * 0.35)[:, None]
        k = np.clip(k, 0, 1) ** 2.2
        if p.mat not in mats:
            mats.append(p.mat)
        vs.append(p.V); fs += [tuple(i + n for i in f) for f in p.F]; nor.append(ne); mi += [mats.index(p.mat)] * len(p.F); n += len(p.V)
        col.append(k)
    me = bpy.data.meshes.new(nombre); me.from_pydata(np.concatenate(vs).tolist(), [], fs)
    for m in mats:
        me.materials.append(material(m))
    me.polygons.foreach_set('material_index', mi)
    me.polygons.foreach_set('use_smooth', [True] * len(fs))
    c = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', np.column_stack([np.concatenate(col), np.ones(n)]).astype(np.float32).ravel())
    me.color_attributes.active_color = c
    me.normals_split_custom_set(np.concatenate(nor).tolist())
    ob = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(ob)
    t = sum(p.tris() for p in piezas)
    print(f'  {nombre}: {t} triángulos'); return ob, t


def material(nombre):
    m = bpy.data.materials.get(nombre)
    if m:
        return m
    c, me, r = PALETA[nombre]; m = bpy.data.materials.new(nombre); m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = r
    return m


def exportar(ruta):
    for o in bpy.data.objects:
        o.select_set(o.type == 'MESH')
    bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_animations=False,
                              export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=False)
    return os.path.getsize(ruta)
