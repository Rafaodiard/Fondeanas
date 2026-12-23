# server.js

Volver a [[Inicio]] · [[Arquitectura]] · [[Protocolo de red]]

Archivo: `server.js` (raíz del repo). Se arranca con `npm start` (`node server.js`).

## Qué hace

1. **HTTP estático**: sirve `public/` en `/` (antes de buscar el archivo, `rutaPagina` de [[hosting.js]] decide la página: `/` es la [[Portada de juegos]] (`public/index.html`), `/salto-final` es el juego ([[salto-final.html]]) y redirige `/salto-final/` y `/?sala=…`) y `node_modules/three/` en `/vendor/three/` (lo usa el import map de [[salto-final.html]]) con `servirArchivo` de [[hosting.js]] (ETag, 304 y gzip). `GET /salud` contesta el health check. Una dirección mal escrita (`/%`) da 400.
2. **WebSocket** (`ws`) sobre el mismo servidor: salas, partida y chat. Ver [[Protocolo de red]].
3. **Tick** cada 100 ms (`TICK_MS`): pasa de `bus` a `playing`, fuerza el salto cuando termina el recorrido del bus y aplica la [[Tormenta]].

## Constantes

| Constante | Valor |
|---|---|
| `PORT` | `process.env.PORT` o 3000 |
| `ISLAND_SIZE` | 1200 |
| `BUS_DURATION` | 22 s |
| `BUS_HEIGHT` | 260 |
| `MAX_PLAYERS` | 16 personas (los bots completan aparte, hasta 24 en total) |
| `BOT_MS` | 50 (los bots se mueven a 20 Hz) |
| `TICK_MS` | 100 |
| `PICKUP_RANGE` | 3.2 |

## Funciones principales

- `makeCode`, `createRoom`, `roomInfo`, `matchSnapshot` → [[Salas y partidas]]
- `startMatch`: elige el tamaño del mapa según personas + bots con `planearPartida` de [[zonaJuego.js]] sobre la isla entera (`room.mapa`; `SF_JUGADORES_MAPA` lo fija), usa el mundo que preparó [[islas.js]] (con pocos jugadores una isla chica; si no, una copia de la isla entera, [[world.js]] `copia`), reparte el loot del piso con todos los cofres cerrados, arma el recorrido del bus y las fases de la tormenta, resetea jugadores y la vida de las piezas del mapa (`room.pzHp`, `room.pzRotas`).
- `stormAt` → [[Tormenta]]
- `damagePlayer` (el escudo absorbe primero), `killPlayer` (tira todo lo que tenía), `checkWinner`.
- `recogerSolo(room, now)` (en cada `tick`) y `cabeAlgo`: munición y materiales que se agarran solos al pasar cerca, para personas y bots (2026-11-29). `case 'chestStart'` / `'chestCancel'` / `'chest'`: el cofre se abre manteniendo `CHEST_HOLD` (`player.abriendo`). Cada objeto guarda `nace` (cuándo apareció; `stripItem` lo saca). → [[Loot y rarezas]]
- `addToInventory` (devuelve lo que no entra, también munición desde 2026-11-29), `spawnItem`, `spawnAround` (reparte con `repartirLoot` de [[lugarLoot.js]]: no atraviesa paredes) → [[Loot y rarezas]]
- `acomodarItems(room, cajas)`: el loot cerca de esas cajas se acomoda con `acomodarLoot` de [[lugarLoot.js]] (sale de una pared nueva, sube arriba de un piso o rampa, cae si se rompió lo de abajo) y se reenvía con `itemsDel` + `itemsAdd`. Se llama al construir y editar (`build`, `edit`), al romperse una construcción (`damageStruct`) y en `damagePieza`. `derrumbar(room, cajas?)` suma a `cajas` las de las construcciones que se cayeron.
- `handleGame`: un `case` por mensaje de juego (salto, estado, loot, cofres, recarga, disparo, pico, construcción, consumibles, marcas del mapa: `marca`, ver [[Mapa y marcas]]).
- `mandarEstados`, `ausentar`, `salir`, `sacarAusentes` y `case 'volver'` → [[Red y cortes de conexión]]. `isla`: la isla se arma una vez y `startMatch` usa `isla.copia()`.
- `caida(room, p, k)`: daño por caída con las posiciones de `state` y `danioCaida` de [[movimiento.js]] → [[Moverse a pie]]. El mensaje `fall` quedó solo para las pruebas (`SF_PRUEBAS=1`).
- `explode` (lanzacohetes, daño en área; el que dispara recibe la mitad; también daña las piezas del mapa dentro del radio) y `damageStruct` (suma daño y compara con `vidaDe`) → [[Armas y disparo]], [[Construcción]]
- `derrumbar` (saca las construcciones sin apoyo, también después de romperse una pieza del mapa), `structPublic` y los `case 'build'` / `case 'edit'` → [[Construcción]]. `SF_MATS` (variable de entorno) da materiales al empezar, para probar.
- Punto débil del pico: `puntoGolpe`, `esCritico`, `nuevoDebil`, `avisarDebil` (`player.debil`) → [[Daño visible y punto débil]]
- `distPieza` (distancia a la caja de una pieza) y `damagePieza` (si no se rompe avisa la vida con `pzHp`; si se rompe, rompe la pieza y las que quedan sin apoyo, avisa con `pzRota` y baja el loot (con `acomodarItems`, también el que estaba sobre construcciones que se cayeron) y los cofres que estaban encima) → [[Estructuras rompibles]]

## Usa

- [[world.js]] (`World`)
- [[items.js]] (armas, consumibles, munición, materiales, `structKey`, etc.)
- [[construccion.js]] (reglas de la construcción)

## Autos (2026-11-26)

`room.autos` (de [[autos.js]] `nuevoAuto`, uno por `world.autoSpawns`) va en `matchSnapshot`. `player.auto = { a, k }` es el auto y el asiento; con eso el estado del jugador queda en `auto`. Mensajes `subir`, `bajar`, `asiento`, `auto`, `bocina`, `atropello`, `choque` y `embestida` ([[Protocolo de red]]). `embestida`: el auto le pegó a algo rompible; `cosaEmbestida` valida la cosa, `distEmbestida` que esté al lado del auto, la velocidad se limita a la de los últimos estados (`a.vAntes`) + 3, `vidaEmbestida` da la vida de verdad e `impacto` de [[autos.js]] decide; aplica con `damagePieza`, `damageStruct` o `danarRecurso` (árboles y rocas, sin dar materiales) y, si la rompió, `danarAuto`. `avisarAsientos` manda `autoSeats`; `bajarDelAuto` libera el asiento (también al morir o desconectarse; si el que se desconecta simulaba un auto, el auto queda quieto). `danarAuto`: balas, pico (da metal), cohetes y choques; a 0 de vida explota (`autoBoom`): saca a los de adentro y lastima hasta 7 m (`70 × (1 − d/7) + 10`), con la causa `auto`. Ver [[Autos]].

## Bots (2026-11-26)

- `room.bots = { total, dif }` (lo cambia el anfitrión con el mensaje `bots`, va en `roomInfo`) y `room.partida` (cuenta las partidas para que los `setTimeout` viejos no toquen una nueva).
- `agregarBots` / `sacarBots`: entran al empezar la partida (antes de `resetPlayer`) y se van al volver a la sala. `prepararBots` y `actualizarBots` (un `setInterval` de `BOT_MS`) están en [[bots.js]]; `busPos` calcula dónde está el bus (igual que el cliente).
- `send` y `broadcast` saltean a los que no tienen conexión (los bots). `broadcast` pasa los `state` por `compactarEstado` (2026-11-28): no viajan `a`, `sw`, `b`, `rl` ni `x` cuando valen falso/0 (de 145 a 93 bytes el estado típico; ver [[Rendimiento]]). Sirve `/vendor/meshoptimizer/` y `/vendor/three-mesh-bvh/` desde `node_modules` (para [[detalle.js]] y [[rayos.js]]). `publicPlayer` agrega `bot: true`. `personas(room)`: solo las personas (para el límite de 16, cerrar la sala cuando se van todas y elegir anfitrión).
- `damagePlayer` avisa a los bots que los lastimaron (`alRecibirDanio`) y `killPlayer` al bot que eliminó a alguien (`alMatar`). En `state` se estima la velocidad de cada persona (`velEst`) para la puntería de los bots. `damagePieza` tira las grillas de navegación que tocaba la pieza rota.
- `checkWinner` / `endMatch`: si no queda ninguna persona viva, la partida termina a los 4,5 s con `botsVivos` (salvo con `SF_BOTS_HASTA_EL_FINAL=1`). Ver [[Bots]].

## Versión y caché (2026-11-26)

- `huellaCodigo()`: sha1 de los `.js` de la raíz, `servidor/` y `public/js` al arrancar (`VERSION`). `codigoViejo()` la recalcula cuando alguien entra a una sala: si cambió (un `git pull` con el servidor prendido) avisa una vez en la consola y manda `viejo: true` en `welcome`.
- Los archivos estáticos salen con `Cache-Control: no-cache` y `ETag` ([[hosting.js]]): después de actualizar el navegador no mezcla archivos viejos con nuevos, y lo que no cambió no se vuelve a bajar (304).
- Por qué: [[Autos funcionales]] (Rafael actualizó sin reiniciar el servidor y los autos "no andaban").

## Hosting (2026-11-26)

- `BOTS_MAX = topeBots(BOT_TOTALES, SF_BOTS_MAX)` ([[hosting.js]]): el mensaje `bots` guarda `min(total, BOTS_MAX)` y `roomInfo` manda `botsMax` (o `null` sin tope).
- `latido(wss)`: ping cada 25 s a cada WebSocket.
- Reparto por dirección (2026-12-23): el `upgrade` de `/ws/<id>` va al juego `<id>` de [[Salas de los juegos]] (404 si no existe) y cualquier otra dirección es del battle royale. `/salud` suma las salas y los conectados de todos y trae `juegos` con los de cada uno.
- `perMessageDeflate` solo con `SF_WS_COMPRIMIR=1` (apagado por defecto: en 0,1 CPU traba la partida).
- Ver [[Jugar online]] y [[render.yaml]].

## Cuentas y skins (2026-11-26)

- Al arrancar crea `Cuentas` ([[cuentas.js]]): en Postgres si hay `DATABASE_URL` ([[almacenPg.js]]; si la base no responde, no arranca) o en `datos/cuentas.json` (`SF_DATOS` cambia la carpeta). Con `SF_ADMIN_USUARIO` y `SF_ADMIN_CLAVE` asegura la cuenta admin. Con SIGINT/SIGTERM guarda antes de salir.
- El handler HTTP manda `/api/*` a [[api.js]]. `alCambiarCuenta(usuario)` le manda `cuenta` a esa persona y, si está en la sala de espera, le cambia `sk` y reenvía la sala.
- `create`/`join` con `token`: nombre de la cuenta y sus skins (`p.sk`); un invitado con el nombre de una cuenta queda con `*`. `publicPlayer` agrega `sk` y `cuenta`. `skinsBot()` le da skins al azar a cada bot.
- Pavos: `killPlayer` cuenta eliminaciones de personas (`killsP`) y de bots (`killsB`); `premiar(room, p, gano)` suma los pavos al morir o en `endMatch` (una vez por partida, `p.premiada`) y manda `pavos`.

## Bailes (2026-11-28)

- `state`: `b` pasa por `baileValido(player.sk, msg.b)` ([[skins.js]]): solo un baile de la ruleta del jugador o el Paso Básico; se reenvía el id o `false`.
- `skinsBot()` también le da a cada bot una ruleta de 6 bailes al azar. Ver [[Bailes]].

## Robustez y límites (2026-12-22)

- Cada mensaje, cada `tickSala`, los bots y los temporizadores van envueltos en `seguro` de [[validar.js]]; los campos se validan ahí. Mensajes de hasta 16 KB, 90 por segundo por conexión (240 seguidos) y chat 1 por segundo (5 seguidos).
- Trampas ([[trampas.js]], 2026-12-23): `state` pasa por `revisarMovimiento`; si no puede ser, la posición no se acepta y llega `corregir`. En un auto vale la posición del auto, no la que manda la persona. `shoot`, `impacto` y `swing` contra alguien piden que lo haya podido ver o que la bala haya podido llegar. `tickSala` anota dónde estuvo cada uno (`anotarLugar`). `SF_PRUEBAS=1` apaga lo de moverse (lo usan las pruebas y las capturas). `saltarDelBus` pone la posición en la del bus.
- Para que uno solo no llene el servidor: 120 conexiones por dirección (`SF_CONEXIONES`), 200 salas y, por conexión, un intento de código de sala cada 2 s después de los primeros 6.
- `gastar` controla la cadencia por arma con lugar para tiros amontonados. `player.recarga` es un objeto por recarga: `sel`, tirar el arma o empezar otra la cortan.
- `room.jugadoresInicio`: con cuántos empezó. El que se desconecta en medio de la partida queda eliminado (`cause: 'salio'`) y deja lo suyo.
- `SF_ARMAS=1` arranca con las 5 primeras armas de [[items.js]] (2: desde la segunda), para probar.
- Pruebas: `node tools/combate/servidor.mjs`; `tools/util_servidor.mjs` levanta el servidor y arma partidas para cualquier prueba por red.

## Datos para los carteles (2026-12-23)

- `avisarGolpe(room, attacker, target, dmg, head, rareza)`: manda `hitConfirm` antes de aplicar el daño, con `roto` y `mato`, y suma el daño del que pega. Lo usan los disparos, el pico, las explosiones y los autos.
- Cada jugador lleva `danio`, `tiros`, `aciertos`, `puesto` y `tMuerte` (se ponen en cero en `resetPlayer`). `tablaFinal(room)` arma la tabla de `matchEnd` y `VUELVE_MS` (9 s) es lo que falta para volver a la sala. Ver [[hud.js]].

## Granadas, suministros y explosiones (2026-12-23)

- `CTX` junta lo que necesitan [[granadas.js (servidor)]] y `servidor/suministros.js` ([[suministros.js]]) del servidor (mandar, explotar, dañar), así no se importan en círculo.
- `explode` pregunta `granadas.llega` antes de dañar: lo que está detrás de una pared no recibe la explosión.
- Los que mueren en el mismo cuadro por la tormenta se ordenan por vida: gana el que más tenía.
- `SF_TORMENTA` multiplica los tiempos de las fases y `SF_ARMAS=7` arranca con las armas nuevas y las granadas, para probar (`9`: también las [[Trampas de pinchos y trampolines]]).

## Equipos (2026-12-23)

- `room.modo` y `p.eq`; las reglas están en [[equipos.js (servidor)]]. `caer` deja derribado o elimina; `eliminar` reparte puestos por equipo; `checkWinner` cuenta equipos.
- `DERRIBADO_PUEDE`: los únicos mensajes que se aceptan de alguien en el piso. `NO_CORTA`: los que no interrumpen levantar a un compañero. `veMarca`: a quién se le pasa una marca del mapa.

## Muchos jugadores (2026-12-23)

- `broadcast` manda los estados, tiros y autos a [[reparto.js]]; `mandarEstados` los reparte. `player.bin` dice si el cliente entiende binario y `player.mira` a quién mira el que murió.
- `empezar(room)`: espera a que esté la isla ([[islas.js]]) y recién ahí llama a `startMatch`. `room.empezando` evita que dos toques arranquen dos partidas.
- `codigoViejo()` se fija en el disco como mucho una vez cada 5 s. Ver [[Muchos jugadores a la vez]].
