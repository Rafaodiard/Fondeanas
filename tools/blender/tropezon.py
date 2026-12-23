# Adornos y piezas de Gran Tropezón (public/juegos/obstaculos/), con el bpy de pip y sin ventana. Desde la raíz del repo:
#   python3 tools/blender/tropezon.py /tmp/tropezon.glb
#   npx gltf-transform meshopt /tmp/tropezon.glb public/juegos/obstaculos/modelos/tropezon.glb
#
# Las medidas van en las coordenadas del juego: x a la derecha, y para arriba, -z hacia adelante, en metros. Cada modelo es
# una sola malla con el color en los vértices (color × sombra de contacto calculada con rayos): en el juego todo se dibuja
# con un material solo.
import sys, math, random
import bpy, bmesh
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

SALIDA = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
PI = math.pi

COL = dict(blanco='#fff8ee', crema='#ffe9c4', rojo='#f0413f', rojo2='#c72b3a', naranja='#ff8a2b', amarillo='#ffc928', oro='#ffb800', celeste='#58c8ff',
           azul='#2f6df0', azul2='#2748b0', violeta='#8a4df0', rosa='#ff6fb1', verde='#58c94c', verde2='#2f9e4f', menta='#5fe0b8', madera='#c98a4b', madera2='#9a6234',
           gris='#8d98ad', gris2='#5d6780', oscuro='#2a2f45', negro='#171a28', arena='#f3cf8a', roca='#c8794a', roca2='#a55c3c', nieve='#f4fbff', choco='#6b3f26', masa='#e0a35c',
           maiz='#ffdf8e', piel='#fff3d6')


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


class Modelo:
    """Junta piezas en un bmesh. Cada cara guarda su color."""

    def __init__(self, nombre):
        self.nombre, self.partes = nombre, []

    def sumar(self, bm, color, liso=True):
        for f in bm.faces:
            f.smooth = liso
        self.partes.append((bm, color))
        return bm

    # --- piezas básicas (p: centro; r: giros x, y, z en radianes, orden Y·X·Z como el juego)
    @staticmethod
    def mat(p=(0, 0, 0), r=(0, 0, 0), s=(1, 1, 1)):
        return Matrix.Translation(p) @ Matrix.Rotation(r[1], 4, 'Y') @ Matrix.Rotation(r[0], 4, 'X') @ Matrix.Rotation(r[2], 4, 'Z') @ Matrix.Diagonal((*s, 1))

    def caja(self, p, d, color, b=0.06, r=(0, 0, 0), seg=2, chico=1.0):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            k = chico if v.co.y > 0 else 1
            v.co = Vector((v.co.x * d[0] * k, v.co.y * d[1], v.co.z * d[2] * k))
        if b:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(b, min(d) * 0.45), segments=seg, profile=0.5, affect='EDGES')
        bm.transform(self.mat(p, r))
        return self.sumar(bm, color)

    def torno(self, perfil, color, p=(0, 0, 0), r=(0, 0, 0), seg=24, gajos=None):
        """perfil: [(radio, y)] de abajo hacia arriba. gajos: función ángulo → color, para rayas."""
        bm = bmesh.new()
        anillos = []
        for R, y in perfil:
            if R < 1e-5:
                anillos.append([bm.verts.new((0, y, 0))])
            else:
                anillos.append([bm.verts.new((math.cos(2 * PI * k / seg) * R, y, math.sin(2 * PI * k / seg) * R)) for k in range(seg)])
        porcolor = {}
        for a, b in zip(anillos, anillos[1:]):
            for k in range(seg):
                q = (k + 1) % seg
                if len(a) == 1 and len(b) == 1:
                    continue
                vs = [a[0], b[k], b[q]] if len(a) == 1 else [a[k], b[0], a[q]] if len(b) == 1 else [a[k], b[k], b[q], a[q]]
                f = bm.faces.new(vs)
                if gajos:
                    porcolor[f.index if f.index >= 0 else id(f)] = 0
                    f.material_index = gajos(k)
        for an, s in ((anillos[0], 1), (anillos[-1], -1)):
            if len(an) > 1:
                bm.faces.new(an if s > 0 else an[::-1])
        bm.transform(self.mat(p, r))
        return self.sumar(bm, color)

    def esfera(self, p, R, color, s=(1, 1, 1), sub=2, r=(0, 0, 0)):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=R)
        bm.transform(self.mat(p, r, s))
        return self.sumar(bm, color)

    def tubo(self, pts, R, color, seg=8, puntas=True):
        bm = bmesh.new()
        pts = [Vector(q) for q in pts]
        prev = None
        for i, q in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            u = t.cross(Vector((0, 1, 0)) if abs(t.y) < 0.95 else Vector((1, 0, 0))).normalized()
            v = t.cross(u)
            rr = R[i] if isinstance(R, (list, tuple)) else R
            an = [bm.verts.new(q + (u * math.cos(2 * PI * k / seg) + v * math.sin(2 * PI * k / seg)) * rr) for k in range(seg)]
            if prev:
                for k in range(seg):
                    bm.faces.new((prev[k], prev[(k + 1) % seg], an[(k + 1) % seg], an[k]))
            elif puntas:
                bm.faces.new(an[::-1])
            prev = an
        if puntas:
            bm.faces.new(prev)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return self.sumar(bm, color)

    def plancha(self, pts, grueso, color, p=(0, 0, 0), r=(0, 0, 0), b=0.03, liso=True):
        """Contorno 2D en x, y, con espesor en z."""
        bm = bmesh.new()
        f = bm.faces.new([bm.verts.new((x, y, -grueso / 2)) for x, y in pts])
        e = bmesh.ops.extrude_face_region(bm, geom=[f])
        for v in e['geom']:
            if isinstance(v, bmesh.types.BMVert):
                v.co.z += grueso
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if b:
            bmesh.ops.bevel(bm, geom=[q for q in bm.edges if abs(q.verts[0].co.z - q.verts[1].co.z) < 1e-6], offset=b, segments=1, affect='EDGES')
        bm.transform(self.mat(p, r))
        return self.sumar(bm, color, liso)

    def pochoclo(self, p, R, color='blanco', semilla=1, bollos=7, sub=2, aplasta=1.0, color2='maiz'):
        """Un pochoclo: bollos redondos apretados alrededor de un centro, con la cascarita del maíz asomando."""
        az = random.Random(semilla)
        for k in range(bollos):
            a = k * 2.399963
            y = 1 - 2 * (k + 0.5) / bollos
            q = math.sqrt(max(0, 1 - y * y))
            f = R * (0.52 + az.random() * 0.12)
            c = Vector((math.cos(a) * q, y * aplasta, math.sin(a) * q)) * R * 0.62
            bm = self.esfera(Vector(p) + c, f, color, s=(1, 0.92, 1), sub=sub)
            for v in bm.verts:
                d = noise.noise(v.co * (2.6 / R) + Vector((semilla * 7.3, k, 0))) * 0.10 * R
                v.co += (v.co - Vector(p) - c).normalized() * d
        self.esfera(p, R * 0.66, color2, sub=1)

    def terminar(self, ao=0.65, alcance=None, piso=True):
        me = bpy.data.meshes.new(self.nombre)
        todo = bmesh.new()
        capa = todo.loops.layers.float_color.new('Color')
        for bm, color in self.partes:
            cols = [lin(COL[c]) for c in (color if isinstance(color, (list, tuple)) else [color])]
            mapa = {v: todo.verts.new(v.co) for v in bm.verts}
            for f in bm.faces:
                try:
                    n = todo.faces.new([mapa[v] for v in f.verts])
                except ValueError:
                    continue
                n.smooth = f.smooth
                c = cols[f.material_index % len(cols)]
                for lp in n.loops:
                    lp[capa] = (*c, 1)
            bm.free()
        bmesh.ops.triangulate(todo, faces=[f for f in todo.faces if len(f.verts) > 4])
        todo.normal_update()
        # sombra de contacto: rayos cortos alrededor de cada vértice contra el propio modelo (y el piso)
        arbol = BVHTree.FromBMesh(todo)
        caja_ = [min(v.co.y for v in todo.verts), max((v.co - w.co).length for v in list(todo.verts)[::max(1, len(todo.verts) // 60)] for w in list(todo.verts)[::max(1, len(todo.verts) // 60)])]
        L = alcance or caja_[1] * 0.22
        dirs = []
        for k in range(28):
            y = (k + 0.5) / 28
            a = k * 2.399963
            q = math.sqrt(1 - y * y)
            dirs.append(Vector((math.cos(a) * q, math.sin(a) * q, y)))
        for v in todo.verts:
            n = v.normal if v.normal.length > 0.1 else Vector((0, 1, 0))
            m = n.to_track_quat('Z', 'Y').to_matrix()
            o = v.co + n * 0.012 * max(1, L)
            t = 0
            for d in dirs:
                w = m @ d
                h = arbol.ray_cast(o, w, L)
                dist = h[3] if h[0] is not None else None
                if piso and w.y < -0.05:
                    e = (o.y - caja_[0]) / -w.y
                    if e < L and (dist is None or e < dist):
                        dist = max(0, e)
                if dist is not None:
                    t += 1 - dist / L
            k = 1 - ao * t / len(dirs)
            for lp in v.link_loops:
                c = lp[capa]
                lp[capa] = (c[0] * k, c[1] * k * (0.985 + 0.015 * k), c[2] * (k * 0.94 + 0.06), 1)
        # al espacio de Blender: el exportador lo devuelve a y para arriba
        todo.transform(Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        todo.to_mesh(me)
        me.color_attributes.active_color = me.color_attributes['Color']
        me.shade_smooth() if False else None
        try:
            me.set_sharp_from_angle(angle=math.radians(38))
        except Exception:
            pass
        me.materials.append(MAT)
        ob = bpy.data.objects.new(self.nombre, me)
        bpy.context.scene.collection.objects.link(ob)
        print(self.nombre, sum(len(f.vertices) - 2 for f in me.polygons), 'triángulos')
        return ob


MAT = bpy.data.materials.new('Tropezon')
MAT.use_nodes = True
_n = MAT.node_tree.nodes.new('ShaderNodeVertexColor')
_n.layer_name = 'Color'
MAT.node_tree.links.new(_n.outputs['Color'], MAT.node_tree.nodes['Principled BSDF'].inputs['Base Color'])


def rayas(a, b, cada=1):
    return lambda k: (k // cada) % 2


# ---------------------------------------------------------------- arcos y carrera
def arco(nombre, c1, c2, alto=7.5, ancho=26.0, letras=None):
    M = Modelo(nombre)
    w = ancho / 2
    for s in (-1, 1):
        M.torno([(1.5, 0), (1.5, 0.5), (1.25, 0.75), (1.05, 0.9)], c2, p=(s * w, 0, 0), seg=20)
        n = 9
        for k in range(n):                                       # columna inflable de anillos
            y0 = 0.8 + k * (alto - 0.8) / n
            h = (alto - 0.8) / n
            M.torno([(0.86, y0), (1.08, y0 + h * 0.22), (1.12, y0 + h * 0.5), (1.08, y0 + h * 0.78), (0.86, y0 + h)], c1 if k % 2 else 'blanco', p=(s * w, 0, 0), seg=18)
    n = 22                                                        # arco de arriba, también inflable
    for k in range(n):
        a0, a1 = PI * k / n, PI * (k + 1) / n
        pts, rr = [], []
        for q in (0, 0.22, 0.5, 0.78, 1):
            a = a0 + (a1 - a0) * q
            pts.append((-math.cos(a) * w, alto + math.sin(a) * 3.6, 0))
            rr.append({0: 0.86, 1: 0.86}.get(q, 1.1 if q == 0.5 else 1.06))
        M.tubo(pts, rr, c1 if k % 2 else 'blanco', seg=14)
    M.caja((0, alto + 1.7, 0), (13.6, 3.0, 0.9), c2, b=0.3, seg=3)
    M.caja((0, alto + 1.7, 0.42), (12.8, 2.3, 0.3), 'blanco', b=0.12)
    M.caja((0, alto + 1.7, -0.42), (12.8, 2.3, 0.3), 'blanco', b=0.12)
    for s in (-1, 1):
        M.pochoclo((s * 7.4, alto + 3.1, 0), 0.95, semilla=3 + s, sub=2)
        M.tubo([(s * 5, alto + 3.1, 0), (s * 5, alto + 4.4, 0)], 0.12, 'gris', seg=6)
    M.terminar(ao=0.55, alcance=2.2)


arco('arco_salida', 'celeste', 'azul')
arco('arco_meta', 'rojo', 'amarillo', alto=8.2)

M = Modelo('bandera')
M.torno([(0.42, 0), (0.42, 0.16), (0.2, 0.3), (0.075, 0.42), (0.075, 3.5), (0.0, 3.5)], 'blanco', seg=10)
M.esfera((0, 3.62, 0), 0.19, 'oro', sub=2)
M.plancha([(0.05, 3.42), (0.75, 3.36), (1.65, 3.0), (0.8, 2.5), (0.05, 2.42)], 0.09, 'amarillo', b=0.03)
M.terminar(ao=0.4, alcance=0.8)

M = Modelo('veleta')
M.torno([(0.95, 0), (0.98, 0.18), (0.7, 0.42), (0.0, 0.62)], 'rojo', seg=20)
M.tubo([(0, 0.5, 0), (0, 1.5, 0)], 0.07, 'gris', seg=6)
M.plancha([(-0.9, 1.35), (-0.55, 1.45), (0.45, 1.45), (0.45, 1.65), (0.95, 1.3), (0.45, 0.98), (0.45, 1.18), (-0.55, 1.18), (-0.9, 1.05), (-0.72, 1.2)], 0.1, 'oro', b=0.025)
M.terminar(ao=0.4, alcance=0.7)

# ---------------------------------------------------------------- obstáculos (piezas que se ven; el choque es de fisica.js)
M = Modelo('martillo')                                           # pivote arriba, cabeza 7,9 m más abajo
M.tubo([(0, 0.3, 0), (0, -6.9, 0)], 0.21, 'gris', seg=10)
for k in range(4):
    M.torno([(0.3, -1.1 - k * 1.5), (0.33, -1.0 - k * 1.5), (0.33, -0.8 - k * 1.5), (0.3, -0.7 - k * 1.5)], 'amarillo', seg=12)
M.torno([(0.0, -1.75), (0.95, -1.72), (1.2, -1.58), (1.3, -1.3), (1.18, -1.1), (1.12, -1.0), (1.12, 1.0), (1.18, 1.1), (1.3, 1.3), (1.2, 1.58), (0.95, 1.72), (0.0, 1.75)], 'rojo', p=(0, -7.9, 0), r=(0, 0, PI / 2), seg=28)
for s in (-1, 1):
    M.torno([(1.14, s * 0.55 - 0.2), (1.2, s * 0.55 - 0.14), (1.2, s * 0.55 + 0.14), (1.14, s * 0.55 + 0.2)], 'blanco', p=(0, -7.9, 0), r=(0, 0, PI / 2), seg=28)
    M.torno([(0.62, 1.72), (0.6, 1.8), (0.0, 1.82)] if s > 0 else [(0.0, -1.82), (0.6, -1.8), (0.62, -1.72)], 'amarillo', p=(0, -7.9, 0), r=(0, 0, PI / 2), seg=20)
M.torno([(0.42, -7.0), (0.5, -6.8), (0.36, -6.5)], 'gris2', seg=14)
M.torno([(0.0, -0.4), (0.42, -0.4), (0.5, -0.3), (0.5, 0.3), (0.42, 0.4), (0.0, 0.4)], 'gris2', r=(PI / 2, 0, 0), seg=18)
M.terminar(ao=0.5, alcance=1.2, piso=False)

M = Modelo('puno')                                               # guante de boxeo que mira a -x, centro en el medio
M.esfera((-0.35, 0.1, 0), 1.22, 'rojo', s=(0.95, 0.88, 1.22), sub=3)
M.esfera((-0.2, -0.45, 0), 1.0, 'rojo', s=(0.95, 0.62, 1.3), sub=3)
M.esfera((-0.15, 0.35, -1.12), 0.58, 'rojo', s=(1.35, 0.85, 0.75), sub=2)
M.torno([(0.98, -0.45), (1.06, -0.35), (1.06, 0.4), (0.96, 0.5)], 'blanco', p=(0.95, 0, 0), r=(0, 0, PI / 2), seg=24)
M.torno([(1.0, -0.12), (1.11, -0.06), (1.11, 0.06), (1.0, 0.12)], 'amarillo', p=(0.95, 0, 0), r=(0, 0, PI / 2), seg=24)
M.torno([(0.62, -0.7), (0.62, 0.3)], 'gris2', p=(1.75, 0, 0), r=(0, 0, PI / 2), seg=16)
n = 26                                                            # resorte detrás del guante
M.tubo([(1.7 + 7.2 * k / (n * 4), math.sin(k * 2 * PI / 13) * 0.52, math.cos(k * 2 * PI / 13) * 0.52) for k in range(n * 4 + 1)], 0.1, 'gris', seg=6)
M.terminar(ao=0.5, alcance=1.1, piso=False)

M = Modelo('prensa')                                              # 6,6 x 2,2 x 3,6
M.caja((0, 0.15, 0), (6.6, 1.9, 3.6), 'rojo', b=0.28, seg=3)
M.caja((0, -0.86, 0), (6.4, 0.5, 3.4), 'gris2', b=0.12)
for s in (-1, 1):
    for k in range(6):
        M.caja((-2.75 + k * 1.1, 0.15, s * 1.79), (0.5, 1.2, 0.14), 'amarillo' if k % 2 else 'blanco', b=0.04, r=(0, 0, -0.45))
    M.caja((s * 3.32, 0.15, 0), (0.12, 1.1, 2.2), 'amarillo', b=0.04)
M.torno([(1.3, 1.05), (1.3, 1.35), (1.0, 1.5)], 'gris2', seg=20)
M.torno([(0.72, 1.4), (0.72, 8.2)], 'gris', seg=18)
for k in range(4):
    M.torno([(0.78, 2.4 + k * 1.5), (0.86, 2.5 + k * 1.5), (0.86, 2.7 + k * 1.5), (0.78, 2.8 + k * 1.5)], 'gris2', seg=18)
M.terminar(ao=0.5, alcance=1.3, piso=False)

M = Modelo('soplador')                                            # turbina que tira aire caliente para arriba
M.torno([(2.2, -2.2), (2.9, -1.6), (3.1, -0.6), (3.2, 0.5), (3.35, 0.7), (3.35, 0.95), (3.05, 1.05), (2.85, 0.9), (2.7, 0.2), (2.6, 0.0)], 'azul', seg=32)
M.torno([(0.0, 0.05), (2.62, 0.05)], 'oscuro', seg=32)
M.torno([(3.2, 0.1), (3.28, 0.16), (3.28, 0.34), (3.2, 0.4)], 'amarillo', seg=32)
for k in range(8):
    a = k * PI / 4
    M.caja((math.cos(a) * 1.45, 0.42, math.sin(a) * 1.45), (2.5, 0.09, 0.85), 'amarillo' if k % 2 else 'naranja', b=0.03, r=(0.45, -a, 0))
M.torno([(0.55, 0.1), (0.55, 0.65), (0.3, 0.9), (0.0, 0.95)], 'rojo', seg=18)
M.tubo([(0, -2.1, 0), (0, -9, 0)], [1.3, 0.7], 'gris2', seg=14)
M.terminar(ao=0.55, alcance=1.8, piso=False)

M = Modelo('molino_torre')                                        # el eje queda a 4,72 m y mira a -z
M.torno([(2.5, 0.0), (2.5, 0.35), (2.2, 0.55), (1.95, 2.4), (1.6, 5.2), (1.5, 6.1)], 'crema', seg=20)
M.torno([(2.55, -9.0), (2.55, 0.05)], 'roca', seg=14)
M.torno([(1.95, 6.0), (2.0, 6.2), (1.7, 6.6), (0.9, 8.0), (0.0, 8.9)], 'rojo', seg=20)
for y in (1.6, 3.6):
    M.torno([(2.1 - (y - 1.6) * 0.19, y - 0.1), (2.17 - (y - 1.6) * 0.19, y), (2.08 - (y - 1.6) * 0.19, y + 0.1)], 'madera', seg=20)
M.caja((0, 1.15, -2.12), (1.2, 2.0, 0.3), 'madera2', b=0.1); M.esfera((0.35, 1.15, -2.3), 0.09, 'oro', sub=1)
for a in (0.9, -0.9, 2.4):
    M.caja((math.sin(a) * 1.78, 3.3, -math.cos(a) * 1.78), (0.8, 0.95, 0.3), 'blanco', b=0.08, r=(0, -a, 0)); M.caja((math.sin(a) * 1.86, 3.3, -math.cos(a) * 1.86), (0.56, 0.7, 0.25), 'celeste', b=0.05, r=(0, -a, 0))
M.tubo([(0, 4.72, -1.2), (0, 4.72, -2.4)], 0.3, 'madera2', seg=10)
M.terminar(ao=0.55, alcance=1.6, piso=False)

M = Modelo('canon')                                               # de papelitos
M.torno([(0.55, 0), (0.62, 0.12), (0.5, 0.3), (0.0, 0.36)], 'azul2', seg=16)
M.torno([(0.0, -0.7), (0.4, -0.66), (0.52, -0.4), (0.44, 0.0), (0.42, 0.7), (0.52, 0.86), (0.54, 1.0), (0.44, 1.02), (0.36, 0.8), (0.0, 0.7)], 'violeta', p=(0, 0.85, 0), r=(-0.45, 0, 0), seg=18)
for k in range(3):
    M.torno([(0.44, -0.1 + k * 0.32), (0.475, -0.05 + k * 0.32), (0.475, 0.06 + k * 0.32), (0.44, 0.1 + k * 0.32)], 'amarillo', p=(0, 0.85, 0), r=(-0.45, 0, 0), seg=18)
for s in (-1, 1):
    M.torno([(0.0, -0.09), (0.42, -0.09), (0.46, 0), (0.42, 0.09), (0.0, 0.09)], 'rojo', p=(s * 0.58, 0.46, 0.05), r=(0, 0, PI / 2), seg=16)
M.terminar(ao=0.5, alcance=0.6)

M = Modelo('tribuna')                                             # gradas curvas: el público lo pone el juego
for k in range(4):
    M.caja((0, 0.45 + k * 0.95, k * -1.7), (21 - k * 0.6, 0.95 + 0.02, 1.8), 'azul' if k % 2 else 'azul2', b=0.12)
    M.caja((0, 0.98 + k * 0.95, k * -1.7 + 0.1), (20.6 - k * 0.6, 0.12, 1.4), 'celeste' if k % 2 else 'blanco', b=0.05)
M.caja((0, 2.2, -6.4), (21.6, 6.4, 0.7), 'violeta', b=0.25)
for s in (-1, 1):
    M.torno([(0.35, 0), (0.35, 7.6), (0.0, 7.9)], 'blanco', p=(s * 10.9, 0, -6.2), seg=14); M.esfera((s * 10.9, 8.1, -6.2), 0.55, 'oro', sub=2)
    M.torno([(0.35, 0), (0.35, 5.6), (0.0, 5.8)], 'blanco', p=(s * 10.9, 0, 0.4), seg=14)
for k in range(14):                                              # toldo a rayas con volados
    x = -10.4 + (k + 0.5) * 20.8 / 14
    M.caja((x, 6.7, -3.0), (20.8 / 14 + 0.02, 0.18, 7.4), 'rojo' if k % 2 else 'blanco', b=0.0, r=(-0.17, 0, 0))
    M.torno([(0.0, -0.09), (0.74, -0.09), (0.74, 0.09), (0.0, 0.09)], 'rojo' if k % 2 else 'blanco', p=(x, 6.05, 0.72), r=(PI / 2, 0, 0), seg=14)
M.terminar(ao=0.5, alcance=2.0)

# ---------------------------------------------------------------- pochoclos y premios
M = Modelo('hincha')                                              # el público: un pochoclo con cara (mira a +z)
M.pochoclo((0, 0.78, 0), 0.62, semilla=5, bollos=9, sub=2)
for s in (-1, 1):
    M.esfera((s * 0.2, 0.86, 0.6), 0.115, 'negro', s=(0.8, 1.15, 0.5), sub=2); M.esfera((s * 0.2 + 0.035, 0.92, 0.655), 0.035, 'blanco', sub=1)
    M.tubo([(s * 0.5, 0.75, 0.1), (s * 0.82, 1.0, 0.15), (s * 0.95, 1.35, 0.15)], 0.075, 'maiz', seg=6); M.esfera((s * 0.96, 1.42, 0.15), 0.13, 'blanco', sub=1)
    M.tubo([(s * 0.2, 0.3, 0), (s * 0.22, 0.04, 0.02)], 0.085, 'maiz', seg=6); M.esfera((s * 0.23, 0.06, 0.08), 0.13, 'rojo', s=(0.9, 0.6, 1.3), sub=1)
M.tubo([(-0.14, 0.62, 0.62), (-0.07, 0.555, 0.665), (0, 0.535, 0.675), (0.07, 0.555, 0.665), (0.14, 0.62, 0.62)], 0.028, 'rojo2', seg=5)
M.terminar(ao=0.5, alcance=0.5)


def balde(M, y0, R0, R1, H, seg=32):
    M.torno([(0.0, y0), (R0, y0), (R0 + (R1 - R0) * 0.5, y0 + H * 0.5), (R1, y0 + H), (R1 * 0.94, y0 + H), (R1 * 0.9, y0 + H * 0.86), (0.0, y0 + H * 0.84)], ['rojo', 'blanco'], seg=seg, gajos=rayas(0, 1, 2))
    M.torno([(R1 * 1.0, y0 + H - 0.08 * H), (R1 * 1.05, y0 + H - 0.05 * H), (R1 * 1.05, y0 + H), (R1 * 1.0, y0 + H + 0.03 * H)], 'amarillo', seg=seg)


M = Modelo('balde')                                               # balde gigante de pochoclo (fondo de los recorridos)
balde(M, 0, 5.4, 8.0, 13)
az = random.Random(4)
for k in range(30):
    a, q = az.random() * 2 * PI, math.sqrt(az.random()) * 6.4
    M.pochoclo((math.cos(a) * q, 12.4 + (1 - q / 6.8) * 3.8 + az.random() * 0.6, math.sin(a) * q), 1.55 + az.random() * 0.5, semilla=k, bollos=5, sub=1)
M.terminar(ao=0.55, alcance=4)

M = Modelo('pochoclo')                                            # uno suelto
M.pochoclo((0, 0, 0), 0.5, semilla=11, bollos=7, sub=2)
M.terminar(ao=0.5, alcance=0.4, piso=False)

M = Modelo('pochoclo_oro')                                        # el premio: el juego lo pinta de oro
M.pochoclo((0, 0, 0), 1.0, semilla=8, bollos=10, sub=3, color='amarillo', color2='naranja')
M.terminar(ao=0.45, alcance=0.8, piso=False)

M = Modelo('podio')
M.torno([(4.6, 0), (4.6, 0.35), (4.3, 0.5), (0, 0.5)], ['azul', 'azul2'], seg=48, gajos=rayas(0, 1, 2))
balde(M, 0.5, 1.75, 2.25, 2.3, seg=36)
M.torno([(2.2, 2.75), (2.32, 2.85), (2.32, 3.05), (2.2, 3.12), (0, 3.12)], 'amarillo', seg=36)
for s, h, c in ((-1, 1.35, 'celeste'), (1, 0.95, 'naranja')):
    M.torno([(1.45, 0.5), (1.4, 0.6), (1.4, 0.5 + h), (1.5, 0.56 + h), (1.5, 0.66 + h), (0, 0.66 + h)], c, p=(s * 3.35, 0, 0.4), seg=32)
az = random.Random(9)
for k in range(26):
    a = az.random() * 2 * PI; q = 2.7 + az.random() * 1.8
    M.pochoclo((math.cos(a) * q, 0.62, math.sin(a) * q), 0.2 + az.random() * 0.12, semilla=k + 40, bollos=5, sub=1)
M.terminar(ao=0.55, alcance=1.6)

# ---------------------------------------------------------------- calesita
M = Modelo('techo_calesita')                                      # se apoya en el poste del medio (y = 0 es su tapa)
M.torno([(0.55, -0.1), (0.55, 4.2)], 'oro', seg=16)
M.torno([(7.6, 3.6), (7.8, 3.9), (5.2, 5.3), (2.4, 6.7), (0.5, 8.6), (0.0, 8.7)], ['rojo', 'blanco'], seg=32, gajos=rayas(0, 1, 2))
M.torno([(0.0, 3.85), (7.55, 3.62)], 'crema', seg=32)
M.torno([(7.6, 3.1), (7.85, 3.15), (7.85, 3.95), (7.6, 4.0)], 'azul', seg=32)
for k in range(16):
    a = k * PI / 8
    M.esfera((math.cos(a) * 7.92, 3.55, math.sin(a) * 7.92), 0.2, 'amarillo', sub=1)
    M.torno([(0.0, -0.08), (0.72, -0.08), (0.72, 0.08), (0.0, 0.08)], 'amarillo' if k % 2 else 'rojo', p=(math.cos(a) * 7.7, 3.15, math.sin(a) * 7.7), r=(PI / 2, PI / 2 - a, 0), seg=12)
M.esfera((0, 9.1, 0), 0.6, 'oro', sub=2); M.plancha([(0, 9.5), (0, 11.0), (1.7, 10.5), (0.1, 9.9)], 0.1, 'rojo', b=0.03)
M.terminar(ao=0.5, alcance=2.5, piso=False)

# ---------------------------------------------------------------- fondo de cada ambiente
M = Modelo('nube')
for x, y, z, R in ((0, 0, 0, 2.6), (2.7, -0.3, 0.3, 2.0), (-2.8, -0.2, 0, 2.1), (1.2, 1.3, -0.3, 1.8), (-1.2, 1.1, 0.3, 1.7), (4.6, -0.8, 0, 1.3), (-4.6, -0.8, 0.2, 1.3)):
    M.esfera((x, y, z), R, 'blanco', s=(1.05, 0.8, 0.95), sub=2)
M.terminar(ao=0.25, alcance=3, piso=False)

M = Modelo('arbol')
M.torno([(0.75, 0), (0.5, 0.5), (0.4, 2.4), (0.55, 3.2)], 'madera2', seg=10)
for x, y, z, R in ((0, 4.6, 0, 2.1), (1.3, 3.9, 0.5, 1.45), (-1.3, 4.0, -0.4, 1.5), (0.1, 5.9, -0.2, 1.4), (-0.3, 3.9, 1.3, 1.3)):
    M.esfera((x, y, z), R, 'verde', s=(1, 0.92, 1), sub=2)
for k in range(9):
    a = k * 2.4
    M.esfera((math.cos(a) * 1.75, 4.1 + (k % 3) * 0.75, math.sin(a) * 1.75), 0.23, 'rojo', sub=1)
M.terminar(ao=0.6, alcance=2)

M = Modelo('flor')
M.tubo([(0, 0, 0), (0.15, 1.6, 0), (0, 3.2, 0)], 0.13, 'verde2', seg=7)
for k in range(8):
    a = k * PI / 4
    M.esfera((math.cos(a) * 0.95, 3.4, math.sin(a) * 0.95), 0.52, 'rosa' if k % 2 else 'blanco', s=(1.15, 0.34, 0.75), r=(0, -a, 0), sub=2)
M.esfera((0, 3.45, 0), 0.62, 'amarillo', s=(1, 0.6, 1), sub=2)
for s in (-1, 1):
    M.esfera((s * 0.6, 1.2, 0), 0.55, 'verde', s=(1.2, 0.2, 0.55), r=(0, 0, s * 0.5), sub=2)
M.terminar(ao=0.5, alcance=1)

M = Modelo('isla')                                                # pedazo de tierra flotante, radio 9
M.torno([(0.0, -9.5), (1.6, -8.3), (3.4, -5.6), (5.2, -3.8), (7.4, -1.9), (8.6, -0.7)], 'roca', seg=22)
M.torno([(8.5, -1.1), (9.1, -0.7), (9.2, -0.25), (8.8, 0.0), (5, 0.25), (0, 0.35)], 'verde', seg=22)
for bm, c in M.partes[:1]:
    for v in bm.verts:
        d = noise.noise(v.co * 0.35) * 1.3
        v.co.x += v.co.x * d * 0.16; v.co.z += v.co.z * d * 0.16; v.co.y += d * 0.5
M.terminar(ao=0.5, alcance=4, piso=False)

M = Modelo('globo')                                               # globo aerostático
M.torno([(0.7, 2.2), (1.5, 3.4), (3.2, 5.6), (4.0, 7.8), (3.7, 9.8), (2.4, 11.4), (0.9, 12.1), (0.0, 12.2)], ['rojo', 'blanco', 'amarillo', 'blanco'], seg=32, gajos=lambda k: (k // 2) % 4)
M.caja((0, 0.5, 0), (1.5, 1.1, 1.5), 'madera', b=0.15); M.caja((0, 1.08, 0), (1.7, 0.2, 1.7), 'madera2', b=0.08)
for a in range(4):
    x, z = (0.68 if a % 2 else -0.68), (0.68 if a > 1 else -0.68)
    M.tubo([(x, 1.1, z), (x * 1.0, 2.5, z * 1.0)], 0.04, 'madera2', seg=5)
M.terminar(ao=0.4, alcance=3, piso=False)

M = Modelo('palmera')
M.tubo([(0, 0, 0), (0.25, 1.8, 0), (0.75, 3.6, 0), (1.5, 5.4, 0)], [0.5, 0.36, 0.3, 0.26], 'madera', seg=9)
for k in range(9):
    a = k * 2 * PI / 9
    pts = [(1.5 + math.cos(a) * d, 5.45 + h, math.sin(a) * d) for d, h in ((0, 0), (1.0, 0.65), (2.0, 0.55), (2.9, -0.15), (3.5, -1.2))]
    for i in range(4):
        p0, p1 = Vector(pts[i]), Vector(pts[i + 1]); m = (p0 + p1) / 2; L = (p1 - p0).length
        M.caja(m, (L * 1.08, 0.1, (1.05, 1.25, 1.0, 0.55)[i]), 'verde' if k % 2 else 'verde2', b=0.045, seg=1, r=(0, -a, math.atan2(p1.y - p0.y, math.hypot(p1.x - p0.x, p1.z - p0.z))))
for k in range(3):
    M.esfera((1.5 + math.cos(k * 2.1) * 0.4, 5.15, math.sin(k * 2.1) * 0.4), 0.3, 'madera2', sub=2)
M.terminar(ao=0.55, alcance=1.6)

M = Modelo('sombrilla')
M.tubo([(0, 0, 0), (0, 3.6, 0)], 0.09, 'blanco', seg=8)
M.torno([(2.3, 2.75), (2.32, 2.85), (1.6, 3.35), (0.7, 3.72), (0.0, 3.82)], ['naranja', 'blanco'], seg=24, gajos=rayas(0, 1, 3))
M.esfera((0, 3.92, 0), 0.14, 'naranja', sub=1)
M.caja((1.5, 0.32, 0.4), (0.95, 0.14, 2.1), 'celeste', b=0.05); M.caja((1.5, 0.72, -0.95), (0.95, 0.14, 1.2), 'celeste', b=0.05, r=(0.75, 0, 0))
M.terminar(ao=0.5, alcance=1.4)

M = Modelo('faro')
n = 7
for k in range(n):
    r0, r1 = 3.0 - k * 0.24, 3.0 - (k + 1) * 0.24
    M.torno([(r0, k * 2.2), (r1, (k + 1) * 2.2)], 'rojo' if k % 2 else 'blanco', seg=20)
M.torno([(1.9, 15.4), (2.1, 15.6), (2.1, 15.9), (1.2, 15.95), (1.2, 17.4), (0.0, 17.45)], 'azul2', seg=20); M.torno([(1.22, 16.1), (1.28, 16.7), (1.22, 17.3)], 'amarillo', seg=20)
M.torno([(1.6, 17.3), (1.65, 17.5), (0.7, 18.5), (0.0, 18.9)], 'rojo', seg=20)
M.torno([(5.5, -4), (4.8, -0.6), (3.6, 0.1), (0, 0.3)], 'roca', seg=13)
M.terminar(ao=0.4, alcance=2.5, piso=False)

M = Modelo('cactus')
M.torno([(0.75, 0), (0.85, 1.5), (0.82, 3.6), (0.6, 4.6), (0.0, 4.9)], ['verde2', 'verde'], seg=16, gajos=rayas(0, 1))
for s, y in ((-1, 2.0), (1, 2.7)):
    M.tubo([(s * 0.6, y, 0), (s * 1.6, y + 0.1, 0), (s * 1.9, y + 0.6, 0), (s * 1.9, y + 1.7, 0)], 0.42, 'verde2', seg=10); M.esfera((s * 1.9, y + 1.75, 0), 0.42, 'verde2', sub=2)
M.esfera((0.1, 5.0, 0), 0.4, 'rosa', s=(1, 0.6, 1), sub=2)
M.terminar(ao=0.5, alcance=1.4)

M = Modelo('mesa_roca')                                           # meseta de cañón, radio 10, alto 16
capas = [(8.8, 0), (8.2, 3.2), (9.0, 3.6), (7.8, 6.6), (8.5, 7.1), (7.3, 11), (8.0, 11.6), (7.2, 15), (6.6, 15.8), (0, 16)]
M.torno([(R, y) for R, y in capas], ['roca', 'roca2'], seg=20)
for bm, c in M.partes:
    for f in bm.faces:
        f.material_index = int(f.calc_center_median().y / 3.7) % 2; f.smooth = False
    for v in bm.verts:
        d = noise.noise(Vector((v.co.x * 0.22, v.co.y * 0.05, v.co.z * 0.22)))
        v.co.x *= 1 + d * 0.5; v.co.z *= 1 + d * 0.5
M.terminar(ao=0.45, alcance=5)

M = Modelo('pino')
M.torno([(0.45, 0), (0.4, 1.4)], 'madera2', seg=9)
for k in range(4):
    y, R = 1.0 + k * 1.35, 2.3 - k * 0.48
    M.torno([(R * 0.35, y), (R, y + 0.1), (R * 0.96, y + 0.3), (R * 0.3, y + 1.7), (0.0, y + 1.9)], 'verde2', seg=14)
    M.torno([(R * 0.8, y + 0.62), (R * 0.72, y + 0.8), (R * 0.26, y + 1.82), (0.0, y + 2.0)], 'nieve', seg=14)
M.terminar(ao=0.5, alcance=1.6)

M = Modelo('pico')                                                # montaña nevada de fondo, radio 20, alto 34
M.torno([(20, -4), (15, 6), (11, 13), (8.6, 17)], 'azul2', seg=14); M.torno([(9.6, 15.4), (8.9, 17), (4.8, 26), (1.6, 32), (0, 34)], 'nieve', seg=14)
for bm, c in M.partes:
    for v in bm.verts:
        d = noise.noise(v.co * 0.13); v.co.x += v.co.x * d * 0.35; v.co.z += v.co.z * d * 0.35; v.co.y += d * 2.2
    for f in bm.faces:
        f.smooth = False
M.terminar(ao=0.3, alcance=8, piso=False)

M = Modelo('muneco')                                              # muñeco de nieve
M.esfera((0, 1.0, 0), 1.2, 'nieve', sub=3); M.esfera((0, 2.6, 0), 0.88, 'nieve', sub=3); M.esfera((0, 3.8, 0), 0.62, 'nieve', sub=3)
M.torno([(0.0, 0), (0.12, 0), (0.0, 0.75)], 'naranja', p=(0, 3.8, 0.55), r=(PI / 2, 0, 0), seg=8)
for s in (-1, 1):
    M.esfera((s * 0.22, 4.0, 0.52), 0.08, 'negro', sub=1); M.tubo([(s * 0.75, 2.8, 0), (s * 1.6, 3.4, 0.1), (s * 1.9, 3.95, 0.1)], 0.06, 'madera2', seg=5)
M.torno([(0.58, 3.22), (0.72, 3.3), (0.72, 3.45), (0.55, 3.5)], 'rojo', seg=18); M.torno([(0.85, 4.25), (0.85, 4.33), (0.52, 4.35), (0.5, 5.1), (0.0, 5.15)], 'negro', seg=18); M.torno([(0.53, 4.4), (0.54, 4.6)], 'rojo', seg=18)
M.terminar(ao=0.5, alcance=1.2)

M = Modelo('chimenea')                                            # edificio de la fábrica
M.caja((0, 6, 0), (11, 12, 9), 'rojo2', b=0.3); M.caja((0, 12.2, 0), (11.8, 0.9, 9.8), 'crema', b=0.2)
for k in range(3):
    for j in range(2):
        for s in (-1, 1):
            M.caja((-3.4 + k * 3.4, 3.6 + j * 4.4, s * 4.52), (2.2, 2.8, 0.3), 'crema', b=0.08); M.caja((-3.4 + k * 3.4, 3.6 + j * 4.4, s * 4.6), (1.7, 2.3, 0.3), 'amarillo', b=0.05)
for x, h in ((-3, 22), (2.4, 18)):
    M.torno([(1.7, 12), (1.3, h - 1), (1.6, h - 0.8), (1.6, h), (1.15, h), (1.1, h - 1.4), (0, h - 1.4)], 'gris', p=(x, 0, 0), seg=18); M.torno([(1.42, h - 3.6), (1.38, h - 2.4)], 'rojo', p=(x, 0, 0), seg=18)
M.terminar(ao=0.5, alcance=3.5)

M = Modelo('tanque')                                              # tanque de maíz con tubo
M.torno([(3.4, 3), (3.9, 3.6), (3.9, 10), (3.4, 11), (1.2, 12.2), (0, 12.3)], ['celeste', 'blanco'], seg=28, gajos=rayas(0, 1, 7))
M.torno([(4.0, 5), (4.1, 5.15), (4.1, 5.7), (4.0, 5.85)], 'amarillo', seg=28); M.torno([(4.0, 8.4), (4.1, 8.55), (4.1, 9.1), (4.0, 9.25)], 'amarillo', seg=28)
for a in range(4):
    M.tubo([(math.cos(a * PI / 2 + 0.8) * 3.2, 3.8, math.sin(a * PI / 2 + 0.8) * 3.2), (math.cos(a * PI / 2 + 0.8) * 3.8, 0, math.sin(a * PI / 2 + 0.8) * 3.8)], 0.3, 'gris2', seg=8)
M.tubo([(0, 12, 0), (0, 14, 0), (1.2, 15.2, 0), (5, 15.4, 0), (6.4, 14.4, 0), (6.6, 9, 0)], 0.65, 'naranja', seg=12)
M.terminar(ao=0.5, alcance=2.6)

M = Modelo('edificio')                                            # torre de la ciudad de noche: las ventanas las prende el juego
M.caja((0, 11, 0), (7, 22, 7), 'oscuro', b=0.25); M.caja((0, 23, 0), (5, 2.4, 5), 'oscuro', b=0.2); M.tubo([(0, 24, 0), (0, 29, 0)], 0.14, 'gris2', seg=6); M.esfera((0, 29.2, 0), 0.4, 'rojo', sub=1)
for j in range(9):
    for k in range(3):
        for a in range(4):
            c = random.Random(j * 31 + k * 7 + a).choice(['celeste', 'rosa', 'amarillo', 'azul2', 'azul2'])
            x, z = (-2.1 + k * 2.1), 3.52
            ca, sa = math.cos(a * PI / 2), math.sin(a * PI / 2)
            M.caja((x * ca + z * sa, 2.6 + j * 2.2, -x * sa + z * ca), (1.35, 1.25, 0.12), c, b=0.0, r=(0, a * PI / 2, 0))
M.terminar(ao=0.15, alcance=3)

M = Modelo('taza')                                                # la chocolatada: radio 22 por dentro (borde a y = 0)
M.torno([(17, -14), (20.5, -13), (23.2, -6), (24.4, 0), (24.0, 0.7), (23.0, 0.8), (22.3, 0.2), (21.2, -7), (0, -8)], ['celeste', 'blanco'], seg=64, gajos=rayas(0, 1, 4))
M.torno([(23.7, -2.2), (24.3, -1.9), (24.6, -0.9), (24.3, -0.5)], 'amarillo', seg=64)
M.tubo([(23, -2.5, 0), (28, -2.2, 0), (31, -5, 0), (30, -9, 0), (26, -11, 0), (21, -11.5, 0)], 1.4, 'celeste', seg=14)
M.terminar(ao=0.4, alcance=7, piso=False)

M = Modelo('galletita')                                           # de seis puntas redondeadas, radio 1,26 y tapa en y = 0
seg = 36
def orilla(a, R):
    return R * (0.955 + 0.045 * math.cos(6 * a))
bm = bmesh.new(); ant = None
for R, y in ((0.98, -0.6), (1.2, -0.52), (1.26, -0.3), (1.22, -0.08), (1.08, 0.0), (0.0, 0.02)):
    an = [bm.verts.new((0, y, 0))] if R == 0 else [bm.verts.new((math.cos(2 * PI * k / seg + PI / 6) * orilla(2 * PI * k / seg, R), y, math.sin(2 * PI * k / seg + PI / 6) * orilla(2 * PI * k / seg, R))) for k in range(seg)]
    if ant:
        for k in range(seg):
            q = (k + 1) % seg
            bm.faces.new([ant[k], an[0], ant[q]] if len(an) == 1 else [ant[k], an[k], an[q], ant[q]])
    ant = an
M.sumar(bm, 'crema')
az = random.Random(3)
for k in range(7):
    a = k * 2.4 + 0.5; q = 0.2 + 0.72 * math.sqrt((k + 0.5) / 7)
    M.esfera((math.cos(a) * q, 0.01, math.sin(a) * q), 0.13 + az.random() * 0.05, 'choco', s=(1, 0.5, 1), sub=1)
M.terminar(ao=0.35, alcance=0.4, piso=False)

M = Modelo('cuchara')
M.tubo([(0, 0, 0), (0, 14, -2), (0, 26, -5)], [0.8, 0.6, 1.0], 'gris', seg=10); M.esfera((0, -3, 0.4), 3.2, 'gris', s=(0.85, 1.2, 0.3), sub=3)
M.terminar(ao=0.3, alcance=3, piso=False)

M = Modelo('caramelo')                                            # caramelo de feria envuelto
M.esfera((0, 3, 0), 2.0, 'rosa', sub=3); M.torno([(1.5, -0.35), (2.06, -0.25), (2.06, 0.25), (1.5, 0.35)], 'blanco', p=(0, 3, 0), r=(0, 0, PI / 2 + 0.3), seg=28)
for s in (-1, 1):
    M.torno([(0.3, 0), (0.9, 0.9), (1.7, 1.9), (0.0, 1.5)], 'rosa', p=(s * 1.8, 3 - s * 0.0, 0), r=(0, 0, -s * PI / 2), seg=12)
M.tubo([(0, 1.2, 0), (0, -4, 0)], 0.3, 'blanco', seg=10)
M.terminar(ao=0.4, alcance=1.4, piso=False)

M = Modelo('vuelta')                                              # rueda de la vuelta al mundo (se gira en el juego), radio 13, eje en 0
for z in (-1.1, 1.1):
    M.tubo([(math.cos(k * 2 * PI / 40) * 12, math.sin(k * 2 * PI / 40) * 12, z) for k in range(41)], 0.28, 'violeta', seg=7, puntas=False)
    for k in range(10):
        a = k * PI / 5
        M.tubo([(0, 0, z), (math.cos(a) * 12, math.sin(a) * 12, z)], 0.16, 'blanco', seg=6)
        M.esfera((math.cos(a) * 12, math.sin(a) * 12, z * 1.25), 0.42, 'amarillo', sub=1)
M.torno([(0, -1.6), (1.5, -1.6), (1.7, 0), (1.5, 1.6), (0, 1.6)], 'rojo', r=(PI / 2, 0, 0), seg=20)
M.terminar(ao=0.3, alcance=2, piso=False)
M = Modelo('cabina')
M.torno([(1.0, -2.4), (1.4, -2.0), (1.4, -1.1), (1.25, -1.0), (1.2, -1.8), (0, -1.9)], ['amarillo', 'naranja'], seg=16, gajos=rayas(0, 1, 2)); M.torno([(1.6, -0.1), (0.9, 0.5), (0, 0.7)], 'rojo', seg=16)
for k in range(4):
    a = k * PI / 2 + 0.7; M.tubo([(math.cos(a) * 1.25, -1.2, math.sin(a) * 1.25), (math.cos(a) * 1.25, 0, math.sin(a) * 1.25)], 0.06, 'blanco', seg=5)
M.terminar(ao=0.4, alcance=1, piso=False)

bpy.ops.export_scene.gltf(filepath=SALIDA, export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_vertex_color='MATERIAL', export_texcoords=False, export_materials='EXPORT')
