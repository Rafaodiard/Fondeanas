# Rendimiento

Volver a [[Inicio]] · pedidos en [[Optimizar el juego]] y [[Compus flojas]] · ver [[calidad.js]]

## Menos trabajo para la placa (2026-12-23)

Segunda tanda del pedido de [[Compus flojas]]:

- Orden de dibujo: edificios, calles (`renderOrder` 1), terreno (2) y cielo (10, [[ambiente.js]]), así no se pinta lo que queda tapado.
- El patrón de [[mallas.js]] devuelve el promedio sin hacer la cuenta cuando ya está borrado por la distancia.
- Sin sombras, suelo y calles usan un material sin brillos (`matMate` de [[terreno.js]], `materialesSuelo` de [[world.js]]).
- `fino` por nivel y un escalón de nitidez en la automática ([[calidad.js]]).

| Tiempo por cuadro con GPU simulada | Antes | Ahora |
|---|---|---|
| Alta | 630 ms | 480 ms (−24 %) |
| Baja | 375 ms | 255 ms (−33 %) |
| Mínima | 140 ms | 120 ms (−13 %) |

Promedio de dos corridas en 3 pueblos a 1536 × 735 con swiftshader, contra la versión de antes de las dos tandas del 2026-12-23. Las corridas varían hasta un 30 %: sirve de referencia, no como FPS reales.

## Memoria y placas escondidas (2026-12-23)

Pedido en [[Compus flojas]]. Memoria de JavaScript en partida (Mínima, medida con el inspector de Chrome): objetos 263 → 61 MB, buffers 175 → 128 MB. Eran listas de [[mallas.js]] que quedaban vivas después de armar el mapa, y vértices de 44 bytes sin índice. Las texturas van a la mitad en compus flojas ([[assets.js]]). Lo de detectar la placa está en [[calidad.js]].

Medido en la compu de Rafael (Radeon RX 6550M, 1920 × 918, versión publicada antes de este cambio): en Alta la placa tarda 7 a 8 ms por cuadro y el JavaScript unos 5 ms.

## Menos llamadas de dibujo (2026-12-23)

- [[fusion.js]]: autos (de ~50 mallas a 7), bus (6) y armas del piso (2).
- [[lucesLoot.js]]: anillos, halos, haces y chispas de todo el loot y los cofres en dos mallas.
- Detalle fino: cada malla de edificios ([[mallas.js]], `TANDAS`) guarda al final lo mediano y lo chico, y `world.detalleFino` ([[world.js]]) corta esa parte de lejos con `setDrawRange`.
- `umbral` por nivel en [[calidad.js]]: error en píxeles que acepta [[detalle.js]] (0,5 en Alta y Media; 0,7 en Baja; 1 en Muy baja; 1,2 en Mínima).
- Lo revisa `tools/rendimiento/recorte.mjs`, sección "Menos llamadas de dibujo".

| | Antes, Alta | Ahora, Alta | Antes, Mínima | Ahora, Mínima |
|---|---|---|---|---|
| Llamadas de dibujo por cuadro | 396 | 259 (−34 %) | 121 | 116 |
| Triángulos por cuadro | 1,14 millones | 0,96 millones (−16 %) | 452 mil | 313 mil (−31 %) |
| Tiempo por cuadro con GPU simulada | 264 ms | 236 ms (−11 %) | 59 ms | 49 ms (−17 %) |

Altoplaza en Alta: 752 → 351 llamadas. Se midió con `LUGARES=4` en Alta y `LUGARES=5` en Mínima.

## Compus flojas (2026-12-01)

Pedido de Rafael: el juego le andaba a 0-10 FPS; "que lo que no ves no se renderice" y que ande en casi cualquier compu (ver [[Compus flojas]]). Todo en [[calidad.js]]:

- **Calidad Automática por defecto**: arranca según la placa de video (por software → Mínima con aviso de prender la aceleración por hardware; integrada → Baja; dedicada → Alta) y baja o sube un nivel según los FPS medidos en la partida. Niveles nuevos **Muy baja** y **Mínima** (menos resolución, sin sombras, niebla más cerca, sin nubes, efectos reducidos, minimapa a 12-15 por segundo, cofres/loot/autos solo de cerca). En Media la sombra se redibuja cada 2 cuadros y el loot no tira sombra.
- **Terreno en 36 trozos de 200 m** ([[world.js]]): antes era una malla de 180 mil triángulos que se dibujaba entera.
- **Distancia de dibujo** con la niebla justo antes: lo grande y quieto (`world.estaticos`) más lejos no se dibuja.
- **Lo chico que no se ve no se dibuja**: cofres, loot, autos y jugadores fuera de la pantalla, más lejos que el límite del nivel o **tapados** por paredes o terreno (rayos con BVH, de a 10 por cuadro). A los jugadores recortados no se les animan los huesos.
- Con el menú principal abierto no se dibuja el juego; el dibujante pide la placa buena (`powerPreference`); el suavizado de bordes solo en Media y Alta.

Medido con `node tools/rendimiento/escena.mjs` (mismos 11 lugares, ventana de 320×180, GPU simulada):

| | Antes | Alta | Automática (sin placa → Mínima) |
|---|---|---|---|
| Llamadas de dibujo | 649 | 274 (−58 %) | 93 (−86 %) |
| Triángulos | 883 mil | 619 mil (−30 %) | 333 mil (−62 %) |
| JS de three.js al dibujar | 9,7 ms | 5,3 ms | 4,1 ms |
| Cuadro con GPU simulada | 779 ms | 534 ms | 97 ms |

Con `DESGLOSE=1` se vio que en los pueblos la mitad de las ~1200 llamadas eran cofres (unas 14 mallas cada uno, 362 llamadas en Puerto Bruma) y loot, casi todos dentro de casas o detrás de la cámara: en Alta quedan 14. `node tools/rendimiento/recorte.mjs` revisa en 12 lugares que en Alta lo recortado no cambie la imagen (0 a 11 píxeles de 518 mil) y que la calidad automática baje de a un nivel a 10 FPS y vuelva a subir a 60.

## 2026-11-28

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
- `node tools/rendimiento/recorte.mjs`: el recorte de [[calidad.js]] no cambia lo que se ve y la calidad automática baja y sube (`CAPTURAS=carpeta`).
- `escena.mjs` acepta `DESGLOSE=1` (llamadas y triángulos por tipo de objeto, pantalla y sombra), `CALIDAD=nivel` y `ESPERA=cuadros`; también mide el resto del JS del cuadro.
- `node tools/rendimiento/navegacion.mjs [cantidad]`: tiempo de armar grillas de navegación y una huella que tiene que dar siempre `d4a7a4cc4b8dd109adf9ac63526ac25d612fcd6c` (2026-12-24, por las [[Canjeadoras y bancos de mejoras]]; el mismo día había cambiado por la escalera de los silos y el tractor; antes cambió el 2026-12-23 al sacar de los sólidos las hojas de las puertas, ver [[Puertas]]; antes era `35474d91…`). Si cambia sin haber tocado los sólidos del mapa, algo se rompió.
