# Mapa según los jugadores

Volver a [[Inicio]] · código en [[zonaJuego.js]] (qué isla toca), [[world.js]] (`new World(seed, size, isla)` la arma) y [[server.js]] (`startMatch`, `mundoPara`) · pedidos en [[Mapa según la cantidad de jugadores]]

El mapa se agranda o se achica según cuántos juegan la partida (personas + bots). Desde 2026-12-23 la isla es **físicamente más chica** con pocos jugadores: un pedazo redondo de la isla de siempre ([[Mapa de la isla]]) alrededor de un pueblo, con su costa y el mar alrededor. Con muchos jugadores, o uno solo explorando, se juega la isla entera, igual que antes.

| Jugadores | Mapa | Radio `r` | De costa a costa (más o menos) |
|---|---|---|---|
| 1 (solo, para explorar) | Isla entera | | la isla de siempre |
| 2 a 4 | Isla chica | 170 a 224 m | 380 a 490 m |
| 5 a 11 | Isla mediana | 250 a 371 m | 540 a 790 m |
| 12 a 17 | Isla grande | 387 a 461 m | 820 a 970 m |
| 18 o más | Isla entera | | la isla de siempre |

Con los totales del menú de bots: 4 → chica, 8 → mediana, 12 y 16 → grande, 20 y 24 → entera.

## Cómo es la isla chica

La arma [[world.js]] con `new World(seed, size, isla)` (`isla = room.mapa.isla = { x, z, r }`); sin `isla` sale la isla entera, idéntica a la de antes.

- **Costa**: el terreno es el de la isla de siempre multiplicado por un corte redondo (`corte`): tierra entera hasta `r − 48`, y la costa cae a unos `r + 22` m del centro con un poco de ruido para que no sea un círculo perfecto; más allá, mar. Donde la isla de siempre ya era mar, sigue siendo mar.
- **Pueblos**: quedan solo los que entran enteros (`pueblos`); los que la costa cortaría no aparecen. Las casas y los pueblos tienen el tamaño de siempre.
- **Rutas**: se recorta cada una al tramo más largo que queda adentro (`recortarRuta`) y, donde se corta, termina en una plazoleta. Las que quedan muy cortas no se hacen.
- **Río**: queda si nace adentro y se corta al llegar al mar; si quedaría muy corto, no hay río (ni puentes).
- **Teleférico**: solo si entran todas sus torres.
- **Árboles, arbustos, cactus, rocas y loot suelto de la naturaleza**: en proporción a la tierra que quedó (`fraccion`, lo que queda de la tierra de la isla entera), así la densidad es la de siempre.
- **Estructuras, cofres y lugares de loot**: nada se pone afuera de la isla (`place` revisa las esquinas).
- **Marco**: `world.marco = { x, z, half }` es el cuadrado que muestran el minimapa y el mapa grande ([[mapaHud.js]]): la isla chica con un borde de mar, o la isla entera.

## Qué toca en cada partida

- **Dónde**: [[zonaJuego.js]] mezcla los pueblos y busca, alrededor de uno, un centro donde el pueblo entre entero, el círculo sea casi todo tierra y haya al menos `min(n, 4)` cofres y `4n` lugares de loot. Cada partida cae en otro lado.
- **Tormenta**: el primer círculo (`mapa.r = r + 30`) tapa toda la isla chica, costa incluida; los que siguen se achican en proporción y la partida dura menos (ver [[Tormenta]]).
- **Bus**: cruza la isla por cerca del medio, con la misma velocidad; el recorrido es más corto cuanto más chica es la isla (ver [[Bus, caída y paracaídas]]).
- **Loot y cofres**: los de la isla chica, todos cerrados al empezar; no hace falta filtrar nada.
- **Bots**: caen en los cofres de la isla de la partida y la navegación se arma sobre ese mundo ([[Bots]]).
- **Sala**: al lado de *Jugadores* aparece la etiqueta del mapa (*Isla chica*, *mediana*, *grande* o *entera*, con colores). Cambia al elegir los bots o cuando entra o sale alguien.
- **Red**: `room.mapa` es `{ n, id, nombre, entera, x, z, r, isla }` (`isla` solo con la isla chica). Ver [[Protocolo de red]].

## Servidor y cliente

- [[server.js]]: `startMatch` primero elige la isla con `planearPartida(islaLista(), n)` (sobre la isla entera, que se arma una vez) y después `mundoPara(room.mapa)` da el mundo de la partida: una copia de la isla entera, o una isla chica (se guardan las 2 últimas que se armaron, de 10 a 20 MB cada una, y se usa una copia). Armar una isla chica tarda unos 150 ms.
- [[main.js]]: `ensureWorld(fresh, isla)` rearma el mundo cuando la isla de la partida no es la que ya estaba (`world.clave`). La sala muestra siempre la isla entera; al empezar la partida (o al entrar a una ya empezada) se arma la isla chica.

## Probar

- `node tools/zonaJuego/pruebas.mjs`: para cada cantidad de 1 a 24 arma islas chicas de verdad y revisa que los pueblos estén enteros, que haya cofres y loot para todos, que nada quede afuera de la isla ni en el mar, que no haya tierra más allá de la costa, que toda la tierra entre en el primer círculo de la tormenta, que la isla crezca con los jugadores, el bus y los círculos de la tormenta. Después levanta el servidor y revisa salas de 4, 8, 12 y 24 y `SF_JUGADORES_MAPA`, y que el cliente arme la misma isla.
- `node tools/zonaJuego/capturas.mjs 3`: abre una partida en el navegador con una isla chica, revisa que el cliente la arme igual y que el mapa grande la encuadre, y saca `mapa_grande.png` y `desde_arriba.png` (carpeta en `CAPTURAS`).
- `SF_JUGADORES_MAPA=n npm start` fija para cuántos jugadores es el mapa (para probar una isla chica estando solo).
- `node tools/bots/partida.mjs 4` y `8`: partidas enteras con bots en la isla chica y la mediana.

## Antes (2026-11-29 a 2026-12-23)

La isla era siempre la entera y lo que cambiaba era una **zona de juego**: el primer círculo de la tormenta, con tormenta afuera desde el principio, sin loot en el piso y con los cofres de afuera ya abiertos. Rafael pidió cambiarlo por una isla de verdad más chica ([[Mapa según la cantidad de jugadores]]).
