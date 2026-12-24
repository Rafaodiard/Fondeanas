// Cartas del destino: una carpita con una gata vidente, su bola de cristal y nueve cartas boca abajo.
import { THREE, PI, TAU, ORO, movil, textura, TITULO, escribir, crupier, veces, botonCobrar, material } from './comun.js';
import { svgEn } from '../tres/texturas.js';
import { TAROT } from '../dibujos.js';
import { CARTAS, MAXIMO } from '../reglas/tarot.js';

const Y = 0.86, W = 0.225, H = 0.36, lugar = (i) => { const k = (i - 4) / 4; return { x: k * 1.04, z: 0.34 - Math.abs(k) * 0.12, g: -k * 0.16 }; };
export default {
  boton: 'Mezclar', ojo: [0, 2.05, 2.55], mira: [0, 1.12, 0.1], fov: 58, consola: { y: 0.88, z: 1.58, e: 1.1 }, cartel: [0, 1.6, 0.2], nombre: [0, 3.05, 0.9], ayuda: `Da vuelta hasta ${MAXIMO} cartas. Lo apostado se multiplica por todas.`,
  quieto(o) {
    o.tubo(1.3, 1.45, Y - 0.04, 0, (Y - 0.04) / 2, -0.05, '#4a2a7a', { lados: 40 }).tubo(1.32, 1.32, 0.05, 0, Y - 0.025, -0.05, '#5a3590', { lados: 40 }).aro(1.32, 0.025, 0, Y - 0.02, -0.05, ORO, { mat: 'metal', rx: PI / 2, lados: 48 });
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; o.geo(new THREE.ConeGeometry(0.05, 0.12, 4), Math.cos(a) * 1.35, Y - 0.12, -0.05 + Math.sin(a) * 1.35, ORO, { mat: 'metal', rx: PI }); }
    for (const [x, z] of [[-1.6, -1.45], [1.6, -1.45], [-1.6, 0.8], [1.6, 0.8]]) o.tubo(0.04, 0.05, 2.7, x, 1.35, z, ORO, { mat: 'metal' }).bola(0.08, x, 2.75, z, '#ffd46a', { mat: 'luz' }).redondo(x, z, 0.1);
    o.geo(new THREE.ConeGeometry(2.45, 1.1, 4, 6, true), 0, 3.3, -0.33, (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU + 1) * 24 + 0.01) % 2 ? '#7a4fb0' : '#e9c23a'), { ry: PI / 4 }).geo(new THREE.ConeGeometry(2.4, 1.05, 4, 1, true), 0, 3.28, -0.33, '#3a1f5e', { ry: PI / 4, escala: [-1, 1, 1] }).bola(0.12, 0, 3.92, -0.33, ORO, { mat: 'metal' });
    o.plano(3.1, 2.5, 0, 1.4, -1.5, '#4a2a7a', { seg: [6, 4] }); for (let i = 0; i < 12; i++) o.capsula(0.09, 2.3, -1.45 + i * 0.264, 1.35, -1.47, i % 2 ? '#5a3590' : '#43246e');
    o.torno([[0.16, 0], [0.18, 0.03], [0.1, 0.07], [0.13, 0.11]], 0, Y, -0.38, ORO, { mat: 'metal' }); for (const x of [-0.85, 0.85]) o.tubo(0.035, 0.035, 0.2, x, Y + 0.1, -0.55, '#fff6df').geo(new THREE.ConeGeometry(0.018, 0.06, 8), x, Y + 0.24, -0.55, '#ffcf6a', { mat: 'luz' }).plano(0.5, 0.5, x, Y + 0.24, -0.54, '#6a4418', { mat: 'halo' }).lampara(x, Y + 0.4, -0.5, '#ffb45a', 0.5, 0.9);
    o.redondo(0, -0.05, 1.42);
  },
  vivo(m) {
    const cara = (c) => { textura(`tarot-${c}`, 180, 288, (g, w, h, listo) => { g.fillStyle = '#fff6df'; g.fillRect(0, 0, w, h); g.strokeStyle = CARTAS[c].x > 1 ? '#c79a2e' : CARTAS[c].x === 1 ? '#5a7ab8' : '#8f1527'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); escribir(g, veces(CARTAS[c].x), w / 2, 44, 46, { letra: TITULO, color: '#2b1a3a' }); escribir(g, CARTAS[c].nombre, w / 2, h - 38, 28, { color: '#2b1a3a', ancho: w - 40 }); svgEn(g, `<svg viewBox="0 0 64 64">${TAROT[CARTAS[c].id]}</svg>`, 25, 76, 130, 130, listo); }); return material(`tarot-${c}`); };
    textura('tarot-dorso', 180, 288, (g, w, h) => { g.fillStyle = '#e9c98a'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a1f5e'; g.fillRect(10, 10, w - 20, h - 20); g.translate(w / 2, h / 2); g.strokeStyle = '#e9c23a'; g.lineWidth = 4; for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.beginPath(); g.moveTo(0, -30); g.lineTo(0, -66 - (i % 2) * 22); g.stroke(); } g.beginPath(); g.arc(0, 0, 26, 0, TAU); g.stroke(); g.fillStyle = '#e9c23a'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill(); });
    CARTAS.forEach((_, c) => cara(c)); const G = new THREE.PlaneGeometry(W, H); G.setAttribute('color', new THREE.Float32BufferAttribute(Array(12).fill(1), 3));
    const hacer = (i) => { const g = new THREE.Group(), f = new THREE.Mesh(G, material('tarot-dorso')), d = new THREE.Mesh(G, material('tarot-dorso')); f.position.z = 0.0015; d.position.z = -0.0015; d.rotation.y = PI; g.add(f, d); g.f = f; const l = lugar(i); g.position.set(l.x, Y + 0.012, l.z); g.rotation.set(PI / 2, 0, l.g); m.g.add(g); return g; };
    const cartas = CARTAS.map((_, i) => hacer(i)), vidente = crupier(m, 0, -1.05, { especie: 'gato', chaleco: '#7a4fb0', gorro: '#e9c23a' }), vistas = new Set(); let t = 0, jugando = false, brillo = 0;
    const bola = m.poner(movil((o) => o.bola(0.2, 0, 0, 0, '#b8a0ff', { mat: 'metal', lados: 24, filas: 18 })), 0, Y + 0.29, -0.38), halo = m.poner(movil((o) => o.plano(1.1, 1.1, 0, 0, 0, '#6a4ad0', { mat: 'halo' })), 0, Y + 0.29, -0.3), x = m.letrero(0.8, 0.3, { px: 180, letra: TITULO, peso: 400, color: '#ffd46a' }, 0, Y + 0.62, -0.1, -0.3); x.poner('');
    cartas.forEach((c, i) => { const k = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ visible: false })); k.rotation.x = -PI / 2; const l = lugar(i); m.poner(k, l.x, Y + 0.03, l.z); m.toca(k, { texto: 'Dar vuelta', si: () => m.turno && !vistas.has(i), lugar: () => ({ x: l.x, y: Y + 0.02, z: l.z, w: W * 1.12, h: H * 1.08, i }), hacer: () => m.hacer('vuelta', { i }) }); });
    async function vuelta(i, c, alto = 0.3) { cartas[i].f.material = material(`tarot-${c}`); m.suena('carta'); await m.mover(cartas[i], { rx: -PI / 2 }, 420, alto); }
    return {
      limpiar() { vistas.clear(); jugando = false; x.poner(''); cartas.forEach((c) => { c.rotation.x = PI / 2; c.visible = true; c.f.material = material('tarot-dorso'); }); },
      async mostrar(r, c) {
        const v = r.vista;
        if (!jugando) { jugando = true; m.suena('carta'); await Promise.all(cartas.map(async (q, i) => { await m.mover(q, { x: 0, z: 0.1, rz: 0 }, 260); await m.mover(q, { x: lugar(i).x, z: lugar(i).z, rz: lugar(i).g }, 300, 0.05); })); brillo = 1; x.poner('×1'); }
        for (const [i, n] of v.vueltas) if (!vistas.has(i)) { vistas.add(i); vidente.gesto(1); brillo = 1; await vuelta(i, n); }
        x.poner(veces(v.x), v.x === 0 ? '#ff8a7a' : v.x >= 1 ? '#ffd46a' : '#e0b0ff');
        if (r.devuelve === undefined) { if (c.mio && v.vueltas.length) { const q = MAXIMO - v.vueltas.length; m.decir(`Vas ${veces(v.x)}. ${q === 1 ? 'Queda' : 'Quedan'} ${q}.`); } return ''; }
        await m.pausa(600); await Promise.all(v.mazo.map((n, i) => (vistas.has(i) ? null : vuelta(i, n, 0.08)))); await m.pausa(500);
        return v.vueltas.length ? (v.x === 0 ? 'Salió la Muerte' : `Terminaste con ${veces(v.x)}`) : '';
      },
      acciones: (v, c) => [botonCobrar(c, v.x, v.vueltas.length > 0)],
      cuadro(dt, ojo) { t += dt; brillo = Math.max(0, brillo - dt * 0.7); vidente.cuadro(dt, ojo); bola.rotation.y = t * 0.4; halo.scale.setScalar(0.85 + Math.sin(t * 2) * 0.1 + brillo); },
    };
  },
};
