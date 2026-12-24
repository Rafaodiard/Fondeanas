# fundirAcc.js

Volver a [[Inicio]] · lo usa [[aspecto.js]]

Archivo: `public/js/fundirAcc.js` (2026-12-24). Junta los accesorios rígidos de un personaje (cabeza entera, sombrero, equipo del traje, mochila) en una sola malla atada al esqueleto del cuerpo.

- `juntarPartes(partes, ef)`: devuelve la geometría. Cada vértice lleva `color` (el de la ranura por `COLOR_0`), `_sup` (rugosidad, metal, brillo propio / 4, efectos en bits: 1 patrón, 2 brillo, 4 acabado) y su hueso con peso 1.
- El material lo pone `materialFundido` en [[aspecto.js]] (rama `SF_SUP` del shader): uno para todo lo que tiene los mismos efectos. Las geometrías se guardan por conjunto (`fundidas`); pasadas las 80 combinaciones, la mochila va en una malla aparte.
- Las capas, colas y alas blandas no se funden: las mueve [[colgantes.js]].
- Medido con `node tools/skins/laminas.mjs medir -` (38 trajes, sin mochila ni arma): 1 / 3 / 5 llamadas de dibujo (mínimo / mediana / máximo); el astronauta bajó de 22 a 3.
