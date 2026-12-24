// Punto y banca: dos manos, se apuesta a cuál queda más cerca de 9.
import { PI, ALTO, TITULO, textura, escribir, mesaPano, ovalo, crupier, repartidor, sabot, banqueta, total } from './comun.js';
import { puntaje } from '../reglas/bacara.js';

const X = { punto: -0.62, banca: 0.62, empate: 0 };
export default {
  boton: 'Repartir', opciones: [['punto', 'Punto', 'Paga 1 a 1', '#1f4f8a'], ['empate', 'Empate', 'Paga 8 a 1', '#2f6b52'], ['banca', 'Banca', 'Paga 0,95 a 1', '#8f1527']],
  ojo: [0, 2.1, 1.66], mira: [0, 0.92, 0.2], consola: { y: 0.94, z: 1.16 }, cartel: [0, 1.55, 0.1], nombre: [0, 2.75, -1.1], ayuda: 'Las figuras y el 10 valen cero. Gana la mano más cerca de 9.',
  quieto(o) {
    mesaPano(o, ovalo(1.55, 0.82), '#6b1526');
    textura('pano-bacara', 1200, 600, (g, w, h) => {
      g.lineWidth = 5; for (const [t, x, c] of [['Punto', 0.22, '#8ab6ff'], ['Banca', 0.78, '#ff8f7a']]) { g.strokeStyle = c; g.beginPath(); g.roundRect(w * x - 225, 110, 450, 250, 26); g.stroke(); escribir(g, t, w * x, 74, 60, { letra: TITULO, color: c }); }
      for (const [t, x, c] of [['PUNTO', 0.22, '#8ab6ff'], ['EMPATE', 0.5, '#8ee0a8'], ['BANCA', 0.78, '#ff8f7a']]) { g.strokeStyle = c; g.beginPath(); g.roundRect(w * x - 140, 420, 280, 130, 60); g.stroke(); escribir(g, t, w * x, 486, 34, { color: c }); }
    }, { alfa: true });
    o.plano(2.3, 1.15, 0, ALTO + 0.029, 0, '#fff', { mat: 'pano-bacara', rx: -PI / 2 }); sabot(o, 1.12, -0.42);
    for (const x of [-1.85, 1.85]) banqueta(o, x, 0); o.choque(0, 0, 2.8, 1.5);
  },
  vivo(m) {
    const c = crupier(m, 0, -1.12), ts = { punto: total(m, 0.42), banca: total(m, 0.42) }; let pila = null; for (const k of ['punto', 'banca']) ts[k].position.set(X[k], ALTO + 0.14, -0.42);
    const R = repartidor(m, [1.08, ALTO + 0.1, -0.24], (k, i, n) => ({ x: X[k] + (i - (n - 1) / 2) * 0.24, z: -0.1 }), 1.35, () => c.gesto(1));
    return {
      limpiar(x) { R.limpiar(); for (const t of Object.values(ts)) t.visible = false; m.sacar(pila); const l = x.op.lado || 'punto'; pila = m.pila(x.monto, l === 'empate' ? 0 : l === 'banca' ? 0.644 : -0.644, ALTO + 0.03, 0.36, 1.2); },
      async mostrar(r) {
        const v = r.vista;
        for (const i of [0, 1, 2]) for (const k of ['punto', 'banca']) { if (v[k][i] === undefined) continue; if (i === 2) await m.pausa(380); await R.dar(k, v[k][i]); ts[k].poner(String(puntaje(v[k].slice(0, i + 1)))); await m.pausa(120); }
        for (const k of ['punto', 'banca']) ts[k].poner(`${k === 'punto' ? v.a : v.b}${v.gana === k ? ' gana' : ''}`, v.gana === k ? '#8dff9a' : v.gana === 'empate' ? '#ffd46a' : '#a9b5ae');
        await m.pausa(250);
        return v.gana === 'empate' ? `Empate en ${v.a}` : `Gana ${v.gana === 'punto' ? 'el punto' : 'la banca'}, ${Math.max(v.a, v.b)} a ${Math.min(v.a, v.b)}`;
      },
      alCobrar() { m.sacar(pila); pila = null; },
      cuadro: (dt, ojo) => c.cuadro(dt, ojo),
    };
  },
};
