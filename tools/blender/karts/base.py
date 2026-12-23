# Herramientas de modelado por script para Kartazo (karts, pilotos y decorados). Se usan con el módulo bpy sin pantalla:
#   pip install bpy==5.2.3 && python3 tools/blender/karts/armar.py
#
# Todo es de una sola malla por pieza con color por vértice, sin texturas: así cada kart entero (chasis, ruedas y piloto) se
# dibuja de una vez y anda en compus flojas. Cada vértice lleva además `_mat` = (se tiñe con el color del jugador, metal,
# aspereza) y la sombra de contacto (AO) ya calculada y multiplicada en el color.
# Medidas en metros. Los modelos miran a -Y (en el juego, +Z) y Z es arriba.
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

MATE = (0, 0, .85)
GOMA = (0, 0, .95)
PLAST = (0, 0, .45)
BRILLO = (0, 0, .22)
CROMO = (0, 1, .22)
ACERO = (0, .9, .42)
PINTURA = (1, .15, .3)      # se tiñe con el color del jugador
PINTURA2 = (0, .1, .3)      # pintura de color fijo


def hexa(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)  # a lineal


def limpiar():
    for c in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.collections):
        for x in list(c):
            c.remove(x)


class Pieza:
    """Malla que se va armando de a partes. Cada parte guarda color y material por cara."""

    def __init__(self, nombre):
        self.nombre, self.v, self.f, self.c, self.m, self.s = nombre, [], [], [], [], []

    def sumar(self, bm, col, mat, suave=True, tf=None, pintar=None):
        if tf is not None:
            bm.transform(tf)
            if tf.determinant() < 0:
                bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        bm.verts.ensure_lookup_table(); bm.verts.index_update(); bm.normal_update()
        b = len(self.v)
        self.v += [tuple(v.co) for v in bm.verts]
        c = hexa(col) if isinstance(col, str) else col
        for f in bm.faces:
            self.f.append([v.index + b for v in f.verts])
            r = pintar(f.calc_center_median(), f.normal) if pintar else None
            self.c.append((hexa(r) if isinstance(r, str) else r) if r else c)
            self.m.append(mat)
            self.s.append(suave)
        bm.free()
        return self

    def espejo(self, otra=None):
        """Agrega la copia espejada en X de `otra` (o de sí misma)."""
        o = otra or self
        b, nv = len(self.v), len(o.v)
        vs, fs = list(o.v), [list(f) for f in o.f]
        cs, ms, ss = list(o.c), list(o.m), list(o.s)
        self.v += [(-x, y, z) for x, y, z in vs]
        self.f += [[i + b for i in reversed(f)] for f in fs]
        self.c += cs; self.m += ms; self.s += ss
        return self

    def juntar(self, o, tf=None):
        b = len(self.v)
        self.v += [tuple(tf @ Vector(p)) for p in o.v] if tf else list(o.v)
        self.f += [[i + b for i in f] for f in o.f]
        self.c += o.c; self.m += o.m; self.s += o.s
        return self

    def objeto(self, ao=True, col=None, dist=.6, oscuro=.42, tapan=(), piso=None, rayos=40, angulo=38):
        me = bpy.data.meshes.new(self.nombre)
        me.from_pydata(self.v, [], self.f)
        me.polygons.foreach_set('use_smooth', self.s)
        me.update()
        ob = bpy.data.objects.new(self.nombre, me)
        (col or bpy.context.scene.collection).objects.link(ob)
        # aristas vivas donde el ángulo es grande, el resto redondeado
        bm = bmesh.new(); bm.from_mesh(me)
        lim = math.radians(angulo)
        for e in bm.edges:
            e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > lim)
        bm.to_mesh(me); bm.free()
        a = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
        m = me.attributes.new('_mat', 'FLOAT_VECTOR', 'CORNER')
        luz = calcular_ao(self, dist, oscuro, tapan, piso, rayos) if ao else np.ones(len(self.v))
        cols = np.ones((len(me.loops), 4), np.float32); mats = np.zeros((len(me.loops), 3), np.float32)
        for p, c, mm in zip(me.polygons, self.c, self.m):
            for li in p.loop_indices:
                l = luz[me.loops[li].vertex_index]
                cols[li, :3] = (c[0] * l, c[1] * l, c[2] * l)
                mats[li] = mm
        a.data.foreach_set('color', np.clip(cols, 0, 1).ravel())
        m.data.foreach_set('vector', mats.ravel())
        me.color_attributes.active_color = a
        me.color_attributes.render_color_index = 0
        return ob


def calcular_ao(p, dist, oscuro, tapan=(), piso=None, rayos=40):
    """Cuánto cielo ve cada vértice (de `oscuro` a 1). `tapan`: otras piezas que también hacen sombra."""
    V, F = [Vector(v) for v in p.v], [list(f) for f in p.f]
    for o in tapan:
        b = len(V); V += [Vector(v) for v in o.v]; F += [[i + b for i in f] for f in o.f]
    if piso is not None:
        b = len(V); V += [Vector((x, y, piso)) for x, y in ((-60, -60), (60, -60), (60, 60), (-60, 60))]; F.append([b, b + 1, b + 2, b + 3])
    bvh = BVHTree.FromPolygons(V, F)
    nor = [Vector() for _ in p.v]
    for f in p.f:
        q = [V[i] for i in f]
        n = Vector()
        for i in range(len(q)):
            a, b = q[i], q[(i + 1) % len(q)]
            n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
        for i in f:
            nor[i] += n
    ga, dirs = math.pi * (3 - math.sqrt(5)), []
    for i in range(rayos):
        z = math.sqrt((i + .5) / rayos); r = math.sqrt(1 - z * z)
        dirs.append((r * math.cos(ga * i), r * math.sin(ga * i), z))
    out = np.ones(len(p.v))
    for i, n in enumerate(nor):
        if n.length < 1e-9:
            continue
        n.normalize()
        t = n.orthogonal().normalized(); b = n.cross(t); o = V[i] + n * .004
        s = 0
        for d in dirs:
            w = t * d[0] + b * d[1] + n * d[2]
            h = bvh.ray_cast(o, w, dist)
            s += 1 if h[0] is None else min(1, (h[3] / dist) ** .7)
        out[i] = oscuro + (1 - oscuro) * (s / rayos) ** .9
    return out


# ---------- formas ----------
def T(loc=(0, 0, 0), rot=(0, 0, 0), esc=1):
    e = (esc, esc, esc) if isinstance(esc, (int, float)) else esc
    return Matrix.Translation(loc) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*e, 1))


def caja(p, dim, loc, col, mat=PLAST, rot=(0, 0, 0), bisel=.03, seg=2, afina=None, pintar=None):
    """Caja con aristas redondeadas. afina = (x, y): cuánto se achica la cara de arriba."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = (afina if afina and v.co.z > 0 else (1, 1))
        v.co = Vector((v.co.x * dim[0] * k[0], v.co.y * dim[1] * k[1], v.co.z * dim[2]))
    if bisel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bisel, min(dim) * .49), segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    return p.sumar(bm, col, mat, True, T(loc, rot), pintar)


def bola(p, dim, loc, col, mat=PLAST, rot=(0, 0, 0), seg=16, an=10, forma=None, pintar=None):
    """Elipsoide de semiejes `dim`. forma(Vector unitario) -> Vector para deformarlo antes de escalar."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=an, radius=1)
    if forma:
        for v in bm.verts:
            v.co = forma(v.co.copy())
    return p.sumar(bm, col, mat, True, T(loc, rot, dim), pintar)


def cil(p, r, h, loc, col, mat=PLAST, rot=(0, 0, 0), seg=16, bisel=.02, r2=None, nb=2, pintar=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bisel:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if any(len(f.verts) > 4 for f in e.link_faces)], offset=bisel, segments=nb, profile=.5, affect='EDGES', clamp_overlap=True)
    return p.sumar(bm, col, mat, True, T(loc, rot), pintar)


def torno(p, perfil, loc, col, mat=PLAST, rot=(0, 0, 0), seg=20, pintar=None, esc=1):
    """Gira un perfil [(radio, altura), …] alrededor de Z."""
    bm = bmesh.new()
    filas = []
    for r, z in perfil:
        filas.append([bm.verts.new((0, 0, z))] if r < 1e-5 else [bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in (2 * math.pi * k / seg for k in range(seg))])
    for a, b in zip(filas, filas[1:]):
        for k in range(seg):
            j = (k + 1) % seg
            q = [a[k % len(a)], a[j % len(a)], b[j % len(b)], b[k % len(b)]]
            q = [v for i, v in enumerate(q) if v not in q[:i]]
            if len(q) > 2:
                bm.faces.new(q)
    return p.sumar(bm, col, mat, True, T(loc, rot, esc), pintar)


def curva(pts, n=6, cerrada=False):
    """Suaviza una lista de puntos (Catmull-Rom)."""
    P = [Vector(q) for q in pts]
    if len(P) < 3:
        return P
    out, N = [], len(P)
    for i in range(N if cerrada else N - 1):
        g = (lambda j: P[j % N]) if cerrada else (lambda j: P[max(0, min(N - 1, j))])
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n):
            t = k / n
            out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not cerrada:
        out.append(P[-1])
    return out


def tubo(p, pts, r, col, mat=ACERO, seg=8, n=5, cerrada=False, punta=True, pintar=None, achata=1):
    """Caño por los puntos. r: número o función(t de 0 a 1)."""
    C = curva(pts, n, cerrada) if n > 1 else [Vector(q) for q in pts]
    bm = bmesh.new(); filas = []; N = len(C); nor = None
    for i, q in enumerate(C):
        t = (C[(i + 1) % N] - C[i - 1]) if cerrada else (C[min(N - 1, i + 1)] - C[max(0, i - 1)])
        t.normalize()
        if nor is None:
            nor = t.cross(Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((0, 1, 0))).normalized()
        nor = (nor - t * nor.dot(t)).normalized(); b = t.cross(nor)
        rr = r(i / (N - 1)) if callable(r) else r
        filas.append([bm.verts.new(q + (nor * math.cos(a) + b * math.sin(a) * achata) * rr) for a in (2 * math.pi * k / seg for k in range(seg))])
    for i in range(N if cerrada else N - 1):
        a, b = filas[i], filas[(i + 1) % N]
        for k in range(seg):
            j = (k + 1) % seg
            bm.faces.new((a[k], a[j], b[j], b[k]))
    if punta and not cerrada:
        bm.faces.new(list(reversed(filas[0]))); bm.faces.new(filas[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return p.sumar(bm, col, mat, True, None, pintar)


def loft(p, cortes, col, mat=PINTURA, seg=20, eje='y', tapas=True, pintar=None, tf=None, n=4, domo=0):
    """Piel sobre cortes ovalados. Cada corte: (posición en el eje, centro x, centro z, semiancho, semialto, cuadrado).
    cuadrado: 2 = elipse, 4 o más = rectángulo redondeado. Entre cortes se suaviza."""
    K = [np.array(c, float) for c in cortes]
    if n > 1:
        f = []
        for i in range(len(K) - 1):
            a, b, c, d = K[max(0, i - 1)], K[i], K[i + 1], K[min(len(K) - 1, i + 2)]
            for k in range(n):
                t = k / n
                f.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        K = f + [K[-1]]
    if domo:  # punta final redonda en vez de tapa chata
        y, cx, cz, a, h, q = K[-1]; s = 1 if K[-1][0] > K[0][0] else -1
        K = list(K) + [np.array((y + s * domo * min(a, h) * math.sin(w), cx, cz, a * math.cos(w), h * math.cos(w), q)) for w in (.35, .75, 1.1, 1.38)]
    bm = bmesh.new(); filas = []
    for y, cx, cz, a, h, q in K:
        a, h, q = max(a, .002), max(h, .002), max(q, 1.2)
        fila = []
        for k in range(seg):
            w = 2 * math.pi * k / seg + math.pi / seg
            c, s = math.cos(w), math.sin(w)
            x, z = cx + a * math.copysign(abs(c) ** (2 / q), c), cz + h * math.copysign(abs(s) ** (2 / q), s)
            fila.append(bm.verts.new({'y': (x, y, z), 'z': (x, z, y), 'x': (y, x, z)}[eje]))
        filas.append(fila)
    for a, b in zip(filas, filas[1:]):
        for k in range(seg):
            j = (k + 1) % seg
            bm.faces.new((a[k], a[j], b[j], b[k]))
    if tapas:
        bm.faces.new(filas[0]); bm.faces.new(filas[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return p.sumar(bm, col, mat, True, tf, pintar)


def placa(p, contorno, espesor, loc, col, mat=PLAST, rot=(0, 0, 0), bisel=.02, seg=2, pintar=None):
    """Polígono 2D (en X-Z, mirando a -Y) con espesor y cantos redondeados."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, -espesor / 2, z)) for x, z in contorno])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, espesor, 0), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bisel:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if any(len(g.verts) > 4 or abs(g.normal.y) > .9 for g in e.link_faces)], offset=bisel, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    return p.sumar(bm, col, mat, True, T(loc, rot), pintar)


def toro(p, R, r, loc, col, mat=PLAST, rot=(0, 0, 0), seg=20, an=8, pintar=None):
    return tubo_tf(p, [(R * math.cos(a), R * math.sin(a), 0) for a in (2 * math.pi * k / seg for k in range(seg))], r, col, mat, an, T(loc, rot), pintar)


def tubo_tf(p, pts, r, col, mat, an, tf, pintar=None):
    q = Pieza('x')
    tubo(q, pts, r, col, mat, seg=an, n=1, cerrada=True)
    if pintar:
        q.c = [hexa(pintar(Vector(q.v[f[0]]), None) or col) for f in q.f]
    return p.juntar(q, tf)


def vacio(nombre, loc, col=None):
    o = bpy.data.objects.new(nombre, None)
    o.location = loc
    (col or bpy.context.scene.collection).objects.link(o)
    return o


def exportar(ruta):
    m = bpy.data.materials.new('kartazo')
    m.use_nodes = True
    nt = m.node_tree
    at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Color'
    nt.links.new(at.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    n = 0
    for o in bpy.data.objects:
        if o.type == 'MESH':
            o.data.materials.clear(); o.data.materials.append(m)
            n += sum(len(f.vertices) - 2 for f in o.data.polygons)
    bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', export_yup=True, export_attributes=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_apply=False)
    print(ruta, n, 'triángulos')
