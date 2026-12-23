# mallas.js

Volver a [[Inicio]] · lo usa [[world.js]]

Archivo: `public/js/mallas.js`. Convierte los planos de [[planos.js]] en pocas mallas grandes y les da textura procedural.

- `class Lote`: junta piezas de muchos planos en buffers por tipo de material (`s`, `m`, `v`, `e`) con color por vértice, altura local (`aoY`) y patrón (`pat`). `plano(P, matriz, {jitter})` agrega un plano ubicado; `meshes(mats)` devuelve las mallas. [[world.js]] arma un lote por bloque de 160 m.
- Piezas rompibles: `plano(P, M, { piezaDe })` anota qué rango de vértices es de cada pieza (`marca`, `rangos`) y `ocultar(id)` aplasta esos triángulos en un punto cuando la pieza se rompe (y reacomoda el BVH de la malla si tiene, ver [[rayos.js]]). Con `new Lote({ porTri: true })` (mallas de choque para disparos y cámara) guarda el id de pieza de cada triángulo en `userData.triPz`. Ver [[Estructuras rompibles]].
- `PATTERN_GLSL` + `patchMaterial`: en el shader dibuja ladrillos, tablas, tejas, chapa, hormigón, piedra, baldosas, piso de madera, troncos, revoque, adobe y heno según el patrón de cada pieza, y oscurece apenas el pie de las paredes (sombra de contacto).
- Con el dibujo ya borrado por la distancia (`sfCerca` en 0), `sfPattern` devuelve el promedio de cada patrón sin calcularlo (2026-12-23).
- Desde el 2026-12-23 los dibujos tienen relieve pintado y se borran con la distancia (`sfCerca`, de 60 a 170 m) para que no titilen. El patrón 13 pinta la pared de adentro (zócalo, friso de madera y pintura) y el 16 el cielorraso, los dos más claros porque adentro casi no entra luz. `aoY` se mide desde el piso donde nace cada parte (`P.niveles`).
- `hexa` acepta `caras` (material por cara) y `caras.corte`: los cantos entre dos pedazos de una misma pared van 1 cm metidos para que no se vea una rayita en la unión.
- `materialesMapa()`: materiales mate (Lambert, más barato en compus sin placa), metal, vidrio y emisivo.

Vértices compactos (2026-12-23): `Vertices` junta todo en arreglos con tipo (posición en flotantes, normal en bytes, color en enteros de 16 bits, `aoY` y `pat` en flotantes de 16 bits: 28 bytes en vez de 44) y `geometria()` arma la malla **con índice**, compartiendo los vértices repetidos de cada cara. Los rangos de las piezas y las tandas son lugares del índice, no vértices: para leer el vértice `i` de una pieza hay que pasar por `geometry.index.getX(i)` ([[golpes.js]]). `ocultar` apunta todo el rango al mismo vértice. Las mallas de choque (`porTri`) guardan solo posiciones, sin índice. Después de `meshes()` el lote suelta sus buffers (`b` queda en null).

Tandas (2026-12-23): `new Lote({ tandas: true })` ordena cada malla de más grande a más chico según `tamanoParte` (`TANDAS`: todo, menos de 0,9 m, menos de 0,4 m) y deja en `userData.tandas` dónde termina cada una. Los rangos de las piezas rompibles se corrigen al armar la malla.
