# musicaFondo.js

Volver a [[Inicio]] · lo crea [[main.js]] · los bailes van aparte, en [[musica.js]]

Archivo: `public/js/musicaFondo.js` (2026-12-23). La música de fondo del juego: temas propios, sintetizados, sin archivos de audio.

- `TEMAS`: `menu` (96 bpm, Re mixolidio), `bus` (124 bpm, Re menor) y `final` (132 bpm, Re frigio). Cada uno son 4 compases en capas (bajo, cuerdas, pluck, melodía, metales, percusión), con la misma notación que [[musica.js]].
- `rendirCapa(tema, capa)`: calcula la capa una sola vez a un buffer que se repite sin corte (lo que queda sonando al final se suma al principio). `eco` agrega un eco. Usa `herramientas` de [[sonidos.js]]. Tocar un tema es reproducir 4 a 6 buffers: casi no gasta procesador.
- Los instrumentos están en `public/js/sintetizador.js` (`rendir`, `frecuencia`), que también usa [[Gran Tropezón]].
- `MOMENTOS`: qué tema va en cada momento, con qué volumen y qué capas suenan en cada vuelta (`arreglo`; al terminar vuelve a `desde`). El menú y la sala comparten tema: al entrar a la sala no se corta, solo cambia el arreglo en la vuelta siguiente.
- `crearMusicaFondo({ momento, callada })`: pregunta 4 veces por segundo qué está pasando. `pelea()` calla la del final 7 s. `estado()` es para las pruebas.
- Memoria: 4 a 8 MB mientras suena un tema; al dejar de sonar se suelta. Con la opción *Música* en 0 no se calcula nada.
- Sale por el canal `musica` de [[audio.js]] (`salidaMusica`), con la opción `volMusica` de [[controles.js]]. Antes del primer clic el navegador no deja sonar.

Cuándo suena (`momento` en [[main.js]]): `menu` sin sala, `sala` en la sala de espera, `bus` mientras vas en el bus, `final` con 3 o menos en pie si la partida arrancó con 5 o más; el resto de la partida, nada.

Pruebas: `node tools/audio/musica.mjs` (`PARTE=temas|partida`, `DETALLE=1`, `WAV=carpeta` para escucharla).
