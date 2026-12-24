# calidad.js

Volver a [[Inicio]] · [[Rendimiento]] · lo usa [[main.js]] · pedido en [[Compus flojas]]

Archivo: `public/js/calidad.js` (2026-12-01). Calidad gráfica según la compu, ajuste automático según los FPS y recorte de lo que no se ve (culling).

## Niveles (`NIVELES`, `ORDEN`)

Del más liviano al más lindo: `minima`, `muybaja`, `baja`, `media`, `alta`.

| Nivel | Resolución | Sombras | Distancia de dibujo | Cofres / loot / autos | Otros |
|---|---|---|---|---|---|
| Mínima | 60 % (tope 1×) | no | 450 m | 55 / 45 / 90 m | sin nubes, efectos reducidos, minimapa 12 veces por segundo |
| Muy baja | 80 % (tope 1×) | no | 600 m | 70 / 60 / 120 m | sin nubes, efectos reducidos, minimapa 15 por segundo |
| Baja | tope 1× | no | 800 m | 90 / 80 / 160 m | sin nubes, minimapa 20 por segundo |
| Media | tope 1,25× | 1024, redibujada cada 2 cuadros | 1000 m | 120 / 110 / 220 m | |
| Alta | tope 2× | 2048 | 1200 m (la de siempre) | 160 / 160 / 300 m | |

La niebla empieza al 23 % de la distancia de dibujo y termina en ella (en alta: 280-1200 m, como antes), así nada aparece de golpe. Desde arriba (bus, caída) la distancia crece 3 m por cada metro de altura sobre 50 m, hasta 1200. La opción `resolucion` de [[controles.js]] multiplica encima.

## Qué compu es (`detectarEquipo`, `nivelInicial`)

Con un contexto WebGL descartable lee la placa de video (`WEBGL_debug_renderer_info`) y mira núcleos y memoria:

- dibujo **por software** (SwiftShader, llvmpipe, "Microsoft Basic Render": la aceleración por hardware del navegador está apagada) → mínima, y [[main.js]] muestra un aviso (`#avisoPlaca`) con cómo prenderla;
- celular → muy baja; placa **integrada** (Intel, AMD "Radeon Graphics"/Vega, Mali, Adreno…) → baja (muy baja con 4 núcleos o 4 GB o menos); **dedicada** (NVIDIA, Radeon RX…) → alta (media con 4 núcleos o menos); desconocida → media.

Lo que aprendió la calidad automática se guarda en `localStorage` (`sf-calidad-auto`, junto con el nombre de la placa) y la próxima vez arranca ahí.

## Calidad automática (`crearCalidad` → `medir`)

La opción `calidad` vale `auto` por defecto. En partida (también en el bus) mide los FPS cada 2 s (`AUTO`): menos de 40 dos veces seguidas → baja la nitidez al 80 % (`AUTO.NITIDEZ`, desde el 2026-12-23) y, si sigue igual, baja un nivel; menos de 24 una vez → baja un nivel directo (en Mínima, la nitidez es lo último que queda); más de 57 durante 10 s → recupera la nitidez o sube un nivel. Si sube y enseguida tiene que bajar, no vuelve a probar subir por 60 s (y el doble cada vez). La medición que sigue a un cambio no cuenta (recompilar sombras da un tirón). Con un nivel elegido a mano no cambia nada solo. `aplicar()` pone la resolución, las sombras, las nubes y los efectos reducidos (`fx.efectosPocos` de [[efectos.js]]).

## Recorte por cuadro (`recortar`, `prepararMundo`, `antesDeDibujar`)

- **Grande y quieto** (`world.estaticos` de [[world.js]]: trozos de terreno, trozos de casas de 160 m, zonas de árboles, cactus, carteles): no se dibuja si está más lejos que la distancia de dibujo (los carteles, a la distancia de los autos). Lo que queda fuera de la pantalla ya lo descarta three.js trozo por trozo.
- **Chico** (grupos que arma [[main.js]]: cofres, loot del piso, autos y los otros jugadores): se apaga entero si está más lejos que el límite del nivel, fuera de la pantalla (esfera con 4 m de margen si hay sombras, porque algo fuera de la pantalla puede tirar sombra adentro) o **tapado**. Tapado = desde la cámara no se ve ni la punta de arriba ni un punto a un tercio de la altura: se marcha sobre el alto del terreno cada 3 m y se tira un rayo con BVH ([[rayos.js]]) contra las mallas de choque del mapa (`camMeshes`, sin los vidrios: por una ventana se ve). Hasta 10 revisiones por cuadro; cada objeto se revisa cada 3, 8 o 15 cuadros según lo cerca que esté, o enseguida si la cámara se movió más de 1,5 m. Se apaga con dos revisiones seguidas tapado y se prende con una libre. A menos de 8 m nada se apaga por tapado. La altura del loot es la del haz de luz del arma; el cofre con el haz dorado de la [[Tienda pirata]] no se recorta nunca.
- `userData.recorte` dice por qué se apagó (1 lejos, 2 fuera de la pantalla, 3 tapado). Para los jugadores, el juego usa `o.vis` (está en el juego) y no `mesh.visible` (disparos, atropellos de [[manejar.js]], música de los bailes, marcas de [[mapaHud.js]]). A un jugador recortado a más de 15 m no se le animan los huesos.
- `antesDeDibujar`: en media la sombra se redibuja cada 2 cuadros (`shadowMap.autoUpdate` en false solo en partida). Además le da un número propio a cada dibujo (`renderer.info.render.frame++`): Three recalcula los huesos una vez por número y lo cambia justo antes de las sombras, así que con la sombra cuadro por medio el cuerpo se dibujaba un cuadro atrasado y el arma flotaba separada (arreglado 2026-12-23; lo revisa `tools/animaciones/juego.mjs`).

Pruebas: `node tools/rendimiento/recorte.mjs` (ver [[Rendimiento]]).

Desde el 2026-12-22 cada nivel fija también `suelo` y `agua` (detalle 0 a 2 de los shaders de [[terreno.js]]): 0 en Mínima y Muy baja, 1 en Baja y Media, 2 en Alta. Las nubes lejanas son parte del cielo ([[ambiente.js]]) y se ven en todos los niveles; `nubes` apaga solo las de cerca.

Desde el 2026-12-23 también fija la vegetación ([[vegetacion.js]], [[pasto.js]]): `arboles` (hasta dónde van con el modelo completo: 0, 0, 25, 45 y 60 m), `arbustos` (hasta dónde se dibujan: 110 a 300 m), `pasto` (radio: 0, 0, 22, 40 y 60 m) y `viento` (apagado en Mínima y Muy baja).

`umbral` (2026-12-23): cada nivel fija el error en píxeles que acepta [[detalle.js]] al simplificar; [[main.js]] lo aplica en cada cuadro.

## Placas escondidas y memoria (2026-12-23)

- `detectarEquipo` pide un contexto con `failIfMajorPerformanceCaveat`: si el navegador lo niega, está dibujando sin placa, aunque esconda el nombre (Brave contesta "Brave"). Si el nombre no dice nada, `medirPlaca` hace una prueba corta de dibujo. En Brave no se usan los núcleos ni la memoria, porque los inventa.
- `clasificar` es la cuenta sola, sin navegador: la prueba `tools/rendimiento/equipo.mjs`. Saca "(TM)" y "(R)" del nombre antes de mirarlo.
- Lo aprendido (`sf-calidad-auto`) guarda también si había placa (`sinPlaca`): al prender la aceleración se vuelve a detectar.
- `texturasALaMitad(nivel, equipo)`: texturas chicas en Baja o menos, o con 4 GB o menos. Se decide al cargar; cambiar de nivel en la partida no las cambia.
- `matricesDeLoVisible(scene)`: los grupos de recorte con `sinMatriz` (cofres y loot) no recalculan sus matrices mientras no se ven.

## Suelo sin brillos y detalle fino (2026-12-23)

- `aplicar` y `prepararMundo` llaman a `world.materialesSuelo` ([[world.js]]): sin sombras, suelo y calles sin brillos; con `agua` 0, también el río.
- `fino`: cuántos píxeles tiene que medir el detalle de un edificio para dibujarse (2,6 en Mínima; 2,2 en Muy baja; 1,8 en Baja; 1,6 en Media y Alta). [[main.js]] se lo pasa a `world.detalleFino`.
