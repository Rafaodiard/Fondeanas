// Video póker: un mueble con pantalla inclinada; las cartas son de verdad y se tocan para guardarlas.
import { THREE, PI, ORO, TITULO, textura, pantalla, escribir } from './comun.js';
import { neon } from '../tres/texturas.js';
import { carta3d } from '../tres/cosas.js';
import { PAGOS } from '../reglas/poker.js';

const Y = 1.4, Z = 0.12, TILT = -0.32, PASO = 0.245, ESC = 1.28;
export default {
  boton: 'Repartir', ojo: [0, 1.95, 2.2], mira: [0, 1.7, 0], fov: 60, consola: { y: 0.95, z: 0.62 }, cartel: [0, 1.75, 0.5], nombre: [0, 3.05, 0], ayuda: 'Par de figuras o más paga. Se cambian cartas una vez.',
  quieto(o) {
    textura('pantalla-poker', 640, 400, (g, w, h) => { const q = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7); q.addColorStop(0, '#1d5fae'); q.addColorStop(1, '#0b2350'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,255,255,${0.03 + (i % 3) * 0.02})`; g.beginPath(); g.arc((i * 137) % w, (i * 71) % h, 12 + (i % 5) * 8, 0, 7); g.fill(); } escribir(g, 'Video póker', w / 2, 40, 44, { letra: TITULO, color: '#ffd46a' }); });
    for (const [x, c] of [[-1.24, '#3a2f6e'], [0, '#1f3f7a'], [1.24, '#3a2f6e']]) o.en(x, 0, -0.1, 0, () => {
      o.caja(x ? 1.05 : 1.36, 0.95, 0.8, 0, 0.475, 0, c, { mat: 'laca', redondo: 0.04 }).caja(x ? 1 : 1.32, 1.75, 0.5, 0, 1.82, -0.14, c, { mat: 'laca', redondo: 0.05 }).caja(x ? 1.09 : 1.4, 0.05, 0.86, 0, 0.96, 0, ORO, { mat: 'metal' }).caja(x ? 1.05 : 1.38, 0.05, 0.56, 0, 2.7, -0.14, ORO, { mat: 'metal' });
      if (x) { o.plano(0.86, 0.6, 0, Y + 0.05, 0.13, '#cfd8ff', { mat: 'pantalla-poker', rx: TILT }).caja(0.92, 0.05, 0.05, 0, Y - 0.27, 0.22, ORO, { mat: 'metal' }); }
    });
    o.caja(1.34, 0.72, 0.04, 0, Y, Z - 0.03, '#0a0f1c', { mat: 'laca', rx: TILT, redondo: 0.015 }).plano(1.28, 0.66, 0, Y + 0.004, Z - 0.004, '#fff', { mat: 'pantalla-poker', rx: TILT }); neon('poker', 'Póker', '#8ab6ff', { w: 512, h: 128 });
    for (const x of [-1.24, 1.24]) o.tubo(0.2, 0.2, 0.1, x, 0.62, 0.92, '#2f3f8a', { mat: 'laca' }).tubo(0.03, 0.03, 0.6, x, 0.3, 0.92, ORO, { mat: 'metal' }).tubo(0.05, 0.2, 0.04, x, 0.02, 0.92, ORO, { mat: 'metal' }).redondo(x, 0.92, 0.2);
    o.choque(0, -0.1, 3.6, 0.86);
  },
  vivo(m) {
    const tabla = pantalla(1.24, 0.72, 420, { luz: true }); m.poner(tabla, 0, 2.27, 0.17);
    const verTabla = (es) => tabla.pintar((g, w, h) => { g.fillStyle = '#101a33'; g.fillRect(0, 0, w, h); PAGOS.forEach(([id, n, x], i) => { const y = (i + 0.5) * h / PAGOS.length; if (id === es) { g.fillStyle = '#c3202e'; g.fillRect(0, i * h / PAGOS.length, w, h / PAGOS.length); } else if (i % 2) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, i * h / PAGOS.length, w, h / PAGOS.length); } escribir(g, n, 24, y, 34, { al: 'left' }); escribir(g, `×${x}`, w - 24, y, 36, { al: 'right', color: '#ffd46a' }); }); });
    verTabla(null);
    let actuales = [null, null, null, null, null], guardar = [0, 0, 0, 0, 0];
    const cartas = actuales.map((_, i) => { const c = carta3d(null, ESC); c.position.set((i - 2) * PASO, Y - 0.02, Z + 0.02); c.rotation.set(TILT, 0, 0); m.g.add(c); return c; });
    const rotulos = cartas.map((c) => { const l = m.letrero(0.22, 0.06, { px: 64, fondo: '#c3202e' }, c.position.x, Y - 0.235, Z + 0.1, TILT); l.poner(''); return l; });
    const ver = (i) => { rotulos[i].poner(guardar[i] ? 'Guardada' : ''); };
    cartas.forEach((c, i) => { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.33), new THREE.MeshBasicMaterial({ visible: false })); t.rotation.x = TILT; m.poner(t, c.position.x, Y - 0.02, Z + 0.03); m.toca(t, { texto: () => (guardar[i] ? 'Soltar' : 'Guardar'), si: () => m.turno, hacer() { guardar[i] = guardar[i] ? 0 : 1; m.suena('boton'); ver(i); texto(); } }); });
    const texto = () => { const n = guardar.filter((x) => !x).length; m.textoPrincipal(n ? `Cambiar ${n}` : 'Quedarme\ncon todas'); };
    async function dar(l) { // las que cambian se dan vuelta
      await Promise.all(l.map(async (c, i) => { if (c === actuales[i]) return; await m.pausa(i * 80); const q = cartas[i]; m.suena('carta'); await m.mover(q, { ry: PI / 2 }, 110); q.poner(c); q.rotation.y = -PI / 2; await m.mover(q, { ry: 0 }, 130); }));
      actuales = [...l];
    }
    return {
      limpiar() { guardar = [0, 0, 0, 0, 0]; guardar.forEach((_, i) => ver(i)); verTabla(null); actuales = [null, null, null, null, null]; cartas.forEach((c) => c.poner(null)); },
      async mostrar(r, c) {
        const v = r.vista; if (r.devuelve !== undefined) await m.pausa(80);
        await dar(v.c); verTabla(v.mano);
        if (r.devuelve === undefined) { if (c.mio) m.decir('Tocá las cartas que querés guardar.'); return ''; }
        await m.pausa(350); return PAGOS.find((p) => p[0] === v.mano)?.[1] || 'Nada esta vez';
      },
      acciones: () => [{ a: 'cambiar', d: { get guardar() { return guardar; } }, texto: 'Cambiar 5', principal: true }],
    };
  },
};
