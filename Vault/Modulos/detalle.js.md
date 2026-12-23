# detalle.js

Volver a [[Inicio]] · [[Rendimiento]] · lo usa [[main.js]]

Archivo: `public/js/detalle.js` (2026-11-28). Detalle según la distancia (LOD) para los modelos de Blender: loot del piso, cofres, autos, personajes (también con huesos) y el bus.

- Al cargar, `precalcularDeAPoco(objetos)` simplifica cada malla de `cofre`, `armas`, `objetos`, `auto`, `personaje`, `cuerpos`, `ropa`, `skins` y `bus` ([[Modelos GLB]]) con el simplificador de **meshoptimizer** (`/vendor/meshoptimizer/`, en tandas de 8 ms mientras se está en el menú). `nivelesDe(geo)` arma hasta 4 niveles (errores pedidos `DETALLE.ERRORES`: 0,4 %, 1 %, 2,5 % y 6 % del tamaño de la malla, con `Prune`, que saca piezas sueltas más chicas que el error). Cada nivel es una `BufferGeometry` con **los mismos atributos** (mismo búfer en la GPU) y otra lista de triángulos; guarda el error que logró. Mallas de menos de 300 triángulos, con varios materiales o con morphs no se simplifican; un nivel que no baja al menos al 80 % del anterior se descarta.
- `actualizarDetalle(camera, renderer, raices)`, en cada cuadro antes de dibujar: para cada malla de esas raíces calcula cuántos píxeles mide en pantalla el error de cada nivel (con el alto real de la imagen, el campo de visión y la distancia al borde de su esfera) y usa el más simple que quede por debajo de `DETALLE.UMBRAL_PX` = 0,5 px. Con la mira del francotirador (campo de visión de 18°) los objetos lejanos vuelven al detalle completo. Las mallas de cada raíz se vuelven a revisar cada 45 cuadros (cambian las skins y las armas en la mano). `estadisticas` cuenta mallas y triángulos.
- Personajes (2026-12-23): las mallas que arma [[aspecto.js]] escondiendo piezas o con otra complexión están anotadas en `derivadas.js`; sus niveles se sacan filtrando los de la malla base, sin volver a simplificar. Las prendas de `ropa.glb` tienen los suyos.
- `DETALLE.activo = false` deja todo con el detalle completo (`sinDetalle`), para comparar en las pruebas.

Pruebas: `node tools/rendimiento/detalle.mjs` (ver [[Rendimiento]]): en 6 lugares dibuja el mismo cuadro con y sin niveles y cuenta los píxeles que cambian.
