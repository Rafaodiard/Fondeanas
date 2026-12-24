// El pulpo: un acuario enorme. Se juega a piedra, papel o tijera contra ocho brazos.
import { THREE, PI, TAU, ORO, movil, material, veces, plancha, pantalla, escribir, botonCobrar, textura } from './comun.js';
import { MANO } from '../dibujos.js';
import { MANOS, subio } from '../reglas/pulpo.js';

const NOMBRE = { piedra: 'Piedra', papel: 'Papel', tijera: 'Tijera' }, svg = (k) => `<svg viewBox="0 0 64 64">${MANO[k]}</svg>`;
export default {
  boton: 'Desafiar', ojo: [0, 1.95, 3.35], mira: [0, 1.85, 0], fov: 62, consola: { y: 0.9, z: 1.75, e: 1.15 }, cartel: [0, 2.6, 1.2], nombre: [0, 3.65, 0.6], ayuda: 'Cada vez que le ganás, lo apostado casi se duplica. Empatar no cuenta.',
  quieto(o) {
    textura('fondo-mar', 512, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#3fc0d0'); q.addColorStop(0.6, '#1a7f9a'); q.addColorStop(1, '#0d4a66'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.1)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(30 + i * 70, 0); g.lineTo(60 + i * 70, 0); g.lineTo(20 + i * 70, h); g.lineTo(-30 + i * 70, h); g.fill(); } });
    o.caja(5, 0.5, 2.3, 0, 0.25, -0.1, '#1f5a5a', { mat: 'laca', redondo: 0.06 }).caja(5, 0.3, 2.3, 0, 3.15, -0.1, '#1f5a5a', { mat: 'laca', redondo: 0.06 }).caja(5.06, 0.05, 2.36, 0, 0.5, -0.1, ORO, { mat: 'metal' }).caja(5.06, 0.05, 2.36, 0, 3.0, -0.1, ORO, { mat: 'metal' });
    for (const x of [-1, 1]) for (const z of [-1, 1]) o.tubo(0.07, 0.07, 2.55, x * 2.42, 1.75, -0.1 + z * 1.07, ORO, { mat: 'metal' });
    o.plano(4.8, 2.5, 0, 1.75, -1.12, '#fff', { mat: 'fondo-mar' }).plano(4.8, 2.1, 0, 0.53, -0.1, '#e3cf9a', { rx: -PI / 2, seg: [8, 4] }).plano(4.8, 2.1, 0, 2.98, -0.1, '#cfeff5', { rx: PI / 2, mat: 'luz' });
    for (let i = 0; i < 16; i++) { const x = -2.1 + (i * 1.37) % 4.2, z = -0.95 + (i * 0.53) % 0.7, c = ['#e8637a', '#f0a04a', '#5ab87a', '#9a6ad0'][i % 4], s = 0.8 + (i % 4) * 0.35; if (Math.abs(x) < 0.8) continue; if (i % 3) for (let k = 0; k < 4; k++) o.capsula(0.045, 0.28 * s, x + Math.sin(k * 2) * 0.12, 0.62 + 0.14 * s, z + Math.cos(k * 2) * 0.1, c, { rz: Math.sin(k * 2) * 0.4 }); else o.bola(0.2 * s, x, 0.58, z, c, { escala: [1, 0.7, 1] }); }
    o.caja(0.5, 0.3, 0.34, 1.7, 0.67, 0.3, '#7a4a26', { mat: 'laca', ry: -0.4 }).caja(0.52, 0.05, 0.36, 1.7, 0.7, 0.3, ORO, { mat: 'metal', ry: -0.4 }); for (let i = 0; i < 9; i++) o.tubo(0.045, 0.045, 0.02, 1.4 + (i % 4) * 0.13, 0.55, 0.62 + (i % 3) * 0.08, '#ffd46a', { mat: 'metal' });
    o.plano(4.8, 2.5, 0, 1.75, 1.0, '#fff', { mat: 'vidrio' }).choque(0, -0.1, 5, 2.4);
  },
  vivo(m) {
    const cuerpo = movil((o) => { o.bola(0.62, 0, 0.55, 0, '#e8734f', { mat: 'laca', escala: [1, 1.18, 0.95], lados: 24, filas: 18 }).bola(0.4, 0, 0.02, 0.05, '#dd6d4c', { mat: 'laca' }); for (const s of [-1, 1]) o.bola(0.17, s * 0.23, 0.42, 0.47, '#fff', { mat: 'laca' }); for (const [x, y] of [[-0.35, 0.95], [0.3, 1.02], [0.05, 1.15], [-0.15, 0.85]]) o.bola(0.07, x, y, 0.4, '#f3a688', { escala: [1, 1, 0.4] }); }); m.poner(cuerpo, 0, 1.55, -0.45);
    const ojos = [-1, 1].map((s) => { const p = movil((o) => o.bola(0.085, 0, 0, 0, '#1c120a', { mat: 'laca' })); p.position.set(s * 0.23, 0.42, 0.59); cuerpo.add(p); return p; }), boca = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 16, PI), new THREE.MeshBasicMaterial({ color: '#7a2a1a' })); boca.position.set(0, 0.2, 0.55); cuerpo.add(boca);
    // ocho brazos: tubos que se deforman en cada cuadro
    const S = 9, B = 7, mt = new THREE.MeshMatcapMaterial({ matcap: material('laca').matcap, color: '#d9633f' }); mt.userData.propio = true;
    const brazos = Array.from({ length: 8 }, (_, i) => { const P = new Float32Array((S + 1) * B * 3), I = []; for (let a = 0; a < S; a++) for (let b = 0; b < B; b++) { const p = a * B + b, q = a * B + (b + 1) % B; I.push(p, q, p + B, q, q + B, p + B); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); const k = new THREE.Mesh(g, mt); k.frustumCulled = false; cuerpo.add(k); return { g, P, a: i / 8 * TAU + 0.2, f: i * 1.3 }; });
    const burbujas = m.poner(movil((o) => { for (let i = 0; i < 16; i++) o.bola(0.03 + (i % 3) * 0.018, -2 + (i * 1.13) % 4, (i * 0.61) % 2.3, -0.7 + (i * 0.37) % 1.2, '#dff8ff', { mat: 'metal', lados: 8, filas: 6 }); }), 0, 0.6, 0);
    const peces = [0, 1, 2, 3].map((i) => { const p = movil((o) => o.bola(0.1, 0, 0, 0, ['#ffb03a', '#ffe06a', '#8ad0ff', '#ff7aa0'][i], { mat: 'laca', escala: [0.45, 0.8, 1.3] }).geo(new THREE.ConeGeometry(0.08, 0.12, 4), 0, 0, -0.16, ['#ffb03a', '#ffe06a', '#8ad0ff', '#ff7aa0'][i], { rx: PI / 2, escala: [0.3, 1, 1] })); m.g.add(p); return p; });
    const mano = (x, z, e) => { const g = new THREE.Group(), l = Object.fromEntries(MANOS.concat('duda').map((k) => { const q = plancha(`mano-${k}`, svg(k), e, e, 160); q.visible = false; g.add(q); return [k, q]; })), f = movil((o) => o.tubo(e * 0.72, e * 0.72, 0.03, 0, 0, -0.03, '#123f4a', { mat: 'laca', rx: PI / 2, lados: 32 }).aro(e * 0.72, 0.02, 0, 0, -0.01, ORO, { mat: 'metal', lados: 36 })); g.add(f); m.poner(g, x, 1.72, z); g.ver = (k) => { for (const [n, q] of Object.entries(l)) q.visible = n === k; }; g.ver('duda'); return g; }, suya = mano(-1.35, 0.55, 0.72), mia = mano(1.35, 1.12, 0.72);
    const esc = pantalla(4.6, 0.24, 84, { luz: true }); m.poner(esc, 0, 3.15, 1.06); let n = 0, t = 0, humor = 0, sac = 0; const verEsc = () => esc.pintar((g, w, h) => { g.fillStyle = '#0c2a2e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) { if (i < n) { g.fillStyle = '#c3202e'; g.fillRect(i * w / 10 + 3, 5, w / 10 - 6, h - 10); } escribir(g, veces(subio(i + 1)), (i + 0.5) * w / 10, h / 2, 40, { ancho: w / 11, color: i < n ? '#fff6df' : '#8fd0c8' }); } }); verEsc();
    return {
      limpiar() { n = 0; verEsc(); suya.ver('duda'); mia.ver('duda'); humor = 0; },
      async mostrar(r, c) {
        const v = r.vista;
        if (v.yo && c.a !== 'cobrar') { suya.ver('piedra'); mia.ver('piedra'); sac = 1; for (let i = 0; i < 3; i++) { m.suena('tic'); await m.pausa(210); } sac = 0; suya.ver(v.pulpo); mia.ver(v.yo); m.suena('plop'); humor = v.res === 'gana' ? -1 : v.res === 'pierde' ? 1 : 0; n = v.n; verEsc(); await m.pausa(450); }
        if (r.devuelve === undefined) { if (c.mio) { if (!v.yo) m.decir('¿Qué sacás?'); else m.decir(v.res === 'empate' ? 'Empate. Otra vez.' : `¡Le ganaste! Si seguís y ganás, ${veces(v.sigue)}.`, v.res === 'gana' ? 'gana' : ''); } if (v.res === 'gana') m.suena('sube'); return ''; }
        return v.res === 'pierde' ? `${NOMBRE[v.pulpo]} le gana a ${NOMBRE[v.yo].toLowerCase()}` : v.n ? `Le ganaste ${v.n} ${v.n === 1 ? 'vez' : 'veces'}` : '';
      },
      acciones: (v, c) => [...MANOS.map((k) => ({ a: k, texto: NOMBRE[k] })), botonCobrar(c, v.x, v.n > 0)],
      cuadro(dt, ojo) {
        t += dt; const l = m.g.worldToLocal(ojo.clone()); cuerpo.position.y = 1.55 + Math.sin(t * 1.1) * 0.08; cuerpo.rotation.y = Math.max(-0.5, Math.min(0.5, Math.atan2(l.x, l.z + 0.45) * 0.6)); cuerpo.rotation.z = Math.sin(t * 0.8) * 0.05 + humor * Math.sin(t * 9) * 0.05; ojos.forEach((p, i) => { p.position.x = (i ? 1 : -1) * 0.23 + Math.max(-0.05, Math.min(0.05, l.x * 0.03)); }); boca.rotation.z = humor < 0 ? 0 : PI; boca.position.y = humor < 0 ? 0.14 : 0.24;
        for (const b of brazos) { const ca = Math.cos(b.a), sa = Math.sin(b.a); for (let s = 0; s <= S; s++) { const k = s / S, r = 0.28 + k * 0.72, o = Math.sin(t * 1.8 + b.f - k * 4) * 0.2 * k, y = 0.02 - k * 0.72 + Math.sin(k * PI) * 0.12 + Math.cos(t * 1.4 + b.f + k * 3) * 0.08 * k, cx = ca * r - sa * o, cz = sa * r * 0.75 + ca * o, g = 0.12 * (1 - k * 0.8); for (let j = 0; j < B; j++) { const w = j / B * TAU, h = Math.cos(w) * g, q = (s * B + j) * 3; b.P[q] = cx - sa * h; b.P[q + 1] = y + Math.sin(w) * g; b.P[q + 2] = cz + ca * h; } } b.g.attributes.position.needsUpdate = true; b.g.computeVertexNormals(); }
        burbujas.position.y = 0.55 + (t * 0.35) % 0.6; peces.forEach((p, i) => { const a = t * (0.35 + i * 0.08) * (i % 2 ? 1 : -1) + i * 1.9; p.position.set(Math.cos(a) * 1.9, 1.3 + i * 0.4 + Math.sin(t + i) * 0.08, -0.5 + Math.sin(a) * 0.45); p.rotation.y = Math.atan2(-Math.sin(a) * (i % 2 ? 1 : -1), Math.cos(a) * 0.24 * (i % 2 ? 1 : -1)); });
        for (const g of [suya, mia]) g.position.y = 1.72 + (sac ? Math.abs(Math.sin(t * 15)) * 0.16 : 0);
      },
    };
  },
};
