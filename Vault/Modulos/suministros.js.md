# suministros.js

Volver a [[Inicio]] · sistema: [[Suministros]]

Hay tres archivos (2026-12-23):

- `public/js/suministros.js` (compartido): `planearSuministros(world, fases, entera, rand)` elige cuándo y dónde caen (adentro del próximo círculo, en tierra casi plana, lejos de árboles, techos y otras cajas), `alturaSuministro(s, t)` da la altura según la hora, `enElPiso` y `chocarSuministro` (la caja frena al jugador cuando está en el piso). Los datos (`SUMINISTRO`) y lo que traen (`lootSuministro`) están en [[items.js]].
- `servidor/suministros.js`: `avanzar` los suelta a su hora, `golpearGlobo` les saca vida al globo, `buscar` y `abrir` manejan la apertura, `publico` arma lo que viaja por la red.
- `public/js/suministros3d.js`: la caja, el globo que se hamaca, el haz de luz, la tapa que se abre, los tiros al globo y a la caja (`rayo`) y cuál se puede abrir (`cercano`).
