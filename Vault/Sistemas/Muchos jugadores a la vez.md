# Muchos jugadores a la vez

Volver a [[Inicio]] · [[Jugar online]] · [[Red y cortes de conexión]] · pedido en [[Aguantar 50 jugadores]]

El 2026-12-23 se simularon 50 personas (sin bots) en 4 salas de 13, 13, 12 y 12 contra el servidor de verdad, limitado a lo que da Render gratis: 0,1 de CPU y 512 MB. Es una simulación con los mismos límites, no una medida en Render.

## Cuánto aguanta el plan gratis

| | Antes | Ahora |
|---|---|---|
| Datos que salen con 50 jugando | 3,99 GB por hora | 0,38 GB por hora |
| Horas de 50 jugando que entran en los 5 GB del mes | 1 h 15 min | unas 13 h |
| Entrar los 50 a la vez | 5,6 s | 2,5 s |
| Memoria (de 512 MB) | 209 MB | 230 a 260 MB |
| CPU en partida (de un tope de 10 % de un núcleo) | 8,0 % | 7,4 % |
| Espera de las demás salas cuando una empieza | alrededor de 2 s (cuenta: 150 a 250 ms de procesador a 0,1) | 0,2 a 0,4 s en el peor momento |
| Datos de la primera visita a la página | 11,2 MB | 0,9 MB por Render y el resto por jsDelivr |

- La memoria sube un poco porque cada sala ahora juega en su propia isla chica y se guarda armada desde el lobby.
- **Procesador**: 75 jugadores andan bien (8,8 %). Con 100 está en el tope (9,8 %): el peor momento es de medio segundo sin posiciones, sin cortes.
- **Datos**: es lo que se acaba primero. Cada persona que juega gasta unos 8 MB por hora. Si se pasan los 5 GB sin tarjeta cargada, Render suspende el servicio hasta el mes siguiente.
- jsDelivr se comprobó contra el sitio real el 2026-12-24: los modelos llegan idénticos y con permiso para usarlos desde otra página. Falta verlo desde Render y desde la escuela.
- Si la red bloquea jsDelivr, la primera visita de cada persona sale toda de Render (unos 11 MB, una sola vez por navegador y versión).

## Gran Tropezón (la carrera de obstáculos)

Medido el mismo día con 50 personas sin bots y los mismos límites (`node tools/carga/carrera.mjs --cpu 0.1 --mem 512`): 3,5 % de CPU de un tope de 10, 140 MB, 100 ms entre posiciones y ningún corte.

- En 3 salas de 17 salen 0,43 GB por hora, casi lo mismo que en Fortnine. Con 48 en 2 salas llenas de 24 son 0,59 GB por hora: los 5 GB dan para unas 8 horas en vez de 13, porque todos reciben a todos.
- La primera visita pesa 10,3 MB, de los que 0,6 salen de Render si anda jsDelivr. Los modelos son los mismos de Fortnine: quien ya entró a uno no los baja de nuevo.

## Kartazo (los karts)

Medido el 2026-12-24 con 50 personas y los mismos límites (`node tools/carga/carrera.mjs --karts --cpu 0.1 --mem 512`):

| | CPU (tope 10 %) | Datos por hora | Peor hueco entre posiciones |
|---|---|---|---|
| 5 salas de 10, solo personas | 3,8 % | 0,59 GB | 0,12 s |
| 12 salas con rivales de la compu hasta 8 | 7,2 % | 0,44 GB | 0,2 s |
| 25 salas de 2 con rivales hasta 8 (150 rivales) | 9,1 % | 0,32 GB | 0,5 s |

Sin cortes en ninguno. Lo que carga el procesador son los rivales de la compu: el último caso está cerca del tope. Con 0,59 GB por hora, los 5 GB dan para unas 8 horas.

## Qué haría falta para jugar más

- Hasta unas 13 h por mes de 50 personas a la vez: nada.
- Más horas: cargar una tarjeta en Render. Cada GB de más sale 0,15 dólares (unas 2 h y media de 50 personas).
- Más de 75 a la vez, o que no se duerma: el plan Starter (7 dólares por mes, 0,5 de CPU y 512 MB). No agrega datos: los 5 GB incluidos son los mismos. Precios leídos el 2026-12-23 en render.com/pricing.

## Qué se cambió

- Posiciones y tiros en binario ([[estados.js]]) y según la distancia ([[reparto.js]]).
- Modelos y sonidos desde jsDelivr ([[cdn.js]]) y el resto con brotli ([[hosting.js]]).
- La isla de cada partida se arma de a poco mientras la sala espera ([[islas.js]]). Si el anfitrión toca Empezar apenas entran, con el servidor cargado tarda de 3 a 4 s y el botón dice "Armando la isla…".

## Cómo se mide

`node tools/carga/jugadores.mjs --n 50 --cpu 0.1 --mem 512` (Linux y root). Cada jugador simulado entra, salta del bus, camina, pica, tira, construye y maneja, con 15 estados por segundo. `--letal` hace que las partidas terminen y vuelvan a empezar, `--arranques` mide si otra sala que empieza frena a las demás y `--visitas 50` suma 50 personas que abren la página a la vez. `medidor.mjs` pone los límites y `pagina.mjs` baja la página como un navegador.
