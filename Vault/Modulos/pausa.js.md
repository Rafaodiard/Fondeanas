# pausa.js

Volver a [[Inicio]] · lo crea [[main.js]] · pantalla: [[salto-final.html]]

Archivo: `public/js/pausa.js` (2026-12-23), estilos en `public/hud.css` (`.p-*`). Lo que se ve en la partida con el mouse suelto (`#clickToPlay`).

- `crearPausa({ caja, sesion, sfx, seguir, config, abrirMapa, salir })` → `{ jugando, reiniciar, mostrar }`.
- Hasta que se captura el mouse por primera vez en la partida: "Hacé clic para jugar". Después (`jugando()`), el panel **Pausa**: seguir jugando, ver el mapa, configuración, salir de la partida, los desafíos del día ([[desafios.js]]) y las teclas de [[controles.js]].
- La partida no se frena, y el panel lo dice. La vida sigue a la vista.
- *Salir de la partida* pide un segundo clic.
- Justo después de Esc el navegador no deja volver a capturar el mouse por un segundo: `tomarMouse` ([[main.js]]) prueba una vez más a los 1,3 s.

Pruebas: `node tools/hud/pruebas.mjs`.
