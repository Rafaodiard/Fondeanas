# Arquitectura

Volver a [[Inicio]].

## Reparto de autoridad

Según el comentario de cabecera de [[server.js]]: **el cliente decide su movimiento; el servidor decide inventario, loot, daño, construcciones, tormenta y ganador.**

- El cliente ([[main.js]]) simula su propio personaje (física, colisiones con [[world.js]]) y manda su posición con el mensaje `state`.
- El cliente calcula los impactos de sus disparos (raycasts) y los manda en `shoot` como lista de `hits`; el servidor revisa cargador, cooldown y rango antes de aplicar el daño.
- Los autos siguen la misma idea: el que maneja simula su auto con [[autos.js]] y manda su estado; el servidor decide quién va en cada asiento, quién simula cada auto (`ctrl`: el conductor, o el último que lo manejó mientras frena solo), el daño, los atropellos y las explosiones. Ver [[Autos]].
- El daño por caída lo calcula el servidor con las posiciones que recibe ([[Moverse a pie]]).
- El servidor maneja inventario, munición, cofres, recursos, estructuras, tormenta y muertes, y avisa a todos.
- Los bots también los maneja el servidor (`servidor/`: [[bots.js]] y [[navegacion.js]]): se mueven con la misma física que el cliente y sus acciones pasan por el mismo `handleGame`. Ver [[Bots]].
- Ver [[Protocolo de red]] para la lista de mensajes.

## Mismo mundo en todos lados

El servidor crea `new World(seed, ISLAND_SIZE)` y cada cliente `new World(room.seed, room.islandSize)` con los datos que le manda el servidor ([[world.js]]). La isla es fija (sale de [[isla.js]] y de una semilla propia del mapa, `MAP_SEED`), así que todos obtienen exactamente la misma isla y no hace falta mandar el mapa; la `seed` de la sala ya no cambia el mapa. El servidor usa el `World` sin escena (solo datos: lugares de loot, cofres, árboles, rocas); el cliente además llama a `build(scene)`.

## Código compartido

[[items.js]] y [[autos.js]] no tienen dependencias y los importan tanto [[server.js]] como el cliente ([[main.js]], [[manejar.js]], [[world.js]]) (y `world.js` usa `GRID` y `MATERIALS`). El servidor sirve `public/` como raíz web y `node_modules/three/` en `/vendor/three/`; [[salto-final.html]] tiene un import map que apunta `three` y `three/addons/` ahí.

## Cadena de modelos en el cliente

```
public/models/*.glb ──► assets.js (loadAssets, cloneAsset)
                          │
                          ├─► models.js ──► rig.js (personaje con esqueleto)
                          ├─► loot.js (objetos del piso y cofres, con efectos)
                          └─► world.js vía MODEL.clone, MODEL.cofre / MODEL.abrirCofre (loot.js)
```

`main.js` (y [[mapa.html]]) completa `MODEL.clone = cloneAsset; MODEL.cofre = createChest; MODEL.abrirCofre = abrirCofre;` para que `world.js` pueda usar los GLB sin importar `assets.js` (así el servidor puede importar `world.js` sin Three cargando modelos). Si un GLB no carga, se usan los modelos procedurales de [[models.js]].

## Dependencias entre módulos (imports)

- [[server.js]] → [[world.js]], [[items.js]], [[autos.js]], [[opcionesBots.js]], [[bots.js]], `ws`
- [[bots.js]] → [[navegacion.js]], [[items.js]], [[construccion.js]], [[caida.js]], [[opcionesBots.js]]
- [[navegacion.js]] → [[colision.js]]
- [[main.js]] → [[world.js]], [[assets.js]], [[models.js]], [[items.js]], [[audio.js]], [[rig.js]], [[caida.js]], [[manejar.js]]
- [[main.js]] → [[hud.js]] → [[items.js]], [[controles.js]], [[iconos.js]]
- [[audio.js]] → [[sonidos.js]]
- [[main.js]] → [[musicaFondo.js]] → [[audio.js]], [[controles.js]], [[sonidos.js]]
- [[main.js]] → [[sonidoJuego.js]], [[sonidoMenu.js]]; [[sonidoMenu.js]] y [[configuracion.js]] → [[audio.js]]
- [[manejar.js]] → [[autos.js]], [[models.js]], [[controles.js]], [[rig.js]]
- [[caida.js]] → `three` (solo vectores; no toca la escena)
- [[models.js]] → [[assets.js]], [[rig.js]]
- [[rig.js]] → [[assets.js]], [[cuerpoVivo.js]], [[colgantes.js]]
- [[eliminacion.js]] → [[models.js]], [[rig.js]], [[aspecto.js]]
- [[world.js]] → [[items.js]], [[planos.js]], [[isla.js]], [[colision.js]], [[mallas.js]], [[terreno.js]] (→ [[ambiente.js]]), [[vegetacion.js]], [[pasto.js]], [[autos.js]]
- [[mapa.html]] → [[world.js]], [[assets.js]], [[models.js]] (los autos estacionados)
- [[visor.html]] → [[rig.js]], [[assets.js]], [[models.js]], [[items.js]]

Ver también [[Grafo del código]].
