# desafios.js

Volver a [[Inicio]] · lo usan [[server.js]], [[cuentas.js]], [[menu.js]] y [[hud.js]] · decisión en [[Mejora grande de interfaz y sonido]]

Archivos: `public/js/desafios.js` (catálogo, compartido) y `servidor/desafios.js` (2026-12-23).

- `DESAFIOS`: `{ id, nivel, que, meta, pavos, texto, icono }`. `nivel` 0 fácil, 1 intermedio, 2 difícil. `que` es lo que se cuenta: varios desafíos pueden contar lo mismo con otra meta, pero nunca le tocan juntos a una cuenta.
- `BONO_DESAFIOS`: pavos de más por los tres del día. `PARTIDA_MINIMA`: segundos para que una partida cuente. `LEJOS_DESAFIO`: metros de una eliminación lejana.
- `desafiosDe(cuentas, u)`: los tres del día, sorteados con el nombre de la cuenta y la fecha. Quedan en `u.desafios = { dia, lista: [{ id, n }], bono }`. Cambian con la tienda (`diaDe`).
- `sumar(cuentas, u, que, n)`: suma y devuelve los avisos. Al llegar a la meta paga en el momento, una sola vez, y suma lo mismo a `u.stats.xp` (cuenta para el nivel del menú).
- En [[server.js]], `desafio(p, que, n)` lo llama desde los cofres, suministros, construcción, curarse, autos, pico, daño, eliminaciones y `premiar`, y le manda el mensaje `desafio` a esa persona. Los invitados y los bots no tienen desafíos.

Prueba: `node tools/desafios/pruebas.mjs`.
