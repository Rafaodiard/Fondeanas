# Compus flojas

Volver a [[Índice de memoria]] · ver [[Rendimiento]] y [[calidad.js]]

**2026-12-01 · Rafael**

En su compu el juego anda a 0-10 FPS. Pidió: "Hace que lo que no ves no se renderice, optimizalo lo mejor que puedas, que pueda correr en cualquier compu casi". Ya estaba hecha la optimización del 2026-11-28 ([[Optimizar el juego]]).

Qué se decidió (Claude, mismo día):

- La calidad gráfica pasa a **Automática por defecto**: arranca según la placa de video y baja o sube sola según los FPS. Se sumaron dos niveles más livianos que Baja: **Muy baja** y **Mínima** (menos resolución, sin sombras, niebla más cerca, cofres/loot/autos solo de cerca).
- A todos los que tenían guardada otra calidad se les vuelve a poner Automática **una sola vez** (antes Alta era el valor por defecto y casi nadie la había tocado a propósito). Después se respeta lo que elijan.
- Si el navegador dibuja sin placa de video (aceleración por hardware apagada) se avisa cómo prenderla, porque eso solo puede dar 0-10 FPS en cualquier compu.
- "Lo que no ves" = fuera de la pantalla, más lejos que la distancia de dibujo o tapado por paredes y terreno. Lo tapado se recorta en lo chico (cofres, loot, autos, jugadores); las casas y el terreno se recortan por distancia y por pantalla, no por tapado.
- En alta, el recorte no tiene que cambiar la imagen (se revisa píxel por píxel en `tools/rendimiento/recorte.mjs`).
- Se mergeó sin regenerar el grafo de graphify, como en la tanda del 2026-11-25 (ver [[Graphify de la PC de Rafael]]).
