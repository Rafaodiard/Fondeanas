# hojas.js

Volver a [[Inicio]] · lo usan [[world.js]] (`buildTrees`) y [[main.js]] (`world.hojasCerca`)

Archivo: `public/js/hojas.js`. Los árboles pegados a la cámara no tapan la pantalla: las hojas a menos de 6 m de la cámara y los troncos a menos de 3,4 m se dibujan con un punteado que se abre al acercarse.

- `crearHojas([{ im, arboles, tronco }])` devuelve una función que se llama una vez por cuadro con la posición de la cámara. Solo las mallas de la zona que tiene un árbol a menos de 9 m usan el material con `discard`; las demás siguen con el de siempre, para no perder rendimiento.
