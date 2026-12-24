# reparto.js

Volver a [[Inicio]] · [[server.js]] · sistema: [[Muchos jugadores a la vez]]

Archivo: `servidor/reparto.js`. Decide qué posiciones recibe cada jugador y cada cuánto. Antes todos recibían todo.

- `anotar(p, m)`, `anotarTiro(room, m)`, `anotarAuto(room, m, de)`: guardan lo último para el próximo reparto. `autoYa` manda un auto en el momento (cuando se baja o se suelta). `olvidar(p)` borra lo anotado (muerte, partida nueva).
- `repartir(room, ahora, busPos)`: lo llama `mandarEstados` de [[server.js]] 20 veces por segundo. Escribe cada estado una vez ([[estados.js]]) y le arma a cada uno su mensaje.
- `cadaCuanto(q, yo, punto)`: a menos de 70 m, todos los estados (15 por segundo); hasta 160 m, uno cada 110 ms; más lejos, uno cada 210 ms; al que está quieto, uno cada 500 ms. Al que tenés en la mira va completo aunque esté lejos. El que murió recibe según el jugador que está mirando (`player.mira`).
- Los tiros van a los que están a menos de 360 m (520 con el francotirador).
- Si no hay nada nuevo, cada 1 s va un mensaje vacío para que el cliente no crea que se cortó.

Solo para los que entraron con `bin: 1`; a los demás (pruebas, pestañas viejas) se les sigue mandando `S` en JSON con todos. Pruebas: `node tools/red/reparto.mjs`.
