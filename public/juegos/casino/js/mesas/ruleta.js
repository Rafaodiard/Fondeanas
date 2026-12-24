import { h, animar, suave, ms } from '../util.js';
import { sonido } from '../sonido.js';
import { ORDEN, colorDe } from '../reglas/ruleta.js';

const TAU = Math.PI * 2, PASO = TAU / 37, COLOR = { cero: '#1f7a4d', rojo: '#b81f2d', negro: '#17201d' };
const AFUERA = [['d1', '1ª docena'], ['d2', '2ª docena'], ['d3', '3ª docena'], ['bajo', '1 a 18'], ['par', 'Par'], ['rojo', 'Rojo'], ['negro', 'Negro'], ['impar', 'Impar'], ['alto', '19 a 36']];
const anteriores = [];                     // los últimos números, aunque se cierre la mesa

/** La rueda quieta, dibujada una vez; después solo se gira. */
function rueda(px) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), R = px / 2;
  c.width = c.height = px;
  g.translate(R, R);
  const aro = (r, color) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = color; g.fill(); };
  const madera = g.createRadialGradient(0, 0, R * 0.8, 0, 0, R);
  madera.addColorStop(0, '#5a3110'); madera.addColorStop(0.5, '#8d5423'); madera.addColorStop(1, '#4a270c');
  aro(R, madera); aro(R * 0.86, '#d9a94a'); aro(R * 0.845, '#2c1708');
  ORDEN.forEach((n, i) => {
    const a = i * PASO - PASO / 2;
    g.beginPath(); g.arc(0, 0, R * 0.79, a, a + PASO); g.arc(0, 0, R * 0.46, a + PASO, a, true); g.closePath();
    g.fillStyle = COLOR[colorDe(n)]; g.fill(); g.strokeStyle = '#d9a94a'; g.lineWidth = px / 420; g.stroke();
    g.save(); g.rotate(i * PASO); g.translate(R * 0.71, 0); g.rotate(Math.PI / 2);
    g.fillStyle = '#fff6df'; g.font = `600 ${px * 0.043}px "Josefin Sans", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 0, px * 0.004); g.restore();
  });
  aro(R * 0.46, '#7a4519'); aro(R * 0.43, '#965a26'); aro(R * 0.12, '#d9a94a');
  g.strokeStyle = '#e8c06a'; g.lineCap = 'round'; g.lineWidth = px * 0.022;
  for (let i = 0; i < 4; i++) { g.rotate(TAU / 4); g.beginPath(); g.moveTo(0, 0); g.lineTo(R * 0.27, 0); g.stroke(); g.beginPath(); g.arc(R * 0.28, 0, px * 0.018, 0, TAU); g.fillStyle = '#f2d27c'; g.fill(); }
  aro(R * 0.07, '#f6dc92');
  return c;
}

export default function montar(mesa) {
  let giro = 0;
  const px = 520, base = rueda(px), lienzo = h('canvas.rueda', { width: px, height: px, 'aria-hidden': 'true' }), g = lienzo.getContext('2d');
  const dibujar = (bola, radio) => {
    g.setTransform(1, 0, 0, 1, px / 2, px / 2); g.clearRect(-px / 2, -px / 2, px, px);
    g.save(); g.rotate(giro); g.drawImage(base, -px / 2, -px / 2); g.restore();
    if (bola === undefined) return;
    const x = Math.cos(bola) * radio * px / 2, y = Math.sin(bola) * radio * px / 2;
    g.beginPath(); g.arc(x + 2, y + 3, px * 0.017, 0, TAU); g.fillStyle = 'rgba(0,0,0,.45)'; g.fill();
    g.beginPath(); g.arc(x, y, px * 0.017, 0, TAU); g.fillStyle = '#fffdf5'; g.fill();
  };
  dibujar();

  const salio = h('ol.salieron', { 'aria-label': 'Últimos números' });
  const verAnteriores = () => salio.replaceChildren(...anteriores.slice(-9).reverse().map((n) => h(`li.${colorDe(n)}`, {}, String(n))));
  verAnteriores();

  const lugares = new Map();
  const celda = (id, texto, cls, est) => {
    const b = h(`button.lug.${cls}`, { type: 'button', style: est, 'aria-label': texto, onclick: () => fichas.alTocar(id), oncontextmenu: (e) => { e.preventDefault(); fichas.alSacar(id); } }, h('span', {}, texto));
    lugares.set(id, b);
    return b;
  };
  const tapete = h('div.tapete', {}, celda('n0', '0', 'cero', {}),
    ...Array.from({ length: 36 }, (_, i) => celda(`n${i + 1}`, String(i + 1), colorDe(i + 1), { '--c': Math.floor(i / 3), '--f': 2 - (i % 3) })),
    ...[3, 2, 1].map((c, i) => { const b = celda(`c${c}`, '2 a 1', 'col', { '--c': 12, '--f': i }); b.setAttribute('aria-label', `Columna ${c}`); return b; }),
    ...AFUERA.map(([id, t], i) => celda(id, t, `af${id === 'rojo' || id === 'negro' ? `.${id}` : ''}`, { '--i': i < 3 ? i : i - 3, '--g': i < 3 ? 0 : 1 })));

  const fichas = mesa.fichasSueltas({ boton: 'Girar', lugares, alJugar: jugar });
  async function jugar(puestas) {
    for (const b of lugares.values()) b.classList.remove('salio');
    const r = await mesa.jugar({ fichas: puestas });
    if (r) {
      const n = r.vista.n, i = ORDEN.indexOf(n), g0 = giro % TAU, fin = g0 + TAU * 2.2, vueltas = TAU * 6;
      let casilla = -1;
      await animar(4600, (k) => {
        const e = suave(k);
        giro = g0 + (fin - g0) * e;
        // la bola gira al revés y termina justo arriba de su casilla
        const bola = fin + i * PASO + vueltas * (1 - e), rebote = k > 0.72 ? Math.abs(Math.sin((k - 0.72) * 34)) * 0.05 * (1 - k) * 3 : 0;
        dibujar(k === 1 ? giro + i * PASO : bola, k < 0.6 ? 0.82 : 0.82 - 0.28 * Math.min(1, (k - 0.6) / 0.25) + rebote);
        const c = Math.floor((bola - giro) / PASO); if (c !== casilla) { casilla = c; if (ms(1) > 0.5) sonido.tocar('tic'); }
      });
      anteriores.push(n); verAnteriores();
      lugares.get(`n${n}`).classList.add('salio');
      await mesa.cobrar(r, `Salió el ${n}${n ? ` ${colorDe(n)}` : ''}`);
    }
    return !!r;
  }
  mesa.pano.append(h('div.lado', {}, lienzo, salio), tapete);
  mesa.decir('Elegí una ficha y tocá dónde ponerla.');
  fichas.ver();
}
