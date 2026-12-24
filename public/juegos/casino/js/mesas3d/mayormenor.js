// Mayor o menor: cartas grandes en fila y una flecha para cada lado.
import { PI, ALTO, TITULO, textura, mesaPano, medialuna, crupier, repartidor, sabot, banqueta, veces, botonCobrar } from './comun.js';

export default {
  boton: 'Dar carta', ojo: [0, 2.0, 1.5], mira: [0, 0.92, 0.18], consola: { y: 0.93, z: 1.06 }, cartel: [0, 1.55, 0.2], nombre: [0, 2.75, -1], ayuda: 'El as es la más baja. Si sale el mismo número, no cuenta.',
  quieto(o) {
    mesaPano(o, medialuna(1.36, -0.55), '#3a2f6e');
    textura('pano-mm', 1024, 512, (g, w, h) => { for (const [x, s, c, t] of [[170, -1, '#38d6e8', 'Menor'], [w - 170, 1, '#ff6a8f', 'Mayor']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, 130 - s * 60); g.lineTo(x + 62, 130 + s * 22); g.lineTo(x - 62, 130 + s * 22); g.fill(); g.font = `46px ${TITULO}`; g.textAlign = 'center'; g.fillText(t, x, 250); } g.strokeStyle = '#8f7fe0'; g.lineWidth = 5; g.beginPath(); g.roundRect(120, 290, w - 240, 180, 26); g.stroke(); }, { alfa: true });
    o.plano(2.4, 1.2, 0, ALTO + 0.029, 0.02, '#fff', { mat: 'pano-mm', rx: -PI / 2 }); sabot(o, 0.98, -0.42); for (const x of [-1.62, 1.62]) banqueta(o, x, 0.12, '#ff3d6e'); o.redondo(0, -0.1, 1.1).choque(0, -0.62, 2.6, 0.5);
  },
  vivo(m) {
    const c = crupier(m, 0, -1.02, { chaleco: '#3a2f6e' }), R = repartidor(m, [0.92, ALTO + 0.1, -0.2], (k, i, n) => ({ x: (i - (n - 1) / 2) * Math.min(0.27, 1.9 / Math.max(1, n)), z: 0.4 }), 1.5, () => c.gesto(1)), x = m.letrero(0.8, 0.34, { px: 200, letra: TITULO, peso: 400, color: '#ffd46a' }, 0, ALTO + 0.24, -0.16, -0.5); x.poner(''); let hay = 0;
    return {
      limpiar() { R.limpiar(); hay = 0; x.poner(''); },
      async mostrar(r, cx) {
        const v = r.vista;
        if (cx.a !== 'cobrar' && (cx.a || !hay)) { if (hay >= 8) { const q = R.manos.m.shift(); q.removeFromParent(); hay--; } await R.dar('m', v.cartas.at(-1)); hay++; }
        x.poner(veces(v.x), v.mal ? '#ff8a7a' : '#ffd46a');
        if (r.devuelve === undefined) { if (!v.igual && cx.a) m.suena('sube'); if (cx.mio) m.decir(!cx.a ? '¿La próxima es más alta o más baja?' : v.igual ? 'El mismo número: no cuenta. Elegí de nuevo.' : `¡Bien! Llevás ${v.aciertos}. ¿Seguís?`, v.igual || !cx.a ? '' : 'gana'); return ''; }
        await m.pausa(450); return v.mal ? 'No era' : `Cobraste con ${v.aciertos} ${v.aciertos === 1 ? 'acierto' : 'aciertos'}`;
      },
      acciones: (v, cx) => [{ a: 'menor', texto: `▼ Menor\n${v.menor ? veces(v.menor) : 'imposible'}`, si: !!v.menor }, { a: 'mayor', texto: `▲ Mayor\n${v.mayor ? veces(v.mayor) : 'imposible'}`, si: !!v.mayor }, botonCobrar(cx, v.x, v.aciertos > 0)],
      cuadro: (dt, ojo) => c.cuadro(dt, ojo),
    };
  },
};
