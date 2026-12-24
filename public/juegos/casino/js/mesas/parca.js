import { h, pausa } from '../util.js';
import { parca } from '../dibujos.js';
import { sonido } from '../sonido.js';
import { DADOS, PAGA } from '../reglas/parca.js';

export default function montar(mesa) {
  const cubo = (cls) => h(`div.cubo${cls}`, {}, '?'), suyo = cubo('.suyo'), mio = cubo('.mio');
  const pintar = (el, i, n) => { el.style.setProperty('--c', i === null ? 'rgba(0,0,0,.35)' : DADOS[i].color); el.style.setProperty('--t', i === null ? '#fff3d9' : DADOS[i].tinta); el.textContent = n; };
  const dados = h('div.efron', {}, ...DADOS.map((d, i) => h('button.dadoRaro', { type: 'button', disabled: true, style: { '--c': d.color, '--t': d.tinta }, onclick: () => elegir(i) }, h('b', {}, d.nombre), h('span', { 'aria-label': `Caras: ${d.caras.join(', ')}` }, ...d.caras.map((n) => h('i', {}, String(n)))), h('small'))));
  mesa.pano.classList.add('cripta');
  mesa.pano.append(h('div.duelo', {}, h('div.dama', { html: parca }), suyo, h('span.contra', {}, 'contra'), mio), dados, h('p.lema', {}, `Gana el número más alto y paga ×${String(PAGA).replace('.', ',')}. Ningún dado es el mejor: cada uno le gana a otro.`));
  const barra = mesa.barra({ boton: 'Que elija ella', alJugar: empezar });
  mesa.pie.append(barra.el);
  pintar(suyo, null, '?'); pintar(mio, null, '?');
  const nota = (i, t) => { dados.children[i].lastChild.textContent = t; };
  const activar = (suyoEs) => [...dados.children].forEach((b, i) => { b.disabled = suyoEs === null || i === suyoEs; if (b.disabled) delete b.dataset.sigue; else b.dataset.sigue = ''; });

  async function empezar(monto) {
    barra.trabar(true); pintar(suyo, null, '?'); pintar(mio, null, '?');
    DADOS.forEach((_, i) => { nota(i, ''); dados.children[i].classList.remove('de-ella', 'mio'); });
    const r = await mesa.jugar({ monto });
    if (!r) { barra.trabar(false); return; }
    await pausa(500);
    const s = r.vista.suyo;
    pintar(suyo, s, '?'); nota(s, 'El de ella'); dados.children[s].classList.add('de-ella'); sonido.tocar('campana');
    activar(s); mesa.decir(`La Parca eligió ${DADOS[s].nombre}. ¿Con cuál le ganás?`);
  }
  async function elegir(i) { activar(null); const r = await mesa.accion('elegir', { i }); if (r) await mostrar(r); }
  async function mostrar(r) {
    const v = r.vista;
    activar(null); nota(v.mio, 'El tuyo'); dados.children[v.mio].classList.add('mio');
    sonido.tocar('dado');
    for (const el of [suyo, mio]) el.classList.add('gira');
    for (let k = 0; k < 9; k++) { pintar(suyo, v.suyo, DADOS[v.suyo].caras[k % 6]); pintar(mio, v.mio, DADOS[v.mio].caras[(k * 5) % 6]); await pausa(110); }
    for (const el of [suyo, mio]) el.classList.remove('gira');
    pintar(suyo, v.suyo, v.ella); pintar(mio, v.mio, v.yo); sonido.tocar('para');
    await pausa(500);
    await mesa.cobrar(r, `${v.yo} contra ${v.ella}`);
    barra.trabar(false);
  }
  mesa.alEmpujon = mostrar;
}
