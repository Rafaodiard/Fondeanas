// Blackjack: medialuna de paño, crupier enfrente y las cartas que vuelan desde el sabot.
import { PI, ALTO, TITULO, textura, mesaPano, medialuna, crupier, repartidor, sabot, banqueta, total } from './comun.js';

const RES = { gana: 'Gana', empata: 'Empate', pierde: 'Pierde', paso: 'Se pasó', blackjack: '¡Blackjack!' };
export default {
  boton: 'Repartir', ojo: [0, 2.0, 1.5], mira: [0, 0.92, 0.18], consola: { y: 0.93, z: 1.06 }, cartel: [0, 1.55, 0.2], nombre: [0, 2.75, -1],
  ayuda: 'Sumá 21 o acercate más que la casa sin pasarte.',
  quieto(o) {
    mesaPano(o, medialuna(1.36, -0.55), '#17624a');
    textura('pano-blackjack', 1024, 512, (g, w, h) => {
      g.strokeStyle = '#e8c66a'; g.fillStyle = '#e8c66a'; g.lineWidth = 5;
      const arco = (t, r, px, color, letra) => { g.save(); g.translate(w / 2, -330); g.font = `${letra ? 700 : 400} ${px}px ${letra || TITULO}`; g.fillStyle = color; g.textAlign = 'center'; const an = [...t].map((c) => g.measureText(c).width), tot = an.reduce((a, b) => a + b, 0); let a = tot / 2 / r; for (let i = 0; i < t.length; i++) { a -= an[i] / 2 / r; g.save(); g.rotate(a); g.fillText(t[i], 0, r); g.restore(); a -= an[i] / 2 / r; } g.restore(); };
      arco('El blackjack paga 3 a 2', 640, 62, '#f2d27c'); arco('LA CASA SE PLANTA EN 17', 700, 32, '#f3e7c8', '"Josefin Sans", sans-serif');
      for (const x of [0.2, 0.5, 0.8]) { g.beginPath(); g.roundRect(w * x - 70, 395, 140, 110, 18); g.stroke(); }
    }, { alfa: true });
    o.plano(2.4, 1.2, 0, ALTO + 0.029, 0.02, '#fff', { mat: 'pano-blackjack', rx: -PI / 2 });
    o.caja(0.86, 0.05, 0.24, 0, ALTO + 0.03, -0.55, '#24110a', { mat: 'laca' }); ['#c3202e', '#2f6fb2', '#1f2624', '#2f8f5b', '#7a4fb0', '#e9a63a'].forEach((c, i) => o.tubo(0.045, 0.045, 0.19, -0.35 + i * 0.14, ALTO + 0.06, -0.55, c, { mat: 'laca', rx: PI / 2 }));
    sabot(o, 0.98, -0.42); for (const x of [-1.62, 1.62]) banqueta(o, x, 0.12); o.redondo(0, -0.1, 1.1).choque(0, -0.62, 2.6, 0.5);
  },
  vivo(m) {
    const c = crupier(m, 0, -1.02), esc = 1.3;
    let n = 1;
    const lugar = (k, i, cu) => { if (k === 'casa') return { x: (i - (cu - 1) / 2) * 0.24, z: -0.2 }; const j = Number(k), ancho = Math.min(0.8, 2.1 / n), x = (j - (n - 1) / 2) * ancho; return { x: x + (i - (cu - 1) / 2) * 0.1, z: 0.36 + i * 0.012 }; };
    const R = repartidor(m, [0.92, ALTO + 0.1, -0.2], lugar, esc, () => c.gesto(1)), tCasa = total(m, 0.24), ts = [0, 1, 2, 3].map(() => total(m, 0.36)); let pilas = [];
    tCasa.position.set(-0.52, ALTO + 0.12, -0.2);
    const pilasDe = (v) => { pilas.forEach((p) => m.sacar(p)); pilas = v.manos.map((q, i) => m.pila(q.ap, lugar(String(i), 0, 1).x, ALTO + 0.028, 0.64, 1.1)); };
    async function manos(v, res) {
      if (v.manos.length > n) { n = v.manos.length; // se dividió: la segunda carta pasa a la mano nueva
        for (let i = n - 1; i > 0; i--) if (!R.manos[i]?.length) { const de = Object.keys(R.manos).filter((k) => k !== 'casa' && R.manos[k].length >= 2)[0]; if (de !== undefined) R.pasar(de, 1, String(i)); }
        for (let i = 0; i < n; i++) (R.manos[i] || []).forEach((q, k) => { const x = v.manos[i].c[k]; if (x !== undefined) q.poner(x); });
        await Promise.all(v.manos.map((_, i) => R.acomodar(String(i))));
      }
      for (let i = 0; i < v.manos.length; i++) for (let k = (R.manos[i] || []).length; k < v.manos[i].c.length; k++) await R.dar(String(i), v.manos[i].c[k]);
      pilasDe(v);
      v.manos.forEach((q, i) => { const l = lugar(String(i), 0, 1); ts[i].position.set(l.x - 0.37, ALTO + 0.1, 0.4); ts[i].poner(`${q.blanda && q.total < 21 ? `${q.total - 10}/` : ''}${q.total}${res && q.res ? ` ${RES[q.res]}` : ''}`, res && q.res ? (q.res === 'gana' || q.res === 'blackjack' ? '#8dff9a' : q.res === 'empata' ? '#fff6df' : '#ff8a7a') : v.i === i || v.manos.length === 1 ? '#ffd46a' : '#a9b5ae'); });
    }
    return {
      limpiar() { R.limpiar(); n = 1; tCasa.visible = false; for (const t of ts) t.visible = false; pilas.forEach((p) => m.sacar(p)); pilas = []; },
      async mostrar(r) {
        const v = r.vista, sigue = r.devuelve === undefined;
        if (!R.manos.casa) { // el reparto del principio, uno y uno
          const a = v.manos[0].c; await R.dar('0', a[0]); await R.dar('casa', v.casa[0]); if (a[1] !== undefined) await R.dar('0', a[1]); await R.dar('casa', null, true);
        }
        await manos(v, false);
        if (sigue) { tCasa.poner(String(v.totalCasa)); return ''; }
        await m.pausa(350);
        for (let i = 1; i < v.casa.length; i++) { const q = R.manos.casa[i]; if (q) await R.mostrar(q, v.casa[i]); else await R.dar('casa', v.casa[i]); await m.pausa(i === v.casa.length - 1 ? 250 : 420); }
        tCasa.poner(String(v.totalCasa)); await manos(v, true);
        return v.manos.length > 1 ? '' : v.manos[0].res === 'blackjack' ? '¡Blackjack!' : v.totalCasa > 21 ? 'La casa se pasó' : v.manos[0].res === 'paso' ? 'Te pasaste' : `La casa tiene ${v.totalCasa}`;
      },
      acciones: (v) => ['doblar', 'dividir', 'plantarse', 'pedir'].filter((a) => v.puede.includes(a)).map((a) => ({ a, texto: { pedir: 'Pedir', plantarse: 'Plantarse', doblar: 'Doblar', dividir: 'Dividir' }[a], principal: a === 'pedir' })),
      cuadro: (dt, ojo) => c.cuadro(dt, ojo),
    };
  },
};
