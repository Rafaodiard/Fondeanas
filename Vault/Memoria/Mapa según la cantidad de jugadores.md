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
