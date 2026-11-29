# Optimizar el juego

Volver a [[Índice de memoria]] · ver [[Rendimiento]]

**2026-11-28 · Rafael**

Pidió: "Optimiza lo mas que puedas el juego". Se tomó como: que el juego ande más rápido en el navegador y en el servidor (también en Render gratis, ver [[Jugar online desde la escuela]]) **sin cambiar cómo se juega ni cómo se ve**.

Qué se decidió (Claude, mismo día):

- El detalle de los modelos baja con la distancia solo cuando la diferencia mide menos de medio píxel en pantalla (se revisa con imágenes con y sin, `tools/rendimiento/detalle.mjs`).
- Se sumaron dos librerías al servidor de archivos: `meshoptimizer` (simplificar mallas) y `three-mesh-bvh` (rayos rápidos), servidas desde `node_modules` como three.js.
- Las optimizaciones del servidor tienen que dar el mismo resultado exacto (las grillas de los bots se comparan con una huella).
- Se mergeó sin regenerar el grafo de graphify, como en la tanda del 2026-11-25 (ver [[Graphify de la PC de Rafael]]).
