# colgantes.js

Volver a [[Inicio]] · [[Arquitectura]]

Archivo: `public/js/colgantes.js` (2026-12-23). Capas, colas, alas de dragón y antenas: se mueven con la carrera, el viento, los giros y el peso. Es solo para mirar, no cambia la hitbox.

- La tabla `COLGANTES` dice qué accesorios de `skins.glb` son blandos: por dónde pasa la cadena (`cadenas`, en metros y en la pose de reposo) y cómo se comporta (`duro`, `sigue`, `freno`, `peso`, `tope`, `menea`, `aletea`, `choca`; explicados en el archivo).
- `ablandar(obj, nombre)` cambia las mallas rígidas por `SkinnedMesh` con 2 a 4 huesos propios de cada personaje. Los pesos salen solos, del tramo de cadena más cercano a cada vértice, y la geometría es compartida.
- `moverColgantes(u, char, dt, quieto)` simula en pasos fijos de 1/60 s, así da parecido a cualquier cantidad de cuadros. Choca con la cadera, el pecho, las piernas y el piso; los puntos salen siempre para atrás. Con un salto de lugar vuelve a la forma de reposo. Sentado en un auto queda quieta.
- `soltarColgante(g)` libera la textura de huesos al cambiar de traje.

Lo usan [[aspecto.js]] (al vestir) y [[rig.js]] (al final de `animateRig`). Pruebas en `tools/animaciones/pruebas.mjs`. Para verlas: `TRAJE=dragon MOCHILA=capa_real node tools/animaciones/laminas.mjs salida.jpg correr gira caida`.

- El avance del cuerpo de cada cuadro se reparte entre los pasos de la simulación, así a 15 cuadros por segundo la capa se va para atrás lo mismo que a 60 (2026-12-23).
