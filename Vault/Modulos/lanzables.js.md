# lanzables.js

Volver a [[Inicio]] · sistema: [[Granadas]]

Archivo: `public/js/lanzables.js` (2026-12-23). Compartido y sin Three: cómo vuela y rebota lo que se tira. Lo usan `servidor/granadas.js` ([[granadas.js (servidor)]]), que decide dónde explota, y [[granadas.js]], que lo dibuja. Con las mismas cuentas en los dos lados, la granada que se ve termina donde explota.

- `BOLA`: velocidad de salida, gravedad, radio, cuánto rebota, paso fijo y espera entre tiros (`CADA`).
- `velocidadTiro(x, y, z)`: velocidad inicial según a dónde se mira (sale un poco más para arriba).
- `nuevaBola`, `pasoBola`: estado y un paso de vuelo; choca con el terreno, los edificios, las construcciones, los árboles y las rocas. Al nacer junta los árboles y rocas cercanos para no revisar los de toda la isla.
- `camino(world, from, v, tira, seg)`: los puntos del arco para apuntar.
- `cruce`, `tapado`: si un tramo choca con algo, y si entre dos puntos hay una pared.
