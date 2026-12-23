# Granadas

Volver a [[Inicio]] · datos en `CONSUMABLES` de [[items.js]] (`tira`) · código en [[lanzables.js]], [[granadas.js]] y [[granadas.js (servidor)]]

| | Explota | Efecto | Radio | Por lugar |
|---|---|---|---|---|
| Granada | a los 2,6 s | hasta 100 de daño (375 a construcciones y piezas del mapa) | 4 m | 6 |
| Granada de impulso | 0,3 s después de tocar algo (o a los 3 s) | empuja a 25 m/s a todos los que están cerca, también al que la tiró | 5 m | 6 |

- **Tirar**: con el botón de disparar apretado se ve el arco y al soltar sale. Con el de apuntar uno se arrepiente. También se cancela al cambiar de arma, al soltar el mouse del juego o al dejar de estar en el piso.
- **Quién decide**: el que la tira la ve salir en el momento, pero dónde explota y a quién le pega lo calcula el servidor.
- **Paredes**: una explosión (también la del cohete) no lastima a quien está del otro lado de una pared.
- **Impulso**: el que vuela no recibe daño por la caída que sigue ([[Moverse a pie]]); la siguiente ya cuenta. Llega como `empujon`, el mismo mensaje que el atropello de los autos.
- **Animación**: el brazo se carga atrás mientras se apunta y baja de golpe al tirar (clips `LanzarApunta` y `Lanzar`, [[rig.js]]).
- Los bots no las usan ni las agarran a propósito ([[Bots]]).
- Pruebas: `node tools/granadas/pruebas.mjs` (física y servidor) y `node tools/granadas/navegador.mjs` (en el juego). Para tenerlas al empezar: `SF_ARMAS=7`.
