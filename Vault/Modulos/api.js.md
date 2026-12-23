# api.js

Volver a [[Inicio]] · sistema: [[Cuentas, tienda y skins (sistema)]]

Archivo: `servidor/api.js` (2026-11-26, solo servidor). `crearApi(cuentas, { alCambiarCuenta, amigos })` devuelve el manejador de `/api/*` que usa [[server.js]]. JSON de hasta 8 KB; la sesión va en `Authorization: Bearer <token>`.

| Ruta | Qué hace |
|---|---|
| `POST /api/registro`, `/api/entrar` `{usuario, clave}` | crea o entra; devuelve `token` y `cuenta` |
| `POST /api/clave` `{actual, nueva}` | cambia la propia contraseña y cierra las otras sesiones |
| `POST /api/salir` | cierra la sesión |
| `GET /api/cuenta` | la cuenta |
| `POST /api/equipar` `{tipo, id, ranura}` | equipa (o `id: null` en mochila/envoltorio); con `tipo: 'baile'`, `ranura` es el lugar de la ruleta (0 a 5, opcional) y `id: null` lo vacía ([[Bailes]]) |
| `POST /api/tienda/comprar` `{id}`, `/api/tienda/reroll` | tienda |
| `POST /api/tienda/pirata` | reclama un acceso a la [[Tienda pirata]] (14 días todo gratis) |
| `POST /api/vender` `{id}` | vende |
| `POST /api/cajas/abrir` `{caja}` | premio, `repetida`, `reintegro`, `cinta`, `pos` |
| `POST /api/apuestas/moneda` `{monto, lado}`, `/api/apuestas/contrato` `{ids}` | apuestas |
| `GET /api/admin/usuarios?q=`, `/api/admin/usuario?u=` | admin: buscar y ver |
| `POST /api/admin/dar` `{usuario, pavos?, skin?}`, `/api/admin/quitar` `{usuario, skin}` | admin: dar y sacar |
| `/api/amigos`, `/api/amigos/*` | los atiende `servidor/amigos.js` ([[Cuenta única y amigos]]) |
| `POST /api/admin/clave` `{usuario, clave}` | admin: contraseña nueva para quien se la olvidó |

Códigos: 401 sin sesión, 402 sin pavos, 403 sin permiso, 404, 409 y 429 (demasiados intentos). 503 si hay demasiada gente entrando a la vez. Límites (2026-12-23): 8 contraseñas malas por minuto por cuenta y lugar (`SF_LIMITE_LOGIN`), 40 cada 15 minutos por cuenta desde cualquier lado, 400 pedidos de entrada por minuto y 150 registros cada 10 minutos por IP (alto a propósito: una escuela sale con una sola IP). La IP sale de `ipDe` ([[hosting.js]]). Cuando algo cambia una cuenta, `alCambiarCuenta` le avisa por WebSocket a esa persona (`cuenta`) y, si está en una sala de espera, actualiza sus skins para todos.
