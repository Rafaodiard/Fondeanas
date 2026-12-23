# musica.js

Volver a [[Inicio]] · sistema: [[Bailes]]

Archivo: `public/js/musica.js` (2026-11-28). La música de cada baile, sintetizada con WebAudio (sin archivos, como [[audio.js]]), al mismo tempo que su animación.

- `TEMAS`: un tema por id de baile de [[skins.js]], con `bpm` (el mismo del baile) y `compases` (2 compases de 16 pasos = 8 tiempos, que se repiten).
  - Percusión: cadenas de 16 pasos por instrumento (`bombo`, `caja`, `palmas`, `hat`, `platillo`, `tom`, `guiro`): `x` golpe, `X` acentuado, `o` platillo abierto, `.` nada.
  - `pistas`: `{ inst, tipo, notas }` con 16 lugares por compás separados por espacios: `C4` arranca una nota, `C4+E4+G4` un acorde, `-` la sostiene, `.` silencio. Instrumentos (`INST`): `bajo`, `melodia`, `pluck`, `acordes`, `cuerdas`, `acordeon` (la cumbia), `saxo`, `metales`, `guitarra` (con distorsión, el rockero) y `rasguido` (el malambo).
- `eventos(id)`: el tema pasado a pasos con sus golpes y notas (se guarda). `frecuencia('A4')` → 440.
- Agenda por adelantado (`ADELANTO` 0,12 s, cada 25 ms) para que el tempo no dependa de los cuadros.
- `musica.tocar(id, { clave, vol })`: arranca el tema; si ya suena con esa `clave`, solo cambia el volumen. `musica.volumen(v)`, `musica.parar(prefijo?)` (con prefijo solo corta si la clave actual empieza así), `musica.sonando` (la clave o `null`).
- Volumen: opción `musicaBailes` de [[controles.js]] × el volumen general (`salidaAudio()` de [[audio.js]] da el contexto y el canal de los bailes).

Lo usan [[vitrina.js]] (clave `vitrina:…`, al probar un baile en el menú) y [[main.js]] (claves `juego:yo:…` y `juego:<id del otro>:…`).
