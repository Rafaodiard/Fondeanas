// Efectos de Gran Tropezón: papelitos, polvo, golpes con estrellas, resortes, baldosas que se desarman, salpicaduras y
// fuegos artificiales. Usa el motor de partículas que comparten los tres juegos (/js/particulas.js) y los estilos de
// /js/estallidos.js. mundo.js lo crea y lo mueve (W.fx); main.js lo llama cuando pasa algo.
import { F, Particulas, estilo, mezcla, rgb } from '/js/particulas.js';
import { E as B } from '/js/estallidos.js';

const TAU = Math.PI * 2, rnd = (a = 1, b = 0) => b + (a - b) * Math.random();
const RGB = new Map(), K = (h) => { if (!RGB.has(h)) RGB.set(h, rgb(h)); return RGB.get(h); };
const PAPEL = ['#ffd23f', '#ff4d6d', '#38b6ff', '#7ed957', '#ffffff', '#b15cff'], COHETE = ['#ffb300', '#ff2f5c', '#1e8fff', '#3ecf3a', '#a63cff'], BLANCO = K('#ffffff'), ORO = K('#ffd23f'), CREMA = K('#fff6d0');
const NUBE = [F.humo, F.humo2];
const S = {
  nube: estilo({ forma: NUBE, tam: [0.3, 0.48], crece: [1.9, 2.7], vida: [0.35, 0.62], g: -0.5, roce: 4.2, alfa: 0.72, ero: 1, luz: 0.42, giro: [0, 1] }),
  pasito: estilo({ forma: NUBE, tam: [0.16, 0.28], crece: [1.8, 2.6], vida: [0.28, 0.46], g: -0.7, roce: 3, alfa: 0.5, ero: 1, luz: 0.35, giro: [0, 1] }),
  estrella: estilo({ forma: F.estrella5, tam: [0.32, 0.55], crece: 0.5, vida: [0.5, 0.95], g: 11, roce: 1, suma: 0.15, alfa: 1, luz: 0.15, giro: [3, 9] }),
  mareo: estilo({ forma: F.estrella5, tam: [0.42, 0.52], crece: 0.7, vida: [0.2, 0.28], suma: 0.05, luz: 0.1, giro: [2, 5] }),
  trozo: estilo({ forma: F.trozo, tam: [0.26, 0.5], crece: 0.7, vida: [0.5, 0.95], g: 15, roce: 0.6, luz: 0.6, giro: [4, 12] }),
  tabla: estilo({ forma: F.astilla, tam: [0.35, 0.7], crece: 0.85, vida: [0.7, 1.2], g: 13, roce: 0.8, luz: 0.5, giro: [4, 14] }),
  aire: estilo({ forma: F.haz, tam: [0.05, 0.09], crece: 1, vida: [0.18, 0.3], suma: 0.25, alfa: 0.55, modo: 'tramo', rot: 0 }),
  // de día una luz que suma no se ve contra el cielo: los fuegos artificiales son de color lleno
  fuego: estilo({ forma: F.punto, tam: [0.42, 0.68], crece: 0.35, vida: [0.9, 1.5], g: 3.2, roce: 1.7, suma: 0, alfa: 1, estira: 0.04 }),
  gota: estilo({ forma: F.gota, tam: [0.16, 0.34], crece: 0.6, vida: [0.6, 1.1], g: 15, roce: 0.4, alfa: 0.95, luz: 0.3, estira: 0.02, nucleo: 0.1 }),
};

export function crearEfectos(escena, calidad) {
  const P = new Particulas({ max: 1500, lado: calidad.nivel.efectos < 0.6 ? 64 : 96, orden: 5, sesgo: 0.3 });
  escena.add(P.obj);
  const T = (...a) => P.tirar(...a), cant = (n) => Math.max(1, Math.round(n * calidad.nivel.efectos));
  const veces = (tasa, dt) => { const n = Math.min(8, tasa * dt * calidad.nivel.efectos); return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); };
  let polvoC = K('#dfe6ee'), tema = null, tFuego = 0, camara = null;
  /** n que salen en abanico: f para los costados, arriba hacia arriba (m/s). */
  function abanico(e, x, y, z, n, f, arriba, colores, esc = 1, fin = null) { for (let i = cant(n); i > 0; i--) { const a = rnd(TAU), v = rnd(f, f * 0.3), c = K(colores[i % colores.length]); T(e, x, y, z, Math.cos(a) * v, rnd(arriba, arriba * 0.25), Math.sin(a) * v, c, fin ? K(fin) : c, esc); } }
  /** Nubecitas en ronda al ras del piso. */
  function ronda(x, y, z, n, v, esc, c = polvoC) { for (let i = cant(n), t = i; i > 0; i--) { const a = i / t * TAU + rnd(0.25, -0.25), q = v * rnd(1.15, 0.75); T(S.nube, x + Math.cos(a) * 0.3, y + 0.12, z + Math.sin(a) * 0.3, Math.cos(a) * q, rnd(0.8, 0.1), Math.sin(a) * q, BLANCO, c, esc); } }

  const fx = {
    get vivas() { return P.vivas; }, P,
    /** T: el tema del recorrido (temas.js). El polvo es blanco con un toque del color del piso. */
    tema(t) { tema = t; polvoC = mezcla(rgb(t.pal.piso), '#eef2f7', 0.72); },
    papelitos(x, y, z, n = 40, { abre = 5, sube = 9, colores = PAPEL, tam = 0.16 } = {}) { abanico(B.papel, x, y, z, n, abre * 1.4, sube * 1.25, colores, tam / 0.16); },
    polvo(x, y, z, f = 0.5) { ronda(x, y, z, 5 + f * 10, 2 + f * 4, 0.75 + f * 0.6); },
    salto(x, y, z) { ronda(x, y, z, 5, 1.8, 0.75); },
    /** Cayó al piso. f de 0 a 1. */
    aterriza(x, y, z, f) { if (f < 0.12) return; ronda(x, y, z, 5 + f * 13, 2 + f * 5, 0.75 + f * 0.7); if (f > 0.55) { T(B.ondaPiso, x, y + 0.08, z, 0, 1, 0, BLANCO, polvoC, 0.28 + f * 0.2); abanico(S.estrella, x, y + 0.2, z, 4, 3, 5, ['#ffe36b', '#ffffff'], 0.8); } },
    /** Un golpe: destello, anillo y estrellas que saltan. (dx, dz) = para dónde sale volando. */
    golpe(x, y, z, f = 0.6, dx = 0, dz = 0) {
      const k = 0.7 + f * 0.6;
      T(B.estrella, x, y, z, 0, 0, 0, BLANCO, ORO, 2.5 * k); T(B.destello, x, y, z, 0, 0, 0, CREMA, ORO, 1.6 * k, 0, 0.8); T(B.anillo, x, y, z, 0, 0, 0, BLANCO, K('#ff8a3c'), 0.5 * k);
      for (let i = cant(11 * k); i > 0; i--) { const a = rnd(TAU), v = rnd(7, 2.5); T(S.estrella, x, y, z, Math.cos(a) * v + dx * 5, rnd(8, 2), Math.sin(a) * v + dz * 5, i % 3 ? ORO : BLANCO, i % 3 ? K('#ff9a1f') : ORO, 1.1); }
      for (let i = cant(10 * k); i > 0; i--) { const a = rnd(TAU), v = rnd(11, 5); T(B.chispa, x, y, z, Math.cos(a) * v, rnd(7, -1), Math.sin(a) * v, BLANCO, ORO, 1.5); }
      abanico(S.nube, x, y - 0.3, z, 5, 3, 2, ['#ffffff'], 1.1);
    },
    /** Dos corredores se topan. */
    choca(x, y, z, f) { if (f < 0.15) return; T(B.anillo, x, y, z, 0, 0, 0, BLANCO, K('#9fdcff'), 0.18 + f * 0.2); abanico(S.estrella, x, y, z, 3 + f * 5, 4, 4, ['#ffffff', '#ffe36b'], 0.75); },
    /** Rebotó en algo de goma: anillo parado mirando para donde sale. */
    rebote(x, y, z, vx, vz) { const l = Math.hypot(vx, vz) || 1; T(B.ondaPiso, x - vx / l * 0.5, y, z - vz / l * 0.5, vx / l, 0.15, vz / l, BLANCO, K(tema?.pal.acento || '#ff5c8a'), 0.4); abanico(S.estrella, x, y, z, 7, 4.5, 5, [tema?.pal.acento || '#ffd23f', '#ffffff'], 0.95); T(B.destello, x, y, z, 0, 0, 0, BLANCO, K(tema?.pal.acento || '#ff5c8a'), 1.3, 0, 0.7); },
    /** Cama elástica: onda, y rayitas y estrellas que suben con el corredor. */
    trampolin(x, y, z) {
      const c = K(tema?.pal.acento2 || '#38b6ff');
      T(B.ondaPiso, x, y + 0.1, z, 0, 1, 0, BLANCO, c, 0.55); T(B.ondaPiso, x, y + 0.1, z, 0, 1, 0, c, c, 0.36, 0.09);
      for (let i = cant(14); i > 0; i--) { const a = rnd(TAU), r = rnd(1.1, 0.5), h = rnd(2.2, 1); T(S.aire, x + Math.cos(a) * r, y + rnd(1.4), z + Math.sin(a) * r, 0, h, 0, BLANCO, c, 1.2, rnd(0.18)); }
      for (let i = cant(9); i > 0; i--) { const a = rnd(TAU), v = rnd(2.2, 0.8); T(B.destellito, x, y + 0.3, z, Math.cos(a) * v, rnd(13, 7), Math.sin(a) * v, BLANCO, c, 1.2); }
    },
    aplasta(x, y, z) { ronda(x, y, z, 16, 7, 1.35); T(B.ondaPiso, x, y + 0.08, z, 0, 1, 0, BLANCO, polvoC, 0.45); abanico(S.estrella, x, y + 0.4, z, 10, 5, 7, ['#ffe36b', '#ffffff'], 1.1); },
    trepa(x, y, z) { abanico(S.pasito, x, y, z, 9, 2.8, 1.8, ['#ffffff'], 1.5); },
    /** Una baldosa pisada que se va a caer. */
    pisada(x, y, z, color) { for (let i = cant(7), t = i; i > 0; i--) { const a = i / t * TAU + rnd(0.4, -0.4), r = rnd(0.9, 0.5); T(S.trozo, x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a) * 1.4, rnd(2.4, 0.4), Math.sin(a) * 1.4, K(color), mezcla(rgb(color), '#2a2440', 0.25)); } },
    /** Puerta de mentira que se rompe. */
    puerta(x, y, z, colores) { T(B.destello, x, y, z, 0, 0, 0, CREMA, ORO, 2.6, 0, 0.7); abanico(S.tabla, x, y, z, 20, 7, 7, colores); abanico(S.nube, x, y - 0.6, z, 12, 5, 2.5, ['#ffffff'], 1.6); abanico(B.papel, x, y, z, 16, 6, 7, PAPEL, 1.2); },
    /** Cayó en lo que hay abajo (agua, caramelo). */
    salpica(x, y, z, color, f = 1) {
      const c = K(color), cl = mezcla(c, '#ffffff', 0.55);
      for (let i = cant(26 * f); i > 0; i--) { const a = rnd(TAU), v = rnd(4.5, 1) * f; T(S.gota, x, y + 0.1, z, Math.cos(a) * v, rnd(11, 4) * Math.sqrt(f), Math.sin(a) * v, cl, c, f); }
      for (const d of [0, 0.16, 0.34]) T(B.ondaAgua, x, y + 0.12, z, 0, 1, 0, cl, c, 1.7 * f, d);
      for (let i = cant(6 * f); i > 0; i--) { const a = rnd(TAU); T(B.espuma, x, y + 0.1, z, Math.cos(a) * 2, rnd(4, 1.5), Math.sin(a) * 2, cl, c, 1.4 * f); }
    },
    /** Vuelve a la carrera: columna de luz y anillo. */
    vuelve(x, y, z) { T(B.haz, x, y, z, 0, 7, 0, K('#bfefff'), K('#5cc8ff'), 1.8); T(B.ondaPiso, x, y + 0.08, z, 0, 1, 0, BLANCO, K('#5cc8ff'), 0.42); ronda(x, y, z, 8, 3.2, 1); for (let i = cant(12); i > 0; i--) { const a = rnd(TAU), r = rnd(0.9, 0.4); T(B.lucecita, x + Math.cos(a) * r, y + rnd(1.4), z + Math.sin(a) * r, 0, rnd(3.5, 1.2), 0, BLANCO, K('#5cc8ff'), 1.5); } },
    punto(x, y, z) { T(B.ondaPiso, x, y - 1.5, z, 0, 1, 0, BLANCO, K('#7ed957'), 0.6); fx.papelitos(x, y, z, 16); },
    /** Clasificó. mio: con destello y anillos. */
    llega(x, y, z, mio) { fx.papelitos(x, y, z, mio ? 100 : 26, mio ? { abre: 7, sube: 10 } : {}); if (mio) { T(B.anillo, x, y - 0.8, z, 0, 0, 0, BLANCO, ORO, 0.8); T(B.ondaPiso, x, y - 1.9, z, 0, 1, 0, CREMA, ORO, 0.9); abanico(B.destellito, x, y - 0.8, z, 22, 5, 9, ['#ffe36b', '#ffffff'], 1.7); } },
    fuego(x, y, z, color = COHETE[Math.floor(rnd(5))]) {
      const c = K(color), cl = mezcla(c, '#ffffff', 0.4); T(B.destello, x, y, z, 0, 0, 0, cl, c, 6);
      for (let i = cant(64); i > 0; i--) { const u = rnd(1, -1), a = rnd(TAU), h = Math.sqrt(1 - u * u), v = i % 3 ? rnd(14, 12) : rnd(8, 5); T(S.fuego, x, y, z, Math.cos(a) * h * v, u * v, Math.sin(a) * h * v, i % 3 ? c : cl, c); }
    },
    /** Mientras se festeja: fuegos artificiales al fondo de lo que mira la cámara. */
    fiesta(dt, lejos = 24, alto = 7) {
      if (!camara || (tFuego -= dt) > 0) return; tFuego = rnd(0.8, 0.3);
      const e = camara.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, ax = -e[8] / l, az = -e[10] / l, f = lejos * rnd(1.25, 0.85), d = rnd(lejos * 0.5, -lejos * 0.5);
      fx.fuego(camara.position.x + ax * f - az * d, camara.position.y + alto * rnd(1.4, 0.5), camara.position.z + az * f + ax * d);
    },
    /** Lo que deja cada corredor al moverse. v: Corredor. que: { piso, corre, resbala, mareado, propio } */
    corredor(v, dt, { piso, corre, resbala, mareado, propio }) {
      if (piso && corre) for (let n = veces(resbala ? 26 : 9, dt); n > 0; n--) T(resbala ? S.nube : S.pasito, v.x + rnd(0.3, -0.3), v.y + 0.1, v.z + rnd(0.3, -0.3), (v.vx || 0) * 0.15 + rnd(0.7, -0.7), rnd(1.1, 0.3), (v.vz || 0) * 0.15 + rnd(0.7, -0.7), BLANCO, polvoC, resbala ? 0.85 : 1);
      // estrellitas que giran sobre la cabeza
      if (mareado) for (let n = veces(24, dt); n > 0; n--) { const a = performance.now() * 0.007 + Math.floor(rnd(3)) * TAU / 3; T(S.mareo, v.x + Math.cos(a) * 0.55, v.y + 1.95, v.z + Math.sin(a) * 0.55, 0, 0, 0, ORO, K('#ff9a1f')); }
      // caída larga: rayitas de aire
      if (propio && !piso && v.vy < -11) for (let n = veces(Math.min(60, -v.vy * 2.6), dt); n > 0; n--) { const a = rnd(TAU), r = rnd(2.6, 0.9); T(S.aire, v.x + Math.cos(a) * r, v.y + rnd(1, -4), v.z + Math.sin(a) * r, 0, 2, 0, BLANCO); }
    },
    mover(dt, cam, alto) { camara = cam; P.update(dt, cam, alto, escena.fog); },
    vaciar() { P.vaciar(); tFuego = 0; },
  };
  return fx;
}
