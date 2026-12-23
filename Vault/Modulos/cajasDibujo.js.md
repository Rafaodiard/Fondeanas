# cajasDibujo.js

Volver a [[Inicio]] · lo usa [[menu.js]] · las cajas están en [[tienda.js]]

Archivo: `public/js/cajasDibujo.js` (2026-12-23). `dibujoCaja(id)` devuelve el SVG del cajón: madera con estrella (recluta), metal con rayas de peligro (arsenal), monstruo (salvaje), regalo con moño (fiesta) y oro con corona (leyenda).

- Cada caja (`CAJONES`) define los colores de la tapa y lo pintado en cada cara, en un rectángulo de 80 × 70 que se acuesta con una matriz.
- La tapa es el grupo `.tapa` y el interior `.boca`: [[menu.js]] y `public/menu.css` la levantan al pasar el mouse y cuando la ruleta para. Una caja nueva sin dibujo usa el de recluta.
