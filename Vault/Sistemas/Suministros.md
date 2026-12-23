# Suministros

Volver a [[Inicio]] · código en [[suministros.js]] · datos en `SUMINISTRO` y `lootSuministro` de [[items.js]]

Cajas que bajan colgadas de un globo (2026-12-23).

- **Cuándo y dónde**: con los tres primeros avances de la [[Tormenta]], adentro del próximo círculo. En la isla entera caen 3, 2 y 1; en las zonas más chicas, 2, 1 y 1.
- **Bajada**: aparecen a 130 m de altura y bajan a 5,5 m/s. El globo tiene 150 de vida: si se rompe, la caja cae a 24 m/s.
- **Abrir**: manteniendo la tecla 2,5 s a menos de 3,4 m. Es para el primero que llega. Trae un arma épica o legendaria con munición, curaciones y materiales.
- **Cómo se encuentran**: un anuncio al aparecer, un haz de luz celeste hasta que se abre, y su ícono en el minimapa y el mapa grande ([[Mapa y marcas]]).
- **Red**: `suministro` (`s`, `nuevo`, `pum`) solo cuando cambia; la altura la calcula cada uno con la hora ([[Protocolo de red]]).
- Pruebas: las de [[Granadas]].
