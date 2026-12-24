# Pipeline del héroe

Volver a [[Inicio]] · resultado: `personaje.glb`, `cuerpos.glb` y `ropa.glb` ([[Modelos GLB]]) · en el juego: [[rig.js]]

Scripts de Blender en `tools/blender/`, que se ejecutan en Blender (5.x) en el mismo espacio de nombres. Casi todos requieren [[sf_tools.py]] cargado antes (`builtins.SF`).

| Script | Qué hace |
|---|---|
| `heroe_ropa.py` | Ropa generada sobre la malla base `Cuerpo` de `heroe.blend` (chaleco, etc.). Cada función rehace su prenda desde cero. |
| `heroe_cabeza.py` | Pelo (undercut con jopo), bufanda y antiparras. |
| `heroe_materiales.py` | Materiales procedurales para hornear a la textura del juego. Usa las imágenes de [[Texturas]]. |
| `heroe_juego.py` | Malla del juego: copias livianas de cada pieza, atlas UV común (2048), horneado desde la alta (color, normal, rugosidad, AO) y unión. |
| `heroe_rig.py` | Esqueleto `Esqueleto` y pesos de la malla `HeroeJuego`. |
| `heroe_anim.py` | Base de animación por código: poses en espacio del personaje, IK analítica de dos huesos, `Pose`, `grabar`. 30 fps. |
| `heroe_clips.py` | Clips: locomoción con pies plantados (`MARCHAS`: Caminar, Trote, Correr, Sprint), aire, pico, poses de armas (`ARMAS`: Rifle, RifleApunta, Pistola, PistolaApunta, Lanzacohetes...) y baile. Requiere `heroe_anim.py`. |
| `heroe_export.py` | Exporta malla con piel, esqueleto (con el hueso `Arma.R`), todas las acciones y texturas WebP (`imagenes='AUTO'` deja las texturas como están, para reexportar un personaje importado sin recomprimirlas). Sube el esqueleto 0,032 para que la suela quede en y = 0. Requiere `heroe_anim.py` y `heroe_clips.py`. |
| `heroe_importar.py` | Trae el héroe desde `public/models/personaje.glb` (pasado antes por `gltf-transform copy` para sacarle meshopt) con los nombres `Esqueleto` y `HeroeJuego`, sin el `.blend` original. Rehacer `Caida` y `Salto` con `heroe_clips.py` da las mismas pistas que el GLB (diferencia máxima 0,6 mm). |
| `heroe_caida.py` | Clips `CaidaPlaneo`, `CaidaPicada`, `Abrir`, `Paracaidas`, `ParacaidasIzq`, `ParacaidasDer`, `ParacaidasFreno`, `Aterrizaje` y `Deslizar`; `mezcla(a, b, t)` (pose intermedia hueso por hueso), `arnes()` (de dónde cuelga el paracaídas) y `exportar_caida(ruta)` → `animaciones_caida.glb`. Requiere `heroe_anim.py` y `heroe_clips.py`. |
| `heroe_bailes.py` | (2026-11-28) Los 10 bailes de la tienda ([[Bailes]]). Cada baile es una tabla de claves por cuadro (24 cuadros por segundo) que lee `pose_libre()`: cadera, giro del cuerpo, columna, cabeza, tobillos y pies, muñecas desde el hombro en los ejes del pecho, hacia dónde va el codo, orientación de la mano (nudillos y dorso), dedos y hombros (la lista de claves está al principio del archivo). `Baile(T, tabla)` interpola con `Claves` y repite; `CLIPS_BAILES` da los cuadros de cada uno (4 u 8 tiempos de su tema). `hacer_baile(nombre)` y `exportar_bailes(ruta)` → `animaciones_bailes.glb` (solo el esqueleto, subido 0,032 como el resto). Puños con el pulgar en 5 (con 0 el pulgar se mete en la mano). Requiere `heroe_anim.py`, `heroe_clips.py` y el héroe importado con `heroe_importar.py`. Todos pasan `brazos_choque.py` (máximo 1,5 cm). |
| `heroe_movimiento.py` | (2026-12-23) `CLIPS_REEMPLAZO`: `Quieto`, `Caminar`, `Trote`, `Correr`, `Sprint` y `Salto` rehechos, que pisan a los de `personaje.glb` con `heroe_reemplazar_clips.mjs`; y `CLIPS_MOV` → `animaciones_movimiento.glb` (quieto con arma, agachado, trepar, nadar, derribado, levantar, correr con cada arma, gestos sueltos, `SaltoIzq`, `FrenaDer`/`FrenaIzq`, `Rodada`, `CaeFuerte`, pasos por rumbo). Para rehacer solo algunos: `heroe_exportar_clips.sh`. Los ciclos se arman con el pie apoyado quieto en el piso (`paso_lineal`, `tobillo_rueda`): los metros por ciclo van a `LOCO` de [[rig.js]]. |
| `heroe_acciones.py` | (2026-12-23) 28 clips → `animaciones_acciones.glb`: golpes de pico encadenados (`GolpeA`/`GolpeB` y su vuelta `GolpeFinA`/`GolpeFinB`), `Eliminado`/`EliminadoAtras` (el dron de rescate lo levanta con el haz), planos de construcción, sacar armas, tomar escudos, vendarse, botiquín, lanzar, cofre, agarrar, `Victoria`, poses del menú, saludo. `postura()` arma una pose (cada mano en un punto del pecho, la cabeza, el mundo u otro hueso) y `Secuencia` hace los cuadros del medio con IK, arrastre y golpes secos. `UTILERIA` dice de qué hueso cuelga cada objeto. `exportar_acciones(ruta)`, después `gltf-transform meshopt`. Requiere además `heroe_bailes.py`. |
| `paracaidas.py` | Paracaídas: una función de geometría (`geometria(par)`) evaluada con distintos parámetros da la malla base y las formas `Plegado`, `FrenoL`, `FrenoR` con la misma topología. `hacer_paracaidas()`, `exportar_paracaidas(ruta)`. |
| `heroe_reemplazar_clips.mjs` | (Node; lee y escribe con meshopt, y sin nombres cambia todos los del segundo GLB) Cambia algunos clips de `personaje.glb` por los de otro GLB sin tocar la malla, la piel, las texturas ni el resto de los clips; engancha los canales por nombre de hueso e imprime cuánto cambió cada clip. Así se reexportaron solo `Trote`, `Correr` y `Sprint` (pasos en el archivo). Rehacer un clip sin cambios da menos de 1° de diferencia. |
| `brazos_choque.py` | Control de calidad sin render: cuánto se meten los brazos y las manos en el resto del cuerpo, cuadro por cuadro. Deforma la malla por código (skinning de 4 pesos como three.js); un vértice del brazo está adentro si los rayos en los 6 ejes chocan primero con la cara de atrás del cuerpo. Arma las mismas mezclas que [[rig.js]] (piernas de la locomoción, torso del arma, brazo izquierdo libre con pico u objeto) y dobla la columna en todo el recorrido de la mira, no solo en los topes. `control_brazos()` imprime una línea por clip y combinación (derecho, abajo y arriba) y devuelve las que pasan `LIMITE` (1,5 cm). La axila apretada da 0,6-1 cm siempre; no se ve. Requiere `heroe_clips.py` y `heroe_recargas.py`. |

Para el juego, los GLB nuevos se comprimen con `gltf-transform meshopt`.

## Cuerpo v2 (2026-12-23)

El personaje del juego ya no sale de `heroe_export.py`: se arma por código a partir de la malla vieja (el `personaje.glb` del commit `8012f53`, que `entorno.py` saca solo de git), con **el mismo esqueleto de 53 huesos, la misma altura y los mismos clips**. Todo de cero, unos 3 minutos:

    TALLER=/carpeta PYTHON=/venv/bin/python sh tools/blender/heroe_armar.sh            (o solo: ropa · cuerpos atlas guardar)

Hace falta un Python con `bpy`, `numpy`, `scipy` y `pillow`, y en `TALLER` los paquetes de npm que dice `entorno.py`.

| Script | Qué hace |
|---|---|
| `entorno.py` | Blender sin pantalla: importa el héroe viejo, carga las animaciones y `vista.py`, y ejecuta un script en ese espacio de nombres. |
| `heroe_armar.sh`, `heroe_armar.py` | Los pasos en orden: `base`, `cuerpos`, `atlas`, `guardar`, `ropa`, y después los GLB. |
| `heroe_viejo.py` | Piezas sueltas y pesos de la malla vieja. |
| `cuerpo_base.py` | Ayudas de malla en numpy: soldar, cortar, suavizar, tubos, cintas, normales, pesos, guardar. |
| `heroe_cuerpo.py` | Malla base por piezas, remera y mangas nuevas, proporciones de los cuatro cuerpos (`m`, `robusto`, `fino`, `f`). `repartir()` separa lo que puede quedar tapado (`brazo_alto`, `camiseta_atras`). |
| `heroe_rostro.py`, `heroe_pelo.py` | Cara de cada cuerpo (`ROSTROS`), cabeza rapada, seis peinados, barba y pañuelo. |
| `heroe_atlas.py` | UV y texturas pintadas en 3D (color con la ropa en gris, normal, ORM). |
| `ropa.py` | Las siete prendas con piel. Al principio del archivo está cómo sumar otra. |
| `cuerpo_malla.mjs`, `cuerpo_glb.mjs`, `ropa_glb.mjs` | (Node) `aligerar()` saca los triángulos que no se notan (cuánto se puede apartar cada pieza está en `errorDe`), y escriben los GLB cuantizados con meshopt. |
| `vista.py` | Fotos rápidas del héroe con Workbench, para mirar poses. |

Cosas aprendidas:
- Una prenda copia los pesos de la parte del cuerpo que sigue. Los faldones (tapado, túnica) usan los del pantalón a esa altura (`pesos_falda`): con otros, el muslo asoma al correr.
- Lo que queda tapado se **esconde** ([[piezas.js]]), no alcanza con separar la tela: en los bailes la remera asomaba por la espalda de la campera y el codo por la manga larga.
- `_juntar_piezas` numera los vértices por orden de aparición: si se ordenan por posición, el cuerpo `f` queda con otro orden que el `m` y la prenda sale rota (comparten triángulos).
- La remera termina en un dobladillo que da la vuelta hacia adentro: antes de estirar el borde de una prenda hay que cortarlo.

Las recargas y el bombeo del héroe salen de [[Pipeline de armas]] (`heroe_recargas.py`).

Detalles de los clips que evitan que los brazos atraviesen el cuerpo (2026-11-25):
- Quieto y pico en la mano: los brazos sueltos (`brazos_sueltos`, tabla `SUELTOS`) cuelgan un poco adelante, así la mano derecha no entra en la funda del muslo.
- Trote, carrera y sprint: `arco` (3) hace que el puño cruce hacia el centro recién al final del vaivén, rodeando los cargadores del chaleco.
- Trote, carrera y sprint (2026-11-26): atrás la mano queda **al costado de la cadera**, no detrás de la cola. `brazo_atras` va más afuera (x 0,07 / 0,11 / 0,13; el centro del puño termina a 25-28 cm del centro del cuerpo, donde la cadera mide 20 cm de medio ancho) y `giro_antebrazo` (-45°) gira el antebrazo, y la mano la mitad, cuanto más atrás va el brazo: se ve el dorso del guante y el pulgar ya no apunta a la cola ni al cinturón. Adelante el puño cruza un poco menos (`brazo_adelante` x -0,04 / -0,05 / -0,06); en el trote además va más adelante (y -0,34), porque con un objeto o el pico en la mano y mirando arriba el pulgar rozaba los bolsillos del chaleco (1,5 cm; ahora 0,9). Antes el puño quedaba a 8-10 cm del centro, por detrás de la cola, y con la cámara del juego (de atrás) parecía meterse en el cinturón aunque `brazos_choque.py` no lo midiera adentro.
- Pico: el agarre de reposo (`GOLPE` claves 0 y 15 y `pose_sostener_pico`) va más alto y adelante, y la mano izquierda más afuera.
- Bailes (2026-12-23): `Palmas`, `Cumbia`, `Twist`, `Malambo` y `Baile` rehechos más exagerados y con pausa de 2 cuadros en cada tiempo (misma duración y tempo). `Claves(..., heredar=False)` evita que un parámetro se frene en las claves que no lo nombran. `apoyo_pie` pasa de a poco del pie apoyado al pie en el aire: la punta ya no se hunde ni salta.
- Bailes (2026-12-23, segunda tanda): `Robot` da pasos, sube las rodillas y se pasa un poco antes de clavarse; `Rockero` se tira para atrás, marcha y termina con un salto; `Ola` lleva el peso de un pie al otro; `Campeon` se tira a cada lado en los bíceps. Misma duración y tempo. `control_brazos` da 1,3 cm como máximo.
