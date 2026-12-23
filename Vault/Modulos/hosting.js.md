# hosting.js

Volver a [[Inicio]] · [[server.js]] · [[Jugar online]]

Archivo: `servidor/hosting.js`. Lo usa [[server.js]]. Junta lo que el servidor necesita para correr en un hosting en la nube (Render gratis, ver [[Jugar online]]), separado del resto de `server.js`.

## Qué exporta

- `servirArchivo(req, res, file, tipo)`: manda un archivo de `public/` o de three con `Cache-Control: no-cache` y un `ETag` (sha1 del contenido). Si el navegador manda el mismo ETag en `If-None-Match` (también débil `W/` o en lista) contesta `304` vacío. Si acepta gzip y el archivo es `.html`, `.js`, `.css`, `.json`, `.glb`, `.svg` o `.txt` de más de 1 KB, lo manda comprimido. Guarda en memoria el archivo y su versión comprimida (gzip nivel 9 asíncrono, una vez por versión: se vuelve a leer si cambia la fecha o el tamaño). Contesta `HEAD` sin cuerpo.
- `salud(res, datos)`: JSON `{ ok: true, ...datos, uptime }` para `GET /salud` (el health check de Render).
- `latido(wss, ms = 25000)`: ping a cada WebSocket cada `ms`; el que no contestó el ping anterior se corta con `terminate()` (dispara el `close` normal de la sala). Sirve para los proxies que cortan conexiones calladas y para cerrar las que se cayeron sin avisar.
- `rutaPagina(url, crudo, juegos = JUEGOS)` (2026-12-02): qué página sirve cada dirección. `/` → `public/index.html` ([[Portada de juegos]]); la `ruta` de cada juego con `pagina` en `public/portada/juegos.js` → ese HTML (`/salto-final` → [[salto-final.html]]); la misma ruta con barra final redirige (302) sin la barra conservando el `?…`; `/?sala=CODIGO` (links de invitación de antes, cuando el juego estaba en `/`) redirige a `/salto-final?sala=CODIGO`; una carpeta (`/juegos/<id>/`) sirve su `index.html`. Devuelve `{ url }` o `{ redirigir }`.
- `ipDe(req)` (2026-12-23): la IP de quien se conecta. En Render (variable `RENDER`) o con `SF_PROXY=1` la lee de `CF-Connecting-IP`, `True-Client-IP` o la primera de `X-Forwarded-For`; si no, la de la conexión.
- `encabezadosSeguros(res)`: `nosniff`, `X-Frame-Options: SAMEORIGIN` y `Referrer-Policy` en todas las respuestas.
- `topeBots(totales, valor)`: el mayor total de `BOT_TOTALES` ([[opcionesBots.js]]) que no pasa `valor` (`SF_BOTS_MAX`); `null` sin variable.

## Medido (2026-11-26)

- Primera carga del juego por la red: 10,7 MB sin gzip → 6,9 MB con gzip. Recarga: 0,01 MB (todo 304).
- `three.module.js`: 1,31 MB → 0,27 MB. Los `.glb` con meshopt bajan entre 15 % (armas, personaje) y 85 % (animaciones).

## Pruebas

`node tools/hosting/pruebas.mjs`: PORT por variable, `/salud`, ETag y 304, gzip (y que se descomprima igual), HEAD, que no se salga de `public/`, que `/%` dé 400 sin tirar el servidor, el tope de bots por sala, el latido, [[render.yaml]] y las rutas de la portada (`/` es la portada, `/salto-final` el juego, las redirecciones de `/salto-final/` y `/?sala=…`). Más pruebas de las rutas y de la portada en el navegador: `node tools/portada/pruebas.mjs` (ver [[Portada de juegos]]). Ver [[Jugar online]].

## Brotli y jsDelivr (2026-12-23)

- `npm run comprimir` (`tools/hosting/comprimir.mjs`) deja en `.comprimidos/` los archivos comprimidos con brotli al máximo (unos 20 s; no va a git). Render lo corre al armar el servicio ([[render.yaml]]). `servirArchivo` los usa si el navegador acepta `br`; si no están, sigue con gzip. Exporta `COMPRIMIBLE`, `COMPRIMIDOS` y `etagDe`.
- Los modelos y sonidos pueden salir de jsDelivr: [[cdn.js]].
