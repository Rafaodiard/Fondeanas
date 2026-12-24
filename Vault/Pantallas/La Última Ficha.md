# La Última Ficha

Volver a [[Inicio]] · [[Portada de juegos]] · salas: [[Salas de los juegos]] · pedido: [[Casino por noches (pedido)]]

Casino por noches en `/juegos/casino/` (id `casino`, desde el 2026-12-24), en 3D y en primera persona. Solo o hasta 6 personas con una sola plata para todos. No usa pavos.

## Archivos

En `public/juegos/casino/js/`. Estos los usa también el servidor:

- `reglas.js`: noches (`objetivoDe`), `PISOS`, `JUEGOS`, tope por apuesta (`maximo`) y lo que paga de más el juego de la noche (`extraNoche`).
- `reglas/<id>.js`: las reglas de cada juego de azar, sin pantalla. La forma está explicada en `reglas/indice.js`: `jugar`, `accion`, `puede`, `cuesta`, `dejar` (qué pasa si la persona se va) y `luego` (algo que el servidor hace solo después de un rato).

Solo en el navegador:

- `main.js`: menú, sala, noches, derrota y todo lo que va encima del 3D (billetera, cartelitos, opciones, botones grandes del celular).
- `tres/motor.js`: dibuja, cambia de lugar, maneja el ascensor y se fija qué se puede usar adelante.
- `tres/lugares.js` y `tres/planos.js`: la calle, los cinco pisos y la casa; dónde va cada mesa.
- `tres/caminar.js`: teclado, mouse, dedos, choques y la cámara (caminando o sentado).
- `tres/juegos.js` y `tres/consola.js`: sentarse, apostar con los botones de la mesa, seguir la ronda, cobrar y mostrar lo que juegan los demás.
- `tres/obra.js`: junta las piezas en pocas mallas con la luz ya pintada en cada vértice. `tres/texturas.js`: texturas, neones y carteles dibujados en canvas. `tres/bichos.js`: los animales. `tres/gente.js`: los amigos. `tres/cosas.js`: cartas, fichas y dados.
- `mesas3d/<id>.js`: cada mesa. La forma está explicada arriba de `tres/juegos.js`.
- `dibujos.js` (palos, símbolos, tarot), `sonido.js` (sonidos y música de cada piso, todo por código), `util.js`.

La calidad se ajusta sola con `crearCalidad` de `/juegos/obstaculos/js/calidad.js`, guardada aparte en `casino-calidad`.

En `servidor/juegos/casino.js`: la plata, los sorteos (`crypto`), las noches y los votos para volver.

## Pisos

| Piso | Se abre | Juegos propios |
|---|---|---|
| 1 Salón Clásico | noche 1 | ruleta, blackjack, tragamonedas, video póker (`poker`), dados, punto y banca (`bacara`) |
| 2 La Kermés | noche 2 | `carpinchos`, `lluvia` (de fichas), `rueda` (de la fortuna) |
| 3 Sala de los Nervios | noche 4 | `globo`, `baldosas`, `mayormenor` |
| 4 El Zoológico | noche 6 | `vaca`, `gallina`, `pulpo` |
| 5 La Terraza | noche 8 | `tarot` (cartas del destino), `parca` (dados), `constelacion` |

## Lugares

`calle` → `piso1`…`piso5` (por el ascensor) y `casa`. Cada noche empieza en la calle. Para volver a casa hay que ir al remís de la calle; en la casa se duerme en la cama. Cada piso tiene también los juegos de los anteriores. En `globo` el momento de la explosión lo sabe solo el servidor, que usa `luego` para avisar.

## Fases

`sala` → `casino` ⇄ `casa` → … → `derrota` → `casino` (otra partida).

## Mensajes propios

- Cliente: `opciones {tope}`, `empezar`, `donde {juego, piso}`, `pos {l, x, y, z, g}` (dónde anda, 10 por segundo), `jugar {juego, n, op}`, `accion {n, a, d}`, `cobrar {n}`, `volverCasa {si}`, `salirDeCasa`, `otra`. En `crear` puede ir `guardada` con la partida del navegador. Con `SF_PRUEBAS=1`, `prueba {p}` cambia la noche o la plata.
- Servidor: `ronda {n, vista, puso, devuelve?, extra?}` solo a quien juega, `no {n, error}`, `plata {plata, id, puso | neto}` `voto {ids, hasta, yendo}`, `pos {id, …}`, `mira {id, juego, piso, vista, …}` (la jugada de otro, para verla en su mesa) y `ocupada {juego}` (una mesa de un piso es de una sola persona a la vez).

## Reglas que conviene no romper

- La plata se descuenta al apostar y lo ganado se suma recién con `cobrar`, cuando terminó la animación (o a los 20 s): si no, los demás ven el resultado antes que quien juega.
- Se pierde solo si la plata es 0 y no queda ninguna ronda en curso.
- Si alguien se va o se le corta en medio de una ronda, `dejar` la termina y lo ganado queda para todos.
- La partida se guarda en el navegador de cada uno (`casino-partida`), porque las salas del servidor se pierden al reiniciar.
- Cada juego nuevo, jugado con sentido, devuelve en promedio entre 88 y 103 de cada 100 (jugando mal, menos): lo mide `tools/casino/reglas.mjs`.

## Pruebas

`node tools/casino/reglas.mjs`, `node tools/casino/planos.mjs` y `node tools/casino/navegador.mjs` (acepta partes: `noches`, `amigos`, `piso1` a `piso5`).
