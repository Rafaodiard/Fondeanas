# vitrina.js

Volver a [[Inicio]] · sistema: [[Cuentas, tienda y skins (sistema)]]

Archivo: `public/js/vitrina.js` (2026-11-26). El personaje del menú parado en una plataforma, con las skins puestas, y las fotos de las tarjetas.

- Usa su propio canvas (`#vitrina`) y renderer, así no toca la escena del juego. Solo dibuja mientras el menú está a la vista.
- `mostrar(sk, color)`: lo que tenés equipado. `probar(id)`: te pone esa skin para verla (la mochila de espaldas, el planeador abierto, el pico y el envoltorio de cerca). `soltar()`: vuelve a lo equipado. Se gira arrastrando.
- `foto(id)` → promesa con la URL de una foto de 256 px: traje de cuerpo entero, mochila, pico y rifle con el envoltorio solos, planeador abierto. Se sacan de a una por cuadro, a una textura aparte con el mismo tono que la pantalla (como [[iconos.js]]), y quedan guardadas.

## Bailes (2026-11-28)

- `probar(id)` de un baile no cambia las skins: el personaje lo baila de frente (cámara más lejos y sin girar sola) y suena su música ([[musica.js]], clave `vitrina:…`).
- La foto de un baile es el cuadro `foto` del baile ([[rig.js]] `posarBaile`). Esas fotos también las usa la ruleta de la partida ([[ruletaBailes.js]]).
- `callar()` y `activa(false)` cortan la música. Ver [[Bailes]].
