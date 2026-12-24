// La gallina en la ruta: una maqueta de diez carriles con autitos que no paran.
import { THREE, PI, MADERA, movil, textura, veces, botonCobrar, escribir } from './comun.js';
import { CARRILES, subio } from '../reglas/gallina.js';

const N = CARRILES.length, AN = 0.36, X0 = -N * AN / 2, xDe = (n) => (n === 0 ? X0 - 0.24 : X0 + (n - 0.5) * AN), Y = 0.86, LZ = 0.82, COLOR = ['#c3202e', '#2f6fb2', '#e9a63a', '#efe6d2', '#3f7a4d', '#7a4fb0'];
export default {
  boton: 'Salir a\nla ruta', ojo: [0, 2.2, 1.95], mira: [0, 0.84, 0.1], fov: 64, consola: { y: 0.92, z: 1.3 }, cartel: [0, 1.65, 0], nombre: [0, 2.9, -1.2], ayuda: 'Diez carriles. Cuando cobrás, la gallina se queda donde llegó.',
  quieto(o) {
    textura('ruta', 1300, 512, (g, w, h) => {
      g.fillStyle = '#3c3f46'; g.fillRect(0, 0, w, h); const c = w / (N * AN + 0.96), a = 0.48 * c; g.fillStyle = '#7fb24a'; g.fillRect(0, 0, a, h); g.fillRect(w - a, 0, a, h); g.fillStyle = '#cfc6b4'; g.fillRect(a - 26, 0, 26, h); g.fillRect(w - a, 0, 26, h);
      g.strokeStyle = '#f0dca0'; g.lineWidth = 6; g.setLineDash([36, 28]); for (let i = 1; i < N; i++) { g.beginPath(); g.moveTo(a + i * AN * c, 0); g.lineTo(a + i * AN * c, h); g.stroke(); } g.setLineDash([]);
      for (let i = 0; i < N; i++) { g.fillStyle = 'rgba(12,21,18,.75)'; g.beginPath(); g.roundRect(a + i * AN * c + 8, h - 64, AN * c - 16, 52, 12); g.fill(); escribir(g, veces(subio(i + 1)), a + (i + 0.5) * AN * c, h - 38, 34, { color: '#ffd46a', ancho: AN * c - 26 }); }
    });
    o.caja(4.6, 0.12, 1.9, 0, Y - 0.07, 0, MADERA, { mat: 'laca', redondo: 0.04 }).caja(4.0, Y - 0.12, 1.4, 0, (Y - 0.12) / 2, 0, '#2c140b', { mat: 'laca' }).plano(N * AN + 0.96, 1.66, 0, Y + 0.002, 0, '#fff', { mat: 'ruta', rx: -PI / 2, seg: [8, 4] });
    for (const s of [-1, 1]) { o.caja(0.42, 0.34, 0.26, s * 2.02, Y + 0.17, -0.55, s < 0 ? '#c8392f' : '#d9a94a').geo(new THREE.ConeGeometry(0.34, 0.2, 4), s * 2.02, Y + 0.42, -0.55, '#5a2a16', { ry: PI / 4 }); for (const z of [-0.1, 0.35]) o.tubo(0.02, 0.025, 0.14, s * 2.1, Y + 0.07, z, '#5a3a20').bola(0.11, s * 2.1, Y + 0.22, z, '#3f8a42'); }
    o.choque(0, 0, 4.6, 1.95);
  },
  vivo(m) {
    const autos = CARRILES.map((_, i) => { const a = movil((o) => { const c = COLOR[i % 6]; o.caja(0.2, 0.09, 0.36, 0, 0.075, 0, c, { mat: 'laca', redondo: 0.03 }).caja(0.17, 0.08, 0.19, 0, 0.145, -0.02, '#26323c', { mat: 'laca', redondo: 0.025 }).caja(0.16, 0.03, 0.15, 0, 0.18, -0.02, c, { mat: 'laca', redondo: 0.01 }); for (const x of [-0.09, 0.09]) for (const z of [-0.11, 0.11]) o.tubo(0.035, 0.035, 0.03, x, 0.035, z, '#15161a', { rz: PI / 2 }); for (const x of [-0.06, 0.06]) o.caja(0.04, 0.025, 0.01, x, 0.08, 0.182, '#fff3cf', { mat: 'luz' }); }); const s = i % 2 ? -1 : 1; a.rotation.y = s > 0 ? 0 : PI; m.poner(a, xDe(i + 1), Y, 0, s > 0 ? 0 : PI); return { a, s, v: 0.75 + (i * 7 % 5) * 0.16, z: ((i * 0.77) % 2) - 1, espera: 0 }; });
    const ave = m.poner(movil((o) => { o.bola(0.1, 0, 0.14, 0, '#fffaf0', { escala: [0.85, 0.85, 1.1] }).bola(0.06, 0, 0.25, 0.075, '#fffaf0').bola(0.045, 0, 0.18, 0.05, '#fffaf0').geo(new THREE.ConeGeometry(0.018, 0.05, 6), 0, 0.245, 0.145, '#e9a63a', { rx: PI / 2 }).bola(0.022, 0, 0.312, 0.07, '#c3202e').bola(0.018, 0, 0.305, 0.1, '#c3202e').bola(0.016, 0, 0.21, 0.13, '#c3202e').caja(0.05, 0.1, 0.08, 0, 0.2, -0.1, '#f0e6d2', { rx: -0.6, redondo: 0.02 }); for (const s of [-1, 1]) o.bola(0.01, s * 0.045, 0.262, 0.115, '#1c120a').bola(0.07, s * 0.075, 0.15, -0.01, '#f0e6d2', { escala: [0.3, 0.7, 1] }).tubo(0.006, 0.006, 0.07, s * 0.035, 0.035, 0, '#e9a63a'); }), xDe(0), Y, 0.18, PI / 2);
    let n = 0, t = 0, salta = 0, aplasta = -1; const pasados = CARRILES.map((_, i) => { const p = m.poner(movil((o) => o.plano(AN - 0.03, 1.62, 0, 0, 0, '#3fd08a', { mat: 'halo', rx: -PI / 2 })), X0 + (i + 0.5) * AN, Y + 0.006, 0); p.visible = false; return p; });
    return {
      limpiar() { n = 0; ave.position.set(xDe(0), Y, 0.18); ave.rotation.set(0, PI / 2, 0); ave.scale.setScalar(1); aplasta = -1; pasados.forEach((p) => { p.visible = false; }); },
      async mostrar(r, c) {
        const v = r.vista;
        if (c.a === 'cruzar' || v.n > n) {
          const i = v.n - 1, A = autos[i]; m.suena('coco'); salta = 1;
          if (v.choco) { aplasta = i; A.z = 0.18 - A.s * 0.95; }
          const x0 = ave.position.x; await m.animar(v.choco ? 330 : 380, (k) => { ave.position.set(x0 + (xDe(v.n) - x0) * k, Y + Math.sin(k * PI) * 0.16, 0.18); if (v.choco) A.z = 0.18 - A.s * 0.95 * (1 - k); }); n = v.n;
          if (v.choco) { m.suena('bocina'); aplasta = -1; await m.animar(750, (k) => { ave.position.set(xDe(v.n) + k * 0.2, Y + Math.sin(k * PI * 0.8) * 0.95, 0.18 + A.s * k * 1.3); ave.rotation.x = k * 14; }); } else { pasados[i].visible = true; }
        }
        if (r.devuelve === undefined) return '';
        await m.pausa(200); return v.choco ? `La agarró un auto en el carril ${v.n}` : v.n === N ? '¡Cruzó toda la ruta!' : v.n ? `A salvo en el carril ${v.n}` : '';
      },
      acciones: (v, c) => [{ a: 'cruzar', texto: `Cruzar\n${veces(subio(v.n + 1))}` }, botonCobrar(c, v.x, v.n > 0)],
      cuadro(dt) { t += dt; salta = Math.max(0, salta - dt * 2.5); autos.forEach((A, i) => { const quieto = n === i + 1 || aplasta === i; if (aplasta === i) { A.a.position.z = A.z; return; } if (quieto) { const lejos = A.s * -LZ * 0.93; A.z += (lejos - A.z) * Math.min(1, dt * 6); if (Math.abs(A.z - 0.18) < 0.3) A.z = lejos; } else { A.z += A.s * A.v * dt; if (Math.abs(A.z) > LZ + 0.2) A.z = -A.s * (LZ + 0.2 + (i % 3) * 0.15); } A.a.position.z = A.z; A.a.visible = Math.abs(A.z) < LZ + 0.02; }); if (!salta) ave.position.y += (Y - ave.position.y) * (n && ave.rotation.x ? 0 : 1); ave.rotation.z = Math.sin(t * 2.3) * 0.05; },
    };
  },
};
