# eliminacion.js

Volver a [[Inicio]] · [[Arquitectura]]

Archivo: `public/js/eliminacion.js` (2026-12-23). Lo que se ve cuando eliminan a alguien: cae, baja un dron de rescate, lo levanta con un haz celeste y se lo lleva deshecho en puntitos. El dron es un diseño propio, hecho con primitivas de three.js.

`crearEliminaciones({ scene, fx })` devuelve:

- `empezar(mesh, { dx, dz, color, cartel, dron })`: `dx`, `dz` es hacia dónde iba el golpe (elige el clip con `rigEliminar` de [[rig.js]]); `cartel` es el nombre, que se esconde. Devuelve `false` si el personaje no tiene esqueleto.
- `update(dt)`: en cada cuadro, después de `updateOthers` (que esconde a los eliminados). Dura 2,15 s; el cuerpo se ve hasta los 1,5 (`ELIMINADO.DUR`).
- `cortar(mesh)`, `reiniciar()`, `activa(mesh)`, `lista`.

El deshacerse lo hace `disolver` de [[aspecto.js]] y las chispas `fx.eliminado` de [[efectos.js]].

Lo usa [[main.js]]. Pruebas: `node tools/animaciones/juego.mjs`.
