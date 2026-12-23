# sonidos.js

Volver a [[Inicio]] · lo reproduce [[audio.js]]

Archivo: `public/js/sonidos.js` (2026-12-22). El banco de sonidos: cada uno es una receta de WebAudio que se calcula una sola vez (`OfflineAudioContext`, 32 kHz mono) y queda en memoria.

- `RECETAS`: los efectos, con sus variantes para que no se repitan iguales. `BUCLES`: los continuos (zumbido del cofre, motor del bus, vela).
- `prepararBanco()` calcula todo; `variantes(nombre)` devuelve los buffers.
- `herramientas(c, salida, semilla)`: los bloques base (`ruido`, `tono`, `modos`, `saturar`, `azar`).
- Medido en las pruebas: 189 buffers, 16,2 MB en memoria, algo más de medio segundo de cálculo (2026-12-23). Los bucles se calculan de a pedazos para no frenar el menú.
- Los sonidos son originales. Se afinaron midiendo volumen y saturación, no de oído.
