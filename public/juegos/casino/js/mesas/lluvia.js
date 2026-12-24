import { h, animar } from '../util.js';
import { colorFicha } from '../dibujos.js';
import { sonido } from '../sonido.js';
import { FILAS, PAGA } from '../reglas/lluvia.js';

const W = 640, H = 470, PX = 42, PY = 31, Y0 = 40; // separación de los clavos
const xDe = (fila, i) => W / 2 + (i - fila / 2) * PX;

export default function montar(mesa) {
  const lienzo = h('canvas.clavos', { width: W, height: H, 'aria-hidden': 'true' }), g = lienzo.getContext('2d');
  const casillas = h('ol.casillas'), riesgo = mesa.opciones([['tranquila', 'Tranquila', 'Pierde poco y gana poco'], ['arriesgada', 'Arriesgada', 'Las puntas pagan ×100']], (v) => {
    casillas.replaceChildren(...PAGA[v].map((x) => h('li', { 'data-t': x >= 5 ? 3 : x > 1 ? 2 : x === 1 ? 1 : 0 }, `×${String(x).replace('.', ',')}`)));
  });
  mesa.pano.classList.add('lluvia');
  mesa.pano.append(h('div.tablero', {}, lienzo, casillas), riesgo.el);
  const barra = mesa.barra({ boton: 'Soltar', alJugar: soltar });
  mesa.pie.append(barra.el);

  let color = '#c3202e';
  function dibujar(x, y, toco) {
    g.clearRect(0, 0, W, H);
    for (let f = 0; f < FILAS; f++) for (let i = 0; i <= f; i++) {
      const cx = xDe(f, i), cy = Y0 + f * PY, luz = toco && Math.hypot(cx - x, cy - y) < 26;
      g.beginPath(); g.arc(cx, cy + 2, 5, 0, 7); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
      g.beginPath(); g.arc(cx, cy, luz ? 7 : 5, 0, 7); g.fillStyle = luz ? '#fff' : '#f2d27c'; g.fill();
    }
    if (x === undefined) return;
    g.beginPath(); g.arc(x, y, 13, 0, 7); g.fillStyle = color; g.fill();
    g.setLineDash([5, 5]); g.lineWidth = 4; g.strokeStyle = '#fff6df'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke(); g.setLineDash([]);
  }
  dibujar();

  async function soltar(monto) {
    barra.trabar(true); riesgo.trabar(true); color = colorFicha(monto);
    for (const c of casillas.children) c.classList.remove('es');
    const r = await mesa.jugar({ monto, lado: riesgo.valor });
    if (r) {
      const p = [[W / 2, 8]]; let i = 0;
      r.vista.camino.forEach((d, f) => { p.push([xDe(f, i), Y0 + f * PY - 17]); i += d; });
      p.push([xDe(FILAS, r.vista.cae), H + 6]);
      let tramo = -1;
      await animar(3600, (k) => {
        const t = Math.min(p.length - 1.0001, k * (p.length - 1)), n = Math.floor(t), q = t - n, [ax, ay] = p[n], [bx, by] = p[n + 1];
        dibujar(ax + (bx - ax) * q, ay + (by - ay) * q * q - Math.sin(q * Math.PI) * (n ? 9 : 0), q < 0.25 && n > 0);
        if (n !== tramo) { tramo = n; if (n > 0) sonido.tocar('clavo'); }
      });
      dibujar();
      casillas.children[r.vista.cae].classList.add('es');
      await mesa.cobrar(r, `Cayó en ×${String(r.vista.x).replace('.', ',')}`);
    }
    barra.trabar(false); riesgo.trabar(false);
  }
}
