# proyectiles.js

Volver a [[Inicio]] · [[Arquitectura]]

Archivo: `public/js/proyectiles.js`. Balas y cohetes que viajan (armas con `vel` en [[items.js]]). Lo usa [[main.js]].

- `crearProyectiles({ scene, camera, fx, sfx, castRay, alPegar })` devuelve `lanzar(w, from, v, { n, mio })`, `update(dt)`, `reiniciar()` y `vivos`.
- Avanza en pasos de 1/60 s y choca cada tramo con `castRay`. Si es propio, `alPegar` manda `impacto` al [[server.js]]; si es de otro, es solo el dibujo.
- En cada cuadro deja humo entre donde estaba y donde está: `fx.humoCohete` o `fx.estelaHumo` ([[estallidos.js]]).

Detalle: [[Armas y disparo]].
