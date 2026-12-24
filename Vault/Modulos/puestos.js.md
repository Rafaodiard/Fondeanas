# puestos.js

Volver a [[Inicio]] · sistema: [[Canjeadoras y bancos de mejoras]]

Son cuatro archivos (2026-12-24):

- `public/js/puestos.js` (compartido): `PUESTO` (alcance y tiempos), `PRECIO_CANJE` y `PRECIO_MEJORA` por rareza, `cobrar`, `nuevaOferta`, `mejoraDe` y `distanciaPuesto`.
- `public/js/planosPuestos.js`: los planos `canjeadora` y `taller`, que se suman a `PLANOS` ([[planos.js]]), y `VIDRIERA` (dónde va el arma).
- `public/js/puestos3d.js`: el arma que gira en la vidriera (solo a menos de 60 m), los destellos al usarlos y cuál está a mano (`cercano`).
- `servidor/puestos.js`: `iniciar` (ofertas), `empezar` y `terminar` (canjear o mejorar) y `publico`.

[[world.js]] los ubica al final de `pasos()` y los junta en `world.puestos`. En [[main.js]]: `tratoPuesto`, `empezarPuesto` y el cartel con la tecla.
