# Canjeadoras y bancos de mejoras

Volver a [[Inicio]] · código en [[puestos.js]] · dónde están: `PUESTOS` de [[isla.js]] · los precios, en `public/js/puestos.js`

Puestos que se usan en los pueblos (2026-12-24). Sirven para gastar los materiales que sobran y para que valga la pena pasar por un pueblo cuando ya no queda loot.

- **Dónde**: uno de cada uno en nueve de los diez pueblos (Palafitos no tiene, es agua y pasarelas), al costado de una calle. Se ven en el minimapa y en el mapa grande ([[Mapa y marcas]]): azul la canjeadora, naranja el banco. En una isla chica están solo los de los pueblos que entran.
- **Canjeadora**: ofrece un arma rara (150 materiales), épica (300) o legendaria (500), con el cargador lleno y una caja de balas. La muestra girando en la vidriera, con el fondo del color de su rareza. Después de cada canje cambia por otra arma. Se mantiene la tecla 1 s.
- **Banco de mejoras**: le sube una rareza al arma de la mano: a poco común 60, a rara 120, a épica 220, a legendaria 380. Cada arma llega hasta la rareza más alta que tiene en [[items.js]]. Se mantiene la tecla 1,8 s.
- **Pago**: cualquier mezcla de madera, piedra y metal; se saca siempre del que más hay.
- **Con todo ocupado**, la canjeadora cambia por el arma de la mano, que queda en el piso. Con el pico en la mano no cobra nada.
- **Servidor**: controla la distancia, el tiempo de tecla y los materiales. Las ofertas las sortea al empezar la partida.
- No se rompen (`NO_ROMPE` en [[world.js]]) y frenan balas y jugadores como cualquier estructura. Los bots no los usan.
- Pruebas: `node tools/puestos/pruebas.mjs`; que estén bien apoyados y no pisen nada, también en [[Pruebas del mapa]].
