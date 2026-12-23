# Vista previa rápida del héroe con Workbench (OpenGL por EGL sin pantalla). La carga entorno.py.
from PIL import Image, ImageDraw
import numpy as np

# hacia dónde está la cámara (dirección desde el héroe). El héroe mira a -Y y su izquierda es +X.
VISTAS = {
    'frente': (0, -1, 0.0), 'atras': (0, 1, 0.0),
    'lado': (1, 0, 0.0),        # desde su izquierda: en la imagen mira hacia la izquierda
    'derecha': (-1, 0, 0.0),    # desde su derecha: mira hacia la derecha de la imagen
    'tresq': (0.7, -1, 0.35), 'tresq_atras': (-0.7, 1, 0.35),
    'juego': (-0.12, 1, 0.28),  # parecido a la cámara del juego: de atrás y un poco arriba
    'arriba': (0, -0.001, 1),
}


def _escena_vista(tam, escala):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light = 'STUDIO'
    sh.color_type = 'TEXTURE'
    sh.show_cavity = True
    sh.show_shadows = False
    sc.display.render_aa = '5'
    sc.render.resolution_x = sc.render.resolution_y = tam
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    cam = bpy.data.objects.get('_CamVista')
    if cam is None:
        cam = bpy.data.objects.new('_CamVista', bpy.data.cameras.new('_CamVista'))
        sc.collection.objects.link(cam)
        piso = bpy.data.objects.new('_PisoVista', bpy.data.meshes.new('_PisoVista'))
        a, z = 1.0, -0.034
        piso.data.from_pydata([(-a, -a, z), (a, -a, z), (a, a, z), (-a, a, z)], [], [(0, 1, 2, 3)])
        m = bpy.data.materials.new('_PisoVista')
        m.diffuse_color = (0.45, 0.47, 0.5, 1)
        piso.data.materials.append(m)
        sc.collection.objects.link(piso)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = escala
    sc.camera = cam
    return sc, cam


def poner_pose(p):
    # como aplicar() pero también con p.locs (Arma.R suelta)
    arm.animation_data_create()
    arm.animation_data.action = None
    aplicar(p)
    for n, v in p.locs.items():
        arm.pose.bones[n].location = v
    bpy.context.view_layer.update()


def poner_cuadro(clip, f):
    # clip: nombre de una acción, función f -> Pose, o Pose
    if callable(clip):
        poner_pose(clip(f))
    elif isinstance(clip, Pose):
        poner_pose(clip)
    else:
        act = bpy.data.actions[clip]
        ad = arm.animation_data_create()
        if ad.action is not act:
            for pb in arm.pose.bones:      # las pistas constantes no vienen en el GLB: se parte del reposo
                pb.rotation_mode = 'QUATERNION'
                pb.rotation_quaternion = (1, 0, 0, 0)
                pb.location = (0, 0, 0)
                pb.scale = (1, 1, 1)
            ad.action = act
            if act.slots:
                ad.action_slot = act.slots[0]
        bpy.context.scene.frame_set(int(f), subframe=float(f) - int(f))


def render_hoja(clip, frames, vistas=('lado', 'atras', 'frente'), ruta=None, tam=256, escala=2.3, centro=(0, 0, 0.92),
                piso=True, textura=True):
    # Hoja de contactos: una fila por vista, una columna por cuadro. Devuelve la ruta y los segundos por cuadro.
    # escala: metros que entran en cada cuadrito; centro: a dónde mira (espacio del esqueleto, piso en z = -0.032).
    sc, cam = _escena_vista(tam, escala)
    sc.display.shading.color_type = 'TEXTURE' if textura else 'MATERIAL'
    bpy.data.objects['_PisoVista'].hide_render = not piso
    nombre = clip if isinstance(clip, str) else getattr(clip, '__name__', 'pose')
    ruta = ruta or SALIDA + '/hoja_%s.png' % nombre
    hoja = Image.new('RGB', (tam * len(frames), tam * len(vistas)), (188, 200, 214))
    d = ImageDraw.Draw(hoja)
    t0 = time.time()
    tmp = SALIDA + '/_c.png'
    for i, f in enumerate(frames):
        poner_cuadro(clip, f)
        for j, v in enumerate(vistas):
            dv = Vector(VISTAS[v] if isinstance(v, str) else v).normalized()
            cam.matrix_world = Matrix.Translation(Vector(centro) + dv * 6) @ dv.to_track_quat('Z', 'Y').to_matrix().to_4x4()
            sc.render.filepath = tmp
            with _callar():
                bpy.ops.render.render(write_still=True)
            im = Image.open(tmp).convert('RGBA')
            hoja.paste(im, (i * tam, j * tam), im)
            d.text((i * tam + 4, j * tam + 3), '%s %s %s' % (nombre if i == 0 else '', f, v), fill=(20, 20, 30))
    hoja.save(ruta)
    return ruta, round((time.time() - t0) / (len(frames) * len(vistas)), 3)


class _callar:
    # tapa los mensajes de Blender / EGL (escriben directo en los descriptores)
    def __enter__(self):
        sys.stdout.flush(); sys.stderr.flush()
        self.d = os.open(os.devnull, os.O_WRONLY)
        self.v = [os.dup(1), os.dup(2)]
        os.dup2(self.d, 1); os.dup2(self.d, 2)

    def __exit__(self, *a):
        sys.stdout.flush(); sys.stderr.flush()
        os.dup2(self.v[0], 1); os.dup2(self.v[1], 2)
        for x in (self.d, *self.v):
            os.close(x)
