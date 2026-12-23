# items.js

Volver a [[Inicio]] · [[Arquitectura]]

Archivo: `public/js/items.js`. Definiciones compartidas entre cliente y servidor, sin dependencias. Lo importan [[server.js]], [[main.js]], [[world.js]] y [[visor.html]].

## Contenido

- `RARITIES`: común, poco común, rara, épica, legendaria (acortan la recarga; el daño de cada una está en `dmg` de cada arma). Ver [[Loot y rarezas]].
- `AMMO`: ligera, media, pesada, cartuchos, cohetes.
- `WEAPONS`: pistola, subfusil, rifle, escopeta, francotirador (con mira), lanzacohetes (cohete con daño en área), escopeta táctica, revólver y rifle de ráfaga. Ver [[Armas y disparo]].
- `CONSUMABLES`: venda, botiquín, frasco azul, bidón azul ([[Curación y escudo]]), y las que se tiran (`tira`): granada y granada de impulso ([[Granadas]]).
- `SUMINISTRO` y `lootSuministro`: las cajas en globo ([[Suministros]]).
- `MATERIALS`: madera (150 de vida), piedra (300), metal (450). `MAT_ORDER`, `BUILD_COST = 10`, `MAX_MATS = 500`, `GRID = 4`.
- `PICKAXE`: daño, daño a estructuras, cooldown, alcance y cuánto material da cada recurso. Ver [[Pico y recursos]].
- `PUNTO_DEBIL`: daño del crítico (×2), tolerancia, radio del círculo, duración y distancia del siguiente. Ver [[Daño visible y punto débil]].
- `SLOTS = 5` (sin contar el pico).
- `CHEST_HOLD = 1`: segundos que hay que mantener la tecla para abrir un cofre. `RECOGER_SOLO` (`radio` 1,7 m, `alto` 1,4 m, `espera` 0,7 s) y `seRecogeSolo(it)` (munición y materiales): lo que se agarra solo al pasar. Ver [[Loot y rarezas]].
- Funciones: `rollRarity`, `randomWeapon` (pesos distintos para piso y cofre, y cada arma con su `peso`), `randomConsumable`, `randomAmmo`, `itemLabel`, `itemColor`, `randomMat`, `weaponDamage`, `factorDistancia`, `danioTiro`, `porCartucho`, `weaponReload`.
- Construcciones: `DIRS` y `structKey` (normaliza paredes compartidas entre dos celdas). Ver [[Construcción]].
