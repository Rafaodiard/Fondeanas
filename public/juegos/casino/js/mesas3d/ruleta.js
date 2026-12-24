// Ruleta: la rueda con su bola y el paño, donde las fichas se ponen tocando cada lugar.
import { THREE, PI, TAU, ORO, MADERA, ALTO, TEXTO, TITULO, movil, textura, pantalla, escribir, crupier } from './comun.js';
import { ORDEN, colorDe } from '../reglas/ruleta.js';

const PASO = TAU / 37, COLOR = { cero: '#1f7a4d', rojo: '#b81f2d', negro: '#17201d' }, CX = -1.36, CZ = -0.05, R = 0.45;
const X0 = -0.62, Z0 = -0.58, W = 2.52, H = 1.2, CW = W / 14, CH = H / 5, CON = 1.06; // el paño
const AFUERA = [['d1', '1ª docena'], ['d2', '2ª docena'], ['d3', '3ª docena'], ['bajo', '1 a 18'], ['par', 'Par'], ['rojo', 'Rojo'], ['negro', 'Negro'], ['impar', 'Impar'], ['alto', '19 a 36']];
/** Todos los lugares del paño en casilleros: { id: [columna, fila, ancho, alto, texto] } */
const LUGAR = { n0: [0, 0, 1, 3, '0'] };
for (let i = 0; i < 36; i++) LUGAR[`n${i + 1}`] = [1 + Math.floor(i / 3), 2 - (i % 3), 1, 1, String(i + 1)];
[3, 2, 1].forEach((c, i) => { LUGAR[`c${c}`] = [13, i, 1, 1, '2 a 1']; });
AFUERA.forEach(([id, t], i) => { LUGAR[id] = i < 3 ? [1 + i * 4, 3, 4, 1, t] : [1 + (i - 3) * 2, 4, 2, 1, t]; });
const medio = (id) => { const [c, f, a, b] = LUGAR[id]; return [X0 + (c + a / 2) * CW, Z0 + (f + b / 2) * CH]; };
const anteriores = [];

export default {
  boton: 'Girar', sueltas: true, ojo: [0.1, 2.16, 1.6], mira: [0.06, 0.92, 0.2], consola: { y: 0.93, z: CON }, cartel: [CX, 1.7, 0], nombre: [0, 2.75, -1.1],
  ayuda: 'Elegí una ficha y tocá el paño. Con el botón derecho se sacan.',
  quieto(o) {
    o.caja(4.16, 0.14, 1.52, 0, ALTO - 0.06, 0, MADERA, { mat: 'laca', redondo: 0.05 }).caja(3.6, ALTO - 0.1, 1.1, 0, (ALTO - 0.1) / 2, 0, '#2c140b', { mat: 'laca' }).plano(4.0, 1.38, 0, ALTO + 0.012, 0, '#17624a', { rx: -PI / 2, seg: [10, 4] });
    for (const s of [-1, 1]) o.caja(3.66, 0.04, 0.03, 0, 0.7, s * 0.56, ORO, { mat: 'metal' }).caja(3.66, 0.04, 0.03, 0, 0.1, s * 0.56, ORO, { mat: 'metal' });
    textura('pano-ruleta', 1512, 720, (g, w, h) => {
      g.fillStyle = '#17624a'; g.fillRect(0, 0, w, h); const a = w / 14, b = h / 5; g.lineWidth = 4; g.strokeStyle = '#f3e7c8';
      for (const [id, [c, y, n, m, t]] of Object.entries(LUGAR)) {
        const col = id === 'n0' ? 'cero' : /^n\d/.test(id) ? colorDe(Number(id.slice(1))) : id === 'rojo' ? 'rojo' : id === 'negro' ? 'negro' : null;
        if (col) { g.fillStyle = COLOR[col]; g.beginPath(); g.roundRect(c * a + 7, y * b + 7, n * a - 14, m * b - 14, 16); g.fill(); }
        g.strokeRect(c * a + 2, y * b + 2, n * a - 4, m * b - 4);
        if (/^n/.test(id) && id !== 'negro') escribir(g, t, (c + n / 2) * a, (y + m / 2) * b, 66, { letra: TITULO }); else escribir(g, t, (c + n / 2) * a, (y + m / 2) * b, 44, { ancho: n * a * 0.84 });
      }
    });
    o.plano(W, H, X0 + W / 2, ALTO + 0.016, Z0 + H / 2, '#fff', { mat: 'pano-ruleta', rx: -PI / 2, seg: [8, 4] });
    o.torno([[0.4, -0.02], [R + 0.01, 0], [R + 0.04, 0.02], [R + 0.15, 0.09], [R + 0.17, 0.13], [R + 0.21, 0.13], [R + 0.22, 0]], CX, ALTO + 0.02, CZ, '#7a4519', { mat: 'laca', lados: 48 }).aro(R + 0.185, 0.014, CX, ALTO + 0.152, CZ, ORO, { mat: 'metal', rx: PI / 2, lados: 48 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; o.geo(new THREE.OctahedronGeometry(0.022), CX + Math.cos(a) * (R + 0.09), ALTO + 0.078, CZ + Math.sin(a) * (R + 0.09), ORO, { mat: 'metal', escala: [1, 0.6, 1] }); }
    o.tubo(0.02, 0.02, 0.75, -1.9, ALTO + 0.35, -0.62, ORO, { mat: 'metal' }); // el poste de los números
    o.choque(0, 0, 4.2, 1.6);
  },
  vivo(m) {
    textura('disco-ruleta', 640, 640, (g) => {
      g.translate(320, 320); const Q = 318;
      const disco = (r, c) => { g.beginPath(); g.arc(0, 0, Q * r, 0, TAU); g.fillStyle = c; g.fill(); };
      disco(1, '#d9a94a');
      ORDEN.forEach((n, i) => { const a = i * PASO - PASO / 2; g.beginPath(); g.arc(0, 0, Q * 0.985, a, a + PASO); g.arc(0, 0, Q * 0.54, a + PASO, a, true); g.closePath(); g.fillStyle = COLOR[colorDe(n)]; g.fill(); g.strokeStyle = '#d9a94a'; g.lineWidth = 3; g.stroke(); g.save(); g.rotate(i * PASO); g.translate(Q * 0.885, 0); g.rotate(PI / 2); g.fillStyle = '#fff6df'; g.font = `700 33px ${TEXTO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 0, 3); g.restore(); });
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 26; g.beginPath(); g.arc(0, 0, Q * 0.67, 0, TAU); g.stroke(); g.strokeStyle = '#d9a94a'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, Q * 0.78, 0, TAU); g.stroke();
      disco(0.54, '#8a5024');
    });
    const rotor = movil((o) => { o.geo(new THREE.CircleGeometry(R, 48), 0, 0, 0, '#fff', { mat: 'disco-ruleta', rx: -PI / 2 }).torno([[R * 0.52, 0.004], [R * 0.3, 0.035], [0.05, 0.06], [0.04, 0.13], [0.055, 0.15], [0, 0.175]], 0, 0, 0, '#96592a', { mat: 'laca', lados: 32 }).bola(0.035, 0, 0.18, 0, ORO, { mat: 'metal' }); for (let i = 0; i < 4; i++) { const a = i * PI / 2; o.tubo(0.009, 0.009, 0.15, Math.cos(a) * 0.09, 0.1, Math.sin(a) * 0.09, ORO, { mat: 'metal', rz: PI / 2, ry: -a }).bola(0.02, Math.cos(a) * 0.17, 0.1, Math.sin(a) * 0.17, ORO, { mat: 'metal' }); } });
    m.poner(rotor, CX, ALTO + 0.045, CZ);
    const bola = m.poner(movil((o) => o.bola(0.021, 0, 0, 0, '#fffdf5', { mat: 'laca' })), CX, ALTO + 0.07, CZ), dolly = m.poner(movil((o) => o.torno([[0.045, 0], [0.045, 0.012], [0.014, 0.03], [0.014, 0.1], [0.028, 0.125], [0, 0.145]], 0, 0, 0, '#ffd46a', { mat: 'metal' }))); dolly.visible = false;
    const lista = pantalla(0.52, 0.62, 256); m.poner(lista, -1.9, ALTO + 0.86, -0.6, 0.35); const vivo = crupier(m, 0.55, -1.08);
    const verLista = () => lista.pintar((g, w, h) => { g.fillStyle = '#0c1512'; g.beginPath(); g.roundRect(0, 0, w, h, 18); g.fill(); g.strokeStyle = ORO; g.lineWidth = 6; g.stroke(); anteriores.slice(-8).reverse().forEach((n, i) => { const c = colorDe(n); escribir(g, String(n), w * (i % 2 ? 0.72 : 0.28), h * (0.15 + Math.floor(i / 2) * 0.24), 50, { color: c === 'rojo' ? '#ff6a5a' : c === 'cero' ? '#5ee09a' : '#fff6df' }); }); if (!anteriores.length) escribir(g, 'Suerte', w / 2, h / 2, 40, { letra: TITULO, color: '#ffd46a', ancho: w * 0.8 }); });
    verLista();
    let giro = 0, quieta = true, casa = 0, pilas = {};
    const ponerBola = (a, r, y = 0) => bola.position.set(CX + Math.cos(a) * r, ALTO + 0.068 + y, CZ + Math.sin(a) * r);
    const pano = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ visible: false })); pano.rotation.x = -PI / 2; m.poner(pano, X0 + W / 2, ALTO + 0.02, Z0 + H / 2);
    m.toca(pano, {
      lugar(p) { const c = Math.floor((p.x - X0) / CW), f = Math.floor((p.z - Z0) / CH); for (const [id, [a, b, w, h, t]] of Object.entries(LUGAR)) if (c >= a && c < a + w && f >= b && f < b + h) return { id, x: X0 + (a + w / 2) * CW, y: ALTO + 0.019, z: Z0 + (b + h / 2) * CH, w: w * CW, h: h * CH, texto: /^n\d/.test(id) ? `Al ${t}` : t }; return null; },
      hacer: (z, boton) => (boton === 2 ? m.sueltas.sacar(z.id) : m.sueltas.tocar(z.id)),
    });
    return {
      fichas(f) { for (const k of Object.keys(pilas)) if (pilas[k].n !== f[k]) { m.sacar(pilas[k].p); delete pilas[k]; } for (const [k, n] of Object.entries(f)) if (!pilas[k] && LUGAR[k]) { const [x, z] = medio(k); pilas[k] = { n, p: m.pila(n, x, ALTO + 0.018, z, 1.15) }; } },
      limpiar() { dolly.visible = false; },
      async mostrar(r) {
        const n = r.vista.n, i = ORDEN.indexOf(n), g0 = giro % TAU, fin = g0 + TAU * 2.2, vueltas = TAU * 6; let cas = -1; quieta = false; vivo.gesto(0);
        await m.animar(4600, (k) => {
          const e = m.suave(k); giro = g0 + (fin - g0) * e; rotor.rotation.y = -giro;
          const b = k === 1 ? giro + i * PASO : fin + i * PASO + vueltas * (1 - e), baja = k < 0.6 ? 0 : Math.min(1, (k - 0.6) / 0.25), rebote = k > 0.72 ? Math.abs(Math.sin((k - 0.72) * 34)) * 0.07 * (1 - k) * 3 : 0;
          ponerBola(b, (R + 0.1) * (1 - baja) + R * 0.67 * baja, 0.035 * (1 - baja) + rebote);
          const c = Math.floor((b - giro) / PASO); if (c !== cas) { cas = c; m.suena('tic'); }
        });
        casa = i; quieta = true; anteriores.push(n); verLista();
        const [x, z] = medio(`n${n}`); dolly.position.set(x, ALTO + 0.3, z); dolly.visible = true; vivo.gesto(1); await m.mover(dolly, { y: ALTO + 0.018 + (pilas[`n${n}`]?.p.alto || 0) * 1.15 }, 260);
        return `Salió el ${n}${n ? ` ${colorDe(n)}` : ''}`;
      },
      cuadro(dt, ojo) { vivo.cuadro(dt, ojo); if (quieta) { giro += dt * 0.12; rotor.rotation.y = -giro; ponerBola(giro + casa * PASO, R * 0.67); } },
    };
  },
};
