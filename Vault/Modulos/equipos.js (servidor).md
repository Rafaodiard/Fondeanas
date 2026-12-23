# equipos.js (servidor)

Volver a [[Inicio]] · sistema: [[Equipos y derribado]] · reglas compartidas: [[equipos.js]]

Archivo: `servidor/equipos.js` (2026-12-23). Lo usa [[server.js]]; el jugador lleva `eq` (equipo), `caido` (está en el piso) y `levanta` (a quién está ayudando).

- `esAliado`, `deEquipo`, `equiposVivos`: quién es compañero de quién y cuántos equipos quedan.
- `repartir(room)` y `elegir(room, p, eq)`: armar los equipos en la sala y pasarse a otro con lugar.
- `quedaDerribado(room, p)`: solo si queda alguien del equipo en pie. `derribar(...)`: lo deja en el piso y avisa con `derribo`.
- `ayudar` y `soltar`: empezar y dejar de levantar. `avanzar(room, now, seg, ctx)`, en cada tick: descuenta la vida del que está en el piso, termina el levantar y manda a cada uno la vida de sus compañeros (`equipo`), solo cuando cambia.
- Volver a la partida: `anotarVuelta` (guarda la hora en `p.vuelve`), `acercarVuelta` (una eliminación del equipo) y `lugarVuelta` (dónde cae); `avanzar` llama a `reaparecer` de [[server.js]] cuando llega la hora.
- En [[server.js]]: `caer` decide entre derribado y eliminado; `eliminar` le da la eliminación al que derribó, elimina a los que estaban en el piso cuando cae el último en pie y pone el puesto del equipo entero.
