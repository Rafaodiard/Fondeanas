# isla.js

Volver a [[Inicio]] · lo usa [[world.js]] · ver [[Mapa de la isla]]

Archivo: `public/js/isla.js`. Diseño a mano de la isla (solo datos, sin Three.js). Coordenadas del mundo: X al este, Z al sur. Rotaciones de a cuarto de vuelta: 0 = el frente mira al sur, 1 = al este, 2 = al norte, 3 = al oeste.

- `PUEBLOS`: los 10 pueblos. Cada uno tiene `id`, `name`, centro (`x`, `z`), radio `r`, altura de la meseta `h` (o `'auto'`), `tema`, `calles` (polilíneas con ancho y material: asfalto, vereda, tierra, arena, nieve) e `items` (`[plano, opciones, x local, z local, rot, extra]`). Opcionales: `borde`, `corte` (el puerto se corta hacia el mar), `ruido` (ciénaga), `pozo` (cantera), `etiqueta` (corre el nombre en el minimapa).
- `RUTAS`: 15 rutas entre pueblos (8 asfaltadas, el resto de tierra).
- **Puntas de calles y rutas**: cada punta tiene que llegar a otra calle o declarar un remate con `ini` / `fin`: `{ r }` = plazoleta redonda de ese radio (rotonda, playón, estacionamiento, atrio), `'puerta'` = llega hasta una estructura (a 3 m como mucho). Una calle de pueblo con `suave: true` se traza y se aplana como una ruta (la rampa de la cantera). Lo revisa `tools/mapa/caminos.mjs` ([[Pruebas del mapa]]).
- `RIO`: cauce del río, de la montaña a la ciénaga.
- `TELEFERICO`: torres del teleférico, del Refugio Nevado a la cumbre.
- `SUELTOS`: 41 lugares chicos entre pueblos (estación de servicio, torres de vigía, capilla, camping, paradas, cobertizos, casas, contenedores, antena, molino, autos, tractor, cajas, barriles, fogones y ruinas), casi todos con un poco de loot.
- Las entradas `['auto', { m: color }, x, z, rot]` no son planos: marcan dónde sale un auto manejable (frente hacia +Z local girado por `rot`). Ver [[Autos]].

`extra` de un ítem: `{ pad: false }` no aplana el terreno, `{ y }` fija la altura de la base, `{ dy }` la sube.

`DETALLES` (2026-12-23): objetos de [[planosDetalle.js]], `[plano, opciones, x, z, rot, y?]` en coordenadas del mundo. [[world.js]] los pone al final de `layout()`, después de los árboles y el loot, y sin aplanar el terreno, así agregar uno no mueve nada de lo demás. Los lugares se buscaron lejos de calles, puertas, árboles, loot y cofres. El mismo día se corrió la parada roja que estaba en medio de la ruta al puerto y el cartel de la cantera que pisaba la calle.
