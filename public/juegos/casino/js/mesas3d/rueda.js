// Rueda de la fortuna: parada, de casi tres metros, con clavos y una lengüeta que los va golpeando.
import { THREE, PI, TAU, ORO, MADERA, textura, movil, crupier } from './comun.js';
import { svgEn } from '../tres/texturas.js';
import { FIGURA } from '../dibujos.js';
import { DIBUJOS, GAJOS } from '../reglas/rueda.js';

const N = GAJOS.length, G = TAU / N, COLOR = ['#e9a63a', '#3f6fa8', '#c3202e', '#2f8f7a', '#1c2421'], R = 1.32, Y = 2.22;
const punto = (r, a) => `${(200 + r * Math.sin(a)).toFixed(1)} ${(200 - r * Math.cos(a)).toFixed(1)}`;
export default {
  boton: 'Girar', opciones: DIBUJOS.map((d, i) => [i, d.nombre, `Paga ×${d.paga}`, COLOR[i]]), fov: 64,
  ojo: [0, 2.1, 3.25], mira: [0, 2.1, 0], consola: { y: 0.84, z: 1.3, e: 1.15 }, cartel: [0, 2.1, 0.7], nombre: [0, 4.02, 0.1], ayuda: 'El sol sale casi la mitad de las veces; la corona, una de 25.',
  quieto(o) {
    o.tubo(R + 0.13, R + 0.13, 0.1, 0, Y, -0.24, MADERA, { mat: 'laca', rx: PI / 2, lados: 48 }).aro(R + 0.13, 0.05, 0, Y, -0.18, ORO, { mat: 'metal', lados: 56 });
    for (let i = 0; i < 28; i++) o.bola(0.035, Math.cos(i / 28 * TAU) * (R + 0.13), Y + Math.sin(i / 28 * TAU) * (R + 0.13), -0.12, i % 2 ? '#fff0c0' : '#ff7a5a', { mat: 'luz', lados: 7, filas: 5 });
    for (const s of [-1, 1]) o.caja(0.14, 1.5, 0.14, s * 0.85, 0.62, -0.3, MADERA, { mat: 'laca', rz: s * 0.32 }); o.caja(2.6, 0.12, 0.7, 0, 0.06, -0.2, MADERA, { mat: 'laca', redondo: 0.03 });
    o.choque(0, -0.2, 3, 0.8);
  },
  vivo(m) {
    textura('disco-fortuna', 1024, 1024, (g, w, h, listo) => { const gajos = GAJOS.map((d, i) => `<path d="M200 200L${punto(196, (i - 0.5) * G)}A196 196 0 0 1 ${punto(196, (i + 0.5) * G)}z" fill="${COLOR[d]}" stroke="#fff3d9" stroke-width="1.5"/><g transform="rotate(${i * 360 / N} 200 200) translate(182 18) scale(.56)">${FIGURA[DIBUJOS[d].id]}</g>`).join(''); g.fillStyle = '#6b431d'; g.fillRect(0, 0, w, h); svgEn(g, `<svg viewBox="0 0 400 400">${gajos}</svg>`, 0, 0, w, h, listo); });
    const disco = movil((o) => { o.geo(new THREE.CircleGeometry(R, 64), 0, 0, 0, '#fff', { mat: 'disco-fortuna' }).tubo(R, R, 0.08, 0, 0, -0.045, MADERA, { mat: 'laca', rx: PI / 2, lados: 48 }).tubo(0.24, 0.24, 0.06, 0, 0, 0.02, ORO, { mat: 'metal', rx: PI / 2, lados: 28 }).bola(0.13, 0, 0, 0.05, '#c3202e', { mat: 'laca' }); for (let i = 0; i < N; i++) { const a = (i + 0.5) * G; o.tubo(0.02, 0.02, 0.09, Math.sin(a) * (R - 0.045), Math.cos(a) * (R - 0.045), 0.04, '#fff3d9', { mat: 'metal', rx: PI / 2, lados: 8 }); } }); m.poner(disco, 0, Y, -0.12);
    const aguja = m.poner(movil((o) => o.geo(new THREE.ConeGeometry(0.07, 0.3, 4), 0, -0.12, 0, '#ff4a3a', { mat: 'laca', rx: PI, escala: [1, 1, 0.4] }).bola(0.05, 0, 0.03, 0, ORO, { mat: 'metal' })), 0, Y + R + 0.12, 0.0), c = crupier(m, -1.75, 0.0, { giro: 0.5, chaleco: '#c8392f', gorro: '#c8392f' });
    let giro = 0, golpe = 0;
    return {
      async mostrar(r) {
        const de = giro % TAU, corre = (Math.random() - 0.5) * G * 0.7; let hasta = TAU * 5 + r.vista.n * G + corre; if (hasta - de < TAU * 4) hasta += TAU; let clavo = 0; c.gesto(1);
        await m.animar(5200, (k) => { giro = de + (hasta - de) * (1 - (1 - k) ** 3.2); disco.rotation.z = giro; const q = Math.floor((giro + G / 2) / G); if (q !== clavo) { clavo = q; golpe = k < 0.97 ? 0.5 : 0.2; m.suena('tic'); } });
        return `Salió ${DIBUJOS[r.vista.sale].nombre.toLowerCase()}`;
      },
      cuadro(dt, ojo) { golpe = Math.max(0, golpe - dt * 5); aguja.rotation.z = golpe; c.cuadro(dt, ojo); },
    };
  },
};
