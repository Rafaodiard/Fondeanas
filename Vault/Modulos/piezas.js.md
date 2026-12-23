# piezas.js

Volver a [[Inicio]] · lo usan [[aspecto.js]] y los scripts de [[Pipeline del héroe]]

Archivo: `public/js/piezas.js` (2026-12-23). La tabla única de piezas del personaje: cada vértice de `personaje.glb`, `cuerpos.glb` y `ropa.glb` trae en el atributo `_PIEZA` uno de estos números. Los scripts de Blender leen el archivo como texto.

- `PIEZAS`: nombre → número (0 a 63, `MAX_PIEZAS`). **Los números no se cambian ni se reutilizan**: están guardados en los GLB. Hoy el más alto es 59.
- Piezas que existen solo para poder esconderlas: `brazo_alto` (el brazo de la muñeca para arriba, lo tapan las mangas largas) y `camiseta_atras` (la remera menos el frente del medio y el cuello, la tapan campera, tapado y túnica). Si no se esconden, asoman por debajo de la ropa al correr o bailar.
- `ZONAS`, `COLORES`, `HEREDA`, `GRUPOS`: qué piezas pinta cada color de un traje, los colores del héroe de siempre y de dónde sale una zona que el traje no nombra.
- `CONJUNTOS`: lo que se esconde junto (`look.ocultar`). `PRENDAS`: qué piezas tapa cada prenda de `ropa.glb`. `PEINADOS`: los de cada cuerpo. `CABEZA`: lo que se va con una cabeza entera.
- Prendas: `prenda_a` (tela, color `A`), `prenda_b` (canalé y vivos, `B`), `prenda_c` (detalles, `C`), `prenda_metal`, y `placa_a` / `placa_b` (chapas de la armadura, colores `A` y `B`).
