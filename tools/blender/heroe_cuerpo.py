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
    # mangas: la parte de la remera que cubre el brazo
    c = m['V'][m['T']].mean(1)
    Lb = W_hueso(m, 'UpperArm')[m['T']].mean(1)
    m['P'][(m['P'] == PZ['camiseta']) & (Lb > 0.5)] = PZ['mangas']
    # la boca por dentro: lo que no se ve de la cabeza
    perm = np.isin(m['P'], [PZ['cara'], PZ['brazos']])
    ve = visibles(dict(m, P=np.where(np.isin(m['P'], [PZ['camiseta'], PZ['mangas']]), PZ['camiseta'], m['P'])), perm)
    return recortar(m, ve)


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


# ---------------------------------------------------------------------------------------------------------------- cabeza
# Todo en metros y en reposo, antes de agrandar la cabeza. Referencias de la malla vieja: ojos en (±0,038, -0,140, 1,738),
# punta de la nariz en (0, -0,190, 1,700), boca en z = 1,655, mentón en z = 1,592.
CARAS = {
    'm': dict(
        ojo=(0.0390, 1.7355), medio=(0.0218, 0.0112, 0.0082), giro_ojo=2.0, caida=0.60,     # centro; medio ancho, alto arriba, alto abajo
        iris=(0.0376, 1.7362, 0.0108), linea=0.0024, ala=0.0,
        ceja=[(0.0130, 1.7565), (0.0290, 1.7622), (0.0460, 1.7655), (0.0625, 1.7560)], ceja_alto=(0.0062, 0.0066, 0.0054, 0.0016), ceja_grosor=0.0034,
        labio=(0.0012, 0.0016), comisura=((0.0015, 0.0010), (0.0030, 0.0052)),               # (afuera, arriba) derecha e izquierda
        empujes=[  # (centro con x en espejo, radios, desplazamiento con x en espejo)
            ((0.066, -0.055, 1.622), (0.026, 0.040, 0.024), (0.0065, -0.002, -0.002)),       # ángulo de la mandíbula
            ((0.020, -0.150, 1.600), (0.022, 0.030, 0.018), (0.0045, -0.0045, -0.0035)),     # mentón cuadrado
            ((0.000, -0.155, 1.600), (0.016, 0.030, 0.016), (0.0, -0.0025, -0.002)),
            ((0.058, -0.110, 1.706), (0.018, 0.030, 0.014), (0.0030, -0.0035, 0.001)),       # pómulo
            ((0.052, -0.110, 1.668), (0.014, 0.030, 0.018), (-0.0035, 0.0025, 0.0)),         # hueco de la mejilla
            ((0.040, -0.145, 1.763), (0.030, 0.030, 0.010), (0.0, -0.0030, -0.0015)),        # arco de la ceja
            ((0.013, -0.170, 1.690), (0.008, 0.020, 0.012), (-0.0018, 0.0, 0.0015)),         # aletas de la nariz
            ((0.000, -0.190, 1.700), (0.013, 0.016, 0.013), (0.0, 0.0010, 0.0035)),          # punta más corta
        ], nariz_fina=0.92, oreja=1.06, cuello=1.0, craneo=1.0, abajo=1.0),
}
CARAS['f'] = dict(CARAS['m'],
    ojo=(0.0388, 1.7335), medio=(0.0240, 0.0148, 0.0098), giro_ojo=6.0, caida=0.30, iris=(0.0374, 1.7352, 0.0130), linea=0.0032, ala=0.0060,
    ceja=[(0.0155, 1.7612), (0.0310, 1.7668), (0.0470, 1.7690), (0.0620, 1.7615)], ceja_alto=(0.0034, 0.0040, 0.0033, 0.0009), ceja_grosor=0.0020,
    labio=(0.0034, 0.0042), comisura=((-0.0070, 0.0022), (-0.0062, 0.0038)),
    empujes=[
        ((0.066, -0.045, 1.625), (0.030, 0.050, 0.036), (-0.0080, 0.0, 0.004)),              # mandíbula más angosta
        ((0.022, -0.150, 1.597), (0.020, 0.030, 0.020), (-0.0030, 0.001, 0.0070)),           # mentón chico y más corto
        ((0.000, -0.155, 1.597), (0.012, 0.030, 0.016), (0.0, -0.0030, 0.0050)),
        ((0.054, -0.118, 1.700), (0.020, 0.030, 0.016), (0.0010, -0.0060, 0.000)),           # cachete
        ((0.036, -0.130, 1.680), (0.018, 0.030, 0.018), (0.0, -0.0040, 0.0)),
        ((0.040, -0.150, 1.765), (0.034, 0.030, 0.013), (0.0, 0.0045, 0.0)),                 # sin arco de ceja
        ((0.000, -0.150, 1.762), (0.020, 0.030, 0.016), (0.0, 0.0030, 0.0)),
        ((0.013, -0.170, 1.690), (0.011, 0.024, 0.013), (-0.0050, 0.0030, 0.0040)),          # nariz chica y respingada
        ((0.000, -0.190, 1.700), (0.014, 0.024, 0.014), (0.0, 0.0120, 0.0060)),
        ((0.000, -0.172, 1.722), (0.011, 0.022, 0.016), (0.0, 0.0075, 0.0)),
        ((0.000, -0.095, 1.800), (0.090, 0.060, 0.040), (0.0, -0.004, 0.002)),               # frente más redonda
    ], nariz_fina=0.70, oreja=0.86, cuello=0.80, craneo=0.965, abajo=0.86)


def lazo_ojo(q, s, a):
    # contorno de la abertura del ojo en el plano del frente: ángulo a (0 = afuera, pi/2 = arriba). s = lado (+1 izquierdo)
    cx, cz = q['ojo']; w, up, lo = q['medio']
    c, n = np.cos(a), np.sin(a)
    x = w * np.sign(c) * np.abs(c) ** 0.92
    # el párpado de arriba tiene su punto más alto un poco hacia adentro y cae hacia afuera; el de abajo, al revés
    corr = 1 - (x / w) * q['caida'] * 0.35
    z = np.where(n > 0, up * np.abs(n) ** 0.80 * corr, -lo * np.abs(n) ** 0.95 * (2 - corr))
    g = np.radians(q['giro_ojo'])
    return np.stack([s * (cx + x * np.cos(g) - z * np.sin(g)), cz + x * np.sin(g) + z * np.cos(g)], -1)


def globo(q, s, x, z, R=(0.031, 0.021, 0.027)):
    # y del globo del ojo (elipsoide un poco girado hacia afuera, para seguir la curva de la cara)
    cx, cz = q['ojo']
    dx, dz = (x * s - cx), z - cz
    r = np.clip(1 - (dx / R[0]) ** 2 - (dz / R[2]) ** 2, 0, 1)
    return -0.1370 - R[1] * np.sqrt(r) + dx * 0.20


def bordes(T):
    # lazos de borde (listas de vértices en orden)
    e = collections.Counter(map(tuple, np.sort(T[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), axis=1).tolist()))
    sig = collections.defaultdict(list)
    for f in T.tolist():
        for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
            if e[(min(a, b), max(a, b))] == 1:
                sig[a].append(b)
    out, usados = [], set()
    for a in list(sig):
        if a in usados:
            continue
        l = [a]; usados.add(a)
        while True:
            n = next((b for b in sig[l[-1]] if b not in usados), None)
            if n is None:
                break
            l.append(n); usados.add(n)
        out.append(l)
    return out


def tira(anillos, cerrada=False):
    # triángulos entre anillos consecutivos (lista de arreglos (n,3))
    n = len(anillos[0]); V = np.concatenate(anillos); T = []
    for k in range(len(anillos) - 1):
        for j in range(n if cerrada else n - 1):
            a, b = k * n + j, k * n + (j + 1) % n
            T += [(a, b, b + n), (a, b + n, a + n)]
    return V, np.array(T)


def rigida(V, T, pieza, hueso='Head', U=None):
    W = np.zeros((len(V), len(HUESOS))); W[:, IH[hueso]] = 1
    return dict(V=np.asarray(V, float), T=np.asarray(T), P=np.full(len(T), PZ[pieza]), W=W, U=np.full((len(T), 3, 2), np.nan) if U is None else U)


def orientar(m, hacia=(0, -1, 0)):
    # que las normales miren (en promedio) hacia ese lado
    if (normales_cara(m['V'], m['T'], False).sum(0) @ np.array(hacia, float)) < 0:
        m['T'] = m['T'][:, ::-1]
        if m.get('U') is not None:
            m['U'] = m['U'][:, ::-1]
    return m


def cabeza(m0, cual='m'):
    # Devuelve (piel de la cabeza con rapado, ojos, iris, cejas y pestañas) ya esculpidos, tamaño original.
    q = CARAS[cual]
    m = recortar(m0, m0['P'] == PZ['cara'])
    # fuera los globos viejos
    for s in (1, -1):
        d = np.linalg.norm(m['V'] - [s * 0.0382, -0.1402, 1.7377], axis=1)
        ojo = np.abs(d - 0.0159) < 0.0009
        m = recortar(m, ~ojo[m['T']].all(1))
    # más malla donde hay detalle: ojos, boca y nariz
    for r in (1.0, 0.55):
        c = m['V'][m['T']].mean(1)
        z = (campana(np.abs(c) * [1, 0, 1], (0.039, 0, 1.737), (0.040 * r, 1, 0.030 * r)) > 0.40) | (campana(c * [1, 0, 1], (0, 0, 1.655), (0.055 * r, 1, 0.022 * r)) > 0.42)
        z &= c[:, 1] < -0.105
        lar = np.linalg.norm(m['V'][m['T']] - m['V'][m['T'][:, [1, 2, 0]]], axis=2).max(1)
        m = subdividir(m, z & (lar > 0.0045))
    V, T = m['V'], m['T']
    esp = lambda x: np.stack([np.abs(x[:, 0]), x[:, 1], x[:, 2]], 1)
    # superficie más limpia (la malla vieja está decimada y se nota en las mejillas)
    front = ss(-0.02, -0.08, V[:, 1]) * ss(1.58, 1.60, V[:, 2])
    det = np.clip(campana(V, (0, -0.18, 1.697), (0.020, 0.030, 0.020)) + campana(V, (0, -0.165, 1.655), (0.040, 0.030, 0.012)) * 1.4 +
                  campana(esp(V), (0.119, -0.01, 1.71), (0.02, 0.04, 0.05)), 0, 1)
    V = suavizar(V, T, (0.35 + 0.65 * front) * (1 - det), 12)
    # orificios de la nariz: eran un hueco recortado; se aplanan (la sombra se pinta)
    naso = campana(esp(V), (0.008, -0.172, 1.687), (0.012, 0.014, 0.0075))
    V = suavizar(V, T, np.zeros(len(V)), 0)
    for _ in range(14):
        A = vecinos(T, len(V)); V = V + np.minimum(naso * 1.3, 1)[:, None] * 0.6 * ((A @ V) / np.maximum(np.asarray(A.sum(1)), 1) - V)
    # cara más angosta abajo y cráneo más chico (cuerpo 'f')
    V[:, 0] *= 1 - (1 - q['craneo']) * ss(1.60, 1.66, V[:, 2])
    V[:, 0] *= 1 - (1 - q['abajo']) * ss(1.715, 1.62, V[:, 2]) * ss(1.565, 1.595, V[:, 2]) * ss(0.03, -0.05, V[:, 1])
    # rasgos grandes
    for c, r, d in q['empujes']:
        for s in ((1, -1) if c[0] else (1,)):
            V = V + campana(V, (c[0] * s, c[1], c[2]), r)[:, None] * np.array([d[0] * s, d[1], d[2]])
    k = campana(V, (0, -0.175, 1.715), (0.022, 0.030, 0.030))
    V[:, 0] *= 1 - k * (1 - q['nariz_fina'])
    for s in (1, -1):                                               # orejas
        k = ss(0.082, 0.092, V[:, 0] * s) * campana(V, (s * 0.10, -0.005, 1.715), (0.05, 0.05, 0.055))
        p = np.array([s * 0.088, -0.01, 1.712]); V = V + k[:, None] * (V - p) * (q['oreja'] - 1)
        if cual == 'f':
            V[:, 0] -= s * k * 0.004
    if q['cuello'] != 1:
        k = ss(1.60, 1.56, V[:, 2]) * ss(1.47, 1.52, V[:, 2])
        V[:, 0] *= 1 - k * (1 - q['cuello']); V[:, 1] = 0.012 + (V[:, 1] - 0.012) * (1 - k * (1 - q['cuello']) * 0.8)
    # labios: volumen y comisuras
    zb = 1.655
    ka = campana(V, (0, -0.172, zb + 0.0055), (0.024, 0.02, 0.0050)); kb = campana(V, (0, -0.170, zb - 0.0065), (0.021, 0.02, 0.0055))
    V[:, 1] -= ka * q['labio'][0] + kb * q['labio'][1]
    V[:, 2] += ka * q['labio'][0] * 0.5 - kb * q['labio'][1] * 0.4
    for s, (af, ar) in zip((-1, 1), q['comisura']):
        k = campana(V, (s * 0.034, -0.150, zb), (0.013, 0.03, 0.011))
        V[:, 0] += s * k * af; V[:, 2] += k * ar
        if ar > 0.003:                                              # pliegue de la media sonrisa
            V[:, 1] -= campana(V, (s * 0.043, -0.140, zb + 0.010), (0.009, 0.03, 0.013)) * 0.0022
    m['V'] = V
    # Ojos: se corta un óvalo grande de piel y se rellena con anillos ordenados que van de la piel al borde del párpado
    # (párpado de arriba con pliegue y canto con espesor). Con la malla vieja, irregular, el párpado salía arrugado.
    piel0 = bvh(V, T)

    def y_piel(x, z):
        h = piel0.ray_cast(Vector((x, -0.30, z)), Vector((0, 1, 0)))
        return h[0].y

    def lazo_fuera(s, a):
        L = lazo_ojo(q, s, a); ce = lazo_ojo(q, s, np.linspace(0, 2 * np.pi, 73)[:-1]).mean(0)
        k = 1.42 + 0.30 * np.maximum(np.sin(a), 0) + 0.10 * np.maximum(-np.sin(a), 0) - 0.12 * np.maximum(-np.cos(a), 0)
        return ce + (L - ce) * k[:, None]
    c = V[T].mean(1); fuera = np.ones(len(T), bool)
    for s in (1, -1):
        L = lazo_fuera(s, np.linspace(0, 2 * np.pi, 181)[:-1]); ce = L.mean(0)
        la = np.arctan2(L[:, 1] - ce[1], (L[:, 0] - ce[0]) * s); o = np.argsort(la)
        an = np.arctan2(V[:, 2] - ce[1], (V[:, 0] - ce[0]) * s)
        rl = np.interp(an, np.r_[la[o] - 2 * np.pi, la[o], la[o] + 2 * np.pi], np.tile(np.linalg.norm(L - ce, axis=1)[o], 3))
        fuera &= ~((np.hypot(V[:, 0] - ce[0], V[:, 2] - ce[1]) < rl) & (V[:, 1] < -0.09))[T].any(1)
    m = recortar(m, fuera)
    n_, comp = sp.csgraph.connected_components(vecinos(m['T'], len(m['V'])))
    m = recortar(m, comp[m['T'][:, 0]] == np.bincount(comp).argmax())
    lazos = [l for l in bordes(m['T']) if len(l) > 12 and abs(abs(m['V'][l, 0].mean()) - q['ojo'][0]) < 0.014 and m['V'][l, 1].mean() < -0.09 and abs(m['V'][l, 2].mean() - 1.737) < 0.02]
    assert len(lazos) == 2, [(len(l), m['V'][l].mean(0)) for l in bordes(m['T'])]
    partes, NA = [m], 36
    for l in lazos:
        V = m['V']; s = np.sign(V[l, 0].mean())
        a = 2 * np.pi * np.arange(NA) / NA
        Li, Lo = lazo_ojo(q, s, a), lazo_fuera(s, a)
        arr = np.maximum(np.sin(a), 0) ** 0.6; aba = np.maximum(-np.sin(a), 0) ** 0.6
        yo = np.array([y_piel(*p) for p in Lo])
        yg = globo(q, s, Li[:, 0], Li[:, 1])
        # (t: 0 borde del párpado, 1 piel; salida hacia adelante arriba y abajo)
        an = []
        an.append(np.c_[(Li + (Li.mean(0) - Li) * 0.04)[:, 0], yg + 0.0022, (Li + (Li.mean(0) - Li) * 0.04)[:, 1]])     # canto, por dentro
        an.append(np.c_[Li[:, 0], yg - 0.0024 - 0.0010 * arr, Li[:, 1]])                                               # borde
        for t, sa, sb in ((0.16, 0.0036, 0.0016), (0.36, 0.0036, 0.0010), (0.50, 0.0006, 0.0002), (0.64, -0.0002, 0.0), (0.84, 0.0002, 0.0)):
            p = Li + (Lo - Li) * t
            yb = np.array([y_piel(*x) for x in p]); g = globo(q, s, p[:, 0], p[:, 1]) - 0.0022
            y = g + (yb - g) * ss(0.05, 0.95, t) - sa * arr - sb * aba
            an.append(np.c_[p[:, 0], y, p[:, 1]])
        Va, Ta = tira(an, True)
        # cremallera entre el último anillo y el borde irregular de la piel
        ce = Li.mean(0); ang = lambda P: np.unwrap(np.arctan2(P[:, 2] - ce[1], (P[:, 0] - ce[0]) * s))
        R = np.array(l); aR = ang(V[R])
        if aR[-1] < aR[0]:
            R = R[::-1]; aR = ang(V[R])
        ult = (len(an) - 1) * NA; aI = ang(Va[ult:])
        k0 = int(np.argmin(np.abs((aR - aI[0] + np.pi) % (2 * np.pi) - np.pi)))
        R = np.roll(R, -k0); aR = ang(V[R]); aR += np.round((aI[0] - aR[0]) / (2 * np.pi)) * 2 * np.pi
        n0 = len(V); Tz = []; i = j = 0
        AR, AI = np.r_[aR, aR[0] + 2 * np.pi], np.r_[aI, aI[0] + 2 * np.pi]
        while i < len(R) or j < NA:
            if j == NA or (i < len(R) and AR[i + 1] <= AI[j + 1]):
                Tz.append((R[i % len(R)], R[(i + 1) % len(R)], n0 + ult + j % NA)); i += 1
            else:
                Tz.append((R[i % len(R)], n0 + ult + (j + 1) % NA, n0 + ult + j % NA)); j += 1
        T2 = np.concatenate([Ta + n0, np.array(Tz)])
        m['V'] = np.concatenate([V, Va]); Wn = np.zeros((len(Va), len(HUESOS))); Wn[:, IH['Head']] = 1
        m['W'] = np.concatenate([m['W'], Wn])
        for bl in (T2[:len(Ta)], T2[len(Ta):]):          # todas mirando hacia adelante
            sg = normales_cara(m['V'], bl, False).sum(0)[1] < 0
            bl = bl if sg else bl[:, ::-1]
            m['T'] = np.concatenate([m['T'], bl]); m['P'] = np.concatenate([m['P'], np.full(len(bl), PZ['cara'])])
            m['U'] = np.concatenate([m['U'], np.full((len(bl), 3, 2), np.nan)])
        # se alisa el empalme
        w = np.zeros(len(m['V'])); w[l] = 0.8; w[n0 + ult - NA:] = 0.5
        m['V'] = suavizar(m['V'], m['T'], w, 4)
    piel = bvh(m['V'], m['T'])

    def sobre(x, z, y0=-0.30):
        h = piel.ray_cast(Vector((x, y0, z)), Vector((0, 1, 0)))
        return h[0].y if h[0] else -0.12
    for s in (1, -1):
        # globo: abanico de anillos
        a = np.linspace(0, 2 * np.pi, 21)[:-1]; an = []
        for r in (0.02, 0.45, 0.8, 1.12):
            L = lazo_ojo(q, s, a); ce = L.mean(0); L = ce + (L - ce) * r
            an.append(np.c_[L[:, 0], globo(q, s, L[:, 0], L[:, 1]), L[:, 1]])
        partes.append(orientar(rigida(*tira(an, True), 'ojos')))
        # iris: casquete apenas por delante del globo
        ix, iz, ir = q['iris']; an = []
        a = np.linspace(0, 2 * np.pi, 21)[:-1]
        for r in (0.01, 0.5, 1.0):
            x = s * ix + np.cos(a) * ir * r; z = iz + np.sin(a) * ir * r
            an.append(np.c_[x, globo(q, s, x, z) - 0.00045 + 0.0002 * r, z])
        partes.append(orientar(rigida(*tira(an, True), 'iris')))
        # línea del párpado de arriba (pestañas): se afina en las puntas; ala = colita hacia afuera
        a = np.linspace(-0.10 if q['ala'] else 0.04, np.pi - 0.10, 19); L = lazo_ojo(q, s, a)
        t = np.linspace(0, 1, 19); g = q['linea'] * (0.30 + 0.70 * np.sin(np.pi * np.clip(t * 0.86 + 0.14, 0, 1)) ** 0.7)
        d = np.gradient(L, axis=0); nr = np.c_[-d[:, 1], d[:, 0]]; nr /= np.linalg.norm(nr, axis=1)[:, None]
        nr *= np.sign((nr * (L - L.mean(0))).sum(1).mean())
        ala = q['ala'] * np.exp(-((t - 0.0) / 0.13) ** 2)
        L = L + np.c_[s * ala, ala * 0.55]
        yb = np.array([min(globo(q, s, *p) - 0.0022, 0) for p in L])
        an = [np.c_[(L - nr * 0.0006)[:, 0], yb + 0.0010, (L - nr * 0.0006)[:, 1]],
              np.c_[(L - nr * 0.0002)[:, 0], yb - 0.0030, (L - nr * 0.0002)[:, 1]],
              np.c_[(L + nr * g[:, None])[:, 0], yb - 0.0022, (L + nr * g[:, None])[:, 1]],
              np.c_[(L + nr * g[:, None] * 1.25)[:, 0], yb + 0.0010, (L + nr * g[:, None] * 1.25)[:, 1]]]
        partes.append(orientar(rigida(*tira(an), 'pestanas')))
        # ceja: tableta con relieve apoyada en la piel
        n = 15; P = np.array(q['ceja']); C = curva(np.c_[P[:, 0] * s, np.zeros(len(P)), P[:, 1]], n)
        h = np.interp(np.linspace(0, len(P) - 1, n), np.arange(len(P)), q['ceja_alto']) * np.r_[0.72, 0.93, np.ones(n - 2)]
        d = np.gradient(C[:, [0, 2]], axis=0); nr = np.c_[-d[:, 1], d[:, 0]]; nr /= np.linalg.norm(nr, axis=1)[:, None]; nr *= np.sign(nr[:, 1:]).mean()
        an = []
        for u, e in ((-1.0, -0.0012), (-0.80, 0.70), (0.05, 1.0), (0.85, 0.55), (1.0, -0.0012)):
            x = C[:, 0] + nr[:, 0] * h * u; z = C[:, 2] + nr[:, 1] * h * u
            y = np.array([sobre(i, j) for i, j in zip(x, z)])
            y = np.convolve(np.r_[y[0], y, y[-1]], [0.25, 0.5, 0.25], 'valid')
            sal = q['ceja_grosor'] * e * (0.45 + 0.55 * np.minimum(h / max(q['ceja_alto']), 1)) if e > 0 else e
            an.append(np.c_[x, y - sal, z])
        partes.append(orientar(rigida(*tira(an), 'cejas')))
    r = unir(*partes)
    r['V0'] = r['V'].copy()        # posición esculpida sin agrandar: con esto se pinta la cara
    return r
