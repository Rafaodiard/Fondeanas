# ruletaBailes.js

Volver a [[Inicio]] · sistema: [[Bailes]]

Archivo: `public/js/ruletaBailes.js` (2026-11-28). La ruleta de bailes de la partida (`#ruletaBailes`, dentro del HUD de [[salto-final.html]]).

- `crearRuleta(el, { foto, alElegir })` → `{ abierta, elegido, abrir(bailes), mover(dx, dy), cerrar() }`.
- `abrir(bailes)`: arma los 6 sectores con la ruleta de la cuenta (`equipo.bailes`), con la foto de cada baile (`foto(id)`, la misma de la tienda; la da [[menu.js]] `fotoSkin` desde [[vitrina.js]]). Los lugares vacíos se ven apagados.
- `mover(dx, dy)`: el movimiento del mouse con el puntero capturado. Se suma en un vector (tope 90 px); pasado `MUERTO` (26 px) elige el sector hacia donde apunta (0 arriba, en sentido horario). El gajo elegido se agranda y toma el color de su rareza y el centro muestra su nombre y rareza.
- `cerrar()` devuelve el id elegido (o `null`) y oculta la ruleta.
- La rueda son 6 gajos SVG (`gajo(i)`). Estilos en `public/hud.css` (`.rb-*`).

Cuándo se abre y qué se hace con lo elegido lo decide [[main.js]] (ver [[Bailes]]).
