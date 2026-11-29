# menu.js

Volver a [[Inicio]] · sistema: [[Cuentas, tienda y skins (sistema)]] · pantalla: [[index.html]]

Archivo: `public/js/menu.js` (2026-11-26). El menú principal con cuentas. Pide todo a la API ([[api.js]]) con el token en `Authorization: Bearer`, guardado en `localStorage` (`sf-token`).

- **Entrar / crear cuenta** (`#login`): aparece la primera vez; *Seguir como invitado* no vuelve a preguntar.
- Barra de arriba: pestañas, pavos (`#mPavos`, cuentan hacia arriba o abajo) y el usuario (`#btnCuenta`: estadísticas, movimientos y cerrar sesión).
- Pestañas: **Jugar** (el panel de siempre), **Tienda** (destacadas, del día, reloj hasta el cambio y reroll), **Casillero** (por tipo: equipar y vender), **Cajas** (probabilidades, *Ver qué trae* y la ruleta), **Apuestas** (cara o cruz y contrato) y **Admin** (solo la cuenta admin).
- A la derecha, la [[vitrina.js]] y el detalle de la skin elegida (`#detalle`) con *Comprar*, *Equipar* o *Vender* (vender pide tocar dos veces).
- Exporta `iniciarMenu()`, `sesion` (token y cuenta), `ponerCuenta(c)`, `avisoPavos(m)`, `abrirSobreSala()` (el casillero arriba de la sala de espera) y `colorDelJugador(c)`. Para pruebas: `window.__menu`.
- `#menu` lleva `data-pestana` con la pestaña abierta: el CSS usa `data-pestana="jugar"` para poner el personaje grande a la izquierda y el panel de jugar a la derecha (2026-11-28).
- **Vitrina en la sala de espera** (2026-11-28): `salaEnVitrina(lista)` (la llama [[main.js]] en `showLobby`) guarda a los de la sala. Un `MutationObserver` sobre `#menu` y `#lobby` decide dónde va el único canvas de la [[vitrina.js]]: con el menú a la vista, a la derecha del menú (`.m-lado`); con la sala a la vista y el menú cerrado, al fondo de la sala (`#salaEscena`) en modo sala; en la partida no dibuja.
- **[[Tienda pirata]]** (2026-11-29): `revisarPirata()` (en `ponerCuenta` y en el `MutationObserver`) abre la pantalla de "acceso desbloqueado" de [[pirata.js]] cuando hay una ficha nueva y se ve el menú o la sala (no en la partida); `abrirPirata()` la abre a mano (botón *Saquear la tienda*). Con el acceso activo la tienda muestra la banda dorada con la cuenta regresiva, **GRATIS** y *Reclamar gratis*; lo reclamado gratis no ofrece *Vender* ni aparece en el contrato. En *Admin*, *Dar acceso pirata*.
