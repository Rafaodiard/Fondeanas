// Tragamonedas: tres máquinas; la del medio se juega y las otras dos acompañan. Los rodillos son curvos y giran de verdad.
import { THREE, PI, ORO, movil, textura, escribir } from './comun.js';
import { neon, svgEn, texturaDe } from '../tres/texturas.js';
import { SIMBOLO } from '../dibujos.js';
import { SIMBOLOS, TIRA, PAGA3, PAGA2 } from '../reglas/tragamonedas.js';

const N = TIRA.length, Y = 1.68, S = 0.205, AN = 0.27, RADIO = 1.1; // alto de la ventana, tamaño de cada figura y curva del rodillo
const MAQUINAS = [[-1.55, '#2f6fb2', 'Lluvia de Oro', '#8ad0ff'], [0, '#a3172b', 'Siete de Oro', '#ffc04a'], [1.55, '#2f7a4d', 'La Cosecha', '#a8ff7a']];
function tira() {
  textura('tira', 128, 128 * N, (g, w, h, listo) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#d9c9a4'); q.addColorStop(0.2, '#fffaf0'); q.addColorStop(0.8, '#fffaf0'); q.addColorStop(1, '#d9c9a4'); g.fillStyle = q; g.fillRect(0, 0, w, h); TIRA.forEach((s, i) => svgEn(g, SIMBOLO[SIMBOLOS[s]], 14, i * 128 + 14, 100, 100, listo)); }, { rep: true });
  textura('tapa-rodillo', 64, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(20,6,2,.88)'); q.addColorStop(0.3, 'rgba(20,6,2,.12)'); q.addColorStop(0.5, 'rgba(255,255,255,0)'); q.addColorStop(0.7, 'rgba(20,6,2,.12)'); q.addColorStop(1, 'rgba(20,6,2,.88)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }, { alfa: true });
  textura('premios-slots', 512, 256, (g, w, h, listo) => { g.fillStyle = '#1a0c08'; g.fillRect(0, 0, w, h); PAGA3.forEach((x, s) => { const c = s % 2, f = 2 - Math.floor(s / 2); for (let i = 0; i < 3; i++) svgEn(g, SIMBOLO[SIMBOLOS[s]], 16 + c * 256 + i * 44, 14 + f * 80, 42, 42, listo); escribir(g, `×${x}`, 210 + c * 256, 36 + f * 80, 34, { color: '#ffd46a', ancho: 78 }); if (PAGA2[s]) escribir(g, `dos ×${PAGA2[s]}`, 82 + c * 256, 70 + f * 80, 19, { color: '#e8d6ae' }); }); });
}
function rodillo(tex) { // un pedazo de cilindro: la figura del medio queda en y = 0
  const n = 14, arco = S * 3.3 / RADIO, P = [], U = [], I = [];
  for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * arco; for (const s of [-1, 1]) { P.push(s * AN / 2, Math.sin(a) * RADIO, (Math.cos(a) - 1) * RADIO); U.push(s < 0 ? 0 : 1, a * RADIO / S / N); } if (i < n) { const k = i * 2; I.push(k, k + 1, k + 3, k, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const mt = new THREE.MeshBasicMaterial({ map: tex }); return new THREE.Mesh(g, mt);
}
export default {
  boton: 'Tirar', ojo: [0, 1.95, 2.15], mira: [0, 1.7, 0], fov: 60, consola: { y: 0.95, z: 0.62 }, cartel: [0, 2.15, 0.5], nombre: [0, 3.05, 0], ayuda: 'Tres iguales en la línea del medio. La palanca también sirve.',
  quieto(o) {
    tira();
    for (const [x, c, t, nc] of MAQUINAS) o.en(x, 0, -0.12, 0, () => {
      const k = x ? 0 : 1; neon(`slot${x}`, t, nc, { w: 768, h: 160 });
      o.caja(1.3, 0.95, 0.8, 0, 0.475, 0, c, { mat: 'laca', redondo: 0.04 }).caja(1.22, 1.5, 0.62, 0, 1.68, -0.08, c, { mat: 'laca', redondo: 0.05 }).caja(1.34, 0.06, 0.86, 0, 0.96, 0, ORO, { mat: 'metal' }).caja(1.3, 0.46, 0.5, 0, 2.58, -0.08, '#24110a', { mat: 'laca', redondo: 0.08 }).caja(1.36, 0.05, 0.56, 0, 2.83, -0.08, ORO, { mat: 'metal' }).caja(1.36, 0.05, 0.56, 0, 2.35, -0.08, ORO, { mat: 'metal' });
      for (const s of [-1, 1]) o.caja(1.06, 0.07, 0.1, 0, Y + s * 0.355, 0.27, ORO, { mat: 'metal', redondo: 0.02 }).caja(0.07, 0.78, 0.1, s * 0.5, Y, 0.27, ORO, { mat: 'metal', redondo: 0.02 }); o.caja(0.96, 0.68, 0.01, 0, Y, 0.232, '#140806');
      o.plano(1.08, 0.54, 0, 1.18, 0.236, '#fff', { mat: 'premios-slots', uv: [1, 1] });
      if (!k) for (let i = 0; i < 3; i++) o.plano(AN, S * 3, (i - 1) * 0.3, Y, 0.268, '#fff', { mat: 'tira', uv: [1, 3 / N, 0, ((i * 7 + (x > 0 ? 3 : 0)) % N) / N] }).plano(AN, S * 3, (i - 1) * 0.3, Y, 0.27, '#fff', { mat: 'tapa-rodillo' });
      for (let i = 0; i < 14; i++) o.bola(0.026, -0.58 + i * 0.0892, 2.83, 0.21, i % 2 ? '#fff0c0' : nc, { mat: 'luz', lados: 7, filas: 5 });
      o.tubo(0.16, 0.1, 0.06, 0, 2.9, -0.08, ORO, { mat: 'metal' }).bola(0.14, 0, 2.95, -0.08, nc, { mat: 'luz' });
      o.caja(0.7, 0.05, 0.22, 0, 0.42, 0.45, ORO, { mat: 'metal' }).caja(0.6, 0.2, 0.05, 0, 0.55, 0.4, '#140806');
    });
    for (const x of [-1.55, 1.55]) o.tubo(0.2, 0.2, 0.1, x, 0.62, 0.95, '#a3172b', { mat: 'laca' }).tubo(0.03, 0.03, 0.6, x, 0.3, 0.95, ORO, { mat: 'metal' }).tubo(0.05, 0.2, 0.04, x, 0.02, 0.95, ORO, { mat: 'metal' }).redondo(x, 0.95, 0.2);
    o.choque(0, -0.12, 4.6, 0.86);
  },
  vivo(m) {
    const base = texturaDe('tira').t, tex = [0, 1, 2].map(() => { const t = base.clone(); t.needsUpdate = true; return t; }), en = [4, 6, 16];
    const revisar = setInterval(() => { tex.forEach((t) => { t.needsUpdate = true; }); if (++veces > 5) clearInterval(revisar); }, 700); let veces = 0; // las figuras son SVG y llegan un ratito después
    const pon = (i, s) => { tex[i].offset.y = 1 - (((s % N) + N) % N + 0.5) / N; };
    [0, 1, 2].forEach((i) => { const r = rodillo(tex[i]); m.poner(r, (i - 1) * 0.3, Y, 0.18); pon(i, en[i]); });
    m.poner(movil((o) => { for (let i = 0; i < 3; i++) o.plano(AN, S * 3, (i - 1) * 0.3, 0, 0, '#fff', { mat: 'tapa-rodillo' }); }), 0, Y, 0.184);
    const linea = m.poner(movil((o) => { o.caja(0.94, 0.012, 0.01, 0, S / 2, 0, '#ffd46a', { mat: 'luz' }).caja(0.94, 0.012, 0.01, 0, -S / 2, 0, '#ffd46a', { mat: 'luz' }); for (const s of [-1, 1]) o.geo(new THREE.ConeGeometry(0.03, 0.05, 3), s * 0.49, 0, 0, '#ff4a3a', { mat: 'luz', rz: s * PI / 2 }); }), 0, Y, 0.19);
    m.poner(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.25), new THREE.MeshBasicMaterial({ map: texturaDe('neon-slot0').t, transparent: true, depthWrite: false })), 0, 2.58, 0.06);
    m.poner(movil((o) => { for (const x of [-1.55, 1.55]) o.plano(1.2, 0.25, x, 0, 0, '#fff', { mat: `neon-slot${x}` }); }), 0, 2.58, 0.06);
    const palanca = m.poner(movil((o) => { o.tubo(0.022, 0.022, 0.62, 0, 0.31, 0, '#e8e8e8', { mat: 'metal' }).bola(0.07, 0, 0.66, 0, '#e02a2a', { mat: 'laca' }).tubo(0.07, 0.07, 0.1, 0, 0, 0, ORO, { mat: 'metal', rz: PI / 2 }); }), 0.71, 1.35, 0.06); palanca.rotation.x = -0.15;
    const mano = m.poner(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 0.3), new THREE.MeshBasicMaterial({ visible: false })), 0.7, 1.7, 0); m.toca(mano, { texto: 'Tirar de la palanca', hacer: () => m.jugar() });
    let t = 0, premio = 0;
    return {
      limpiar() { premio = 0; },
      async mostrar(r) {
        const { paran, x } = r.vista; m.suena('para');
        m.animar(620, (k) => { palanca.rotation.x = -0.15 + Math.sin(k * PI) * 1.25; });
        await Promise.all(tex.map(async (_, i) => { const de = en[i], a = paran[i], hasta = a - N * (3 + i) - (a > de ? N : 0); let c = 0; await m.animar(1100 + i * 480, (k) => { const e = k < 0.92 ? (1 - (1 - k / 0.92) ** 2.2) * 1.012 : 1.012 - 0.012 * ((k - 0.92) / 0.08), s = de + (hasta - de) * e; pon(i, s); if (Math.floor(s / 2) !== c) { c = Math.floor(s / 2); if (i === 2) m.suena('tic'); } }); en[i] = a; pon(i, a); m.suena('para'); }));
        premio = x > 0 ? 3 : 0; await m.pausa(180);
        return x >= 60 ? '¡Tremendo premio!' : '';
      },
      cuadro(dt) { t += dt; premio = Math.max(0, premio - dt); linea.visible = premio ? Math.floor(t * 8) % 2 === 0 : true; },
    };
  },
};
