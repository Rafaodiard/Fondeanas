// Dados: la mesa de craps, con paredes, donde los dados se tiran y pican de verdad.
import { PI, ORO, MADERA, ALTO, TITULO, movil, textura, escribir, crupier, tirarDado } from './comun.js';
import { dado3d, cuaternionDado } from '../tres/cosas.js';

const T = 0.115, NUM = [4, 5, 6, 8, 9, 10], xNum = (n) => -0.93 + NUM.indexOf(n) * 0.372;
export default {
  boton: 'Tirar', opciones: [['pase', 'Pase', '7 u 11 gana de entrada', '#2f6b52'], ['nopase', 'No pase', 'Al revés; con 12 empata', '#7a1a2b']],
  ojo: [0, 2.25, 1.78], mira: [0, 0.9, 0.18], consola: { y: 0.95, z: 1.2 }, cartel: [0, 1.6, 0.1], nombre: [0, 2.75, -1.2], ayuda: 'Primer tiro: con 7 u 11 gana el pase; con 2, 3 o 12 pierde. Si no, el número queda marcado.',
  quieto(o) {
    textura('pano-dados', 1400, 640, (g, w, h) => {
      g.fillStyle = '#1a5a86'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3e7c8'; g.lineWidth = 6; g.strokeRect(22, 22, w - 44, h - 44);
      NUM.forEach((n, i) => { const x = 128 + i * 191; g.fillStyle = '#134466'; g.fillRect(x, 54, 180, 190); g.strokeRect(x, 54, 180, 190); escribir(g, n === 6 ? 'Seis' : n === 9 ? 'Nueve' : String(n), x + 90, 160, n === 6 || n === 9 ? 52 : 96, { letra: TITULO, color: i % 2 ? '#ffd46a' : '#ff8f7a' }); });
      g.strokeRect(128, 268, 1135, 130); escribir(g, 'No pase', w / 2, 334, 66, { letra: TITULO, color: '#ff8f7a' }); g.strokeRect(128, 420, 1135, 150); escribir(g, 'Pase', w / 2, 496, 92, { letra: TITULO });
    });
    o.plano(3.3, 1.5, 0, ALTO, 0, '#fff', { mat: 'pano-dados', rx: -PI / 2, seg: [8, 4] }).caja(3.4, ALTO - 0.06, 1.3, 0, (ALTO - 0.06) / 2, 0, '#2c140b', { mat: 'laca' });
    for (const s of [-1, 1]) { o.caja(3.66, 0.34, 0.16, 0, ALTO + 0.03, s * 0.83, MADERA, { mat: 'laca', redondo: 0.05 }).caja(3.3, 0.2, 0.02, 0, ALTO + 0.1, s * 0.74, '#134466').caja(3.7, 0.03, 0.1, 0, ALTO + 0.2, s * 0.83, ORO, { mat: 'metal', redondo: 0.01 }).caja(0.16, 0.34, 1.66, s * 1.74, ALTO + 0.03, 0, MADERA, { mat: 'laca', redondo: 0.05 }).caja(0.02, 0.2, 1.5, s * 1.65, ALTO + 0.1, 0, '#134466').caja(0.1, 0.03, 1.7, s * 1.74, ALTO + 0.2, 0, ORO, { mat: 'metal', redondo: 0.01 }); }
    o.choque(0, 0, 3.8, 1.8);
  },
  vivo(m) {
    const dados = [0, 1].map((i) => { const d = dado3d(T); d.quaternion.copy(cuaternionDado(3 + i, 0.4 + i)); return m.poner(d, -0.2 + i * 0.24, ALTO + T / 2, 0.42); });
    dados.forEach((d, i) => d.quaternion.copy(cuaternionDado(3 + i, 0.4 + i)));
    const marca = m.poner(movil((o) => o.tubo(0.085, 0.085, 0.03, 0, 0.015, 0, '#fff6df', { mat: 'laca', lados: 24 }).tubo(0.07, 0.07, 0.034, 0, 0.015, 0, '#1f2624', { lados: 24 }))), letra = m.letrero(0.13, 0.06, { px: 64 }, 0, 0.036, 0, -PI / 2).poner('va'); marca.add(letra); marca.visible = false;
    const c = crupier(m, 0, -1.22), suma = m.letrero(0.5, 0.3, { px: 160, letra: TITULO, peso: 400, color: '#ffd46a' }, 0, ALTO + 0.55, -0.3, -0.3); suma.poner(''); suma.renderOrder = 8; let pila = null;
    return {
      limpiar(x) { marca.visible = false; suma.poner(''); m.sacar(pila); pila = m.pila(x.monto, 1.05, ALTO + 0.004, x.op.lado === 'nopase' ? 0.03 : 0.42, 1.3); },
      async mostrar(r, x) {
        const { d, marca: n, gana } = r.vista, s = d[0] + d[1], lado = x.op.lado; suma.poner(''); m.suena('dado');
        await Promise.all(dados.map((q, i) => tirarDado(m, q, [1.1 + i * 0.12, ALTO + 0.55, 0.55 - i * 0.2], [-0.55 + i * 0.3 + Math.random() * 0.2 - 0.3, ALTO + T / 2, -0.05 + i * 0.12 + Math.random() * 0.2], cuaternionDado(d[i], Math.random() * 6), { dura: 1150 + i * 130 })));
        suma.position.x = dados[0].position.x + 0.15; suma.poner(String(s)); await m.pausa(180);
        if (r.devuelve === undefined) {
          if (!marca.visible) { marca.visible = true; marca.position.set(xNum(n), ALTO + 0.3, -0.42); c.gesto(1); await m.mover(marca, { y: ALTO + 0.004 }, 260); m.suena('ficha'); }
          if (x.mio) m.decir(lado === 'nopase' ? `Salió ${s}. Tiene que salir un 7 antes que el ${n}.` : `Salió ${s}. Tiene que volver a salir el ${n} antes que un 7.`);
          return '';
        }
        return `Salió ${s}: ${gana === 'nadie' ? 'empate' : gana === 'pase' ? 'gana el pase' : 'gana el no pase'}`;
      },
      alCobrar() { m.sacar(pila); pila = null; },
      acciones: () => [{ a: 'tirar', texto: 'Tirar\notra vez', principal: true }],
      cuadro: (dt, ojo) => c.cuadro(dt, ojo),
    };
  },
};
