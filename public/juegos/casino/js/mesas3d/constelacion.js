// Constelaciones: un pedazo de cielo en la pared. Se eligen cinco estrellas y se encienden diez.
import { THREE, PI, TAU, ORO, movil, textura, pantalla, escribir } from './comun.js';
import { ESTRELLAS, ELIGE, PAGA } from '../reglas/constelacion.js';

const W = 5.2, H = 2.5, Y = 2.05, Z = -0.36, azar = (i, k) => { const a = Math.sin(i * k) * 43758.5; return a - Math.floor(a); };
const LUGAR = Array.from({ length: ESTRELLAS }, (_, i) => [((i % 8) + 0.5) / 8 * W - W / 2 + (azar(i, 91.7) - 0.5) * 0.3, Y + H / 2 - (Math.floor(i / 8) + 0.5) / 5 * H + (azar(i, 47.3) - 0.5) * 0.24]);
const COL = { nada: new THREE.Color('#8f9ce0'), mia: new THREE.Color('#ffd46a'), luz: new THREE.Color('#dff0ff'), bien: new THREE.Color('#7affa8') };
export default {
  boton: 'Mirar\nel cielo', ojo: [0, 2.0, 3.2], mira: [0, 1.95, 0], fov: 62, consola: { y: 0.84, z: 1.15, e: 1.15 }, cartel: [0, 2.1, 0.4], nombre: [0, 3.65, -0.3], ayuda: 'Elegí cinco estrellas. Se van a encender diez.',
  quieto(o) {
    textura('cielo-mesa', 1024, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#0b1038'); q.addColorStop(0.5, '#1b1f5a'); q.addColorStop(1, '#2a1a52'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (const [x, y, r, c] of [[300, 180, 240, '120,90,220'], [760, 330, 260, '60,130,210'], [560, 120, 160, '220,120,170']]) { const n = g.createRadialGradient(x, y, 0, x, y, r); n.addColorStop(0, `rgba(${c},.3)`); n.addColorStop(1, `rgba(${c},0)`); g.fillStyle = n; g.fillRect(0, 0, w, h); } for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(255,250,230,${0.15 + azar(i, 3.1) * 0.5})`; g.fillRect(azar(i, 12.9) * w, azar(i, 78.2) * h, 2, 2); } });
    o.caja(W + 0.5, H + 0.5, 0.2, 0, Y, Z - 0.13, '#39406e', { mat: 'laca', redondo: 0.06 }).plano(W + 0.1, H + 0.1, 0, Y, Z - 0.02, '#fff', { mat: 'cielo-mesa' });
    for (const s of [-1, 1]) o.caja(W + 0.5, 0.1, 0.26, 0, Y + s * (H / 2 + 0.14), Z - 0.1, ORO, { mat: 'metal', redondo: 0.02 }).caja(0.1, H + 0.4, 0.26, s * (W / 2 + 0.14), Y, Z - 0.1, ORO, { mat: 'metal', redondo: 0.02 }).caja(0.2, 0.8, 0.5, s * 2.2, 0.4, Z - 0.1, '#39406e', { mat: 'laca' });
    o.tubo(0.03, 0.03, 1.2, 2.75, 0.6, 0.45, ORO, { mat: 'metal' }).tubo(0.075, 0.055, 0.8, 2.75, 1.32, 0.45, ORO, { mat: 'metal', rx: 1.05 }).redondo(2.75, 0.45, 0.2).choque(0, -0.45, 5.8, 0.5);
  },
  vivo(m) {
    const f = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + PI / 2, r = i % 2 ? 0.028 : 0.085; f[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const G = new THREE.ShapeGeometry(f), mt = new THREE.MeshBasicMaterial(), I = new THREE.InstancedMesh(G, mt, ESTRELLAS), halos = LUGAR.map(([x, y]) => { const h = m.poner(movil((o) => o.plano(0.42, 0.42, 0, 0, 0, '#5a7ac0', { mat: 'halo' })), x, y, Z + 0.01); h.visible = false; return h; }); m.g.add(I); I.frustumCulled = false;
    const est = LUGAR.map(() => ({ c: 'nada', e: 1 })), M = new THREE.Matrix4(); let elegidas = [], t = 0, trabado = false, lineas = [];
    const pinta = () => { est.forEach((s, i) => { M.makeScale(s.e, s.e, 1).setPosition(LUGAR[i][0], LUGAR[i][1], Z + 0.02); I.setMatrixAt(i, M); I.setColorAt(i, COL[s.c]); }); I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true; };
    const premios = pantalla(3.6, 0.2, 80, { luz: true }); m.poner(premios, 0, Y - H / 2 - 0.3, Z + 0.06); let gano = -1; const verPremios = () => premios.pintar((g, w, h) => { g.fillStyle = '#0c1130'; g.fillRect(0, 0, w, h); [2, 3, 4, 5].forEach((n, i) => { if (n === gano) { g.fillStyle = '#c3202e'; g.fillRect(i * w / 4, 0, w / 4, h); } escribir(g, `${n} de ${ELIGE}: ×${PAGA[n]}`, (i + 0.5) * w / 4, h / 2, 42, { ancho: w / 4.5 }); }); }); verPremios();
    const ver = () => { est.forEach((s, i) => { s.c = elegidas.includes(i) ? 'mia' : 'nada'; s.e = s.c === 'mia' ? 1.6 : 1; halos[i].visible = s.c === 'mia'; }); pinta(); };
    const limpiar = () => { lineas.forEach((l) => m.sacar(l)); lineas = []; gano = -1; verPremios(); ver(); };
    const sorteo = () => { elegidas = [...Array(ESTRELLAS).keys()].sort(() => Math.random() - 0.5).slice(0, ELIGE); }; sorteo(); ver();
    const pared = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ visible: false })); m.poner(pared, 0, Y, Z + 0.03);
    m.toca(pared, { si: () => !trabado, lugar(p) { let i = 0, d = 9; LUGAR.forEach(([x, y], k) => { const q = Math.hypot(p.x - x, p.y - y); if (q < d) { d = q; i = k; } }); return d < 0.26 ? { i, x: LUGAR[i][0], y: LUGAR[i][1], z: Z + 0.015, w: 0.3, h: 0.3, r: [0, 0, PI / 4], texto: elegidas.includes(i) ? 'Soltar' : 'Elegir' } : null; },
      hacer({ i }) { if (elegidas.includes(i)) elegidas = elegidas.filter((x) => x !== i); else elegidas = [...elegidas, i].slice(-ELIGE); m.suena('clavo'); limpiar(); const f2 = ELIGE - elegidas.length; m.decir(f2 ? `Te ${f2 === 1 ? 'falta una' : `faltan ${f2}`}.` : ''); } });
    return {
      op: () => ({ lado: [...elegidas] }), falta: () => (elegidas.length === ELIGE ? null : 'Primero elegí cinco estrellas.'),
      limpiar(c) { if (!c.mio && Array.isArray(c.op.lado)) elegidas = [...c.op.lado]; trabado = true; limpiar(); },
      async mostrar(r) {
        const bien = [];
        for (const n of r.vista.luces) {
          const si = elegidas.includes(n); est[n].c = si ? 'bien' : 'luz'; est[n].e = si ? 2.4 : 1.9; halos[n].visible = true; pinta(); m.suena(si ? 'sube' : 'clavo');
          if (si) { if (bien.length) { const [a, b] = [LUGAR[bien.at(-1)], LUGAR[n]], l = Math.hypot(a[0] - b[0], a[1] - b[1]), q = m.poner(movil((o) => o.caja(l, 0.018, 0.01, 0, 0, 0, '#7affa8', { mat: 'luz', rz: Math.atan2(b[1] - a[1], b[0] - a[0]) })), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Z + 0.012); lineas.push(q); } bien.push(n); }
          await m.pausa(si ? 460 : 270);
        }
        gano = r.vista.aciertos; verPremios(); trabado = false; return `${r.vista.aciertos} de ${ELIGE}`;
      },
      cuadro(dt) { t += dt; halos.forEach((h, i) => { if (h.visible) h.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.14); }); },
    };
  },
};
