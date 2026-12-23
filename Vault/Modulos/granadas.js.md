# granadas.js

Volver a [[Inicio]] · sistema: [[Granadas]] · del lado del servidor: [[granadas.js (servidor)]]

Archivo: `public/js/granadas.js` (2026-12-23). `crearGranadas({ scene, camera, me, getWorld, sfx, sendMsg })`, lo usa [[main.js]].

- `apuntar(c)`: muestra el arco (bolitas que crecen con la distancia y un aro donde toca); `apuntar(null)` lo esconde.
- `tirar(slot, c)`: la granada propia aparece en el momento y manda `lanzar`; `llega(m, mia)` le pone el número que le dio el servidor, o hace aparecer la de otro.
- `exploto(id)`: la saca cuando llega `boom` o `impulso`. `update(dt)` la hace volar con el reloj real ([[lanzables.js]]) y titilar cada vez más rápido.
