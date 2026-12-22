# sonidos.js

Volver a [[Inicio]] · lo reproduce [[audio.js]]

Archivo: `public/js/sonidos.js` (2026-12-22). El banco de sonidos: cada uno es una receta de WebAudio que se calcula una sola vez (`OfflineAudioContext`, 32 kHz mono) y queda en memoria.

- `RECETAS`: los efectos, con sus variantes para que no se repitan iguales. `BUCLES`: los continuos (zumbido del cofre, motor del bus, vela).
- `prepararBanco()` calcula todo; `variantes(nombre)` devuelve los buffers.
- `herramientas(c, salida, semilla)`: los bloques base (`ruido`, `tono`, `modos`, `saturar`, `azar`).
- Medido en las pruebas: 168 buffers, 13,3 MB en memoria, medio segundo de cálculo.
- Los sonidos son originales. Se afinaron midiendo volumen y saturación, no de oído.
