# Cuerpo v2 del héroe: parte del personaje.glb viejo (la malla realista) y arma los cuerpos estilizados del juego.
#
#   1. base()       lee la malla vieja, la suelda, le pone a cada triángulo el id de su pieza (public/js/piezas.js) y
#                   tira lo que nunca se ve (interior de la boca, forros).
#   2. cabeza()     cara nueva: ojos, párpados, cejas, labios, mandíbula. Una versión para cada cuerpo ('m' y 'f').
#   3. peinados()   mechones por código.
#   4. proporciones() cabeza, manos y botas más grandes, cintura más fina... según el cuerpo.
#   5. atlas()      abre UV nuevas (islas grandes, sin costuras de más) y pinta color, normal y ORM desde cero en 3D.
#   6. guardar()    deja las mallas y las texturas en SALIDA; cuerpo_glb.mjs las mete en los GLB del juego con el mismo
#                   esqueleto y los mismos clips.
#
# Se corre con heroe_armar.sh (ver "Pipeline del héroe.md"). Requiere cuerpo_base.py.
import re
from scipy.ndimage import gaussian_filter1d, median_filter
from scipy.spatial import cKDTree

VIEJAS = {   # pieza suelta del GLB viejo (orden por triángulos de heroe_viejo.py) -> pieza nueva
    'cara': [0], 'brazos': [10, 11, 91, 92], 'pelo_jopo': [1, 7], 'camiseta': [4], 'dobladillos': [46, 47, 54],
    'chaleco': [2], 'ribete': [29, 41, 42], 'arnes': [5], 'hebillas': [36, 48, 49, 88, 89], 'bufanda': [6, 16, 34, 35],
    'guantes': [12, 13], 'pantalon': [3], 'cinturon': [15], 'trabillas': list(range(56, 63)), 'hebilla_cinturon': [50, 90],
    'bolsillos': [14, 32, 33], 'radio': [28, 63], 'funda': [27, 43, 45, 55], 'correas_pierna': [21, 22], 'cargo': [25, 26],
    'rodilleras': [23, 24, 30, 31], 'correas_rodilla': [37, 38, 39, 40], 'botas': [8, 9], 'suelas': [19, 20],
    'cordones': list(range(64, 88)), 'antiparras': [17, 44, 51, 52], 'lentes': [53], 'correa_antiparras': [18],
}
PZ = {n: int(v) for n, v in re.findall(r'(\w+): (\d+)', open(REPO + '/public/js/piezas.js', encoding='utf-8').read().split('PIEZAS = {')[1])}
HUESOS = [b.name for b in arm.data.bones]
IH = {h: i for i, h in enumerate(HUESOS)}
HL = {b.name: np.array(b.head_local) for b in arm.data.bones}


def base():
    # malla vieja soldada (por pieza) con id por triángulo, pesos densos y el material y la UV viejos (para copiar el
    # tatuaje); sin las caras que no se ven nunca
    cara_v, _, tri = piezas()
    co = _PZ['co']
    W, _ = _pesos_np()
    de = np.full(cara_v.max() + 1, -1)
    for n, ks in VIEJAS.items():
        de[ks] = PZ[n]
    assert (de >= 0).all(), np.where(de < 0)
    q = np.round(co / 2e-5).astype(np.int64)
    pz = np.zeros(len(co), int); pz[tri.ravel()] = np.repeat(cara_v, 3)
    _, u, inv = np.unique(np.c_[q, pz], axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    T = inv[tri]
    ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])
    uv = np.zeros(len(malla.data.loops) * 2); malla.data.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2)
    m = dict(V=co[u].astype(float), T=T[ok], P=de[cara_v][ok], W=W[u], U=uv[ok])
    mat = np.array([p.material_index for p in malla.data.polygons])[ok]
    nom = [x.name for x in malla.data.materials]
    m['P'][(m['P'] == PZ['chaleco']) & (mat != nom.index('Ropa'))] = PZ['ribete']
    # el vidrio y el aro izquierdos de las antiparras vinieron pegados al puente: se rehacen espejando los derechos
    kv = cara_v[ok]; c = m['V'][m['T']].mean(1); ant = np.isin(m['P'], [PZ['antiparras'], PZ['lentes']])
    der = recortar(m, np.isin(kv, [44, 53, 52])); der['V'] = der['V'] * [-1, 1, 1]; der['T'] = der['T'][:, ::-1]; der['U'] = der['U'][:, ::-1]
    m = unir(recortar(m, ~(ant & (c[:, 0] > 0.0045))), der)
    # la boca por dentro: lo que no se ve de la cabeza
    perm = np.isin(m['P'], [PZ['cara'], PZ['brazos']])
    return separar(recortar(m, visibles(m, perm)))


def separar(m):
    # parte algunas prendas viejas en piezas que se eligen por separado
    P = m['P']
    # mangas: se corta la remera por un plano a la altura de la costura del hombro (si no, el borde quedaba en zigzag)
    V = m['V']; f = np.abs(V[:, 0]) - (0.190 + 0.10 * (1.46 - V[:, 2]))
    br = W_hueso(m, 'UpperArm') + W_hueso(m, 'LowerArm')
    m = cortar(m, np.where(br > 0.02, f, -1.0), P == PZ['camiseta'])
    P = m['P']; fm = m['V'][m['T']].mean(1); L = (W_hueso(m, 'UpperArm') + W_hueso(m, 'LowerArm'))[m['T']].mean(1)
    f = np.abs(fm[:, 0]) - (0.190 + 0.10 * (1.46 - fm[:, 2]))
    P[(P == PZ['camiseta']) & (f > 0) & (L > 0.02)] = PZ['mangas']
    P[(P == PZ['dobladillos']) & (fm[:, 2] > 1.2) & (fm[:, 2] < 1.45)] = PZ['bocamangas']
    # manos: de la muñeca para abajo
    H = sum(m['W'][:, i] for h, i in IH.items() if h.startswith(('Hand', 'Index', 'Middle', 'Ring', 'Pinky', 'Thumb')))[m['T']].mean(1)
    P[(P == PZ['brazos']) & (H > 0.6)] = PZ['manos']
    # el cuello viejo de la remera (bote y deshilachado) se va: lo reemplaza cuello_remera()
    m = recortar(m, ~((P == PZ['dobladillos']) & (fm[:, 2] > 1.45)))
    return hombros(remera(m))


# ----------------------------------------------------------------------------------- partes nuevas: cuello y hombros
def lazos(T):
    # bordes abiertos de una malla, como listas ordenadas de vértices (si dos agujeros se tocan en un vértice, los separa)
    e = {(x, y) for a, b, c in T for x, y in ((a, b), (b, c), (c, a))}
    sig = collections.defaultdict(list)
    for x, y in e:
        if (y, x) not in e:
            sig[y].append(x)
    r = []
    for x0 in list(sig):
        while sig[x0]:
            l = [x0]
            while sig[l[-1]]:
                x = sig[l[-1]].pop()
                if x in l:
                    k = l.index(x); r.append(np.array(l[k:])); l = l[:k + 1]
                else:
                    l.append(x)
    return sorted(r, key=len, reverse=True)


def tapar(m, pieza=None, hasta=20, lado=0.075):
    # cierra con un abanico los agujeros chicos de una pieza (o de toda la malla)
    s = np.ones(len(m['T']), bool) if pieza is None else m['P'] == PZ[pieza]; m = dict(m); pz_ = m['P'][s][0]
    for l in lazos(m['T'][s]):
        if len(l) <= hasta and np.ptp(m['V'][l], axis=0).max() < lado:
            n = len(m['V']); m['V'] = np.concatenate([m['V'], m['V'][l].mean(0)[None]]); m['W'] = np.concatenate([m['W'], m['W'][l].mean(0)[None]]); T = np.stack([l, np.roll(l, -1), np.full(len(l), n)], 1)
            m['T'] = np.concatenate([m['T'], T]); m['P'] = np.concatenate([m['P'], np.full(len(l), pz_)]); m['U'] = np.concatenate([m['U'], np.zeros((len(l), 3, 2))])
    return {k: m[k] for k in ('V', 'T', 'P', 'W', 'U')}


def tubo(filas, cerrado=False):
    # triángulos de una pila de anillos de igual cantidad de puntos (filas: k x n índices)
    F = np.asarray(filas); G = np.roll(F, -1, 1); T = []
    for a, b, c, d in ((F[i], G[i], F[(i + 1) % len(F)], G[(i + 1) % len(F)]) for i in range(len(F) - (not cerrado))):
        T += [np.stack([a, b, d], 1), np.stack([a, d, c], 1)]
    return np.concatenate(T)


def pesos_cerca(m, caras, X, k=8):
    # pesos de los vértices de esas caras más cercanos a cada punto (promedio por distancia, hasta 4 huesos)
    i = np.unique(m['T'][caras]); d, j = cKDTree(m['V'][i]).query(X, k=k)
    w = 1 / (d + 0.004) ** 2; W = (m['W'][i[j]] * (w / w.sum(1, keepdims=True))[..., None]).sum(1)
    W[W < np.sort(W, 1)[:, -4:-3]] = 0
    return W / W.sum(1, keepdims=True)


def mirar_a(V, T, afuera):
    # da vuelta los triángulos si la normal media no mira hacia 'afuera' (vector por vértice)
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    return T if (n * afuera[T].mean(1)).sum() > 0 else T[:, [0, 2, 1]]


def completar(R, tope=np.inf):
    # rellena los huecos (nan) de una grilla de distancias: primero dando la vuelta por la fila, después por la columna
    R = np.where(R > tope, np.nan, R)
    for i in range(len(R)):
        ok = ~np.isnan(R[i])
        if 3 < ok.sum() < R.shape[1]:
            R[i] = np.interp(np.arange(R.shape[1]), np.where(ok)[0], R[i][ok], period=R.shape[1])
    for j in range(R.shape[1]):
        ok = ~np.isnan(R[:, j]); R[:, j] = np.interp(np.arange(len(R)), np.where(ok)[0], R[ok, j])
    return R


def anexar(m, V, T, pieza, W=None):
    # suma triángulos (con índices que ya cuentan los vértices nuevos V al final) a la malla
    return dict(V=np.concatenate([m['V'], V]), W=np.concatenate([m['W'], W]), T=np.concatenate([m['T'], T]),
                P=np.concatenate([m['P'], np.full(len(T), PZ[pieza])]), U=np.concatenate([m['U'], np.zeros((len(T), 3, 2))]))


def cinta(eje, afuera, arriba, perfil):
    # banda cerrada (puño, cuello): el perfil [(afuera, arriba), ...] recorre la curva 'eje'
    C = np.concatenate([eje + afuera * x + arriba * z for x, z in perfil]); n = len(eje); k = len(perfil)
    c = np.mean(perfil, 0); q = np.concatenate([afuera * (x - c[0]) + arriba * (z - c[1]) for x, z in perfil])
    return C, mirar_a(C, tubo(np.arange(k * n).reshape(k, n)), q)


SISA = lambda X: np.abs(X[..., 0]) - (0.190 + 0.10 * (1.46 - X[..., 2]))      # plano de la costura del hombro


def remera(m):
    # Remera nueva, tejida pareja sobre la vieja (que tenía agujeros donde la tapaba el chaleco): torso, cuello redondo,
    # mangas y ruedos. Los pesos salen de la vieja.
    vieja = np.isin(m['P'], [PZ['camiseta'], PZ['mangas']]); vm = recortar(m, vieja); t = bvh(vm['V'], vm['T']); todo = np.ones(len(vm['T']), bool)
    tm = bvh(m['V'], m['T'][m['P'] == PZ['mangas']])
    m = recortar(m, ~vieja & (m['P'] != PZ['bocamangas']))
    # ---- torso: rayos horizontales hasta el pecho y en abanico hacia los hombros
    NA, NB, NC = 64, 11, 13
    az = np.linspace(-np.pi, np.pi, NA, endpoint=False); el = np.radians(np.r_[np.zeros(NB), np.linspace(0, 74, NC + 1)[1:]])
    oz = np.r_[np.linspace(0.970, 1.270, NB), np.full(NC, 1.270)]; oz[0] = 0.962
    A, E = np.meshgrid(az, el); D = np.stack([np.sin(A) * np.cos(E), -np.cos(A) * np.cos(E), np.sin(E)], -1)
    O = np.stack([np.zeros_like(A), np.full_like(A, -0.015), np.broadcast_to(oz[:, None], A.shape)], -1)
    R = np.array([[t.ray_cast(Vector(o), Vector(d), 0.6)[3] or np.nan for o, d in zip(oo, dd)] for oo, dd in zip(O, D)])
    # en la sisa el rayo se iría por la manga: ahí manda el plano de la costura (un poco pasado)
    s = np.abs(D[..., 0]); lim = (0.212 + 0.10 * (1.46 - O[..., 2])) / np.maximum(s + 0.10 * D[..., 2], 1e-3); lim = np.where(O[..., 2] + D[..., 2] * lim > 1.30, lim, 9)
    R = np.where(np.isnan(R) & (lim < 0.30), lim, np.minimum(np.nan_to_num(R, nan=9), lim)); R = completar(R, 0.40)
    G = gaussian_filter1d(gaussian_filter1d(R, 0.8, axis=0, mode='nearest'), 0.8, axis=1, mode='wrap'); X = O + D * G[..., None]
    V = X.reshape(-1, 3); T = mirar_a(V, tubo(np.arange(len(V)).reshape(X.shape[:2])), V - [0, 0, 1.25])
    q = dict(V=V, T=T, P=np.full(len(T), PZ['camiseta']), W=pesos_cerca(vm, todo, V, 10), U=np.zeros((len(T), 3, 2)))
    q['W'] = suavizar(q['V'], q['T'], 1.0, 3, campo=q['W'])
    f = SISA(q['V']); f = np.where(q['V'][:, 2] > 1.28, f, -1); q = cortar(q, f, np.ones(len(T), bool)); f = SISA(q['V']); f = np.where(q['V'][:, 2] > 1.28, f, -1)
    q = recortar(q, f[q['T']].mean(1) < 0)
    q = tapar(cuello_remera(q), 'camiseta'); q['V'] = suavizar(q['V'], q['T'], (q['V'][:, 1] > 0.04) * campana(q['V'], (0, 0.10, 1.47), (0.10, 0.08, 0.045)), 10)      # la espalda, sin el escalón del empalme
    # ---- mangas: anillos que giran desde el plano de la sisa hasta el ruedo
    for s, l in ((1, 'L'), (-1, 'R')):
        a, e = HL['UpperArm.' + l], HL['LowerArm.' + l]; eje = (e - a) / np.linalg.norm(e - a); V = q['V']
        i = np.unique(q['T'][q['P'] == PZ['camiseta']]); i = i[(np.abs(SISA(V[i])) < 1e-5) & (V[i, 0] * s > 0) & (V[i, 2] > 1.28)]
        c0, c1 = V[i].mean(0), a + eje * 0.150; n0 = np.array([s * 1.0, 0, 0.10]); n0 /= np.linalg.norm(n0); y = np.array([0, 1.0, 0])
        def marco(h):
            n = n0 * (1 - h) + eje * h; n /= np.linalg.norm(n); v = np.cross(n, y); v /= np.linalg.norm(v); return n, np.cross(v, n), v
        _, w0, v0 = marco(0); g = np.arctan2((V[i] - c0) @ v0, (V[i] - c0) @ w0); i = i[np.argsort(g)]; g = np.sort(g)
        NR = 8; Rr = np.zeros((NR, len(i))); Rr[0] = np.linalg.norm(V[i] - c0, axis=1); C, DD = [c0], [None]
        for k in range(1, NR):
            h = k / (NR - 1); n, w, v = marco(ss(0, 1, h) * 0.5 + h * 0.5); c = c0 + (c1 - c0) * h + s * np.array([0.012, 0, 0.004]) * np.sin(np.pi * h)
            d = np.cos(g)[:, None] * w + np.sin(g)[:, None] * v; C.append(c); DD.append(d)
            Rr[k] = [tm.ray_cast(Vector(c), Vector(x), 0.2)[3] or np.nan for x in d]
        Rr = completar(Rr, 0.125)
        S = median_filter(np.pad(Rr, ((0, 0), (9, 9)), mode='wrap'), (3, 9), mode='nearest')[:, 9:-9]; S = gaussian_filter1d(gaussian_filter1d(S, 1.0, axis=0, mode='nearest'), 3.0, axis=1, mode='wrap'); S[0] = Rr[0]; S[1] = 0.5 * S[1] + 0.25 * (S[0] + S[2])
        X = np.array([C[k] + DD[k] * S[k][:, None] for k in range(1, NR)]); n0_ = len(V); nn = len(i)
        F = np.concatenate([i[None], n0_ + np.arange((NR - 1) * nn).reshape(NR - 1, nn)]); VV = np.concatenate([V, X.reshape(-1, 3)])
        T = mirar_a(VV, tubo(F), VV - (a + eje * 0.06)); q = anexar(q, X.reshape(-1, 3), T, 'mangas', pesos_cerca(vm, todo, X.reshape(-1, 3), 10))
        # vivo de la sisa (solo se ve en las musculosas): tapa el borde y el hueco contra el hombro
        k = i[np.linspace(0, nn, 44, endpoint=False).astype(int)]; Y = gaussian_filter1d(V[k], 1.0, axis=0, mode='wrap'); r_ = Y - c0; r_ -= n0 * (r_ @ n0)[:, None]; r_ /= np.linalg.norm(r_, axis=1)[:, None]
        B_, T = cinta(Y, r_, n0, [(0.0008, -0.0060), (0.0026, 0.0010), (0.0006, 0.0050), (-0.0100, 0.0040), (-0.0220, -0.0010)])
        q = unir(q, dict(V=B_, T=T, P=np.full(len(T), PZ['sisas']), W=pesos_cerca(vm, todo, B_, 10), U=np.zeros((len(T), 3, 2))))
        # ruedo
        sel = np.linspace(0, nn, 40, endpoint=False).astype(int); B_, T = cinta(X[-1][sel], DD[-1][sel], -eje, [(0.0004, 0.013), (0.0034, 0.011), (0.0042, 0.002), (0.0020, -0.0035), (-0.0030, -0.002), (-0.0045, 0.008)])
        q = unir(q, dict(V=B_, T=T, P=np.full(len(T), PZ['bocamangas']), W=pesos_cerca(vm, todo, B_, 10), U=np.zeros((len(T), 3, 2))))
        k = np.linspace(0, nn, 44, endpoint=False).astype(int); Y = V[i[k]] - n0 * 0.006; Y -= (Y - c0) * 0.012         # arranca apenas metida en la sisa
        q = unir(q, manga_larga(m, l, s, g[k], C[1:], [x[k] for x in DD[1:]], S[1:, k], Y, vm))
    return unir(m, q)


def manga_larga(m, l, s, g, C, DD, S, borde, vm):
    # Manga hasta la muñeca (con el puño por encima del guante): empieza igual que la corta y sigue el brazo con algo de
    # vuelo. Es una pieza aparte del cuerpo ('mangas_largas' + 'punos'), así no suma draw calls.
    a, e, w = HL['UpperArm.' + l], HL['LowerArm.' + l], HL['Hand.' + l]; d1, d2 = (e - a) / np.linalg.norm(e - a), (w - e) / np.linalg.norm(w - e); l1, l2 = np.linalg.norm(e - a), np.linalg.norm(w - e)
    # solo el lado que corresponde, para que el rayo no pegue en el torso ni en el otro brazo
    c = m['V'][m['T']].mean(1); br = bvh(m['V'], m['T'][np.isin(m['P'], [PZ['brazos'], PZ['guantes']]) & (c[:, 0] * s > 0)])
    y = np.array([0, 1.0, 0]); D_, R_, O_ = [], [], []
    for k in (0, 1, 2, 3, 4):
        O_.append(C[k]); D_.append(DD[k]); R_.append(S[k])
    L = l1 + l2; u0 = 0.150 + 0.030
    us = np.r_[np.linspace(u0, l1 - 0.035, 3), l1 - 0.012, l1 + 0.012, np.linspace(l1 + 0.040, L - 0.060, 6), L - 0.034, L - 0.022]
    for u in us:
        h = ss(l1 - 0.05, l1 + 0.05, u); n = d1 * (1 - h) + d2 * h; n /= np.linalg.norm(n); o = a + d1 * u if u < l1 else e + d2 * (u - l1)
        v = np.cross(n, y); v /= np.linalg.norm(v); w0 = np.cross(v, n); d = np.cos(g)[:, None] * w0 + np.sin(g)[:, None] * v
        r = np.array([br.ray_cast(Vector(o + x * 0.13), Vector(-x), 0.13)[3] or np.nan for x in d]); r = completar(0.13 - r[None], 0.12)[0]
        x = u / L
        vuelo = 0.0060 + 0.0045 * campana(np.array([[x]]), (0.52,), (0.10,))[0] + 0.0075 * campana(np.array([[x]]), (0.83,), (0.07,))[0]
        O_.append(o); D_.append(d); R_.append(r + (vuelo if u < L - 0.040 else 0.0045))
    R_ = np.array(R_); G = gaussian_filter1d(gaussian_filter1d(R_, 0.8, axis=0, mode='nearest'), 1.4, axis=1, mode='wrap'); G[0] = R_[0]; G = np.maximum(G, np.where(np.arange(len(G))[:, None] > 4, R_ - 0.0015, 0))
    X = np.array([o + d * r[:, None] for o, d, r in zip(O_, D_, G)])
    V = np.concatenate([borde, X.reshape(-1, 3)]); T = tubo(np.arange(len(V)).reshape(-1, len(g))); T = mirar_a(V, T, np.concatenate([borde - C[0], np.concatenate(D_)]))
    piel_ = np.isin(m['P'], [PZ['brazos']]) & (c[:, 0] * s > 0)
    k = ss(0.10, 0.17, (V - a) @ d1)[:, None]; W = pesos_cerca(vm, np.ones(len(vm['T']), bool), V, 10) * (1 - k) + pesos_cerca(m, piel_, V, 8) * k
    r1 = dict(V=V, T=T, P=np.full(len(T), PZ['mangas_largas']), W=W, U=np.zeros((len(T), 3, 2)))
    sel = np.linspace(0, len(g), 32, endpoint=False).astype(int); B_, T = cinta(X[-1][sel], D_[-1][sel], -d2, [(0.0008, 0.014), (0.0036, 0.012), (0.0040, -0.010), (0.0016, -0.0150), (-0.0040, -0.0130), (-0.0050, 0.0)])
    return unir(r1, dict(V=B_, T=T, P=np.full(len(T), PZ['punos']), W=pesos_cerca(m, piel_, B_, 8), U=np.zeros((len(T), 3, 2))))


def cuello_remera(m):
    # Se recorta la remera alrededor del cuello con una elipse limpia, se teje la tela que falta hasta el cuello nuevo
    # (redondo) y se le pone un puño de canalé.
    cx, cy, rx, ry = 0.0, 0.004, 0.150, 0.112
    V = m['V']; r = np.hypot((V[:, 0] - cx) / rx, (V[:, 1] - cy) / ry); f = np.maximum(r - 1.0, 8 * (1.40 + 0.065 * ss(0.0, 0.05, V[:, 1]) - V[:, 2]))
    m = cortar(m, f, m['P'] == PZ['camiseta'])
    V = m['V']; r = np.hypot((V[:, 0] - cx) / rx, (V[:, 1] - cy) / ry); f = np.maximum(r - 1.0, 8 * (1.40 + 0.065 * ss(0.0, 0.05, V[:, 1]) - V[:, 2]))
    c = f[m['T']]; m = recortar(m, ~((m['P'] == PZ['camiseta']) & (c.mean(1) < 0)))
    s = m['P'] == PZ['camiseta']; V = m['V']
    l = max((x for x in lazos(m['T'][s]) if abs(V[x, 0].mean()) < 0.05 and V[x, 2].min() > 1.36), key=len)          # el borde recién cortado
    l = l[np.argsort(np.arctan2((V[l, 0] - cx) / rx, -(V[l, 1] - cy) / ry))]
    N = normales_vertice(V, m['T'][s])[l]; L = V[l]
    a = np.arctan2((L[:, 0] - cx) / rx, -(L[:, 1] - cy) / ry)                  # 0 = adelante
    ad = np.cos(a); rc = 0.0690 + 0.004 * ad; zc = 1.566 - 0.032 * ss(-0.35, 1.0, ad)          # aro del cuello
    F = np.c_[cx + rc * np.sin(a), cy + 0.004 - rc * np.cos(a), zc]
    # cada hilo sale siguiendo la tela que ya había y llega al aro con la caída del trapecio
    d = F - L; lar = np.linalg.norm(d, axis=1)[:, None]; t0 = d - N * (d * N).sum(1)[:, None]; t0 *= lar / np.linalg.norm(t0, axis=1)[:, None]
    t1 = np.c_[-np.sin(a), np.cos(a), 0.30 + 0.9 * ss(0.2, 1.0, ad) + 0.7 * ss(-0.2, -1.0, ad)]; t1 *= lar / np.linalg.norm(t1, axis=1)[:, None]
    X = [L]; nf = 6
    for h in np.linspace(0, 1, nf)[1:]:
        X.append((2 * h ** 3 - 3 * h ** 2 + 1) * L + (h ** 3 - 2 * h ** 2 + h) * t0 + (3 * h ** 2 - 2 * h ** 3) * F + (h ** 3 - h ** 2) * t1)
    X = np.array(X); X[1:, :, :] = np.array([gaussian_filter1d(x, 1.2, axis=0, mode='wrap') for x in X[1:]])
    n0, n1 = len(V), X.shape[1]; V = np.concatenate([V, X[1:].reshape(-1, 3)])
    fil = np.concatenate([l[None], n0 + np.arange((nf - 1) * n1).reshape(nf - 1, n1)]); T = tubo(fil)
    T = mirar_a(V, T, np.tile([0, 0, 1.0], (len(V), 1)))

    m = dict(V=V, W=np.concatenate([m['W'], pesos_cerca(m, s, X[1:].reshape(-1, 3))]), T=np.concatenate([m['T'], T]), P=np.concatenate([m['P'], np.full(len(T), PZ['camiseta'])]),
             U=np.concatenate([m['U'], np.zeros((len(T), 3, 2))]))
    # canalé: un perfil redondeado que da la vuelta por el aro
    NA = 56; a = np.linspace(0, 2 * np.pi, NA, endpoint=False); o = np.argsort(np.arctan2(X[-1][:, 0] - cx, -(X[-1][:, 1] - cy - 0.004)))
    b = np.arctan2(X[-1][o, 0] - cx, -(X[-1][o, 1] - cy - 0.004)); aa = (a + np.pi) % (2 * np.pi) - np.pi
    B_ = np.stack([np.interp(aa, b, X[-1][o, k], period=2 * np.pi) for k in range(3)], 1)
    B_ = gaussian_filter1d(B_, 1.5, axis=0, mode='wrap')
    R = np.c_[np.sin(a), -np.cos(a), 0 * a]
    C, Tc = cinta(B_, R, np.array([0, 0, 1.0]), [(0.0060, -0.0060), (0.0068, 0.0010), (0.0045, 0.0080), (0.0010, 0.0125), (-0.0030, 0.0120), (-0.0050, 0.0040)])
    return unir(m, dict(V=C, T=Tc, P=np.full(len(Tc), PZ['dobladillos']), W=pesos_cerca(m, m['P'] == PZ['camiseta'], C), U=np.zeros((len(Tc), 3, 2))))


def hombros(m):
    # Brazo de arriba nuevo. La malla vieja lo traía cortado en zigzag bajo la manga y sin hombro: se corta parejo por un
    # plano y desde ese borde se teje el deltoide (pieza 'hombros', para las musculosas), por dentro de la manga.
    for s, l in ((1, 'L'), (-1, 'R')):
        a, e = HL['UpperArm.' + l], HL['LowerArm.' + l]; eje = (e - a) / np.linalg.norm(e - a); lar = np.linalg.norm(e - a)
        u = np.array([s * 1.0, 0, 0]); u -= eje * (u @ eje); u /= np.linalg.norm(u); w = np.cross(eje, u)
        TC = 0.200                                                     # corte: distancia desde el hombro a lo largo del hueso
        lado = lambda X: (X[:, 0] * s > 0.12) & (X[:, 2] > 1.0)
        f = np.where(lado(m['V']), (m['V'] - a) @ eje - TC, 1.0)
        m = cortar(m, f, m['P'] == PZ['brazos'])
        f = np.where(lado(m['V']), (m['V'] - a) @ eje - TC, 1.0)
        m = recortar(m, ~((m['P'] == PZ['brazos']) & (f[m['T']].mean(1) < 0)))
        V = m['V']; br = m['P'] == PZ['brazos']
        lz = [x for x in lazos(m['T'][br]) if len(x) > 8 and np.abs((V[x] - a) @ eje - TC).max() < 1e-4 and V[x[0], 0] * s > 0]
        lz = lz[0]; L = V[lz]; g = np.arctan2((L - a) @ w, (L - a) @ u)
        tela = bvh(V, m['T'][np.isin(m['P'], [PZ['mangas'], PZ['camiseta']])])
        NF = 11; t = np.linspace(TC, -0.075, NF); R = np.zeros((NF, len(lz)))
        D = np.cos(g)[:, None] * u + np.sin(g)[:, None] * w
        r0 = np.linalg.norm(L - a - eje * TC, axis=1); R[0] = r0
        O, DD = [], []
        for i in range(1, NF):
            # de la mitad del hombro para arriba los rayos se abren como un gajo de esfera
            k = max(0.0, -t[i] + 0.02) / 0.095; an = 1.25 * k; oo = a + eje * max(t[i], 0.02); d = D * np.cos(an) - eje * np.sin(an)
            O.append(np.broadcast_to(oo, d.shape)); DD.append(d)
            for j in range(len(lz)):
                q = tela.ray_cast(Vector(oo), Vector(d[j]), 0.2)[3]
                R[i, j] = (q - 0.0055) if q else np.nan
        # donde no hay tela (la boca de la manga, por adentro) se completa con lo de al lado
        for i in range(1, NF):
            x = R[i]; ok = ~np.isnan(x) & (x < 0.112)
            R[i] = np.interp(np.arange(len(x)), np.where(ok)[0], x[ok], period=len(x)) if ok.sum() > 3 else R[i - 1]
        k = ss(0.0, 0.42, np.arange(NF) / (NF - 1))[:, None]; tope = r0 * 1.0
        R = R * k + (r0 * (1 + 0.10 * np.arange(NF) / NF)[:, None]) * (1 - k); R[1:] = np.minimum(R[1:], 0.092)
        S = np.concatenate([np.repeat(R[:1], 4, 0), R]); S = gaussian_filter1d(gaussian_filter1d(S, 1.3, axis=0, mode='nearest'), 1.6, axis=1, mode='wrap')[4:]
        k = ss(0, 3, np.arange(NF))[:, None]; R = R * (1 - k) + S * k; R[0] = r0
        X = np.array([O[i] + DD[i] * R[i + 1][:, None] for i in range(NF - 1)])
        n0, n1 = len(V), len(lz); fil = np.concatenate([lz[None], n0 + np.arange((NF - 1) * n1).reshape(NF - 1, n1)])
        V = np.concatenate([V, X.reshape(-1, 3)]); T = mirar_a(V, tubo(fil), V - (a + eje * 0.05))
        W = pesos_cerca(m, br | (m['P'] == PZ['mangas']), X.reshape(-1, 3), 10)
        m = dict(V=V, W=np.concatenate([m['W'], W]), T=np.concatenate([m['T'], T]), P=np.concatenate([m['P'], np.where(np.arange(len(T)) // (2 * n1) < 3, PZ['brazo_alto'], PZ['hombros'])   # los tres anillos de abajo quedan bajo el ruedo de la manga corta
]), U=np.concatenate([m['U'], np.zeros((len(T), 3, 2))]))
    return m


def cortar(m, f, cuales):
    # corta los triángulos 'cuales' por donde el campo por vértice f vale 0
    T, U = m['T'], m['U']; V, W = [m['V']], [m['W']]; n = len(m['V']); nuevo = {}
    T2, P2, U2, saca = [], [], [], np.zeros(len(T), bool)

    def medio(a, b):
        nonlocal n
        k = (min(a, b), max(a, b))
        if k not in nuevo:
            t = f[k[0]] / (f[k[0]] - f[k[1]])
            nuevo[k] = (n, t); n += 1
            V.append((m['V'][k[0]] * (1 - t) + m['V'][k[1]] * t)[None]); W.append((m['W'][k[0]] * (1 - t) + m['W'][k[1]] * t)[None])
        i, t = nuevo[k]
        return i, t if a == k[0] else 1 - t
    for i in np.where(cuales)[0]:
        s = f[T[i]] > 0
        if s.all() or not s.any():
            continue
        o = next(j for j in range(3) if s[j] != s[(j + 1) % 3] and s[j] != s[(j + 2) % 3])      # el que quedó solo
        a, b, c = T[i][o], T[i][(o + 1) % 3], T[i][(o + 2) % 3]; ua, ub, uc = U[i][o], U[i][(o + 1) % 3], U[i][(o + 2) % 3]
        (x, tx), (y, ty) = medio(a, b), medio(a, c); ux, uy = ua + (ub - ua) * tx, ua + (uc - ua) * ty
        T2 += [(a, x, y), (x, b, c), (x, c, y)]; U2 += [(ua, ux, uy), (ux, ub, uc), (ux, uc, uy)]; P2 += [m['P'][i]] * 3; saca[i] = True
    return dict(V=np.concatenate(V), W=np.concatenate(W), T=np.concatenate([T[~saca], np.array(T2)]), P=np.concatenate([m['P'][~saca], P2]), U=np.concatenate([U[~saca], np.array(U2)]))


def W_hueso(m, prefijo):
    return m['W'][:, [i for h, i in IH.items() if h.startswith(prefijo)]].sum(1)


# ---------------------------------------------------------------------------------------------------------------- mirar
def a_blender(m, nombre='Previa', imagen=None, pal=None):
    # la malla como objeto con piel, para mirarla con las poses del juego
    viejo = bpy.data.objects.get(nombre)
    if viejo:
        bpy.data.objects.remove(viejo, do_unlink=True)
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(m['V'].tolist(), [], m['T'].tolist())
    me.polygons.foreach_set('use_smooth', np.ones(len(m['T']), bool))
    N = m['NE'] if m.get('NE') is not None else normales_esquina(m['V'], m['T'])
    mats = {}
    for p in np.unique(m['P']):
        mt = bpy.data.materials.new('p%d' % p)
        rng = np.random.default_rng(p + 5)
        mt.diffuse_color = (*(pal[p] if pal and p in pal else rng.uniform(0.25, 0.9, 3)), 1)
        if imagen:
            mt.use_nodes = True
            nt = mt.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = imagen; nt.nodes.active = t
        me.materials.append(mt); mats[p] = len(me.materials) - 1
    me.polygons.foreach_set('material_index', np.array([mats[p] for p in m['P']]))
    if m.get('U') is not None:
        ul = me.uv_layers.new(name='UVMap'); uu = m['U'].reshape(-1, 2).copy(); uu[:, 1] = 1 - uu[:, 1]
        ul.data.foreach_set('uv', uu.ravel())
    me.normals_split_custom_set(N.reshape(-1, 3).tolist())
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    gs = [ob.vertex_groups.new(name=h) for h in HUESOS]
    I, J = np.nonzero(m['W'] > 1e-4)
    for i, j in zip(I.tolist(), J.tolist()):
        gs[j].add([i], float(m['W'][i, j]), 'REPLACE')
    colgar_piel(ob)
    malla.hide_render = True
    return ob


def reposo():
    arm.animation_data_create(); arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()


def fotos(ruta, vistas, centro=(0, 0, 0.92), escala=2.1, tam=512, textura=False, pose=None, cav=True):
    # vistas: nombres de VISTAS, direcciones, o (direccion, centro, escala)
    if pose:
        poner_cuadro(*pose)
    else:
        reposo()
    sc, cam = _escena_vista(tam, escala)
    sc.display.shading.color_type = 'TEXTURE' if textura else 'MATERIAL'
    sc.display.shading.show_cavity = cav
    bpy.data.objects['_PisoVista'].hide_render = True
    ims = []
    for v in vistas:
        c, e = centro, escala
        if isinstance(v, tuple) and len(v) == 3 and hasattr(v[1], '__len__'):
            v, c, e = v
        dv = Vector(VISTAS[v] if isinstance(v, str) else v).normalized()
        cam.data.ortho_scale = e
        cam.matrix_world = Matrix.Translation(Vector(c) + dv * 5) @ dv.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        sc.render.filepath = SALIDA + '/_f.png'
        with _callar():
            bpy.ops.render.render(write_still=True)
        im = Image.open(sc.render.filepath).convert('RGBA'); f = Image.new('RGB', im.size, (188, 200, 214)); f.paste(im, (0, 0), im)
        ims.append(f)
    h = Image.new('RGB', (tam * len(ims), tam))
    for i, f in enumerate(ims):
        h.paste(f, (i * tam, 0))
    h.save(ruta)
    return ruta




# ---------------------------------------------------------------------------------------------------------------- cuerpos
# Proporciones de cada cuerpo sobre la misma malla y el mismo esqueleto: solo se mueven vértices en reposo.
#  torso: (altura, escala a lo ancho, escala de fondo) alrededor del eje de la columna
#  hueso: escala del radio alrededor de cada hueso; cabeza, manos, botas: escala desde su articulación
#  bultos: (centro con x en espejo, radios, desplazamiento)
CUERPOS = {
    'm': dict(torso=[(0.75, 1, 1), (0.98, 0.97, 0.98), (1.08, 0.925, 0.95), (1.18, 0.955, 0.98), (1.32, 1.035, 1.03), (1.44, 1.045, 1.03), (1.55, 1.0, 1.0)],
              hueso=dict(UpperArm=1.07, LowerArm=1.13, UpperLeg=1.0, LowerLeg=1.03), manga=0.95, cabeza=1.135, manos=1.13, botas=(1.12, 1.06)),
    'robusto': dict(torso=[(0.75, 1.06, 1.04), (0.98, 1.10, 1.12), (1.08, 1.14, 1.20), (1.18, 1.14, 1.20), (1.32, 1.15, 1.15), (1.44, 1.12, 1.12), (1.55, 1.05, 1.05)],
                    hueso=dict(UpperArm=1.28, LowerArm=1.30, UpperLeg=1.13, LowerLeg=1.10), cabeza=1.115, manos=1.20, botas=(1.20, 1.08),
                    bultos=[((0.150, 0.030, 1.500), (0.075, 0.070, 0.050), (0.010, 0.0, 0.018))]),
    'fino': dict(torso=[(0.75, 0.94, 0.94), (0.98, 0.89, 0.91), (1.08, 0.82, 0.86), (1.18, 0.83, 0.87), (1.32, 0.89, 0.90), (1.44, 0.93, 0.93), (1.55, 0.96, 0.96)],
                 hueso=dict(UpperArm=0.86, LowerArm=0.94, UpperLeg=0.89, LowerLeg=0.90), manga=0.92, cabeza=1.145, manos=1.08, botas=(1.06, 1.04)),
    'f': dict(torso=[(0.75, 0.97, 0.97), (0.90, 0.985, 0.99), (0.98, 0.955, 0.95), (1.09, 0.775, 0.80), (1.18, 0.765, 0.79), (1.30, 0.810, 0.86), (1.42, 0.825, 0.85), (1.55, 0.88, 0.88)],
              hueso=dict(UpperArm=0.76, LowerArm=0.84, UpperLeg=0.945, LowerLeg=0.86), manga=0.86, cabeza=1.155, manos=1.02, botas=(0.95, 1.0),
              bultos=[((0.060, -0.120, 1.292), (0.052, 0.090, 0.055), (0.004, -0.026, 0.0)), ((0.070, 0.130, 0.935), (0.060, 0.080, 0.070), (0.0, 0.014, 0.004)),
                      ((0.215, 0.025, 1.475), (0.065, 0.080, 0.055), (-0.026, 0.0, -0.016))]),
}


def proporciones(m, cual):
    # posiciones nuevas de la malla m para ese cuerpo
    from scipy.interpolate import PchipInterpolator
    q = CUERPOS[cual]; X = m['V']; W = m['W']; D = np.zeros_like(X)
    t = np.array(q['torso']); fx, fy = PchipInterpolator(t[:, 0], t[:, 1]), PchipInterpolator(t[:, 0], t[:, 2])
    z = np.clip(X[:, 2], t[0, 0], t[-1, 0]); wt = sum(W[:, IH[h]] for h in ('Hips', 'Spine', 'Spine1', 'Spine2')) + 0.75 * W_hueso(m, 'Shoulder') + 0.5 * W[:, IH['Neck']]
    D[:, 0] += wt * X[:, 0] * (fx(z) - 1); D[:, 1] += wt * (X[:, 1] - 0.01) * (fy(z) - 1)
    for b in arm.data.bones:
        kr = q['hueso'].get(b.name.split('.')[0])
        if kr is None:
            continue
        a, e = np.array(b.head_local), np.array(b.tail_local); d = e - a
        s = np.clip((X - a) @ d / (d @ d), -0.5, 1.5)
        D += W[:, IH[b.name], None] * (X - (a + s[:, None] * d)) * (kr - 1)
    for c, r, v in q.get('bultos', ()):
        for s in (1, -1):
            D += campana(X, (c[0] * s, c[1], c[2]), r)[:, None] * np.array([v[0] * s, v[1], v[2]]) * (1 - W[:, IH['Head'], None])
    # mangas y hombro más ceñidos al brazo (desde la costura, de a poco)
    if q.get('manga', 1) != 1:
        k = np.zeros(len(X)); k[np.unique(m['T'][np.isin(m['P'], [PZ[p] for p in ('mangas', 'bocamangas', 'hombros')])])] = 1
        i = np.unique(m['T'][np.isin(m['P'], [PZ['mangas_largas']])]); k[i] = ss(1.24, 1.34, X[i, 2])
        for s, l in ((1, 'L'), (-1, 'R')):
            a, e = HL['UpperArm.' + l], HL['LowerArm.' + l]; d = e - a; h = np.clip((X - a) @ d / (d @ d), 0.02, 1.2)
            D += (k * (X[:, 0] * s > 0) * ss(0.0, 0.055, SISA(X)))[:, None] * (X - (a + h[:, None] * d)) * (q['manga'] - 1)
    D += W[:, IH['Head'], None] * (X - HL['Head']) * (q['cabeza'] - 1)
    for l in 'LR':
        w = sum(W[:, i] for h, i in IH.items() if h.endswith('.' + l) and h.startswith(('Hand', 'Index', 'Middle', 'Ring', 'Pinky', 'Thumb')))[:, None]
        D += w * (X - HL['Hand.' + l]) * (q['manos'] - 1)
        w = (W[:, IH['Foot.' + l]] + W[:, IH['Toe.' + l]])[:, None]; piv = HL['Foot.' + l] * [1, 1, 0] + [0, 0, -0.032]
        D += w * (X - piv) * (np.array([q['botas'][0], q['botas'][0], q['botas'][1]]) - 1)
    # el cinturón, un poco por fuera de la cintura del pantalón
    k = np.unique(m['T'][np.isin(m['P'], [PZ['cinturon'], PZ['trabillas'], PZ['hebilla_cinturon']])]); e = m['V'][k][:, :2]; D[k, :2] += e / np.linalg.norm(e, axis=1)[:, None] * 0.0045
    X = X + D
    # la manga siempre por fuera del brazo y del guante
    pb = np.isin(m['P'], [PZ['brazos'], PZ['brazo_alto'], PZ['guantes']]); cx = m['V'][m['T']].mean(1)[:, 0]
    larga = np.zeros(len(X), bool); larga[np.unique(m['T'][np.isin(m['P'], [PZ['mangas_largas'], PZ['punos']])])] = True
    i = np.unique(m['T'][np.isin(m['P'], [PZ[p] for p in ('mangas', 'bocamangas', 'mangas_largas', 'punos')])]); i = i[SISA(m['V'][i]) > 0.012]
    for s, l in ((1, 'L'), (-1, 'R')):
        br = bvh(X, m['T'][pb & (cx * s > 0)]); a, e, w = HL['UpperArm.' + l], HL['LowerArm.' + l], HL['Hand.' + l]; d1, d2 = (e - a) / np.linalg.norm(e - a), (w - e) / np.linalg.norm(w - e)
        for k in i[X[i, 0] * s > 0]:
            u = (X[k] - e) @ (d1 + d2); o, d = (a, d1) if u < 0 else (e, d2)
            o = o + d * ((X[k] - o) @ d); v = X[k] - o; r = np.linalg.norm(v); v = v / r; h = br.ray_cast(Vector(o + v * 0.13), Vector(-v), 0.13)[3]
            falta = (0.0060 if larga[k] else 0.0045) if h else 0
            if h and r < 0.13 - h + falta:
                X[k] = o + v * (0.13 - h + falta)
    return X


def bufanda_nueva(m0):
    # Tela enrollada al cuello: dos vueltas gordas con pliegues en espiral que caen adelante, un nudo y una punta corta sobre
    # el pecho. Es una sola superficie cerrada (sin bordes rotos). S = (pliegue, 0): el atlas pinta con eso los valles.
    NA, th = 40, np.linspace(-np.pi, np.pi, 41)[:-1]; ad = np.abs(np.degrees(th)); f = lambda *p: np.interp(ad, *zip(*p))
    R1, Z1, A1 = f((0, .098), (40, .092), (90, .088), (180, .086)), f((0, 1.560), (45, 1.584), (90, 1.612), (180, 1.612)), f((0, .025), (90, .022), (180, .022))
    R2, Z2, A2 = f((0, .126), (40, .116), (90, .108), (180, .101)), f((0, 1.505), (30, 1.530), (60, 1.572), (90, 1.592), (180, 1.578)), f((0, .036), (50, .030), (90, .022), (180, .025))
    k = np.ones(5) / 5
    R1, Z1, A1, R2, Z2, A2 = (np.convolve(np.r_[a[-2:], a, a[:2]], k, 'valid') for a in (R1, Z1, A1, R2, Z2, A2))
    an = [(1, x) for x in np.radians([215, 170, 125, 80, 35, -5])] + [(2, x) for x in np.radians([70, 40, 8, -28, -70, -115])]
    fila, pl = [], []
    for i, (cual, a) in enumerate(an):
        R, Z, A = (R1, Z1, A1) if cual == 1 else (R2, Z2, A2)
        # el pliegue da la vuelta corriéndose de a poco hacia abajo: lomos redondos y valles cortos
        g = np.abs(np.sin(a * 1.5 + th * (1.0 if cual == 1 else -1.5) + 0.5 * np.sin(2 * th + cual))) ** 0.7
        r = A * (0.86 + 0.17 * g + 0.05 * np.sin(3 * th + 2 * cual) * np.cos(a))
        rr, zz = R + np.cos(a) * r, Z + np.sin(a) * r
        fila.append(np.stack([np.sin(th) * rr, 0.004 - np.cos(th) * rr * 1.03, zz], 1)); pl.append(np.full(NA, i + 0.0) + th * 0)
    V = np.concatenate(fila); T = tubo(np.arange(len(V)).reshape(len(fila), NA))
    # la vuelta de arriba y la de abajo se tocan en el valle; hacia afuera, según de qué rollo es cada anillo
    ce = np.concatenate([np.stack([np.sin(th) * R, 0.004 - np.cos(th) * R * 1.03, Z], 1) for R, Z in [(R1, Z1) if c == 1 else (R2, Z2) for c, _ in an]])
    T = mirar_a(V, T, V - ce); partes = [rigida(V, T, 'bufanda', 'Neck')]
    # nudo y punta: la tela que sale del nudo se apoya en lo que haya debajo (remera, chaleco)
    pecho = bvh(m0['V'], m0['T'][np.isin(m0['P'], [PZ[x] for x in ('camiseta', 'chaleco', 'ribete')])])
    n = 12; t = 2 * np.pi * np.arange(n) / n; c = np.array([0.022, -0.158, 1.482]); filas = []
    for u, s_ in ((-0.98, .30), (-0.55, .86), (0.0, 1.0), (0.55, .84), (0.98, .30)):
        g = 1 + 0.10 * np.cos(4 * t + u * 2); filas.append(c + np.stack([u * 0.027 + 0.004 * np.sin(t), -np.cos(t) * 0.0165 * s_ * g, np.sin(t) * 0.024 * s_ * g + u * 0.008], 1))
    K = np.concatenate(filas + [filas[0].mean(0)[None], filas[-1].mean(0)[None]]); q0, q1 = n * 5, n * 5 + 1
    TK = np.concatenate([tubo(np.arange(n * 5).reshape(5, n)), [(q0, (j + 1) % n, j) for j in range(n)], [(q1, n * 4 + j, n * 4 + (j + 1) % n) for j in range(n)]])
    for a_, b_ in ((0, len(TK) - 2 * n), (len(TK) - 2 * n, len(TK) - n), (len(TK) - n, len(TK))):
        TK[a_:b_] = mirar_a(K, TK[a_:b_], K - c)
    partes.append(rigida(K, TK, 'bufanda', 'Neck'))
    for x0, x1, z1, w1, sal in ((0.030, 0.052, 1.372, 0.029, 0.013), (0.012, 0.004, 1.402, 0.024, 0.009)):
        NF, us = 7, np.linspace(-1, 1, 7); G = []
        for i in range(NF):
            v = i / (NF - 1); w = 0.012 + (w1 - 0.012) * ss(0, 0.8, v); cx, cz = x0 + (x1 - x0) * v, 1.482 + (z1 - 1.482) * v
            X = cx + us * w; Z = cz - 0.010 * us * v; y = []
            for x, z in zip(X, Z):
                h = pecho.ray_cast(Vector((x, -0.4, z)), Vector((0, 1, 0)))[0]; y.append(h.y if h else -0.14)
            y = np.array(y); y = np.minimum(y, np.convolve(np.r_[y[0], y, y[-1]], [.3, .4, .3], 'valid')); y = np.minimum(y, y.mean() + 0.004) - sal + 0.0045 * np.cos(us * 7.5 + v) * (0.5 + 0.5 * v)
            y = y * ss(0, 0.45, v) + (1 - ss(0, 0.45, v)) * np.minimum(y, -0.160)
            G.append(np.stack([X, y, Z], 1))
        G = np.array(G); D = G + [0, 0.0055, 0]; o = np.concatenate([G.reshape(-1, 3), D.reshape(-1, 3)]); m_ = NF * 7; TT = []
        for i in range(NF - 1):
            for j in range(6):
                a = i * 7 + j; TT += [(a, a + 1, a + 8), (a, a + 8, a + 7)]
        bo = [*range(0, 7), *[i * 7 + 6 for i in range(1, NF)], *[(NF - 1) * 7 + j for j in range(5, -1, -1)], *[i * 7 for i in range(NF - 2, 0, -1)]]
        TT = mirar_a(o, np.array(TT), np.tile([0, -1.0, 0], (len(o), 1)))
        TB = np.array([t_ for a, b in zip(bo, bo[1:] + bo[:1]) for t_ in ((a, b, b + m_), (a, b + m_, a + m_))]); TB = mirar_a(o, TB, o - o.mean(0))
        partes.append(rigida(o, np.concatenate([TT, TB]), 'bufanda', 'Neck'))
    r = unir(*partes); vieja = np.isin(m0['P'], [PZ['bufanda']])
    r['W'] = pesos_cerca(m0, vieja, r['V'], 12); r['W'] = suavizar(r['V'], r['T'], 1.0, 4, 0.5, r['W']); i = np.argsort(r['W'], 1)[:, :-4]; np.put_along_axis(r['W'], i, 0, 1); r['W'] /= r['W'].sum(1, keepdims=True)
    r['S'] = np.zeros((len(r['V']), 4))
    return r


def armar(m0, cual):
    # cuerpo entero ('m' o 'f') sin agrandar: ropa y brazos comunes + cabeza + rapado + peinados
    comun = recortar(m0, ~np.isin(m0['P'], [PZ['cara'], PZ['pelo_jopo'], PZ['bufanda'], PZ['correa_antiparras']]))
    i = np.unique(comun['T'][np.isin(comun['P'], [PZ['antiparras'], PZ['lentes']])]); comun['V'][i] += [0, 0.009, -0.004]      # apoyadas en el pelo nuevo
    s = comun['P'] == PZ['ribete']; i = np.unique(comun['T'][s]); comun['V'][i] += normales_vertice(comun['V'], comun['T'][s])[i] * 0.0025      # el ribete, más gordo: con menos triángulos el chaleco lo atravesaba
    comun = unir(comun, bufanda_nueva(m0))
    q = ROSTROS[cual]
    ps = [comun, cabeza(m0, cual), pelo_rapado(q, cual == 'f'), correa_nueva(q), *[f(q) for f in PEINADOS[cual]]]
    S = [np.zeros((len(p['V']), 4)) for p in ps]
    for s, p in zip(S, ps):
        if 'S' in p:
            s[:, :p['S'].shape[1]] = p['S']
    r = unir(*ps); r['S'] = np.concatenate(S); r['V0'] = r['V'].copy()
    for k in ('ORE', 'PAR'):
        r[k] = np.concatenate([p[k] if k in p else np.zeros(len(p['V'])) for p in ps])
    r['comun'] = np.arange(len(r['T'])) < len(comun['T'])
    return r


def atlas(ma, mu):
    # UV y texturas de los dos cuerpos en una sola hoja. La ropa y los brazos son la misma malla: comparten isla.
    nc = int(ma['comun'].sum()); assert nc == int(mu['comun'].sum()) and (ma['T'][:nc] == mu['T'][:nc]).all()
    solo = recortar({k: mu[k] for k in ('V', 'T', 'P', 'W', 'U', 'ORE')}, ~mu['comun'])
    # la malla se corta por las mismas aristas en los dos: la UV va por esquina
    Um, Us = abrir_uv([ma, solo])
    ma['U'] = Um; mu['U'] = np.concatenate([Um[:nc], Us])
    preparar(ma); preparar(mu)
    return hornear([(ma, np.ones(len(ma['T']), bool), 'm'), (mu, ~mu['comun'], 'f')])


def repartir(m):
    # lo último antes de exportar: separa en piezas propias lo que puede quedar tapado, para poder esconderlo y que no asome
    # al moverse. El brazo desde la muñeca para arriba pasa a 'brazo_alto' (lo tapan las mangas largas) y la remera deja en
    # 'camiseta' solo lo que se ve por la abertura de una campera; el resto es 'camiseta_atras'.
    c = m['V0'][m['T']].mean(1); P = m['P'].copy(); x, y, z = np.abs(c[:, 0]), c[:, 1], c[:, 2]
    P[(P == PZ['brazos']) & (z > 1.022)] = PZ['brazo_alto']
    seve = ((y < 0) & (x < 0.050 + 0.040 * ss(1.10, 1.50, z))) | ((z > 1.44) & (np.hypot(x / 0.118, (y - 0.004) / 0.104) < 1))
    P[(P == PZ['camiseta']) & ~seve] = PZ['camiseta_atras']
    return dict(m, P=P)


def guardar(ma, mu, tex, dir_):
    # deja en dir_ lo que necesita cuerpo_glb.mjs
    os.makedirs(dir_, exist_ok=True)
    for n, a in zip(('color', 'normal', 'orm'), tex):
        Image.fromarray(a).save(dir_ + '/%s.png' % n)
    base_ = None
    for cual, m in (('m', ma), ('robusto', ma), ('fino', ma), ('f', mu)):
        V = proporciones(m, cual)
        if cual == 'f':                        # la cadera más ancha empuja el pantalón contra el cinturón: se lo separa un poco
            i = np.unique(m['T'][np.isin(m['P'], [PZ[x] for x in ('cinturon', 'trabillas', 'hebilla_cinturon')])]); i = i[V[i, 2] > 0.90]
            V[i, :2] += V[i, :2] / np.linalg.norm(V[i, :2], axis=1)[:, None] * (0.0022 + 0.0030 * ss(-0.02, 0.06, V[i, 1]))[:, None]
        N = normales_pieza(m, V); m = repartir(m)
        if cual in ('m', 'f'):
            c, ini = compactar(dict(m, V=V, NE=N, PAR=m['PAR'] * CUERPOS[cual]['cabeza']), ini=True); base_ = ini
        else:                                  # mismos vértices que el 'm': se toma la esquina que representa a cada uno
            p, n = V[m['T'].ravel()[base_]], N.reshape(-1, 3)[base_]
            c = dict(pos=np.stack([p[:, 0], p[:, 2] + 0.032, -p[:, 1]], 1).astype('<f4'), nor=np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1).astype('<f4'))
        guardar_malla(dir_ + '/cuerpo_' + cual, c, HUESOS)
        print(cual, 'vértices', len(c['pos']), 'altura', round(float(c['pos'][:, 1].max()), 3), 'piso', round(float(c['pos'][:, 1].min()), 4))
