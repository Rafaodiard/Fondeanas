import { h, animar } from '../util.js';
import { carpincho } from '../dibujos.js';
import { sonido } from '../sonido.js';
import { CARPINCHOS } from '../reglas/carpinchos.js';

export default function montar(mesa) {
  const corredores = CARPINCHOS.map((c, i) => h('div.corredor', { html: carpincho(c.color, i + 1) }));
  const pista = h('div.pista', { 'aria-hidden': 'true' }, ...corredores.map((el) => h('div.andarivel', {}, el)));
  const quien = mesa.opciones(CARPINCHOS.map((c, i) => [i, `${i + 1}. ${c.nombre}`, `Paga ×${c.paga}`, c.color]), (v) => { [...pista.children].forEach((a, i) => a.classList.toggle('mio', i === v)); });
  mesa.pano.classList.add('carrera');
  mesa.pano.append(pista, quien.el);
  const barra = mesa.barra({ boton: 'Largar', alJugar: correr });
  mesa.pie.append(barra.el);
  const ubicar = (i, k) => { corredores[i].style.setProperty('--k', k); };

  async function correr(monto) {
    barra.trabar(true); quien.trabar(true);
    corredores.forEach((c, i) => { c.classList.remove('gano'); ubicar(i, 0); });
    const r = await mesa.jugar({ monto, lado: quien.valor });
    if (r) {
      // cada uno llega a su hora según el orden que mandó el servidor, con altibajos en el camino que se apagan al final
      const puesto = CARPINCHOS.map((_, i) => r.vista.orden.indexOf(i)), ritmos = CARPINCHOS.map(() => [Math.random() * 6, 5 + Math.random() * 4, 0.05 + Math.random() * 0.05]);
      pista.classList.add('corren'); sonido.tocar('largada');
      let paso = 0;
      await animar(6200, (t) => {
        CARPINCHOS.forEach((_, i) => {
          const llega = 0.86 + puesto[i] * 0.05, k = Math.min(1, t / llega), [f, v, a] = ritmos[i];
          ubicar(i, Math.max(0, k + Math.sin(f + k * v) * a * Math.sin(k * Math.PI)).toFixed(4));
        });
        if (t * 40 > paso) { paso++; sonido.tocar('trote'); }
      });
      // con la animación apagada todos quedarían en la meta: se separan según el puesto
      CARPINCHOS.forEach((_, i) => ubicar(i, 1 - Math.max(0, puesto[i]) * 0.045));
      pista.classList.remove('corren');
      const g = r.vista.orden[0];
      corredores[g].classList.add('gano');
      await mesa.cobrar(r, `Ganó ${CARPINCHOS[g].nombre}`);
    }
    barra.trabar(false); quien.trabar(false);
  }
}
