# zonaJuego.js

Volver a [[Inicio]] · [[Mapa según los jugadores]] · [[Tormenta]] · [[Bus, caída y paracaídas]]

Archivo: `public/js/zonaJuego.js`. Compartido, sin Three: lo usan [[server.js]] (arma la partida), [[main.js]] (la sala muestra el tamaño, el bus dice para cuántos es). La isla chica la arma [[world.js]] con `mapa.isla`, y [[mapaHud.js]] se encuadra en ella con `world.marco`. Pruebas en el navegador: `node tools/zonaJuego/capturas.mjs 3`. Pruebas: `node tools/zonaJuego/pruebas.mjs`.

## Qué exporta

- `ISLA_RADIO` = 500 (radio aproximado de la tierra), `JUGADORES_ISLA_ENTERA` = 20, `RADIO_MIN` = 170, `VEL_BUS` = 1440 / 22 m/s.
- `radioZona(n)`: radio de la isla de la partida para `n` jugadores (desde 2026-12-23 la isla es físicamente más chica: [[Mapa según los jugadores]]), `500 · √(n / 20)` con mínimo 170; `null` = isla entera (con 1 jugador, que es para explorar, o cuando el radio llega al 94 % de la isla, o sea desde 18 jugadores).
- `tamanoMapa(n)`: `{ id, nombre, r }` con `id` `chica` (r < 250, hasta 4 jugadores), `mediana` (r < 380, de 5 a 11), `grande` (de 12 a 17) o `entera`.
- `planearPartida(world, n, { altura, rand })` → `{ mapa, bus, fases }`:
  - `mapa`: `{ n, id, nombre, entera, x, z, r, isla }`: `isla = { x, z, r }` es la isla chica (centro y radio, solo si no es la isla entera) y `x, z, r` el primer círculo de la tormenta (`r` de la isla + 30, para tapar la costa; en la isla entera `x = z = 0`, `r = 900`).
  - `bus`: `{ from, to, duration }` (la forma de siempre de `room.bus`; `start` lo pone el servidor).
  - `fases`: las fases de la tormenta (la forma de siempre de `room.storm.phases`).
- `fasesTormenta(c, r0, f, s, tf, primeraEspera)`: las 11 fases con el primer círculo en `c`, el último en `f`, radios intermedios escalados por `s` y tiempos por `tf`.
- `enZona(mapa, p, margen = 15)`: si un punto está adentro del primer círculo (ya no lo usa el servidor: la isla chica solo tiene sus propios cofres y loot).

## Cómo elige

- **Isla entera**: bus a 720 m del centro con corrimiento de hasta ±180 m, 22 s; tormenta 900 → 330 → 140 → 45 → 20 → 8 → 0, con el final en tierra elegido igual que en las zonas.
- **Isla chica**: mezcla los pueblos al azar y, alrededor del primero, prueba 24 centros (hasta `r − radio del pueblo − 8` del pueblo, sin pasar `500 − 0,55 r` del medio). Sirve si el pueblo entra entero (con 5 m de margen), el círculo es al menos 70 % tierra (tierra firme = 1, agua baja como la ciénaga = 0,5, mar y bahía = 0), tiene al menos `min(n, 4)` cofres y `4n` lugares de loot. Si alrededor de ese pueblo no hay ninguno, pasa al siguiente. Así cada partida cae en otro lado.
- **Último círculo**: hasta 0,45 r del centro de la isla, en tierra (`terrainHeight > 0,3`), el que tenga más tierra alrededor.
- **Bus**: cruza la isla con un corrimiento de hasta ±0,25 r del centro, arranca y termina 160 m afuera (o a 330 m del centro como mínimo), a la misma velocidad que en la isla entera (10 s con 2 jugadores, 18,5 s con 16).
- **Tormenta**: radios r + 30 → max(90, 0,66 r) → max(55, 0,28 r) → max(25, 0,09 r) → max(11, 0,04 r) → 8 → 0; cada centro al azar adentro del círculo anterior, sin dejar afuera al último. Tiempos de la isla entera por `tf = 0,6 + 0,4 s` (con 2 jugadores la tormenta se cierra del todo a los 353 s en vez de 480), y el primer círculo dura al menos lo que tarda el bus + 35 s.
