# Mapa según la cantidad de jugadores

Volver a [[Índice de memoria]] · resultado en [[Mapa según los jugadores]] y [[zonaJuego.js]]

**2026-11-29 · Rafael**

"Hacé que el mapa sea más grande o más chico dependiendo la cantidad de jugadores."

**2026-11-29 · Claude (al hacer ese pedido; se puede cambiar)**

- No se escala la isla: se limita la **zona de juego** con la tormenta (el primer círculo es la zona). Se eligió así porque escalar la geometría rompe los pueblos, la navegación de los bots, las colisiones y las pruebas del mapa, y con la zona cada partida cae en otro lugar de la isla.
- Se cuentan personas + bots. Tamaño: radio `500 · √(n / 20)`, con mínimo 170 m; con 18 o más, la isla entera.
- Con **1 jugador** (el "Empezar (solo, para explorar)") se juega la isla entera, para poder recorrerla toda.
- Afuera de la zona no hay loot en el piso y los cofres ya salen abiertos; el bus cruza la zona; los círculos y los tiempos de la tormenta se achican con la zona (con 2 jugadores se cierra del todo a los 272 s en vez de 370).
- En la sala se muestra qué mapa toca (*Isla chica / mediana / grande / entera*).

(Los tiempos de arriba son los de ese día; después la tormenta se alargó, ver [[Tormenta]].)

**2026-12-23 · Rafael**

"Hacé que cuando haya menos jugadores no se achique la tormenta, sino que sea físicamente un mapa más chico."

**2026-12-23 · Claude (al hacer ese pedido; se puede cambiar)**

- Con pocos jugadores la isla es **de verdad más chica**: un pedazo redondo de la isla de siempre alrededor de un pueblo, con costa y mar alrededor (`new World(seed, size, isla)` en [[world.js]]). Ya no hay zona de juego con tormenta desde el principio ni cofres abiertos afuera.
- La tormenta sigue y se cierra como siempre sobre la isla chica: el primer círculo la tapa entera y los demás se achican en proporción.
- Los tamaños no cambiaron (radio `500 · √(n / 20)`, mínimo 170 m; 1 jugador o 18+ = isla entera).
- Quedan solo los pueblos que entran enteros; rutas y río se cortan en la costa. Las casas y los pueblos no se escalan (tamaño de siempre); árboles, rocas y loot suelto van en proporción a la tierra que queda.
- Resultado en [[Mapa según los jugadores]].
