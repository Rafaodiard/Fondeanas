# construir.js

Volver a [[Inicio]] · sistema: [[Construcción]]

Archivo: `public/js/construir.js`. La construcción dentro del juego. [[main.js]] la crea con `crearConstruccion({ scene, camera, me, getWorld, getMyId, sendMsg, ui, sfx, feed, alPoner })` y la usa como `cons`.

- Registra en [[controles.js]] (al importarse): `cambiarMaterial` (clic derecho, contexto construcción; antes que el techo para que V no quede en dos), `construirTecho` (V), `editar` (F), `girar` (R, construcción), y las opciones `editarAlSoltar`, `reiniciarPieza` y `construirSeguido` (pestaña Juego).
- `accion(id)`: recibe las acciones de construcción que [[main.js]] resuelve en `hacer`. `contexto()` es `construccion` en modo construcción o editando.
- Dónde va la pieza: `objetivoPieza` de [[construccion.js]] (grilla de encastre: misma grilla de altura que lo construido cerca; parado en una pieza usa su nivel, y sobre una rampa que sube hacia donde se mira, lo de adelante va un nivel más arriba).
- `update(dt, mouseDown)`: vista previa (`makeStructMesh` en holograma, roja si no alcanza el material o `motivoNoEncaja` da un motivo, que se muestra en `#buildhint`; oculta si ya hay esa misma pieza) y colocación seguida con el clic apretado (cada `TURBO_MS`, la misma pieza una sola vez; con `construirSeguido` apagado, una por clic).
- Al instante: `poner` agrega la pieza sin esperar y la guarda en `enViaje`; `confirmar(s)` (`structAdd`), `rechazar(n)` (`buildNo`), `descontarEnViaje()` (al llegar un `inv`), `alEditar(m)` (`structEdit`: una respuesta vieja no pisa la última edición propia) y `clic()` (clic más corto que un cuadro). Sin respuesta en 4 s, la saca.
- `soltarEditar()`: [[main.js]] la llama al soltar la tecla de editar; con `editarAlSoltar` confirma la edición salvo que haya sido un toque corto sin marcas.
- `alAgregar(s)`: además de la vida que crece, sube al jugador arriba de una rampa, piso o techo que aparece donde está parado. Editando: baldosa apuntada, marcar arrastrando, validez.
- Edición: `empezarEdicion` (la construcción propia más cercana que cruza la mira, dentro de `ALCANCE_EDICION`), `confirmarEdicion` (manda `edit` y la aplica al instante), `restablecerEdicion` (clic derecho), `terminarEdicion`. Sin una pieza propia en la mira edita la vista previa (`edit.previa`): al confirmar queda en `formas[tipo]` y `objetivo()` la aplica; `esperaSoltar` evita que el clic con el que se marcó la ponga. `reiniciar()` borra las formas al empezar una partida. Cambiar de slot o salir del modo construcción confirma.
- `autoMaterial()`: pasa al siguiente material que alcance para una pieza cuando se termina el elegido.
- `hud()`: barra `#buildbar` (cuatro piezas con ícono y tecla, y el material elegido), `#buildhint` (solo construyendo o editando) y oscurece los slots. La vida que crece mientras se levanta se lleva con `alAgregar` y `alCambiarVida`; la barra `#structhp` la dibuja [[golpes.js]].
