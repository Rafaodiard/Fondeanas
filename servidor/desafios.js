// Desafíos del día de cada cuenta (catálogo en public/js/desafios.js). Se guardan en la cuenta:
//   u.desafios = { dia, lista: [{ id, n }], bono } · n = cuánto lleva; cumplido cuando n llega a la meta
// Todo pasa en el servidor: server.js avisa con sumar() lo que hizo la persona en la partida y el premio se paga en el
// momento en que se cumple. Cambian a la misma hora que la tienda.
import { DESAFIOS, DESAFIO, BONO_DESAFIOS } from '../public/js/desafios.js';
import { diaDe, proximoCambio, hash } from '../public/js/tienda.js';

/** Los tres del día (uno de cada nivel). Si no hay o son de ayer, sortea nuevos: siempre los mismos para esa cuenta y día. */
export function desafiosDe(cuentas, u) {
  const dia = diaDe(cuentas.ahora());
  if (u.desafios?.dia !== dia || !u.desafios.lista?.every((x) => DESAFIO[x.id])) {
    const lista = [];
    for (const nivel of [0, 1, 2]) {
      // que no se cuente dos veces lo mismo (eliminar a 5 y eliminar a 12 el mismo día)
      const hay = DESAFIOS.filter((d) => d.nivel === nivel && !lista.some((x) => DESAFIO[x.id].que === d.que));
      lista.push({ id: hay[hash(`${u.usuario.toLowerCase()}:${dia}:desafio${nivel}`) % hay.length].id, n: 0 });
    }
    u.desafios = { dia, lista, bono: false };
  }
  return u.desafios;
}

/** Lo que ve el cliente. */
export function desafiosPublicos(cuentas, u) {
  const d = desafiosDe(cuentas, u);
  return { lista: d.lista.map((x) => ({ id: x.id, n: Math.floor(x.n) })), bono: !!d.bono, cambia: proximoCambio(cuentas.ahora()) };
}

/**
 * La persona hizo `n` de `que`. Devuelve los avisos para mandarle: [{ id, n, meta, pavos?, bono? }], uno por cada desafío
 * que avanzó lo suficiente como para contarlo. Con pavos: se cumplió recién y el premio ya está en la cuenta.
 */
export function sumar(cuentas, u, que, n = 1) {
  if (!(n > 0)) return [];
  const d = desafiosDe(cuentas, u), avisos = [];
  for (const x of d.lista) {
    const def = DESAFIO[x.id];
    if (def.que !== que || x.n >= def.meta) continue;
    const antes = x.n;
    x.n = Math.min(def.meta, x.n + n);
    if (x.n >= def.meta) {
      let pavos = def.pavos;
      const bono = !d.bono && d.lista.every((y) => y.n >= DESAFIO[y.id].meta);
      if (bono) { d.bono = true; pavos += BONO_DESAFIOS; }
      cuentas.sumar(u, pavos);
      u.stats.ganados += pavos;
      u.stats.xp = (u.stats.xp || 0) + pavos;
      cuentas.anotar(u, 'desafio', `Desafío: ${def.texto}`, pavos);
      cuentas.guardar(); // lo que va por la mitad se guarda con la partida (premiar)
      avisos.push({ id: x.id, n: def.meta, meta: def.meta, pavos, ...(bono ? { bono: true } : {}) });
    } else {
      // de a uno si son pocos; si no, cada cuarto del camino
      const paso = def.meta <= 12 ? 1 : def.meta / 4;
      if (Math.floor(x.n / paso) > Math.floor(antes / paso)) avisos.push({ id: x.id, n: Math.floor(x.n), meta: def.meta });
    }
  }
  return avisos;
}
