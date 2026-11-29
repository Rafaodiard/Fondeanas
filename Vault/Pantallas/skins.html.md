# skins.html

Volver a [[Inicio]] · sistema: [[Cuentas, tienda y skins (sistema)]]

Archivo: `public/skins.html` (2026-11-26). Vitrina para revisar todas las skins como se ven en la partida (con [[aspecto.js]]): botones por tipo (trajes, mochilas, picos, planeadores, envoltorios y bailes: cada personaje baila el suyo, sin música, en filas de 6), un personaje por skin con el nombre en el color de la rareza. Se gira arrastrando.

- `?pausa` no dibuja solo (para capturas). `window.SKINS`: `mostrar(tipo, columnas, separación)`, `view(...)`, `animar(dt)`, `foto()` (PNG del canvas), `actuales`.
- La usa `node tools/skins/pruebas.mjs`.
