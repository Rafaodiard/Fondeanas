# pasto.js

Volver a [[Inicio]] · lo usa [[world.js]] · pedido en [[Mejora grande del mundo]]

Archivo: `public/js/pasto.js` (2026-12-23). Pasto, flores y juncos alrededor de la cámara. No choca, no tapa disparos y solo existe en el cliente.

- **Cómo funciona**: una grilla fija de matas acompaña a la cámara. El shader ubica cada mata siempre en los mismos lugares del mapa, la apoya en la altura del terreno (`uSuelo`, la misma cuenta que `terrainHeight`), la tiñe con el color del suelo y la hace desaparecer de a poco en el borde. Se aplasta donde pisa el jugador.
- **`mapaPasto(world)`**: textura de 1 píxel por metro con el color y cuánto pasto crece. Es 0 en calles, plazoletas, estructuras, rocas grandes, arena, nieve, roca y agua; un valor chico marca los juncos de la ciénaga y del río.
- **Capas** (`CAPAS`): matas tupidas cerca, más ralas y anchas a media distancia y lejos, flores por manchones y juncos (solo se mandan si hay alguno cerca).
- **Costo**: el radio sale de `pasto` en `NIVELES` ([[calidad.js]]): nada en Mínima y Muy baja, 22 m en Baja (hasta 26 mil triángulos), 40 m en Media (83 mil) y 60 m en Alta (182 mil). La prueba `node tools/mundo/pruebas.mjs` controla esos topes.
