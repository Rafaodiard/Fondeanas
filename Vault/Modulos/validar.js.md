# validar.js

Volver a [[Inicio]] · lo usa [[server.js]]

Archivo: `servidor/validar.js` (2026-12-22). Todo lo que manda un cliente pasa por acá antes de usarse: en un mismo proceso están todas las salas, así que un mensaje raro no puede tirar el servidor.

- `indice`, `elegir`: índice válido para una lista (o -1 / `null`; `"length"` o `-1` no pasan).
- `texto`, `numero`, `punto` (posición dentro del mapa, redondeada a cm), `enMano` (lo que se dibuja en la mano).
- `gastar`: balde de fichas para límites (cadencia de las armas, mensajes por conexión, chat).
- `seguro(nombre, fn)`: un error queda en la consola y las demás salas siguen.
