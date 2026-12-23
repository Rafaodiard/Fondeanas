# punteria.js

Volver a [[Inicio]] · [[Arquitectura]]

Archivo: `public/js/punteria.js`. Cómo se siente disparar para el jugador propio. Lo usa [[main.js]]; los números salen de [[items.js]].

- `crearPunteria({ me })` devuelve: `dispersion(def)`, `direccion(def, dir, i, out)` (hacia dónde va la bala o el perdigón `i`), `sacar(w, t)`, `clic(t)` / `hayClic(t)`, `puede(w, t)`, `tiro(w, t)` (suma dispersión y patea la cámara), `mouse(dPitch)`, `update(dt, t)` y `reiniciar()`.
- `PATRON`: el dibujo fijo de los diez perdigones: uno al medio, tres adentro y seis afuera.

Detalle: [[Armas y disparo]]. Pruebas: `node tools/combate/juego.mjs`.
