# escombros.js

Volver a [[Inicio]] · lo usa [[estallidos.js]]

Archivo: `public/js/escombros.js` (solo cliente, 2026-12-23). Pedazos 3D que saltan, rebotan contra el piso y se achican hasta irse: lo que queda de una pared rota, tierra de una explosión y las vainas de las balas. Reemplaza a las cajas sueltas que creaba `escombros()` de [[main.js]].

- `crearEscombros(scene, suelo)`: una sola malla instanciada con tope `MAX` (220). `suelo(x, z, y)` da la altura donde rebotan.
- `tirar(...)` uno suelto, `romper(caja, color, clase, n)` varios adentro de una caja con la forma del material, `update(dt)`, `vaciar()`, `cuantos`.
