# lucesLoot.js

Volver a [[Inicio]] · lo usa [[loot.js]] (`dibujarLucesLoot`) · ver [[Rendimiento]]

Archivo: `public/js/lucesLoot.js` (2026-12-23). Una malla instanciada de cuadrados y una nube de puntos con las luces de todos los cofres y objetos del piso.

- `crearLucesLoot(scene, formas)`: arma las dos mallas. Las tres formas (radial, haz, anillo) van en los canales de una sola textura.
- En cada cuadro: `empezar()`, `luz(modo, forma, x, y, z, ancho, alto, color, opacidad, suma)` y `chispa(...)` por cada una, y `terminar()`. `MODO`: `PISO` acostada, `HALO` de frente a la cámara, `HAZ` parada y girando hacia la cámara.
- Topes: 768 luces y 4096 chispas; lo que pasa de ahí no se dibuja.
- El destello y la ráfaga al abrir un cofre y el haz de la [[Tienda pirata]] siguen siendo mallas propias en [[loot.js]].
