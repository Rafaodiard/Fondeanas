# puertas.js

Volver a [[Inicio]] · sistema: [[Puertas]]

Archivos: `public/js/puertas.js` (reglas, compartido con el servidor, sin Three.js) y `public/js/puertas3d.js` (dibujo). 2026-12-23.

- `PUERTA`: medidas, alcance y tiempo de la hoja.
- `Puertas`: `world.puertas` de [[world.js]]. `porId`, `agregar`, `quitar`, `poner(id, a)`, `cerca(x, z, rad, fn)` (grilla de 8 m), `rayo(...)` (primera hoja que corta un tiro), `abiertas()` y `copia()` (cada partida arranca con todas cerradas). `alCambiar` avisa al dibujo.
- `puertaDePared(s)`: la puerta de una construcción según su edición, o null.
- `alcanza`, `distanciaVano`, `aperturaPara`, `centroDe`: cuentas que usan el juego, los bots y [[server.js]].
- No están en los sólidos de [[colision.js]]: [[world.js]] las mira en `collide` y [[lanzables.js]] en `cruce`. Por eso [[navegacion.js]] arma las rutas como si estuvieran abiertas.
- `Puertas3d`: las hojas de la isla van juntas en pocas mallas por zona de 200 m (con [[mallas.js]]); girar una es reescribir sus vértices durante un cuarto de segundo, sin sumar llamadas de dibujo. La de una construcción es parte de la malla de la pared (`userData.hoja` en [[construccion3d.js]]).
