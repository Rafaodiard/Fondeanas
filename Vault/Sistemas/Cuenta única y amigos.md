# Cuenta única y amigos

Volver a [[Inicio]] · pedido en [[Cuenta única (pedido)]] · cuentas: [[Cuentas, tienda y skins (sistema)]] · salas: [[Salas de los juegos]]

El mismo usuario, los mismos pavos y los mismos amigos en la portada y en todos los juegos (2026-12-23).

## Archivos

- `public/cuenta/sesion.js`: `sesion` (`cuenta`, `token`, `alCambiar(f)`, `lista`, `api`, `entrar`, `registrar`, `salir`, `poner`, `desfase`). Guarda el token en `localStorage` con la clave de siempre, `sf-token`: **no cambiarla**, o todos tendrían que volver a entrar. Entrar o salir en una pestaña vale en las demás.
- `public/cuenta/panel.js`: `montarCuenta(elemento, { soloAmigos, texto })` dibuja el botón de cuenta, pavos y amigos; `abrirLogin(modo)` abre la ventana para entrar y `abrirCambiarClave()` la de cambiar la contraseña (también en el menú del battle royale). Trae solo su estilo, `public/cuenta/cuenta.css` (clases `c-`).
- `servidor/amigos.js`: clase `Amigos`. La lista queda en la cuenta (`u.amigos = { lista, recibidas, enviadas }`); quién está conectado y las invitaciones, solo en memoria.
- `lugares()` en [[server.js]]: en qué sala está cada cuenta, juntando el battle royale y `lugares()` de cada juego de [[Salas de los juegos]].

## Rutas (con sesión)

`GET /api/amigos` devuelve `amigos` (`usuario`, `conectado`, `lugar`), `recibidas`, `enviadas`, `invitaciones` y `lugar` (el propio). `POST /api/amigos/pedir`, `aceptar`, `sacar` (también rechaza o cancela), `invitar` y `descartar`, con `{usuario}`.

## Reglas

- Hasta 100 amigos y 50 pedidos sin responder. Si los dos se piden, quedan amigos.
- Conectado: está en una sala o la página preguntó hace menos de 45 s. La página pregunta cada 15 s y solo si el botón se ve: en plena partida no pide nada.
- Una invitación vale 3 minutos y mientras quien invitó siga en esa sala. *Unirme* abre `<ruta del juego>?sala=CODIGO&amigo=1`; con `amigo`, el battle royale entra directo.

## Pavos de los demás juegos

`premiar(sala, j, { partida, puesto, detras })` de `crearSalas` llama a `premiarJuego` de [[cuentas.js]], que usa `premioJuego` y `PREMIOS_JUEGO` de [[tienda.js]]: 20 por jugar, 12 por persona y 2 por bot que quedó atrás (hasta 10 de cada uno), 100 por ganar o 25 contra solo bots, con tope de 1.500 por día. La misma `partida` no paga dos veces y otra pestaña con la misma cuenta no cuenta como rival. Los números de cada juego quedan en `u.juegos[id]`; lo ganado en el día, en `u.juegosDia`.

## Cómo lo usa un juego nuevo

1. `import { montarCuenta } from '/cuenta/panel.js'` y montarlo en el menú y en la sala.
2. Entrar a la sala si la dirección trae `?sala=CODIGO`.
3. En el servidor, llamar a `premiar` una vez por persona al terminar.

## Pruebas

- `node tools/cuentas/amigos.mjs`: amigos, invitaciones, pavos, cuentas de antes y la API.
- `node tools/cuentas/navegador.mjs`: portada, panel, celular, entrar a la sala del amigo y cerrar sesión en otra pestaña.
- `node tools/cuentas/juegos.mjs`: con dos cuentas en Gran Tropezón y en Kartazo: invitar, *Unirme*, jugar, cobrar los pavos y verlos en la portada y en Fortnine.
