# Herramientas de malla para el cuerpo del héroe (v2). Las usa heroe_cuerpo.py; no hacen nada por sí solas.
#
# El héroe se maneja como arreglos de numpy, no como objeto de Blender: así se puede partir en piezas, esculpir, agregar
# pelo, abrir en un atlas nuevo y pintar sin depender del .blend original. Blender solo se usa para leer el GLB viejo,
# tirar rayos (BVH) y mirar el resultado.
#
# Malla = {V: vértices (n,3), T: triángulos (m,3), P: id de pieza por triángulo (m), W: pesos (n, huesos), U: UV por
# esquina (m,3,2) o None}. Espacio de Blender en reposo: +X la izquierda del héroe, -Y adelante, +Z arriba y la suela en
# z = -0,032 (en el juego: x, z + 0,032, -y).
import collections
import json
import os
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as spl
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def ss(a, b, x):
    # paso suave de a a b (a puede ser mayor que b)
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def campana(X, c, r):
    # empuje suave (gaussiano) alrededor de c; r puede ser un radio por eje
    return np.exp(-(((X - np.asarray(c)) / np.asarray(r)) ** 2).sum(-1))


def malla_vacia(nh):
    return dict(V=np.zeros((0, 3)), T=np.zeros((0, 3), int), P=np.zeros(0, int), W=np.zeros((0, nh)), U=np.zeros((0, 3, 2)))


def unir(*ms):
    # pega varias mallas en una (sin soldar)
    n, out = 0, collections.defaultdict(list)
    for m in ms:
        out['V'].append(m['V']); out['T'].append(m['T'] + n); out['P'].append(m['P']); out['W'].append(m['W'])
        out['U'].append(m['U'] if m.get('U') is not None else np.full((len(m['T']), 3, 2), np.nan))
        n += len(m['V'])
    return {k: np.concatenate(v) for k, v in out.items()}


def recortar(m, caras):
    # deja solo esas caras (máscara o índices) y tira los vértices sueltos
    T = m['T'][caras]
    u, inv = np.unique(T, return_inverse=True)
    r = dict(V=m['V'][u], T=inv.reshape(T.shape), P=m['P'][caras], W=m['W'][u])
    r['U'] = m['U'][caras] if m.get('U') is not None else None
    for k in m:                                   # datos extra por vértice
        if k not in r:
            r[k] = m[k][u]
    return r


def normales_cara(V, T, unitarias=True):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-15) if unitarias else n


def normales_vertice(V, T):
    fn, vn = normales_cara(V, T, False), np.zeros_like(V)
    for i in range(3):
        np.add.at(vn, T[:, i], fn)
    return vn / (np.linalg.norm(vn, axis=1)[:, None] + 1e-15)


def normales_esquina(V, T, angulo=48.0):
    # normal por esquina: promedia las caras vecinas que no se doblen más que 'angulo' (los cantos quedan duros)
    fa, fu = normales_cara(V, T, False), normales_cara(V, T)
    m = len(T)
    orden = np.argsort(T.ravel(), kind='stable')
    ver, car = T.ravel()[orden], orden // 3
    ini = np.searchsorted(ver, np.arange(len(V) + 1))
    cos = np.cos(np.radians(angulo))
    N = np.zeros((m, 3, 3))
    grado = np.diff(ini)
    # por grado de vértice para poder vectorizar
    for g in np.unique(grado[grado > 0]):
        vs = np.where(grado == g)[0]
        F = car[ini[vs][:, None] + np.arange(g)]                 # (v, g) caras de cada vértice
        E = orden[ini[vs][:, None] + np.arange(g)]               # esquina plana de cada una
        c = np.einsum('vik,vjk->vij', fu[F], fu[F]) > cos
        N.reshape(-1, 3)[E.ravel()] = np.einsum('vij,vjk->vik', c.astype(float), fa[F]).reshape(-1, 3)
    return N / (np.linalg.norm(N, axis=2)[..., None] + 1e-15)


def vecinos(T, n):
    # matriz de vecinos (simétrica, 0/1)
    a = np.concatenate([T[:, 0], T[:, 1], T[:, 2]]); b = np.concatenate([T[:, 1], T[:, 2], T[:, 0]])
    A = sp.coo_matrix((np.ones(len(a) * 2), (np.concatenate([a, b]), np.concatenate([b, a]))), shape=(n, n)).tocsr()
    A.data[:] = 1
    return A


def suavizar(V, T, peso, veces=10, k=0.5, campo=None):
    # suaviza V (o un campo por vértice) donde peso > 0, sin mover el resto. Taubin: no se achica.
    X = (V if campo is None else campo).copy()
    A = vecinos(T, len(V))
    g = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    w = np.broadcast_to(np.asarray(peso, float), (len(V),)).reshape((-1,) + (1,) * (X.ndim - 1))
    for i in range(veces):
        for f in ((k, -k * 1.03) if campo is None else (k,)):
            X = X + f * w * ((A @ X) / g.reshape(w.shape) - X)
    return X


def arrastrar(V, T, ids, destino, libres=None):
    # Deformación biarmónica: lleva los vértices ids a destino y reparte el movimiento suave por el resto de la malla.
    # libres: máscara de los que se pueden mover (los demás quedan quietos).
    n = len(V)
    A = vecinos(T, n)
    # pesos por distancia: las mallas decimadas tienen triángulos muy desparejos
    A = A.tocoo()
    d = np.linalg.norm(V[A.row] - V[A.col], axis=1) + 1e-6
    A = sp.coo_matrix((1 / d, (A.row, A.col)), shape=(n, n)).tocsr()
    L = sp.diags(np.asarray(A.sum(1)).ravel()) - A
    masa = np.asarray(A.sum(1)).ravel()
    B = L @ sp.diags(1 / np.maximum(masa, 1e-9)) @ L
    fijo = np.zeros(n, bool); fijo[ids] = True
    D = np.zeros((n, 3)); D[ids] = destino - V[ids]
    if libres is not None:
        fijo |= ~libres
    l, f = np.where(~fijo)[0], np.where(fijo)[0]
    if len(l):
        Bl = B[l]
        D[l] = spl.splu((Bl[:, l] + 1e-9 * sp.eye(len(l))).tocsc()).solve(-(Bl[:, f] @ D[f]))
    return V + D


def subdividir(m, cuales):
    # parte en 4 los triángulos marcados (los vecinos se parten en 2 o 3 para no abrir la malla)
    T = m['T']; n = len(m['V'])
    ar = np.sort(T[:, [[0, 1], [1, 2], [2, 0]]], axis=2)                    # (m,3,2)
    cl = ar[..., 0] * n + ar[..., 1]
    partir = np.unique(cl[cuales])
    marc = np.isin(cl, partir)
    pos = np.searchsorted(partir, cl)
    a, b = partir // n, partir % n
    r = dict(m)
    for k in m:
        if k not in ('T', 'P', 'U'):
            r[k] = np.concatenate([m[k], (m[k][a] + m[k][b]) / 2])
    T2, P2, U2 = [], [], []
    U = m.get('U')
    for i in range(len(T)):
        t = T[i]; mm = [n + pos[i, j] if marc[i, j] else -1 for j in range(3)]
        if U is not None:
            u = U[i]; um = [(u[j] + u[(j + 1) % 3]) / 2 for j in range(3)]
        esq = [(t[0], 0), (mm[0], 3), (t[1], 1), (mm[1], 4), (t[2], 2), (mm[2], 5)]
        pol = [e for e in esq if e[0] >= 0]
        if len(pol) == 3:
            tr = [(0, 1, 2)]
        elif len(pol) == 6:
            tr = [(0, 1, 5), (1, 2, 3), (3, 4, 5), (1, 3, 5)]
        else:
            # abanico desde un punto medio
            j0 = next(j for j, e in enumerate(pol) if e[1] >= 3)
            pol = pol[j0:] + pol[:j0]
            tr = [(0, j, j + 1) for j in range(1, len(pol) - 1)]
        for q in tr:
            T2.append([pol[j][0] for j in q]); P2.append(m['P'][i])
            if U is not None:
                uu = [*u, *um]; U2.append([uu[pol[j][1]] for j in q])
    r['T'], r['P'] = np.array(T2), np.array(P2)
    r['U'] = np.array(U2) if U is not None else None
    return r


def bvh(V, T):
    return BVHTree.FromPolygons([tuple(v) for v in V], [tuple(map(int, f)) for f in T])


def direcciones(n, semilla=1):
    # esfera pareja (Fibonacci) girada al azar
    i = np.arange(n) + 0.5
    z = 1 - 2 * i / n
    a = np.pi * (1 + 5 ** 0.5) * i + semilla
    r = np.sqrt(1 - z * z)
    return np.stack([r * np.cos(a), r * np.sin(a), z], 1)


def oclusion(P, N, V, T, rayos=48, alcance=0.25, sesgo=6e-4):
    # luz ambiente que llega a cada punto (0 a 1) tapado por la malla V, T
    b = bvh(V, T)
    D = direcciones(rayos)
    r = np.zeros(len(P))
    for i in range(len(P)):
        c = D @ N[i]
        s = c > 0.08
        o = Vector(P[i] + N[i] * sesgo)
        tot = c[s].sum(); luz = 0.0
        for d, w in zip(D[s], c[s]):
            h = b.ray_cast(o, Vector(d), alcance)
            luz += w if h[0] is None else w * (h[3] / alcance) ** 0.7
        r[i] = luz / tot
    return r


def visibles(m, permanente, rayos=40, alcance=0.6):
    # True en las caras que se ven desde afuera teniendo en cuenta solo su propia pieza y las permanentes
    V, T = m['V'], m['T']
    c = V[T].mean(1); n = normales_cara(V, T)
    D = direcciones(rayos)
    ve = np.zeros(len(T), bool)
    for k in np.unique(m['P']):
        s = np.where(m['P'] == k)[0]
        b = bvh(V, T[(m['P'] == k) | permanente])
        for i in s:
            o = Vector(c[i] + n[i] * 4e-4); q = 0
            for d in D[(D @ n[i]) > 0.05]:
                q += b.ray_cast(o, Vector(d), alcance)[0] is None
                if q >= 2:
                    ve[i] = True
                    break
    return ve


# ----------------------------------------------------------------------------------------------------------------
# Marcos a lo largo de una curva y mechones de pelo
def curva(puntos, n):
    # Catmull-Rom por esos puntos, n muestras parejas
    P = np.asarray(puntos, float)
    P = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]])
    t = np.linspace(0, len(P) - 3 - 1e-9, n)
    i = t.astype(int); f = (t - i)[:, None]
    a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def mechon(eje, afuera, ancho, grosor, seg=8, lados=6, filo=0.35, giro=0.0, punta=0.12, raiz=0.75, uv=(0, 0, 1, 1), tapas=True):
    # Mechón: tubo de sección lenticular que nace, engorda y termina en punta.
    #  eje: puntos de la curva; afuera: dirección "hacia afuera de la cabeza" (una o una por muestra)
    #  ancho, grosor: medio ancho (de costado) y medio espesor (hacia afuera); filo: cresta en el lomo
    C = curva(eje, seg + 1)
    d = np.gradient(C, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-12
    af = np.broadcast_to(np.asarray(afuera, float), C.shape)
    lado = np.cross(af, d); lado /= np.linalg.norm(lado, axis=1)[:, None] + 1e-12
    up = np.cross(d, lado)
    t = np.linspace(0, 1, seg + 1)
    if callable(giro):
        g = giro(t)
    else:
        g = giro * t
    lado, up = lado * np.cos(g)[:, None] + up * np.sin(g)[:, None], up * np.cos(g)[:, None] - lado * np.sin(g)[:, None]
    perfil = (raiz + (1 - raiz) * ss(0, 0.3, t)) * (1 - (1 - punta) * np.clip((t - 0.35) / 0.65, 0, 1) ** 1.7)
    a = 2 * np.pi * np.arange(lados) / lados + np.pi / 2
    V, uvs = [], []
    for k in range(seg + 1):
        r = perfil[k]
        s_, c_ = np.sin(a), np.cos(a)
        cresta = 1 + filo * np.maximum(s_, 0) ** 6
        V.append(C[k] + np.outer(c_ * ancho * r, lado[k]) + np.outer(np.where(s_ > 0, s_ * cresta, s_ * 0.55) * grosor * (0.12 + 0.88 * r), up[k]))
    V = np.concatenate(V)
    T, U = [], []
    u0, v0, u1, v1 = uv
    for k in range(seg):
        for j in range(lados):
            j2 = (j + 1) % lados
            p, q, r_, s_ = k * lados + j, k * lados + j2, (k + 1) * lados + j2, (k + 1) * lados + j
            ua, ub = u0 + (u1 - u0) * j / lados, u0 + (u1 - u0) * (j + 1) / lados
            va, vb = v0 + (v1 - v0) * k / seg, v0 + (v1 - v0) * (k + 1) / seg
            T += [(p, q, r_), (p, r_, s_)]
            U += [[(ua, va), (ub, va), (ub, vb)], [(ua, va), (ub, vb), (ua, vb)]]
    if tapas:
        n = len(V)
        V = np.concatenate([V, C[:1] - d[:1] * grosor * 0.3, C[-1:] + d[-1:] * ancho * punta])
        for j in range(lados):
            j2 = (j + 1) % lados
            ua, ub = u0 + (u1 - u0) * j / lados, u0 + (u1 - u0) * (j + 1) / lados
            T.append((n, j2, j)); U.append([((ua + ub) / 2, v0), (ub, v0), (ua, v0)])
            b = seg * lados
            T.append((n + 1, b + j, b + j2)); U.append([((ua + ub) / 2, v1), (ua, v1), (ub, v1)])
    V, T, U = np.array(V), np.array(T), np.array(U, float)
    # que mire para afuera
    c = V.mean(0)
    if np.einsum('ij,ij->i', normales_cara(V, T, False), V[T].mean(1) - np.repeat(C[:1], len(T), 0) * 0 - c).sum() < 0:
        T = T[:, ::-1]; U = U[:, ::-1]
    return V, T, U


# ----------------------------------------------------------------------------------------------------------------
# Dibujar triángulos en el atlas
def rasterizar(uv, lado, valores=None):
    # uv: (m,3,2) en 0..1 con v hacia abajo (como glTF). Devuelve (cara por texel o -1, baricéntricas (lado,lado,3)).
    cara = np.full((lado, lado), -1, np.int32)
    bar = np.zeros((lado, lado, 3), np.float32)
    Q = uv * lado - 0.5
    lo = np.floor(Q.min(1)).astype(int); hi = np.ceil(Q.max(1)).astype(int)
    lo = np.clip(lo, 0, lado - 1); hi = np.clip(hi, 0, lado - 1)
    for i in range(len(Q)):
        a, b, c = Q[i]
        den = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(den) < 1e-9 or not np.isfinite(den):
            continue
        x0, y0 = lo[i]; x1, y1 = hi[i]
        X = np.arange(x0, x1 + 1)[None, :]; Y = np.arange(y0, y1 + 1)[:, None]
        w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / den
        w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / den
        w0 = 1 - w1 - w2
        d = np.minimum(np.minimum(w0, w1), w2) >= -1e-4
        if d.any():
            cara[y0:y1 + 1, x0:x1 + 1][d] = i
            bar[y0:y1 + 1, x0:x1 + 1][d] = np.stack([w0, w1, w2], -1)[d]
    return cara, bar


# ----------------------------------------------------------------------------------------------------------------
# Ruido en 3D (vectorizado) para las texturas
def _hash(i, j, k, s):
    h = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 16)) * 2246822519) & 0xFFFFFFFF
    return ((h ^ (h >> 13)) & 0xFFFFFF) / 16777215.0


def ruido(X, frec, semilla=0):
    # ruido de valor suave, 0..1. frec puede ser un número o uno por eje
    Q = np.asarray(X, float) * np.asarray(frec, float) + 100.5
    I = np.floor(Q).astype(np.int64); f = Q - I; f = f * f * f * (f * (f * 6 - 15) + 10)
    r = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                r = r + w * _hash(I[..., 0] + dx, I[..., 1] + dy, I[..., 2] + dz, semilla)
    return r


def fractal(X, frec, oct=3, semilla=0):
    r, a, t = 0.0, 1.0, 0.0
    f = np.asarray(frec, float)
    for i in range(oct):
        r = r + a * ruido(X, f, semilla + i * 7); t += a
        a *= 0.5; f = f * 2.03
    return r / t


# ----------------------------------------------------------------------------------------------------------------
# Salida para cuerpo_glb.mjs: vértices partidos por (posición, normal, UV)
def agrupar_normales(T, N, parecidas=0.88):
    # las esquinas de un mismo vértice con normales parecidas pasan a tener la misma: menos vértices partidos
    v = T.ravel(); n = N.reshape(-1, 3).copy(); o = np.argsort(v, kind='stable'); ini = np.searchsorted(v[o], np.arange(v.max() + 2))
    for a, b in zip(ini[:-1], ini[1:]):
        if b - a < 2:
            continue
        q = o[a:b]; x = n[q]
        if ((x @ x[0]) > 0.99999).all():
            continue
        libres = np.ones(len(q), bool)
        while libres.any():
            k = libres & (x @ x[np.argmax(libres)] > parecidas); s = x[k].sum(0)
            n[q[k]] = s / (np.linalg.norm(s) + 1e-12); libres &= ~k
    return n.reshape(-1, 3, 3)


def compactar(m, angulo=48.0, ini=False):
    # ini=True devuelve también qué esquina representa a cada vértice de salida
    V, T = m['V'], m['T']
    N = m['NE'] if m.get('NE') is not None else normales_esquina(V, T, angulo)
    N = agrupar_normales(T, N)
    cl = np.concatenate([T.reshape(-1, 1).astype(np.int64), np.round(N.reshape(-1, 3) * 25).astype(np.int64),
                         np.round(m['U'].reshape(-1, 2) * 65535).astype(np.int64), np.repeat(m['P'], 3)[:, None]], 1)
    _, prim, inv = np.unique(cl, axis=0, return_index=True, return_inverse=True)
    v = T.ravel()[prim]
    W = m['W'][v]
    j = np.argsort(-W, axis=1)[:, :4]
    w = np.take_along_axis(W, j, 1); w = w / np.maximum(w.sum(1), 1e-9)[:, None]
    j = np.where(w > 0, j, 0)
    p = V[v]
    n = N.reshape(-1, 3)[prim]
    r = dict(pos=np.stack([p[:, 0], p[:, 2] + 0.032, -p[:, 1]], 1).astype('<f4'),
                nor=np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1).astype('<f4'),
                uv=m['U'].reshape(-1, 2)[prim].astype('<f4'), joints=j.astype('u1'), pesos=w.astype('<f4'),
                pieza=np.repeat(m['P'], 3)[prim].astype('u1'), idx=inv.reshape(-1).astype('<u4'))
    if 'PAR' in m:
        r['parpado'] = m['PAR'][v].astype('<f4')      # metros que baja el vértice al cerrar los ojos
    return (r, prim) if ini else r


def guardar_malla(ruta, c, huesos):
    # un .bin con todo seguido y un .json que dice qué hay en cada lugar
    datos, info = b'', {'huesos': huesos, 'attrs': {}}
    for k, a in c.items():
        info['attrs'][k] = dict(tipo=a.dtype.str, forma=list(a.shape), desde=len(datos))
        datos += a.tobytes(); datos += b'\0' * (-len(datos) % 4)
    open(ruta + '.bin', 'wb').write(datos)
    json.dump(info, open(ruta + '.json', 'w'))
