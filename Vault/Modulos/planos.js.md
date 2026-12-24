# planos.js

Volver a [[Inicio]] · lo usa [[world.js]] · diseño en [[Mapa de la isla]] · roturas en [[Estructuras rompibles]]

Archivo: `public/js/planos.js`. Planos de todas las estructuras del mapa. **Una sola lista de piezas da la geometría y las colisiones**, así lo que se ve y lo que se choca coinciden.

## `class Plano`

- Guarda `parts` (lo que se dibuja), `solids` (cajas y rampas), `cyls` (cilindros sólidos), `loot`, `chests`, `lights` y `signs` (carteles).
- Piezas: `box`, `cbox`, `ramp` (sólido inclinado: `up` dice hacia dónde sube), `slope` (placa inclinada solo visual), `cyl`, `tube`, `sphere` (con `grosor` para cáscaras huecas), `arc` (pared curva, sector de anillo), `tri`. `solid` y `solidCyl` agregan sólidos sin parte visible.
- Grupos: todo lo que se agrega lleva un grupo `g`; `grupo(fn, { fija })` junta en una sola pieza rompible lo que agrega `fn` y `conGrupo(g, fn)` suma cosas a un grupo ya hecho. `conTag('esc' | 'veg', fn)` marca escalones y plantas. `vanos` guarda las puertas al nivel del piso y `techos` las aguas de los techos (las usa `nieve()` para apoyar la nieve encima, en el mismo grupo que su agua).
- Armado: `wall` (pared con puertas, ventanas y huecos, marcos y puertas: las hojas se anotan en `P.puertas` y las maneja [[puertas.js]]; las ventanas con `glass` llevan vidrio y un sólido invisible marcado `vidrio` que frena al jugador pero no las balas), `slab` (losa con huecos), `stairs` (rampa invisible + escalones + zanca; con `rail` lleva baranda sólida con balaustres sobre cada escalón, y `lados` dice qué hace cada lado: libre al final, cortado entre dos puntos, o `'pared'` si va contra la pared), `gable` (techo a dos aguas con cielorraso y rampas caminables), `flatRoof` (terraza con parapeto; `abierto` deja huecos en el parapeto para llegar con una escalera), `rail`, `footing`, `bounds`.
- Interiores y terminaciones (2026-12-23): `P.dentro` (material de la cara de adentro de las paredes), `P.cielo` (cara de abajo de las losas altas), `P.postigo` (postigos de las ventanas) y las opciones `cortina`, `door` y `ambos` de `wall`. `box` acepta `caras` (otro material para una cara). `niveles` guarda la altura de cada piso para la sombra de contacto de [[mallas.js]]. La pared se corta en cada borde de abertura, así una ventana arriba de una puerta no la tapa. `gable` agrega cenefas, canaletas, respiradero y cumbrera.
- `bounds()` no cuenta los sólidos marcados `alto` (balcones): están en el aire y no tienen que aplanar el terreno.
- `semilla(...)` y `elegir(lista, s)`: variantes (color de puerta, pintura, estilo de edificio) sacadas de las opciones de cada estructura. No usan el azar del mundo, así el servidor y todos los clientes arman lo mismo.
- `STOREY = 4` (alto de un piso), `T = 0.3` (espesor de pared).
- `PALETA`: material → `[color, tipo, patrón]`. Tipos: `s` mate, `m` metal, `v` vidrio, `e` emisivo. Patrones (los dibuja el shader de [[mallas.js]]): ladrillo, tablas, tejas, chapa, hormigón, piedra, baldosas, piso de madera, troncos, revoque, adobe, heno, pared de adentro (13), persiana (14), tablas verticales (15) y cielorraso (16).
- `merge(dst, src, dx, dz, dy)`: suma un plano dentro de otro (con sus carteles).

## Estructuras (`PLANOS`)

Casas (1 o 2 pisos, con escalera, porche y balcón opcional), edificio de ciudad (varios pisos, escalera en U y terraza), local, galpón con entrepiso, cobertizo, granero con altillo, silo, molino, tanque de agua, faro con escalera interior hasta el balcón, muelle, bote, grúa con torre de escaleras y cabina, contenedor, palafito, pasarela, casa de adobe con terraza, puesto, carpa, torre de vigía, capilla en ruinas, estación de servicio, parada, puente, fogón, tractor, cerca, farol, fuente, calesita, rueda de la fortuna, kiosco, laboratorio, cúpula del observatorio (con ranura y telescopio), antena, cabaña, lodge, torre de teleférico, tolva, andamio, malecón, cajas, barriles, campo sembrado, arco, montaña rusa, ruinas, banco, tacho, hidrante, cartel, seto, cantero, buzón, jardín, poste de luz e indicador de caminos.

Muebles internos: `mesa`, `silla`, `cama`, `sillon`, `estante` (abierto, con libros o cajas; `lado` dice de qué lado está la pared), `heladera`, `mesada` (con `cocina` y `pileta`), `lampara`, `cuadro`, `tele`, `planta`, `caja`, `barril`. Lo que choca es una caja simple y lo que se ve va adentro.

Fachadas: `toldoRayado`, `cartelLocal` (texto de `nombre` en [[isla.js]], o uno de `NEGOCIOS`) y `aire`. `edificio` tiene tres estilos (`estilo` 0, 1 o 2; si no se pide, sale de `semilla`): pilares y cornisa, balcones, o moderno con cartel en la terraza.

El `puente` acepta `dy`: la diferencia de altura entre las dos orillas, así el tablero, los cordones, las barandas y los pilares siguen la pendiente.

## Piezas rompibles

Ver [[Estructuras rompibles]].

- `piezasDe(P)`: junta los grupos del plano en piezas (sólidos + partes visibles) y calcula si es fija, si está apoyada en el piso, el material (`claseDe`), el color, la caja (`aabb`) y el factor de vida por tamaño. Lo guarda en `P._piezas`.
- `cajasParte(q)`: las cajas que ocupa una parte visible (los caños y las paredes curvas se cortan en pedazos). `solapa(a, b)` mide cuánto se tocan dos cajas e `IndiceCajas` las busca rápido en celdas de 2 m.
- `vecinasDe(lista)`: qué piezas se tocan. `sinApoyo(lista, vec, rotas)`: las que ya no llegan al piso pasando por piezas sanas.

## Reglas que cumplen todos los planos

Las revisa [[Pruebas del mapa]]: todo el loot y los cofres se alcanzan caminando, las escaleras se suben de punta a punta, hay 1,8 m libres para pararse en cada piso, no hay caras al revés ni caras encimadas que titilen, todo lo que se ve choca y ninguna pieza arranca sin apoyo.

El plano `auto` (un auto de cajas) se borró el 2026-11-26: las entradas `auto` de [[isla.js]] ahora son autos manejables ([[Autos]]).

**Silo y tractor (2026-12-24).** El silo tiene una escalera de una vuelta, un tramo por lado con descansos y baranda, que llega a la tapa, donde hay un lugar de loot. El tractor tiene cabina con asiento y volante, capó con parrilla y faros, guardabarros y ruedas con tacos.
