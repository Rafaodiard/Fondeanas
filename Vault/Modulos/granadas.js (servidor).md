# granadas.js (servidor)

Volver a [[Inicio]] · sistema: [[Granadas]] · en pantalla: [[granadas.js]]

Archivo: `servidor/granadas.js` (2026-12-23), lo usa [[server.js]].

- `tirar`: valida el mensaje `lanzar` (que la tenga, la espera entre tiros, que salga de cerca del jugador y no del otro lado de una pared, la velocidad), la descuenta y avisa a la sala con `granada`.
- `avanzar`: en cada tick hace volar las granadas con [[lanzables.js]] y las explota por tiempo o, las de impulso, al tocar algo.
- `llega`: si la explosión llega a un jugador o lo tapa una pared. La usa `explode` de [[server.js]], también para los cohetes.
