// Carrera de carpinchos: una pista de verdad, con seis carpinchos de cuerpo entero.
import { PI, ORO, TITULO, TEXTO, textura, escribir, movil } from './comun.js';
import { neon, letrero } from '../tres/texturas.js';
import { carpinchoAndando } from '../tres/bichos.js';
import { CARPINCHOS } from '../reglas/carpinchos.js';

const X0 = -4.5, X1 = 4.35, Z = (i) => -1.38 + i * 0.42, E = 0.66;
export default {
  boton: 'Largar', opciones: CARPINCHOS.map((c, i) => [i, `${i + 1}. ${c.nombre}`, `Paga ×${c.paga}`, c.color]), fov: 70,
  ojo: [0, 2.9, 3.3], mira: [0, 0.75, -0.6], consola: { y: 1.0, z: 1.66, e: 1.6 }, cartel: [0, 1.6, 0.4], nombre: [0, 2.9, -1.9], parado: 2.4, ayuda: 'El que paga menos gana más seguido.',
  quieto(o) {
    textura('pista', 2048, 512, (g, w, h) => {
      g.fillStyle = '#b98a50'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${i % 2 ? '90,55,25' : '230,190,130'},.16)`; g.fillRect((i * 733) % w, (i * 397) % h, 7, 3); }
      g.fillStyle = '#f6ecd6'; for (let i = 0; i <= 6; i++) g.fillRect(0, Math.min(h - 6, i * h / 6), w, 6); CARPINCHOS.forEach((c, i) => { escribir(g, String(i + 1), 52, (i + 0.5) * h / 6, 60, { letra: TITULO }); });
      for (let y = 0; y < 12; y++) for (let x = 0; x < 3; x++) { g.fillStyle = (x + y) % 2 ? '#1c1c1c' : '#fff6df'; g.fillRect(w - 190 + x * 28, y * h / 12, 28, h / 12); }
    });
    o.caja(10.6, 0.08, 2.76, 0, 0.04, -0.33, '#7a4a24').plano(10.4, 2.56, 0, 0.085, -0.33, '#fff', { mat: 'pista', rx: -PI / 2, seg: [16, 5] });
    for (const z of [-1.72, 1.06]) { for (let x = -5.2; x <= 5.3; x += 1.3) o.tubo(0.035, 0.035, 0.6, x, 0.3, z, '#fff6df'); for (const y of [0.34, 0.58]) o.caja(10.6, 0.06, 0.05, 0, y, z, y > 0.5 ? '#c3202e' : '#fff6df', { seg: [12, 1, 1] }); }
    CARPINCHOS.forEach((c, i) => { neon(`corre${i}`, c.nombre, c.color === '#c3202e' ? '#ff5a4a' : c.color === '#2f6fb2' ? '#6ab6ff' : c.color, { w: 512, h: 96, letra: TEXTO }); o.caja(1.62, 0.5, 0.06, -4.2 + i * 1.68, 0.86, -1.86, '#1c1512', { mat: 'laca' }).caja(1.62, 0.05, 0.08, -4.2 + i * 1.68, 1.12, -1.86, c.color, { mat: 'laca' }); });
    for (const z of [-1.72, 1.06]) o.tubo(0.06, 0.06, 2.1, 4.52, 1.05, z, ORO, { mat: 'metal' }); neon('meta', 'Meta', '#ffd46a', { w: 512, h: 128 }); o.caja(0.1, 0.42, 2.9, 4.52, 2.1, -0.33, '#7a1326', { mat: 'laca' });
    for (const z of [-1.55, 0.89]) o.caja(0.06, 0.5, 0.05, -4.3, 0.34, z, ORO, { mat: 'metal' });
    o.choque(0, -0.35, 10.7, 2.95);
  },
  vivo(m) {
    m.poner(movil((o) => { CARPINCHOS.forEach((_, i) => o.plano(1.5, 0.28, -4.2 + i * 1.68, 0.87, -1.82, '#fff', { mat: `neon-corre${i}` })); o.plano(1.7, 0.42, 4.46, 2.1, -0.33, '#fff', { mat: 'neon-meta', ry: -PI / 2 }); }));
    const l = CARPINCHOS.map((c, i) => { const q = carpinchoAndando(c.color, i + 1, () => letrero(0.26, 0.26, { px: 96, letra: TITULO, peso: 400 }).poner(String(i + 1))); q.g.scale.setScalar(E); q.g.rotation.y = PI / 2; m.poner(q.g, X0, 0.09, Z(i)); q.g.rotation.y = PI / 2; q.t = i * 1.7; q.v = 0; return q; });
    const flecha = m.poner(movil((o) => o.tubo(0, 0.11, 0.2, 0, 0, 0, '#ffd46a', { mat: 'luz', lados: 4, rx: PI }))); let mio = 0, corre = false, t = 0;
    return {
      alElegir(v) { mio = v; },
      limpiar(c) { if (c.op.lado !== undefined) mio = c.op.lado; },
      async mostrar(r) {
        const de = l.map((q) => q.g.position.x); await m.animar(500, (k) => l.forEach((q, i) => { q.v = -1; q.g.position.x = de[i] + (X0 - de[i]) * k; }));
        const puesto = CARPINCHOS.map((_, i) => r.vista.orden.indexOf(i)), rit = CARPINCHOS.map(() => [Math.random() * 6, 5 + Math.random() * 4, 0.05 + Math.random() * 0.05]); corre = true; m.suena('largada'); let paso = 0;
        await m.animar(6200, (k0) => {
          l.forEach((q, i) => { const k = Math.min(1, k0 / (0.86 + puesto[i] * 0.05)), [f, v, a] = rit[i], x = X0 + (X1 - X0) * Math.max(0, k + Math.sin(f + k * v) * a * Math.sin(k * PI)); q.v = Math.max(0, x - q.g.position.x) * 60; q.g.position.x = x; });
          if (k0 * 40 > paso) { paso++; m.suena('trote'); }
        });
        corre = false; l.forEach((q, i) => { q.v = 0; q.g.position.x = X1 - Math.max(0, puesto[i]) * 0.38; }); const g = r.vista.orden[0]; l[g].salta = 1.6;
        return `Ganó ${CARPINCHOS[g].nombre}`;
      },
      cuadro(dt) { t += dt; l.forEach((q, i) => { q.t += dt * (corre ? 15 : q.v ? 9 : 0); const a = q.v || corre ? Math.sin(q.t) * 0.7 : 0; q.patas[0].rotation.x = a; q.patas[1].rotation.x = -a; q.salta = Math.max(0, (q.salta || 0) - dt); q.g.position.y = 0.09 + Math.abs(a) * 0.08 + (q.salta ? Math.abs(Math.sin(q.salta * 8)) * 0.3 : 0) + Math.sin(t * 2 + i) * 0.004; }); flecha.position.set(l[mio].g.position.x, 0.98 + Math.sin(t * 4) * 0.05, Z(mio)); flecha.rotation.y = t * 2; },
    };
  },
};
