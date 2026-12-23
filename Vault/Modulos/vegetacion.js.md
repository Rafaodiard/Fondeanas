# vegetacion.js

Volver a [[Inicio]] · lo usa [[world.js]] · pedido en [[Mejora grande del mundo]]

Archivo: `public/js/vegetacion.js` (2026-12-23). Árboles, arbustos, cactus y rocas hechos por código. Solo en el cliente (el servidor importa el módulo pero nunca lo dibuja). Reemplaza a `pino.glb`, `arbol.glb` y `roca.glb`, que se borraron.

- **Especies** (`ESPECIES`): roble, pino, álamo, ceibo, jacarandá, lapacho, abedul, sauce y palmera. `especieDe(t, bio, ruido)` la elige según el lugar: sauce en la ciénaga, palmera en las playas y el borde del desierto, pino donde `world.js` ya marcaba pino, jacarandás en los pueblos. No cambia nada de lo que comparten el servidor y los clientes (lugar, tamaño y choque de cada árbol).
- **Dos detalles** por modelo: completo (250 a 1600 triángulos) y simple (60 a 210). `modelo(especie, lejos)` los arma una vez, con índice para no repetir vértices.
- **`Bosque`**: dibuja una lista de plantas. Lo de lejos va en mallas instanciadas por zona de 200 m y especie; lo que está cerca de la cámara pasa a una malla por especie con el modelo completo, que se rearma cuando la cámara se movió 5 m (`actualizar`) o cuando cambió una planta (`tocar`). `hasta` es el campo de `NIVELES` con la distancia máxima ([[calidad.js]]).
- **Árboles pegados a la cámara** (`Bosque.despejar(cam)`, una vez por cuadro desde `world.actualizarVista` cuando hay jugador): la malla que tiene un árbol a menos de 9 m usa la variante `punteado` del material, que dibuja salteado lo que está cerca (hojas a menos de 6 m, tronco a menos de 3,4) para que no tape al personaje. Las demás siguen con el material de siempre, sin `discard`.
- **Choque aparte**: `geoChoque(especie)` arma el tronco y la copa simples e invisibles con los que se tiran los rayos del pico y los disparos. Las medidas tienen que respetar lo que valida el servidor en [[Pico y recursos]]: punto débil a 0,5-2,4 m de alto, pegado a un tronco de unos 0,4 m.
- **Material** (`materialPlanta`): hojas que se hamacan (`flex` por vértice, solo en el modelo completo; -1 = tronco, que tampoco toma el color de la instancia) y nieve arriba según `nieve` por instancia.
- `geoRoca(variante, lejos)` y `geoCactus(variante)`.

Pruebas: `node tools/mundo/pruebas.mjs`.
