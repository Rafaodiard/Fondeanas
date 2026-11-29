# Tienda pirata

Volver a [[Inicio]] · pedido y decisiones en [[Tienda pirata (pedido)]] · código: [[pirata.js]], [[cuentas.js]], [[tienda.js]], [[api.js]], [[menu.js]], [[loot.js]], [[server.js]] · sistema padre: [[Cuentas, tienda y skins (sistema)]]

Desde 2026-11-29. Inspirada en el acceso a la tienda pirata del género: un premio rarísimo que se encuentra en la partida y deja la tienda gratis por un tiempo.

## Cómo se consigue

- Cada vez que una persona **con cuenta** abre un cofre en una partida, el servidor tira el azar: `PIRATA.chance` = **1 en 500** ([[tienda.js]]). Los invitados y los bots no lo pueden encontrar (no habría dónde guardarlo).
- Si sale, queda en la cuenta como una **ficha sin reclamar** (`u.pirata.fichas`) y se guarda enseguida (`guardarYa`), no depende de terminar la partida.
- Mensajes ([[Protocolo de red]]): `cofrePirata` (`idx`, `id`) a toda la sala → el cofre larga un haz dorado enorme; `pirata` (`idx`, `cuenta`) solo a quien lo encontró → el cartel grande.
- `SF_PIRATA_CHANCE` (0 a 1) cambia la chance en el servidor, para probar (`SF_PIRATA_CHANCE=1`: cualquier cofre lo da). El admin también puede dar una ficha desde la pestaña *Admin* (queda en `registroAdmin`).

## Reclamar y usar

- `POST /api/tienda/pirata` ([[api.js]]) gasta una ficha y deja la tienda gratis **14 días** (`PIRATA.dias`) desde ese momento (`u.pirata.hasta`). Con una activa, otra ficha suma 14 días más.
- Mientras está activa, `comprar` cobra 0 y responde `gratis: true`; lo que se lleva así (también la mochila que trae un traje) queda en `u.pirata.reclamadas`.
- Lo reclamado gratis **no se puede vender ni entregar en un contrato** (si no, se convertiría en pavos). Si el admin saca esa skin, deja de estar marcada.
- No incluye el reroll, las cajas ni las apuestas: solo lo que se vende en la tienda del día (que sigue cambiando cada día).
- No se puede transferir: no hay ninguna acción para pasarla a otra cuenta.
- `publica(u).pirata` = `{ fichas, hasta, activa, queda, encontradas, reclamadas, dias }`. Las cuentas viejas sin el campo funcionan igual (`pirataDe` lo crea).

## Cómo se ve ([[pirata.js]], `public/pirata.css`)

- **Medalla**: rosa de los vientos dorada de 8 puntas (cada punta con una cara clara y una oscura), aro de bronce con remaches y una moneda naranja-dorada con una **F** (de *Final*). SVG hecho en código, sin imágenes.
- **Cartel en la partida** (`hallazgo`): viñeta dorada, destello, rayos de luz que giran detrás, título enorme **ACCESO PIRATA** en letras doradas con borde oscuro y la medalla girando en lugar de la O, *ENCONTRASTE* y la barra dorada **ACCESO A LA TIENDA PIRATA** que se abre del centro con rayos dorados y estelas naranjas que entran por los costados, chispas doradas que caen y la nota "Reclamalo en la tienda cuando termine la partida". Fanfarria y campanitas sintetizadas (`sfx.pirata` en [[audio.js]]). Dura unos 6 s.
- **Haz del cofre** (`cofrePirata` en [[loot.js]], `world.cofrePirata`): haz dorado de unos 70 m que mira a la cámara (textura propia, sin bruma, para que se vea dorado contra el cielo), anillo en el piso, destello y columna de chispas, unos 9 s. Lo ve toda la sala.
- **Pantalla "¡Acceso a la tienda pirata desbloqueado!"** (`pantallaDesbloqueo`): se abre sola al volver al menú o a la sala de espera si hay una ficha nueva (una vez por ficha, recordado en `localStorage` `sf-pirata-visto-<usuario>`). Fondo dorado con rayos y polvo que sube, texto a la izquierda, medalla grande flotando con brillo en el medio, título a la derecha y el botón **RECLAMAR**. Al reclamar: destello, la medalla gira, llueven chispas, sonido de monedas y botón *Ir a la tienda*. *Después* la deja para más tarde (botón *Saquear la tienda* en la tienda).
- **Tienda activa**: banda dorada *Tienda pirata activa* con la cuenta regresiva, precios tachados con **GRATIS**, tarjetas con borde dorado y botón *Reclamar gratis*. La pestaña Tienda brilla mientras haya una ficha o el acceso activo.

## Diferencias con el original

- Sin escuadras: en este juego no hay equipos, así que no se comparte con nadie.
- Se encuentra en cualquier cofre (no hay cofres especiales) y el cofre se pone dorado recién al abrirse.

## Pruebas

`node tools/pirata/pruebas.mjs`: la chance (400.000 cofres), fichas, 14 días, todo gratis, no se vende ni va a contratos, admin, guardado y cuentas viejas; el servidor de verdad con `SF_PIRATA_CHANCE=1` (con cuenta sale, sin cuenta no, haz para la sala, reclamar y comprar gratis). Con `CAPTURAS=carpeta` también la partida en el navegador: cartel, haz, pantalla de desbloqueo, reclamado, tienda gratis y celular. El servidor de la prueba usa `SF_JUGADORES_MAPA=30` (isla entera, así ningún cofre arranca abierto) y abre los cofres como el juego: `chestStart`, `CHEST_HOLD` segundos y `chest`. En el navegador, mientras se "mantiene" no se dibuja: con swiftshader cada cuadro tarda segundos y el `chest` llegaría pasado el margen del servidor.
