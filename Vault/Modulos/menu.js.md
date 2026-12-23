# menu.js

Volver a [[Inicio]] · sistema: [[Cuentas, tienda y skins (sistema)]] · pantalla: [[salto-final.html]]

Archivo: `public/js/menu.js` (2026-11-26). El menú principal con cuentas. Pide todo a la API ([[api.js]]) con la sesión de `public/cuenta/sesion.js`, la misma que usan la portada y los demás juegos, y monta el botón de amigos en la barra (`#amigosMenu`) y en la sala (`#amigosSala`): [[Cuenta única y amigos]].

- **Entrar / crear cuenta** (`#login`): aparece la primera vez; *Seguir como invitado* no vuelve a preguntar.
- Barra de arriba: pestañas, pavos (`#mPavos`, cuentan hacia arriba o abajo) y el usuario (`#btnCuenta`: estadísticas, movimientos y cerrar sesión).
- Pestañas: **Jugar** (perfil con nombre, nivel y números a la izquierda; tarjeta del modo y botones a la derecha), **Tienda** (`#tDest` con 2 grandes y `#tDia` con 6, reloj hasta el cambio y volver a sortear), **Casillero** (por tipo: equipar y vender), **Cajas** (probabilidades, *Ver qué trae* y la ruleta), **Apuestas** (cara o cruz y contrato) y **Admin** (solo la cuenta admin).
- La [[vitrina.js]] y el detalle de la skin elegida (`#detalle`) con *Comprar*, *Equipar* o *Vender*. En la tienda es una **ficha a pantalla completa** (clase `con-ficha` y `rN` en `#menu`, se sale con *Volver a la tienda* o Esc).
- Exporta `iniciarMenu()`, `sesion` (token y cuenta), `ponerCuenta(c)`, `avisoPavos(m)` (devuelve lo ganado y el nivel de antes y de ahora, para la pantalla final de [[hud.js]]), `abrirSobreSala()` (el casillero arriba de la sala de espera) y `colorDelJugador(c)`. Para pruebas: `window.__menu`.
- `#menu` lleva `data-pestana` con la pestaña abierta: el CSS usa `data-pestana="jugar"` para poner el personaje grande al medio.
- **Vitrina en la sala de espera** (2026-11-28): `salaEnVitrina(lista)` (la llama [[main.js]] en `showLobby`) guarda a los de la sala. Un `MutationObserver` sobre `#menu` y `#lobby` decide dónde va el único canvas de la [[vitrina.js]]: con el menú a la vista, a la derecha del menú (`.m-lado`); con la sala a la vista y el menú cerrado, al fondo de la sala (`#salaEscena`) en modo sala; en la partida no dibuja.
- **[[Tienda pirata]]** (2026-11-29): `revisarPirata()` (en `ponerCuenta` y en el `MutationObserver`) abre la pantalla de "acceso desbloqueado" de [[pirata.js]] cuando hay una ficha nueva y se ve el menú o la sala (no en la partida); `abrirPirata()` la abre a mano (botón *Saquear la tienda*). Con el acceso activo la tienda muestra la banda dorada con la cuenta regresiva, **GRATIS** y *Reclamar gratis*; lo reclamado gratis no ofrece *Vender* ni aparece en el contrato. En *Admin*, *Dar acceso pirata*.


## Bailes (2026-11-28)

- En el casillero, pestaña Bailes: arriba la ruleta de 6 lugares (`ruletaCasillero`, botones `.rl-ranura`); tocar uno lo elige (`ranuraBaile`) y ✕ lo vacía. Las tarjetas que están en la ruleta dicen *✔ Lugar N*.
- Detalle de un baile tuyo: *Poner en la ruleta* (en el lugar elegido o el primero libre), *Pasar al lugar N* (si ya está en otro lugar: se cambian) o *En la ruleta* + *Sacar de la ruleta*, y *Vender*. Manda `POST /api/equipar` con `tipo: 'baile'` y `ranura`.
- `fotoSkin(id)`: la foto de una skin desde la vitrina, para la ruleta de la partida ([[ruletaBailes.js]]). Ver [[Bailes]].

## Menú nuevo (2026-12-23)

- `nivelDe(stats)`: nivel, XP y cuánto falta, calculados con las estadísticas de la cuenta; solo para mostrar, no da nada. Lo usan el perfil (`dibujarPerfil`) y `#btnCuenta`.
- `mantener(boton, …)`: comprar pide mantener apretado 600 ms. `seguro(boton, …)`: vender y otras acciones piden un segundo toque, que se desarma a los 3 s.
- `festejar` / `mostrarPremio`: pantalla del premio al comprar, abrir una caja o firmar un contrato (`#ruleta`, `#rlPremio.ver`) con *Equipar* y *Seguir*.
- Cajas: dibujo SVG propio de cada una ([[cajasDibujo.js]]) con tres skins que puede dar asomadas (`asomadas`), barra de probabilidades y solo las rarezas que esa caja puede dar. La ruleta hace un tic por cada lugar que pasa y se puede saltar.
- Cara o cruz: recuerda el lado y el monto, con montos rápidos. Contrato: 5 lugares que se van llenando.
- El reloj de la tienda usa la hora del servidor (`sesion.desfase`, del encabezado `Date`), no la de la compu.
- Doble clic en el casillero equipa; Esc cierra la capa de arriba. Los sonidos salen de [[sonidoMenu.js]] y [[audio.js]]. Estilos en `public/menu.css`.

## Desafíos y destacada (2026-12-23)

- `dibujarDesafios()` llena `#jDesafios` con los tres de [[desafios.js]]; `avanzoDesafio(m)` lo actualiza cuando [[main.js]] recibe el mensaje `desafio`. `dibujarDestacada()` llena `#jDestacada` con lo más raro de la tienda de hoy que no tengas (primero trajes) y abre su ficha.
- `#jModos` (solos, dúos, escuadrones) lo arma [[main.js]]: cambia la opción `modoEquipos`, con la que se crea la sala.

## Casillero y cuenta (2026-12-23, segunda pasada)

- `vistaCas` (guardado en `sf-casillero` del navegador): orden (rareza, últimas, nombre), filtro por rareza y si se ven las que faltan. `dondeConsigo(s)` dice si está en la tienda de hoy o en qué cajas sale.
- Sin nada elegido, el detalle muestra *Llevás puesto*. Los lugares vacíos (mochila, envoltorio) tienen su ícono.
- La cuenta muestra los últimos movimientos con ícono, hace cuánto fue y los pavos.
