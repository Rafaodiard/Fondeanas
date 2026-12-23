# terreno.js

Volver a [[Inicio]] · lo usa [[world.js]] · pedido en [[Mejora grande del mundo]]

Archivo: `public/js/terreno.js` (2026-12-22). Materiales del terreno, las calles y el agua. Solo en el cliente.

- `texturaRuido()`: una textura de 256×256 repetible armada al cargar (R manchas, G grano, B pinceladas de pasto, A grietas). De ahí sale todo el detalle: no se baja ningún archivo.
- `materialTerreno()`: color de base por vértice más cuatro capas (atributo `peso`: arena, tierra, roca, nieve). El ruido corre el borde de cada capa, así las playas, la nieve y los costados de las calles terminan en un borde irregular y no en triángulos de 4 m. En lo empinado aparece roca en capas.
- `materialCalles()`: atributo `via` (de lado a lado, tipo de `VIA`, medio ancho). Asfalto con huellas, parches y grietas; veredas de baldosas con cordón; tierra y arena con huellas y borde comido.
- `materialMar()` y `materialRio()`: color según la profundidad, espuma, cielo reflejado de costado y olitas.
- `matMate(mat)` (2026-12-23): el mismo material sin brillos (Lambert), con el mismo dibujo de capas. Se usa en las calidades sin sombras.
- `calidadSuelo(suelo, agua)`: detalle de 0 a 2 (define `SF_DETALLE`), lo llama [[calidad.js]]. `olvidarSuelos()` libera los materiales al rearmar el mundo.
