// Planos de los puestos que se usan en los pueblos (reglas en puestos.js): la canjeadora y el banco de mejoras. No se
// rompen (NO_ROMPE en world.js). El arma que gira en la vidriera de la canjeadora la pone puestos3d.js, en VIDRIERA.
import { Plano, PLANOS } from './planos.js';

export const VIDRIERA = { y: 2.0, z: 0.1 }; // centro del hueco donde se muestra el arma

function canjeadora() {
  const P = new Plano();
  P.grupo(() => {
    P.box(-1.15, -0.5, -0.65, 1.15, 0.14, 0.72, 'hormigon2', false); // base, enterrada por si el piso baja
    // cuerpo con el hueco de la vidriera (arriba de la cabeza del que compra): fondo, costados, zócalo y cabezal
    P.box(-1.05, 0.14, -0.58, 1.05, 2.86, -0.34, 'chapa_azul', false);
    for (const s of [-1, 1]) P.box(s * 1.05, 0.14, -0.34, s * 0.86, 2.86, 0.5, 'chapa_azul', false);
    P.box(-0.86, 0.14, -0.34, 0.86, 1.4, 0.5, 'chapa_azul', false);
    P.box(-0.86, 2.62, -0.34, 0.86, 2.86, 0.5, 'chapa_azul', false);
    P.box(-0.86, 1.4, -0.34, 0.86, 2.62, -0.31, 'negro', false);
    // marco luminoso del hueco
    for (const s of [-1, 1]) P.box(s * 0.86, 1.4, 0.5, s * 0.94, 2.62, 0.54, 'luz', false);
    P.box(-0.94, 2.62, 0.5, 0.94, 2.7, 0.54, 'luz', false);
    // mostrador y tres bocas, una por material
    P.box(-0.96, 1.32, 0.5, 0.96, 1.4, 0.72, 'metal', false);
    ['madera2', 'piedra', 'metal'].forEach((m, k) => {
      const x = -0.6 + k * 0.6;
      P.box(x - 0.24, 0.5, 0.5, x + 0.24, 1.08, 0.56, m, false);
      P.box(x - 0.15, 0.74, 0.56, x + 0.15, 0.86, 0.575, 'negro', false);
    });
    // techito, luces, cartel y dos flechas cruzadas para verla de lejos
    P.box(-1.22, 2.86, -0.7, 1.22, 2.98, 0.8, 'amarillo_seg', false);
    P.box(-1.0, 2.98, 0.36, 1.0, 3.52, 0.7, 'marco_osc', false);
    for (const s of [-1, 1]) { P.cyl(s * 1.1, 2.98, 0.55, 0.07, 0.1, 'metal_osc', { seg: 6 }); P.sphere(s * 1.1, 3.18, 0.55, 0.12, 'luz', { seg: 6 }); }
    P.cyl(0, 2.98, -0.06, 0.05, 1.84, 'metal_osc', { seg: 6 });
    for (const [s, y] of [[1, 4.62], [-1, 4.18]]) {
      P.box(-0.55 * s, y - 0.08, -0.12, 0.3 * s, y + 0.08, 0, 'amarillo_seg', false);
      [0.24, 0.16, 0.08].forEach((h, k) => P.box((0.3 + k * 0.11) * s, y - h, -0.125, (0.41 + k * 0.11) * s, y + h, 0.005, 'amarillo_seg', false));
    }
    P.solid({ x0: -1.05, x1: 1.05, y0: 0, y1: 2.98, z0: -0.58, z1: 0.5 });
    P.solid({ x0: -1.0, x1: 1.0, y0: 2.98, y1: 3.52, z0: 0.36, z1: 0.7 });
  });
  P.signs = [{ x: 0, y: 3.47, z: 0.7, w: 1.86, h: 0.44, text: 'CANJE', face: 0, d: 0.01, una: true, g: P.ng, color: '#20304f', ink: '#ffd23f' }];
  return P;
}

function taller() {
  const P = new Plano();
  P.grupo(() => {
    P.box(-1.5, -0.5, -0.75, 1.5, 0.1, 0.72, 'hormigon2', false);
    // mesa: patas, estante y tabla gruesa
    for (const [x, z] of [[-1.25, -0.42], [1.25, -0.42], [-1.25, 0.42], [1.25, 0.42]]) P.cbox(x, 0.1, z, 0.16, 0.8, 0.16, 'metal_osc', false);
    P.box(-1.15, 0.3, -0.4, 1.15, 0.38, 0.4, 'madera_osc', false);
    P.box(-1.38, 0.9, -0.55, 1.38, 1.04, 0.55, 'madera', false);
    P.cbox(-0.75, 0.38, 0, 0.5, 0.3, 0.5, 'rojo', false); P.cbox(0.6, 0.38, 0, 0.7, 0.22, 0.45, 'metal', false);
    // tablero de atrás con herramientas
    P.box(-1.38, 1.04, -0.62, 1.38, 2.5, -0.5, 'chapa_nar', false);
    [[-1.05, 0.5], [-0.8, 0.62], [-0.55, 0.42]].forEach(([x, l]) => { P.box(x - 0.035, 1.5, -0.5, x + 0.035, 1.5 + l, -0.46, 'madera2', false); P.box(x - 0.1, 1.5 + l, -0.5, x + 0.1, 1.62 + l, -0.42, 'metal', false); });
    for (const [x, y] of [[0.55, 1.95], [0.95, 1.95], [0.55, 1.55], [0.95, 1.55]]) P.box(x - 0.14, y - 0.12, -0.5, x + 0.14, y + 0.12, -0.45, 'azul', false);
    // yunque, morsa y soplete
    P.box(-0.22, 1.04, -0.12, 0.22, 1.14, 0.12, 'metal_osc', false); P.box(-0.1, 1.14, -0.08, 0.1, 1.26, 0.08, 'metal_osc', false); P.box(-0.34, 1.26, -0.14, 0.34, 1.4, 0.14, 'metal', false);
    P.box(0.86, 1.04, 0.16, 1.14, 1.2, 0.48, 'azul', false); P.box(0.86, 1.2, 0.36, 1.14, 1.32, 0.48, 'metal', false); P.box(0.86, 1.2, 0.16, 1.14, 1.32, 0.26, 'metal', false);
    P.cyl(-1.0, 1.04, 0.15, 0.12, 0.4, 'verde', { seg: 8 }); P.cyl(-1.0, 1.44, 0.15, 0.04, 0.12, 'dorado', { seg: 6 });
    // techo con luces
    for (const s of [-1, 1]) P.cbox(s * 1.3, 2.5, -0.56, 0.12, 0.4, 0.12, 'metal_osc', false);
    P.box(-1.6, 2.9, -0.75, 1.6, 3.02, 0.62, 'chapa_nar', false);
    P.box(-1.15, 2.84, -0.08, 1.15, 2.9, 0.08, 'luz', false);
    P.box(-1.2, 3.02, 0.2, 1.2, 3.54, 0.32, 'marco_osc', false);
    // flecha hacia arriba, para verlo de lejos
    P.cyl(0, 3.02, -0.4, 0.05, 1.1, 'metal_osc', { seg: 6 });
    P.box(-0.12, 4.0, -0.45, 0.12, 4.5, -0.35, 'naranja', false);
    P.box(-0.42, 4.5, -0.46, 0.42, 4.64, -0.34, 'naranja', false); P.box(-0.28, 4.64, -0.46, 0.28, 4.78, -0.34, 'naranja', false); P.box(-0.13, 4.78, -0.46, 0.13, 4.92, -0.34, 'naranja', false);
    P.solid({ x0: -1.38, x1: 1.38, y0: 0, y1: 1.04, z0: -0.62, z1: 0.55 });
    P.solid({ x0: -1.38, x1: 1.38, y0: 1.04, y1: 2.5, z0: -0.62, z1: -0.5 });
    P.solid({ x0: -1.6, x1: 1.6, y0: 2.9, y1: 3.02, z0: -0.75, z1: 0.62 });
  });
  P.signs = [{ x: 0, y: 3.5, z: 0.32, w: 2.3, h: 0.44, text: 'MEJORAS', face: 0, d: 0.005, una: true, g: P.ng, color: '#3a2418', ink: '#ff9d3c' }];
  return P;
}

Object.assign(PLANOS, { canjeadora, taller });
