# islas.js

Volver a [[Inicio]] · [[server.js]] · [[world.js]] · [[Mapa según los jugadores]] · sistema: [[Muchos jugadores a la vez]]

Archivo: `servidor/islas.js`. Arma las islas chicas sin frenar a las demás salas. Armar una tarda de 150 a 250 ms de procesador: con 0,1 de CPU eran unos 2 segundos con todas las partidas congeladas cada vez que empezaba una.

- `crearIslas({ semilla, tam, planear, contar })`. `esperar(room)` se llama en cada `tick` de una sala en el lobby: cuando la cantidad de jugadores lleva 1,5 s sin cambiar, elige la isla y la arma de a poco (2 ms de trabajo cada 80). `empezar(room, seguir)`: si ya está, sigue en el momento; si no, la termina más rápido (5 ms cada 10) y después sigue. `usar(room)` da el plan y el mundo para `startMatch`. `olvidar(room)` cuando la sala se cierra.
- Arma de a una por vez y guarda 4 como mucho (cada una ocupa de 10 a 20 MB).
- Los pasos los da `World.pasos()` ([[world.js]]): es el mismo armado, cortado en unos 300 a 430 pedazos. La isla sale idéntica a la que arma el navegador de una.
- Mientras falta, el servidor manda `armando` y el botón dice "Armando la isla…".

Pruebas: `node tools/red/islas.mjs`.
