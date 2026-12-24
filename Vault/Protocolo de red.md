# Protocolo de red

Volver a [[Inicio]] · [[Arquitectura]]

WebSocket sobre el mismo servidor HTTP de [[server.js]]. Cada mensaje es un JSON con el tipo en el campo `t`. El servidor manda un ping cada 25 s y corta a quien no contesta ([[hosting.js]] `latido`). Desde 2026-12-23 las posiciones, los autos y los tiros van en binario a quien entró con `bin: 1` (ver abajo). Por HTTP, `GET /salud` devuelve `{ ok, version, salas, conectados, uptime }`.

## Cliente → servidor

Antes de estar en una sala:
- `create` (con `name`): crea una sala y entra como anfitrión. `create` y `join` pueden llevar `token` (la sesión de la cuenta, ver [[Cuentas, tienda y skins (sistema)]]): entonces el nombre es el de la cuenta y el jugador sale con sus skins.
- `join` (con `code`, `name`): entra a una sala existente. Errores: sala inexistente o llena (máximo 16).

En la sala:
- `start`: solo el anfitrión, en fase `lobby`. Ver [[Salas y partidas]].
- `bots` (`total`: 0, 4, 8, 12, 16, 20 o 24; `dif`: `facil`, `normal` o `dificil`): solo el anfitrión, en fase `lobby`. El servidor contesta a todos con `room`. Ver [[Bots]].
- `chat` (`text`, hasta 120 caracteres).

Durante la partida (los maneja `handleGame` en [[server.js]]):
- `jump`, `state`, `fall` → [[Bus, caída y paracaídas]]. `state` lleva `x`: cuatro enteros de -100 a 100 (caída, giro, freno, deslizando; [[caida.js]] `paramsRed`) que el servidor limita y reenvía en su `state`. Desde 2026-11-28 el `state` que reenvía el servidor (de personas y de bots) no lleva `a`, `sw`, `b`, `rl` ni `x` cuando valen falso, 0 o `[0,0,0,0]`: el cliente toma el campo que falta como falso/0 (`compactarEstado` en [[server.js]]). `i` (2026-12-22) es adónde mira de arriba a abajo (radianes × 100, -160 a 160; no viaja si es 0) y `k` lo que está haciendo en bits (8 = en el aire; un cliente viejo no lo manda). `b` (2026-11-28) es el id del baile que está bailando o `false`; el servidor reenvía el id solo si está en la ruleta de ese jugador o es el Paso Básico (`true` llega como `paso_basico`). Ver [[Bailes]]. `c` (2026-12-23) es el reloj en ms del que lo manda, para [[interpolar.js]]. El servidor no lo reenvía suelto: junta el último de cada jugador en `S` (`l`: lista de estados con `id`, también el propio) 20 veces por segundo. `k` lleva en bits qué está haciendo: 1 usando un consumible, 2 editando una pieza, 4 abriendo un cofre, 8 en el aire, 16 nadando, 32 agachado, 64 trepando ([[Moverse a pie]]); 128 queda reservado para derribado, que hoy llega en `room.players` (`caido`). `h` es lo que tiene en la mano: `[nombre, color]`, o `[null]` si está construyendo (se dibuja el plano). `fall` solo vale con `SF_PRUEBAS=1`.
- `pickup`, `drop`, `chestStart`, `chestCancel`, `chest` (`idx`; el cofre se abre manteniendo: `chest` solo vale entre `CHEST_HOLD` − 0,25 s y + 5 s después del `chestStart`) → [[Loot y rarezas]]. La munición y los materiales no necesitan mensaje: el servidor los agarra solo y manda `inv` con `auto` (lista de lo agarrado).
- `reload`, `shoot` → [[Armas y disparo]] (`hits` puede llevar `{ pz, n }`: pieza del mapa y cuántos perdigones le pegaron)
- `swing` → [[Pico y recursos]] (con `pz` si el golpe fue a una pieza del mapa, ver [[Estructuras rompibles]]; a estructuras, árboles y rocas lleva también `at` y `n`, el punto y la normal del golpe, para el punto débil de [[Daño visible y punto débil]])
- `build` (`type`: pared, piso, rampa o techo), `edit` (`key`, `e`, `dir`) → [[Construcción]]
- `useStart`, `useCancel`, `useEnd` → [[Curación y escudo]]
- `marca` (`p`: `[x, y, z]` o `null` para sacarla) → [[Mapa y marcas]]. Solo jugadores vivos; afuera de la isla o con números raros se ignora; hasta 8 seguidas y después una cada 125 ms. El servidor la guarda en `player.marca` (se borra al morir y al empezar otra partida) y la reenvía a los demás.
- Autos → [[Autos]]: `subir` (`a`: número de auto; sube al primer asiento libre), `bajar`, `asiento` (pasa al siguiente asiento libre), `auto` (`a` + estado de [[autos.js]] `estadoRed`: `p` posición, `q` giro/cabeceo/rolido, `v` velocidad, `g` dirección, `f` bits frena / turbo / en el piso; solo lo acepta del que controla ese auto y sin saltos más largos que lo que se puede recorrer a toda velocidad), `bocina`, `atropello` (`pid`: a quién pisó el conductor; el daño lo calcula el servidor con la velocidad que conoce, una vez cada 0,7 s por víctima), `choque` (`a`, `v`: golpe fuerte contra algo; daño `(v − 12) × 9`, una vez cada 0,4 s), `embestida` (`a`, `o`: `{ pz }`, `{ key }` o `{ res, idx }`, `v`: m/s contra la cosa; el servidor la acepta del que controla el auto, con la cosa al lado, usa a lo sumo la velocidad de los últimos estados + 3 y la vida de verdad, una vez cada 250 ms por cosa; ver [[Autos]]). `shoot` puede llevar hits `{ auto, n }` y `swing` puede llevar `auto`.

## Servidor → cliente

Los procesa `handle(m)` en [[main.js]]:

`error`, `welcome`, `room`, `matchStart`, `phase`, `forceJump`, `jumped`, `state`, `shot`, `golpe` (`id`, `d` hacia dónde empuja, `f` fuerza de 0 a 1: el cuerpo se sacude; como mucho 4 por segundo por jugador y no con la tormenta), `swing`, `boom`, `hitConfirm`, `inv`, `itemsAdd`, `itemsDel`, `chestOpen`, `cofrePirata` (`idx`, `id`: ese cofre tenía el acceso a la [[Tienda pirata]], haz dorado para todos), `pirata` (`idx`, `cuenta`: solo a quien lo encontró), `resHit`, `resGone`, `structAdd`, `structDel` (con `caidas`: las que se cayeron sin apoyo), `structHp` (con `dano`), `structEdit`, `pzRota`, `pzHp` (`ids`, `hp`: vida de piezas del mapa dañadas, a todos), `debil` (solo al que pica: `o`, `p`, `n`, `crit`, `hp`, `max`), `chestMove`, `death`, `matchEnd`, `left`, `chat`, `marca` (`id`, `p`: la marca de otro jugador o `null`; la procesa [[mapaHud.js]]), y los de los autos (los procesa [[manejar.js]]): `auto` (estado de un auto, a todos menos al que lo simula), `autoSeats` (`a`, `seats`, `ctrl`: quién va en cada asiento y quién simula el auto), `autoHp`, `autoBoom` (explotó), `autoNo` (`a`, `por`: lleno, lejos, roto o estado; no se pudo subir), `bocina`, y `empujon` (`v`: al que atropellaron, sale volando con esa velocidad).

- Desafíos (2026-12-23): `desafio` (`id`, `n`, `meta`, y cuando se cumple `pavos`, `bono` si fue el tercero y `cuenta`), solo a la persona que avanzó. Ver [[desafios.js]].
- Cuentas (2026-11-26): `welcome` lleva `cuenta` si entró con sesión; `cuenta` (`cuenta`: la cuenta actualizada, cuando cambia por la API o el admin) y `pavos` (`ganados`, `detalle` {partida, kills, victoria}, `cuenta`: lo que ganó en la partida, al morir o al terminar). Cada jugador de `roomInfo` lleva `sk` (las skins puestas: personaje, mochila, pico, planeador, envoltorio) y `cuenta: true` si tiene cuenta; los bots llevan skins al azar.
- Cortes (2026-12-23, [[Red y cortes de conexión]]): `welcome` lleva `vuelta`, la clave para volver. Cliente: `volver` (`code`, `vuelta`). Servidor: `volviste` (`id`, `room`, `snap`, `yo` {p, s, vivo}), `noVuelve` (`sala`: si todavía existe) y `ausente` (`id`, `si`) para los demás.
- `welcome` lleva `version` (huella del código del servidor) y `viejo` (true si los archivos cambiaron en el disco después de arrancar el servidor). Sin `version` (servidor anterior al 2026-11-26) o con `viejo`, [[main.js]] muestra el cartel de reiniciar el servidor.
- `inv` lleva vida, escudo, slots, munición y materiales del jugador (lo arma `invMsg` en el servidor).
- `matchStart` y `welcome` (si la partida ya empezó) llevan un snapshot de la partida (`matchSnapshot`), con las piezas del mapa ya rotas (`piezas`), las dañadas con su vida (`pzHp`: `[[id, vida], ...]`) y los cofres que bajaron (`cofresMovidos`), los autos (`autos`: posición, vida, si está roto, asientos y color) y las marcas de los vivos (`marcas`: `[[id, [x, y, z]], ...]`).
- `pzRota` (`ids`): piezas del mapa que se rompieron; la primera es la que recibió el golpe y las demás se cayeron por quedar sin apoyo. `chestMove` (`idx`, `y`): un cofre bajó porque se rompió el piso donde estaba.

- `room` lleva `mapa` (2026-11-29, [[Mapa según los jugadores]]): `{ n, id, nombre, entera, x, z, r, isla }`, el tamaño del mapa de la partida (`null` antes de la primera). Desde 2026-12-23, con menos jugadores trae `isla: { x, z, r }` y el cliente arma esa isla chica con `new World(seed, size, isla)` ([[world.js]]); `r` es el radio del primer círculo de la tormenta.
- `room` lleva `botsMax` (el tope de bots del servidor, `SF_BOTS_MAX`, o `null`; ver [[hosting.js]]) y `bots` (`{ total, dif }`) y cada jugador de la lista puede traer `bot: true`. Los bots mandan su estado con el mismo `state` que los jugadores (lo arma el servidor, ver [[Bots]]).
- `matchEnd` puede traer `botsVivos`: la partida terminó porque no quedaba ninguna persona viva.

- Tiros e inventario (2026-12-22): `shoot` lleva `n` (número de tiro) y cada impacto `{ pid, n, nh }` (perdigones y cuántos a la cabeza). `inv` lleva `nt` (el último tiro que contó el servidor): el cliente descuenta los que siguen en viaje. `sel` (`slot`): cambió lo que tiene en la mano, corta la recarga y el consumible.
- `corregir` (`p`): el servidor no aceptó el movimiento ([[trampas.js]]), volver a esa posición. `pavos` puede traer `tope: true` (llegó al máximo del día). `lleno`: no se agarró porque el inventario está lleno y tiene el pico en la mano. `death` puede traer `cause: 'salio'` (se desconectó).

## Carteles del HUD (2026-12-23)

- `hitConfirm` puede llevar `roto: true` (ese golpe le rompió el escudo) y `mato: true` (lo eliminó).
- `death` lleva `puesto`, `total` (jugadores al empezar), `danio` y `seg` (daño hecho y segundos que aguantó el eliminado) y, si lo eliminó otro, `dist` (m), `porHp` y `porEscudo` (cómo quedó el que lo eliminó), `head: true` si fue a la cabeza y `rareza` del arma.
- `matchEnd` lleva `tabla` (`[{ id, name, puesto, kills, danio, tiros, aciertos, seg }]`, ordenada por puesto) y `vuelveMs`. Los usa [[hud.js]].
- Balas y cohetes que viajan (2026-12-22): con el francotirador y el lanzacohetes `shoot` lleva `v` (velocidad) y los demás la reciben en `shot`. Cuando la bala pega, el que tiró manda `impacto` `{ n, at, h }` (`h`: `{ pid, nh }`, `{ key }`, `{ pz }`, `{ auto }` o nada). Vale una vez por tiro y solo si el tiempo de viaje cierra. Después de `sel` a un arma, el servidor no acepta tiros hasta el 70 % de su `saca`. Ver [[Armas y disparo]].
- Equipos (2026-12-23, [[Equipos y derribado]]). El cliente manda en la sala `modo` (`modo`, solo el anfitrión) y `equipo` (`eq`: a cuál se pasa), y en la partida `levantar` (`id`) y `levantarNo`. El servidor manda a todos `derribo` (`id`, `by`, `cause`, y `head`, `rareza` y `dist` si van), `levantando` (`id`, `by` o `null` si se cortó, `dura`) y `levantado` (`id`, `by`); y solo a los compañeros `equipo` (`l`: `[[id, vida, escudo, derribado]]`).
- Con equipos, `room` lleva `modo` y cada jugador `eq` y `caido`; `inv` lleva `caido: true` en el piso; `hitConfirm` puede llevar `cayo` (lo derribó) y `enPiso`; `death` lleva `sigue` (cuántos quedan vivos en su equipo) en vez de `puesto` y `total`, que llegan después con `equipoFuera` (`ids`, `puesto`, `total`); `matchEnd` lleva `ganan` (los del equipo ganador) y la `tabla` lleva `eq`. Para volver a la partida: `death` lleva `vuelve` (a qué hora del servidor), `vuelve` (`id`, `en`) avisa a su equipo si cambia, y `reaparece` (`id`, `p`, `players`) avisa a todos que volvió.
- Granadas (2026-12-23, [[Granadas]]): el cliente manda `lanzar` (`slot`, `from`, `v`). El servidor contesta a todos `granada` (`id`, `by`, `c`, `from`, `v`) y, al explotar, `boom` o `impulso` (`at`, `g`: qué granada). Al que vuela le llega `empujon`.
- Suministros (2026-12-23, [[Suministros]]): `suministro` (`s`: `id`, `x`, `z`, `y0`, `t0`, `v`, `piso`, `globo`, `ab`; `nuevo` si recién aparece; `pum` si le rompieron el globo). El cliente manda `sumStart` y `sum` (`id`) para abrirlo, y `shoot` puede llevar hits `{ sum, n }`. El snapshot los trae en `suministros`.
- Puestos (2026-12-24, [[Canjeadoras y bancos de mejoras]]): el cliente manda `puestoStart` y `puesto` (`id`: su lugar en `world.puestos`; `slot`: lo que tiene en la mano), con el tiempo de tecla apretada en el medio. El servidor contesta al que lo usó con `inv` (`picked` si canjeó, o `lleno`) y a todos `puesto` (`id`, `por`, y `o` = la oferta nueva o `arma` = cómo quedó la mejorada). El snapshot trae las ofertas en `puestos`.
- Construcción (2026-12-23): `build` lleva `n` (número de pedido). Si la pieza no va, el servidor contesta `buildNo` `{ n }` solo al que la pidió. Si una edición no va, contesta `structEdit` con cómo está la pieza. Ver [[Construcción]].

## Muchos jugadores (2026-12-23)

Ver [[Muchos jugadores a la vez]].

- `create`, `join` y `volver` llevan `bin: 1` si el cliente entiende los mensajes binarios. A esos, las posiciones y los `shot` les llegan en binario ([[estados.js]]), con lo que decide [[reparto.js]]: no todos los jugadores en cada mensaje. Sin `bin` sigue llegando `S` en JSON.
- `mira` (`id`): a quién está mirando el que ya murió, para mandarle las posiciones de esa zona.
- `structAdd` a los clientes con `bin` lleva `c`, la pieza resumida (`piezaCorta` / `piezaLarga` de [[construccion.js]]), en vez de `s`.
- `armando`: tocaron Empezar y falta terminar de armar la isla ([[islas.js]]); enseguida llega `matchStart`.
- Por HTTP, `GET /cdn.json` dice de dónde bajar los modelos ([[cdn.js]]).
