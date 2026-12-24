import { h, animar } from '../util.js';
import { FIGURA } from '../dibujos.js';
import { sonido } from '../sonido.js';
import { DIBUJOS, GAJOS } from '../reglas/rueda.js';

const N = GAJOS.length, G = 360 / N, COLOR = ['#e9a63a', '#3f6fa8', '#c3202e', '#2f8f7a', '#1c2421'];
const punto = (r, a) => `${(200 + r * Math.sin(a * Math.PI / 180)).toFixed(1)} ${(200 - r * Math.cos(a * Math.PI / 180)).toFixed(1)}`;

export default function montar(mesa) {
  const gajos = GAJOS.map((d, i) => `<path d="M200 200L${punto(178, (i - 0.5) * G)}A178 178 0 0 1 ${punto(178, (i + 0.5) * G)}z" fill="${COLOR[d]}" stroke="#fff3d9" stroke-width="1.500"/><g transform="rotate(${i * G} 200 200) translate(184 34) scale(.5)">${FIGURA[DIBUJOS[d].id]}</g>`).join('');
  const clavos = GAJOS.map((_, i) => { const [x, y] = punto(186, (i + 0.5) * G).split(' '); return `<circle cx="${x}" cy="${y}" r="4" fill="#fff3d9"/>`; }).join('');
  const disco = h('div.disco', { html: `<svg viewBox="0 0 400 400" aria-hidden="true"><circle cx="200" cy="200" r="196" fill="#6b431d"/><circle cx="200" cy="200" r="191" fill="#8d5423"/>${gajos}${clavos}<circle cx="200" cy="200" r="34" fill="#d9a94a"/><circle cx="200" cy="200" r="22" fill="#6b431d"/></svg>` });
  const aguja = h('i.aguja'), cual = mesa.opciones(DIBUJOS.map((d, i) => [i, d.nombre, `Paga ×${d.paga} · ${d.veces} de ${N}`, COLOR[i]]));
  [...cual.el.children].forEach((b, i) => b.prepend(h('span.fig', { html: `<svg viewBox="0 0 64 64" aria-hidden="true">${FIGURA[DIBUJOS[i].id]}</svg>` })));
  mesa.pano.classList.add('fortuna');
  mesa.pano.append(h('div.granRueda', {}, aguja, disco), cual.el);
  const barra = mesa.barra({ boton: 'Girar', alJugar: girar });
  mesa.pie.append(barra.el);
  let giro = 0;

  async function girar(monto) {
    barra.trabar(true); cual.trabar(true);
    const r = await mesa.jugar({ monto, lado: cual.valor });
    if (r) {
      const de = giro % 360, corre = (Math.random() - 0.5) * G * 0.7, a = 360 * 5 - r.vista.n * G + corre;
      const hasta = a - de < 360 * 4 ? a + 360 : a;
      let clavo = 0;
      await animar(5200, (k) => {
        giro = de + (hasta - de) * (1 - (1 - k) ** 3.2);
        disco.style.transform = `rotate(${giro}deg)`;
        const c = Math.floor((giro + G / 2) / G); if (c !== clavo) { clavo = c; aguja.style.rotate = `${k < 0.97 ? -16 : -6}deg`; sonido.tocar('tic'); } else aguja.style.rotate = '0deg';
      });
      aguja.style.rotate = '0deg';
      await mesa.cobrar(r, `Salió ${DIBUJOS[r.vista.sale].nombre.toLowerCase()}`);
    }
    barra.trabar(false); cual.trabar(false);
  }
}
