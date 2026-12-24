// Los dados de la Parca: ella, encapuchada, elige un dado raro; hay que contestarle con otro.
import { THREE, PI, movil, textura, TITULO, escribir, tirarDado } from './comun.js';
import { dado3d, cuaternionDado } from '../tres/cosas.js';
import { DADOS, PAGA } from '../reglas/parca.js';

const Y = 0.88, T = 0.19, xDe = (i) => (i - 1.5) * 0.58;
export default {
  boton: 'Que elija\nella', ojo: [0, 1.95, 2.35], mira: [0, 1.25, 0], fov: 62, consola: { y: 0.9, z: 1.2 }, cartel: [0, 1.7, 0.2], nombre: [0, 3.15, -0.9], ayuda: `Gana el número más alto y paga ×${String(PAGA).replace('.', ',')}. Ningún dado es el mejor: cada uno le gana a otro.`,
  quieto(o) {
    o.caja(2.9, 0.16, 1.5, 0, Y - 0.08, 0, '#6a6f94', { redondo: 0.03 }).caja(2.3, Y - 0.16, 1.0, 0, (Y - 0.16) / 2, 0, '#4a4f74').caja(2.6, 0.12, 1.3, 0, 0.06, 0, '#6a6f94'); for (const s of [-1, 1]) o.caja(0.04, 0.5, 0.6, s * 1.16, 0.42, 0, '#2a2f4e');
    textura('pano-parca', 1100, 400, (g, w, h) => { g.fillStyle = '#14162a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6a72a8'; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20); DADOS.forEach((d, i) => { const x = w / 2 + (i - 1.5) * w * 0.58 / 2.5; g.strokeStyle = d.color; g.lineWidth = 6; g.beginPath(); g.roundRect(x - 112, 196, 224, 190, 22); g.stroke(); escribir(g, d.nombre, x, 300, 38, { color: '#fff3d9', letra: TITULO }); escribir(g, d.caras.join(' '), x, 348, 34, { color: d.color === '#efe6d2' ? '#efe6d2' : '#d9c9ff' }); }); });
    o.plano(2.5, 0.91, 0, Y + 0.004, 0.2, '#fff', { mat: 'pano-parca', rx: -PI / 2 });
    for (const x of [-1.25, 1.25]) for (const [dx, h] of [[0, 0.22], [0.09, 0.13]]) o.tubo(0.035, 0.04, h, x + dx, Y + h / 2, -0.5 + dx, '#efe6d2').geo(new THREE.ConeGeometry(0.016, 0.055, 8), x + dx, Y + h + 0.03, -0.5 + dx, '#8affc0', { mat: 'luz' }); for (const x of [-1.25, 1.25]) o.plano(0.6, 0.6, x, Y + 0.28, -0.48, '#1f6a4a', { mat: 'halo' }).lampara(x, Y + 0.5, -0.4, '#7affb8', 0.55, 1);
    for (const [x, r] of [[-1.75, 0.12], [1.8, -0.1]]) o.caja(0.6, 0.9, 0.14, x, 0.42, -1.1, '#7a80a8', { rz: r, redondo: 0.05 }).tubo(0.3, 0.3, 0.14, x + r * -0.4, 0.87, -1.1, '#7a80a8', { rx: PI / 2, rz: r }).caja(0.32, 0.05, 0.02, x, 0.62, -1.02, '#4a4f74', { rz: r }).caja(0.32, 0.05, 0.02, x, 0.5, -1.02, '#4a4f74', { rz: r });
    o.choque(0, 0, 2.9, 1.5).choque(0, -1.1, 4.2, 0.3);
  },
  vivo(m) {
    const P = movil((o) => { o.torno([[0.62, 0], [0.5, 0.35], [0.36, 0.9], [0.4, 1.2], [0.34, 1.4], [0.12, 1.52]], 0, 0, 0, '#23233a', { lados: 20 }); }), cabeza = movil((o) => { o.bola(0.27, 0, 0, -0.03, '#1b1b2c', { escala: [1, 1.15, 1] }).geo(new THREE.ConeGeometry(0.16, 0.3, 12), 0, 0.3, -0.14, '#1b1b2c', { rx: -0.7 }).bola(0.2, 0, -0.02, 0.09, '#07070f', { escala: [1, 1.15, 0.9] }).bola(0.155, 0, 0, 0.16, '#efe6d2', { escala: [0.95, 1.05, 0.9] }).caja(0.15, 0.09, 0.1, 0, -0.14, 0.2, '#efe6d2', { redondo: 0.03 }); for (const s of [-1, 1]) o.bola(0.045, s * 0.06, 0.015, 0.275, '#07070f').bola(0.014, s * 0.06, 0.015, 0.315, '#8affc0', { mat: 'luz' }); for (const x of [-0.045, -0.015, 0.015, 0.045]) o.caja(0.006, 0.05, 0.01, x, -0.15, 0.253, '#07070f'); o.bola(0.018, 0, -0.05, 0.3, '#07070f'); }); cabeza.position.y = 1.62; P.add(cabeza); m.poner(P, 0, 0.1, -0.98);
    const brazos = [-1, 1].map((s) => { const b = movil((o) => { o.geo(new THREE.ConeGeometry(0.17, 0.62, 12, 1), 0, -0.26, 0, '#23233a').capsula(0.03, 0.14, 0, -0.6, 0, '#efe6d2'); for (let k = 0; k < 3; k++) o.capsula(0.012, 0.09, (k - 1) * 0.03, -0.74, 0.01, '#efe6d2'); }); b.position.set(s * 0.33, 1.32, 0.05); b.rotation.set(-0.95, 0, s * 0.2); P.add(b); return b; });
    m.poner(movil((o) => { o.tubo(0.025, 0.03, 2.6, 0, 1.3, 0, '#7a5a34').geo(new THREE.TorusGeometry(0.62, 0.035, 6, 24, 1.7), 0.05, 1.98, 0, '#dfe8ec', { mat: 'metal', rz: 0.75, escala: [1, 1, 0.5] }); }), 0.72, 0, -1.05).rotation.z = -0.06;
    const dados = DADOS.map((d, i) => { const q = dado3d(T, { fondo: d.color, tinta: d.tinta, pintar: (g, k, t) => { g.font = `700 62px "Josefin Sans", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.caras[k - 1], t / 2, t / 2 + 5); } }); m.poner(q, xDe(i), Y + T / 2 + 0.004, 0.2); q.quaternion.copy(cuaternionDado(1, 0.25)); return q; });
    const casa = (i) => { dados[i].position.set(xDe(i), Y + T / 2 + 0.004, 0.2); dados[i].quaternion.copy(cuaternionDado(1, 0.25)); }, aro = m.poner(movil((o) => o.aro(0.24, 0.014, 0, 0, 0, '#8affc0', { mat: 'luz', rx: PI / 2 })), 0, Y + 0.015, 0.2); aro.visible = false; let suyo = -1, t = 0, senala = 0;
    const num = [m.letrero(0.5, 0.36, { px: 180, letra: TITULO, peso: 400, color: '#8affc0' }, -0.75, Y + 0.45, -0.35, -0.2), m.letrero(0.5, 0.36, { px: 180, letra: TITULO, peso: 400, color: '#ffd46a' }, 0.75, Y + 0.45, -0.35, -0.2)]; num.forEach((x) => x.poner(''));
    dados.forEach((q, i) => { const k = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.5), new THREE.MeshBasicMaterial({ visible: false })); m.poner(k, xDe(i), Y + 0.12, 0.32); m.toca(k, { texto: `Contestar con ${DADOS[i].nombre}`, si: () => m.turno && i !== suyo, lugar: () => ({ x: xDe(i), y: Y + 0.012, z: 0.38, w: 0.52, h: 0.46 }), hacer: () => m.hacer('elegir', { i }) }); });
    return {
      limpiar() { suyo = -1; aro.visible = false; dados.forEach((_, i) => casa(i)); num.forEach((x) => x.poner('')); },
      async mostrar(r, c) {
        const v = r.vista;
        if (r.devuelve === undefined) { await m.pausa(450); suyo = v.suyo; senala = 1; m.suena('campana'); aro.position.x = xDe(suyo); aro.visible = true; await m.mover(dados[suyo], { x: -0.35, z: -0.42 }, 600, 0.35); if (c.mio) m.decir(`La Parca eligió ${DADOS[suyo].nombre}. ¿Con cuál le ganás?`); return ''; }
        aro.visible = false; m.suena('dado'); const cual = (i, n) => { const l = DADOS[i].caras.map((x, k) => [x, k + 1]).filter(([x]) => x === n); return l[Math.floor(Math.random() * l.length)][1]; };
        await Promise.all([tirarDado(m, dados[v.suyo], [-0.3, Y + 0.7, -0.6], [-0.35, Y + T / 2 + 0.004, -0.3], cuaternionDado(cual(v.suyo, v.ella), 0.3), { dura: 1050 }), tirarDado(m, dados[v.mio], [0.7, Y + 0.75, 0.75], [0.35, Y + T / 2 + 0.004, -0.3], cuaternionDado(cual(v.mio, v.yo), -0.3), { dura: 1250 })]);
        num[0].poner(String(v.ella)); num[1].poner(String(v.yo)); m.suena('para'); await m.pausa(500); return `${v.yo} contra ${v.ella}`;
      },
      acciones: () => DADOS.map((d, i) => ({ a: 'elegir', d: { i }, texto: d.nombre, si: i !== suyo })),
      cuadro(dt, ojo) { t += dt; senala = Math.max(0, senala - dt * 0.8); P.position.y = 0.1 + Math.sin(t * 1.2) * 0.04; const l = m.g.worldToLocal(ojo.clone()); cabeza.rotation.y = Math.max(-0.7, Math.min(0.7, Math.atan2(l.x, l.z + 0.98))); brazos[0].rotation.x = -0.95 - Math.sin(senala * PI) * 0.5 + Math.sin(t) * 0.04; brazos[1].rotation.x = -0.95 + Math.cos(t) * 0.04; aro.scale.setScalar(1 + Math.sin(t * 5) * 0.05); },
    };
  },
};
