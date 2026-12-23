# estados.js

Volver a [[Inicio]] · [[Protocolo de red]] · sistema: [[Muchos jugadores a la vez]]

Archivo: `public/js/estados.js`. Las posiciones y los tiros en binario. Lo comparten el servidor ([[server.js]], [[reparto.js]]) y el navegador ([[main.js]]), sin Three.js.

- `escribirEstado(m)`: un `state` en unos 18 bytes (en JSON eran unos 175). Lleva lo mismo: posición en centímetros, giro, qué hace, qué tiene en la mano, baile, recarga, caída y bits `k`.
- `escribirTiro(m)`: un `shot`, con la velocidad `v` si la bala viaja.
- `juntar(estados, tiros)`: arma un solo mensaje (hasta `ESTADOS_POR_MENSAJE` estados).
- `crearLector()`: devuelve una función que abre un mensaje y da los mismos objetos que llegaban en JSON (`{ t: 'S', l }` y `shot`). Guarda el reloj de cada jugador, porque por la red van solo los 16 bits de abajo de `c`.

Pruebas: `node tools/red/reparto.mjs`.
