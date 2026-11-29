# Mapa según los jugadores

Volver a [[Inicio]] · código en [[zonaJuego.js]] y [[server.js]] (`startMatch`) · pedido en [[Mapa según la cantidad de jugadores]]

El mapa se agranda o se achica según cuántos juegan la partida (personas + bots). La isla es la misma siempre ([[Mapa de la isla]]): lo que cambia es la **zona de juego**, un círculo adentro de la isla.

| Jugadores | Mapa | Ancho de la zona |
|---|---|---|
| 1 (solo, para explorar) | Isla entera | toda la isla |
| 2 a 4 | Isla chica | 340 a 448 m |
| 5 a 11 | Isla mediana | 500 a 742 m |
| 12 a 17 | Isla grande | 774 a 922 m |
| 18 o más | Isla entera | toda la isla |

Con los totales del menú de bots: 4 → chica, 8 → mediana, 12 y 16 → grande, 20 y 24 → entera.

## Qué cambia con la zona

- **Tormenta**: el primer círculo es la zona. Afuera es tormenta desde que arranca el bus (1 de daño por segundo, como el primer círculo de siempre); la pared se ve en el borde y el mapa tiñe de violeta lo de afuera. Los círculos que siguen se achican en proporción y la partida dura menos (ver [[Tormenta]]).
- **Loot**: afuera de la zona no aparece loot en el piso y los cofres ya están abiertos (vacíos). Así la cantidad de loot y cofres queda proporcional a los jugadores sin cambiar la densidad adentro.
- **Bus**: cruza la zona por cerca del medio, con la misma velocidad; el recorrido es más corto cuanto más chica es la zona (ver [[Bus, caída y paracaídas]]).
- **Bots**: eligen dónde caer solo entre los cofres cerrados (los de la zona) y después siguen la tormenta como siempre ([[Bots]]).
- **Sala**: al lado de *Jugadores* aparece la etiqueta del mapa (*Isla chica*, *mediana*, *grande* o *entera*, con colores); al pasar el mouse dice el ancho de la zona. Cambia al elegir los bots o cuando entra o sale alguien.
- **Bus y mapa grande**: en el bus el cartel dice "Isla chica para 4 jugadores · Elegí dónde caer…" y el mapa grande (M) se abre centrado en la zona, con el zoom justo para verla entera ([[Mapa y marcas]]).
- **Red**: `room` (y `matchStart.room`) lleva `mapa` (`{ n, id, nombre, entera, x, z, r }`, `null` antes de la primera partida). Ver [[Protocolo de red]].

## Por qué la isla no se escala

Escalar la geometría rompería lo que depende de ella: pueblos y estructuras con medidas reales, colisiones, la navegación de los bots, el minimapa pintado, las pruebas del mapa y lo que ya se aprendió de la isla. Limitar el área con la tormenta da el mismo efecto (se juega en menos espacio, con menos loot y menos tiempo) sin tocar nada de eso, y cada partida cae en una parte distinta de la isla.

## Probar

- `node tools/zonaJuego/pruebas.mjs`: con el mundo de verdad arma 40 partidas por cada cantidad de 1 a 24 y revisa que la zona crezca con los jugadores, sea casi toda tierra, tenga un pueblo, cofres y loot; que el bus cruce la zona y arranque y termine afuera; que cada círculo quede adentro del anterior, el último en tierra, y que haya al menos 34 s entre que termina el bus y se cierra el primer círculo; con 1 y con 18+ jugadores, lo de siempre. Después levanta el servidor y revisa salas de 4, 8, 12 y 24 (loot solo adentro, cofres abiertos solo afuera) y `SF_JUGADORES_MAPA`.
- `SF_JUGADORES_MAPA=n npm start` fija para cuántos jugadores es el mapa (para probar una isla chica estando solo).
- `node tools/bots/partida.mjs 4` y `8`: partidas enteras con bots en la isla chica y la mediana (terminaron con ganador en unos 2 minutos y medio).
