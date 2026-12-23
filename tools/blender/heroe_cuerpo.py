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
# Se corre con entorno.py (ver "Pipeline del héroe.md"). Requiere cuerpo_base.py.
import re

VIEJAS = {   # pieza suelta del GLB viejo (orden por triángulos de ropa.py) -> pieza nueva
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
    P[(P == PZ['dobladillos']) & (np.abs(fm[:, 0]) > 0.20) & (fm[:, 2] < 1.45)] = PZ['bocamangas']
    # manos: de la muñeca para abajo
    H = sum(m['W'][:, i] for h, i in IH.items() if h.startswith(('Hand', 'Index', 'Middle', 'Ring', 'Pinky', 'Thumb')))[m['T']].mean(1)
    P[(P == PZ['brazos']) & (H > 0.6)] = PZ['manos']
    # pedazos de axila de la malla vieja que asomaban con la musculosa
    return recortar(m, ~((P == PZ['brazos']) & (np.abs(fm[:, 0]) < 0.232) & (fm[:, 2] > 1.27)))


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
              hueso=dict(UpperArm=1.07, LowerArm=1.13, UpperLeg=1.0, LowerLeg=1.03), cabeza=1.135, manos=1.13, botas=(1.12, 1.06)),
    'robusto': dict(torso=[(0.75, 1.06, 1.04), (0.98, 1.10, 1.12), (1.08, 1.14, 1.20), (1.18, 1.14, 1.20), (1.32, 1.15, 1.15), (1.44, 1.12, 1.12), (1.55, 1.05, 1.05)],
                    hueso=dict(UpperArm=1.28, LowerArm=1.30, UpperLeg=1.13, LowerLeg=1.10), cabeza=1.115, manos=1.20, botas=(1.20, 1.08),
                    bultos=[((0.150, 0.030, 1.500), (0.075, 0.070, 0.050), (0.010, 0.0, 0.018))]),
    'fino': dict(torso=[(0.75, 0.94, 0.94), (0.98, 0.89, 0.91), (1.08, 0.82, 0.86), (1.18, 0.83, 0.87), (1.32, 0.89, 0.90), (1.44, 0.93, 0.93), (1.55, 0.96, 0.96)],
                 hueso=dict(UpperArm=0.86, LowerArm=0.94, UpperLeg=0.89, LowerLeg=0.90), cabeza=1.145, manos=1.08, botas=(1.06, 1.04)),
    'f': dict(torso=[(0.75, 0.97, 0.97), (0.90, 0.985, 0.99), (0.98, 0.955, 0.95), (1.09, 0.775, 0.80), (1.18, 0.765, 0.79), (1.30, 0.825, 0.86), (1.42, 0.865, 0.86), (1.55, 0.88, 0.88)],
              hueso=dict(UpperArm=0.76, LowerArm=0.84, UpperLeg=0.945, LowerLeg=0.86), cabeza=1.135, manos=1.02, botas=(1.02, 1.02),
              bultos=[((0.060, -0.120, 1.292), (0.052, 0.090, 0.055), (0.004, -0.026, 0.0)), ((0.070, 0.130, 0.935), (0.060, 0.080, 0.070), (0.0, 0.014, 0.004)),
                      ((0.215, 0.025, 1.470), (0.060, 0.070, 0.050), (-0.016, 0.0, -0.010))]),
}


def proporciones(m, cual):
    # posiciones nuevas de la malla m para ese cuerpo
    from scipy.interpolate import PchipInterpolator
    q = CUERPOS[cual]; X = m['V']; W = m['W']; D = np.zeros_like(X)
    # cuello de la remera: era un escote bote; se cierra alrededor del cuello
    ropa = np.zeros(len(X)); ropa[np.unique(m['T'][np.isin(m['P'], [PZ['camiseta'], PZ['dobladillos'], PZ['mangas'], PZ['bocamangas'], PZ['hombros']])])] = 1
    k = ropa * ss(1.475, 1.545, X[:, 2]) * ss(0.175, 0.105, np.abs(X[:, 0]))
    X = X.copy(); X[:, 0] *= 1 - (0.42 if cual == 'f' else 0.30) * k; X[:, 2] += 0.014 * k * ss(0.02, 0.09, np.abs(X[:, 0]))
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
    D += W[:, IH['Head'], None] * (X - HL['Head']) * (q['cabeza'] - 1)
    for l in 'LR':
        w = sum(W[:, i] for h, i in IH.items() if h.endswith('.' + l) and h.startswith(('Hand', 'Index', 'Middle', 'Ring', 'Pinky', 'Thumb')))[:, None]
        D += w * (X - HL['Hand.' + l]) * (q['manos'] - 1)
        w = (W[:, IH['Foot.' + l]] + W[:, IH['Toe.' + l]])[:, None]; piv = HL['Foot.' + l] * [1, 1, 0] + [0, 0, -0.032]
        D += w * (X - piv) * (np.array([q['botas'][0], q['botas'][0], q['botas'][1]]) - 1)
    return X + D


def hombros(m):
    # hombro desnudo para las musculosas: la manga achicada hacia adentro y soldada al brazo
    r = recortar(m, m['P'] == PZ['mangas']); N = normales_vertice(r['V'], r['T'])
    f = np.abs(r['V'][:, 0]) - (0.190 + 0.10 * (1.46 - r['V'][:, 2]))
    r['V'] = r['V'] - N * (0.0015 + 0.0060 * ss(0.0, 0.05, f))[:, None]
    r['P'][:] = PZ['hombros']
    return r


def armar(m0, cual):
    # cuerpo entero ('m' o 'f') sin agrandar: ropa y brazos comunes + cabeza + rapado + peinados
    comun = recortar(m0, ~np.isin(m0['P'], [PZ['cara'], PZ['pelo_jopo']]))
    q = ROSTROS[cual]
    ps = [comun, hombros(comun), cabeza(m0, cual), pelo_rapado(q, cual == 'f'), *[f(q) for f in PEINADOS[cual]]]
    S = [p['S'] if 'S' in p else np.zeros((len(p['V']), 2)) for p in ps]
    r = unir(*ps); r['S'] = np.concatenate(S); r['V0'] = r['V'].copy()
    r['ORE'] = np.concatenate([p['ORE'] if 'ORE' in p else np.zeros(len(p['V'])) for p in ps])
    r['comun'] = np.arange(len(r['T'])) < len(comun['T']) + len(ps[1]['T'])
    return r


def atlas(ma, mu):
    # UV y texturas de los dos cuerpos en una sola hoja. La ropa y los brazos son la misma malla: comparten isla.
    nc = int(ma['comun'].sum()); assert nc == int(mu['comun'].sum()) and (ma['T'][:nc] == mu['T'][:nc]).all()
    solo = recortar({k: mu[k] for k in ('V', 'T', 'P', 'W', 'U')}, ~mu['comun'])
    # la malla se corta por las mismas aristas en los dos: la UV va por esquina
    Um, Us = abrir_uv([ma, solo])
    ma['U'] = Um; mu['U'] = np.concatenate([Um[:nc], Us])
    preparar(ma); preparar(mu)
    return hornear([(ma, np.ones(len(ma['T']), bool), 'm'), (mu, ~mu['comun'], 'f')])


def guardar(ma, mu, tex, dir_):
    # deja en dir_ lo que necesita cuerpo_glb.mjs
    os.makedirs(dir_, exist_ok=True)
    for n, a in zip(('color', 'normal', 'orm'), tex):
        Image.fromarray(a).save(dir_ + '/%s.png' % n)
    base_ = None
    for cual, m in (('m', ma), ('robusto', ma), ('fino', ma), ('f', mu)):
        V = proporciones(m, cual); N = normales_pieza(m, V)
        if cual in ('m', 'f'):
            c, ini = compactar(dict(m, V=V, NE=N), ini=True); base_ = ini
        else:                                  # mismos vértices que el 'm': se toma la esquina que representa a cada uno
            p, n = V[m['T'].ravel()[base_]], N.reshape(-1, 3)[base_]
            c = dict(pos=np.stack([p[:, 0], p[:, 2] + 0.032, -p[:, 1]], 1).astype('<f4'), nor=np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1).astype('<f4'))
        guardar_malla(dir_ + '/cuerpo_' + cual, c, HUESOS)
        print(cual, 'vértices', len(c['pos']), 'altura', round(float(c['pos'][:, 1].max()), 3), 'piso', round(float(c['pos'][:, 1].min()), 4))
