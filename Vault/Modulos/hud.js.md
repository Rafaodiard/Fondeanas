# hud.js

Volver a [[Inicio]] · lo crea [[main.js]] · pantalla: [[salto-final.html]]

Archivos: `public/js/hud.js` y `public/hud.css` (2026-12-23). Todo lo que se ve en la pantalla de la partida, menos el mapa ([[mapaHud.js]]), los efectos ([[efectos.js]]), la barra de construcción ([[construir.js]]), la vida de lo que se golpea ([[golpes.js]]) y el auto ([[manejar.js]]).

- `crearHud({ camera, me, nameOf, infoDe, foto, teclaDe, anunciar })`.
- **Vida y escudo:** `vida()`. Lo perdido queda en blanco un momento; `usar` muestra hasta dónde va a llegar la barra al curarse. Si existe `me.energia` y es menor a 100, aparece la barra de energía.
- **Inventario:** `inventario()`: lugares, rareza, munición, materiales y lo que hay en la mano. La cortina de la recarga sigue a `me.reloading`.
- **Golpes:** `golpe(tipo, roto)` (cuerpo, escudo, cabeza o baja) y `danio(pos, cuanto, { color, clase, clave })`: con `clave` y la opción `sumarDanio`, los golpes seguidos se suman.
- **Avisos:** `recogido(it)` (junta munición y materiales repetidos), `aviso(texto, color)`, `interaccion(datos)` y `comparar(it)` (arma del piso contra la de la mano), `decir(titulo, sub, { tecla, abajo })`.
- **Partida:** `tormenta(s)` (avisa a los 30 y 10 s de que avance), `topes(vivos, bajas)`, `anotar(m)` (lista de bajas), `eliminaste(m)` (cartel y rachas), `eliminado(m)`, `fin(m)` (ganador y tabla). Los datos vienen de `death` y `matchEnd` ([[Protocolo de red]]).
- `update(dt)` en cada cuadro y `reiniciar()` al empezar otra partida o volver a la sala (corta los temporizadores).

Reglas: los nodos se crean una vez, solo se escribe lo que cambió, se anima con transform y opacity, y los textos van como texto (nunca como HTML). Medidas en `rem`: 1rem = 10 px en 1600 × 900.

Pruebas: `node tools/hud/pruebas.mjs` (`PARTE=servidor` o `PARTE=pantalla`, `CAPTURAS=carpeta`, `ANCHO`, `ALTO`).

Equipos (2026-12-23): `derribo(m, yo)` anota el derribo en la lista, `eliminaste(m, 'Derribaste a')`, `eliminado(m, yo, enEquipo)` muestra el puesto del equipo o cuántos siguen, `equipoFuera(m)` lo completa cuando cae el último y `fin` nombra al equipo ganador. Ver [[Equipos y derribado]].

- `desafio(m)` (2026-12-23): aviso a la izquierda (`#desafioHud`) cuando avanza o se cumple un desafío del día ([[desafios.js]]); si llegan varios, van de a uno.
- Con el mouse suelto se ve [[pausa.js]]. La mira telescópica (`#scope`) y el tablero del auto (`#autohud`, [[manejar.js]]) también se estilan en `public/hud.css`. La tarjeta de interacción va a la derecha de la mira y el cartel de eliminación abajo, para que no se pisen con los números de daño.
- `premio(p)` (2026-12-23): lo que se ganó en la partida, que da `avisoPavos` de [[menu.js]]. `fin` lo muestra: los pavos suben contando y la barra de nivel se llena, y avisa si se subió de nivel. Sin cuenta no aparece.
