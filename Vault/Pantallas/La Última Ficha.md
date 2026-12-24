# La Última Ficha

Volver a [[Inicio]] · [[Portada de juegos]] · salas: [[Salas de los juegos]] · pedido: [[Casino por noches (pedido)]]

Casino por noches en `/juegos/casino/` (id `casino`, desde el 2026-12-24). Solo o hasta 6 personas con una sola plata para todos. No usa pavos ni 3D.

## Archivos

En `public/juegos/casino/js/`. Estos los usa también el servidor:

- `reglas.js`: noches (`objetivoDe`), `PISOS`, `JUEGOS`, tope por apuesta (`maximo`) y lo que paga de más el juego de la noche (`extraNoche`).
- `reglas/<id>.js`: las reglas de cada juego de azar, sin pantalla. La forma está explicada en `reglas/indice.js`: `jugar`, `accion`, `puede`, `cuesta`, `dejar` (qué pasa si la persona se va) y `luego` (algo que el servidor hace solo después de un rato).

Solo en el navegador:

- `main.js`: menú, sala, noches, HUD, casa y derrota. `salon.js`: el ascensor y las mesas del piso. `mesa.js`: apostar, seguir la ronda, cobrar y la barra de apuestas. `mesas/<id>.js`: la pantalla de cada juego.
- `escenas.js` (fachada, cuarto y vereda), `dibujos.js` (cartas, fichas, dados, íconos), `sonido.js` (todo por código), `util.js`.

En `servidor/juegos/casino.js`: la plata, los sorteos (`crypto`), las noches y los votos para volver.

## Pisos

| Piso | Se abre | Juegos propios |
|---|---|---|
| 1 Salón Clásico | noche 1 | ruleta, blackjack, tragamonedas, video póker (`poker`), dados, punto y banca (`bacara`) |
| 2 La Kermés | noche 2 | `carpinchos`, `lluvia` (de fichas), `rueda` (de la fortuna) |
| 3 Sala de los Nervios | noche 4 | `globo`, `baldosas`, `mayormenor` |
| 4 El Zoológico | noche 6 | `vaca`, `gallina`, `pulpo` |
| 5 La Terraza | noche 8 | `tarot` (cartas del destino), `parca` (dados), `constelacion` |

Cada piso muestra también los juegos de los anteriores. En `globo` el momento de la explosión lo sabe solo el servidor, que usa `luego` para avisar.

## Fases

`sala` → `casino` ⇄ `casa` → … → `derrota` → `casino` (otra partida).

## Mensajes propios

- Cliente: `opciones {tope}`, `empezar`, `donde {juego}`, `jugar {juego, n, op}`, `accion {n, a, d}`, `cobrar {n}`, `volverCasa {si}`, `salirDeCasa`, `otra`. En `crear` puede ir `guardada` con la partida del navegador. Con `SF_PRUEBAS=1`, `prueba {p}` cambia la noche o la plata.
- Servidor: `ronda {n, vista, puso, devuelve?, extra?}` solo a quien juega, `no {n, error}`, `plata {plata, id, puso | neto}` y `voto {ids, hasta, yendo}`.

## Reglas que conviene no romper

- La plata se descuenta al apostar y lo ganado se suma recién con `cobrar`, cuando terminó la animación (o a los 20 s): si no, los demás ven el resultado antes que quien juega.
- Se pierde solo si la plata es 0 y no queda ninguna ronda en curso.
- Si alguien se va o se le corta en medio de una ronda, `dejar` la termina y lo ganado queda para todos.
- La partida se guarda en el navegador de cada uno (`casino-partida`), porque las salas del servidor se pierden al reiniciar.
- Cada juego nuevo, jugado con sentido, devuelve en promedio entre 88 y 103 de cada 100 (jugando mal, menos): lo mide `tools/casino/reglas.mjs`.

## Pruebas

`node tools/casino/reglas.mjs` y `node tools/casino/navegador.mjs`.
