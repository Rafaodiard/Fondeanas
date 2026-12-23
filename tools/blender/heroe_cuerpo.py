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


