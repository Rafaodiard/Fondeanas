import { h, pausa, ms } from '../util.js';
import { vaca, bosta } from '../dibujos.js';
import { sonido } from '../sonido.js';
import { LADO, PASTITOS, PAGA } from '../reglas/vaca.js';

export default function montar(mesa) {
  const lugares = new Map(), campo = h('div.campo'), animal = h('div.vaca', { html: vaca });
  for (let i = 0; i < PASTITOS; i++) {
    const b = h('button.pastito', { type: 'button', 'aria-label': `Pastito ${i + 1}`, onclick: () => fichas.alTocar(String(i)), oncontextmenu: (e) => { e.preventDefault(); fichas.alSacar(String(i)); } });
    lugares.set(String(i), b);
  }
  campo.append(...lugares.values(), animal);
  mesa.pano.classList.add('chacra');
  mesa.pano.append(campo, h('p.lema', {}, `Cada pastito paga ×${PAGA}. Podés poner fichas en varios.`));
  const ir = (n, dura = 0) => { animal.style.transition = dura ? `translate ${dura}ms linear` : 'none'; animal.style.translate = `${(n % LADO) * 100}% ${Math.floor(n / LADO) * 100}%`; };
  let donde = 14;
  ir(donde);
  const fichas = mesa.fichasSueltas({ boton: 'Soltar a la vaca', lugares, alJugar: pasear });

  async function pasear(puestas) {
    campo.querySelector('.bosta')?.remove();
    for (const b of lugares.values()) b.classList.remove('salio');
    const r = await mesa.jugar({ fichas: puestas });
    if (!r) return false;
    sonido.tocar('mu');
    const paso = ms(300);
    animal.classList.add('camina');
    for (const n of r.vista.camino) {
      if (n % LADO !== donde % LADO) animal.classList.toggle('izquierda', n % LADO < donde % LADO);
      ir(n, paso); donde = n; sonido.tocar('trote');
      await pausa(300);
    }
    animal.classList.remove('camina');
    await pausa(500);
    const b = lugares.get(String(r.vista.n));
    b.append(h('span.bosta', { html: bosta })); b.classList.add('salio'); sonido.tocar('plop');
    animal.classList.add('sorpresa');
    await pausa(500);
    animal.classList.remove('sorpresa');
    await mesa.cobrar(r, r.devuelve ? '¡Justo ahí!' : 'Fue en otro pastito');
    return true;
  }
  mesa.decir('Elegí una ficha y tocá los pastitos.');
  fichas.ver();
}
