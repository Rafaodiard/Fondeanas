# trampas.js

Volver a [[Inicio]] · lo usa [[server.js]] · decisión en [[Seguridad y trampas]]

Archivo: `servidor/trampas.js` (2026-12-23, solo servidor). Revisa que lo que manda cada navegador sea posible. Ante la duda acepta.

## Moverse

- `siguienteEstado(actual, pide)`: del bus se cae, el paracaídas se abre y se cierra, y en el piso ya no se vuelve al aire, salvo una vez después de cada salto en un trampolín ([[Trampas de pinchos y trampolines]]).
- `revisarMovimiento(room, p, q, estado, now)`: `null` si está bien o `{ por, a }` con el lugar adonde devolverlo. `por`: `rápido` (cada uno junta metros a la velocidad máxima de su estado y los gasta al moverse), `hundido` (abajo del terreno), `planea` (sube cayendo del bus) o `vuela` (más alto que un salto con trepada, o sin bajar). La cuenta vive en `p.margen`; después de un corte de red no se recorta por medio segundo, porque todo llega junto.
- `darMargen(p, metros)`: a quien recibe un empujón (granada de impulso, auto) le suma metros y lo deja volar 8 s. `dejarPlanear(p)`: lo mismo para un trampolín, y por 6 s puede abrir el paracaídas. `margenBus(p)`: al saltar del bus, 90 m más, porque una PC trabada lo ve atrasado.
- `autoValido(a, d, now)`: lo mismo para un auto. `enElAire(p)`: para el daño por caída aunque el navegador no lo diga.

## Tirar

- `anotarLugar(p, now)`: guarda los últimos 10 lugares (uno por tick) porque a los demás se los ve un poco atrasados.
- `pasaBala(world, a, b, antes)`: si la recta queda libre de terreno, edificios, puertas cerradas y construcciones puestas antes de `antes`. Los vidrios, árboles y rocas no cuentan.
- `seVen(room, a, b, now)`: tiros instantáneos y pico. `estabaAhi`, `bocaValida` y `vueloValido`: balas y cohetes que viajan.

Pruebas: `node tools/seguridad/partida.mjs` (60 personas simuladas con la física del juego, que no se puede frenar nunca, y después cada trampa) y `node tools/seguridad/juego.mjs` (navegador).
