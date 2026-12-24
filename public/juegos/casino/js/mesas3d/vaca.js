// La vaca loca: un corral con 36 pastitos. La vaca pasea y, en alguno, pasa lo que tiene que pasar.
import { THREE, PI, movil, textura } from './comun.js';
import { LADO, PASTITOS, PAGA } from '../reglas/vaca.js';

const T = 1.0, M = LADO * T / 2, centro = (n) => [(n % LADO - (LADO - 1) / 2) * T, (Math.floor(n / LADO) - (LADO - 1) / 2) * T];
function armarVaca() {
  const g = movil((o) => {
    o.capsula(0.36, 0.72, 0, 0.92, 0, '#fffaf0', { rx: PI / 2, lados: 18 });
    for (const [x, y, z, r, e] of [[0.27, 1.02, 0.2, 0.2, [0.5, 1, 1.2]], [-0.28, 0.9, -0.28, 0.23, [0.5, 1, 1.1]], [0.08, 1.24, -0.2, 0.2, [1.1, 0.35, 1.2]], [-0.22, 1.1, 0.34, 0.14, [0.6, 1, 1]]]) o.bola(r, x, y, z, '#2b2320', { escala: e });
    o.bola(0.13, 0, 0.6, -0.22, '#f2a9a0', { escala: [1, 0.8, 1] }).tubo(0.02, 0.02, 0.5, 0, 0.92, -0.76, '#e9e2d0', { rx: -0.25 }).bola(0.05, 0, 0.66, -0.83, '#2b2320');
  });
  const cabeza = movil((o) => {
    o.caja(0.32, 0.34, 0.42, 0, 0, 0.1, '#fffaf0', { redondo: 0.1, lados: 3 }).caja(0.34, 0.2, 0.2, 0, -0.1, 0.3, '#f2a9a0', { redondo: 0.08, lados: 3 }).bola(0.13, 0.11, 0.08, 0.1, '#2b2320', { escala: [0.7, 0.9, 1] });
    for (const s of [-1, 1]) o.bola(0.045, s * 0.135, 0.07, 0.27, '#fff').bola(0.026, s * 0.145, 0.07, 0.305, '#1c120a').bola(0.022, s * 0.07, -0.09, 0.4, '#a8605a').geo(new THREE.ConeGeometry(0.035, 0.16, 8), s * 0.12, 0.24, 0, '#e8d6ae', { rz: -s * 0.4 }).bola(0.08, s * 0.24, 0.1, 0, '#2b2320', { escala: [1.3, 0.5, 0.7] });
    o.bola(0.05, 0, -0.24, 0.05, '#d9a94a', { mat: 'metal' });
  });
  cabeza.position.set(0, 1.18, 0.68); g.add(cabeza);
  const patas = [0, 1].map((k) => { const p = movil((o) => { for (const [x, z] of k ? [[-0.2, 0.4], [0.2, -0.4]] : [[0.2, 0.4], [-0.2, -0.4]]) o.tubo(0.085, 0.07, 0.55, x, -0.26, z, '#fffaf0').tubo(0.08, 0.085, 0.1, x, -0.55, z, '#2b2320'); }); p.position.y = 0.62; g.add(p); return p; });
  return { g, cabeza, patas };
}
export default {
  boton: 'Soltar\na la vaca', sueltas: true, ojo: [0, 4.2, 5.0], mira: [0, 0, 0.5], fov: 60, consola: { y: 1.0, z: 3.72, e: 1.35 }, cartel: [0, 2.6, 0], nombre: [0, 3.1, -3.3], parado: 4.45, ayuda: `Cada pastito paga ×${PAGA}. Podés poner fichas en varios.`,
  quieto(o) {
    textura('pasto', 1024, 1024, (g, w) => { const c = w / LADO; for (let i = 0; i < PASTITOS; i++) { const x = i % LADO, y = Math.floor(i / LADO); g.fillStyle = (x + y) % 2 ? '#8cc25a' : '#78b04a'; g.fillRect(x * c, y * c, c, c); } for (let i = 0; i < 5200; i++) { const x = (i * 7919) % w, y = (i * 6131) % w; g.strokeStyle = ['#a4d670', '#5f9a3a', '#6aa844'][i % 3]; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (i % 5) - 2, y - 9); g.stroke(); } });
    o.caja(LADO * T + 0.3, 0.08, LADO * T + 0.3, 0, 0.04, 0, '#6a4a2c').plano(LADO * T, LADO * T, 0, 0.085, 0, '#fff', { mat: 'pasto', rx: -PI / 2, seg: [8, 8] });
    for (const s of [0, 1, 2, 3]) o.en(0, 0, 0, s * PI / 2, () => { for (let i = 0; i <= 6; i++) o.caja(0.11, 0.86, 0.11, -M - 0.1 + i * (LADO * T + 0.2) / 6, 0.43, M + 0.1, '#c98a4a', { mat: 'laca' }); for (const y of s ? [0.35, 0.68] : [0.3, 0.52]) o.caja(LADO * T + 0.3, 0.1, 0.05, 0, y, M + 0.1, '#e0a868', { mat: 'laca' }); });
    o.caja(1.1, 0.4, 0.4, -M - 0.65, 0.2, -1, '#8f969c', { mat: 'metal', ry: PI / 2 }).caja(0.95, 0.02, 0.3, -M - 0.65, 0.38, -1, '#7ac0e0', { ry: PI / 2 }); for (const z of [1, 1.55]) o.tubo(0.32, 0.32, 0.7, -M - 0.6, 0.32, z, '#e3c25a', { rx: PI / 2 });
    o.choque(0, 0, LADO * T + 0.5, LADO * T + 0.5).choque(-M - 0.62, 0.3, 0.6, 3.4);
  },
  vivo(m) {
    const V = armarVaca(); m.g.add(V.g); let donde = 14, anda = 0, t = 0, sorpresa = 0, pilas = {}; V.g.scale.setScalar(0.92);
    const pon = (n) => { const [x, z] = centro(n); V.g.position.set(x, 0.085, z); }; pon(donde); V.g.rotation.y = 0.5;
    const bosta = m.poner(movil((o) => { [[0.24, 0.07], [0.19, 0.17], [0.13, 0.26], [0.06, 0.34]].forEach(([r, y]) => o.bola(r, 0, y, 0, '#6b4022', { escala: [1, 0.55, 1] })); })), marca = m.poner(movil((o) => o.caja(T, 0.02, T, 0, 0, 0, '#ffd46a', { mat: 'luz' }))); bosta.visible = marca.visible = false;
    const campo = new THREE.Mesh(new THREE.PlaneGeometry(LADO * T, LADO * T), new THREE.MeshBasicMaterial({ visible: false })); campo.rotation.x = -PI / 2; m.poner(campo, 0, 0.1, 0);
    m.toca(campo, { lugar(p) { const x = Math.floor((p.x + M) / T), y = Math.floor((p.z + M) / T); if (x < 0 || y < 0 || x >= LADO || y >= LADO) return null; const id = String(y * LADO + x), [a, b] = centro(Number(id)); return { id, x: a, y: 0.11, z: b, w: T, h: T, texto: `Pastito ${Number(id) + 1}` }; }, hacer: (z, b) => (b === 2 ? m.sueltas.sacar(z.id) : m.sueltas.tocar(z.id)) });
    return {
      fichas(f) { for (const k of Object.keys(pilas)) if (pilas[k].n !== f[k]) { m.sacar(pilas[k].p); delete pilas[k]; } for (const [k, n] of Object.entries(f)) if (!pilas[k] && Number(k) >= 0 && Number(k) < PASTITOS) { const [x, z] = centro(Number(k)); pilas[k] = { n, p: m.pila(n, x + 0.24, 0.09, z + 0.24, 3.6) }; } },
      limpiar() { bosta.visible = marca.visible = false; },
      async mostrar(r) {
        m.suena('mu');
        for (const n of r.vista.camino) {
          const [x, z] = centro(n), p = V.g.position, dx = x - p.x, dz = z - p.z, de = V.g.rotation.y, a = Math.atan2(dx, dz); let g = a - de; while (g > PI) g -= PI * 2; while (g < -PI) g += PI * 2;
          anda = 1; m.suena('trote'); const x0 = p.x, z0 = p.z; await m.animar(300, (k) => { p.x = x0 + dx * k; p.z = z0 + dz * k; if (dx || dz) V.g.rotation.y = de + g * Math.min(1, k * 2.4); }); donde = n;
        }
        anda = 0; await m.pausa(450); sorpresa = 0.9; m.suena('plop'); const [x, z] = centro(r.vista.n), a = V.g.rotation.y; bosta.position.set(x - Math.sin(a) * 0.36, 0.085, z - Math.cos(a) * 0.36); bosta.visible = true; marca.position.set(x, 0.095, z); marca.visible = true;
        const p0 = V.g.position.clone(), L = M - 0.62, fx = Math.max(-L, Math.min(L, p0.x + Math.sin(a) * 0.34)), fz = Math.max(-L, Math.min(L, p0.z + Math.cos(a) * 0.34)); await m.animar(450, (k) => { V.g.position.set(p0.x + (fx - p0.x) * k, 0.085, p0.z + (fz - p0.z) * k); }); await m.pausa(250);
        return r.devuelve ? '¡Justo ahí!' : 'Fue en otro pastito';
      },
      cuadro(dt) { t += dt; const s = anda ? Math.sin(t * 16) * 0.55 : 0; V.patas[0].rotation.x = s; V.patas[1].rotation.x = -s; sorpresa = Math.max(0, sorpresa - dt); V.cabeza.rotation.x = sorpresa ? -0.5 : anda ? 0.1 : 0.25 + Math.sin(t * 0.7) * 0.35; V.cabeza.rotation.y = anda ? 0 : Math.sin(t * 0.5) * 0.3; V.cabeza.position.y = 1.18 + (anda ? 0 : -Math.max(0, Math.sin(t * 0.7)) * 0.25); if (marca.visible) marca.scale.setScalar(0.96 + Math.sin(t * 6) * 0.03); },
    };
  },
};
