# equipoJuego.js

Volver a [[Inicio]] · sistema: [[Equipos y derribado]] · reglas: [[equipos.js]]

Archivo: `public/js/equipoJuego.js` (2026-12-23), estilos en `public/hud.css`. `crearEquipo({ me, others, camera, hud, getRoom, getMyId, nameOf, sendMsg, sfx })`, lo usa [[main.js]].

- `mensaje(m)`: `derribo`, `levantando`, `levantado` y `equipo` (la vida de los compañeros). `sacar(id)`: lo eliminaron.
- `cercano()`: el compañero derribado que se puede levantar desde acá. `empezar(id)`, `mantener(apretada)` y `cortar()`: mantener la tecla de interactuar. `avance(id)`: cuánto falta, de 0 a 1. `ayudando(id)`: si está levantando a alguien (para la pose de [[rig.js]]).
- `update(dt)`: la lista de arriba a la izquierda (vida, escudo, derribado o eliminado), el nombre de cada compañero sobre el mundo (contra el borde si queda afuera de la pantalla, con los metros) y el cartel propio de derribado.
- `vuelve(id, en)` y `faltaVolver(id)`: la cuenta de los eliminados que van a volver, en la lista y en el cartel `#volver`. La caída la arranca `onReaparece` de [[main.js]].
- `enMapa()`: dónde están los compañeros, para [[mapaHud.js]].
