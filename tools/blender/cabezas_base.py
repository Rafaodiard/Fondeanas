# Base para esculpir por código las cabezas enteras de las skins (public/models/cabezas.glb, cabezas.py).
# Mismo espacio que skins_base.py: metros, Z arriba, el héroe mira a -Y y su izquierda es +X. Hueso Head en (0, 0.005, 1.657).
#
# Cómo se hace una cabeza:
#   1. La masa es un campo de distancia (numpy) con uniones suaves: elip, cono, caja, hoja... unidas con suma()/resta().
#      Piel() la convierte en una malla fina (redes de superficie) asentada sobre el campo.
#   2. cortar() parte los triángulos por la línea f=0 de una máscara: así un cambio de color queda como una curva limpia.
#      mallas() la pinta y la reduce con meshoptimizer cuidando normales y colores; las normales son las del campo, no las de los triángulos.
#   3. Lo que tiene que ser filoso o brillar va con geometría propia: ojos, dientes, mechones, plumas, paneles de robot.
#   4. Se pinta con el color final (sRGB): al exportar se divide por el color de la ranura y queda en COLOR_0 (blanco = neutro).
#      La oclusión se hornea con rayos contra la cabeza entera.
import math, os, sys, json, struct, subprocess
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt

F = np.float32
CABEZAS = {}


def cabeza(nombre, bajar=0.0, escala=1.0, **ranuras):
    # ranuras: color de cada ranura en skins.js (look.acc.cab_<nombre>); lo pintado se guarda relativo a esto.
    # bajar y escala: retoque final de toda la cabeza (metros hacia abajo; tamaño desde el centro del cráneo)
    def deco(fn):
        def hacer():
            o = np.array([0, -0.02, 1.77]); ms = [m for m in fn()]
            for m in ms:
                m.V = o + (m.V - o) * escala - np.array([0, 0, bajar])
            return ms
        CABEZAS[nombre] = (hacer, ranuras)
        return hacer
    return deco


# ---------------------------------------------------------------------------------------------------------------
# Color
def hx(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def lin(c):
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((np.maximum(c, 0) + 0.055) / 1.055) ** 2.4)


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mezcla(a, b, t):
    # colores ('#rrggbb', rgb o Nx3) mezclados por t (N)
    a = hx(a) if isinstance(a, str) else np.asarray(a, float)
    b = hx(b) if isinstance(b, str) else np.asarray(b, float)
    t = np.asarray(t, float)[..., None]
    return a * (1 - t) + b * t


def ruido(p, e, s=0):
    # ruido suave barato (suma de senos), de -1 a 1
    x, y, z = p[:, 0] * e + s, p[:, 1] * e + s * 1.7, p[:, 2] * e + s * 2.3
    return (np.sin(x * 1.0 + 1.3 * np.sin(y * 0.9)) + np.sin(y * 1.1 + 1.2 * np.sin(z * 1.2 + 1)) + np.sin(z * 1.05 + 1.4 * np.sin(x * 0.8 + 2))) / 3


# ---------------------------------------------------------------------------------------------------------------
# Campos de distancia. p = (N,3). Los pares van con sim(p): x -> |x| (con el centro apenas redondeado).
def sim(p, e=0.0):
    q = p.copy()
    q[:, 0] = np.sqrt(q[:, 0] ** 2 + e * e) if e else np.abs(q[:, 0])
    return q


def rot(gx=0, gy=0, gz=0):
    a, b, c = (math.radians(v) for v in (gx, gy, gz))
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X


def loc(p, c, R=None):
    q = p - np.asarray(c, F)
    return q if R is None else q @ np.asarray(R, F)


def lar(v):
    return np.sqrt((v * v).sum(1))


def elip(p, c, r, R=None):
    q = loc(p, c, R)
    if not hasattr(r, '__len__'):
        return lar(q) - r
    r = np.asarray(r, F)
    k0, k1 = lar(q / r), lar(q / (r * r))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def cono(p, a, b, ra, rb, ach=None):
    # cápsula con dos radios; ach = (eje, factor): achatada en esa dirección
    a, b = np.asarray(a, F), np.asarray(b, F)
    ab = b - a
    q = p - a
    t = np.clip((q @ ab) / float(ab @ ab), 0, 1)
    d = q - t[:, None] * ab
    if ach is not None:
        e = np.asarray(ach[0], F); e = e / np.linalg.norm(e)
        d = d + ((d @ e) * (1 / ach[1] - 1))[:, None] * e
    return lar(d) - (ra + (rb - ra) * t)


def cinta(p, pts, rs, ach=None):
    # cadena de cápsulas por varios puntos (cola de radios)
    d = None
    for i in range(len(pts) - 1):
        e = cono(p, pts[i], pts[i + 1], rs[i], rs[i + 1], ach)
        d = e if d is None else np.minimum(d, e)
    return d


def caja(p, c, m, r=0.01, R=None):
    q = np.abs(loc(p, c, R)) - (np.asarray(m, F) - r)
    return lar(np.maximum(q, 0)) + np.minimum(q.max(1), 0) - r


def plano(p, c, n):
    n = np.asarray(n, F); n = n / np.linalg.norm(n)
    return (p - np.asarray(c, F)) @ n


def suma(k, *ds):
    # unión suave: k = radio de la soldadura
    d = ds[0]
    for e in ds[1:]:
        if k <= 0:
            d = np.minimum(d, e); continue
        h_ = np.maximum(k - np.abs(d - e), 0) / k
        d = np.minimum(d, e) - h_ * h_ * k * 0.25
    return d


def cruza(k, a, b):
    return -suma(k, -a, -b)


def resta(k, a, b):
    return cruza(k, a, -b)


def oreja(p, base, alto, ancho, grosor, R, punta=1.0, hueco=0.75, copa=0.5):
    # Oreja con interior. Local: x ancho, z alto, -y adelante. Devuelve (campo, campo del hueco)
    q = loc(p, base, R)
    v = np.clip(q[:, 2] / alto, -0.4, 1.4)
    w = ancho * np.sqrt(np.clip(1 - np.clip(v, 0, 1) ** (1.55 / punta), 0, 1)) * (0.80 + 0.5 * np.clip(v, 0, 1) * (1 - np.clip(v, 0, 1)) * 2)
    y = q[:, 1] + copa * q[:, 0] ** 2 / ancho                                   # las orillas vienen hacia adelante
    k = 0.72
    dx = (np.abs(q[:, 0]) - w) * k
    dz = np.maximum(q[:, 2] - alto, -alto * 0.35 - q[:, 2])
    dy = np.abs(y) - grosor * (1.15 - 0.55 * np.clip(v, 0, 1))
    fuera = cruza(grosor * 0.9, np.maximum(dx, dz), dy)
    vi = np.clip((q[:, 2] - alto * 0.02) / (alto * 0.86), 0, 1)
    wi = ancho * hueco * np.sqrt(np.clip(1 - vi ** (1.5 / punta), 0, 1)) * (0.80 + 0.5 * vi * (1 - vi) * 2)
    hx_ = (np.abs(q[:, 0]) - wi) * k
    hz = np.maximum(q[:, 2] - alto * 0.88, -q[:, 2] - alto * 0.05)
    hueco_ = np.maximum(np.maximum(hx_, hz), y - grosor * 0.10 + grosor * 1.0 * np.clip(np.abs(q[:, 0]) / (ancho * hueco), 0, 1) ** 2)
    return fuera, hueco_


# ---------------------------------------------------------------------------------------------------------------
# Mallas
class Malla:
    # V vértices, T triángulos, N normales, C color final sRGB, m ranura, ao: si recibe la oclusión horneada
    def __init__(self, V, T, N=None, C='#ffffff', m='A', ao=1.0):
        self.V, self.T, self.m, self.ao = np.asarray(V, float), np.asarray(T, int).reshape(-1, 3), m, ao
        self.N = normales(self.V, self.T) if N is None else np.asarray(N, float)
        C = hx(C) if isinstance(C, str) else np.asarray(C, float)
        self.C = np.broadcast_to(C, self.V.shape).copy() if C.ndim == 1 else C.copy()

    def espejo(self):
        k = np.array([-1, 1, 1])
        return Malla(self.V * k, self.T[:, ::-1], self.N * k, self.C, self.m, self.ao)

    def mover(self, t=(0, 0, 0), R=None, e=1.0):
        V, N = self.V * e, self.N / (np.asarray(e) if hasattr(e, '__len__') else 1.0)
        if R is not None:
            V, N = V @ R.T, N @ R.T
        self.V, self.N = V + np.asarray(t), N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        return self


def par(m):
    return [m, m.espejo()]


def normales(V, T):
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    N = np.zeros_like(V)
    for k in range(3):
        np.add.at(N, T[:, k], f)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def planos(m, grados=35):
    # separa los vértices en las aristas filosas (cada cara con las de su mismo lado)
    V, T = m.V, m.T
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    a = np.linalg.norm(f, axis=1, keepdims=True); n = f / np.maximum(a, 1e-12)
    c0 = math.cos(math.radians(grados))
    _, ju = np.unique(np.round(V, 6), axis=0, return_inverse=True); ju = ju.ravel()
    en = {}
    for t in range(len(T)):
        for k in range(3):
            en.setdefault(ju[T[t, k]], []).append(t)
    clave, VV, NN, CC, TT = {}, [], [], [], np.zeros_like(T)
    for t in range(len(T)):
        for k in range(3):
            i = T[t, k]
            s = sum((f[u] for u in en[ju[i]] if n[u] @ n[t] > c0), np.zeros(3))
            s = s / max(np.linalg.norm(s), 1e-12)
            q = (ju[i], *np.round(s, 2), *np.round(m.C[i], 3))
            if q not in clave:
                clave[q] = len(VV); VV.append(V[i]); NN.append(s); CC.append(m.C[i])
            TT[t, k] = clave[q]
    return Malla(VV, TT, NN, np.array(CC), m.m, m.ao)


def redes(fn, lo, hi, paso):
    # redes de superficie sobre fn(P): primero una grilla gruesa y después solo los bloques por donde pasa la superficie
    B = 4
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    nb = np.ceil((hi - lo) / (paso * B)).astype(int) + 1
    n = nb * B
    gx = [lo[a] + paso * np.arange(n[a]) for a in range(3)]
    cb = [lo[a] + paso * B * (np.arange(nb[a]) + 0.5) - paso * 0.5 for a in range(3)]
    G = np.stack(np.meshgrid(*cb, indexing='ij'), -1).reshape(-1, 3).astype(F)
    dg = fn(G).reshape(nb)
    D = np.repeat(np.repeat(np.repeat(dg, B, 0), B, 1), B, 2).astype(F)
    cerca = np.argwhere(np.abs(dg) < paso * B * 1.9)
    o = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    I = (cerca[:, None] * B + o[None]).reshape(-1, 3)
    P = (lo + I * paso).astype(F)
    D[I[:, 0], I[:, 1], I[:, 2]] = np.concatenate([fn(P[i:i + 200000]) for i in range(0, len(P), 200000)])
    D[[0, -1]] = np.maximum(D[[0, -1]], 1e-4); D[:, [0, -1]] = np.maximum(D[:, [0, -1]], 1e-4); D[:, :, [0, -1]] = np.maximum(D[:, :, [0, -1]], 1e-4)
    S = D < 0
    esq = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    m = [n[0] - 1, n[1] - 1, n[2] - 1]
    cu = sum(S[i:i + m[0], j:j + m[1], k:k + m[2]].astype(np.int8) for i, j, k in esq)
    act = np.argwhere((cu > 0) & (cu < 8))
    idx = np.full(m, -1, int); idx[act[:, 0], act[:, 1], act[:, 2]] = np.arange(len(act))
    ac, cn = np.zeros((len(act), 3)), np.zeros(len(act))
    val = {e: D[act[:, 0] + e[0], act[:, 1] + e[1], act[:, 2] + e[2]] for e in esq}
    for a in esq:
        for ax in range(3):
            if a[ax]:
                continue
            b = tuple(1 if q == ax else a[q] for q in range(3))
            da, db = val[a], val[b]
            c = (da < 0) != (db < 0)
            t = da[c] / (da[c] - db[c])
            q = np.tile(np.array(a, float), (c.sum(), 1)); q[:, ax] = t
            ac[c] += q; cn[c] += 1
    V = lo + (act + ac / cn[:, None]) * paso
    T = []
    for ax in range(3):
        u, w = (ax + 1) % 3, (ax + 2) % 3
        s0 = [slice(1, m[q]) for q in range(3)]; s0[ax] = slice(0, m[ax])
        s1 = list(s0); s1[ax] = slice(1, m[ax] + 1)
        A, Bq = S[tuple(s0)], S[tuple(s1)]
        for signo in (True, False):
            e = np.argwhere((A == signo) & (Bq != signo))
            if not len(e):
                continue
            c = e + np.array([0 if q == ax else 1 for q in range(3)])
            def cel(du, dw):
                r = c.copy(); r[:, u] -= du; r[:, w] -= dw
                return idx[r[:, 0], r[:, 1], r[:, 2]]
            q = [cel(1, 1), cel(0, 1), cel(0, 0), cel(1, 0)]
            if not signo:
                q = q[::-1]
            T += [np.stack([q[0], q[1], q[2]], 1), np.stack([q[0], q[2], q[3]], 1)]
    return V, np.concatenate(T)


def grad(fn, P, e=0.0015):
    P = np.asarray(P, F); g = np.zeros((len(P), 3))
    for a in range(3):
        d = np.zeros(3, F); d[a] = e
        g[:, a] = fn(P + d) - fn(P - d)
    return g / (2 * e)


def asentar(fn, V, veces=3, tope=0.004):
    V = np.array(V, float)
    for _ in range(veces):
        g = grad(fn, V); L = np.maximum((g * g).sum(1), 0.05)
        s = (fn(V.astype(F)) / L)[:, None] * g
        l = np.linalg.norm(s, axis=1, keepdims=True)
        V -= s * np.minimum(1, tope / np.maximum(l, 1e-9))
    return V


def unidad(g):
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


class Piel:
    # La masa de una cabeza: malla fina del campo `fn`, partida en zonas por máscaras; al final se reduce y se pinta.
    # simetrica: se hace la mitad x >= 0 y se espeja
    def __init__(self, fn, lo=(-0.2, -0.26, 1.50), hi=(0.2, 0.2, 2.05), paso=0.0034, simetrica=True):
        self.fn, self.sim = fn, simetrica
        if simetrica:
            lo = (-paso * 5, *lo[1:])
        self.V, self.T = redes(fn, lo, hi, paso)
        self.V = asentar(fn, self.V); self.z = np.zeros(len(self.T), int)
        if simetrica:
            self.cortar(lambda p: p[:, 0], -1, pegar=0.45)
            self.T = self.T[self.z == 0]; self.z = self.z[self.z == 0]
            self.V[np.abs(self.V[:, 0]) < 1e-5, 0] = 0

    def cortar(self, f, zona, en=(0,), pegar=0.25):
        # f(P) < 0 pasa a ser de `zona` (solo lo que hoy es de las zonas `en`), con el borde justo en f = 0
        V, T = self.V.copy(), self.T
        d = f(V.astype(F)).astype(float); us = np.isin(self.z, list(en))
        E = np.unique(np.sort(np.concatenate([T[us][:, [0, 1]], T[us][:, [1, 2]], T[us][:, [2, 0]]]), axis=1), axis=0)
        def cruce(c):
            a, b = V[c[:, 0]], V[c[:, 1]]; lo_, hi_ = np.zeros(len(c)), np.ones(len(c)); s = d[c[:, 0]] < 0
            for _ in range(12):
                m = (lo_ + hi_) / 2; q = (f((a + (b - a) * m[:, None]).astype(F)) < 0) == s
                lo_, hi_ = np.where(q, m, lo_), np.where(q, hi_, m)
            return (lo_ + hi_) / 2
        c = E[(d[E[:, 0]] < 0) != (d[E[:, 1]] < 0)]
        if len(c):
            t = cruce(c); fijo = np.zeros(len(V), bool); W = V.copy()
            for (a, b), k in zip(c, t):                      # los vértices casi encima de la línea se corren hasta ella
                if k < pegar and not fijo[a]: W[a] = V[a] + (V[b] - V[a]) * k; fijo[a] = True
                elif k > 1 - pegar and not fijo[b]: W[b] = V[a] + (V[b] - V[a]) * k; fijo[b] = True
            V = W; d[fijo] = 0
        c = E[d[E[:, 0]] * d[E[:, 1]] < 0]; nuevo = {}
        if len(c):
            t = cruce(c); P = V[c[:, 0]] + (V[c[:, 1]] - V[c[:, 0]]) * t[:, None]
            nuevo = {(a, b): len(V) + i for i, (a, b) in enumerate(map(tuple, c.tolist()))}
            V = np.concatenate([V, P]); d = np.concatenate([d, np.zeros(len(P))])
        k = np.sort(np.stack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1), axis=2); n = len(V)
        toca = np.isin(k[..., 0] * n + k[..., 1], c[:, 0] * n + c[:, 1]).any(1) if len(c) else np.zeros(len(T), bool)
        z = self.z.copy(); z[us & ~toca & (d[T].sum(1) < 0)] = zona
        TT, ZZ = [], []
        for tr, zz in zip(T[toca].tolist(), self.z[toca].tolist()):
            pol = []
            for i in range(3):
                a, b = tr[i], tr[(i + 1) % 3]; pol.append(a); e = nuevo.get((min(a, b), max(a, b)))
                if e is not None: pol.append(e)
            for signo in ((-1, 1) if zz in en else (0,)):    # el vecino de otra zona solo se cose
                q = [i for i in pol if d[i] * signo >= 0]
                for i in range(1, len(q) - 1):
                    TT.append((q[0], q[i], q[i + 1])); ZZ.append(zona if signo < 0 else zz)
        self.V = V
        self.T = np.concatenate([T[~toca], np.array(TT, int).reshape(-1, 3)]); self.z = np.concatenate([z[~toca], np.array(ZZ, int)])
        return self

    def mallas(self, como, tris, peso=None, liso=0.0022, pn=0.5, pc=0.5):
        # como: {zona: (ranura, color(P, N) o '#hex')}. tris: total. peso(P) (0..3): cuánto se cuida cada zona; pn y pc, normales y color
        Vs, Ns, Cs, Ts, Zs, k = [], [], [], [], [], 0
        for z, (_, col) in como.items():
            t = self.T[self.z == z]
            if not len(t):
                continue
            u, inv = np.unique(t, return_inverse=True); V = self.V[u]; N = grad(self.fn, V, liso)
            if self.sim: N[V[:, 0] == 0, 0] = 0
            N = unidad(N); C = np.clip(col(V, N), 0, 1) if callable(col) else np.tile(hx(col), (len(V), 1))
            Vs.append(V); Ns.append(N); Cs.append(C); Ts.append(inv.reshape(-1, 3) + k); Zs.append(np.full(len(V), z)); k += len(V)
        V, N, C, T, Z = map(np.concatenate, (Vs, Ns, Cs, Ts, Zs))
        w = np.ones(len(V)) if peso is None else peso(V)
        A = np.concatenate([N * w[:, None], C * w[:, None]], 1).astype(np.float32)
        e, s = f"{os.environ.get('TALLER', '.')}/reducir.bin", f"{os.environ.get('TALLER', '.')}/reducido.bin"
        with open(e, 'wb') as f:
            f.write(json.dumps({'v': len(V), 'i': T.size, 'meta': tris // (2 if self.sim else 1), 'na': 6, 'pesos': [pn] * 3 + [pc] * 3}).encode() + b'\n' + V.astype(np.float32).tobytes() + A.tobytes() + T.astype(np.uint32).tobytes())
        subprocess.run(['node', os.path.join(AQUI, 'cabezas_reducir.mjs'), e, s], check=True)
        T = np.fromfile(s, np.uint32).reshape(-1, 3).astype(int); out = []
        for z, (ran, _) in como.items():
            t = T[Z[T[:, 0]] == z]
            if len(t):
                u, inv = np.unique(t, return_inverse=True); out.append(Malla(V[u], inv.reshape(-1, 3), N[u], C[u], ran))
        return out + [m.espejo() for m in out] if self.sim else out


# ---------------------------------------------------------------------------------------------------------------
# Piezas con geometría propia
def base_de(d, arriba=(0, 0, 1)):
    # ternas: columnas = (derecha, arriba, d) con d la dirección dada
    d = np.asarray(d, float); d = d / np.linalg.norm(d)
    a = np.asarray(arriba, float); x = np.cross(a, d)
    if np.linalg.norm(x) < 1e-4:
        x = np.cross((0, 1, 0) if abs(d[1]) < 0.9 else (1, 0, 0), d)
    x /= np.linalg.norm(x)
    return np.stack([x, np.cross(d, x), d], 1)


def ojo(c, r, mira, iris=('#7a3d06', '#ffb52e'), blanco='#f6f3ea', pupila=0.42, tam=0.62, forma=1.0, borde='#2a1405', seg=18, brillo=0.24, esc=(1, 1, 1), giro=0,
        abertura=100, sombra=0.45, blanco_b=None, ranura='Ojo', pup_col='#0a0807'):
    # Ojo pintado por anillos: brillo aparte, pupila (forma < 1: rendija), iris con degradé (oscuro arriba, claro abajo), borde y
    # blanco con la sombra del párpado. tam: radio del iris en fracción del ojo; pupila: en fracción del iris.
    B = base_de(mira)
    if giro:
        B = B @ np.stack([[math.cos(math.radians(giro)), math.sin(math.radians(giro)), 0], [-math.sin(math.radians(giro)), math.cos(math.radians(giro)), 0], [0, 0, 1]], 1)
    ai = math.asin(min(0.98, tam)); ap = ai * pupila; e = math.radians(2.0)
    i0, i1 = (hx(k) for k in iris)
    bl, bb = hx(blanco), hx(blanco_b or blanco)
    negro = hx(pup_col); bo = hx(borde)
    an = [(ap * 0.99, 'p'), (ap * 1.03 + 0.01, 'i0'), ((ap + ai) * 0.5, 'i1'), (ai * 0.88, 'i2'), (ai, 'b'), (ai + e * 1.6, 'w0'), (math.radians(max(math.degrees(ai) + 14, 62)), 'w'), (math.radians(abertura), 'w')]
    V, C = [B[:, 2] * r], [negro]
    for a, q in an:
        for k in range(seg):
            t = 2 * math.pi * k / seg; sx, sy = math.cos(t), math.sin(t)
            f = forma if q in ('p', 'i0') else (1 + forma) / 2 if q == 'i1' and forma < 1 else 1.0
            aa = a * (1 / math.sqrt((sx / f) ** 2 + sy ** 2)) * (1.45 if forma < 0.7 and q in ('p', 'i0') else 1) if f != 1 else a
            aa = min(aa, ai * 0.9) if q in ('p', 'i0') else aa
            v = B @ np.array([math.sin(aa) * sx, math.sin(aa) * sy, math.cos(aa)])
            V.append(v * r)
            luz = 0.5 - 0.5 * sy                                   # abajo más claro
            if q == 'p': co = negro
            elif q == 'i0': co = i0 * (0.55 + 0.35 * luz)
            elif q == 'i1': co = i0 * (1 - luz) * 0.9 + i1 * luz if luz < 0.5 else i0 * (1 - luz) + i1 * luz
            elif q == 'i2': co = i0 * (1 - luz) * 0.8 + i1 * (0.2 + 0.8 * luz)
            elif q == 'b': co = bo
            else: co = (bl * luz + bb * (1 - luz)) * (1 - sombra * max(0, sy) ** 0.8 * (0.8 if q == 'w0' else 1.0))
            C.append(np.clip(co, 0, 1))
    T = [(0, 1 + k, 1 + (k + 1) % seg) for k in range(seg)]
    for j in range(len(an) - 1):
        for k in range(seg):
            a, b = 1 + j * seg + k, 1 + j * seg + (k + 1) % seg
            T += [(a, a + seg, b + seg), (a, b + seg, b)]
    V = np.array(V); esc = np.asarray(esc, float)
    out = [Malla(V * esc + np.asarray(c), T, V / esc / np.linalg.norm(V / esc, axis=1, keepdims=True), np.array(C), ranura, ao=0.45)]
    if brillo:                                                    # dos brillos: uno grande arriba y uno chico abajo del otro lado
        for (u, w, k) in ((-0.36, 0.42, 1.0), (0.38, -0.36, 0.45)):
            a = np.array([u * ai, w * ai]); L = np.linalg.norm(a); d = B @ np.array([math.sin(L) * a[0] / L, math.sin(L) * a[1] / L, math.cos(L)])
            Bd = base_de(d); n = 9
            P = [d * r * 1.022] + [d * r * 1.012 + Bd @ np.array([math.cos(t), math.sin(t) * 1.15, 0]) * r * tam * brillo * k for t in 2 * np.pi * np.arange(n) / n]
            P = np.array(P) * esc + np.asarray(c)
            out.append(Malla(P, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], np.tile(d, (n + 1, 1)), '#ffffff', ranura, ao=0))
    return out


def mechon(base, dire, largo, ancho, normal, col=('#888888', '#ffffff'), grosor=0.45, curva=(0, 0, 0), n=3, m='A', perfil=1.0, raiz=0.75):
    # mechón de pelo o pluma: hoja con lomo, ancha al medio y en punta. normal: para dónde da el lomo. col: raíz y punta
    d = np.asarray(dire, float); d = d / np.linalg.norm(d); no = np.asarray(normal, float); no = no - d * (no @ d); no /= max(np.linalg.norm(no), 1e-6)
    b, cv = np.asarray(base, float), np.asarray(curva, float)
    V, C, N = [], [], []; a, z = hx(col[0]), hx(col[1])
    for i in range(n):
        t = i / n
        w = ancho * (raiz + (1 - raiz) * math.sin(min(1, t * 1.9) * math.pi / 2)) * (1 - t ** 2.2 * perfil) * (1 if i else 0.95)
        p = b + d * largo * t + cv * t * t
        tg = d * largo + 2 * cv * t; tg /= np.linalg.norm(tg); la = np.cross(tg, no); la /= np.linalg.norm(la); up = np.cross(la, tg)
        g = w * grosor
        for (u, v) in ((-1, 0), (0, 1), (1, 0), (0, -0.6)):
            V.append(p + la * u * w + up * v * g); q = la * u * 0.8 + up * (v + (0.55 if v == 0 else 0)); N.append(q / np.linalg.norm(q))
            C.append((a + (z - a) * suave(0.0, 0.95, t)) * (1.0 if v >= 0 else 0.72) * (1.0 if v else 0.90))
    V.append(b + d * largo + cv); C.append(z); N.append(d * 0.4 + no); N[-1] = N[-1] / np.linalg.norm(N[-1])
    T = []
    for i in range(n - 1):
        for k in range(4):
            q, s = i * 4 + k, i * 4 + (k + 1) % 4
            T += [(q, s, s + 4), (q, s + 4, q + 4)]
    for k in range(4):
        T.append(((n - 1) * 4 + k, (n - 1) * 4 + (k + 1) % 4, n * 4))
    o = Malla(V, T, N, np.clip(C, 0, 1), m)
    return orientar(o)


def orientar(o):
    # caras hacia donde miran las normales
    f = np.cross(o.V[o.T[:, 1]] - o.V[o.T[:, 0]], o.V[o.T[:, 2]] - o.V[o.T[:, 0]])
    mal = (f * o.N[o.T].sum(1)).sum(1) < 0
    if mal.mean() > 0.5:
        o.T = o.T[:, ::-1]
    return o


def diente(base, punta, r, seg=6, col=('#d8cba8', '#fffdf2'), m='Ojo', ach=1.0, curva=(0, 0, 0), n=2):
    # colmillo: cono curvo (n tramos), más oscuro en la encía
    b, p = np.asarray(base, float), np.asarray(punta, float); d = p - b; B = base_de(d); cv = np.asarray(curva, float)
    V, C = [], []; a, z = hx(col[0]), hx(col[1])
    for i in range(n):
        t = i / n; w = r * (1 - t) ** 0.75
        for k in range(seg):
            q = 2 * math.pi * k / seg
            V.append(b + d * t + cv * t * (1 - t) * 4 * 0 + cv * t * t + B @ np.array([math.cos(q) * w, math.sin(q) * w * ach, 0])); C.append(a + (z - a) * min(1, t * 1.6))
    V.append(p + cv); C.append(z)
    T = []
    for i in range(n - 1):
        for k in range(seg):
            u, v = i * seg + k, i * seg + (k + 1) % seg
            T += [(u, v, v + seg), (u, v + seg, u + seg)]
    T += [((n - 1) * seg + k, (n - 1) * seg + (k + 1) % seg, n * seg) for k in range(seg)]
    return Malla(V, T, None, np.array(C), m)


def tubo(pts, rs, seg=8, col='#ffffff', m='A', ach=1.0, tapas=True, arriba=None):
    # barrido de un círculo. col: color, lista por punto o f(t, angulo)
    P = np.asarray(pts, float); rs = list(rs) if hasattr(rs, '__len__') else [rs] * len(P)
    V, C, N = [], [], []; no = None
    for i, p in enumerate(P):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t = t / np.linalg.norm(t)
        if no is None:
            rf = np.asarray(arriba, float) if arriba is not None else np.array([0, 0, 1.0]) if abs(t[2]) < 0.9 else np.array([1.0, 0, 0])
        else:
            rf = no
        no = rf - t * (rf @ t); no /= np.linalg.norm(no); bi = np.cross(t, no)
        for j in range(seg):
            a = 2 * math.pi * j / seg; q = no * math.cos(a) * ach + bi * math.sin(a)
            V.append(p + q * rs[i]); w = no * math.cos(a) / ach + bi * math.sin(a); N.append(w / np.linalg.norm(w))
            c = col(i / (len(P) - 1), a) if callable(col) else col[i] if isinstance(col, (list, tuple)) else col
            C.append(hx(c) if isinstance(c, str) else c)
    T = []
    for i in range(len(P) - 1):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            T += [(a, b + seg, b), (a, a + seg, b + seg)]
    if tapas:
        for i, s in ((0, 1), (len(P) - 1, -1)):
            o = i * seg; k0 = len(V); t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t = t / np.linalg.norm(t) * -s
            V.append(P[i] + t * rs[i] * 0.35); N.append(t); C.append(C[o])
            T += [((k0, o + j, o + (j + 1) % seg) if s > 0 else (k0, o + (j + 1) % seg, o + j)) for j in range(seg)]
    return orientar(Malla(V, T, N, np.array(C), m))


def spline(pts, n=12):
    P = np.asarray(pts, float); out = []
    k = max(1, n // (len(P) - 1))
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for j in range(k):
            t = j / k
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    return np.array(out + [P[-1]])


def torno(perfil, seg=20, col='#ffffff', m='Metal', c=(0, 0, 0), eje=(0, 0, 1), filo=40, esc=(1, 1), arriba=(0, 1, 0)):
    # superficie de revolución: perfil [(radio, alto[, color])] alrededor de `eje`, con aristas marcadas
    B = base_de(eje, arriba); V, C = [], []
    for q in perfil:
        k = hx(q[2]) if len(q) > 2 else hx(col)
        for j in range(seg):
            a = 2 * math.pi * j / seg
            V.append(B @ np.array([math.cos(a) * q[0] * esc[0], math.sin(a) * q[0] * esc[1], q[1]]) + np.asarray(c)); C.append(k)
    T = []
    for i in range(len(perfil) - 1):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            for t in ((a, b, b + seg), (a, b + seg, a + seg)):
                if len({tuple(np.round(V[q], 6)) for q in t}) == 3:
                    T.append(t)
    return planos(Malla(V, T, None, np.array(C), m), filo)


# ---------------------------------------------------------------------------------------------------------------
# Paneles: polígonos dibujados en (longitud, latitud) alrededor de un centro y apoyados sobre un campo de distancia
def rayo(fn, o, D, t0=0.0, t1=0.32, n=40):
    # distancia desde o en cada dirección D hasta la última salida del campo
    D = np.asarray(D, F); o = np.asarray(o, F); ts = np.linspace(t0, t1, n)
    d = np.stack([fn(o + D * F(t)) for t in ts], 1); den = d < 0
    k = np.where(den.any(1), n - 1 - den[:, ::-1].argmax(1), 0); k = np.minimum(k, n - 2)
    a, b = ts[k], ts[k + 1]
    for _ in range(14):
        m = (a + b) / 2; q = fn((o + D * m[:, None]).astype(F)) < 0; a = np.where(q, m, a); b = np.where(q, b, m)
    return (a + b) / 2


def dirs(uv):
    # u: grados desde el frente (-Y) hacia la izquierda del héroe (+X); v: grados hacia arriba
    u, v = np.radians(np.asarray(uv, float)).T
    return np.stack([np.sin(u) * np.cos(v), -np.cos(u) * np.cos(v), np.sin(v)], 1)


def panel(fn, o, poli, alto=0.004, bisel=0.0025, paso=19.0, m='A', col='#ffffff', borde=None, hundir=0.002, redondeo=0.0, filo=30, holgura=0.0):
    # chapa con el canto biselado: poli [(u, v)] en grados (sentido antihorario visto de afuera), apoyada sobre fn desde el centro o
    P = np.asarray(poli, float)
    if redondeo:
        Q = []
        for i in range(len(P)):
            a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]
            la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b)
            r1, r2 = min(redondeo, la * 0.45), min(redondeo, lc * 0.45)
            p, q = b + (a - b) / la * r1, b + (c - b) / lc * r2
            Q += [p, q]
        P = np.array(Q)
    ar = 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
    if ar < 0:
        P = P[::-1]
    R = []
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]; k = max(1, int(np.ceil(np.linalg.norm(b - a) / paso)))
        R += [a + (b - a) * j / k for j in range(k)]
    R = np.array(R)
    tg = np.roll(R, -1, 0) - np.roll(R, 1, 0); cs = np.maximum(np.cos(np.radians(R[:, 1])), 0.25)
    nin = np.stack([-tg[:, 1] , tg[:, 0] ], 1); nin /= np.maximum(np.linalg.norm(nin, axis=1, keepdims=True), 1e-9)
    rm = np.median(rayo(fn, o, dirs(R))); gr = math.degrees(1 / rm)
    def corre(k):
        return R + nin * k * gr * np.stack([1 / cs, np.ones(len(R))], 1)
    ext, inn = corre(holgura), corre(holgura + bisel)
    lo, hi = inn.min(0), inn.max(0); g = []
    for x in np.arange(lo[0] + paso * 0.6, hi[0], paso):
        for y in np.arange(lo[1] + paso * 0.6, hi[1], paso):
            g.append((x, y))
    n = len(R)
    def dentro(q):
        x, y = q; s = False
        for i in range(n):
            (x1, y1), (x2, y2) = inn[i], inn[(i + 1) % n]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                s = not s
        return s
    g = [q for q in g if dentro(q) and np.min(np.linalg.norm(inn - q, axis=1)) > paso * 0.45]
    pts = [Vector(q) for q in inn] + [Vector(q) for q in g]
    ed = [(i, (i + 1) % n) for i in range(n)]
    r = delaunay_2d_cdt(pts, ed, [list(range(n))], 1, 1e-6)
    uv = np.array([(q.x, q.y) for q in r[0]]); tr = [t for f in r[2] for t in ((f[0], f[k], f[k + 1]) for k in range(1, len(f) - 1))]
    Dn = dirs(uv); Pn = np.asarray(o) + Dn * rayo(fn, o, Dn)[:, None]
    gr_ = grad(fn, Pn, 0.004); Nn = gr_ / np.linalg.norm(gr_, axis=1, keepdims=True)
    top = Pn + Nn * alto
    De = dirs(ext); Pe = np.asarray(o) + De * rayo(fn, o, De)[:, None]; ge = grad(fn, Pe, 0.004); Ne = ge / np.linalg.norm(ge, axis=1, keepdims=True)
    # el contorno interior puede haber cambiado de orden en el delaunay: se busca por posición
    ii = [int(np.argmin(np.linalg.norm(uv - q, axis=1))) for q in inn]
    a1, a0 = Pe + Ne * (alto - bisel * 0.85), Pe - Ne * hundir
    V = np.concatenate([top, a1, a0]); k1, k0 = len(top), len(top) + n
    cc = col(V) if callable(col) else np.tile(hx(col), (len(V), 1)); bo = hx(borde) if borde else None
    C = cc.copy()
    if bo is not None:
        C[k1:k0] = bo; C[k0:] = bo * 0.5
    T = [tuple(t) for t in tr]
    for i in range(n):
        j = (i + 1) % n
        T += [(k1 + i, k1 + j, ii[j]), (k1 + i, ii[j], ii[i]), (k0 + i, k0 + j, k1 + j), (k0 + i, k1 + j, k1 + i)]
    T = np.array([t for t in T if len(set(t)) == 3])
    o_ = Malla(V, T, None, C, m); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); fuera = V[T].mean(1) - np.asarray(o)
    o_.T = np.where(((f * fuera).sum(1) < 0)[:, None] & (np.arange(len(T)) < len(tr))[:, None], T[:, ::-1], T)
    return planos(o_, filo)


# ---------------------------------------------------------------------------------------------------------------
# Armado: oclusión, color relativo a la ranura y GLB
def _hemis(n):
    i = np.arange(n) + 0.5; z = 1 - i / n * 0.97; a = math.pi * (1 + 5 ** 0.5) * i; r = np.sqrt(1 - z * z)
    return np.stack([np.cos(a) * r, np.sin(a) * r, z], 1)


def ocluir(ms, rayos=40, alcance=0.09, fuerza=0.75, tinte=(0.30, 0.16, 0.24)):
    V = np.concatenate([m.V for m in ms]); k, T = 0, []
    for m in ms:
        T.append(m.T + k); k += len(m.V)
    bv = BVHTree.FromPolygons(V.tolist(), np.concatenate(T).tolist())
    H = _hemis(rayos); tinte = np.asarray(tinte)
    for m in ms:
        if not m.ao:
            continue
        ao = np.zeros(len(m.V))
        for i, (p, n) in enumerate(zip(m.V, m.N)):
            B = base_de(n); o = Vector(p + n * 0.0016); s = w = 0.0
            for h in H:
                hit = bv.ray_cast(o, Vector(B @ h), alcance)
                w += h[2]
                if hit[0] is not None:
                    s += h[2] * (1 - hit[3] / alcance) ** 0.5
            ao[i] = s / w
        k = np.clip(ao * 1.25, 0, 1)[:, None] * fuerza * m.ao
        m.C = m.C * (1 - k) + m.C * tinte * k                        # la sombra tira a un tono cálido, no a negro
    return ms


PBR = {'A': (0, 0.62), 'B': (0, 0.62), 'C': (0, 0.42), 'D': (0, 0.5), 'Ojo': (0, 0.16), 'Luz': (0, 0.4), 'Metal': (1, 0.3), 'Vidrio': (0.2, 0.06), 'Pinta': (0, 0.55)}


def escribir_glb(ruta, cabezas_):
    # cabezas_: {nombre: ([Malla], ranuras)}. Escribe el GLB a mano: un nodo acc_cab_<nombre> por cabeza, una primitiva por ranura
    bin_, views, accs, meshes, nodes, mats, mi = bytearray(), [], [], [], [], [], {}
    def vista(a, ct, tipo, target, norm=False, mm=False):
        while len(bin_) % 4:
            bin_.append(0)
        d = a.tobytes(); views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(d), 'target': target}); bin_.extend(d)
        x = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a) if tipo != 'SCALAR' else a.size, 'type': tipo}
        if norm: x['normalized'] = True
        if mm: x['min'], x['max'] = a.min(0).tolist(), a.max(0).tolist()
        accs.append(x); return len(accs) - 1
    info = {}
    for nombre, (ms, ran) in cabezas_.items():
        prims, tot, pasado = [], 0, 0
        for r in sorted({m.m for m in ms}):
            g = [m for m in ms if m.m == r]; k, T = 0, []
            for m in g:
                T.append(m.T + k); k += len(m.V)
            V, N, C, T = np.concatenate([m.V for m in g]), np.concatenate([m.N for m in g]), np.concatenate([m.C for m in g]), np.concatenate(T)
            base = lin(hx(ran.get(r, '#ffffff'))); rel = lin(np.clip(C, 0, 1)) / np.maximum(base, 0.002)
            pasado += (rel.max(1) > 1.04).sum()
            rgba = np.concatenate([np.clip(rel, 0, 1), np.ones((len(V), 1))], 1); rgba = np.round(rgba * 65535).astype(np.uint16)
            pos = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1).astype(F); nor = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1).astype(F)
            u, inv = np.unique(np.concatenate([np.round(pos, 6), np.round(nor, 3), rgba[:, :3]], 1), axis=0, return_index=True, return_inverse=True)[1:]
            T = inv.ravel()[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
            pos, nor, rgba = pos[u], nor[u], rgba[u]
            if r not in mi:
                mi[r] = len(mats); c = lin(hx(ran.get(r, '#ffffff'))); me_, ru = PBR[r]
                mats.append({'name': r, 'pbrMetallicRoughness': {'baseColorFactor': [*map(float, c), 1.0], 'metallicFactor': me_, 'roughnessFactor': ru}, **({'emissiveFactor': [*map(float, c)]} if r == 'Luz' else {})})
            prims.append({'attributes': {'POSITION': vista(pos, 5126, 'VEC3', 34962, mm=True), 'NORMAL': vista(nor, 5126, 'VEC3', 34962), 'COLOR_0': vista(rgba, 5123, 'VEC4', 34962, True)},
                          'indices': vista(T.astype(np.uint16).ravel(), 5123, 'SCALAR', 34963), 'material': mi[r]})
            tot += len(T)
        meshes.append({'name': f'acc_cab_{nombre}', 'primitives': prims}); nodes.append({'name': f'acc_cab_{nombre}', 'mesh': len(meshes) - 1}); info[nombre] = (tot, int(pasado))
    j = {'asset': {'version': '2.0', 'generator': 'cabezas.py'}, 'scene': 0, 'scenes': [{'name': 'Cabezas', 'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'materials': mats,
         'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_) + (-len(bin_)) % 4}]}
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); bin_ += b'\0' * (-len(bin_) % 4)
    with open(ruta, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(bin_)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(bin_), b'BIN\0') + bytes(bin_))
    return info
