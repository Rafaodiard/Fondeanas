# Salas de los juegos

Volver a [[Inicio]] · [[server.js]] · [[Portada de juegos]]

Base compartida (2026-12-23) para los juegos online de la portada que no son el battle royale, que sigue con sus propias salas en [[server.js]].

## Archivos

- `servidor/juegos/indice.js`: la lista de juegos con salas (`id` → función `crear({ cuentas })`), `crearJuegos` y `juegoDe(url)`, que saca el id de `/ws/<id>`.
- `servidor/juegos/salas.js`: `crearSalas(juego, { cuentas })` devuelve `{ salas, conectar(ws), agregarBot, sacar, premiar, cambioCuenta, lugares, estado() }`. El objeto `juego` pone las reglas (`max`, `alCrear`, `alEntrar`, `alSalir`, `alAusentar`, `alVolver`, `alCerrar`, `mensaje`, `binario`, `publico`, `publicoJugador`, `foto`, `enPartida`, `admite(sala, rapida)`): están explicadas arriba de todo en el archivo.
- `public/juegos/comun/red.js`: `crearRed(id)` para el navegador: `en(tipo, f)`, `entrar(msg)`, `mandar(msg)`, `salir()`, `ahora()` (hora del servidor) y `ping`. Si se corta, reintenta solo con `volver`; avisa con `corte` y, si no pudo, `perdido`.

Juegos anotados: `karts` ([[Kartazo]]), `obstaculos` ([[Gran Tropezón]]) y `casino` ([[La Última Ficha]]).

## Qué resuelve

- Código de 5 letras, máximo por juego, anfitrión que pasa a otro si se va, chat con límite, nombre y traje (`sk`) de la cuenta si hay sesión ([[cuentas.js]]).
- **Partida rápida** (`rapida`): entra a la sala abierta con más gente o crea una.
- Bots sin conexión (`ws: null`): completan hasta `max` y le dejan el lugar a una persona que entra.
- Corte en plena partida: se guarda el lugar 25 s y se vuelve con la clave `vuelta`. Cerrar la pestaña no cuenta como corte.
- Un error en un juego queda en la consola y no corta la sala ni a los demás juegos.

- Pavos: `premiar(sala, j, { partida, puesto, detras })`, una vez por persona al terminar. Ver [[Cuenta única y amigos]].

## Mensajes

Cliente: `crear`, `unirse {codigo}`, `rapida`, `volver {codigo, vuelta}`, `chat {texto}`, `ping {c}`, `salir`; el resto va al juego. Servidor: `hola {id, vuelta, volvio, s, sala, foto}`, `sala {sala}`, `chat`, `ausente {id, si}`, `error {error}`, `noVuelve`, `pavos {ganados, detalle, tope, pavos, cuenta}`, `cuenta {cuenta}`, `pong {c, s}`.

## Pruebas

`node tools/juegos/pruebas.mjs`: las salas con un juego de mentira y el reparto por dirección con el servidor de verdad.
