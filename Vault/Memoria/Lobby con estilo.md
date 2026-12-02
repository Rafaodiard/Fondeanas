# Lobby con estilo

Volver a [[Índice de memoria]] · resultado en [[salto-final.html]], [[menu.js]] y [[vitrina.js]]

**2026-11-28 · Rafael**

- "mejora visualmente el lobby".

**2026-11-28 · coordinador del proyecto (al pasar el pedido)**

- Mejorar el aspecto del menú y la sala (fondo, tipografía, botones, personaje en vista previa, animaciones sutiles, estilo tipo Fortnite, responsive) sin romper nada. Otro thread estaba optimizando el rendimiento al mismo tiempo.

**2026-11-28 · Claude (al hacer el pedido)**

- "Lobby" se tomó como el menú principal y la sala de espera (lo que se ve antes de saltar). La tienda, el casillero, las cajas y las apuestas heredan los botones y la fuente nuevos pero no se rediseñaron.
- Fuente de títulos y botones: **Anton** (Google Fonts, licencia OFL), guardada en el repo (`public/fonts/`) para no depender de otro sitio (por ejemplo, si la red de la escuela lo bloquea). El texto chico sigue con la fuente del sistema para que se lea bien.
- Como en el género: en la pestaña Jugar el personaje va grande con rayos de luz detrás y el panel a la derecha; en la sala de espera se ven los de la sala en 3D, uno al lado del otro con su nombre arriba (hasta 5; vos al medio).
- Rendimiento: la sala reusa el canvas y el renderer de la vitrina del menú (no abre otro contexto WebGL), el fondo animado es solo CSS (transform), no se usa `backdrop-filter`, y con `prefers-reduced-motion` no se mueve nada.
