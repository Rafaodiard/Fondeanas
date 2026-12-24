// Lluvia de fichas: un tablero de clavos de dos metros y medio; la ficha cae picando.
import { THREE, PI, ORO, MADERA, textura, pantalla, escribir } from './comun.js';
import { ficha3d } from '../tres/cosas.js';
import { FILAS, PAGA } from '../reglas/lluvia.js';

const PX = 0.205, PY = 0.142, Y0 = 3.02, Z = 0.02, xDe = (f, i) => (i - f / 2) * PX, YB = Y0 - FILAS * PY - 0.06;
export default {
  boton: 'Soltar', opciones: [['tranquila', 'Tranquila', 'Pierde poco y gana poco', '#2f6b52'], ['arriesgada', 'Arriesgada', 'Las puntas pagan ×100', '#8f1527']], fov: 62,
  ojo: [0, 2.15, 3.05], mira: [0, 2.05, 0], consola: { y: 0.84, z: 1.2, e: 1.1 }, cartel: [0, 1.9, 0.6], nombre: [0, 3.55, 0.1], ayuda: 'La ficha cae sola: en cada clavo va para un lado o para el otro.',
  quieto(o) {
    textura('fondo-lluvia', 512, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#1d6a72'); q.addColorStop(1, '#0f3f4a'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,240,200,.09)'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(w / 2, -20); const a = i / 12 * PI; g.lineTo(w / 2 + Math.cos(a) * 900, Math.sin(a) * 900); g.lineTo(w / 2 + Math.cos(a + 0.13) * 900, Math.sin(a + 0.13) * 900); g.fill(); } });
    o.caja(3.16, 2.5, 0.12, 0, 2.05, -0.16, MADERA, { mat: 'laca' }).plano(2.9, 2.3, 0, 2.07, -0.09, '#fff', { mat: 'fondo-lluvia', seg: [4, 4] });
    for (const s of [-1, 1]) o.caja(0.13, 2.56, 0.34, s * 1.52, 2.05, -0.06, '#c8392f', { mat: 'laca', redondo: 0.04 }).tubo(0.06, 0.08, 0.86, s * 1.45, 0.42, -0.1, MADERA, { mat: 'laca' });
    o.caja(3.2, 0.14, 0.36, 0, 3.32, -0.06, '#c8392f', { mat: 'laca', redondo: 0.04 }).caja(3.2, 0.12, 0.36, 0, 0.83, -0.06, '#c8392f', { mat: 'laca', redondo: 0.04 });
    for (let i = 0; i < 17; i++) o.bola(0.035, -1.52 + i * 0.19, 3.41, 0.05, i % 2 ? '#fff0c0' : '#ffb03a', { mat: 'luz', lados: 7, filas: 5 });
    for (let f = 0; f < FILAS; f++) for (let i = 0; i <= f; i++) o.tubo(0.017, 0.017, 0.12, xDe(f, i), Y0 - f * PY, -0.02, '#f2d27c', { mat: 'metal', rx: PI / 2, lados: 8 }).bola(0.021, xDe(f, i), Y0 - f * PY, 0.04, '#fff0c0', { mat: 'metal', lados: 8, filas: 6 });
    for (let i = 0; i <= 13; i++) o.caja(0.018, 0.3, 0.14, (i - 6.5) * PX, YB - 0.15, -0.02, ORO, { mat: 'metal' });
    o.choque(0, -0.1, 3.3, 0.5);
  },
  vivo(m) {
    const premios = pantalla(PX * 13, 0.26, 130, { luz: true }); m.poner(premios, 0, YB - 0.17, -0.07); let riesgo = 'tranquila', luz = -1, ficha = null;
    const ver = () => premios.pintar((g, w, h) => { PAGA[riesgo].forEach((x, i) => { g.fillStyle = i === luz ? '#ffffff' : x >= 5 ? '#c3202e' : x > 1 ? '#d9862b' : x === 1 ? '#2f7f86' : '#24343c'; g.fillRect(i * w / 13, 0, w / 13 + 1, h); escribir(g, `×${String(x).replace('.', ',')}`, (i + 0.5) * w / 13, h / 2, 44, { color: i === luz ? '#1c1210' : '#fff6df', ancho: w / 13 * 0.86 }); }); });
    ver();
    const pon = (r) => { if (r && r !== riesgo) { riesgo = r; luz = -1; ver(); } };
    return {
      alElegir: pon,
      limpiar(c) { pon(c.op.lado); luz = -1; ver(); m.sacar(ficha); ficha = null; },
      async mostrar(r, c) {
        const v = r.vista, p = [[0, Y0 + 0.24]]; let i = 0; v.camino.forEach((d, f) => { p.push([xDe(f, i), Y0 - f * PY + 0.075]); i += d; }); p.push([xDe(FILAS, v.cae), YB - 0.2]);
        ficha = new THREE.Group(); const d = ficha3d(c.monto); d.rotation.x = PI / 2; ficha.add(d); ficha.scale.setScalar(1.15); m.g.add(ficha); let tramo = -1;
        await m.animar(3600, (k) => { const t = Math.min(p.length - 1.0001, k * (p.length - 1)), n = Math.floor(t), q = t - n, [ax, ay] = p[n], [bx, by] = p[n + 1]; ficha.position.set(ax + (bx - ax) * q, ay + (by - ay) * q * q + Math.sin(q * PI) * (n ? 0.045 : 0), Z + 0.02); ficha.rotation.z -= (bx - ax) * 0.5; if (n !== tramo) { tramo = n; if (n > 0) m.suena('clavo'); } });
        luz = v.cae; ver(); m.suena('ficha');
        return `Cayó en ×${String(v.x).replace('.', ',')}`;
      },
    };
  },
};
