// Planos de los objetos propios de cada pueblo (guirnaldas, tendederos, redes, girasoles, cactus...) y de los lugares
// raros que hay entre pueblos. Se arman igual que las estructuras de planos.js y se suman a PLANOS: de la misma lista
// salen lo que se ve, lo que choca y lo que se rompe. Dónde va cada uno está en DETALLES (isla.js).
import { Plano, PLANOS } from './planos.js';

const TAU = Math.PI * 2;
// Casi todos son una sola pieza rompible: fn agrega las partes y `choca` las cajas [x0, y0, z0, x1, y1, z1] contra las que se choca.
function pieza(fn, choca = []) {
  const P = new Plano();
  P.grupo(() => { fn(P); for (const [x0, y0, z0, x1, y1, z1] of choca) P.solid({ x0, y0, z0, x1, y1, z1 }); });
  return P;
}
const hoja = (P, fn) => P.conTag('veg', fn);

// ---------- Ciudad ----------
function guirnalda({ L = 16, h = 6 } = {}) {
  return pieza((P) => {
    for (const s of [-1, 1]) { P.cyl((s * L) / 2, -0.4, 0, 0.09, h + 0.6, 'metal_osc', { seg: 6, solid: true }); P.sphere((s * L) / 2, h + 0.28, 0, 0.16, 'dorado', { seg: 6 }); }
    const n = Math.round(L / 1.1), y = (t) => h - 4 * 0.9 * t * (1 - t), cs = ['rojo', 'amarillo', 'azul', 'verde', 'blanco_puro', 'naranja'];
    for (let k = 0; k < n; k++) {
      const a = k / n, b = (k + 1) / n, x = (t) => (t - 0.5) * L;
      P.tube([x(a), y(a), 0], [x(b), y(b), 0], 0.02, 'negro', 3);
      if (k > 0) { const m = cs[k % 6], X = x(a), Y = y(a); P.box(X - 0.24, Y - 0.2, -0.015, X + 0.24, Y, 0.015, m, false); P.box(X - 0.14, Y - 0.4, -0.015, X + 0.14, Y - 0.2, 0.015, m, false); }
    }
  });
}
function mesitas({ m = 'lona_roja' } = {}) {
  const P = new Plano();
  for (const x of [-1.5, 1.5]) {
    P.grupo(() => {
      P.cyl(x, 0, 0, 0.3, 0.06, 'metal_osc', { seg: 8 }); P.cyl(x, 0, 0, 0.045, 2.5, 'metal', { seg: 6 });
      P.cyl(x, 0.72, 0, 0.55, 0.06, 'blanco_puro', { seg: 10 }); P.solidCyl({ x, z: 0, r: 0.55, y0: 0, y1: 0.78 }); P.solidCyl({ x, z: 0, r: 0.06, y0: 0.78, y1: 2.3 });
      P.cyl(x, 2.25, 0, 1.35, 0.5, m, { r2: 0.06, seg: 8 }); P.cyl(x, 2.12, 0, 1.36, 0.14, 'lona_blanca', { seg: 8, open: true });
      P.cyl(x + 0.15, 0.78, 0.12, 0.06, 0.12, 'rojo', { seg: 6 });
    });
    for (const s of [-1, 1]) P.grupo(() => {
      const X = x + s * 0.98;
      P.cbox(X, 0.44, 0, 0.42, 0.06, 0.42, 'madera2', false); P.cbox(X + s * 0.19, 0.5, 0, 0.05, 0.45, 0.42, 'madera2', false);
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.cbox(X + i * 0.17, 0, j * 0.17, 0.05, 0.44, 0.05, 'metal_osc', false);
      P.solid({ x0: X - 0.22, x1: X + 0.22, z0: -0.22, z1: 0.22, y0: 0, y1: 0.95 });
    });
  }
  return P;
}
function semaforo() {
  return pieza((P) => {
    P.cyl(0, -0.4, 0, 0.13, 5.6, 'metal_osc', { seg: 8, solid: true }); P.cyl(0, 0, 0, 0.24, 0.35, 'metal_osc', { seg: 8 });
    P.cbox(0, 5.0, 2.0, 0.12, 0.12, 4.1, 'metal_osc', false);
    for (const z of [2.4, 3.8]) {
      P.cbox(0, 3.95, z, 0.36, 1.05, 0.36, 'negro', false); P.cbox(0, 5.0, z, 0.08, 0.1, 0.08, 'metal_osc', false);
      for (const s of [-1, 1]) [['luz_roja', 4.72], ['amarillo_seg', 4.42], ['verde', 4.12]].forEach(([m, y]) => P.cbox(s * 0.185, y, z, 0.03, 0.2, 0.2, m, false));
    }
  });
}
function expendedora({ m = 'rojo' } = {}) {
  return pieza((P) => {
    P.cbox(0, 0, 0, 1.0, 1.95, 0.8, m); P.cbox(-0.12, 0.65, 0.4, 0.62, 1.1, 0.03, 'luz_azul', false);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) P.cbox(-0.35 + k * 0.155, 0.72 + i * 0.34, 0.43, 0.09, 0.2, 0.03, ['naranja', 'verde', 'amarillo', 'lila'][(i + k) % 4], false);
    P.cbox(0.35, 1.05, 0.41, 0.16, 0.5, 0.03, 'negro', false); P.cbox(-0.1, 0.22, 0.41, 0.6, 0.26, 0.04, 'negro', false);
  });
}
function macetero({ flor = 'rojo' } = {}) {
  return pieza((P) => {
    P.cbox(0, 0, 0, 1.3, 0.55, 1.3, 'piedra2'); P.cbox(0, 0.5, 0, 1.44, 0.1, 1.44, 'hormigon');
    hoja(P, () => { P.sphere(0, 1.0, 0, 0.62, 'hoja', { seg: 7 }); for (const [x, y, z] of [[0.35, 1.35, 0.2], [-0.3, 1.42, 0.25], [0.1, 1.55, -0.2], [-0.45, 1.05, -0.3], [0.5, 1.05, -0.25]]) P.sphere(x, y, z, 0.13, flor, { seg: 5 }); });
  }, [[-0.5, 0.6, -0.5, 0.5, 1.5, 0.5]]);
}
// ---------- Barrio ----------
function tendedero() {
  return pieza((P) => {
    for (const x of [-2.4, 2.4]) { P.cbox(x, -0.3, 0, 0.12, 2.5, 0.12, 'madera_osc'); P.cbox(x, 2.0, 0, 0.12, 0.1, 1.1, 'madera_osc', false); }
    for (const z of [-0.45, 0.45]) P.tube([-2.4, 2.08, z], [2.4, 2.08, z], 0.015, 'negro', 3);
    [[-1.9, 0.8, 1.1, 'lona_blanca', -0.45], [-0.9, 0.7, 0.75, 'rojo', -0.45], [0.2, 1.1, 1.2, 'lona_amarilla', -0.45], [1.6, 0.6, 0.7, 'azul', -0.45], [-1.5, 1.2, 1.15, 'celeste', 0.45], [0, 0.55, 0.65, 'verde', 0.45], [0.9, 0.55, 0.9, 'tela', 0.45], [1.7, 0.6, 0.7, 'naranja', 0.45]]
      .forEach(([x, w, h, m, z]) => P.cbox(x, 2.07 - h, z, w, h, 0.04, m, false));
  }, [[-2.35, 0.85, -0.5, 2.35, 2.1, -0.4], [-2.35, 0.85, 0.4, 2.35, 2.1, 0.5]]);
}
function huerta({ w = 5, d = 3 } = {}) {
  return pieza((P) => {
    P.box(-w / 2, -0.3, -d / 2, w / 2, 0.28, d / 2, 'tierra');
    for (const z of [-d / 2 - 0.05, d / 2 + 0.05]) P.cbox(0, -0.3, z, w + 0.2, 0.66, 0.1, 'madera', true);
    for (const x of [-w / 2 - 0.05, w / 2 + 0.05]) P.cbox(x, -0.3, 0, 0.1, 0.66, d, 'madera', true);
    const f = Math.floor(d / 0.9), c = Math.floor(w / 0.7);
    hoja(P, () => {
      for (let i = 0; i < f; i++) for (let k = 0; k < c; k++) {
        const x = -w / 2 + 0.45 + k * 0.7, z = -d / 2 + 0.5 + i * 0.95;
        if (i % 3 === 0) { P.sphere(x, 0.4, z, 0.25, 'menta', { seg: 6 }); P.sphere(x, 0.47, z, 0.16, 'verde', { seg: 5 }); } else if (i % 3 === 1) { P.cyl(x, 0.28, z, 0.03, 0.8, 'madera2', { seg: 4 }); P.sphere(x, 0.72, z, 0.24, 'hoja', { seg: 5 }); P.sphere(x + 0.17, 0.62, z + 0.12, 0.09, 'rojo', { seg: 5 }); P.sphere(x - 0.15, 0.85, z + 0.13, 0.09, 'rojo', { seg: 5 }); } else { P.sphere(x, 0.36, z, 0.2, 'naranja', { seg: 6 }); P.cyl(x, 0.5, z, 0.02, 0.12, 'verde', { seg: 4 }); }
      }
    });
  });
}
function juegos() {
  const P = new Plano();
  // tobogán con torre
  P.grupo(() => {
    for (const [x, z] of [[-3.6, -0.6], [-2.4, -0.6], [-3.6, 0.6], [-2.4, 0.6]]) P.cbox(x, -0.3, z, 0.12, 3.75, 0.12, 'rojo');
    P.box(-3.7, 1.5, -0.7, -2.3, 1.62, 0.7, 'madera');
    P.cyl(-3.0, 3.35, 0, 1.15, 0.9, 'amarillo_seg', { r2: 0.05, seg: 4 }); P.solid({ x0: -3.6, x1: -2.4, z0: -0.6, z1: 0.6, y0: 3.4, y1: 4.0 });
    P.slope(-2.3, -0.4, 0.2, 0.4, 0.15, 1.6, '-x', 0.08, 'azul'); P.ramp(-2.3, 0, -0.4, 0.2, 1.6, 0.4, '-x', null, true, 0.15);
    for (const z of [-0.45, 0.4]) { P.slope(-2.3, z, 0.2, z + 0.05, 0.35, 1.8, '-x', 0.28, 'amarillo_seg'); P.ramp(-2.3, 0, z - 0.02, 0.2, 1.8, z + 0.07, '-x', null, true, 0.35); }
  });
  P.stairs(-4.9, -0.5, -3.7, 0.5, 0, 1.62, '+x', 'madera');
  // hamacas
  P.grupo(() => {
    for (const x of [1.4, 4.8]) for (const s of [-1, 1]) P.tube([x, -0.1, s * 1.1], [x, 2.6, 0], 0.07, 'verde', 6);
    P.tube([1.3, 2.6, 0], [4.9, 2.6, 0], 0.07, 'verde', 6);
    for (const x of [2.4, 3.8]) { for (const s of [-0.25, 0.25]) P.tube([x + s, 0.55, 0], [x + s, 2.6, 0], 0.015, 'metal_osc', 3); P.cbox(x, 0.5, 0, 0.62, 0.06, 0.28, 'rojo', false); }
  }, []);
  P.grupo(() => { for (const x of [1.4, 4.8]) P.solid({ x0: x - 0.1, x1: x + 0.1, z0: -1.1, z1: 1.1, y0: 0, y1: 2.6 }); for (const x of [2.4, 3.8]) P.solid({ x0: x - 0.31, x1: x + 0.31, z0: -0.14, z1: 0.14, y0: 0.4, y1: 2.6 }); });
  return P;
}
function pileta({ r = 2.4 } = {}) {
  return pieza((P) => {
    P.cyl(0, -0.2, 0, r, 1.1, 'celeste', { seg: 16, open: true }); P.cyl(0, 0.78, 0, r + 0.08, 0.14, 'blanco_puro', { seg: 16, open: true });
    P.cyl(0, 0, 0, r - 0.05, 0.86, 'luz_azul', { seg: 16 }); P.solidCyl({ x: 0, z: 0, r: r + 0.05, y0: 0, y1: 0.9 });
    P.cyl(0.9, 0.84, 0.4, 0.42, 0.12, 'rosa', { seg: 10 }); P.sphere(-0.9, 0.98, -0.5, 0.2, 'amarillo_seg', { seg: 6 });
  });
}
function parrilla() {
  return pieza((P) => {
    P.cbox(0, 0, 0, 1.8, 0.85, 0.9, 'ladrillo'); P.box(-0.6, 0.86, -0.35, 0.6, 1.0, 0.4, 'metal_osc'); P.box(-0.9, 0.85, -0.45, 0.9, 1.5, -0.35, 'ladrillo');
    P.box(-0.55, 0.12, 0.44, 0.55, 0.62, 0.46, 'negro', false); P.cbox(0, 1.5, -0.15, 1.3, 0.5, 0.6, 'ladrillo'); P.cbox(0, 2.0, -0.2, 0.5, 1.2, 0.4, 'ladrillo2'); P.cbox(0, 3.2, -0.2, 0.62, 0.1, 0.5, 'piedra2', false);
    for (const x of [-0.35, 0, 0.35]) P.cbox(x, 1.0, 0.05, 0.22, 0.06, 0.5, 'cuero', false);
  });
}
// ---------- Puerto ----------
function redes() {
  return pieza((P) => {
    for (const x of [-2.2, 0, 2.2]) P.cbox(x, -0.4, 0, 0.14, 2.8, 0.14, 'madera_osc');
    P.tube([-2.4, 2.3, 0], [2.4, 2.3, 0], 0.05, 'madera2', 5);
    for (let k = 0; k <= 12; k++) { const x = -2.15 + k * 0.358; P.tube([x, 2.28, 0], [x + (k % 2 ? 0.1 : -0.1), 0.45 + (k % 3) * 0.12, 0.05], 0.014, 'lona_verde', 3); }
    for (let k = 0; k < 6; k++) P.tube([-2.2, 2.0 - k * 0.28, 0], [2.2, 2.0 - k * 0.28 - (k % 2) * 0.06, 0.02], 0.014, 'lona_verde', 3);
    for (const x of [-1.7, -0.6, 0.7, 1.8]) P.sphere(x, 0.55, 0.05, 0.12, 'naranja', { seg: 6 });
  }, [[-2.2, 0.4, -0.05, 2.2, 2.3, 0.1]]);
}
function carretel({ m = 'azul' } = {}) {
  return pieza((P) => {
    P.cyl(0, 0, 0, 0.85, 0.12, 'madera2', { seg: 12, solid: true }); P.cyl(0, 0.12, 0, 0.55, 0.8, m, { seg: 12, solid: true }); P.cyl(0, 0.92, 0, 0.85, 0.12, 'madera2', { seg: 12, solid: true }); P.cyl(0, 1.04, 0, 0.12, 0.02, 'negro', { seg: 6 });
    for (const y of [0.3, 0.5, 0.7]) P.cyl(0, y, 0, 0.58, 0.05, 'negro', { seg: 12, open: true });
  });
}
function nasas() {
  return pieza((P) => {
    for (const [x, y, z] of [[-0.6, 0, 0], [0.6, 0, 0.1], [0, 0.62, 0.05]]) {
      P.cbox(x, y, z, 1.0, 0.6, 0.8, 'lona_verde', false); P.solid({ x0: x - 0.53, x1: x + 0.53, z0: z - 0.43, z1: z + 0.43, y0: y, y1: y + 0.62 });
      for (const dx of [-0.5, 0, 0.5]) P.cbox(x + dx, y + 0.012, z, 0.06, 0.6, 0.86, 'madera_osc', false);
      for (const dz of [-0.4, 0.4]) P.cbox(x, y + 0.28, z + dz, 1.06, 0.06, 0.06, 'madera_osc', false);
    }
    for (const [x, z, m] of [[1.55, -0.1, 'rojo'], [1.45, 0.5, 'naranja']]) { P.sphere(x, 0.3, z, 0.32, m, { seg: 8 }); P.cyl(x, 0.6, z, 0.05, 0.25, 'blanco_puro', { seg: 5 }); P.solidCyl({ x, z, r: 0.3, y0: 0, y1: 0.7 }); }
  });
}
function montacargas() {
  return pieza((P) => {
    P.box(-0.65, 0.3, -1.3, 0.65, 1.0, 0.7, 'amarillo_seg'); P.box(-0.6, 1.0, -1.3, 0.6, 1.35, -0.6, 'amarillo_seg'); P.cbox(0, 1.0, -0.25, 0.55, 0.15, 0.5, 'negro'); P.box(-0.28, 1.15, -0.55, 0.28, 1.6, -0.45, 'negro', false);
    for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.62], [0.55, 0.62]]) P.cbox(x, 1.0, z, 0.08, 1.2, 0.08, 'metal_osc', false);
    P.cbox(0, 2.2, 0.04, 1.25, 0.08, 1.35, 'metal_osc', false);
    for (const x of [-0.4, 0.4]) { P.cbox(x, 0.1, 0.82, 0.12, 2.5, 0.12, 'metal_osc', false); P.cbox(x, 0.12, 1.45, 0.16, 0.06, 1.2, 'metal', false); }
    P.cbox(0, 0.7, 0.9, 0.95, 0.12, 0.06, 'metal_osc', false); P.cbox(0, 0.18, 1.45, 1.1, 0.14, 1.0, 'madera2', false); P.cbox(0, 0.32, 1.45, 0.95, 0.75, 0.9, 'madera');
    for (const [z, r] of [[0.35, 0.36], [-0.95, 0.3]]) for (const s of [-1, 1]) P.tube([s * 0.55, r, z], [s * 0.78, r, z], r, 'goma', 10);
  }, [[-0.72, 0, -1.3, 0.72, 1.0, 2.0], [-0.62, 1.0, -0.6, 0.62, 2.28, 0.88]]);
}
function ancla() {
  return pieza((P) => {
    P.cbox(0, -0.3, 0, 2.6, 0.7, 1.6, 'piedra2'); P.cbox(0, 0.4, 0, 1.8, 0.35, 1.0, 'piedra');
    P.cbox(0, 0.75, 0, 0.26, 2.9, 0.26, 'metal_osc'); P.cbox(0, 3.0, 0, 1.6, 0.2, 0.2, 'metal_osc', false);
    const p = (a) => [Math.cos(a) * 1.35, 2.2 + Math.sin(a) * 1.35, 0];
    for (let k = 0; k < 8; k++) P.tube(p(Math.PI + 0.35 + (k / 8) * (Math.PI - 0.7)), p(Math.PI + 0.35 + ((k + 1) / 8) * (Math.PI - 0.7)), 0.14, 'metal_osc', 6);
    for (let k = 0; k < 8; k++) { const q = (i) => [Math.cos((i / 8) * TAU) * 0.28, 3.9 + Math.sin((i / 8) * TAU) * 0.28, 0]; P.tube(q(k), q(k + 1), 0.06, 'metal_osc', 5); }
  }, [[-1.45, 0.85, -0.15, 1.45, 2.0, 0.15]]);
}
// ---------- Granja ----------
function espantapajaros() {
  return pieza((P) => {
    P.cbox(0, -0.4, 0, 0.12, 2.2, 0.12, 'madera_osc'); P.cbox(0, 1.35, 0, 1.9, 0.1, 0.1, 'madera_osc', false);
    P.cbox(0, 0.85, 0, 0.6, 0.75, 0.34, 'lona_roja', false); for (const s of [-1, 1]) { P.cbox(s * 0.55, 1.26, 0, 0.62, 0.26, 0.26, 'lona_roja', false); P.cbox(s * 0.95, 1.3, 0, 0.2, 0.16, 0.16, 'heno', false); P.cbox(s * 0.16, 0.3, 0, 0.24, 0.56, 0.26, 'tela', false); }
    P.sphere(0, 1.85, 0, 0.27, 'crema', { seg: 8 }); P.cyl(0, 2.02, 0, 0.5, 0.05, 'heno', { seg: 10 }); P.cyl(0, 2.06, 0, 0.27, 0.34, 'heno', { r2: 0.14, seg: 8 });
    for (const s of [-0.1, 0.1]) P.cbox(s, 1.86, 0.25, 0.06, 0.06, 0.05, 'negro', false); P.cbox(0, 1.72, 0.24, 0.18, 0.03, 0.05, 'negro', false);
  }, [[-0.32, 0.3, -0.18, 0.32, 2.1, 0.18], [-1.05, 1.2, -0.15, 1.05, 1.52, 0.15]]);
}
function fardo() {
  return pieza((P) => {
    P.tube([-0.75, 0.8, 0], [0.75, 0.8, 0], 0.85, 'heno', 12);
    for (const x of [-0.45, 0, 0.45]) P.tube([x - 0.03, 0.8, 0], [x + 0.03, 0.8, 0], 0.87, 'madera2', 12);
  }, [[-0.75, 0, -0.6, 0.75, 1.62, 0.6], [-0.75, 0.3, -0.83, 0.75, 1.3, 0.83]]);
}
function girasoles({ w = 9, d = 5 } = {}) {
  const P = new Plano();
  hoja(P, () => {
    for (let z = -d / 2; z <= d / 2 + 0.01; z += 1) for (let x = -w / 2; x <= w / 2 + 0.01; x += 0.9) {
      const a = Math.sin(x * 12.9 + z * 78.2) * 43758.5, r = a - Math.floor(a), X = x + (r - 0.5) * 0.4, Z = z + (((r * 7) % 1) - 0.5) * 0.4, h = 1.5 + r * 0.5;
      P.grupo(() => {
        P.cbox(X, -0.1, Z, 0.06, h + 0.1, 0.06, 'verde', false); P.cbox(X, h * 0.45, Z, 0.5, 0.04, 0.2, 'hoja', false); P.cbox(X, h * 0.65, Z, 0.2, 0.04, 0.46, 'hoja', false);
        P.tube([X, h, Z], [X, h + 0.04, Z + 0.07], 0.27, 'amarillo_seg', 8); P.tube([X, h + 0.02, Z + 0.05], [X, h + 0.05, Z + 0.1], 0.14, 'cuero', 6);
      }, { fija: true });
    }
  });
  return P;
}
function corral({ w = 8, d = 6 } = {}) {
  const P = new Plano();
  for (const [a, b, c, e] of [[-w / 2, -d / 2, w / 2, -d / 2], [-w / 2, -d / 2, -w / 2, d / 2], [w / 2, -d / 2, w / 2, d / 2], [-w / 2, d / 2, -1, d / 2], [1, d / 2, w / 2, d / 2]]) P.rail(a, b, c, e, 0, 'madera2', 1.2);
  P.grupo(() => { P.cbox(-w / 2 + 1.6, 0, -d / 2 + 0.8, 2.0, 0.6, 0.8, 'madera'); P.cbox(-w / 2 + 1.6, 0.58, -d / 2 + 0.8, 1.8, 0.04, 0.6, 'luz_azul', false); });
  P.grupo(() => { P.cbox(w / 2 - 1.3, 0, -d / 2 + 1.0, 1.3, 0.8, 1.0, 'heno'); });
  return P;
}
function carro({ m = 'madera', carga = 'heno' } = {}) {
  return pieza((P) => {
    P.box(-0.95, 0.75, -1.6, 0.95, 0.9, 1.6, m); for (const x of [-0.95, 0.88]) P.box(x, 0.9, -1.6, x + 0.07, 1.35, 1.6, m, false); P.box(-0.95, 0.9, -1.6, 0.95, 1.35, -1.53, m, false);
    P.box(-0.8, 0.9, -1.45, 0.8, 1.55, 1.3, carga);
    for (const z of [-0.9, 0.9]) for (const s of [-1, 1]) { P.tube([s * 1.0, 0.58, z], [s * 1.12, 0.58, z], 0.58, 'madera_osc', 12); P.tube([s * 0.98, 0.58, z], [s * 1.16, 0.58, z], 0.14, 'metal', 6); }
    for (const x of [-0.35, 0.35]) P.tube([x, 0.75, 1.6], [x, 0.25, 3.0], 0.05, m, 5);
  }, [[-1.12, 0, -1.6, 1.12, 1.35, 1.6], [-0.42, 0, 1.6, 0.42, 0.7, 3.0]]);
}
// ---------- Desierto ----------
function nopal({ s = 1 } = {}) {
  return pieza((P) => hoja(P, () => {
    const h = (x, y, z, r) => P.sphere(x * s, y * s, z * s, r * s, 'verde', { seg: 7, sy: 1.25 });
    h(0, 0.6, 0, 0.5); h(0.45, 1.4, 0.05, 0.4); h(-0.42, 1.35, -0.05, 0.42); h(0.75, 2.05, 0, 0.28); h(0.15, 2.0, 0, 0.3); h(-0.65, 2.05, 0.05, 0.28);
    for (const [x, y] of [[0.75, 2.45], [0.2, 2.42], [-0.65, 2.45], [-0.3, 1.9]]) P.sphere(x * s, y * s, 0.02, 0.1 * s, 'rosa', { seg: 5 });
  }), [[-0.7 * s, 0, -0.35 * s, 0.7 * s, 2.0 * s, 0.35 * s]]);
}
function osamenta() {
  const P = new Plano();
  // costillas de un bicho enorme, medio tapadas por la arena: se pasa por adentro
  for (let k = 0; k < 6; k++) P.grupo(() => {
    const z = -5 + k * 1.9, R = 2.5 - Math.abs(k - 2) * 0.14;
    for (const s of [-1, 1]) {
      const p = (t) => [s * Math.sin(t) * R, Math.cos(t) * R * 1.35 - 0.1, z + t * 0.25];
      for (let i = 0; i < 6; i++) P.tube(p((i / 6) * 1.7 + 0.05), p(((i + 1) / 6) * 1.7 + 0.05), 0.17 - i * 0.012, 'crema', 6);
      for (let i = 0; i < 6; i++) { const a = p((i / 6) * 1.7 + 0.05), b = p(((i + 1) / 6) * 1.7 + 0.05), g = 0.17; P.solid({ x0: Math.min(a[0], b[0]) - g * 0.6, x1: Math.max(a[0], b[0]) + g * 0.6, z0: Math.min(a[2], b[2]) - g * 0.6, z1: Math.max(a[2], b[2]) + g * 0.6, y0: Math.min(a[1], b[1]) - g * 0.6, y1: Math.max(a[1], b[1]) + g * 0.6 }); }
    }
  });
  P.grupo(() => { for (let k = 0; k < 14; k++) P.cbox(0, 3.0 - Math.abs(k - 5) * 0.1, -6 + k * 0.85, 0.42, 0.42, 0.5, 'crema'); P.cbox(0, -0.6, -6.05, 0.4, 3.2, 0.3, 'crema'); P.cbox(0, 1.3, 5.6, 0.4, 1.0, 1.3, 'crema'); });
  P.grupo(() => { // calavera
    P.box(-0.9, -0.3, 6.2, 0.9, 1.5, 7.6, 'crema'); P.box(-0.65, -0.3, 7.6, 0.65, 0.9, 9.2, 'crema');
    for (const s of [-1, 1]) { P.cbox(s * 0.55, 0.75, 7.6, 0.45, 0.45, 0.06, 'negro', false); P.cbox(s * 0.22, 0.45, 9.2, 0.18, 0.25, 0.05, 'negro', false); P.tube([s * 0.8, 1.4, 6.6], [s * 1.7, 2.2, 6.3], 0.17, 'crema', 6); P.tube([s * 1.7, 2.2, 6.3], [s * 1.9, 3.0, 6.7], 0.1, 'crema', 5); P.solid({ x0: Math.min(s * 0.8, s * 1.95), x1: Math.max(s * 0.8, s * 1.95), z0: 6.15, z1: 6.8, y0: 1.3, y1: 3.0 }); }
  });
  return P;
}
function pozo() {
  return pieza((P) => {
    P.cyl(0, -0.4, 0, 1.0, 1.25, 'piedra', { seg: 12 }); P.cyl(0, 0.86, 0, 0.75, 0.02, 'negro', { seg: 12 }); P.cyl(0, 0.75, 0, 1.08, 0.1, 'piedra2', { seg: 12, open: true });
    for (const x of [-0.95, 0.95]) P.cbox(x, 0, 0, 0.14, 2.5, 0.14, 'madera_osc'); P.tube([-0.95, 2.0, 0], [0.95, 2.0, 0], 0.07, 'madera2', 6);
    P.slope(-1.4, -0.9, 1.4, 0, 2.4, 3.1, '+z', 0.1, 'techo_terracota'); P.slope(-1.4, 0, 1.4, 0.9, 2.4, 3.1, '-z', 0.1, 'techo_terracota');
    P.tube([0, 2.0, 0], [0, 1.35, 0], 0.02, 'negro', 3); P.cyl(0, 1.05, 0, 0.17, 0.3, 'madera2', { r2: 0.2, seg: 8 }); P.solidCyl({ x: 0, z: 0, r: 1.0, y0: 0, y1: 0.88 });
  }, [[-0.2, 0.88, -0.2, 0.2, 1.5, 0.2]]);
}
function arcoRoca() {
  const P = new Plano();
  // dos patas de roca en capas y un puente arriba; se trepa por los escalones de atrás
  const capa = (x, z, w, d, y0, y1, m) => P.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, m);
  const ms = ['adobe2', 'adobe', 'adobe3'];
  P.grupo(() => { for (let k = 0; k < 6; k++) capa(-7 + k * 0.45, 0, 6.2 - k * 0.45, 6 - k * 0.35, k ? k * 1.6 : -2, (k + 1) * 1.6, ms[k % 3]); }, { fija: true });
  P.grupo(() => { for (let k = 0; k < 6; k++) capa(7 - k * 0.4, 0.4, 5.2 - k * 0.3, 5.2 - k * 0.25, k ? k * 1.6 : -2, (k + 1) * 1.6, ms[(k + 1) % 3]); }, { fija: true });
  P.grupo(() => { capa(0, 0.1, 13.6, 4.2, 9.6, 11.0, 'adobe2'); capa(-0.4, 0.1, 10.8, 3.4, 11.0, 11.9, 'adobe3'); capa(-3.6, 0.2, 2.2, 2.6, 8.7, 9.6, 'adobe'); capa(3.9, 0.2, 2.0, 2.6, 8.8, 9.6, 'adobe'); }, { fija: true });
  return P;
}
// ---------- Parque ----------
function tazas() {
  const P = new Plano();
  P.grupo(() => { P.cyl(0, -0.4, 0, 5, 0.65, 'lila', { seg: 20, solid: true }); P.cyl(0, 0.1, 0, 5.02, 0.1, 'blanco_puro', { seg: 20, open: true }); });
  for (let k = 0; k < 6; k++) P.grupo(() => {
    const a = (k / 6) * TAU, x = Math.cos(a) * 3.3, z = Math.sin(a) * 3.3, m = ['rosa', 'celeste', 'amarillo', 'menta', 'naranja', 'blanco_puro'][k];
    P.cyl(x, 0.25, z, 1.25, 0.08, 'blanco_puro', { seg: 12 }); P.cyl(x, 0.33, z, 0.6, 0.8, m, { r2: 1.05, seg: 12, open: true }); P.cyl(x, 1.08, z, 1.08, 0.1, 'blanco_puro', { seg: 12, open: true }); P.cyl(x, 0.75, z, 0.88, 0.05, 'madera2', { seg: 12 });
    P.cyl(x, 0.8, z, 0.06, 0.4, 'metal', { seg: 6 }); P.cyl(x, 1.12, z, 0.3, 0.06, 'dorado', { seg: 8 });
    const ax = x + Math.cos(a) * 1.15, az = z + Math.sin(a) * 1.15; P.cbox(ax, 0.55, az, 0.22, 0.42, 0.22, m, false);
    P.solidCyl({ x, z, r: 1.08, y0: 0.25, y1: 1.18 });
  });
  P.grupo(() => { P.cyl(0, 0.25, 0, 0.8, 1.0, 'lila', { r2: 1.0, seg: 12, solid: true }); P.cyl(0, 1.25, 0, 0.75, 0.5, 'blanco_puro', { r2: 0.3, seg: 12, solid: true }); P.sphere(0, 1.9, 0, 0.22, 'dorado', { seg: 6 }); });
  return P;
}
function globos({ L = 9, h = 5 } = {}) {
  return pieza((P) => {
    const cs = ['rojo', 'amarillo', 'azul', 'blanco_puro', 'lila', 'verde'], n = 22;
    for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI, x = Math.cos(a) * (L / 2), y = 0.4 + Math.sin(a) * h; for (const z of [-0.22, 0.22]) P.sphere(x, y, z, 0.36, cs[(k + (z > 0 ? 3 : 0)) % 6], { seg: 7 }); }
  }, [-1, 1].map((s) => [Math.min(s * (L / 2 - 0.35), s * (L / 2 + 0.36)), 0, -0.55, Math.max(s * (L / 2 - 0.35), s * (L / 2 + 0.36)), 2.0, 0.55]));
}
function carpaCirco({ r = 7 } = {}) {
  const P = new Plano(), n = 16, a0 = TAU / n;
  // paredes de lona con dos entradas (+Z y -Z), mástil al medio y techo rayado
  for (let k = 0; k < n; k++) {
    const a = k * a0, c = a + a0 / 2;
    if (Math.abs(Math.cos(c)) < 0.25) continue;
    P.grupo(() => {
      P.arc(0, -0.6, 0, r - 0.12, r, 3.8, a, a + a0, k % 2 ? 'lona_blanca' : 'lona_roja');
      for (let i = 0; i < 4; i++) P.solidCyl({ x: Math.cos(a + (i + 0.5) * a0 / 4) * (r - 0.1), z: Math.sin(a + (i + 0.5) * a0 / 4) * (r - 0.1), r: 0.38, y0: 0, y1: 3.2 });
    });
  }
  P.grupo(() => {
    P.cyl(0, -0.4, 0, 0.2, 8.8, 'madera2', { seg: 8, solid: true });
    for (let k = 0; k < n; k++) { // gajos del techo: tubo chato por gajo
      const a = k * a0 + a0 / 2, m = k % 2 ? 'lona_blanca' : 'lona_roja', p = (R, y, b) => [Math.cos(b) * R, y, Math.sin(b) * R];
      P.tube(p(r + 0.35, 3.2, a), p(0.15, 7.6, a), 0.05, m, 3);
    }
    P.cyl(0, 3.1, 0, r + 0.5, 1.9, 'lona_roja', { r2: 3.6, seg: n, open: true }); P.cyl(0, 5.0, 0, 3.6, 2.8, 'lona_amarilla', { r2: 0.2, seg: n, open: true }); P.cyl(0, 2.95, 0, r + 0.52, 0.35, 'lona_blanca', { seg: n, open: true });
    P.cyl(0, 3.05, 0, r + 0.42, 1.9, 'lona_roja', { r2: 3.5, seg: n }); // forro: se ve desde adentro
    P.cbox(0.5, 8.0, 0, 0.9, 0.5, 0.04, 'azul', false);
    P.solidCyl({ x: 0, z: 0, r: r, y0: 3.2, y1: 4.0 });
  });
  for (const s of [-1, 1]) P.grupo(() => { for (let k = 0; k < 2; k++) P.box(s * (3.4 + k * 0.9), -0.5, -2.6, s * (4.3 + k * 0.9), 0.45 * (k + 1), 2.6, k ? 'azul' : 'amarillo'); });
  P.grupo(() => P.cyl(0, -0.5, 0, 2.2, 0.75, 'rojo', { seg: 16, solid: true }));
  return P;
}
// ---------- Ciénaga ----------
function nenufares({ n = 7 } = {}) {
  const P = new Plano();
  hoja(P, () => { for (let k = 0; k < n; k++) P.grupo(() => { const a = k * 2.4, d = 0.5 + k * 0.42, x = Math.cos(a) * d, z = Math.sin(a) * d, r = 0.35 + ((k * 37) % 10) / 30; P.cyl(x, 0, z, r, 0.03, 'verde', { seg: 8 }); if (k % 3 === 0) { P.sphere(x, 0.1, z, 0.14, 'rosa', { seg: 6 }); P.sphere(x, 0.17, z, 0.07, 'amarillo_seg', { seg: 5 }); } }, { fija: true }); });
  return P;
}
function troncoCaido({ L = 7 } = {}) {
  return pieza((P) => {
    P.tube([-L / 2, 0.45, 0], [L / 2, 0.55, 0.3], 0.5, 'tronco', 8); P.tube([L / 2, 0.55, 0.3], [L / 2 + 0.04, 0.55, 0.3], 0.4, 'madera2', 8);
    P.tube([-0.6, 0.7, 0], [-1.2, 1.7, 0.7], 0.12, 'tronco', 5);
    hoja(P, () => { for (const [x, m] of [[-2.2, 'rojo'], [-1.9, 'rojo'], [1.4, 'naranja']]) { P.cyl(x, 0.9, 0.1, 0.05, 0.2, 'crema', { seg: 5 }); P.cyl(x, 1.08, 0.1, 0.18, 0.14, m, { r2: 0.05, seg: 7 }); } P.sphere(0.4, 0.95, 0.1, 0.3, 'hoja', { seg: 6, sy: 0.4 }); });
  }, [[-L / 2, 0, -0.42, L / 2, 0.98, 0.7]]);
}
function hongos() {
  return pieza((P) => hoja(P, () => {
    for (const [x, z, h, r, m] of [[0, 0, 2.6, 1.3, 'rojo'], [1.4, 0.6, 1.5, 0.8, 'naranja'], [-1.1, 0.8, 1.1, 0.6, 'lila']]) {
      P.cyl(x, -0.3, z, r * 0.24, h + 0.3, 'crema', { r2: r * 0.17, seg: 8, solid: true }); P.sphere(x, h - 0.1, z, r, m, { half: true, seg: 10, sy: 0.6 }); P.cyl(x, h - 0.14, z, r * 0.98, 0.05, 'crema', { seg: 10 });
      for (const [a, k] of [[0.4, 0.6], [2.2, 0.55], [3.9, 0.62], [5.3, 0.5]]) P.sphere(x + Math.cos(a) * r * k, h - 0.1 + r * 0.6 * Math.sqrt(1 - k * k), z + Math.sin(a) * r * k, r * 0.13, 'blanco_puro', { seg: 5 });
      P.solidCyl({ x, z, r: r * 0.92, y0: h - 0.15, y1: h + r * 0.42 });
    }
  }));
}
function farolito({ h = 2.6 } = {}) {
  return pieza((P) => {
    P.cyl(0, -1.6, 0, 0.1, h + 1.6, 'tronco', { seg: 6, solid: true }); P.cbox(0.3, h - 0.15, 0, 0.75, 0.09, 0.09, 'madera_osc', false);
    P.cbox(0.6, h - 0.62, 0, 0.24, 0.34, 0.24, 'luz', false); P.cbox(0.6, h - 0.28, 0, 0.32, 0.06, 0.32, 'metal_osc', false); P.cbox(0.6, h - 0.66, 0, 0.3, 0.05, 0.3, 'metal_osc', false); P.cbox(0.6, h - 0.24, 0, 0.03, 0.12, 0.03, 'metal_osc', false);
  });
}
// ---------- Cantera ----------
function vias({ L = 12, vagon = true } = {}) {
  const P = new Plano();
  P.grupo(() => { for (let z = -L / 2 + 0.4; z < L / 2; z += 0.9) P.cbox(0, -0.25, z, 1.7, 0.31, 0.28, 'madera_osc'); for (const x of [-0.55, 0.55]) P.cbox(x, 0.05, 0, 0.09, 0.12, L, 'metal'); P.cbox(0, -0.1, L / 2 - 0.1, 1.7, 0.95, 0.25, 'rojo'); }, { fija: true });
  if (vagon) P.grupo(() => {
    P.box(-0.75, 0.5, -1.1, 0.75, 1.35, 1.1, 'oxido'); P.box(-0.82, 1.28, -1.17, 0.82, 1.42, 1.17, 'metal_osc');
    P.box(-0.6, 0.35, -0.9, 0.6, 0.5, 0.9, 'metal_osc'); for (const z of [-0.65, 0.65]) for (const s of [-1, 1]) P.tube([s * 0.48, 0.34, z], [s * 0.64, 0.34, z], 0.22, 'negro', 8);
    for (const [x, z, r] of [[-0.3, -0.5, 0.4], [0.3, 0.1, 0.45], [-0.25, 0.6, 0.38], [0.35, -0.7, 0.3]]) P.sphere(x, 1.42, z, r, 'roca_roja', { seg: 5 });
    P.solid({ x0: -0.65, x1: 0.65, z0: -1.0, z1: 1.0, y0: 0.1, y1: 1.7 });
  });
  return P;
}
function escombros({ s = 1 } = {}) {
  return pieza((P) => {
    P.cyl(0, -0.4, 0, 2.6 * s, 1.7 * s + 0.4, 'roca_roja', { r2: 0.5 * s, seg: 7 }); P.solidCyl({ x: 0, z: 0, r: 2.1 * s, y0: -0.4, y1: 0.5 * s }); P.solidCyl({ x: 0, z: 0, r: 1.45 * s, y0: 0.5 * s, y1: 1.1 * s }); P.solidCyl({ x: 0, z: 0, r: 0.8 * s, y0: 1.1 * s, y1: 1.7 * s });
    for (const [x, y, z, r] of [[1.6, 0.3, 0.7, 0.5], [-1.4, 0.4, 1.1, 0.55], [0.3, 1.2, 1.0, 0.45], [-0.8, 0.9, -1.2, 0.5], [1.2, 0.6, -1.3, 0.4]]) { P.sphere(x * s, y * s, z * s, r * s, 'adobe2', { seg: 5 }); P.solidCyl({ x: x * s, z: z * s, r: r * s * 0.9, y0: -0.3, y1: (y + r * 0.85) * s }); }
  });
}
function conos() {
  const P = new Plano();
  for (const [x, z] of [[-1.8, 0], [-0.6, 0.15], [0.6, -0.1], [1.8, 0.05]]) P.grupo(() => { P.cbox(x, -0.1, z, 0.44, 0.18, 0.44, 'negro', false); P.cyl(x, 0.08, z, 0.17, 0.62, 'naranja', { r2: 0.03, seg: 8 }); P.cyl(x, 0.28, z, 0.125, 0.14, 'blanco_puro', { r2: 0.095, seg: 8 }); P.solidCyl({ x, z, r: 0.2, y0: 0, y1: 0.66 }); });
  return P;
}
function excavadora() {
  const P = new Plano();
  P.grupo(() => { // orugas y cabina
    for (const s of [-1, 1]) { P.box(s * 0.85, 0, -2.0, s * 1.55, 0.85, 2.0, 'goma'); for (const z of [-1.5, -0.5, 0.5, 1.5]) P.tube([s * 1.5, 0.42, z], [s * 1.6, 0.42, z], 0.27, 'metal_osc', 8); }
    P.box(-0.85, 0.4, -1.2, 0.85, 0.95, 1.2, 'metal_osc'); P.box(-1.4, 0.95, -2.1, 1.4, 1.9, 1.3, 'chapa_nar'); P.box(-1.4, 1.9, -2.1, 1.4, 2.4, -0.9, 'chapa_nar');
    P.box(-1.35, 1.9, -0.4, 0.05, 3.2, 1.25, 'ventanal'); P.box(-1.42, 3.2, -0.5, 0.12, 3.32, 1.35, 'chapa_nar'); for (const [x, z] of [[-1.35, -0.4], [0.05, -0.4], [-1.35, 1.25], [0.05, 1.25]]) P.cbox(x, 1.9, z, 0.1, 1.32, 0.1, 'chapa_nar', false);
    P.cyl(0.9, 2.4, -1.6, 0.1, 0.7, 'negro', { seg: 6 });
  });
  P.grupo(() => { // brazo y balde
    P.tube([0.7, 1.7, 1.2], [0.7, 4.4, 3.4], 0.26, 'chapa_nar', 6); P.tube([0.7, 4.4, 3.4], [0.7, 2.0, 5.4], 0.2, 'chapa_nar', 6); P.tube([0.7, 2.2, 1.4], [0.7, 3.9, 2.4], 0.1, 'metal', 6);
    P.box(0.05, 0.1, 4.7, 1.35, 1.6, 5.9, 'metal_osc'); for (const x of [0.2, 0.55, 0.9, 1.25]) P.cbox(x, 0.1, 4.62, 0.14, 0.2, 0.2, 'metal', false);
    P.solid({ x0: 0.45, x1: 0.95, z0: 1.3, z1: 2.4, y0: 1.5, y1: 3.2 }); P.solid({ x0: 0.45, x1: 0.95, z0: 4.2, z1: 5.6, y0: 1.6, y1: 3.4 });
  });
  return P;
}
// ---------- Nieve ----------
function munecoNieve() {
  return pieza((P) => {
    P.sphere(0, 0.55, 0, 0.75, 'nieve', { seg: 10 }); P.sphere(0, 1.45, 0, 0.54, 'nieve', { seg: 10 }); P.sphere(0, 2.1, 0, 0.38, 'nieve', { seg: 10 });
    P.tube([0, 2.1, 0.32], [0, 2.06, 0.75], 0.06, 'naranja', 5); for (const s of [-1, 1]) { P.sphere(s * 0.14, 2.2, 0.33, 0.045, 'negro', { seg: 5 }); P.tube([s * 0.45, 1.6, 0], [s * 1.05, 2.0, 0.15], 0.035, 'madera_osc', 4); }
    for (const y of [1.3, 1.5, 1.7]) P.sphere(0, y, 0.53 - Math.abs(y - 1.45) * 0.25, 0.05, 'negro', { seg: 5 });
    P.cyl(0, 1.78, 0, 0.42, 0.14, 'rojo', { seg: 10 }); P.cyl(0, 2.4, 0, 0.44, 0.06, 'negro', { seg: 10 }); P.cyl(0, 2.45, 0, 0.28, 0.42, 'negro', { seg: 10 }); P.cyl(0, 2.47, 0, 0.29, 0.1, 'rojo', { seg: 10, open: true });
  }, [[-0.6, 0, -0.6, 0.6, 1.1, 0.6], [-0.42, 1.1, -0.42, 0.42, 2.6, 0.42]]);
}
function lenia({ L = 2.6 } = {}) {
  return pieza((P) => {
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6 - i; k++) { const z = -0.85 + i * 0.17 + k * 0.34, y = 0.17 + i * 0.29, d = ((k * 7 + i * 3) % 5) * 0.04; P.tube([-L / 2 + d, y, z], [L / 2 - d, y, z], 0.17, 'tronco', 7); P.tube([L / 2 - d, y, z], [L / 2 - d + 0.02, y, z], 0.14, 'madera2', 7); P.tube([-L / 2 + d - 0.02, y, z], [-L / 2 + d, y, z], 0.14, 'madera2', 7); }
    P.slope(-L / 2 - 0.1, -1.0, L / 2 + 0.1, 0.05, 1.15, 1.4, '+z', 0.12, 'nieve'); P.slope(-L / 2 - 0.1, 0.05, L / 2 + 0.1, 1.0, 1.15, 1.4, '-z', 0.12, 'nieve');
  }, [[-L / 2, 0, -1.0, L / 2, 0.6, 1.0], [-L / 2 - 0.1, 0.6, -0.85, L / 2 + 0.1, 1.36, 0.85]]);
}
function esquies() {
  return pieza((P) => {
    P.cbox(0, -0.3, 0, 2.6, 0.45, 0.3, 'madera_osc'); for (const x of [-1.2, 1.2]) P.cbox(x, -0.3, -0.05, 0.12, 1.7, 0.12, 'madera_osc', false); P.cbox(0, 1.25, -0.05, 2.6, 0.12, 0.12, 'madera_osc', false);
    ['rojo', 'azul', 'amarillo_seg', 'verde', 'lila'].forEach((m, k) => { const x = -0.95 + k * 0.47; for (const s of [-0.075, 0.075]) { P.tube([x + s, 0.1, 0.12], [x + s, 1.95, 0.03], 0.055, m, 4); P.tube([x + s, 1.95, 0.03], [x + s, 2.12, 0.1], 0.05, m, 4); } });
  }, [[-1.3, 0, -0.15, 1.3, 2.0, 0.2]]);
}
function trineo() {
  return pieza((P) => {
    for (const x of [-0.45, 0.45]) { P.tube([x, 0.08, -1.2], [x, 0.08, 1.1], 0.05, 'metal', 5); P.tube([x, 0.08, 1.1], [x, 0.5, 1.55], 0.05, 'metal', 5); for (const z of [-0.8, 0, 0.8]) P.cbox(x, 0.08, z, 0.07, 0.36, 0.07, 'rojo', false); }
    for (const x of [-0.42, -0.14, 0.14, 0.42]) P.cbox(x, 0.42, 0, 0.24, 0.07, 2.4, 'rojo', false); P.cbox(0, 0.49, -0.6, 0.8, 0.5, 0.9, 'madera2', false); P.cbox(0, 0.6, -0.6, 0.84, 0.08, 0.94, 'cuero', false);
  }, [[-0.55, 0, -1.2, 0.55, 0.49, 1.25], [-0.52, 0, 1.1, -0.38, 0.55, 1.62], [0.38, 0, 1.1, 0.52, 0.55, 1.62], [-0.42, 0.49, -1.07, 0.42, 0.99, -0.13]]);
}
// ---------- Observatorio ----------
function paneles() {
  return pieza((P) => {
    P.slope(-2.4, -1.3, 2.4, 1.3, 0.55, 1.9, '-z', 0.09, 'azul'); P.ramp(-2.4, 0, -1.3, 2.4, 1.9, 1.3, '-z', null, true, 0.55);
    for (const x of [-1.6, -0.8, 0, 0.8, 1.6]) P.slope(x - 0.025, -1.32, x + 0.025, 1.32, 0.57, 1.92, '-z', 0.09, 'blanco_puro');
    for (const x of [-2, 2]) { P.cbox(x, -0.3, -1.1, 0.12, 2.0, 0.12, 'metal_osc', false); P.cbox(x, -0.3, 1.1, 0.12, 0.85, 0.12, 'metal_osc', false); }
  });
}
function plato() {
  return pieza((P) => {
    P.cyl(0, -0.4, 0, 1.3, 0.7, 'hormigon', { seg: 10, solid: true }); P.cyl(0, 0.3, 0, 0.35, 2.4, 'blanco_puro', { seg: 8, solid: true });
    const d = [0, 0.62, 0.78], c = [0, 3.4, 0.4], p = (k) => c.map((v, i) => v + d[i] * k);
    [[0, 0.7], [0.25, 1.3], [0.5, 1.75], [0.75, 2.1]].forEach(([k, r]) => P.tube(p(k), p(k + 0.26), r, 'blanco_puro', 14));
    P.tube(p(1.01), p(1.03), 1.85, 'hormigon', 14); P.tube(p(1.0), p(2.4), 0.05, 'metal_osc', 5); P.tube(p(2.3), p(2.65), 0.2, 'rojo', 8);
    P.solid({ x0: -1.7, x1: 1.7, z0: -0.7, z1: 2.0, y0: 2.6, y1: 5.0 });
  });
}
function telescopio() {
  return pieza((P) => {
    P.cyl(0, 0, 0, 0.45, 0.12, 'metal_osc', { seg: 8 }); P.cyl(0, 0, 0, 0.07, 1.25, 'metal_osc', { seg: 6 });
    P.tube([0, 1.2, -0.45], [0, 1.6, 0.5], 0.15, 'blanco_puro', 8); P.tube([0, 1.58, 0.45], [0, 1.66, 0.66], 0.19, 'azul', 8); P.tube([0, 1.2, -0.45], [0, 1.13, -0.62], 0.07, 'negro', 6);
  }, [[-0.2, 0, -0.45, 0.2, 1.7, 0.6]]);
}
function planetas() {
  const P = new Plano();
  P.grupo(() => { P.cyl(0, -0.3, 0, 1.2, 0.75, 'piedra2', { seg: 12, solid: true }); P.cyl(0, 0.45, 0, 0.12, 3.6, 'dorado', { seg: 8, solid: true }); P.sphere(0, 4.4, 0, 0.75, 'luz', { seg: 12 });
    [[1.9, 3.6, 0.6, 0.28, 'oxido'], [2.7, 3.9, 2.5, 0.38, 'azul'], [3.4, 3.4, 4.3, 0.33, 'rojo'], [4.3, 3.8, 5.6, 0.6, 'durazno']].forEach(([R, y, a, r, m], i) => {
      const x = Math.cos(a) * R, z = Math.sin(a) * R; P.tube([0, y - 0.25, 0], [x, y - 0.25, z], 0.045, 'dorado', 5); P.tube([x, y - 0.27, z], [x, y, z], 0.045, 'dorado', 5); P.sphere(x, y + 0.1, z, r, m, { seg: 9 }); if (i === 3) P.cyl(x, y + 0.08, z, r * 1.75, 0.04, 'crema', { seg: 14 });
    }); });
  return P;
}
// ---------- Lugares raros entre pueblos ----------
function mateGigante() {
  const P = new Plano();
  P.grupo(() => { P.cyl(0, -1.5, 0, 5.2, 1.9, 'piedra2', { seg: 16, solid: true }); P.cyl(0, 0.1, 0, 5.22, 0.24, 'piedra', { seg: 16, open: true }); }, { fija: true });
  P.grupo(() => { // el mate: calabaza con virola
    [[0.4, 1.6, 2.7, 1.3], [1.7, 2.7, 3.1, 1.3], [3.0, 3.1, 2.9, 1.4], [4.4, 2.9, 2.2, 1.3], [5.7, 2.2, 1.95, 0.7]].forEach(([y, a, b, h]) => P.cyl(0, y, 0, a, h, 'cuero', { r2: b, seg: 14, solid: true }));
    P.cyl(0, 6.4, 0, 2.1, 0.6, 'metal', { seg: 14, solid: true }); P.cyl(0, 6.98, 0, 1.85, 0.12, 'hoja', { seg: 14 }); P.cyl(0, 3.6, 0, 3.14, 0.3, 'dorado', { seg: 14 });
  });
  P.grupo(() => { P.tube([0.6, 6.6, 0], [2.3, 10.2, 0], 0.18, 'metal', 8); P.tube([2.3, 10.2, 0], [3.3, 10.7, 0], 0.18, 'metal', 8); P.tube([3.2, 10.65, 0], [3.5, 10.8, 0], 0.24, 'dorado', 8); P.solid({ x0: 0.4, x1: 1.0, z0: -0.2, z1: 0.2, y0: 6.6, y1: 7.6 }); });
  // termo al lado, y escalera de cajones para subir
  P.grupo(() => { P.cyl(-4.0, 0.4, 2.0, 0.95, 4.2, 'verde', { seg: 12, solid: true }); P.cyl(-4.0, 4.6, 2.0, 0.95, 0.5, 'metal', { r2: 0.55, seg: 12, solid: true }); P.cyl(-4.0, 5.1, 2.0, 0.5, 0.6, 'negro', { seg: 10, solid: true }); });
  return P;
}
function avionCaido() {
  const P = new Plano();
  P.grupo(() => { // fuselaje clavado de trompa
    P.box(-0.9, -0.5, -3.2, 0.9, 1.7, 2.6, 'chapa_roja'); P.box(-0.7, -0.4, 2.6, 0.7, 1.4, 3.6, 'metal'); P.box(-0.92, 0.55, -3.22, 0.92, 0.85, 2.61, 'blanco_puro', false);
    P.box(-0.6, 1.7, -0.6, 0.6, 2.1, 0.7, 'ventanal'); P.box(-0.6, -0.2, -6.4, 0.6, 1.4, -3.2, 'chapa_roja');
    P.box(-0.08, 1.4, -6.5, 0.08, 3.2, -5.2, 'chapa_roja'); P.box(-0.1, 2.4, -6.52, 0.1, 2.8, -5.19, 'blanco_puro', false); P.box(-2.0, 1.1, -6.3, 2.0, 1.24, -5.3, 'chapa');
    P.tube([0, 0.5, 3.6], [0, 0.5, 4.0], 0.3, 'metal_osc', 8); P.cbox(0.7, 0.4, 3.9, 1.5, 0.2, 0.08, 'madera_osc', false); P.tube([0, 0.5, 3.9], [-0.7, 1.7, 3.95], 0.1, 'madera_osc', 4); P.solid({ x0: -0.8, x1: 1.45, z0: 3.6, z1: 4.05, y0: 0.1, y1: 1.8 });
  });
  P.grupo(() => { P.slope(0.9, -0.8, 5.2, 1.2, 0.2, 1.4, '-x', 0.18, 'chapa_roja'); P.ramp(0.9, -0.2, -0.8, 5.2, 1.4, 1.2, '-x', null, true, 0.2); P.slope(3.4, -0.82, 4.1, 1.22, 0.5, 0.72, '-x', 0.2, 'blanco_puro'); });
  P.grupo(() => { P.slope(-5.6, 3.4, -1.9, 5.3, 0.1, 0.55, '+x', 0.18, 'chapa_roja'); P.ramp(-5.6, -0.3, 3.4, -1.9, 0.55, 5.3, '+x', null, true, 0.1); }); // el ala que se soltó
  P.grupo(() => { P.cbox(-2.4, 0, -2.2, 1.0, 0.8, 1.0, 'madera2'); P.cbox(-2.4, 0.8, -2.2, 0.7, 0.5, 0.7, 'madera'); });
  P.grupo(() => { P.cbox(-3.4, 0, -0.9, 0.7, 0.6, 0.9, 'azul'); });
  return P;
}
function piedras({ r = 8, n = 9 } = {}) {
  const P = new Plano();
  for (let k = 0; k < n; k++) P.grupo(() => { const a = (k / n) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 3.2 + ((k * 5) % 4) * 0.35; P.cbox(x, -1.2, z, 1.3, h + 1.2, 1.1, 'roca'); P.cbox(x, h * 0.45, z, 0.5, 0.7, 1.13, 'luz_azul', false); }, { fija: true });
  P.grupo(() => { P.cyl(0, -1, 0, 1.9, 1.5, 'roca', { seg: 10, solid: true }); P.cyl(0, 0.5, 0, 1.3, 0.35, 'roca', { seg: 10, solid: true }); P.cyl(0, 0.85, 0, 0.7, 0.03, 'luz_azul', { seg: 10 }); }, { fija: true });
  return P;
}
function globo({ m = 'lona_roja', m2 = 'lona_amarilla' } = {}) {
  const P = new Plano();
  P.grupo(() => { // canasto con paredes de mimbre
    P.box(-1.0, 0, -1.0, 1.0, 0.15, 1.0, 'madera'); for (const [a, b, c, d] of [[-1, -1, 1, -0.88], [-1, 0.88, -0.4, 1], [0.4, 0.88, 1, 1], [-1, -0.88, -0.88, 0.88], [0.88, -0.88, 1, 0.88]]) P.box(a, 0.15, b, c, 1.1, d, 'heno');
    for (const [x, z] of [[-0.94, -0.94], [0.94, -0.94], [-0.94, 0.94], [0.94, 0.94]]) P.tube([x, 1.1, z], [x * 1.5, 4.4, z * 1.5], 0.04, 'madera_osc', 4);
    P.cyl(0, 3.4, 0, 0.25, 0.4, 'metal', { seg: 8 }); for (const s of [-1, 1]) P.tube([s * 0.2, 3.5, 0], [s * 1.2, 3.6, s * 1.2], 0.03, 'metal_osc', 4);
    [[4.3, 1.4, 2.9, 1.6, m], [5.9, 2.9, 4.0, 1.7, m2], [7.6, 4.0, 4.4, 1.6, m], [9.2, 4.4, 4.2, 1.5, m2], [10.7, 4.2, 3.2, 1.4, m], [12.1, 3.2, 1.2, 1.1, m2]].forEach(([y, a, b, h, c]) => P.cyl(0, y, 0, a, h, c, { r2: b, seg: 16 }));
    P.solidCyl({ x: 0, z: 0, r: 3.6, y0: 6.0, y1: 12.6 });
  });
  for (const [x, z] of [[-4, -3], [4, -3], [0, 4.6]]) P.grupo(() => { P.cbox(x * 0.42, -0.2, z * 0.42, 0.5, 0.65, 0.5, 'cuero'); P.cbox(x * 0.42, 0.45, z * 0.42, 0.16, 0.12, 0.16, 'madera2', false); });
  return P;
}

Object.assign(PLANOS, {
  guirnalda, mesitas, semaforo, expendedora, macetero, tendedero, huerta, juegos, pileta, parrilla, redes, carretel, nasas, montacargas, ancla,
  espantapajaros, fardo, girasoles, corral, carro, nopal, osamenta, pozo, arcoRoca, tazas, globos, carpaCirco, nenufares, troncoCaido, hongos, farolito,
  vias, escombros, conos, excavadora, munecoNieve, lenia, esquies, trineo, paneles, plato, telescopio, planetas, mateGigante, avionCaido, piedras, globo,
});
