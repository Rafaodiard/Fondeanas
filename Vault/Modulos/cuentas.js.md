# cuentas.js

Volver a [[Inicio]] · sistema: [[Cuentas, tienda y skins (sistema)]]

Archivo: `servidor/cuentas.js` (2026-11-26, solo servidor). Clase `Cuentas`: registro, sesiones, pavos, skins, tienda, cajas, apuestas, premios por partida y admin.

- `new Cuentas({ carpeta })` guarda en `<carpeta>/cuentas.json` (escritura atómica: archivo temporal y renombrar). Un archivo roto se copia aparte y se arranca de cero. `new Cuentas({ almacen })` + `await cargar()` usa otro lugar ([[almacenPg.js]]).
- `guardar()` junta los cambios (150 ms, 400 ms con almacén); `guardarYa()` devuelve una promesa.
- `registrar`, `entrar` (si el usuario no existe igual calcula un hash, para no delatar usuarios), `deToken`, `salir`, `asegurarAdmin(usuario, clave)`.
- Seguridad (2026-12-23, ver [[Seguridad y trampas]]): `registrar` rechaza malas palabras ([[nombres.js]]), nombres reservados (`admin`, `moderador`…) y contraseñas fáciles, salvo para la cuenta admin de las variables. Las cuentas y sesiones que ya existían siguen valiendo. `cambiarClave(u, actual, nueva, token)` cierra las otras sesiones; `ponerClave(admin, usuario, nueva)` es para quien se la olvidó; `cerrarSesiones`; a lo sumo 10 sesiones por cuenta. `asegurarAdmin` cierra las sesiones viejas si cambia la clave o si la cuenta recién pasa a ser admin, y deja una sola cuenta admin (`soloAdmin`). `sanear()` pone en 0 un saldo que no es un número.
- Los scrypt van de a uno (`enCola`); con 150 esperando, `saturado()` hace que la API conteste 503.
- `publica(u)`: lo que ve el dueño (pavos, skins, equipo, tienda, estadísticas, historial y `pirata`).
- [[Tienda pirata]] (2026-11-29): `tirarPirata(u)` (al abrir un cofre, chance `pirataChance`, por defecto `PIRATA.chance`; el servidor la cambia con `SF_PIRATA_CHANCE`), `activarPirata(u)`, `pirataActiva`, `dePirata`, `pirataPublica`. Con la tienda pirata activa `comprar` cobra 0; lo reclamado así no se vende ni va a contratos. `dar(admin, nombre, { pirata: true })` da una ficha.
- `comprar`, `reroll`, `equipar`, `vender`, `abrirCaja`, `moneda`, `contrato`, `premiar` (pavos de la partida del battle royale, hasta `PREMIOS.maxDia` por día en `u.partidasHoy = { dia, pavos }`; al llegar devuelve `tope: true`), `premiarJuego` (los de los demás juegos, con tope diario: [[Cuenta única y amigos]]).
- Admin: `listar(q)`, `ver`, `dar(admin, usuario, { pavos, skin })`, `quitar`, con registro.
- `hashClave` / `claveCorrecta`: scrypt con sal al azar.

## Bailes (2026-11-28)

- `equipar(u, 'baile', id, ranura)` pasa a `equiparBaile`: pone el baile en el lugar `ranura` (0 a 5) de `equipo.bailes`; sin lugar va al primero libre (o al primero si está llena); si ya estaba en otro lugar se cambian; `id: null` vacía el lugar. Siempre asigna un arreglo nuevo (nunca toca el inicial compartido). `equipar` con tipo `bailes` es un error.
- Vender un baile (`sacarSkin`) lo saca de la ruleta. Ver [[Bailes]].
