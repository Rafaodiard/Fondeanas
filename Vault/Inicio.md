# Fortnine · Inicio

> Hasta el 2026-12-23 el juego se llamaba Salto Final. La dirección `/salto-final` y los nombres internos no cambiaron: ver [[Nombre del juego]].

Battle royale 3D para navegador con cuentas, pavos y 95 skins, 11 de ellas bailes con su música ([[Cuentas, tienda y skins (sistema)]], [[Bailes]]): isla fija con 10 pueblos ([[Mapa de la isla]]), autos que se manejan ([[Autos]]), bots que completan la sala ([[Bots]]), bus volador, caída libre con planeo y picada, paracaídas que se abre y se cierra, deslizarse, tormenta que se achica y salas privadas a las que se entra con un código de 5 letras.

- Repo: https://github.com/Rafaodiard/Fondeanas
- Stack: Node (`server.js` con `ws`) + Three.js 0.170 como ES modules sin bundler. `npm start` levanta todo en el puerto 3000 (`PORT` lo cambia).
- Desde el 2026-12-02 la página principal es la [[Portada de juegos]] (lista de juegos) y Fortnine está en `/salto-final` (rama `claude/project-thread-0khy5m`).
- Vault actualizado con la optimización para compus flojas (rama `claude/project-thread-bceccq`, 2026-12-01, ver [[calidad.js]] y [[Rendimiento]]), la tienda pirata (rama `claude/project-thread-wqlje4`, 2026-11-29, ver [[Tienda pirata]]), el mapa que se agranda o se achica según cuántos juegan (rama `claude/project-thread-jbe1c0`, 2026-11-29; desde 2026-12-23 la isla es físicamente más chica, ver [[Mapa según los jugadores]]), los bailes de la tienda (rama `claude/project-thread-kwn98o`, 2026-11-28, ver [[Bailes]]), los efectos visuales y la tormenta que se nota (rama `claude/project-thread-92r3dm`, 2026-11-29, ver [[efectos.js]]), la optimización del juego (rama `claude/project-thread-gyw9g2`, 2026-11-28, ver [[Rendimiento]]), las cuentas, la tienda y las skins (rama `claude/project-thread-aj77ft`, 2026-11-26), el hosting en Render gratis (rama `claude/project-thread-f5a861`, 2026-11-26, ver [[Jugar online]]), el mapa abrible, el minimapa con zoom, la brújula y las marcas (rama `claude/project-thread-gkrms5`, 2026-11-26), las fotos de las armas en la barra de items (rama `claude/project-thread-re7eeo`, 2026-11-26), los bots (rama `claude/project-thread-jzsanm`, 2026-11-26), el daño visible y el punto débil del pico (rama `claude/project-thread-rrpo2j`, 2026-11-26), los autos manejables, además de la construcción estilo battle royale, el cofre y los objetos del piso modelados, y la caída libre, el paracaídas y deslizarse. El grafo de graphify no se regeneró en esta tanda (ver [[Graphify de la PC de Rafael]]).

## Cómo está armado

- [[Arquitectura]]: quién decide qué (cliente vs. servidor) y cómo se conectan las piezas.
- [[Protocolo de red]]: los mensajes WebSocket entre cliente y servidor.
- [[Grafo del código]]: el grafo de graphify y cómo regenerarlo.

## Módulos (código)

| Nota | Archivo | Qué hace |
|---|---|---|
| [[server.js]] | `server.js` | HTTP estático + WebSocket, salas, loot, daño, tormenta, ganador |
| [[main.js]] | `public/js/main.js` | El juego en el cliente: cámara, física, disparo, HUD, red |
| [[world.js]] | `public/js/world.js` | Arma la isla (terreno, pueblos, rutas, río, árboles, rocas, cofres, agua) y la física del jugador contra el mapa |
| [[planos.js]] · [[planosDetalle.js]] | `public/js/planos.js` | Planos de todas las estructuras: geometría y colisiones de la misma lista de piezas |
| [[isla.js]] | `public/js/isla.js` | Diseño de la isla: pueblos, rutas, río, teleférico y lugares sueltos |
| [[colision.js]] | `public/js/colision.js` | Sólidos del mapa en grilla espacial: piso, techo y paredes |
| [[ambiente.js]] | `public/js/ambiente.js` | Luz, cielo, nubes y tono de la imagen (juego y visor del mapa) |
| [[terreno.js]] | `public/js/terreno.js` | Materiales del terreno, las calles y el agua |
| [[vegetacion.js]] | `public/js/vegetacion.js` | Árboles de nueve especies, arbustos, cactus y rocas |
| [[pasto.js]] | `public/js/pasto.js` | Pasto, flores y juncos alrededor de la cámara |
| [[mallas.js]] | `public/js/mallas.js` | Junta los planos en pocas mallas y les da texturas procedurales |
| [[items.js]] | `public/js/items.js` | Armas, rarezas, munición, consumibles, materiales, construcciones (compartido) |
| [[assets.js]] | `public/js/assets.js` | Carga de los GLB y clonado con tintes |
| [[models.js]] | `public/js/models.js` | Personajes, bus y armas (GLB o primitivas de respaldo) |
| [[loot.js]] | `public/js/loot.js` | Objetos del piso y cofres en el juego, con sus efectos y animaciones |
| [[lugarLoot.js]] | `public/js/lugarLoot.js` | Dónde cae el loot sin atravesar paredes (compartido) |
| [[iconos.js]] | `public/js/iconos.js` | Fotos de las armas y objetos para la barra de items, sacadas de sus modelos 3D |
| [[rig.js]] | `public/js/rig.js` | Esqueleto y animaciones del personaje por capas, paracaídas colgado de los hombros |
| [[eliminacion.js]] | `public/js/eliminacion.js` | El eliminado cae, llega el dron y se lo lleva deshecho en puntitos |
| [[fundirAcc.js]] | `public/js/fundirAcc.js` | Accesorios de un personaje en una sola malla |
| [[colgantes.js]] | `public/js/colgantes.js` | Capas, colas y alas que se mueven solas |
| [[cuerpoVivo.js]] | `public/js/cuerpoVivo.js` | Capas por código sobre los clips: dirección de las piernas, ladeo, caída, golpes |
| [[interpolar.js]] | `public/js/interpolar.js` | Movimiento parejo de los demás jugadores con cualquier conexión |
| [[movimiento.js]] | `public/js/movimiento.js` | Moverse a pie: sprint con energía, agacharse, saltar, trepar, daño por caída |
| [[caida.js]] | `public/js/caida.js` | Física de la caída libre (planeo / picada), el paracaídas y deslizarse |
| [[audio.js]] | `public/js/audio.js` | Motor de sonido: canales de volumen, posición, distancia, tope de voces y `sfx` |
| [[sonidos.js]] | `public/js/sonidos.js` | Banco de sonidos hechos por código, calculados una vez |
| [[sonidoJuego.js]] | `public/js/sonidoJuego.js` | Pasos, recarga por etapas, bus, cofres y ambiente de la partida |
| [[sonidoMenu.js]] | `public/js/sonidoMenu.js` | Sonido de los botones del menú, la sala y la configuración |
| [[controles.js]] | `public/js/controles.js` | Registro central de teclas (acciones con contexto) y opciones del juego, guardados en `localStorage` |
| [[construccion.js]] | `public/js/construccion.js` | Reglas de la construcción: ediciones, superficies, choques, apoyo, derrumbes y vida (compartido) |
| [[construccion3d.js]] | `public/js/construccion3d.js` | Mallas de las construcciones, vista previa, grilla de edición y relleno al levantarse |
| [[construir.js]] | `public/js/construir.js` | La construcción en el juego: modo construcción, colocar, editar, material automático y su HUD |
| [[configuracion.js]] | `public/js/configuracion.js` | Panel de configuración: Juego, Video, Sonido y Controles |
| [[autos.js]] | `public/js/autos.js` | Autos: medidas, asientos, física de manejo, choques y estado de red (compartido) |
| [[mapaHud.js]] | `public/js/mapaHud.js` | Minimapa que sigue al jugador, mapa grande (M), brújula y marcas en el mapa y en el mundo |
| [[efectos.js]] | `public/js/efectos.js` | Junta los efectos visuales: estelas de balas, indicadores en pantalla y cómo se ve y se siente la tormenta |
| [[particulas.js]] | `public/js/particulas.js` | Motor de partículas que se calculan en la placa de video |
| [[estallidos.js]] | `public/js/estallidos.js` | Catálogo de efectos sueltos de Fortnine: tiros, impactos, explosiones, loot, autos |
| [[escombros.js]] | `public/js/escombros.js` | Pedazos 3D y vainas que rebotan |
| [[cajasDibujo.js]] | `public/js/cajasDibujo.js` | Dibujo SVG de cada caja |
| [[pausa.js]] | `public/js/pausa.js` | "Hacé clic para jugar" y la pausa de la partida |
| [[hud.js]] | `public/js/hud.js` | HUD de la partida: vida, inventario, munición, golpes, avisos, eliminado y pantalla final |
| [[golpes.js]] | `public/js/golpes.js` | Grietas de lo dañado, barra de vida de lo que golpeás o mirás y punto débil del pico |
| [[manejar.js]] | `public/js/manejar.js` | Los autos en el juego: manejar, autos de los demás, subir y bajar, gente sentada, HUD y sonidos |
| [[opcionesBots.js]] | `public/js/opcionesBots.js` | Totales y dificultades de los bots (compartido) |
| [[bots.js]] | `servidor/bots.js` | Los bots: salto, caída, loot, pelea, construcción, curación y tormenta (solo servidor) |
| [[estados.js]] | `public/js/estados.js` | Posiciones y tiros en binario (compartido) |
| [[reparto.js]] | `servidor/reparto.js` | Qué posiciones recibe cada uno y cada cuánto (solo servidor) |
| [[islas.js]] | `servidor/islas.js` | Arma las islas chicas de a poco, sin frenar a las demás salas (solo servidor) |
| [[cdn.js]] | `servidor/cdn.js`, `public/juegos/comun/cdn.js` | Modelos y sonidos desde jsDelivr para no gastar los datos de Render |
| [[hosting.js]] | `servidor/hosting.js` | Qué página sirve cada dirección (portada y juegos), archivos con ETag y gzip, `/salud`, latido de los WebSocket y tope de bots para el hosting (solo servidor) |
| [[Salas de los juegos]] | `servidor/juegos/salas.js`, `servidor/juegos/indice.js`, `public/juegos/comun/red.js` | Salas por código y conexión para los juegos de la portada que no son el battle royale |
| [[punteria.js]] | `public/js/punteria.js` | Dispersión, retroceso, cadencia y cambio de arma |
| [[proyectiles.js]] | `public/js/proyectiles.js` | Balas y cohetes que viajan |
| [[lanzables.js]] | `public/js/lanzables.js` | Cómo vuela y rebota una granada (compartido) |
| [[granadas.js]] | `public/js/granadas.js` | El arco para apuntar y las granadas en pantalla |
| [[granadas.js (servidor)]] | `servidor/granadas.js` | Tirar, explotar y empujar (solo servidor) |
| [[suministros.js]] | `public/js/suministros.js`, `suministros3d.js`, `servidor/suministros.js` | Cajas que caen en globo |
| [[puestos.js]] | `public/js/puestos.js`, `planosPuestos.js`, `puestos3d.js`, `servidor/puestos.js` | Canjeadoras y bancos de mejoras de los pueblos |
| [[equipos.js]] | `public/js/equipos.js` | Solos, dúos y escuadrones, y las reglas del derribado (compartido) |
| [[equipos.js (servidor)]] | `servidor/equipos.js` | Compañeros, derribar, levantar y puestos por equipo (solo servidor) |
| [[equipoJuego.js]] | `public/js/equipoJuego.js` | Compañeros en pantalla, cartel de derribado y levantar |
| [[puertas.js]] | `public/js/puertas.js`, `public/js/puertas3d.js` | Puertas que se abren y se cierran: reglas (compartido) y dibujo |
| [[pinchos.js]] | `public/js/pinchos.js`, `servidor/pinchos.js`, `public/js/pinchos3d.js` | Trampas de pinchos y trampolines: reglas, servidor y dibujo |
| [[validar.js]] | `servidor/validar.js` | Valida lo que mandan los clientes y pone los límites (cadencia, mensajes, movimiento) |
| [[desafios.js]] | `public/js/desafios.js`, `servidor/desafios.js` | Desafíos del día: catálogo, sorteo, cuenta y premios |
| [[trampas.js]] | `servidor/trampas.js` | Revisa que moverse, tirar y manejar sea posible (solo servidor) |
| [[nombres.js]] | `servidor/nombres.js` | Limpia los nombres y frena las malas palabras |
| [[navegacion.js]] | `servidor/navegacion.js` | Grillas de lugares pisables y rutas para que los bots caminen por el mapa (solo servidor) |
| [[skins.js]] | `public/js/skins.js` | Catálogo de las 95 skins (84 cosméticas y 11 bailes), rarezas y precios (compartido) |
| [[tienda.js]] | `public/js/tienda.js` | Reglas de la economía: tienda diaria, reroll, cajas, apuestas, premios (compartido) |
| [[aspecto.js]] | `public/js/aspecto.js` | Cómo se ve cada skin: cuerpo por piezas, prendas, shader de colores, patrones y efectos, accesorios colgados de los huesos |
| [[piezas.js]] | `public/js/piezas.js` | Tabla de piezas del personaje: qué pinta cada color y qué esconde cada prenda |
| [[vitrina.js]] | `public/js/vitrina.js` | El personaje del menú y las fotos de las tarjetas de skins |
| [[pirata.js]] | `public/js/pirata.js` | Animaciones de la tienda pirata: medalla, cartel en la partida, pantalla de reclamar |
| [[menu.js]] | `public/js/menu.js` | Menú con cuentas: entrar, tienda, casillero, cajas, apuestas y admin |
| [[musicaFondo.js]] | `public/js/musicaFondo.js` | Música de fondo: menú y sala, bus y últimos en pie |
| [[musica.js]] | `public/js/musica.js` | Música de cada baile sintetizada con WebAudio, al tempo de su animación |
| [[ruletaBailes.js]] | `public/js/ruletaBailes.js` | Ruleta de bailes de la partida (mantener B, elegir con el mouse) |
| [[cuentas.js]] | `servidor/cuentas.js` | Cuentas, pavos, skins, tienda, cajas, apuestas y admin (solo servidor) |
| [[api.js]] | `servidor/api.js` | API HTTP `/api/*` del menú (solo servidor) |
| [[Cuenta única y amigos]] | `public/cuenta/`, `servidor/amigos.js` | La sesión, el botón de cuenta y los amigos, iguales en todos los juegos |
| [[almacenPg.js]] | `servidor/almacenPg.js` | Guardar las cuentas en Postgres si hay `DATABASE_URL` (solo servidor) |
| [[detalle.js]] | `public/js/detalle.js` | Detalle según la distancia (LOD) de loot, cofres, autos y personajes, sin que cambie lo que se ve |
| [[derivadas.js]] | `public/js/derivadas.js` | Qué mallas de personaje salen de otra, para no calcular dos veces su detalle |
| [[fusion.js]] | `public/js/fusion.js` | Junta en pocas mallas los autos, el bus y las armas del piso |
| [[lucesLoot.js]] | `public/js/lucesLoot.js` | Luces de los cofres y del loot, todas en dos mallas |
| [[zonaJuego.js]] | `public/js/zonaJuego.js` | Tamaño del mapa según cuántos juegan: qué isla chica toca, bus y fases de la tormenta (compartido) |
| [[rayos.js]] | `public/js/rayos.js` | Rayos rápidos con BVH (pico, disparos, cámara) |
| [[calidad.js]] | `public/js/calidad.js` | Calidad gráfica según la compu, automática según los FPS, y recorte de lo que no se ve |

## Pantallas

- [[Portada de juegos]]: la página principal (`/`) con la lista de juegos (`public/index.html` + `public/portada/`).
- [[Gran Tropezón]]: la carrera de obstáculos, en `/juegos/obstaculos/`.
- [[Kartazo]]: las carreras de karts, en `/juegos/karts/`.
- [[La Última Ficha]]: el casino por noches con la plata compartida, en `/juegos/casino/`.
- [[salto-final.html]]: el juego en `/salto-final`: menú, sala de espera y HUD.
- [[visor.html]]: visor del personaje para revisar animaciones.
- [[mapa.html]]: visor del mapa para recorrer la isla.
- [[loot.html]]: vitrina del loot (cofres, armas por rareza y objetos).
- [[efectos.html]]: vitrina de los efectos visuales.
- [[skins.html]]: vitrina de todas las skins como se ven en el juego.

## Sistemas del juego

- [[Muchos jugadores a la vez]] · [[Mapa de la isla]] · [[Mapa según los jugadores]] · [[Mapa y marcas]] · [[Estructuras rompibles]] · [[Daño visible y punto débil]] · [[Salas y partidas]] · [[Equipos y derribado]] · [[Bus, caída y paracaídas]] · [[Red y cortes de conexión]] · [[Moverse a pie]] · [[Deslizarse]] · [[Tormenta]] · [[Loot y rarezas]] · [[Armas y disparo]] · [[Granadas]] · [[Suministros]] · [[Canjeadoras y bancos de mejoras]] · [[Construcción]] · [[Puertas]] · [[Trampas de pinchos y trampolines]] · [[Autos]] · [[Bots]] · [[Pico y recursos]] · [[Curación y escudo]] · [[Configuración y controles]] · [[Jugar online]] · [[Cuentas, tienda y skins (sistema)]] · [[Cuenta única y amigos]] · [[Tienda pirata]] · [[Rendimiento]] · [[Bailes]]

## Arte y herramientas

- [[Modelos GLB]]: los archivos de `public/models` y quién los usa.
- [[Pipeline del héroe]]: scripts de Blender del personaje (malla, ropa, rig, clips, export).
- [[Pipeline de skins]]: accesorios de las skins (`accesorios.glb` y `skins.glb`) y cómo se ven en el juego.
- [[Pipeline del loot]]: scripts de Blender del cofre y los objetos del piso.
- [[Pipeline de armas]]: scripts de Blender de las armas (modelado, horneado, recargas, export).
- [[Pipeline del bus]]: script de Blender del bus volador (modelado, fotos y export).
- [[Pipeline del auto]]: script de Blender del auto (carrocería paramétrica, ruedas, interior, fotos y export).
- `tools/autos/pruebas.mjs`: pruebas de los autos (ver [[autos.js]]). `tools/autos/embestidas.mjs` y `tools/autos/servidor.mjs`: pruebas de los autos que rompen lo que chocan según la velocidad (física y contra el servidor, ver [[Autos]]).
- `tools/obstaculos/`: pruebas, lámina de modelos y captura de [[Gran Tropezón]].
- `tools/karts/`: pruebas y capturas de [[Kartazo]]; sus modelos salen de `tools/blender/karts/`.
- `tools/casino/`: pruebas y captura de [[La Última Ficha]].
- `tools/bots/pruebas.mjs` y `tools/bots/partida.mjs`: pruebas de los bots y una partida entera solo con bots (ver [[Bots]]).
- `tools/bailes/pruebas.mjs` y `tools/bailes/pruebas_navegador.mjs`: pruebas de los bailes (catálogo, clips, música, ruleta, tienda, red) y en el navegador (ver [[Bailes]]).
- `tools/iconos/pruebas.mjs`: pruebas de las fotos de la barra de items en el navegador (ver [[iconos.js]]).
- `tools/mapaHud/pruebas.mjs`: pruebas del minimapa, el mapa grande y las marcas, en Node, contra el servidor y en el navegador (ver [[mapaHud.js]]).
- `tools/golpes/pruebas.mjs`: pruebas del punto débil y la vida de lo dañado contra el servidor (ver [[Daño visible y punto débil]]).
- [[sf_tools.py]]: herramientas base de modelado por script.
- [[Texturas]]: máscaras de cara y tatuaje hechas con Python.
- `tools/red/interpolar.mjs`, `servidor.mjs`, `juego.mjs` y `otra_partida.mjs`: pruebas de la red, los cortes y dos partidas seguidas (ver [[Red y cortes de conexión]]).
- `tools/movimiento/pruebas.mjs`, `servidor.mjs` y `juego.mjs`: pruebas de moverse a pie y del daño por caída (ver [[movimiento.js]]).
- `tools/granadas/pruebas.mjs` y `navegador.mjs`: pruebas de las granadas, los suministros y las explosiones (ver [[Granadas]]).
- `tools/puestos/pruebas.mjs`: pruebas de las canjeadoras y los bancos de mejoras (ver [[Canjeadoras y bancos de mejoras]]).
- `tools/equipos/pruebas.mjs`, `navegador.mjs`, `volver.mjs` y `volver_navegador.mjs`: pruebas de los equipos, el derribado, levantar y volver a la partida (ver [[Equipos y derribado]]).
- `tools/puertas/pruebas.mjs` y `navegador.mjs`: pruebas de las puertas (ver [[Puertas]]).
- `tools/pinchos/pruebas.mjs`, `navegador.mjs` y `juego.mjs` (con los controles contra trampas prendidos): pruebas de las trampas y los trampolines (ver [[Trampas de pinchos y trampolines]]).
- `tools/partidas/completa.mjs`: una partida de punta a punta con tres navegadores y los controles contra trampas prendidos: dúos, caer, pelear, construir, volver, ganar y empezar otra (2026-12-23).
- `tools/caida/pruebas.mjs`: pruebas de la caída libre, el paracaídas y deslizarse (ver [[caida.js]]).
- `tools/controles/pruebas.mjs`: pruebas del registro de controles y opciones (ver [[controles.js]]).
- `tools/carga/jugadores.mjs`: simula muchos jugadores contra el servidor de verdad con los límites de Render gratis (ver [[Muchos jugadores a la vez]]).
- [[render.yaml]]: el Blueprint de Render (plan gratis) y sus variables. Pruebas: `node tools/hosting/pruebas.mjs` (ver [[hosting.js]]).
- [[Pruebas de construcción]]: piezas editadas, apoyo, derrumbes, vida y que lo que se ve coincida con lo que se pisa.
- [[Pruebas del loot]]: el loot de cofres, jugadores y construcciones nunca atraviesa paredes y queda apoyado; los cofres se abren manteniendo y la munición y los materiales se agarran solos (`tools/loot/recoger.mjs`).
- `tools/rendimiento/escena.mjs`, `tools/rendimiento/detalle.mjs`, `tools/rendimiento/recorte.mjs` y `tools/rendimiento/navegacion.mjs`: cuánto cuesta dibujar (por tipo de objeto con `DESGLOSE=1`), que el detalle según la distancia y el recorte de lo que no se ve no cambien lo que se ve, que la calidad automática baje y suba, y cuánto tardan las grillas de los bots (ver [[Rendimiento]]).
- [[Pruebas del mapa]]: pruebas automáticas de colisiones, escaleras, puertas, alcance del loot, lo que se ve (caras al revés, caras que titilan, pisos falsos) y derrumbes.

## Memoria

[[Memoria/Índice de memoria|Memoria/]] guarda las decisiones y reglas que dio Rafael, con fecha. Leerla antes de trabajar.
