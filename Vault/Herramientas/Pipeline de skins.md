# Pipeline de skins

Volver a [[Inicio]] · [[Modelos GLB]] · sistema: [[Cuentas, tienda y skins (sistema)]]

Cómo se hacen las skins (2026-11-26). Una skin no es otro personaje: es el héroe de siempre ([[Pipeline del héroe]], mismo esqueleto, altura y hitbox) con otro cuerpo, peinado y ropa (2026-12-23, ver [[skins.js]]), otros colores, patrones y efectos ([[aspecto.js]]) y accesorios modelados que se cuelgan de sus huesos.

## Accesorios nuevos: `public/models/accesorios.glb` (2026-12-24)

- Sombreros, cascos, lentes, equipo propio de cada traje y mochilas rígidas (89 accesorios en 100 nodos `acc_*`, unos 65 mil triángulos en total, menos de 1 MB). Sin texturas: ranuras de color (`A`, `B`, `C`, `D`, `Ojo`, `Luz`, `Metal`, `Vidrio`) por `COLOR_0`, que trae los degradés, la oclusión con rayos y los filos gastados.
- Scripts en `tools/blender/`: `accesorios_base.py` (torno, barrido, placa, `fundir` para esculpir, medidas del cuerpo, normales y oclusión), `accesorios.py` (cabeza, cuello y hombreras de piel), `accesorios_equipo.py` (lo de cada traje), `accesorios_mochilas.py`, `accesorios_export.py` y `accesorios_juntar.mjs` (junta los datos de todos los nodos en una vista por tipo: 22 % menos de archivo).
- Correr: `node tools/blender/accesorios_maniqui.mjs $TALLER/maniqui.json` (vuelca los trajes vestidos; hay que repetirlo si cambian cabezas, cuerpos o ropa) y `TALLER=/carpeta python3 tools/blender/accesorios_export.py [ids...]` (con ids va a `$TALLER/prueba.glb`). Avisa con `PASADO` lo que supera su tope de triángulos.
- Las piezas se apoyan con rayos sobre el traje vestido (`Cuerpo`, `correa`, `cuello`, `pegar`, `flanco`, `miembro`). Una pieza hecha para un cuerpo no calza en otro: cada traje tiene la suya.
- El prefijo elige el hueso (`HUESOS` en [[aspecto.js]]): `cad_` y `lumbar_` cadera, `pecho_`, `espalda_`, `cuello_` y `mochila_` columna, `muslo_`, `pierna_`, `antebrazo_`, `mano_`, `pie_` y `hombro_` con `_L` / `_R`. `espalda_` y `lumbar_` no se cuelgan si hay mochila puesta.
- Lo que cuelga sobre las piernas va partido en dos piezas de muslo (el delantal de la chef), así no lo atraviesan al correr.
- Para verlo: `node tools/skins/laminas.mjs torso|poses|cara|trajes salida.jpg ids...`; un id puede llevar mochila (`vaquero+guitarra`).

## Cabezas, colas, capas, alas de dragón y picos: `public/models/skins.glb`

- Scripts: `tools/blender/skins_base.py` (ayudas de modelado con bmesh: esferas, cajas con bisel, tornos, tubos, placas, conos, cuernos, orejas; paleta de materiales `A`, `B`, `C`, `D`, `Ojo`, `Luz` emisivo, `Metal`, `Vidrio`; armado y export) y `tools/blender/skins.py` (cada accesorio con `@acc('id')` y cada pico con `@pico('id')`).
- Correr: `cd tools/blender && python3 skins_export.py` (con `bpy` de pip) y comprimir con `npx gltf-transform meshopt skins_raw.glb ../../public/models/skins.glb`.
- Después de regenerar `skins.glb` hay que correr `TALLER=/carpeta node tools/blender/skins_podar.mjs`: saca los nodos que ya están en `accesorios.glb` y los que el catálogo no nombra (`skins.py` todavía tiene las funciones viejas).
- Nombres: `acc_<id>` (cabeza, espalda, cola) o `acc_<id>_L` / `acc_<id>_R` (hombreras), `acc_mochila_<modelo>` y `pico_<id>`. El hueso lo elige `huesoDe` de [[aspecto.js]] por el nombre: ver la lista de prefijos de arriba; lo que no tiene prefijo va en la cabeza.
- Se modelan en el espacio de la escena del héroe (Z arriba, el héroe mira a -Y): cabeza centrada en (0, -0.05, 1.77), espalda en y ≈ +0.16. En el juego se cuelgan del hueso con la inversa de su pose de reposo, así quedan donde se modelaron y siguen la animación.
- Los colores no van en el GLB: cada skin pinta los materiales por nombre (`acc: { galera: { A, B, D, Ojo } }` en [[skins.js]]).
- Los sombreros esconden las antiparras y el pelo que les queda adentro.
- La ropa con volumen no es un accesorio: son prendas con piel, en `ropa.py` ([[Pipeline del héroe]]).

## Cabezas enteras: `public/models/cabezas.glb` (2026-12-24)

Las 18 cabezas `acc_cab_<nombre>` (zorro, lobo, oso, gato, dragón, gallo, rana, pingüino, tiburón, yeti, robot, androide, tele, mecha, alien, calavera, calabaza, momia). Van aparte de `skins.glb` y [[aspecto.js]] las busca primero ahí. El juego esconde la cabeza del héroe por encima de `CORTE_CABEZA`; el cuello lo pone cada cabeza y baja por adentro de la ropa hasta z ≈ 1,52.

- Scripts: `tools/blender/cabezas_base.py` (ayudas) y `tools/blender/cabezas.py` (una función con `@cabeza('nombre', bajar=, escala=, <ranuras>)` por cabeza). `cabezas_reducir.mjs` reduce cada malla con meshoptimizer.
- Método: la masa es un campo de distancia con uniones suaves (`elip`, `cono`, `cinta`, `caja`, `suma`, `resta`) que `Piel` convierte en malla; `cortar` parte los triángulos por la línea de una máscara, así los cambios de color quedan como curvas limpias; `mallas` pinta y reduce cuidando normales y colores. Ojos, dientes, mechones, plumas, chapas y vendas son geometría aparte.
- Color: se pinta el color final y al exportar se divide por el de la ranura, así que en el GLB queda `COLOR_0` (blanco = neutro) con degradés y oclusión horneada. No lleva texturas. El color de cada ranura tiene que ser al menos tan claro como lo más claro pintado con ella (el export avisa cuántos vértices se pasan).
- Correr: `TALLER=/carpeta python3 tools/blender/cabezas_export.py [nombres...]` (el taller como en `entorno.py`). Con nombres rehace solo esas y saca el resto de `TALLER/cabezas_cache`. Escribe el GLB y pone los colores de ranura en `look.acc.cab_*` de [[skins.js]]: no cambiarlos a mano, porque lo pintado es relativo a ellos.
- Tope: 3.000 triángulos por cabeza.

## Revisar

- [[skins.html]]: todas las skins como en el juego.
- `node tools/skins/pruebas.mjs` (con `CAPTURAS=carpeta` saca una captura por tipo).
- `node tools/skins/laminas.mjs trajes|cara|torso|poses hoja.jpg [ids]`: fotos para mirar de cerca; `medir -` da triángulos y llamadas de cada traje.
- Para importar los GLB del juego en Blender hay que descomprimirlos antes (`gltf-transform copy`), porque vienen con meshopt.
