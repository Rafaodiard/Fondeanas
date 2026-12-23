# interpolar.js

Volver a [[Inicio]] · [[Protocolo de red]] · sistema: [[Red y cortes de conexión]]

Archivo: `public/js/interpolar.js`. Movimiento parejo de los demás jugadores, sin Three.js. Lo usa [[main.js]] (`o.pista` de cada jugador, en `updateOthers`).

- `crearPista()`: guarda los últimos estados de un jugador con el reloj del que los mandó (`c`). `agregar(c, llegada, m)`, `ver(ahora, sale)` (escribe `x, y, z, r, i` en `sale` y devuelve el estado que toca mostrar), `reiniciar()`, `retraso`.
- El retraso se acomoda solo: 1,25 veces lo que hay entre estados más lo que se atrasan los paquetes, entre 70 y 320 ms (`RED`). Con una conexión pareja da unos 85 ms. Cambia de a poco (un 10 % más lento o más rápido) para que no se note.
- Si no llega nada sigue de largo 130 ms con la última velocidad y frena. Un salto de más de 95 m/s aparece en el lugar en vez de recorrerse.

Pruebas: `node tools/red/interpolar.mjs` (una corrida con paquetes que se atrasan y se pierden: la velocidad que se ve varía menos de 1,5 m/s).

Desde 2026-12-23 los que están lejos llegan menos seguido ([[reparto.js]]): el intervalo entre estados se mide solo cuando la posición cambió, así alguien que estuvo quieto no arranca atrasado. Medido con los tres ritmos: corriendo a 7,5 m/s se ve entre 6,75 y 8,25.
