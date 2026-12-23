# Moverse a pie

Volver a [[Inicio]] · física en [[movimiento.js]] · teclas en [[controles.js]] · [[Deslizarse]]

- **Correr** 7 m/s; **sprint** (Shift) 9,5 m/s con energía: dura unos 8 s, solo hacia adelante, se corta al apuntar, disparar o usar un objeto. La barra de energía aparece en el HUD cuando no está llena ([[hud.js]]). La opción *Sprint automático* (`correrSiempre`) lo usa sin apretar nada.
- **Agacharse** (Ctrl, la misma tecla que deslizarse): si se viene en sprint desliza; si no, agacha. *Agacharse: alternar o mantener apretado* (`agacharAlternar`). Agachado va a 3,5 m/s, los pasos se escuchan menos, la dispersión baja a 0,75 ([[punteria.js]]) y se pasa por lugares de más de 1,25 m. Saltar o ir en sprint levanta.
- **Saltar**: vale apretarlo hasta 0,13 s antes de tocar el piso y hasta 0,1 s después de salir de un borde. En el aire se conserva el envión.
- **Trepar**: saltando contra un borde alcanzable (hasta unos 3 m) con la tecla de adelante, el personaje se sube solo. No se puede disparar mientras tanto.
- **Bajar** rampas y lomas no despega del piso, y los escalones se suben con el cuerpo y la cámara suavizados (`me.suaviza`).
- **Daño por caída**: lo calcula [[server.js]] (`caida`): anota el punto más alto mientras el cliente avisa que está en el aire (bit 8 de `k`) y al tocar el piso aplica `danioCaida`. Ignora el escudo. Trepar (bit 64), el paracaídas, el auto y el agua lo cortan.
- **Por la red**: `state` lleva en `k` los bits 8 (en el aire), 32 (agachado) y 64 (trepando). `animateCharacter` recibe `agachado` y `trepando` (0 a 1).
- **Dónde pegan los tiros**: `castRay` usa la posición de la cabeza del esqueleto que se ve ([[rig.js]]), así agachado o deslizándose el blanco está donde está el cuerpo.
