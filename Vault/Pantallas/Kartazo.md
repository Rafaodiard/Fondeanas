# Kartazo

Volver a [[Inicio]] · [[Portada de juegos]] · salas: [[Salas de los juegos]] · cuenta: [[Cuenta única y amigos]] · pedido: [[Carreras de karts (pedido)]]

Carreras de karts en `/juegos/karts/` (id `karts`, desde el 2026-12-23). Hasta 12 corredores entre personas y rivales de la compu.

## Archivos

En `public/juegos/karts/js/`. Estos los usa también el servidor:

- `pista.js` y `pistas/*.js` (lista en `pistas.js`): cada pista es una curva con ancho, peralte, bordes, atajos, `escala` (cuánto se exageran las alturas) y marcas (`F`: puente, túnel, hueco, rampa). `ubicar(x, z)` dice en qué metro y a qué distancia del centro está algo; de ahí salen el piso, las paredes y el avance.
- `fisica.js`: el kart (motor, agarre, derrape con turbo de tres niveles, salto y truco, rebufo, choques, trompo, caída y vuelta a la pista). Paso fijo de 1/60. Contra la pared (`k.roza`) solo frena el primer toque y después resbala; al soltar el derrape, el 30 % del ángulo de costado (`angVis`) pasa a ser rumbo. Al salir de una rampa con `planeo` (velocidad para arriba) se abre el barrilete (`k.planea`): cae con el 28 % de la gravedad y dobla; quien se cae en un hueco vuelve del otro lado (`pista.dondeVuelve`).
- `piloto.js`: cómo manejan los rivales. `pensar` (15 veces por segundo) elige el carril: pasar, juntar rebufo, tapar, ir a una caja o flecha, meterse en un atajo; `manejar` lo convierte en volante y derrape. `DIFICULTADES` dice además cuántos metros adelante y atrás de la persona se reparten (`adelante`, `atras`) y `CARACTER` cómo corre cada animal. En el servidor, `conducir` calcula el `ritmo` de cada rival con eso; los que quedaron atrás reciben `k.extra` de velocidad.
- `poderes.js`: los diez poderes, qué toca según el puesto, cómo se mueven los tiros y las posiciones en binario (21 bytes por kart). No quedan bits libres en `M`: planear viaja como los dos bits de derrape prendidos a la vez (`planeaDe`, `derrapeDe`).
- `moviles.js`: los obstáculos que se mueven (`moviles` en los datos de cada pista). El lugar de cada uno sale solo de la hora del servidor (`lugarMovil`), así que no viajan por la red. `tocarMoviles` dice si un kart toca uno y, si es de los que rebotan, lo empuja; los de efecto `trompo` (piedra, bola de nieve) usan `golpear` y avisan `pego` con `con: 'obstaculo'`. `porEsquivar` le da a cada rival dónde va a estar cada uno cuando llegue, y `manejar` busca el lugar libre más cercano.
- `catalogo.js`: los ocho pilotos y los seis karts con sus características.

Solo en el navegador:

- `main.js`: menú, sala, carrera, resultados y opciones. `carrera.js`: la carrera (kart propio, los demás extrapolados, cámara, poderes). La cámara llega tarde al giro en el derrape, se corre hacia adentro de la curva (`lado`), da un empujón al arrancar cada turbo (`empuje`) y tiene un resorte para las caídas (`hunde`); la carrocería usa resortes (`ladeo`, `cabeceo`). `garaje.js`: la escena del menú, la sala y el podio. `hud.js`, `entrada.js` (teclado, joystick y táctil), `fotos.js` (retratos sacados de los modelos).
- `mundo.js`, `temas.js`, `texturas.js`, `luz.js`: dibujo de la pista, el terreno, el cielo y el decorado. La sombra se calcula una sola vez.
- `vida.js`: dibuja los obstáculos, el público que salta, los pájaros y los globos con mallas repetidas (unas 5 llamadas de dibujo). El color de cada copia tiñe solo lo marcado con `'*'`.
- `kart3d.js` y `modelos.js`: cada kart con su piloto es una sola malla con 10 huesos y tres versiones según la distancia (`aliviar` junta vértices por celda).
- `efectos.js` (chispas y humo del derrape con el color de cada nivel, arranque y cintas de luz del turbo, rayitas de aire, cajas que se rompen, golpes de cada poder, fuegos artificiales en la meta, huellas, sombras y tiros; desde el 2026-12-24 usa el motor de [[particulas.js]] y los estilos de [[estallidos.js]]), `sonido.js` (motores, efectos y música por código), `calidad.js` (niveles y resolución que se ajusta sola).

En `servidor/juegos/karts.js`: fases, poderes, rivales, orden de llegada, copa y pavos. `kartsBots.js` tiene los nombres de los rivales.

## Fases

`sala` → `cargando` (hasta 25 s) → `carrera` (paneo y largada en `larga`) → `resultados` → la siguiente de la copa o `sala`. Desde que llega la primera persona se espera 40 s a las demás.

## Mensajes propios

- Cliente: `elegir {piloto, kart}`, `voto {pista}`, `listo {si}`, `opciones {op}`, `empezar`, `seguir`, `cargue {n}`, `caja {i}`, `usar {atras}`, `pego {con, de, id, burbuja}`, `llegue {tiempo}` y su posición en binario 15 veces por segundo.
- Servidor: `carrera`, `largada {larga}`, `caja`, `poder`, `uso`, `fin`, `golpe`, `llego`, `resultados` y las posiciones de todos en un solo binario.
- A quien se le corta la conexión o se va, el servidor le sigue manejando el kart.

## Modelos

`public/juegos/karts/modelos/*.glb`, hechos por script con `tools/blender/karts/` y comprimidos con `tools/karts/comprimir.mjs`. Para mirarlos: `/juegos/karts/visor.html` y `/juegos/karts/pista.html?p=<pista>`.

## Pruebas

`tools/karts/`: `vueltas.mjs`, `pruebas.mjs` y `juego.mjs`. `efectos.mjs carpeta [escena…]` saca una tira de fotos de cada efecto. La página deja `window.KZ` para las pruebas; `SF_PRUEBAS=1` acorta las esperas del servidor. En la largada con 12 karts, `juego.mjs` controla las llamadas de dibujo y los triángulos de cada calidad (2026-12-24, Costanera: 98 llamadas y 415 mil triángulos en Mínima, 741 mil en Alta).

Ningún sonido fue escuchado por una persona al 2026-12-23: están afinados por números.
