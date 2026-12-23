# planosDetalle.js

Volver a [[Inicio]] · suma planos a [[planos.js]] · los ubica [[world.js]] con la lista de [[isla.js]]

Archivo: `public/js/planosDetalle.js` (2026-12-23). Objetos propios de cada pueblo y lugares raros entre pueblos. Usa `Plano` y agrega sus funciones a `PLANOS` con `Object.assign`, así las pruebas de [[Pruebas del mapa]] los revisan como a cualquier estructura.

- `pieza(fn, choca)`: casi todos son una sola pieza rompible. `fn` agrega lo que se ve y `choca` son las cajas contra las que se choca.
- Ciudad: `guirnalda`, `mesitas`, `semaforo`, `expendedora`, `macetero`. Barrio: `tendedero`, `huerta`, `juegos`, `pileta`, `parrilla`. Puerto: `redes`, `carretel`, `nasas`, `montacargas`, `ancla`. Granja: `espantapajaros`, `fardo`, `girasoles`, `corral`, `carro`.
- Desierto: `nopal`, `osamenta`, `pozo`, `arcoRoca`. Parque: `tazas`, `globos`, `carpaCirco`. Ciénaga: `nenufares`, `troncoCaido`, `hongos`, `farolito`. Cantera: `vias`, `escombros`, `conos`, `excavadora`. Nieve: `munecoNieve`, `lenia`, `esquies`, `trineo`. Observatorio: `paneles`, `plato`, `telescopio`, `planetas`.
- Entre pueblos: `mateGigante`, `avionCaido`, `piedras`, `globo`.
- No se rompen: `piedras`, `arcoRoca`, los rieles de `vias` y la base de `mateGigante`. `girasoles` y `nenufares` son solo decoración (no chocan).
- Ninguno trae loot ni cofres: la cantidad de loot del mapa no cambió.
