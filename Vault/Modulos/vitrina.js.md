# vitrina.js

Volver a [[Inicio]] · sistema: [[Cuentas, tienda y skins (sistema)]]

Archivo: `public/js/vitrina.js` (2026-11-26). El personaje del menú parado en una plataforma, con las skins puestas, y las fotos de las tarjetas.

- Usa su propio canvas (`#vitrina`) y renderer, así no toca la escena del juego. Solo dibuja mientras se ve el menú o la sala de espera.
- Si el canvas es angosto, la cámara se aleja hasta que entre la plataforma entera (`camObj.ancho`, metros que tienen que entrar a lo ancho).
- `mostrar(sk, color)`: lo que tenés equipado. `probar(id)`: te pone esa skin para verla (la mochila de espaldas, el planeador abierto, el pico y el envoltorio de cerca). `soltar()`: vuelve a lo equipado. Se gira arrastrando.
- `foto(id)` → promesa con la URL de una foto de 256 px: traje de cuerpo entero, mochila, pico y rifle con el envoltorio solos, planeador abierto. Se sacan de a una por cuadro, a una textura aparte con el mismo tono que la pantalla (como [[iconos.js]]), y quedan guardadas.
- **Modo sala** (2026-11-28): `sala(lista, capaNombres)` muestra a los de la sala de espera en fila (hasta 5: vos al medio y los demás alternando a los costados), cada uno con sus skins, en una plataforma con un aro de su color, y su nombre en HTML arriba de la cabeza (`.sala-nombre` dentro de `#salaNombres`, con 👑 para el anfitrión y *vos*). `sala(null)` vuelve a la vitrina normal. En modo sala no se gira arrastrando. `enSala` dice en qué modo está. Quién muda el canvas a la sala es [[menu.js]] (`salaEnVitrina`).

## Bailes (2026-11-28)

- `probar(id)` de un baile no cambia las skins: el personaje lo baila de frente (cámara más lejos y sin girar sola) y suena su música ([[musica.js]], clave `vitrina:…`).
- La foto de un baile es el cuadro `foto` del baile ([[rig.js]] `posarBaile`). Esas fotos también las usa la ruleta de la partida ([[ruletaBailes.js]]).
- `callar()` y `activa(false)` cortan la música. Ver [[Bailes]].

## Cambios del menú nuevo (2026-12-23)

- Hay un solo personaje que se vuelve a vestir (`vestirPersonaje`) en vez de crear uno por cada prueba, y al sacar uno se libera su esqueleto (`soltarPersonaje`).
- **Nitidez adaptable** (`ajustar`): si los cuadros tardan, dibuja con menos resolución; `fijarNitidez(n)` la deja fija (para capturas y pruebas). Tope de unos 80 cuadros por segundo.
- `foto(id, { grande: true })`: 448 × 600, para las destacadas y el festejo.
- En la sala siempre hay al menos 3 lugares: los libres son una plataforma vacía con el botón *+ Invitar* (`.sala-libre`, llama a `alInvitar`). El nombre se ubica según el alto de la cabeza, así no tapa cascos ni sombreros.
- En la pestaña Jugar el personaje no gira solo: así se le ve siempre la cara.

## Poses (2026-12-23)

- Usa los clips `Posa1`, `Posa2`, `Posa3` y `Saludo` de [[rig.js]] (opción `pose` de `animateCharacter`). En el menú alterna `Posa2` y `Posa3` cada 16 s; un toque sin arrastrar lo hace saludar. Probando un pico, una mochila, un envoltorio o un planeador no posa, así se ve bien lo que se prueba.
- En la sala cada jugador tiene una pose fija según su `id` (vos, `Posa2`) y el que recién llega saluda una vez (si en ese momento entra otro y la fila se rearma, sigue el saludo por donde iba).
- Las fotos de los trajes salen en `Posa3` (`ponerEnPose` lo deja ya acomodado).
- `poses`: qué clip de pose tiene cada uno, para las pruebas.

Desde el 2026-12-23, cuando el lienzo no se ve (en la partida) se achica a 1 × 1 y suelta su mapa de sombras; al volver al menú se rehace solo.
