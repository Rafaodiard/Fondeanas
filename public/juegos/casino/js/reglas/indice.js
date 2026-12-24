// Todos los juegos de azar del casino. El sorteo pasa en el servidor: el navegador recibe solo lo que se puede ver.
//
// Cada juego:
//   total(op)            (opcional) cuánto se apuesta en total, o 0 si está mal. Sin esto, op.monto
//   jugar(c)             c = { monto, op, azar, ahora }. Empieza una ronda → R
//   puede(e, a, d)       (opcional) ¿se puede hacer la acción `a` ahora?
//   cuesta(e, a, d)      (opcional) cuánta plata más hay que poner para hacerla
//   accion(e, a, d, c)   sigue la ronda → R
//   dejar(e, c)          la persona se fue o no contesta: terminar de la forma más prudente → R
// R = { e, vista, devuelve }: el estado (secreto), lo que ve la persona y, si terminó, cuánto vuelve (0 = perdió todo).
//   R.luego = { ms, a }  (opcional) el servidor hace solo la acción `a` dentro de ms
// azar = { entero(n): 0…n-1, real(): 0…1, mezclar(lista) }
import ruleta from './ruleta.js';
import blackjack from './blackjack.js';
import tragamonedas from './tragamonedas.js';
import poker from './poker.js';
import dados from './dados.js';
import bacara from './bacara.js';
import carpinchos from './carpinchos.js';
import lluvia from './lluvia.js';
import rueda from './rueda.js';
import globo from './globo.js';
import baldosas from './baldosas.js';
import mayormenor from './mayormenor.js';
import vaca from './vaca.js';
import gallina from './gallina.js';
import pulpo from './pulpo.js';
import tarot from './tarot.js';
import parca from './parca.js';
import constelacion from './constelacion.js';

export const REGLAS = { ruleta, blackjack, tragamonedas, poker, dados, bacara, carpinchos, lluvia, rueda, globo, baldosas, mayormenor,
  vaca, gallina, pulpo, tarot, parca, constelacion };
