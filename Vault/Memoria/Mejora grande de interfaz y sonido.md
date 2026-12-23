# Mejora grande de interfaz y sonido

Volver a [[Índice de memoria]] · resultado en [[audio.js]], [[sonidos.js]] y [[sonidoJuego.js]] · ver también [[Mejora grande de personajes]]

**2026-12-22 · Rafael**

"Necesito que mejores muchisimo el juego. Pone agentes de claude a analizar y hace todos los cambios que necesites. Mejora las animaciones, modelos, jugabilidad etc. Quiero que quede lo mas parecido al juego original. Tomate todo el tiempo que necesites para hacerlo, no tengo problema con gastar tokens o tiempo, prioriza la calidad."

Esta nota es la parte de interfaz y sonido.

**2026-12-22 · Claude (análisis y decisiones)**

- Parecido en estilo y mecánicas, con nombres, diseños, música y sonidos propios: nada copiado.
- Sonido: antes no se sabía de dónde venía un tiro ni se oían los pasos de los rivales. Se rehízo con posición, distancia y un volumen por canal, sin archivos para descargar.
- Orden: 1) sonido, 2) pantalla de la partida (vida, inventario, daño, eliminaciones, victoria), 3) menú, sala y tienda, 4) música de fondo.

**2026-12-23 · Claude (pantalla de la partida)**

- El HUD se sacó de [[main.js]] a [[hud.js]]. Antes rehacía el HTML de los carteles en cada cuadro; ahora solo escribe lo que cambia, por las compus flojas.
- Las medidas siguen el tamaño de la ventana, para que en las pantallas chicas de la escuela no se pise nada (probado en 1920 × 1080, 1366 × 768, 1280 × 600 y 1024 × 768).
- El daño seguido al mismo rival se suma en un número por defecto; se puede apagar.
