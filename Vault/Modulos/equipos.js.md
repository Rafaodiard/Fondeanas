# equipos.js

Volver a [[Inicio]] · sistema: [[Equipos y derribado]] · del lado del servidor: [[equipos.js (servidor)]]

Archivo: `public/js/equipos.js` (2026-12-23). Compartido por el servidor y el juego, sin dependencias.

- `MODOS`: solos (1), dúos (2) y escuadrones (hasta 4), con nombre y ayuda. `modoDe(id)`: el modo, o solos si no existe.
- `DERRIBADO`: vida en el piso, cuánta pierde por segundo, a qué velocidad se arrastra, cuánto se tarda en levantar, a qué distancia y con cuánta vida queda.
- `VUELTA`: cuánto se espera para volver a la partida, con qué y hasta qué fase de la tormenta. `hayVuelta(modo, storm, now)`.
- `claveEquipo(modo, p)` y `mismoEquipo(modo, a, b)`: en solos cada uno es su propio equipo. `alLado(p, q, margen)`: si alcanza para levantarlo.
- `repartirEquipos(modo, jugadores)`: respeta el equipo que ya tenía cada uno si hay lugar y ubica a los demás. Las personas van juntas; los bots arman equipos entre ellos.
- `COLORES_EQUIPO`: el color de cada compañero por orden (uno mismo siempre es el primero).
