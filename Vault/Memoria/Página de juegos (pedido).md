# Página de juegos (pedido)

Volver a [[Índice de memoria]] · resultado en [[Portada de juegos]], [[salto-final.html]] y [[hosting.js]]

**2026-12-02, Rafael:** "Quiero que transformes la página en una página de juegos, que en la página principal haya una lista con los juegos y cuando entrás a Fortnite te manda a lo que hay hoy. Después vamos a agregar juegos."

## Qué se decidió (Claude, 2026-12-02)

- La portada (`/`) lista los juegos; "Fortnite" es **Salto Final** (el nombre propio del juego en ese momento; desde el 2026-12-23 es **Fortnine**, ver [[Nombre del juego]]) y ahora vive en **`/salto-final`**, sin cambiar nada de cómo se juega (cuentas, tienda, salas por código, bots, online en Render).
- La lista está en un solo archivo, `public/portada/juegos.js`, para que sumar un juego sea agregar un objeto. El servidor lee la misma lista para las rutas.
- Los links de invitación de antes (`/?sala=CODIGO`) siguen andando: redirigen a `/salto-final?sala=CODIGO`.
- El menú del juego tiene **← Juegos** para volver a la portada.
- El nombre del sitio en la portada quedó primero **"Fondeanas"** (el nombre del repo) porque Rafael no dio uno; se cambia en `SITIO` de `juegos.js`.
- **2026-12-03, Rafael:** "cambiale el titulo, ponele algo random pero distinto". Claude eligió **"Zapallo Games"**: logo ZAPALLO + GAMES (la última palabra en dorado) y título de la pestaña "Zapallo Games". El repo y el juego Salto Final no cambiaron de nombre.
- **2026-12-03, Rafael:** "otro nombte" (otro nombre random). Claude eligió **"Pochoclo Arcade"**: logo POCHOCLO + ARCADE y pestaña "Pochoclo Arcade". Es el nombre vigente.
- Al final de la lista va siempre una tarjeta *Más juegos en camino*.
- [[render.yaml]] no cambió: el health check sigue en `/salud` y el servicio es el mismo.
- **2026-12-23, Rafael:** "Cambia la portada de Fortnite, pone algo más épico". Claude lo tomó como la imagen de Fortnine en la lista de juegos: antes era una captura del recluta de espaldas en Altoplaza y ahora es una escena armada con los personajes, la isla y el bus del juego (`tools/portada/epica.mjs`). También se corrigió el dorado del nombre, que se veía apagado porque la sombra se pintaba encima.
