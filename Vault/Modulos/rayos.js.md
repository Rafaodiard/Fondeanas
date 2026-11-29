# rayos.js

Volver a [[Inicio]] · [[Rendimiento]] · lo usa [[main.js]]

Archivo: `public/js/rayos.js` (2026-11-28). Rayos rápidos con **three-mesh-bvh** (`/vendor/three-mesh-bvh/`).

- Reemplaza `THREE.Mesh.prototype.raycast` por `acceleratedRaycast` (sin árbol hace lo de siempre) y agrega `computeBoundsTree` a las geometrías.
- `acelerar(mallas)`: arma el árbol de cajas (BVH) de cada geometría una vez, con `indirect: true` (no reordena los triángulos, así `faceIndex` y `userData.triPz` de las mallas de choque de [[world.js]] siguen valiendo). [[main.js]] lo llama con `world.solidMeshes` (mallas de choque de las estructuras, cactus, árboles y rocas) después de `world.build`: tarda unos 50 ms.
- `reacomodar(geo)`: `refit` del árbol. `Lote.ocultar` de [[mallas.js]] lo hace al aplastar los triángulos de una pieza rota.

Antes, `castRay` (que corre en cada cuadro para la barra de vida de lo que mirás con el pico) y el brazo de la cámara probaban todos los triángulos de cada malla cuya esfera tocaba la recta del rayo: 3,8 ms y 3 ms por cuadro. Con el BVH, 0,3 ms y 0,1 ms. Mismos impactos y distancias.
