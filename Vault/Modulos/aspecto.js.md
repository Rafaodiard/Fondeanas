# aspecto.js

Volver a [[Inicio]] · sistema: [[Cuentas, tienda y skins (sistema)]] · arte: [[Pipeline de skins]]

Archivo: `public/js/aspecto.js` (2026-11-26, cuerpo por piezas 2026-12-23). Hace que cada skin se vea en el juego, sobre el mismo personaje de [[rig.js]] (mismo esqueleto y altura).

## Cómo se arma el cuerpo

- `armadoDe(look)` decide el cuerpo (`look.cuerpo`: `'m'` de `personaje.glb` o `'f'` de `cuerpos.glb`), la complexión (`look.complexion`: `'robusto'` o `'fino'`, otras posiciones para la misma malla), el peinado, las mangas (`'cortas'`, `'largas'`, `'sin'`) y qué piezas se esconden: las de `look.ocultar`, las que tapa cada prenda y la cabeza si el traje trae una entera.
- `geoArmada()` saca de la lista de triángulos las piezas escondidas; los vértices se comparten. Cada combinación se arma una vez y la usan todos los que la llevan. Le avisa a [[detalle.js]] de qué malla sale (`derivadas.js`), así los niveles de detalle no se calculan de nuevo.
- Cuerpo, ropa de base, pelo y cara son **una sola llamada de dibujo** con un solo material. Cada prenda de `ropa.glb` (`look.ropa`) suma otra, atada a los mismos huesos (`ponerPrenda`), y todos los accesorios rígidos juntos, otra ([[fundirAcc.js]]).
- Las piezas y las zonas de color están en [[piezas.js]].

## Shader de skins

`materialSkin(base, opciones)` clona el material y le inyecta código con `onBeforeCompile`:

- **Zonas del héroe**: cada vértice trae en `_PIEZA` a qué pieza pertenece y una tabla de 64 lugares (`tablaPiezas`) dice por qué color se multiplica la textura (que guarda la ropa en gris) y qué efectos lleva. Los guantes con color propio no llevan el patrón de la camisa.
- **Patrones** en el espacio de la malla: camuflaje, rayas, cuadros, manchas, escamas, vendas, circuito, pelaje, lunares, degradé y llamas.
- **Efectos animados** (emisivos): holo, lava, galaxia, neón y pulso. El tiempo lo avanza `avanzarAspecto(dt)` desde [[main.js]].
- **Acabados metálicos**: oro y cromo.
- **Corte de cabeza**: con un traje de cabeza entera (`cab_*`) se descarta la piel por encima de `CORTE_CABEZA` (1,615, el cuello lo pone el accesorio) y todo lo de la cara; las cabezas salen de `cabezas.glb` ([[Pipeline de skins]]); con sombrero, el pelo por encima de `ALTO_PELO`.
- El GLB del héroe viene cuantizado (posiciones de -1 a 1, la escala quedó en las inversas de los huesos): `deqDe(material)` saca esa matriz del esqueleto en reposo y el shader la usa para tener la posición en metros (`vSfPos`).

## Funciones

- `vestir(personaje, sk, color)`: arma el cuerpo, pone los materiales del traje (cacheados por traje) y las prendas, cuelga los accesorios del hueso que les toca según el prefijo del nodo (tabla `HUESOS`: cabeza, columna, cadera, brazos, piernas; con la inversa de la pose de reposo; primero busca en `accesorios.glb` y si no en `skins.glb`), saltea los `espalda_` y `lumbar_` del traje si hay mochila puesta, cuelga la mochila y pinta el paracaídas. La llama `createCharacter` de [[models.js]].
- `modeloPico(id)`, `envolver(arma, id)`, `modeloMochila(id)`: para la mano y para las fotos de [[vitrina.js]].
- `avanzarAspecto(dt)`, `TIEMPO`.

Se revisa con [[skins.html]], `node tools/skins/pruebas.mjs` y las fotos de `node tools/skins/laminas.mjs` (trajes, cara, torso, poses).

## Deshacerse (2026-12-23)

`disolver(char)` devuelve `{ poner(0..1), volver() }`. Los materiales de una skin los comparten todos los que la llevan, así que mientras dura le pone al personaje copias con su propio `uSfDis`; el shader descarta los píxeles de abajo para arriba con ruido y enciende el borde. Es el mismo programa que siempre, no compila nada nuevo. Las mallas sin el shader de skins se esconden en la mitad. Lo usa [[eliminacion.js]].

## Lo que se mueve solo (2026-12-23)

`colgar` ablanda las capas, colas y alas con `ablandar` de [[colgantes.js]] y las anota en `userData.blandos`; [[rig.js]] las mueve.

## Trajes que se encienden (2026-12-24)

Los trajes con `look.brillo` en [[skins.js]] (ninja, rey, dj, demonio, espectro, dragon, mecha, androide) reaccionan a las eliminaciones de quien los lleva. `vestir` les pone copias de los materiales con su propio `uSfEn` (`hacerReactivo`) y [[main.js]] llama a `energizar(personaje, eliminaciones, dt)` en cada cuadro, para uno mismo y para los demás. El brillo sube con cada eliminación hasta la quinta, y cada una nueva da además un fogonazo de unos dos segundos. En la lava también se ensanchan las grietas.

`copiaDe(material, uniforms)` hace esas copias, y también las de `disolver`: usan el mismo programa. Copia `defines` a mano, porque sin `SF_PIEZA` el traje pierde sus colores; `tools/skins/pruebas.mjs` lo revisa.

## Luz de borde (2026-12-24)

El shader oscurece apenas los pies y suma una luz suave en el contorno (`GLSL_BORDE`), para que el personaje se despegue del pasto. Va en el cuerpo, las prendas y los accesorios unidos, sin texturas ni llamadas de dibujo nuevas.
