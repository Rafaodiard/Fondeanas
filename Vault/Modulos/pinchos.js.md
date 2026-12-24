# pinchos.js

Volver a [[Inicio]] · sistema: [[Trampas de pinchos y trampolines]]

Archivos: `public/js/pinchos.js` (reglas, compartido, sin Three.js), `servidor/pinchos.js` (ponerlas, quién las pisa, daño) y `public/js/pinchos3d.js` (dibujo). 2026-12-23.

- `TRAMPA`, `TRAMPOLIN`, `FOGATA`, `ALCANCE_TRAMPA`: daño, tiempos, alturas y distancia.
- La trampa es parte de la pieza: `s.tr = { c, cara, own }`. `cara` 1 es arriba o hacia +z/+x; -1, abajo o hacia el otro lado.
- `puedeLlevar(s, c, cara)`: si va en esa pieza. `objetivoTrampa(...)`: dónde caería lo que se tiene en la mano, o el motivo por el que no se puede. `enZona(s, p)`: si unos pies están donde llegan los pinchos o arriba del trampolín.
- `servidor/pinchos.js`: `colocar`, `avanzar` (en cada vuelta de [[server.js]], solo mira `room.trampas`) y `rebotar`.
- `pinchos3d.js`: modelos hechos por código, con pocos dibujos por trampa. `apuntar` (vista previa), `colgar` (la suma a la malla de la pieza, así desaparece con ella), `quitar`, `accionar` y `update`. `objetoTrampa` da el modelo del piso y la foto de la barra a [[loot.js]].
