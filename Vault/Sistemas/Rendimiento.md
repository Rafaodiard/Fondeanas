# Rendimiento

Volver a [[Inicio]] · pedido en [[Optimizar el juego]]

Optimización del 2026-11-28 (pedido de Rafael: "Optimiza lo mas que puedas el juego"), sin cambiar cómo se juega ni cómo se ve.

## Cliente (dibujo)

Medido en la nube con swiftshader (la GPU la simula la CPU, así que sirve para comparar, no como FPS reales). Antes, cada cuadro dibujaba unos **3,1 millones de triángulos en ~1000 llamadas**: el 85 % era el loot del piso y los cofres de alto detalle (un rifle tiene 22 mil triángulos, un cofre 23 mil) dibujados dos veces (pantalla y sombra) aunque estuvieran a 100 m.

- **Detalle según la distancia** ([[detalle.js]]): niveles simplificados con meshoptimizer que comparten los vértices; se usa el más simple cuyo error mide menos de medio píxel en pantalla. En los lugares de la prueba los triángulos bajan entre 30 % y 62 % (Puerto Bruma: 2,89 M → 1,09 M) y cambian como mucho 74 de 518 mil píxeles (0,014 %).
- **Rayos con BVH** ([[rayos.js]]): `castRay` (pico, disparos y la barra de vida que se mira en cada cuadro) y el brazo de la cámara pasan de 3,8 + 3 ms a 0,3 + 0,1 ms por cuadro.
- **Árboles, arbustos y rocas por zonas de 200 m** ([[world.js]]): la cámara y la sombra del sol descartan las zonas que no ven (antes se dibujaban los 1300 árboles en cada pasada).
- **Matrices fijas**: lo que no se mueve del mapa, el loot oculto (a más de 160 m) y los cofres quietos lejos (a más de 45 m) no recalculan sus matrices en cada cuadro ([[world.js]], [[loot.js]]).
- **Una pasada para lo aditivo de dos caras** (`forceSinglePass`: haz de las armas, brillo del cofre, aros de las marcas de [[mapaHud.js]]): three.js los dibujaba dos veces y recompilaba el estado del material en cada una.
- Menos objetos nuevos por cuadro en la cámara y el movimiento ([[main.js]]).

Resultado medido (misma partida y los mismos 11 lugares antes y después, `node tools/rendimiento/escena.mjs`, ventana de 320×180): triángulos por cuadro 2,15 M → 0,89 M (−59 %), tiempo por cuadro con la GPU simulada 2,5 s → 0,77 s, JS de three.js al dibujar 11,4 → 8,6 ms. Las llamadas de dibujo quedaron casi iguales (~650). Tabla completa en el README (sección Rendimiento). El JS por cuadro pasó de ~22 ms a ~16 ms en la nube, casi todo lo que queda es three.js dibujando.

## Servidor

Perfil con 11 bots (150 s): el servidor usaba 13,5 % de un núcleo y el 70 % de eso era armar las grillas de navegación de los bots ([[navegacion.js]]).

- Grillas de navegación ~37 % más rápidas con el mismo resultado exacto (huella igual): el techo de cada lugar sale de la misma pasada que los pisos, los vecinos van a búferes fijos y `Solidos.push` de [[colision.js]] no usa funciones intermedias.
- Con 11 bots (150 s de partida, `tools/bots/partida.mjs` con `--cpu-prof`) el servidor pasó de 13,5 % a 10,4 % de un núcleo (−23 %).
- El `state` que reenvía el servidor no lleva los campos que valen falso/0 (`compactarEstado` en [[server.js]]): de 145 a 93 bytes el estado típico, que es el mensaje que más se manda (15 por segundo por jugador a todos los demás). Ver [[Protocolo de red]] y [[Jugar online]] (límite de datos de Render).

## Herramientas

- `node tools/rendimiento/escena.mjs`: llamadas de dibujo, triángulos y tiempo por cuadro en 10 pueblos y desde arriba (`JSON=archivo` guarda los números, `ANCHO=` cambia la ventana).
- `node tools/rendimiento/detalle.mjs`: el detalle según la distancia no cambia lo que se ve (`CAPTURAS=carpeta` guarda las imágenes con y sin).
- `node tools/rendimiento/navegacion.mjs [cantidad]`: tiempo de armar grillas de navegación y una huella que tiene que dar siempre `5ceca610c8a90a2531458d208c0cbfb320ef9ef6`.
