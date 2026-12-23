# sonidoJuego.js

Volver a [[Inicio]] · usa [[audio.js]]

Archivo: `public/js/sonidoJuego.js` (2026-12-22). Los sonidos que salen de mirar el estado de la partida en cada cuadro.

- `superficieEn(world, x, y, z)`: qué piso hay en un punto, para el sonido de los pasos.
- `crearSonidoJuego({ … })` devuelve `{ reiniciar, update, disparoCerca }`.
- Pasos propios (con la fase de la animación de [[rig.js]]) y de los demás (según los metros recorridos, más apagados si hay una pared en el medio), saltos y aterrizajes.
- Recarga por etapas, cambio de arma, curarse y latido con poca vida.
- Bus: motor, cuenta para saltar y bocina. Zumbido de los cofres cerrados cercanos.
- Ambiente según la zona (viento, mar) y sonidos sueltos: pájaros, gaviotas, grillos, olas que rompen, ráfagas en altura y campanitas en los pueblos.
- `dondeSuena` (4 veces por segundo): tira rayos hacia arriba y a los costados para saber si el jugador está bajo techo, entre edificios o a campo abierto, y elige el eco de [[audio.js]]. En el bus y en el aire no hay eco.
- `disparoCerca(from, to)`: la bala que pasa cerca.
