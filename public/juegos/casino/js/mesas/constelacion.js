import { h, s, pausa } from '../util.js';
import { sonido } from '../sonido.js';
import { ESTRELLAS, ELIGE, PAGA } from '../reglas/constelacion.js';

// siempre el mismo cielo: 8 columnas por 5 filas, cada estrella corrida un poco de su lugar
const LUGAR = Array.from({ length: ESTRELLAS }, (_, i) => { const a = Math.sin(i * 91.7) * 43758.5, b = Math.sin(i * 47.3) * 24634.6; return [6 + (i % 8) * 11.8 + (a - Math.floor(a)) * 5, 8 + Math.floor(i / 8) * 19 + (b - Math.floor(b)) * 8]; });
const estrella = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 2l7 23 23 7-23 7-7 23-7-23-23-7 23-7z"/></svg>';

export default function montar(mesa) {
  let elegidas = [], trabado = false;
  const lineas = s('svg', { class: 'lineas', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const botones = LUGAR.map(([x, y], i) => h('button.astro', { type: 'button', style: { left: `${x}%`, top: `${y}%` }, 'aria-label': `Estrella ${i + 1}`, html: estrella, onclick: () => tocar(i) }));
  const premios = h('ul.quedan', { 'aria-label': 'Premios' }, ...PAGA.map((x, n) => h('li', { 'data-n': n }, h('span', {}, `${n} de ${ELIGE}`), h('b', {}, x ? `×${x}` : '–'))).slice(2).reverse());
  const azar = h('button.chico', { type: 'button', onclick: () => { limpiar(); elegidas = [...Array(ESTRELLAS).keys()].sort(() => Math.random() - 0.5).slice(0, ELIGE); sonido.tocar('clavo'); ver(); } }, 'Cinco al azar');
  mesa.pano.classList.add('observatorio');
  mesa.pano.append(h('div.cielo', {}, lineas, ...botones), h('div.costado', {}, premios, azar));
  const barra = mesa.barra({ boton: 'Mirar el cielo', alJugar: jugar });
  mesa.pie.append(barra.el);

  function limpiar() { for (const b of botones) b.classList.remove('luz', 'acierto'); lineas.replaceChildren(); for (const li of premios.children) li.classList.remove('es'); }
  function ver() { botones.forEach((b, i) => { b.setAttribute('aria-pressed', String(elegidas.includes(i))); b.disabled = trabado; }); azar.disabled = trabado; }
  function tocar(i) {
    limpiar();
    if (elegidas.includes(i)) elegidas = elegidas.filter((x) => x !== i); else elegidas = [...elegidas, i].slice(-ELIGE); // la sexta reemplaza a la primera
    sonido.tocar('clavo'); ver();
    mesa.decir(elegidas.length < ELIGE ? `Te ${ELIGE - elegidas.length === 1 ? 'falta una' : `faltan ${ELIGE - elegidas.length}`}.` : '');
  }
  async function jugar(monto) {
    if (elegidas.length !== ELIGE) { mesa.decir('Primero elegí cinco estrellas.', 'pierde'); return; }
    trabado = true; barra.trabar(true); limpiar(); ver();
    const r = await mesa.jugar({ monto, lado: elegidas });
    if (r) {
      const bien = [];
      for (const n of r.vista.luces) {
        const si = elegidas.includes(n);
        botones[n].classList.add('luz'); if (si) botones[n].classList.add('acierto');
        if (si) { if (bien.length) { const [a, b] = [LUGAR[bien.at(-1)], LUGAR[n]]; lineas.append(s('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1] })); } bien.push(n); }
        sonido.tocar(si ? 'sube' : 'clavo');
        await pausa(si ? 460 : 270);
      }
      premios.querySelector(`[data-n="${r.vista.aciertos}"]`)?.classList.add('es');
      await mesa.cobrar(r, `${r.vista.aciertos} de ${ELIGE}`);
    }
    trabado = false; barra.trabar(false); ver();
  }
  azar.click();
  mesa.decir('Elegí cinco estrellas. Se van a encender diez.');
}
