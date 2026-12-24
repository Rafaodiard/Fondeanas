# Gran Tropezón

Volver a [[Inicio]] · [[Portada de juegos]] · salas: [[Salas de los juegos]] · cuenta: [[Cuenta única y amigos]] · pedido: [[Carrera de obstáculos (pedido)]]

Carrera de obstáculos por eliminación en `/juegos/obstaculos/` (id `obstaculos`, desde el 2026-12-23). Hasta 24 corredores entre personas y bots.

## Archivos

En `public/juegos/obstaculos/js/`. Los tres primeros los usa también el servidor:

- `fisica.js`: el corredor (correr, saltar, zambullirse, volar por un golpe, quedar aplastado, treparse a un borde, resbalar de panza y empujarse con otro, `empujar`) y los obstáculos. Todo lo que se mueve depende solo de la hora de la ronda, así que no viaja por la red.
- `recorridos.js`: los doce recorridos (`RECORRIDOS`) y `crearRecorrido(id, semilla)`. `mareaEn` (alto del caramelo en `marea`) y `memoEn` (en qué va el Memotest) dependen solo de la hora. En las carreras, `mezcla(n, [...])` elige n tramos y su orden según la semilla, y `atajo` agrega una viga angosta al costado del tramo. `avance` dice cuánto lleva alguien y `fondo`, a qué altura ya se cayó.
- `reglas.js`: rondas (`planRondas`), qué recorridos tocan (`elegirRecorridos`), tiempos y las posiciones en binario (11 bytes por corredor).
- `temas.js`, `materiales.js`, `mundo.js`: colores, cielo y paisaje de cada recorrido, dibujados en pocas mallas con patrones por shader, sin texturas.
- `efectos.js`: los efectos, con el motor de [[particulas.js]] y estilos de [[estallidos.js]]. `mundo.js` lo crea y lo mueve (`W.fx`) y `main.js` lo llama cuando pasa algo: salto, aterrizaje según la fuerza, golpe con estrellas, mareo, topetazo, rebote, cama elástica, aplastado, trepada, puerta rota, galletita pisada, punto de control, vuelta a la carrera, llegada y fuegos artificiales. `W.caida` salpica en la marea, el agua o el caramelo. La cantidad sigue a `calidad.nivel.efectos`.
- `colas.js`: las colas de La Cola del Zorro, una sola malla para todas. Quién tiene cola lo decide el servidor (`robar`, `soltarCola`); las distancias están en `COLA` de `reglas.js`.
- `dibujos.js`: las ocho figuras del Memotest, dibujadas por código.
- `corredores.js`: los personajes de Fortnine ([[models.js]], [[rig.js]], [[aspecto.js]]) con el traje de cada uno y sin armas.
- `calidad.js`, `sonido.js`, `entrada.js`, `hud.js` y `main.js`: calidad automática, sonido y música ([[sonidos.js]], [[musicaFondo.js]]), controles, carteles y el flujo de pantallas.

En `servidor/juegos/`: `obstaculos.js` (fases, quién llega, quién cae, quién pasa, podio y pavos) y `obstaculosBots.js` (cada bot prueba en su cabeza el próximo segundo con la misma física y elige lo que más avanza sin caerse; según su habilidad corre entre el 84 y el 100 % de la velocidad normal).

## Fases

`sala` → por cada ronda `vuelo` (cortina y carga) → `carrera` (vuelo de cámara, cuenta y largada en `t0`) → `resultados` → al final `podio` → `sala`. Si no queda ninguna persona en carrera, la partida termina sin esperar a los bots.

## Mensajes propios

- Cliente: `empezar`, `opciones {total, dif}`, `listo {ronda}`, `puerta {i}`, `pisa {i}`, `agarra {id}`, `gesto {g}` y su posición en binario 15 veces por segundo.
- Servidor: `ronda`, `larga {t0}`, `llega`, `cae`, `puerta`, `agarrado`, `finRonda`, `resultados`, `podio`, `gesto` y las posiciones de todos en un solo binario 12 veces por segundo.
- El servidor no cuenta como llegada a una persona que avanzó más rápido de lo que se puede correr (con `SF_PRUEBAS=1` no se revisa).

## Modelos

`public/juegos/obstaculos/modelos/tropezon.glb`: 42 adornos hechos por script con `tools/blender/tropezon.py`, comprimidos con `gltf-transform meshopt`. `tools/obstaculos/modelos.mjs` saca una lámina con todos.

## Pruebas

`tools/obstaculos/`: `movimiento.mjs`, `rondas.mjs`, `bots.mjs`, `servidor.mjs` y `navegador.mjs`. `efectos.mjs carpeta [escena…]` saca una tira de fotos de cada efecto. La página acepta `?pruebas` (deja `window.__tropezon`) y `&quieto` (no dibuja sola). Variables: `SF_TROPEZON`, `SF_TROPEZON_RAPIDO`, `SF_TROPEZON_AGUANTE`.
