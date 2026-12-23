# cuerpoVivo.js

Volver a [[Inicio]] · lo usa [[rig.js]] después del mezclador de clips

Archivo: `public/js/cuerpoVivo.js` (2026-12-22). Capas de animación por código que van encima de los clips. El estado vive en `userData.vida` (`crearVida`).

- **Hacia dónde se camina** (`moverVida`, `vidaPiernas`): con `x.vx` y `x.vz` (velocidad en los ejes del cuerpo: derecha, adelante) sale el ángulo; las piernas hacen el 64 % (hasta 60°) con clips propios de ese rumbo (`V.rumbo`, los elige `mezclarLoco` de [[rig.js]]) y el resto lo gira la cadera, con la columna devolviendo el pecho a la mira. De costado: 58° de piernas (paso cruzado) y 32° de cadera. Pasados los 108° la cadera mira al revés hasta volver a menos de 97°: de costado justo siempre es paso cruzado. Corriendo a fondo sin apuntar ni arma, el pecho se va la mitad con la cadera.
- **Parado** cada pie queda clavado donde está al girar la cámara (`V.oL`, `V.oR`: cuánto quedó girado respecto del cuerpo). Pasados los 45° (o 12° y medio segundo quieto) da un paso con cada uno, primero el del lado del giro; `vidaPies` los lleva con IK. Siempre hay uno quieto.
- **Vaivén del pecho** (`prepararVaiven`, `vidaTorso`): cuánto giran `Spine1` y `Spine2` en cada ciclo de la locomoción, medido de los clips al cargar, sumado a las poses de arma, que son fijas. Apuntando, el 25 %.
- **Peso de la carrera** (`vidaCarrera`, `cabezaQuieta`, 2026-12-23): desde 2 m/s los hombros giran y se ladean contra la cadera, el pecho se tira para adelante y se dobla en cada pisada, y los dos brazos rebotan tarde girando sobre la línea de los hombros (`lineaHombros`), así las manos no se despegan del arma. La sacudida del paso se descuenta en el cuello: la cabeza mira al frente y derecha (apuntando solo se filtra lo rápido). Con el pico la pose `PicoSprint` entra desde 4,2 m/s: el brazo bombea y el pico va al costado.
- **Inercia** (`V.lx`, `V.lz`, 2026-12-23): el cuerpo se tira hacia donde cambia la velocidad (la de ahora menos una que la sigue de atrás): adelante al arrancar, atrás al frenar, hacia adentro en las curvas. Lo aplica `inclinar` de [[rig.js]] sobre los pies.
- **Frenar** desde más de 4,6 m/s dispara `V.frenaT` (clips `FrenaDer` / `FrenaIzq`, el pie que venía adelante) y un cambio brusco de dirección (`V.corteT`) baja la cadera para empujar.
- **Caída de un salto** (`vidaCaida`, `bajarCadera`): la cadera baja hasta 15 cm y los pies quedan donde están con IK (`ik2`), sin cortar la carrera.
- **Golpe recibido** (`sacudir`, exportada por [[rig.js]] como `rigGolpeado`): resorte en el torso y la cabeza hacia donde empuja. Lo dispara el mensaje `golpe` ([[Protocolo de red]]).
- **Deslizarse**: `noHundirPies` levanta el cuerpo si en la mezcla de entrada o salida un pie queda bajo el piso.
- `soltarHuesos` / `guardarHuesos`: antes de cada vuelta del mezclador los huesos tocados vuelven a su valor, porque three.js no reescribe un hueso si el clip no cambió y los giros se acumularían.
- `rotar` y `quatMundo` giran huesos con cuaterniones, sin recalcular matrices.

Pruebas: `node tools/animaciones/pruebas.mjs` (en Node, con los GLB: pesos, patinaje de los pies, pies clavados, puntería, golpe, caída y costo) y `node tools/animaciones/juego.mjs` (partida en el navegador con otro jugador por red).
