# efectos.html

Volver a [[Inicio]]

Archivo: `public/efectos.html` (2026-12-23). Vitrina de los efectos de [[estallidos.js]] (se abre en `/efectos.html` con el servidor levantado): un botón por efecto, velocidad para verlos en cámara lenta y repetir.

- `?quieto` esconde el panel y deja `window.EFECTOS` para scripts: `lista`, `ver(nombre, segundos)`, `camara(...)`.
- `node tools/efectos/vitrina.mjs carpeta [efecto…]` saca una tira de fotos por efecto en distintos momentos (`TIEMPOS`, `ANCHO`, `ALTO`).
