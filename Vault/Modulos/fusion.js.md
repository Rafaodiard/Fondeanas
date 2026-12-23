# fusion.js

Volver a [[Inicio]] · lo usan [[models.js]] (auto y bus) y [[loot.js]] (armas del piso) · ver [[Rendimiento]]

Archivo: `public/js/fusion.js` (2026-12-23). Junta en pocas mallas los modelos hechos de muchos pedacitos, para bajar las llamadas de dibujo.

- `fundir(raiz, clave, { aparte, papeles, material })`: reemplaza las mallas visibles de `raiz`. Lo de color liso pasa a una malla con color por vértice; lo que tiene textura se junta por material. `aparte` deja materiales sueltos (vidrio, luces que titilan). Las geometrías se arman una vez por `clave` y las comparten las copias.
- `materialFundido({ tinte, envMap, envMapIntensity })`: material único. El atributo `sup` de cada vértice trae rugosidad, metal, brillo propio y papel (`PAPEL`: `TINTE` toma `uTinte`, `FRENO` multiplica por `uFreno`). `uQuemado` en 1 deja el auto tiznado.
- Trampa: hay que llamarla por cada parte que se mueve sola (cada rueda, el volante, cada hélice). Si se llama sobre la raíz, las ruedas quedan pegadas a la carrocería. Lo controla `tools/rendimiento/recorte.mjs`.
