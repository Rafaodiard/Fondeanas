# movimiento.js

Volver a [[Inicio]] · [[Arquitectura]] · sistemas: [[Moverse a pie]] · [[Deslizarse]]

Archivo: `public/js/movimiento.js`. Física del jugador a pie, sin Three.js ni teclado: la usan [[main.js]] (`updateMe`), [[server.js]] (`danioCaida`, `MOV.AGUA`) y las pruebas en Node.

## Datos

- `MOV`: velocidades (`CORRER` 7, `SPRINT` 9,5, `AGACHADO` 3,5, `APUNTANDO` 3,5, `NADAR` 4, `COSTADO` × 0,9, `ATRAS` × 0,8), `GRAVEDAD` 25, `SALTO` 8,5, `COYOTE` (0,1 s para saltar después de salir de un borde), `BUFFER` (0,13 s que se acuerda del salto apretado antes de tocar el piso), alturas parado y agachado, `PASO` (1/60 s: la física corre en pasos fijos como máximo de ese tamaño, por eso el salto sube lo mismo a cualquier FPS).
- `ENERGIA`: `MAX` 100, gasta 12 por segundo de sprint, vuelve a 22 por segundo después de 0,8 s; al llegar a 0 hay que juntar 25 para volver a usarla.
- `TREPAR`: de 0,7 a 2,15 m sobre los pies (saltando llega a bordes de unos 3 m), hasta 1 m adelante, tarda 0,24 s más 0,14 por metro.

## Funciones

- `estadoPie()`: los campos que se suman a `me` (`energia`, `cansado`, `sprint`, `agachado`, `tSalto`, `trepa`, `suaviza`…).
- `moverPie(world, me, ent, dt, desliza)`: un cuadro a pie. `ent` = `{ x, z, fw, lat, corre, tira, saltando }`. Devuelve `{ salto, trepa, cayo }`. `desliza(h)` corre en cada paso mientras `me.desliz` ([[caida.js]]).
- `agacharse(world, me, si)`: se agacha o se para; no se para si no hay lugar arriba (`puedePararse`). Devuelve si pudo.
- `buscarBorde` / `intentarTrepar`: con `world.bordeEntre` de [[world.js]] busca un borde adelante con lugar para pararse; descarta rampas, escaleras y lomas, que se suben caminando.
- `danioCaida(m)`: daño según los metros que se cayó (tabla con interpolación: 13 m 0, 16 m 19, 20 m 49, 24 m 100).

## Pruebas

`node tools/movimiento/pruebas.mjs` (en Node, con el mapa de verdad): salto y velocidad iguales de 24 a 240 FPS, energía, salto con margen, agacharse debajo de algo bajo, trepar, rampas y la tabla de caídas.

Con `me.caido` (derribado, [[Equipos y derribado]]) la velocidad es `DERRIBADO.vel`, el cuerpo es bajo y no se salta, trepa ni corre.
