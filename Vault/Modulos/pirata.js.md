# pirata.js

Volver a [[Inicio]] · sistema: [[Tienda pirata]]

Archivo: `public/js/pirata.js` (2026-11-29), estilos en `public/pirata.css`. Las animaciones de la tienda pirata (las reglas las pone el servidor, [[cuentas.js]]).

- `iconoPirata({ clase })`: la medalla en SVG (rosa de los vientos, aro con remaches, moneda con la F). Ids de degradados únicos por medalla.
- `hallazgo({ nota })`: el cartel grande de la partida (`#pirataHallazgo`) con `sfx.pirata()` ([[audio.js]]). Lo llama [[main.js]] con el mensaje `pirata`.
- `pantallaDesbloqueo(cuenta, { reclamar, alTerminar })`: la pantalla de "acceso desbloqueado" (`#pirataPantalla`) con el botón Reclamar; `reclamar()` llama a la API y al terminar `alTerminar(irATienda)`. La abre [[menu.js]] (`revisarPirata` / `abrirPirata`).
- `faltaPirata(ms)`: "13 d 22:10:05".
- `window.__pirata` para las pruebas.
