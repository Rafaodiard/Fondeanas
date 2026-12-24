# main.js

Volver a [[Inicio]] · [[Arquitectura]]

Archivo: `public/js/main.js`. Es el juego en el cliente; lo carga [[salto-final.html]].

## Qué hace

- Escena Three.js: renderer (con la luz, el cielo y las nubes de [[ambiente.js]]) y cámara en tercera persona (`updateCamera`).
- Red: `connect`, `sendMsg`, `enter` (crear/unirse) y `handle(m)`, que procesa todos los mensajes del servidor. Ver [[Protocolo de red]].
- Interfaz: menú, sala de espera y HUD de [[salto-final.html]] (`showLobby`, `updateSlots` (fotos de [[iconos.js]] en cada lugar y el nombre de lo que tenés en la mano en `#itemMano`), `updateHp`, `feed`, `addChat`, `updateHud`; el minimapa, el mapa grande, la brújula y las marcas los dibuja [[mapaHud.js]], que se crea con `crearMapa` y se llama en cada cuadro con `mapa.update(dt, t, tormenta)`). El nombre se guarda en `localStorage` (`br-name`).
- Física propia del jugador (`updateMe`): a pie la hace `moverPie` de [[movimiento.js]] (correr, sprint, agacharse, salto, trepar, nado); caída libre y paracaídas (física en [[caida.js]] con `fisicaAire`), deslizarse (`intentarDeslizar`, `pendiente`, `fisicaDeslizar`); el movimiento lo resuelve `world.moveBody` de [[world.js]] en pasos chicos con piso, techo y paredes.
- Combate: `tryShoot` (raycasts contra jugadores, estructuras y terreno), `trySwing` (pico), `startReload` (dispersión y retroceso en [[punteria.js]], balas y cohetes que viajan en [[proyectiles.js]]), retícula y mira (`updateCrosshair`), efectos (`explosionFx`, `impactoFx`, `recursoFx`, `autosFx`, `fogatasFx`, `colorSuperficie`, `addDmgNum`); las partículas, estelas, fogonazos e impactos los dibuja [[efectos.js]] (`fx`).
- Estructuras del mapa: `castRay` sabe qué pieza tocó por `userData.triPz` de la malla de choque (y devuelve la normal de la cara, `n`), el pico y los disparos le mandan el id al servidor (el pico con el punto `at` y la normal, para el punto débil), y `pzRota` la saca del mundo y tira pedazos de su color (`fx.romper`). Ver [[Estructuras rompibles]].
- Daño visible y punto débil: los maneja [[golpes.js]] (`golpes`): `trySwing` llama `golpes.golpePico`, `tryShoot` muestra la barra de lo que le pegó, `pzHp`/`structHp`/`debil` le llegan, `golpes.update` corre en cada cuadro y `golpes.reiniciar` en cada partida. `addDmgNum` acepta una clase (`estr`, `crit`). Ver [[Daño visible y punto débil]].
- Construcción: la maneja [[construir.js]] (`cons`): `hacer` le pasa las acciones de construcción, `contexto()` sale de `cons.contexto()`, `cons.update` corre en cada cuadro, `cons.hud` dentro de `updateSlots`, `cons.autoMaterial` en cada `inv`, y `structAdd`/`structDel` (con `caidas`)/`structHp`/`structEdit` van a [[world.js]]. Prende `renderer.localClippingEnabled` para el relleno de las piezas que se levantan. Ya no hay ayuda de controles en pantalla. Ver [[Construcción]].
- Otros jugadores (`updateOthers`), loot del piso y cofres (`updateItems` llama a `animarLoot` de [[loot.js]] con el `world`, para que el salto desde el cofre no pase techos ni pisos), bus (`updateBus`), tormenta (`updateStorm` devuelve dónde está y el texto de `#stormInfo`; la pared, la bruma y el aviso son de [[efectos.js]]), espectador (`startSpectating`).
- Entrada: todas las teclas pasan por [[controles.js]] (`pulsar` → `accionesDe` → `hacer`), y las opciones (sensibilidad, FOV, calidad, volumen, color de mira, FPS…) se aplican con `aplicarOpciones` (la calidad gráfica la maneja [[calidad.js]]: `calidad.aplicar()`). Esc abre [[configuracion.js]]. Ver [[Configuración y controles]].
- Bucle principal: `frame()` (también cuenta los FPS). Antes de dibujar llama `actualizarDetalle` de [[detalle.js]] con `raicesDetalle()` (cofres, loot, otros jugadores, el propio, autos y bus): cada malla usa el nivel de detalle que no cambia nada en pantalla.
- Rendimiento (2026-11-28): los rayos de `castRay` (disparo, pico, `mirarPico` en cada cuadro) y del brazo de la cámara van acelerados con BVH ([[rayos.js]]: `acelerarRayos(world.solidMeshes)` después de `world.build`); `updateCamera` y `updateMe` reusan vectores en vez de crear nuevos en cada cuadro. Los niveles de detalle se preparan de a poco mientras se está en el menú (`precalcularDeAPoco`). Para las pruebas, `__game.detalle` (`stats`, `DETALLE`, `actualizar`, `sin`). Ver [[Rendimiento]].

## Constantes de movimiento

A pie: `MOV`, `ENERGIA` y `TREPAR` de [[movimiento.js]] (`SWIM_Y = MOV.AGUA`). `PICKUP_RANGE = 3`. Las de la caída, el paracaídas y el deslizamiento están en [[caida.js]].

## Caída, paracaídas y deslizarse

- `onSpace`: salta del bus, abre el paracaídas en la caída, lo cierra si `puedeCerrar` (arriba de 80 m y sin bloquear) o salta (y corta el deslizamiento conservando la velocidad).
- `alturaSuelo()`: altura sobre el terreno, un techo o el agua; manda la apertura automática y el cartel de altura.
- Cámara: en caída libre a 7,5 m; con el paracaídas a 9 m y más alta para que entre la vela; deslizándose baja a 1,18 m y agachado a 1,2. Las copas y troncos pegados a la cámara se vuelven transparentes (`Bosque.despejar` de [[vegetacion.js]]). `tomarMouse` captura el mouse sin aceleración (opción `mouseCrudo`; si el navegador no puede, como siempre). El campo de visión se abre más en picada y un poco en sprint.
- Cartel del centro: altura y qué hace la tecla de saltar (abrir / cerrar el paracaídas).
- El mensaje `state` manda `r` con hacia dónde mira el cuerpo (al deslizarse, hacia donde va) y `x` con `paramsRed`. Los demás jugadores lo leen con `leerParams` y lo pasan a `animateCharacter`.
- En partida, `beforeunload` pide confirmación (Ctrl+W cierra la pestaña y Ctrl es la tecla de deslizarse).

Ver [[Bus, caída y paracaídas]] y [[Deslizarse]].

## Usa

[[world.js]] · [[caida.js]] · [[assets.js]] · [[models.js]] · [[items.js]] · [[audio.js]] · [[rig.js]] (`setRigEnv`) · [[iconos.js]] (`prepararIconos`, `iconoDe`, `iconoPico`) · [[loot.js]] (`luzLoot`, `animarLoot`, `createChest`, `abrirCofre`) · [[controles.js]] · [[configuracion.js]] · [[construir.js]]

Al arrancar completa `MODEL.clone` de [[world.js]] con la función de [[assets.js]].

## Autos (2026-11-26)

Los autos van en [[manejar.js]] (`crearManejo`). [[main.js]] le pasa los mensajes `auto*`, `bocina` y lo llama en cada cuadro (`autos.update`); el estado `auto` del jugador (sentado) cuenta como en partida (`PLAYING`) y manda `state` igual que a pie. Lo que se agregó acá: contexto `vehiculo` en `contexto()`, `case` de `bajarAuto` / `cambiarAsiento` / `bocina` en `hacer()`, el auto en `findInteract` (*E Manejar* o *Subir al auto*), los autos en `castRay` (disparos y pico: hits `{ auto }`), `updateOthers` sienta a los demás con `autos.sentarOtro`, la cámara del auto en `updateCamera` (atrás, más lejos y con más ángulo de visión cuanto más rápido), el mensaje `empujon` (atropellado), la causa de muerte `auto`, los autos en el minimapa y el HUD del auto. Ver [[Autos]].

## Bots (2026-11-26)

- `enter(type, conBots)`: al crear una sala guarda en `alCrear` los bots de Configuración; al llegar `welcome` manda `bots` y, con *Jugar* (`#btnBots`), también `start`.
- `cambiarBots` (los `<select>` de la sala `#botsTotal` y `#botsDif`): guarda las opciones con `fijarOpcion` y manda `bots`. `resumenMenuBots` escribe debajo de *Jugar* el total. En el menú se eligen con `#mBotsTotal` y `#mBotsDif`, que guardan las mismas opciones.
- `showLobby`: lista solo a las personas (cuadrado con su color y su inicial, etiquetas *Anfitrión* y *Vos*), agrega "+ N bots" con la dificultad y los lugares libres, escribe la cuenta en `#salaCuenta` y el tamaño del mapa en `#salaMapa` (`tamanoMapa` de [[zonaJuego.js]] con personas + bots; en el bus el cartel dice para cuántos jugadores es), muestra los selectores solo al anfitrión y el botón dice "Empezar con N bots". Desde el 2026-11-28 también le pasa los de la sala a `salaEnVitrina` de [[menu.js]] para verlos en 3D en el fondo. Tocar el código (`#roomCode`) lo copia y le pone la clase `copiado` 1,4 s (cartel *¡Copiado!*).
- `onMatchEnd`: con `botsVivos` muestra "Quedaban N bots en pie".
- Los bots llegan en `room.players` (con `bot: true`) y se dibujan y animan como cualquier otro jugador (`others`). Ver [[Bots]].

## Mapa y marcas (2026-11-26)

[[mapaHud.js]] (`crearMapa`) reemplazó a `drawMinimap` y `minimapBase`. [[main.js]] le pasa `castRay` (para marcar donde apunta la cámara), `alAbrir` / `alCerrar` (soltar y volver a capturar el mouse) y el texto de la tormenta. Llamadas: `mapa.preparar(world)` en `ensureWorld`, `mapa.reiniciar(snap.marcas)` en `setupMatch`, `mapa.mensaje(m)` para `marca`, `mapa.quitar(id)` en `onDeath` y `left`, `mapa.cerrar()` en `showLobby`, `case 'mapa'` y `case 'marcar'` en `hacer()`, Esc cierra el mapa antes de abrir la configuración y *Hacé clic para jugar* no aparece con el mapa abierto. Ver [[Mapa y marcas]].

## Cuentas y skins (2026-11-26)

- Después de cargar los modelos llama `iniciarMenu()` de [[menu.js]]. Manda `token` en `create`/`join`, y pasa `welcome.cuenta`, `cuenta` y `pavos` al menú.
- `setRoom` crea a cada jugador con sus skins (`createCharacter(p.color, p.sk)`) y lo vuelve a vestir si cambió `sk` en la sala (`vestirPersonaje`). El propio sale con `me.sk` en `setupMatch`.
- `frame` avanza el tiempo de los efectos de las skins (`avanzarAspecto`, [[aspecto.js]]).
- *Cambiar skins* en la sala abre el menú arriba (`abrirSobreSala`); `showLobby` no lo esconde mientras está abierto.

## Efectos visuales (2026-11-29)

[[efectos.js]] (`crearEfectos`, guardado en `fx`) reemplazó al cilindro de la tormenta (`stormMesh`), a `addTracer` (líneas nuevas en cada tiro) y a las chispas y explosiones hechas con mallas sueltas. Llamadas: `fx.update(dt, …)` y `fx.aplicarCamara(camera)` en `frame` (antes y después de `updateCamera`), `fx.reiniciar()` en `showLobby` y `setupMatch`, `fx.fogonazo` / `fx.estela` / `fx.impacto` en `tryShoot` y en `case 'shot'`, `fx.golpeJugador` en `hitConfirm`, `fx.danioTormenta` / `fx.danioDesde` / `fx.curar` en `onInventory`, `fx.construir` en `structAdd`, `fx.romper` en `structDel` y `pzRota`, `fx.recoger` en `removeItem`, `fx.eliminado` en `onDeath`, `fx.aterrizar` en `updateMe` y `fx.humoCohete` en [[proyectiles.js]]. `window.__game` suma `fx` y `stormAt()` para las pruebas. Desde el 2026-12-23 `sparks`, `escombros` y `updateEffects` ya no existen: todo sale por `fx` (tabla en [[estallidos.js]]), y `castRay` devuelve también `fija` (la pieza que no se rompe) y `hoja` (una puerta) para saber qué efecto va y si queda el agujero.

## Bailes (2026-11-28)

- `ruleta` ([[ruletaBailes.js]]): `apretarBailar` (B) corta el baile si estabas bailando o empieza a contar; `actualizarBailes` (cada cuadro) abre la ruleta si B sigue apretada más de `TOQUE_BAILE` (220 ms); `soltarBailar` baila lo elegido o, si fue un toque corto, el último (`ultimoBaile`) o el primero de la ruleta. Con la ruleta abierta el mouse va a `ruleta.mover` (la cámara no gira) y en `hacer()` solo cuenta el clic, que baila el elegido. `soltarEntradas` la cierra.
- `me.dance` es el id del baile (o `false`) y `me.danceDesde` cuándo empezó; `animateCharacter` recibe `clipBaile(me.dance)`. `state` manda `b: me.dance || false`.
- Los demás: `o.dance` sale de `m.b` (`true` = `paso_basico`) y `o.danceDesde` cambia cuando cambia el baile.
- Música (`actualizarBailes`, [[musica.js]]): la de tu baile (clave `juego:yo:<inicio>`) o, si no bailás, la del que baila más cerca hasta `OIDO_BAILE` (30 m), más baja con la distancia (clave `juego:<id>:<inicio>`). Afuera de la partida corta las claves `juego:`. Ver [[Bailes]].

## Cofres y recogida (2026-11-29)

- `doInteract` con un cofre llama a `empezarCofre` (manda `chestStart`); `updateCofre` (en cada cuadro, con el reloj real) cancela con `chestCancel` si se suelta `interactuar` (`activa`), te alejás más de `PICKUP_RANGE`, dejás el piso o el cofre se abrió, y al llegar a `CHEST_HOLD` manda `chest`. `cofrePedido` no vuelve a ofrecer ese cofre 1,5 s mientras llega `chestOpen`. `updatePrompt` muestra "Mantené para abrir el cofre" y, mientras se mantiene, "Abriendo cofre…" con la barra `.carga` de [[salto-final.html]] / `style.css`.
- `findInteract` ya no ofrece munición ni materiales (`seRecogeSolo`): los agarra solos el servidor. El `inv` con `auto` suma un aviso por cada cosa agarrada.
- `window.__game.abriendo` (para las pruebas de [[Pruebas del loot]]).

## Calidad y recorte (2026-12-01)

Ver [[calidad.js]] y [[Compus flojas]].

- Al arrancar: `detectarEquipo()` y el nivel de arranque deciden el suavizado de bordes (solo en media y alta) y el dibujante pide la placa buena (`powerPreference: 'high-performance'`). `crearCalidad(...)` se arma después de los efectos; `avisoSinPlaca` muestra `#avisoPlaca` (una vez por sesión) si el navegador dibuja sin placa de video.
- En cada cuadro: `calidad.medir(rawDt, enPartida)` (si cambia de nivel, `resize()`), y antes de dibujar `calidad.recortar(world, gruposRecorte)` y `calidad.antesDeDibujar`. `gruposRecorte`: cofres (no propios: el recorte los vuelve a prender), loot (alto = haz del arma), autos y los otros jugadores. Con el menú principal abierto (fondo opaco) no se dibuja el juego.
- Jugadores: `o.vis` = está en el juego; `mesh.visible` además puede apagarlo el recorte. Disparos (`castRay`), música de bailes, espectar y marcas usan `o.vis`. A un jugador recortado a más de 15 m no se le llama `animateCharacter` (se llama `rigSaltear`, para que sus tiros y recargas no aparezcan atrasados).
- Los demás jugadores se animan a menos cuadros por segundo de lejos: todos hasta 30 m, 32 hasta 70 m, 16 hasta 140 m y 9 más allá (`o.animDt`). `vx` y `vz` salen de cómo se mueven y `pitch` y `k` de su `state`.
- El contador de FPS dice también el nivel (`45 FPS · Media`). `mapa.update(..., NIVELES[nivel].miniHz)` redibuja el minimapa menos seguido en las calidades bajas.
- `window.__game.calidad()` y `fijarOpcion` para las pruebas.

## Sonido (2026-12-22)

`crearSonidoJuego` ([[sonidoJuego.js]]) se llama en cada cuadro después del HUD (`sonido.update`) y se reinicia al volver a la sala y al empezar una partida. Los sonidos de los mensajes de red (`shot`, `swing`, `hitConfirm`, `chestOpen`, `structAdd`, `structDel`, `pzRota`, muertes y fin de partida) salen desde acá con su posición.

## HUD (2026-12-23)

Lo que se ve en la pantalla de la partida lo dibuja [[hud.js]] (`hud`). `updateSlots`, `updateHp`, `showCenter`, `feed` y `addDmgNum` siguen existiendo acá pero solo lo llaman; `updateHud` arma los datos y `hud.update` corre después en cada cuadro. `updatePrompt` arma la tarjeta de interacción.

## Carga y salida de la sala (2026-12-23)

- Pantalla de carga (`#carga`): la barra avanza con los modelos y muestra consejos; se esconde cuando el menú está listo. Un script sin módulos de [[salto-final.html]] avisa si la carga falla.
- `salirDeSala()` (`#btnSalirSala`) cierra la conexión y vuelve al menú sin recargar. `#btnSalirPartida`, en la pausa, sí recarga la página para soltar toda la partida.
- `addChat(html, enSala)` escribe también en `#salaChat`; el chat de la sala usa el mismo mensaje `chat` que el de la partida.
- `#btnEnlace` y los lugares libres copian el enlace con `?sala=CODIGO`.

## Música de fondo (2026-12-23)

`musicaFondo` ([[musicaFondo.js]]): `momento()` mira `room.phase`, `me.state` y `vivosAhora` (lo cuenta `updateHud`). `pelea()` se llama al disparar, al pegar, al recibir daño que no es de la tormenta y con tiros a menos de 70 m.

## Mirar a otro y final (2026-12-23)

Con la cámara a menos de 0,9 m (contra una pared) el jugador que se mira después de morir se oculta, igual que el propio, para no verlo por dentro. Mientras se juega no se ve el nombre de los rivales sobre la cabeza (delataba dónde estaban), solo el de los compañeros; mirando después de morir, sí (2026-12-24). Al terminar la partida se esconden los nombres sobre las cabezas, que tapaban el resultado.

## Granadas y suministros (2026-12-23)

- `usarGranada(it)`: apunta mientras el botón está apretado, tira al soltar y cancela con el otro botón ([[granadas.js]]).
- Abrir un cofre y abrir un suministro usan el mismo `abriendo` (`idx` o `sum`, y `dura`). `castRay` devuelve `sum` si el tiro le pega al globo de una caja ([[suministros.js]]).

## Equipos (2026-12-23)

- `equipo` ([[equipoJuego.js]]) recibe `derribo`, `levantando`, `levantado` y `equipo`. `onDerribo` avisa quién cayó; `alPiso` corta todo lo que se estaba haciendo. Con `me.caido`, `hacer` solo deja mapa, marcar y chat.
- `findInteract` ofrece levantar a un compañero antes que cualquier otra cosa. Mientras se levanta, cualquier otra acción lo corta.
- `o.aliado` y `o.caido` en cada uno de los demás. `startSpectating` mira a los compañeros mientras quede alguno.
- En la sala: `mostrarModo` (solos, dúos, escuadrones) y `listaEquipos` (la lista agrupada, con el botón para pasarse).

## Lo que hace cada uno, eliminados y festejo (2026-12-23)

- `estadoBits()` manda en `k` si está usando un consumible, editando, abriendo un cofre, en el aire, nadando, agachado o trepando ([[Protocolo de red]]); `updateOthers` se lo pasa a `animateCharacter`. Construyendo o editando se lleva el plano (`setHeld(mesh, 'plano')`; por la red va `h: [null]`).
- `piezaPuesta` y `inv` con `picked` disparan los gestos `colocar` y `agarrar`.
- `onDeath` empieza la eliminación con [[eliminacion.js]] (`eliminaciones`) para el lado contrario al que la hizo. Si el eliminado es uno, la cámara se queda 1,9 s con él (`mirarDespues`) y después pasa a mirar a quien lo eliminó.
- `onMatchEnd` guarda en `ganadores` a los que ganaron (todo el equipo): festejan con `victoria`. Si ganaste vos, `festejar` te baja al piso y la cámara gira hasta quedar adelante; el cartel del final va arriba para que se vea (`#fin.gane` en `public/hud.css`).
