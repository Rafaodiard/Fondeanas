# Portada de juegos

Volver a [[Inicio]] · juego: [[salto-final.html]] · rutas: [[hosting.js]] · pedido en [[Página de juegos (pedido)]]

Desde el 2026-12-02 la página principal (`/`) es una lista de juegos y Fortnine vive en `/salto-final`. Los juegos que se agreguen después se suman a la misma lista.

## Archivos

- `public/index.html`: la portada (barra con el nombre del sitio y cuántos juegos hay y la cuenta con pavos y amigos ([[Cuenta única y amigos]]), juego destacado, *Todos los juegos* y pie). Sin JavaScript muestra un link directo a Fortnine.
- `public/portada/juegos.js`: **la lista** (`JUEGOS`) y el nombre y el lema del sitio (`SITIO`, hoy "Pochoclo Arcade"; en el logo la última palabra va en dorado y con una sola palabra se agrega "Juegos"). Cada juego: `id`, `nombre`, `tipo`, `descripcion`, `imagen` (16:9, relativa a `public/`), `ruta`, `pagina` (opcional: el HTML dentro de `public/` cuando la ruta no es una carpeta), `etiquetas`, `color`, `destacado` (opcional) y `proximamente` (opcional: se ve pero no se puede entrar). La lee también el servidor ([[hosting.js]] `rutaPagina`) para saber qué HTML sirve cada ruta.
- `public/portada/portada.js`: arma el destacado (el que tiene `destacado: true`, o el primero) y una tarjeta por juego, más la tarjeta *Más juegos en camino* al final. Escapa los textos antes de meterlos en el HTML. Deja `window.PORTADA` para las pruebas.
- `public/portada/portada.css`: estilo (fondo azul con grilla suave, fuente Anton de `public/fonts/` como en el menú de Fortnine, botón *Jugar* amarillo con brillo, tarjetas con el color del juego arriba). En 640 px o menos el destacado pone la imagen arriba y el texto abajo, y el botón ocupa todo el ancho. Con *reducir movimiento* no se anima nada.
- `public/portada/img/salto-final.jpg`: portada de Fortnine (1280×720), sacada del juego de verdad con `node tools/portada/captura.mjs` (partida sola, calle principal de Altoplaza, sin HUD).

- `public/portada/img/obstaculos.jpg`: portada de [[Gran Tropezón]], sacada con `node tools/obstaculos/captura.mjs`.
- `public/portada/img/karts.jpg`: portada de [[Kartazo]], sacada con `node tools/karts/capturas.mjs portada`.

## Cómo sumar un juego

1. Poner sus archivos en `public/juegos/<id>/` con su `index.html` (ruta `"/juegos/<id>/"`), o un HTML suelto en `public/` con `pagina` y una ruta sin barra final.
2. Agregar su objeto en `JUEGOS` con una imagen en `public/portada/img/`.
3. Correr `node tools/portada/pruebas.mjs`: revisa ids únicos, rutas, que la imagen y la página existan y que el servidor las sirva.
4. Si tiene salas online, su servidor va en `servidor/juegos/<id>.js` y se anota en `servidor/juegos/indice.js` (ver [[Salas de los juegos]]).
5. Montar el botón de la cuenta y los amigos (ver [[Cuenta única y amigos]]).

## Volver desde el juego

El menú de [[salto-final.html]] tiene **← Juegos** (`#btnJuegos`, estilo `.m-juegos` en `public/menu.css`) que lleva a `/`. Se esconde cuando el menú está abierto arriba de la sala (`.menu2.sobre-sala`) para no salir de la sala sin querer.

## Pruebas

`node tools/portada/pruebas.mjs` (con `CAPTURAS=carpeta` guarda capturas): la lista y las rutas en Node; en el navegador, que la portada muestre el destacado y las tarjetas, que las imágenes carguen, que *Jugar* abra `/salto-final` y el juego cargue y cree una sala, que *← Juegos* vuelva, que `/?sala=CODIGO` entre con el código puesto, que no haya errores en la consola y que en el celular no haya scroll de costado.
