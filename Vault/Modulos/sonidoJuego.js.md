# sonidoJuego.js

Volver a [[Inicio]] · usa [[audio.js]]

Archivo: `public/js/sonidoJuego.js` (2026-12-22). Los sonidos que salen de mirar el estado de la partida en cada cuadro.

- `superficieEn(world, x, y, z)`: qué piso hay en un punto, para el sonido de los pasos.
- `crearSonidoJuego({ … })` devuelve `{ reiniciar, update, disparoCerca }`.
- Pasos propios (con la fase de la animación de [[rig.js]]) y de los demás (según los metros recorridos, más apagados si hay una pared en el medio), saltos y aterrizajes.
- Recarga por etapas, cambio de arma, curarse y latido con poca vida.
- Bus: motor, cuenta para saltar y bocina. Zumbido de los cofres cerrados cercanos.
- Ambiente según la zona (viento, mar) y bichos sueltos.
- `disparoCerca(from, to)`: la bala que pasa cerca.
