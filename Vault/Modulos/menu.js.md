# menu.js

Volver a [[Inicio]] · sistema: [[Cuentas, tienda y skins (sistema)]] · pantalla: [[index.html]]

Archivo: `public/js/menu.js` (2026-11-26). El menú principal con cuentas. Pide todo a la API ([[api.js]]) con el token en `Authorization: Bearer`, guardado en `localStorage` (`sf-token`).

- **Entrar / crear cuenta** (`#login`): aparece la primera vez; *Seguir como invitado* no vuelve a preguntar.
- Barra de arriba: pestañas, pavos (`#mPavos`, cuentan hacia arriba o abajo) y el usuario (`#btnCuenta`: estadísticas, movimientos y cerrar sesión).
- Pestañas: **Jugar** (el panel de siempre), **Tienda** (destacadas, del día, reloj hasta el cambio y reroll), **Casillero** (por tipo: equipar y vender), **Cajas** (probabilidades, *Ver qué trae* y la ruleta), **Apuestas** (cara o cruz y contrato) y **Admin** (solo la cuenta admin).
- A la derecha, la [[vitrina.js]] y el detalle de la skin elegida (`#detalle`) con *Comprar*, *Equipar* o *Vender* (vender pide tocar dos veces).
- Exporta `iniciarMenu()`, `sesion` (token y cuenta), `ponerCuenta(c)`, `avisoPavos(m)`, `abrirSobreSala()` (el casillero arriba de la sala de espera) y `colorDelJugador(c)`. Para pruebas: `window.__menu`.

## Bailes (2026-11-28)

- En el casillero, pestaña Bailes: arriba la ruleta de 6 lugares (`ruletaCasillero`, botones `.rl-ranura`); tocar uno lo elige (`ranuraBaile`) y ✕ lo vacía. Las tarjetas que están en la ruleta dicen *✔ Lugar N*.
- Detalle de un baile tuyo: *Poner en la ruleta* (en el lugar elegido o el primero libre) o *En la ruleta* + *Sacar de la ruleta*, y *Vender*. Manda `POST /api/equipar` con `tipo: 'baile'` y `ranura`.
- `fotoSkin(id)`: la foto de una skin desde la vitrina, para la ruleta de la partida ([[ruletaBailes.js]]). Ver [[Bailes]].
