# Atlas nuevo del héroe: UV (xatlas) y pintura en 3D de color, normales y ORM. Lo usa heroe_cuerpo.py.
#
# Nada se copia de la textura vieja. Cada texel sabe en qué punto del cuerpo está (en reposo, sin agrandar) y a qué pieza
# pertenece, y se pinta con funciones de ese punto: no hay costuras a la vista ni pecas de otras prendas en los bordes.
#
# La ropa se guarda en GRIS CLARO (sombras, vetas, costuras): el color lo pone el juego multiplicando por pieza
# (aspecto.js, colores por defecto en piezas.js). La piel, los labios y los ojos se guardan con su color.

LADO = 2048
# cuánto detalle le toca a cada pieza (escala de la isla)
TAMANO = dict(cara=1.9, ojos=2.2, iris=4.5, cejas=1.6, pestanas=0.7, brillo_ojos=0.6, rapado=0.75, hombros=0.8, manos=1.15, brazos=0.95, camiseta=0.72, mangas=0.80, mangas_largas=0.72, panuelo=0.85,
              chaleco=1.05, pantalon=0.86, suelas=0.55, botas=0.95, trabillas=0.7, cordones=0.6, correas_rodilla=0.75, correas_pierna=0.75, hebillas=1.0, arnes=0.95, funda=0.85,
              lentes=1.0, antiparras=1.1, coletero=0.5, coletero_trenza=0.5)
TAM_PELO = 0.62


def _lscm(V, F):
    # aplana un parche (V, F) conservando los ángulos; devuelve UV en metros o None si se pliega
    n, m = len(V), len(F); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    e1 = b - a; l1 = np.linalg.norm(e1, axis=1) + 1e-12; X = e1 / l1[:, None]
    N = np.cross(e1, c - a); ar = np.linalg.norm(N, axis=1); Y = np.cross(N / (ar[:, None] + 1e-15), X)
    if (ar < 1e-14).any():
        ar = np.maximum(ar, 1e-14)
    x2, y2 = ((c - a) * X).sum(1), ((c - a) * Y).sum(1); k = 1 / np.sqrt(ar)
    W = np.stack([(x2 - l1) + 1j * y2, -x2 - 1j * y2, l1 + 0j], 1) * k[:, None]
    r = np.repeat(np.arange(m), 3); q = F.ravel()
    M = sp.coo_matrix((W.ravel(), (r, q)), shape=(m, n)).tocsc()
    # dos vértices fijos, lejanos entre sí
    d = V - V.mean(0); p0 = int(np.argmax((d ** 2).sum(1))); p1 = int(np.argmax(((V - V[p0]) ** 2).sum(1)))
    lib = np.setdiff1d(np.arange(n), [p0, p1]); u = np.zeros(n, complex); u[p1] = np.linalg.norm(V[p1] - V[p0])
    bb = -(M[:, [p1]] @ u[[p1]])
    A = sp.bmat([[M[:, lib].real, -M[:, lib].imag], [M[:, lib].imag, M[:, lib].real]]).tocsc()
    s = spl.spsolve((A.T @ A + 1e-12 * sp.eye(A.shape[1])).tocsc(), A.T @ np.r_[bb.real, bb.imag])
    u[lib] = s[:len(lib)] + 1j * s[len(lib):]; U = np.stack([u.real, u.imag], 1)
    e, f = U[F[:, 1]] - U[F[:, 0]], U[F[:, 2]] - U[F[:, 0]]; det = e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]
    if not np.isfinite(det).all() or (det < 0).sum() > (det > 0).sum():
        U[:, 0] *= -1; det = -det
    if not np.isfinite(det).all() or (det <= 0).mean() > 0.004:
        return None
    esc = np.sqrt(ar.sum() / np.abs(det).sum()); rel = det * esc * esc / ar
    if np.percentile(rel, 3) < 0.10 or np.percentile(rel, 97) > 5:
        return None
    return U * esc


def _parejo(V, F, U, veces=25):
    # emparejar un parche ya aplanado: local-global ("lo más rígido posible"). El LSCM solo cuida los ángulos y a la nariz y a
    # los ojos les dejaba la mitad de los texeles que a la mandíbula. Si se pliega algo, queda como estaba.
    n = len(V); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; e1 = b - a; l1 = np.linalg.norm(e1, axis=1) + 1e-12; X = e1 / l1[:, None]
    N = np.cross(e1, c - a); ar = np.linalg.norm(N, axis=1) + 1e-14; Y = np.cross(N / ar[:, None], X); x2, y2 = ((c - a) * X).sum(1), ((c - a) * Y).sum(1)
    P = np.stack([np.zeros(len(F), complex), l1 + 0j, x2 + 1j * y2], 1); z = U[:, 0] + 1j * U[:, 1]
    E = [(0, 1, 2), (1, 2, 0), (2, 0, 1)]; I, J, W, D = [], [], [], []
    for i, j, k in E:                                       # peso cotangente de cada lado (nunca negativo)
        u, v = P[:, i] - P[:, k], P[:, j] - P[:, k]; W.append(np.maximum((u * v.conj()).real / ar, 0.05)); I.append(F[:, i]); J.append(F[:, j]); D.append(P[:, i] - P[:, j])
    I, J, W, D = map(np.concatenate, (I, J, W, D)); m = len(F)
    L = sp.coo_matrix((np.r_[W, W, -W, -W], (np.r_[I, J, I, J], np.r_[I, J, J, I])), shape=(n, n)).tocsc() + 1e-9 * sp.eye(n); r = spl.factorized(L.tocsc())
    for _ in range(veces):
        g = (W * (z[I] - z[J]) * D.conj()).reshape(3, m).sum(0); g = np.tile(g / (np.abs(g) + 1e-15), 3)       # giro que mejor calza en cada cara
        t = W * D * g; q = np.zeros(n, complex); np.add.at(q, I, t); np.add.at(q, J, -t); z = r(q.real) + 1j * r(q.imag)
    R = np.stack([z.real, z.imag], 1); e, f = R[F[:, 1]] - R[F[:, 0]], R[F[:, 2]] - R[F[:, 0]]; det = e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]
    print('emparejada: caras dadas vuelta', int((det <= 0).sum()), 'escala', np.round(np.sqrt(np.percentile(np.maximum(det, 0) / ar, [3, 50, 97])), 2))
    return R if (det <= 0).mean() <= 0.004 else U


def _disco(F):
    # el parche tiene un solo borde (característica de Euler 1)
    e = np.unique(np.sort(F[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), axis=1), axis=0)
    return len(np.unique(F)) - len(e) + len(F) == 1


def _juntar(V, F, lab, uv0, entera=None):
    # une las islas chicas que deja xatlas con su vecina de borde más largo mientras el parche se pueda aplanar bien
    N = normales_cara(V, F, False); lab = lab.copy()
    e = np.sort(F[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), axis=1); cl = e[:, 0] * len(V) + e[:, 1]; o = np.argsort(cl, kind='stable'); c = np.repeat(np.arange(len(F)), 3)
    ig = np.where(cl[o][1:] == cl[o][:-1])[0]; pa = np.stack([c[o][ig], c[o][ig + 1]], 1); la = np.linalg.norm(V[e[o][ig][:, 0]] - V[e[o][ig][:, 1]], axis=1)
    UV = {}; no = set()
    if entera is not None and entera.any():       # estas caras van sí o sí en una sola isla (la cara: que no la cruce ninguna costura)
        s = np.where(entera)[0]; u, inv = np.unique(F[s], return_inverse=True); f = inv.reshape(-1, 3); r = _lscm(V[u], f)
        print('isla de la cara', len(s), 'caras', 'NO se pudo' if r is None else 'ok')
        if r is not None:
            k = lab.max() + 1; lab[s] = k; r = _parejo(V[u], f, r); UV[k] = (s, r[f])
            # lo que quedó suelto de cada isla partida pasa a ser una isla aparte
            for j in np.unique(lab):
                q = np.where(lab == j)[0]
                if j != k and len(q):
                    g = sp.csgraph.connected_components(vecinos(np.unique(F[q], return_inverse=True)[1].reshape(-1, 3), len(np.unique(F[q]))))[1][np.unique(F[q], return_inverse=True)[1].reshape(-1, 3)[:, 0]]
                    lab[q[g > 0]] = lab.max() + g[g > 0]

    def aplanar(s):
        u, inv = np.unique(F[s], return_inverse=True); f = inv.reshape(-1, 3)
        if not _disco(f):
            return None
        r = _lscm(V[u], f)
        return None if r is None else r[f]
    while True:
        cu = np.bincount(lab, minlength=lab.max() + 1); L = lab[pa]; dif = L[:, 0] != L[:, 1]
        if not dif.any():
            break
        w = collections.defaultdict(float)
        for (i, j), l in zip(np.sort(L[dif], axis=1).tolist(), la[dif].tolist()):
            w[i, j] += l
        hecho = False
        for (i, j), l in sorted(w.items(), key=lambda t: (min(cu[t[0][0]], cu[t[0][1]]), -t[1])):
            if min(cu[i], cu[j]) > 0.5 * len(F) or (i, j, cu[i], cu[j]) in no:
                continue
            s = np.where((lab == i) | (lab == j))[0]; n = N[s].sum(0); n /= np.linalg.norm(n) + 1e-15; fn = N[s] / (np.linalg.norm(N[s], axis=1)[:, None] + 1e-15)
            pr = l / (np.sqrt(np.linalg.norm(N[s], axis=1).sum()) + 1e-9)
            u = aplanar(s) if np.percentile(fn @ n, 2) > -0.25 and (pr > 0.10 or min(cu[i], cu[j]) < 30) else None
            if u is None:
                no.add((i, j, cu[i], cu[j])); continue
            lab[s] = i; UV = {k: v for k, v in UV.items() if k not in (i, j)}; UV[i] = (s, u); hecho = True
            break
        if not hecho:
            break
    out = uv0.copy()
    for k in np.unique(lab):
        s = np.where(lab == k)[0]
        if k in UV:
            out[UV[k][0]] = UV[k][1]
        else:                                         # isla original de xatlas: se lleva a metros
            ar = np.linalg.norm(N[s], axis=1).sum(); e1, e2 = uv0[s, 1] - uv0[s, 0], uv0[s, 2] - uv0[s, 0]; au = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum()
            out[s] = uv0[s] * np.sqrt(ar / max(au, 1e-15))
    return lab, out


def abrir_uv(ms):
    # ms: mallas; devuelve la UV (m,3,2) de cada una en un solo atlas (v hacia abajo, como glTF). xatlas propone los
    # cortes, _juntar une los retazos y xatlas acomoda las islas en la hoja.
    import xatlas
    nom = {v: k for k, v in PZ.items()}; tam = {}; ref = []; islas = 0
    for k, m in enumerate(ms):
        for p in np.unique(m['P']):
            s = np.where(m['P'] == p)[0]; e = TAMANO.get(nom[p], TAM_PELO if nom[p].startswith(('pelo_', 'barba')) else 1.0)
            u, inv = np.unique(m['T'][s], return_inverse=True); F = inv.reshape(-1, 3); V = m['V'][u]
            at = xatlas.Atlas(); at.add_mesh(V.astype(np.float32), F.astype(np.uint32), normales_vertice(V, F).astype(np.float32))
            co = xatlas.ChartOptions(); co.max_cost = 16.0; co.max_iterations = 4; co.normal_deviation_weight = 0.9; co.roundness_weight = 0.01; co.straightness_weight = 2.0; co.normal_seam_weight = 0.4
            at.generate(co, xatlas.PackOptions()); vm, idx, uv = at.get_mesh(0)
            lab = sp.csgraph.connected_components(vecinos(idx.astype(int), len(vm)))[1][idx[:, 0].astype(int)]; lab = np.unique(lab, return_inverse=True)[1]
            ent = None
            if nom[p] == 'cara':
                # lo más atrás que se pueda aplanar: si la costura queda delante de la oreja, se ve
                c = V[F].mean(1); nz = normales_cara(V, F)[:, 2]
                for y0 in (-0.004, -0.014, -0.022, -0.030, -0.038, -0.048):
                    ent = (c[:, 1] < y0) & (c[:, 2] > 1.612) & ((nz > -0.30) | (c[:, 2] > 1.645)) & (m['ORE'][u][F].max(1) < 0.5)
                    g = sp.csgraph.connected_components(vecinos(F[ent], len(V)))[1]; g = g[F[:, 0]]; ent &= g == np.bincount(g[ent]).argmax()
                    w, iw = np.unique(F[ent], return_inverse=True)
                    if _lscm(V[w], iw.reshape(-1, 3)) is not None:
                        print('la cara llega hasta y =', y0); break
            lab, U = _juntar(V, F, lab, uv[idx].astype(float) * [at.width, at.height], ent)
            for i in np.unique(lab):
                f = np.where(lab == i)[0]; ref.append((k, s[f], U[f] * e)); islas += 1
    print('islas', islas)
    # empaque: se prueba la escala más grande que entra en LADO x LADO
    esc = 640.0; q = []
    for k, s, U in ref:
        c = np.round(U.reshape(-1, 2) * 1e7).astype(np.int64); u, ini, inv = np.unique(c, axis=0, return_index=True, return_inverse=True)
        q.append((U.reshape(-1, 2)[ini], inv.reshape(-1, 3)))
    while True:
        at = xatlas.Atlas()
        for u, f in q:
            at.add_uv_mesh((u - u.min(0)).astype(np.float32), f.astype(np.uint32))
        pa = xatlas.PackOptions(); pa.padding = 6; pa.bilinear = True; pa.rotate_charts = True; pa.resolution = LADO; pa.texels_per_unit = esc
        at.generate(xatlas.ChartOptions(), pa)
        print('atlas', at.width, at.height, 'hojas', at.atlas_count, 'uso', round(float(at.utilization), 3), 'escala', round(esc))
        if at.atlas_count == 1 and at.width <= LADO and at.height <= LADO:
            break
        esc *= 0.97
    out = [np.zeros((len(m['T']), 3, 2)) for m in ms]
    for i, (k, s, U) in enumerate(ref):
        vm, idx, uv = at.get_mesh(i)
        out[k][s] = uv[idx] * [at.width / LADO, at.height / LADO]
    return out


# ------------------------------------------------------------------------------------------------ lo que sabe cada texel
def curvatura(V, T):
    # > 0 en los cantos salientes, < 0 en los pliegues (por vértice, sin unidades)
    A = vecinos(T, len(V)); g = np.maximum(np.asarray(A.sum(1)).ravel(), 1); N = normales_vertice(V, T)
    d = (A @ V) / g[:, None] - V
    e = np.sqrt((d ** 2).sum(1)) + 1e-9
    L = np.zeros(len(V)); ar = np.linalg.norm(V[T] - V[T[:, [1, 2, 0]]], axis=2).mean(1); np.add.at(L, T.ravel(), np.repeat(ar, 3)); L /= np.maximum(np.bincount(T.ravel(), minlength=len(V)), 1)
    c = -(d * N).sum(1) / (L + 1e-9)
    return suavizar(V, T, 1.0, 1, 0.5, c[:, None])[:, 0]


def distancia_borde(V, T, P, puntos, pieza):
    # distancia de cada punto al borde libre de su pieza
    from scipy.spatial import cKDTree
    d = np.full(len(puntos), 1.0)
    for p in np.unique(pieza):
        F = T[P == p]; e = np.sort(F[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), axis=1)
        u, c = np.unique(e, axis=0, return_counts=True); b = u[c == 1]
        if not len(b):
            continue
        t = np.linspace(0, 1, 9)[:-1]
        B = (V[b[:, 0]][:, None] * (1 - t)[None, :, None] + V[b[:, 1]][:, None] * t[None, :, None]).reshape(-1, 3)
        s = pieza == p
        d[s] = cKDTree(B).query(puntos[s], workers=-1)[0]
    return d


# ------------------------------------------------------------------------------------------------ dibujos
def raya(d, w):
    # 1 en la línea (|d| < w), con borde suave
    return ss(w * 1.6, w * 0.6, np.abs(d))


def caja2(x, z, cx, cz, hx, hz, r):
    # distancia a un rectángulo redondeado
    a, b = np.abs(x - cx) - hx + r, np.abs(z - cz) - hz + r
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r


def puntadas(d, largo, w=0.0009, paso=0.0075):
    # hilván a lo largo de una costura: d = distancia a la línea, largo = metros a lo largo
    f = np.abs((largo / paso) % 1 - 0.5)
    return ss(w * 1.5, w * 0.6, np.abs(d)) * ss(0.36, 0.28, f)


def arrugas(P, frec, semilla, filo=1.6):
    # pliegues: lomos de ruido, redondos arriba y con valle marcado
    r = ruido(P + 0.03 * (np.stack([ruido(P, 9, semilla + 3), ruido(P, 9, semilla + 4), ruido(P, 9, semilla + 5)], -1) - 0.5), frec, semilla)
    return (1 - np.abs(2 * r - 1)) ** filo


def eje_hueso(P, h, lado):
    a, b = HL[h + '.' + lado], np.array(arm.data.bones[h + '.' + lado].tail_local); d = b - a
    t = (P - a) @ d / (d @ d)
    return t, P - (a + t[:, None] * d)


def relieve(n, P, c):
    # (altura en metros, surcos pintados 0..1, hilo 0..1) de la pieza n en los puntos P. c: datos fijos de cada texel
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x); h = np.zeros(len(P)); s = np.zeros(len(P)); hi = np.zeros(len(P))
    N = c['N']; db = c['db']
    if n == 'chaleco':
        paso = 0.050; f = (z - 1.034) / paso + 0.10 * (ruido(P, 7, 3) - 0.5); g = np.abs((f % 1) - 0.5) * 2         # 1 en la costura
        h += 0.0085 * (1 - g ** 3.2)
        # fruncidos que nacen de cada costura
        fr = arrugas(P, (70, 70, 9), 11, 1.2); h += 0.0022 * fr * ss(0.25, 0.95, g)
        s += raya((g - 1) * paso / 2, 0.0011); hi += puntadas((g - 1) * paso / 2, x + y * 0.8, 0.0009) * 0
        cie = ss(0.02, -0.02, y) * ss(1.335, 1.32, z)                    # cierre
        h = h * (1 - cie * ss(0.016, 0.011, ax)) + 0.0035 * cie * ss(0.013, 0.010, ax)
        die = np.abs((z / 0.0052) % 1 - 0.5) * 2
        h += cie * ss(0.0045, 0.0035, ax) * (0.0015 * die - 0.001); s += cie * (raya(ax - 0.0125, 0.0010) + ss(0.0045, 0.0035, ax) * (1 - die) * 0.7)
        h += 0.002 * arrugas(P, 6, 5)
    elif n in ('camiseta', 'mangas', 'mangas_largas', 'hombros', 'prenda_a'):
        if n != 'hombros':
            m = 0.35 + 0.9 * campana(P, (0, 0, 1.10), (1, 1, 0.09)) + 0.9 * campana(np.c_[ax, y, z], (0.20, 0.02, 1.37), (0.09, 0.2, 0.10))
            h += 0.0055 * m * arrugas(P + np.c_[0 * x, 0 * x, 0.55 * ax], (6, 5, 17), 21) + 0.0025 * m * arrugas(P, (13, 11, 30), 22)
        if n == 'mangas_largas':                 # frunces en el codo y arriba del puño
            h += 0.0060 * (campana(P * [0, 0, 1], (0, 0, 1.19), (1, 1, 0.060)) + 0.8 * campana(P * [0, 0, 1], (0, 0, 1.00), (1, 1, 0.045)) + 0.25) * arrugas(P, (9, 9, 34), 23)
        if n in ('mangas', 'mangas_largas'):
            s += raya(db - 0.0025, 0.0012) * 0.55
    elif n == 'pantalon':
        l = np.where(x > 0, 'L', 'R'); m = np.zeros(len(P))
        m += 1.0 * campana(P * [0, 0, 1], (0, 0, 0.545), (1, 1, 0.075)) + 1.25 * campana(P * [0, 0, 1], (0, 0, 0.350), (1, 1, 0.080)) + 0.55 * campana(P * [0, 0, 1], (0, 0, 0.88), (1, 1, 0.07)) + 0.22
        inc = np.c_[0 * x, 0 * x, 0.35 * np.where(y > 0, 1, -1) * (ax - 0.12) + 0.9 * campana(P, (0, -0.02, 0.84), (0.10, 0.2, 0.12)) * ax]
        h += 0.0085 * m * arrugas(P + inc, (5.5, 5.5, 15), 31, 1.9) + 0.0032 * m * arrugas(P + inc, (13, 13, 33), 32)
        # costuras: costado, tiro, bolsillos de atrás y de adelante
        cx = np.interp(z, [0.27, 0.52, 0.93], [0.175, 0.145, 0.10]); cy = np.interp(z, [0.27, 0.52, 0.93, 1.05], [0.02, 0.0, 0.0, 0.0])
        af = N[:, 0] * np.sign(x)
        d = y - cy; k = (af > 0.55)
        s += raya(d, 0.0013) * k; h -= 0.0022 * raya(d, 0.0022) * k; hi += puntadas(d - 0.006, z) * k + puntadas(d + 0.006, z) * k
        k = (N[:, 1] < -0.3) & (z > 0.90) & (ax < 0.05); s += raya(x, 0.0012) * k; h += 0.0016 * k * ss(0.028, 0.026, x) * (x > 0); hi += puntadas(x - 0.026 + 0.6 * np.maximum(0.955 - z, 0), z) * k * (z > 0.925)
        k = (N[:, 1] > 0.15) & (z > 0.80); s += raya(x, 0.0013) * k; h -= 0.003 * raya(x, 0.004) * k
        b = caja2(ax, z, 0.098, 0.925, 0.046, 0.052, 0.012); k = N[:, 1] > 0.1
        h += 0.0028 * ss(0.001, -0.002, b) * k; s += raya(b, 0.0012) * k; hi += puntadas(b + 0.0055, ax + z, 0.0008) * k
        ta = caja2(ax, z, 0.098, 0.966, 0.048, 0.015, 0.004); h += 0.0018 * ss(0.001, -0.002, ta) * k; s += raya(ta, 0.0012) * k * (z < 0.96)
        k = (N[:, 1] < 0.35) & (z < 1.03) & (z > 0.90); d = (ax - 0.108) + (z - 1.0) * -0.55; d = ax - (0.100 + 0.62 * (1.025 - z)); s += raya(d, 0.0013) * k * (N[:, 1] < 0.2); h += 0.0022 * ss(0.0, -0.004, d) * k * ss(0.55, 0.3, N[:, 1]) * 0; hi += puntadas(d + 0.006, z) * k * (N[:, 1] < 0.2)
        s += raya(z - 0.300, 0.0015) * 0.7; h += 0.003 * campana(P * [0, 0, 1], (0, 0, 0.285), (1, 1, 0.012))
    elif n == 'bufanda':
        # pliegues largos que dan la vuelta al cuello, apenas inclinados
        a = np.arctan2(x, -y); f = z + 0.020 * np.sin(a + 0.6) + 0.007 * np.sin(3 * a) + 0.35 * np.hypot(x, y)
        g = surcos(f, 34, 0.2, 0.8); h += 0.0034 * g + 0.0010 * surcos(f + 0.004 * np.sin(5 * a), 71, 0.6, 0.9); s += 0.34 * ss(0.45, 0.05, g)
    elif n == 'guantes':
        h += 0.0016 * arrugas(P, (30, 30, 30), 51)
        for l, sg in (('L', 1), ('R', -1)):
            k = x * sg > 0; t, r = eje_hueso(P, 'LowerArm', l)
            s += raya((t - 0.955) * 0.27, 0.0012) * k + raya((t - 0.86) * 0.27, 0.0012) * k; h += 0.0022 * k * ss(0.852, 0.864, t) * ss(0.963, 0.951, t)
            hi += (puntadas((t - 0.94) * 0.27, r[:, 0] + r[:, 1]) + puntadas((t - 0.875) * 0.27, r[:, 0] + r[:, 1])) * k
        s += raya(db - 0.004, 0.0008) * 0.6
    elif n in ('botas',):
        m = campana(P * [0, 0, 1], (0, 0, 0.125), (1, 1, 0.045)); h += 0.0045 * m * arrugas(P, (6, 6, 30), 61, 1.6) + 0.0010 * arrugas(P, 26, 62)
        for sg in (1, -1):
            k = x * sg > 0; pie = P - HL['Foot.L'] * [sg, 1, 1]; di = np.array([0.037 * sg, -0.125]); di = di / np.linalg.norm(di); la = pie[:, 0] * di[0] + pie[:, 1] * di[1]
            f = la - (0.105 - 0.10 * (z - 0.02)); s += raya(f, 0.0014) * k * (z < 0.075); h += 0.0020 * k * ss(0, 0.004, f) * (z < 0.085); hi += (puntadas(f - 0.006, z + x) + puntadas(f - 0.010, z + x)) * k * (z < 0.075)
            f = la + 0.035 + 0.35 * (z - 0.05); s += raya(f, 0.0014) * k * (z < 0.13); h += 0.0018 * k * ss(0, -0.004, f) * (z < 0.13)
        s += raya(z - 0.318, 0.0014); h += 0.0030 * ss(0.314, 0.322, z); s += raya(z - 0.018, 0.0018) * 0.8; hi += puntadas(z - 0.0245, x + y, 0.0011, 0.009)
    elif n == 'suelas':
        h += 0.0022 * raya(z + 0.012, 0.004); s += raya(z + 0.004, 0.002) * 0.6
        s += (np.abs(((x * 0.9 + y) / 0.016) % 1 - 0.5) < 0.16) * (z < -0.020) * 0.8
    elif n == 'cinturon':
        hi += puntadas(db - 0.0045, x + y); h += 0.0006 * arrugas(P, 40, 71)
        for i in range(5):
            s += ss(0.0034, 0.0024, np.hypot(x - 0.045 - 0.018 * i, z - 1.012 + 0.0015 * i)) * (y < 0)
    elif n in ('arnes', 'correas_pierna', 'correas_rodilla', 'correa_antiparras', 'trabillas'):
        hi += puntadas(db - 0.0042, x + y + z, 0.0008, 0.0065)
    elif n in ('bolsillos', 'cargo', 'funda', 'rodilleras'):
        h += 0.0016 * arrugas(P, (22, 22, 30), 81)
        s += raya(db - 0.003, 0.0010) * 0.6
        if n == 'rodilleras':
            f = np.abs((z / 0.018) % 1 - 0.5); h += 0.0028 * ss(0.10, 0.20, f) * (N[:, 1] < -0.35); s += ss(0.12, 0.06, f) * 0.8 * (N[:, 1] < -0.35)
        if n == 'cargo':
            s += raya(z - 0.622, 0.0013) * 0.9; hi += puntadas(z - 0.629, y)
    elif n == 'prenda_b':                         # canalé vertical
        h += 0.0011 * np.sin(np.arctan2(y - 0.01, np.where(ax > 0.24, ax - 0.33, x)) * np.where(ax > 0.24, 26, 90)); s += 0.16 * (0.5 - 0.5 * np.sin(np.arctan2(y - 0.01, np.where(ax > 0.24, ax - 0.33, x)) * np.where(ax > 0.24, 26, 90)))
    elif n in ('dobladillos', 'bocamangas', 'sisas', 'punos'):
        h += 0.0008 * np.sin(np.arctan2(y - 0.01, x) * 120) if n == 'dobladillos' else 0.0008 * arrugas(P, 40, 91)
    elif n in ('placa_a', 'placa_b'):             # chapa: martillada apenas, con rayones y una línea grabada junto al canto
        h += 0.0005 * fractal(P, 60, 2, 95)
        if n == 'placa_a':
            s += raya(db - 0.0095, 0.0012) * 0.55; h -= 0.0010 * raya(db - 0.0095, 0.0018)
    elif n == 'ribete':
        hi += 0
    elif n.startswith(('pelo_', 'barba')) or n == 'rapado':
        a, b = c['S'][:, 0], c['S'][:, 1]
        if n == 'rapado':
            h += 0.0
        else:
            # pocas vetas anchas a lo largo del mechón, que se abren en el medio y mueren en la raíz y la punta
            m = ss(0.0, 0.25, b) * ss(1.0, 0.75, b); q = a + 0.05 * np.sin(b * 5 + a * 3)
            h += m * 0.0011 * surcos(q, 9, 0.2, 0.8)
            s += m * (0.30 * (1 - surcos(q, 9, 0.2, 0.55)) + 0.14 * (1 - surcos(q, 21, 0.7, 0.6)))
    return h, np.clip(s, 0, 1), np.clip(hi, 0, 1)


RUGOSO = dict(cara=0.62, brazos=0.64, manos=0.62, brazo_alto=0.64, hombros=0.64, ojos=0.22, iris=0.34, brillo_ojos=0.2, cejas=0.75, pestanas=0.6, rapado=0.85, camiseta=0.88, mangas=0.88, dobladillos=0.88, bocamangas=0.88, sisas=0.88, panuelo=0.86, prenda_a=0.90, prenda_b=0.92, prenda_c=0.85, prenda_metal=0.35, placa_a=0.42, placa_b=0.36, punos=0.88, mangas_largas=0.88,
              chaleco=0.62, ribete=0.66, arnes=0.62, hebillas=0.34, bufanda=0.92, guantes=0.58, pantalon=0.86, cinturon=0.52, trabillas=0.86, hebilla_cinturon=0.30, bolsillos=0.74, radio=0.45, funda=0.55,
              correas_pierna=0.7, cargo=0.86, rodilleras=0.48, correas_rodilla=0.7, botas=0.52, suelas=0.88, cordones=0.8, antiparras=0.40, lentes=0.10, correa_antiparras=0.8, coletero=0.7, coletero_trenza=0.7)
METAL = dict(placa_a=0.55, placa_b=0.75, prenda_metal=0.8, hebillas=1.0, hebilla_cinturon=1.0, lentes=0.35)
DUROS = {'arnes', 'cinturon', 'guantes', 'bolsillos', 'radio', 'funda', 'rodilleras', 'botas', 'suelas', 'antiparras', 'hebillas', 'hebilla_cinturon', 'ribete', 'correas_pierna', 'correas_rodilla', 'placa_a', 'placa_b'}
PIEL = np.array([224, 160, 122]) / 255.0      # piezas.js: COLOR_PIEL


def pintar_piel(q, n, P, c, f):
    # color natural de la piel, en degradés suaves (nada de ruido: de cerca parecían manchas). q: rostro, f: 'm' o 'f'
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x); E = np.c_[ax, y, z]; N = c['N']
    C = np.tile(PIEL, (len(P), 1)); al = np.zeros(len(P))
    rojo = np.array([1.045, 0.85, 0.81]); osc = np.array([0.80, 0.66, 0.62]); luz = np.array([1.055, 1.085, 1.10])
    mez = lambda C, k, m: C * (1 + (np.asarray(m) - 1) * np.clip(k, 0, 1)[:, None])
    if n != 'cara':
        if n == 'manos':
            C = mez(C, np.full(len(P), 0.30), rojo)
            t = [np.linalg.norm(P - np.array(arm.data.bones[d + l].tail_local), axis=1) for l in ('.L', '.R') for d in ('Index3', 'Middle3', 'Ring3', 'Pinky3', 'Thumb3') if d + l in arm.data.bones]
            if t:
                C = mez(C, ss(0.022, 0.008, np.min(t, 0)) * 0.6, rojo)
        else:
            # codo y músculo: apenas más oscuro abajo
            C = mez(C, 0.35 * ss(0.3, -0.7, N[:, 2]), osc)
        return C, al
    lb = q['labios']; cx, cz = q['ojo']; w, up, lo = q['medio']; g = f == 'f'
    fr = ss(-0.08, -0.12, y); ore = c['oreja'] > 0.5
    (ay, az_), rz = q['aleta'][0][1:], q['aleta'][1][2]; ty, tz = q['punta'][0][1:]
    # volumen grande: frente y pómulo claros, sienes, costado de la mandíbula y cuello más oscuros
    C = mez(C, 0.55 * campana(P, (0, -0.15, 1.790), (0.045, 0.06, 0.022)), luz)
    C = mez(C, (0.42 if g else 0.55) * campana(E, (0.050, -0.125, 1.704), (0.017, 0.05, 0.009)), luz)
    C = mez(C, (0.16 if g else 0.24) * campana(E, (0.074, -0.075, 1.672), (0.016, 0.05, 0.022)), osc)
    C = mez(C, 0.22 * campana(E, (0.080, -0.09, 1.765), (0.014, 0.05, 0.035)), osc)
    # rubor: mejillas, punta de la nariz, orejas, mentón
    C = mez(C, (0.70 if g else 0.42) * campana(E, (0.055, -0.120, 1.690), (0.022, 0.06, 0.017)), rojo)
    C = mez(C, (0.50 if g else 0.55) * campana(P, (0, ty, tz), (0.016, 0.03, 0.010)), rojo)
    C = mez(C, 0.25 * campana(P, (0, -0.14, 1.610), (0.018, 0.03, 0.012)), rojo)
    C = mez(C, 0.75 * ore * ss(0.10, 0.08, ax) + 0.45 * ore, rojo)
    # sombra pintada debajo del mentón y de la mandíbula, que se abre hacia el cuello
    C = mez(C, 0.75 * ss(-0.15, -0.80, N[:, 2]) * ss(1.675, 1.625, z) + 0.60 * ss(1.625, 1.590, z) * ss(1.500, 1.590, z) * ss(-0.115, -0.085, y), osc)
    # nariz: luz en el lomo y la punta, costados y base con sombra corta
    lom = fr * ss(1.700, 1.712, z) * ss(1.758, 1.742, z)
    C = mez(C, 0.60 * lom * campana(np.c_[x], (0,), (0.0040,)) + 0.85 * fr * campana(P, (0, ty - 0.010, tz + 0.0035), (0.0050, 0.012, 0.0038)), luz)
    C = mez(C, (0.24 if g else 0.36) * fr * campana(np.c_[ax], (0.0125,), (0.0050,)) * ss(1.700, 1.715, z) * ss(1.762, 1.745, z), osc)
    C = mez(C, 0.45 * fr * campana(E, (0, ty + 0.004, az_ - rz * 1.15), (0.013, 0.02, 0.0030)) * ss(0.1, -0.5, N[:, 2]) + 0.28 * fr * campana(E, (0, ay, az_ - rz * 2.0), (0.010, 0.03, 0.0035)), osc)
    # orificios: chicos, y solo en la cara de abajo (de frente casi no se ven)
    C = mez(C, 0.80 * fr * campana(E, (q['aleta'][0][0] * 0.62, ay - 0.003, az_ - rz * 0.95), (0.0030, 0.0070, 0.0024)) * ss(-0.60, -0.92, N[:, 2]), osc * 0.62)
    # cuencas y párpados: sombra que baja de la ceja, pliegue marcado y borde rosado
    t, sn, u = parpado_uv(q, x, z); ar, ab = ss(0.05, 0.45, sn), ss(0.0, 0.5, -sn)
    C = mez(C, fr * (0.40 if g else 0.48) * ar * ss(1.9, 1.0, t) * ss(0.40, 0.55, t), osc)
    C = mez(C, fr * 0.26 * campana(E, (0.012, -0.14, cz + 0.004), (0.0075, 0.05, 0.016)), osc)
    C = mez(C, fr * 0.80 * ar * campana(np.c_[t], (0.50,), (0.075,)), osc * 0.86)
    C = mez(C, fr * 0.45 * ar * campana(np.c_[t], (0.24,), (0.16,)), luz)
    C = mez(C, fr * 0.35 * ab * ss(0.75, 0.10, t) + fr * 0.30 * ss(0.22, 0.0, t), rojo * 0.94)
    if g:                                          # sombra de ojos, más fuerte hacia afuera
        C = mez(C, fr * ar * ss(0.62, 0.35, t) * (0.40 + 0.45 * ss(-0.3, 0.9, u)), np.array([0.86, 0.60, 0.62]))
    C = mez(C, fr * 0.35 * campana(P, (0, -0.15, lb[1] - lb[3] - 0.0055), (0.013, 0.03, 0.0038)), osc)              # bajo el labio
    # barba apenas insinuada en el varón (sin borde: se disuelve)
    if not g:
        C = mez(C, 0.24 * ss(1.668, 1.640, z) * ss(1.575, 1.600, z) * ss(-0.03, -0.10, y), np.array([0.84, 0.83, 0.88]))
    # pelo al ras que se degrada en la piel alrededor del rapado: nuca, patillas y nacimiento de la frente
    R = P - np.array([0, -0.047, 1.735]); lin = np.degrees(np.arcsin(np.clip(R[:, 2] / np.linalg.norm(R, axis=1), -1, 1))) - _linea(NACE_F if g else NACE_M)(np.arctan2(R[:, 0], -R[:, 1]))
    C = mez(C, (1 - ore) * ((0.18 + (0.24 if g else 0.66) * ss(-0.09, -0.02, y)) * ss(-19.0, -0.5, lin) ** 1.6), np.array([0.40, 0.36, 0.36]))
    u, l, sl, zc = labios(q, x, z); u, l = u * fr, l * fr
    tono = np.array([0.95, 0.72, 0.69]) if not g else np.array([0.97, 0.60, 0.60])
    C = mez(C, u, tono * 0.88); C = mez(C, l, tono); C = mez(C, l * campana(np.c_[x, sl], (0, 0.42), (lb[0] * 0.42, 0.24)) * (0.95 if g else 0.6), np.array([1.10, 1.28, 1.26]))
    W_ = lb[0]; li = raya(z - zc, 0.0010) * ss(1.06, 0.92, ax / W_) * fr; com = campana(np.c_[ax, z - zc], (W_ * 1.02, 0), (0.0026, 0.0022)) * fr
    C = mez(C, np.maximum(li * 0.92, com * 0.6), osc * 0.45)
    return C, np.maximum(u, l)


def pintar(datos, cual):
    # datos: P (n,3), N, pieza, ao, cu, db, S. Devuelve color sRGB (n,3), normal del mundo (n,3), rugosidad, metal, ao
    q = ROSTROS[cual]; P, N, pz = datos['P'], datos['N'], datos['pieza']
    n = len(P); C = np.full((n, 3), 0.75); R = np.full(n, 0.8); M = np.zeros(n); A = datos['ao'].copy(); NN = N.copy()
    nom = {v: k for k, v in PZ.items()}
    # base tangente cualquiera para derivar el relieve
    ej = np.where(np.abs(N[:, 2:3]) < 0.9, [[0, 0, 1.0]], [[1.0, 0, 0]]); t1 = np.cross(ej, N); t1 /= np.linalg.norm(t1, axis=1)[:, None]; t2 = np.cross(N, t1)
    for p in np.unique(pz):
        k = nom[p]; s = np.where(pz == p)[0]; X, c = P[s], {j: datos[j][s] for j in ('N', 'ao', 'cu', 'db', 'S', 'oreja')}
        e = 6e-4
        h, su, hi = relieve(k, X, c)
        if k == 'cara':
            NN[s] = np.where((X[:, 2] > 1.5)[:, None] & (datos['oreja'][s] < 0.5)[:, None], _mezcla_normal(q, X, c['N']), c['N'])
        else:
            h1 = relieve(k, X + t1[s] * e, c)[0]; h2 = relieve(k, X + t2[s] * e, c)[0]
            v = c['N'] - t1[s] * ((h1 - h) / e)[:, None] - t2[s] * ((h2 - h) / e)[:, None]
            NN[s] = v / np.linalg.norm(v, axis=1)[:, None]
        r = RUGOSO.get(k, 0.58); M[s] = METAL.get(k, 0)
        ao = c['ao']; luz = 0.5 + 0.5 * c['N'][:, 2]
        if k in ('cara', 'brazos', 'brazo_alto', 'manos', 'hombros'):
            col, lab = pintar_piel(q, k, X, dict(c, N=NN[s]) if k == 'cara' else c, cual)
            col = col * (1 + (np.array([0.86, 0.70, 0.66]) - 1) * (1 - ao)[:, None] * 0.75) * (0.97 + 0.05 * luz)[:, None]
            C[s] = col; R[s] = r - 0.22 * lab
        elif k == 'ojos':
            # blanco cálido con la sombra del párpado arriba y los rabillos apenas rosados
            cx, cz = q['ojo']; w, up, lo = q['medio']; b = ss(cz + up * 0.05, cz + up * 1.05, X[:, 2])[:, None]; e = ss(0.62, 1.02, np.abs(np.abs(X[:, 0]) - cx) / w)[:, None]
            C[s] = np.array([0.965, 0.965, 0.975]) * (1 - 0.50 * b * [1, 0.92, 0.84]) * (1 - 0.30 * e * [0.35, 1, 1]); R[s] = r
        elif k == 'iris':
            # oscuro arriba y con una medialuna encendida abajo, aro fuerte y pupila grande
            ix, iz, ir = q['iris']; dx, dz = (np.abs(X[:, 0]) - ix) / ir, (X[:, 2] - iz) / ir; ra = np.hypot(dx, dz); an = np.arctan2(dz, dx)
            v = 0.60 - 0.34 * dz + 0.42 * campana(np.c_[ra, an], (0.70, -1.57), (0.20, 0.85))
            v = v * (1 + 0.10 * np.sin(an * 23) * ss(0.45, 0.65, ra) * ss(0.92, 0.80, ra))
            v = v * (1 - 0.74 * ss(0.80, 0.95, ra)) * (1 - 0.95 * ss(0.50, 0.43, ra)) * (1 - 0.45 * ss(0.30, 0.90, dz))
            C[s] = np.clip(v, 0.02, 1)[:, None]; R[s] = r
        elif k == 'brillo_ojos':
            C[s] = 1.0; R[s] = r
        elif k.startswith(('pelo_', 'barba')) or k in ('rapado', 'cejas', 'pestanas'):
            if k == 'rapado':
                v = 0.60 + 0.10 * luz + 0.42 * ss(0.026, 0.0, c['db']) + 0.03 * np.sin(np.arctan2(X[:, 0], -X[:, 1] - 0.047) * 120 + X[:, 2] * 260)
            elif k in ('cejas', 'pestanas'):
                v = 0.70 + 0.05 * np.sin(np.abs(X[:, 0]) * 1500 + X[:, 2] * 1500) * (k == 'cejas') + 0.12 * luz * (k == 'cejas')
            else:
                # raíz oscura, lomo claro, bordes en sombra (separan un mechón del otro) y punta más clara
                a, b, o, to = c['S'].T
                v = 0.56 + 0.16 * ss(0.0, 0.40, b) + 0.12 * ss(0.55, 1.0, b) - 0.16 * ss(0.45, 1.0, o) + 0.09 * (to - 0.5) + 0.06 * luz - 0.16 * su
                # franja de brillo pintada, típica del pelo estilizado
                v += 0.13 * campana(np.c_[b, o], (0.42, 0.0), (0.13, 0.45))
            C[s] = (v * (0.70 + 0.30 * ao))[:, None]; R[s] = r if k == 'rapado' else 0.50 + 0.18 * su
            if k.startswith(('pelo_', 'barba')):
                C[s] *= 1 + (np.array([1.05, 1.0, 0.92]) - 1) * (v - 0.6)[:, None] * 1.5
        else:
            duro = k in DUROS
            cu = c['cu']
            v = 0.735 + 0.055 * (luz - 0.5) * 2 + 0.05 * (fractal(X, 9, 3, 17) - 0.5) * 2
            v = v * (0.60 + 0.40 * ao) * (1 + 0.55 * np.clip(-cu, -0.03, 0) * 3)
            if duro:                                   # cantos gastados: más claros
                v += 0.16 * ss(0.05, 0.22, cu + 0.05 * (ruido(X, 60, 6) - 0.5))
            # el relieve también se pinta (valles más oscuros, lomos más claros)
            if h.any():
                hm = np.percentile(h, 95) - np.percentile(h, 5) + 1e-9; v += 0.055 * np.clip((h - np.median(h)) / hm, -1, 1)
            v = v * (1 - 0.50 * su)
            v += 0.17 * hi
            v += 0.05 * ss(0.006, 0.0015, c['db']) * (not duro)
            C[s] = np.clip(v, 0.05, 0.98)[:, None] * [1.0, 1.0, 1.0]
            C[s] *= 1 + (np.array([0.96, 0.98, 1.06]) - 1) * (1 - ao)[:, None]            # sombras apenas frías
            R[s] = np.clip(r + 0.10 * (fractal(X, 22, 2, 19) - 0.5) * 2 + 0.12 * su - 0.10 * (ss(0.05, 0.22, cu) if duro else 0), 0.05, 1)
            if k == 'lentes':
                C[s] = (0.66 + 0.30 * ss(1.835, 1.872, X[:, 2]) + 0.25 * raya(X[:, 2] - 1.858 - 0.5 * (np.abs(X[:, 0]) - 0.03), 0.004))[:, None]; R[s] = r
    return np.clip(C, 0, 1), NN, np.clip(R, 0.04, 1), M, A


def _mezcla_normal(q, X, N):
    # normal de la escultura (labios, nariz, pliegues). Cerca de los párpados manda la malla.
    cx, cz = q['ojo']; w, up, lo = q['medio']
    fr = X[:, 1] < -0.08; k = np.where(fr, ss(0.95, 1.35, parpado_uv(q, X[:, 0], X[:, 2])[0]), 1.0) * ss(1.50, 1.53, X[:, 2])
    G = normal_escultura(q, X)
    G = np.where((G * N).sum(1)[:, None] > 0.3, G, N)
    v = N * (1 - k[:, None]) + G * k[:, None]
    return v / np.linalg.norm(v, axis=1)[:, None]


# ------------------------------------------------------------------------------------------------ hornear
def tangentes_cara(V, U, T):
    # dP/du y -dP/dv por triángulo (convención de glTF: verde hacia arriba)
    e1, e2 = V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]; d1, d2 = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]
    det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-14, 1e-14, det)[:, None]
    t = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / det; b = (e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / det
    return t, -b


def hornear(partes):
    # partes: [(malla con U y NE, máscara de caras que pinta, cual, V permanente, T permanente)]. Devuelve color, normal, orm (uint8)
    col = np.zeros((LADO, LADO, 3), np.float32); nor = np.zeros((LADO, LADO, 3), np.float32); nor[..., :] = (0.5, 0.5, 1); orm = np.zeros((LADO, LADO, 3), np.float32); lleno = np.zeros((LADO, LADO), bool)
    orm[..., 0] = 1; orm[..., 1] = 0.8
    for m, sel, cual in partes:
        V, T, Pz, U = m['V0'], m['T'][sel], m['P'][sel], m['U'][sel]; NE = m['NE0'][sel]
        cara, bar = rasterizar(U, LADO)
        yy, xx = np.where(cara >= 0); f = cara[yy, xx]; w = bar[yy, xx].astype(float)
        X = np.einsum('ij,ijk->ik', w, V[T[f]]); N = np.einsum('ij,ijk->ik', w, NE[f]); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
        ao = np.einsum('ij,ij->i', w, m['AO'][T[f]]); cu = np.einsum('ij,ij->i', w, m['CU'][T[f]]); S = np.einsum('ij,ijk->ik', w, m['S'][T[f]])
        db = distancia_borde(V, T, Pz, X, Pz[f])
        d = dict(P=X, N=N, pieza=Pz[f], ao=ao, cu=cu, db=db, S=S, oreja=m['ORE'][T[f]].max(1))
        C, NN, R, M, A = pintar(d, cual)
        t, b = tangentes_cara(V, U, T); t, b = t[f], b[f]
        t = t - N * (t * N).sum(1)[:, None]; t /= np.linalg.norm(t, axis=1)[:, None] + 1e-15
        b = b - N * (b * N).sum(1)[:, None]; b /= np.linalg.norm(b, axis=1)[:, None] + 1e-15
        nt = np.stack([(NN * t).sum(1), (NN * b).sum(1), np.maximum((NN * N).sum(1), 0.12)], 1); nt /= np.linalg.norm(nt, axis=1)[:, None]
        col[yy, xx] = C; nor[yy, xx] = nt * 0.5 + 0.5; orm[yy, xx] = np.stack([A, R, M], 1); lleno[yy, xx] = True
        print('pintado', cual, len(X))
    # los bordes de cada isla se estiran hacia afuera (así los mipmaps no traen otro color)
    from scipy.ndimage import distance_transform_edt
    _, (iy, ix) = distance_transform_edt(~lleno, return_indices=True)
    return [np.round(np.clip(a[iy, ix], 0, 1) * 255).astype(np.uint8) for a in (col, nor, orm)]


def normales_pieza(m, V):
    # normal por esquina de cada pieza: suaves en piel y tela, con canto en cuero, plástico y metal
    NE = np.zeros((len(m['T']), 3, 3)); nom = {v: k for k, v in PZ.items()}
    for p in np.unique(m['P']):
        s = m['P'] == p; n = nom[p]
        NE[s] = normales_esquina(V, m['T'][s], 62.0 if n.startswith(('pelo_', 'barba')) else 180.0 if n in ('cara', 'brazos', 'brazo_alto', 'manos', 'camiseta', 'mangas', 'mangas_largas', 'hombros', 'pantalon', 'rapado', 'prenda_a', 'bufanda') else 50.0)
    return NE


def preparar(m, permanentes=('cara', 'brazos', 'manos', 'camiseta', 'mangas', 'pantalon', 'botas', 'chaleco')):
    # normales por esquina, oclusión y curvatura por vértice (sobre la pose sin agrandar)
    V, T, P = m['V0'], m['T'], m['P']
    m['NE0'] = normales_pieza(m, V); m['CU'] = np.zeros(len(V)); m['AO'] = np.ones(len(V))
    N = np.zeros_like(V); nom = {v: k for k, v in PZ.items()}
    base_ = np.isin(P, [PZ[x] for x in permanentes if x != 'chaleco'])
    for p in np.unique(P):
        s = P == p; Ts = T[s]
        vs = np.unique(Ts); n = normales_vertice(V, Ts); cu = curvatura(V, Ts)
        oc = T[s | (base_ & (P != p))] if nom[p] not in ('cara',) else T[s | np.isin(P, [PZ['camiseta'], PZ['ojos']])]
        if nom[p].startswith(('pelo_', 'barba')) or nom[p] == 'rapado':
            oc = T[s | (P == PZ['cara'])]
        if nom[p].startswith('prenda'):
            oc = T[s | (P == PZ['prenda_a'])]
        if nom[p].startswith('placa'):
            oc = T[P == PZ['placa_a']]
        if nom[p] in ('hombros', 'mangas', 'mangas_largas', 'punos', 'bocamangas', 'sisas', 'camiseta'):      # que el hombro desnudo no se oscurezca por la manga que lo tapa
            oc = T[s | np.isin(P, [PZ['brazos'], PZ['pantalon']])]
        if nom[p] in ('pantalon', 'brazos', 'brazo_alto', 'manos'):
            oc = T[s]
        a = oclusion(V[vs], n[vs], V, oc, 40, 0.16)
        # piso alto: nunca negro
        m['AO'][vs] = 0.45 + 0.55 * np.clip(a * 1.12, 0, 1); m['CU'][vs] = cu[vs]
    # se alisa la oclusión por la malla (los rayos dejan ruido)
    m['AO'] = suavizar(V, T, 1.0, 3, 0.5, m['AO'][:, None])[:, 0]
    return m
