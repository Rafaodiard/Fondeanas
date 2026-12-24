import { h, pausa, ms, quieto } from '../util.js';
import { SIMBOLO } from '../dibujos.js';
import { sonido } from '../sonido.js';
import { SIMBOLOS, TIRA, PAGA3, PAGA2 } from '../reglas/tragamonedas.js';

const COPIAS = 4;

export default function montar(mesa) {
  const N = TIRA.length;
  const rodillos = [0, 1, 2].map(() => {
    const tira = h('div.tira', {}, ...Array.from({ length: N * COPIAS }, (_, i) => h('div.sim', { html: SIMBOLO[SIMBOLOS[TIRA[i % N]]] })));
    return { tira, el: h('div.rodillo', {}, tira), en: 0 };
  });
  // la casilla `i` queda en el medio de las tres que se ven
  const ubicar = (r, i, dura = 0) => { r.tira.style.transition = dura ? `transform ${dura}ms cubic-bezier(.12,.7,.25,1.04)` : 'none'; r.tira.style.transform = `translateY(calc(var(--sim) * ${1 - i}))`; };
  rodillos.forEach((r, i) => { r.en = [4, 6, 16][i]; ubicar(r, r.en + N); });
  const palanca = h('button.palanca', { type: 'button', 'aria-label': 'Tirar de la palanca', onclick: () => { if (!barra.jugar.disabled) barra.jugar.click(); } }, h('i'));
  const maquina = h('div.maquina', {}, h('div.techo', {}, 'Siete de Oro'), h('div.ventana', {}, ...rodillos.map((r) => r.el), h('div.linea')), palanca);
  const fila = (s, n, x) => h('li', {}, h('span', { html: SIMBOLO[SIMBOLOS[s]].repeat(n) }), h('b', {}, `×${x}`));
  mesa.pano.classList.add('slots');
  mesa.pano.append(maquina, h('ul.premios', { 'aria-label': 'Premios' }, ...PAGA3.map((x, s) => fila(s, 3, x)).reverse(), ...PAGA2.map((x, s) => (x ? fila(s, 2, x) : null))));
  const barra = mesa.barra({ boton: 'Tirar', alJugar: tirar });
  mesa.pie.append(barra.el);

  async function tirar(monto) {
    barra.trabar(true);
    maquina.classList.remove('premio'); palanca.classList.add('baja'); sonido.tocar('para');
    const r = await mesa.jugar({ monto });
    palanca.classList.remove('baja');
    if (r) {
      const { paran, x } = r.vista, corto = quieto.matches ? 0.2 : 1;
      await Promise.all(rodillos.map(async (rod, i) => {
        ubicar(rod, rod.en + N); // misma figura, en la primera vuelta de la tira
        rod.tira.getBoundingClientRect();
        rod.en = paran[i];
        const dura = ms((1100 + i * 480) * corto);
        ubicar(rod, rod.en + N * (COPIAS - 2), dura);
        await new Promise((ok) => setTimeout(ok, dura));
        sonido.tocar('para');
      }));
      maquina.classList.toggle('premio', x > 0);
      await pausa(180);
      await mesa.cobrar(r, x >= 60 ? '¡Tremendo premio!' : '');
    }
    barra.trabar(false);
  }
}
