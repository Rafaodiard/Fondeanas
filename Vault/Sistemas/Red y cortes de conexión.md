# Red y cortes de conexión

Volver a [[Inicio]] · [[Protocolo de red]] · [[interpolar.js]] · [[server.js]] · [[main.js]]

- **Posiciones juntas** (desde 2026-12-23 en binario y según la distancia, ver [[Muchos jugadores a la vez]]; lo que sigue vale para las conexiones sin `bin`): el servidor no reenvía cada `state`: guarda el último de cada jugador (`room.estados`) y manda uno solo a toda la sala, `S`, 20 veces por segundo (`mandarEstados`, `ESTADOS_MS`). Con 16 jugadores son 20 mensajes por segundo para cada uno en vez de 225. A una conexión con más de 64 KB sin salir se le saltean.
- **Movimiento parejo**: el cliente recorre esos estados con [[interpolar.js]], un momento atrás en el tiempo. Lo que hace (apuntar, recargar, bailar, agacharse) se aplica cuando la pista llega a ese estado (`aplicarEstado`). La bala de otro sale del arma que se ve.
- **Una sola isla**: el servidor arma la isla una vez (medio segundo en el que no contesta a nadie) y cada partida juega en `world.copia()` ([[world.js]]), que tarda menos de 10 ms. Las islas chicas las prepara [[islas.js]] de a poco. En el cliente, la isla que se armó al entrar a la sala se usa en la primera partida, y la de la siguiente se arma en la sala, no al salir el bus (`world.usado`).
- **Cortes**: al entrar, `welcome` trae una clave `vuelta`. Si la conexión se pierde en medio de la partida (código 1006 o 4000), el jugador queda `ausente` 20 s (`GRACIA_MS`): su personaje sigue en su lugar y le pueden pegar; se baja del auto. Con `volver` (sala y clave) sigue igual que antes; el cliente pone al día el mundo con el snapshot (`volvi`, `ponerAlDia`). Si no vuelve, sale como siempre. Cerrar la pestaña saca al instante.
- **Conexión muerta**: si pasan 5 s jugando sin que llegue nada, el cliente la da por perdida y vuelve a entrar (`cuidarConexion`). Prueba durante 25 s.

Pruebas: `tools/red/interpolar.mjs`, `servidor.mjs`, `juego.mjs` y `otra_partida.mjs`.
