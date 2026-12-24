# world.js

Volver a [[Inicio]] · [[Arquitectura]] · diseño en [[Mapa de la isla]]

Archivo: `public/js/world.js`. Lo usan [[server.js]] (solo datos) y [[main.js]] / [[mapa.html]] (datos + escena).

## Qué hace

Arma la isla de Fortnine. El mapa es **fijo**: usa `MAP_SEED = 20261124` para el ruido y el reparto de árboles y rocas, así todas las partidas se juegan en la misma isla. El parámetro `seed` del constructor se guarda pero ya no cambia el mapa. El tercer parámetro, `isla` (`{ x, z, r }`, 2026-12-23), arma en cambio una **isla chica** para partidas con pocos jugadores: el terreno de siempre por un corte redondo con costa (`tierraBase`, `corte`, `adentro`), solo los pueblos que entran enteros (`pueblos`), las rutas recortadas con plazoleta en la punta (`rutas`, `recortarRuta`), el río cortado en el mar, el teleférico solo si entra (`teleferico`) y árboles, rocas y loot suelto en proporción a la tierra que quedó (`fraccion`, `fraccionTierra`). `marco` (`{ x, z, half }`) es el cuadrado que muestra el mapa. Ver [[Mapa según los jugadores]]. Los datos del diseño (pueblos, rutas, río, teleférico, lugares sueltos) vienen de [[isla.js]]; las estructuras, de [[planos.js]].

## Clase `World(seed, size)` (`size` = 1200 m)

- **`copia()`** (servidor): un mundo nuevo para una partida que comparte lo que no cambia (terreno, calles) y copia lo que se rompe (sólidos, piezas, árboles, rocas, cofres). Menos de 10 ms contra 300 a 500 de armarlo.
- **Terreno**: grilla de 300 × 300 celdas de 4 m (`res`, `cell`, `heights`). `rawHeight` (costa, montaña nevada al noroeste, cerro del observatorio, lomas de la cantera, médanos al este, ciénaga al suroeste, bahía del puerto), `desert`, `swamp`, `biome`.
- **`layout()`** (corre también en el servidor), en este orden:
  1. `stampTown`: meseta de cada pueblo (o el pozo escalonado de la cantera, el ruido de la ciénaga, el corte del puerto hacia el mar).
  2. `stampRoad`: calles y rutas (rutas con curva Catmull-Rom y perfil suavizado, con las puntas a la altura del lugar al que llegan; banquina plana de 2,2 m a cada lado). Guarda `ribbons` (con `def`, la definición de [[isla.js]]) y `roadDist`. Los remates `ini`/`fin: { r }` se aplanan con `stampPlaza` y quedan en `plazas`. `capasCalles()` da a cada cinta su altura de dibujo (`off`): la que desemboca en otra más ancha o igual va debajo, así la que sigue de largo se ve entera en el cruce.
  3. `stampRiver`: cauce del río y puentes donde lo cruza una ruta (`bridges`). Cada puente toma la altura de las dos orillas (`y` en el medio y `dy` de diferencia) y el tablero queda 10 cm sobre el terreno en las dos puntas.
  4. `place(name, opts, x, z, rot, extra, town)`: ubica cada estructura de [[planos.js]], **aplana exactamente su huella** (`flatten`, con vértices trabados) para que la puerta quede al ras del piso, y registra sólidos, loot, cofres, carteles y sus **piezas rompibles** con ids globales en `world.piezas` (ver [[Estructuras rompibles]]). Las estructuras de `NO_ROMPE` (postes, torres del teleférico, carteles, indicadores y malecón) quedan enteras fijas. Los sólidos de ventana llevan `vidrio`.
  Después de las estructuras, `suavizarCalles()` alisa el terreno debajo de las calles (sin tocar lo aplanado por estructuras ni el cauce del río) para que no queden escalones que asomen por arriba de las cintas en los cruces.
  5. `layoutPostes()`: postes de luz con cables cada ~38 m en las rutas asfaltadas e indicadores de caminos a la salida de los pueblos. `cable(A, B, {sagK, r, cabina})` tiende cables con comba (también los del teleférico, con cabinas).
  6. Teleférico (`TELEFERICO` de [[isla.js]]), árboles (`layoutTrees`), rocas (`layoutRocks`) y un poco de loot suelto en la naturaleza.
- **Consultas**: `terrainHeight`, `groundHeight(x, z, y)` (piso más alto bajo los pies: terreno, estructuras o construcciones), `ceilingHeight`, `bordeEntre(x, z, y0, y1)` (el borde más alto entre dos alturas, para trepar), `slopeAt`, `insideHouse`, `inTown`, `nearSolid`.
- **Movimiento**: `moveBody(pos, vel, dt)` mueve al jugador en pasos de 25 cm como máximo, con techo, piso y paredes en cada paso, así no se atraviesan techos ni pisos aunque se caiga rápido. `collide(pos, r, h, ignorar, choque)` empuja la cápsula fuera de troncos, rocas, sólidos de [[colision.js]] y construcciones. `choque(o, nx, nz)` es para los autos ([[autos.js]], embestidas): antes de que algo rompible empuje se lo llama con lo que es (`{ pz }`, `{ key }` o `{ res, idx }`) y si devuelve true no empuja (el auto lo rompe y sigue). Por eso los círculos de los árboles y las rocas llevan `res` e `idx`.
- **Escena** (solo cliente): `build(scene)` → `buildTerrain` (desde 2026-12-01 en **trozos de 50 × 50 celdas = 200 m** (`TROZO_TERRENO`, `terrenoTrozos`) para que se descarten los que no se ven; desde 2026-12-22 indexados, con normales suaves de la grilla entera y los pesos de `capasSuelo` para el shader de [[terreno.js]]; los colores de todas las celdas, en el orden de siempre, quedan en `terrainColors` para el mapa, calculados con `terrainColor`), `buildWater` (mar y río con los materiales de [[terreno.js]]; `cintaRio()` arma el río sin Three.js: el agua queda debajo de la orilla más baja y se abre hasta donde toca el terreno), `buildRoads` (arma la malla con `trisCalles()`, que no usa Three.js y la prueban las pruebas de caminos: cintas en celdas de 1,5 m a lo largo y 2 m a lo ancho para seguir el terreno, cortadas donde empieza un puente con `enPuente` y `tramoFueraDePuente`, más los discos de `discosCalles()`: plazoletas de remate, puntas y esquinas redondeadas; `via` dice de qué lado de la calle está cada vértice; las mallas van en trozos de 200 m, `callesTrozos`), `buildStructures` (mallas por bloque de 160 m con [[mallas.js]] y una malla invisible con los sólidos para disparos y cámara, sin los sólidos `vidrio` ni los de piezas rotas, con el id de pieza de cada triángulo en `userData.triPz`), `buildTrees`, `buildPlants` y `buildRocks` (con [[vegetacion.js]]: `bosque`, `matorral` y `pedregal`), `pasto` ([[pasto.js]]), `buildChests`, `buildSigns` (carteles con texto dibujado en canvas, en las dos caras).
- **Carteles** (`buildSigns`, 2026-12-23): los textos de carteles, indicadores y negocios van en una sola imagen y una sola malla (`carteles`), en vez de una textura y dos mallas por cartel. `ocultarCarteles(pieza)` saca el texto cuando `romperPieza` rompe la pieza que lo sostiene (`g.pz`).
- **Rendimiento (2026-11-28)**: árboles, arbustos y rocas van en mallas instanciadas **por zonas de 200 m** (`ZONA_INST`, `porZona`, `instanciar`; todas en `instancias`), así la cámara y la sombra del sol (140 m) descartan las zonas que no ven. Desde el 2026-12-23 lo que se ve y lo que se choca son mallas distintas: `choques()` arma las invisibles, cada árbol y cada roca guarda en `hit` su `[malla, instancia]`, y el `userData.harvest.map` de esa malla da el índice del árbol o roca de cada instancia. `actualizarVista(cam, { arboles, pasto, jugador })` se llama una vez por cuadro y decide qué va con el modelo completo; esas mallas llevan `userData.dinamica` y no entran en `estaticos`. Al final de `build()` lo que no se mueve nunca (terreno, agua, calles, casas, mallas de choque, árboles, carteles; no los cofres) queda con la matriz fija (`matrixAutoUpdate` y `matrixWorldAutoUpdate` en false) y anotado en `estaticos`, que [[calidad.js]] deja de dibujar más allá de la distancia de dibujo (2026-12-01). `moveChest` y `openChest` recalculan a mano la matriz del cofre porque [[loot.js]] no lo hace con los cofres lejanos. Ver [[Rendimiento]].
- **Cofres**: `buildChests` pone un cofre de `MODEL.cofre` ([[loot.js]]) en cada `chestSpots`, girado con `chestFacing(c)`: el frente (-Z del modelo) va hacia el lado con más lugar libre (rayo de [[colision.js]] a 0,4 m del piso); si el giro del plano ya deja 2 m libres adelante se respeta. Con el giro de los planos 82 de los 88 cofres quedaban con la cerradura contra la pared.
- **Estado de partida**: `openChest(idx, animar)` (con `animar` la tapa salta y el loot sale volando: lo hace `MODEL.abrirCofre`; sin animar, como en el snapshot al entrar, queda abierto de una), `destroyResource`, `shakeResource` (usan `tronco`/`fol`/`inst`), `moveChest(idx, y)` (baja un cofre cuando se rompe el piso donde estaba).
- **Piezas rompibles**: `romperPieza(id)` saca sus sólidos de [[colision.js]] y esconde sus triángulos (`lotePz`, `lotesChoque` con `ocultar` de [[mallas.js]]); `piezasSinApoyo(id)` devuelve las de la misma estructura que quedaron en el aire.
- **Construcciones de jugadores**: `structs` (Map), `addStruct` (cajas de choque con `cajasPieza`), `editStruct(key, e, dir)`, `removeStruct`, `mallaStruct`, `updateStructs` (avanza el relleno de las que se levantan, `obras`); `groundHeight` usa `superficie` y `moveBody` frena la cabeza con `techoConstruido`. Las mallas salen de [[construccion3d.js]] (`makeStructMesh`, reexportada) y las reglas de [[construccion.js]]. Ver [[Construcción]].
- `rayTerrain`, `minimapImage` (terreno, río, calles, plazoletas y techos).
- `distPoly(p, pts)` (exportada): distancia de un punto a una polilínea.
- `pois`: un punto por pueblo (nombre, centro, radio y desplazamiento opcional de la etiqueta del minimapa). El minimapa y el mapa grande de [[mapaHud.js]] se pintan con `terrainHeight`, los colores del terreno (`terrainColors`), `swamp`, `river`, `ribbons`, `plazas` y `placed`; `minimapImage(px)` queda para [[mapa.html]].

## Modelos

`MODEL = { clone, cofre, abrirCofre }` lo completa el cliente con [[assets.js]] y [[loot.js]]. Los árboles y las rocas los arma [[vegetacion.js]]; los cofres los arma `MODEL.cofre` ([[loot.js]], con `cofre.glb`); las casas y demás estructuras ya no salen de `casa.glb`, se modelan con [[planos.js]]. Ver [[Modelos GLB]].

## Usa

[[items.js]] (`GRID`, `MATERIALS`) · [[planos.js]] · [[isla.js]] · [[colision.js]] · [[mallas.js]]

`liberar()` devuelve la memoria de la placa cuando se rearma el mundo en la misma sala.

Pruebas: [[Pruebas del mapa]] y `node tools/mundo/pruebas.mjs` (alturas de la malla, río contenido por las orillas, calles, árboles y rocas en el lugar donde se chocan, pasto fuera de calles y casas y con tope de triángulos, y que armar la escena no cambie lo que comparten servidor y clientes).

## Autos (2026-11-26)

- `place('auto', …)` no arma nada: guarda el lugar en `autoSpawns` (`x`, `y`, `z`, `yaw`, `color`). Después de los postes, la `y` de cada uno se ajusta con `groundHeight`. `nearSolid` también evita los lugares de los autos.
- `dinamicos`: lista de autos ([[autos.js]]) que [[manejar.js]] llena en cada partida. `groundHeight(x, z, y, ignorar)` cuenta su capó, techo y baúl como piso (`sueloAuto`) y `collide(pos, r, h, ignorar)` empuja fuera de su caja (`empujarDeAuto`); `ignorar` es el propio auto cuando el que choca es un auto. Ver [[Autos]].

**2026-12-23.** `celdas` guarda las construcciones por celda (`'i,j'`) y `structsCerca(x, z, r, fn)` recorre solo las de alrededor: lo usan `groundHeight`, `techoConstruido` y `collide`. El canto de arriba de las paredes se pisa. Ver [[Construcción]].

`materialesSuelo(sueloMate, aguaMate)` (2026-12-23): cambia el material de terreno, calles y río por su versión sin brillos ([[terreno.js]]), lo llama [[calidad.js]].

`detalleFino(camera, alto, pixel)` (2026-12-23): por cuadro, según la distancia a la caja de cada malla de edificios, dibuja las tres tandas de [[mallas.js]], dos o una. `pixel` sale del nivel de [[calidad.js]]; si falta vale `PIXEL_FINO` = 1,6 píxeles.

## Armado de a pasos (2026-12-23)

`layout()` pasó a ser el generador `pasos()`: el mismo armado, con cortes cada pocos ms. El constructor lo recorre entero, así que para el navegador y las pruebas no cambia nada; con `aPoco = true` (cuarto parámetro) no lo recorre y lo hace [[islas.js]] en el servidor.
