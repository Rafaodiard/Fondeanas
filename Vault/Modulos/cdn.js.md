# cdn.js

Volver a [[Inicio]] · [[hosting.js]] · [[assets.js]] · sistema: [[Muchos jugadores a la vez]]

Dos archivos: `servidor/cdn.js` y `public/juegos/comun/cdn.js`. Los modelos y sonidos salen de jsDelivr (una copia gratis de los repos públicos de GitHub) en vez de gastar los datos de Render.

- Servidor: `crearCdn(publico, env)`. En Render usa el repo y el commit que Render le dice (`RENDER_GIT_REPO_SLUG`, `RENDER_GIT_COMMIT`), así que siempre son los archivos de esa versión. `redirigir(req, ruta)` manda con un 302 los `.glb`, `.mp3`, `.ogg` y `.wav` de 20 KB o más, solo a los navegadores que ya probaron que les anda (cookie `cdn`). `?local` pide el archivo al servidor igual. `calentar()` los pide una vez 30 s después de arrancar para que jsDelivr los tenga listos. `/cdn.json` dice qué probar.
- Navegador: `cdnListo` baja un archivo de prueba y, si llega bien en menos de 1,5 s, pone la cookie. Si la red lo bloquea (por ejemplo la de la escuela), todo sale del servidor como antes. `traerModelo(loader, ruta)` es lo que tiene que usar cada juego para bajar sus modelos: espera la prueba y, si uno falla, lo pide de nuevo con `?local`. Lo usan [[assets.js]], [[Gran Tropezón]] y [[Kartazo]].
- `CDN=0` lo apaga; `SF_CDN=<dirección>` lo prende afuera de Render con otra dirección.

Funciona solo con el repo público. Pruebas: `node tools/hosting/cdn_navegador.mjs` y `node tools/red/reparto.mjs`.
