// Catálogo de efectos sueltos de Fortnine: qué partículas tira cada cosa que pasa (un tiro, un impacto, una explosión, un
// escudo que se rompe…). El motor es particulas.js, los pedazos 3D son de escombros.js y efectos.js junta todo en `fx`.
//
// Cómo están armados, mirando cómo lo resuelven los juegos de verdad:
// - Por capas que arrancan con unas centésimas de diferencia: destello de 2 o 3 cuadros, onda, fuego que frena de golpe,
//   chispas que caen, humo que queda atrás y se deshace en jirones, y una marca en el piso.
// - La forma y el color dicen qué pasó: celeste con hexágonos y vidrios = escudo, amarillo con estrella = cabeza, verde con
//   cruces = vida; la madera tira astillas; el metal, chispas; la tierra, terrones y pasto.
// - Lo de uno nunca tapa la mira: el fogonazo dura 0,05 s y lo que queda pegado a la cámara se apaga (particulas.js).
import { F, estilo, rgb, mezcla, azar } from './particulas.js';

const TAU = Math.PI * 2;
const HUMO = [F.humo, F.humo2], FUEGO = [F.fuego, F.fuego2];

// ---------- Estilos ----------
export const E = {
  destello: estilo({ forma: F.brillo, crece: 1.5, vida: [0.06, 0.09], suma: 1, nucleo: 0.9 }),
  resplandor: estilo({ forma: F.brillo, crece: 1.15, vida: [0.18, 0.26], suma: 1, alfa: 0.55, nucleo: 0 }),
  luzPiso: estilo({ forma: F.brillo, crece: 1.2, vida: 0.32, suma: 1, alfa: 0.75, nucleo: 0.1, modo: 'plana' }),
  flor: estilo({ forma: F.flor, crece: 1.25, vida: [0.04, 0.06], suma: 0.75, nucleo: 0.6 }),
  boca: estilo({ forma: F.boca, crece: 0.8, vida: [0.04, 0.055], suma: 0.7, nucleo: 0.6, modo: 'tramo', rot: 0 }),
  estrella: estilo({ forma: F.estrella, crece: 0.4, vida: [0.12, 0.2], suma: 0.7, nucleo: 0.8, giro: [1, 3] }),
  chispa: estilo({ forma: F.chispa, tam: [0.035, 0.065], crece: 0.5, vida: [0.25, 0.6], g: 15, roce: 0.8, suma: 1, estira: 0.035, nucleo: 0.7 }),
  chispaLarga: estilo({ forma: F.chispa, tam: [0.1, 0.17], crece: 0.4, vida: [0.4, 0.9], g: 13, roce: 1.3, suma: 1, estira: 0.05, nucleo: 0.7 }),
  brasa: estilo({ forma: F.punto, tam: [0.05, 0.1], crece: 0.3, vida: [1, 2.2], g: -0.9, roce: 1.2, suma: 1, nucleo: 0.3 }),
  polvo: estilo({ forma: HUMO, tam: [0.3, 0.5], crece: [2.4, 3.4], vida: [0.5, 0.95], g: -0.25, roce: 3, alfa: 0.6, ero: 1, luz: 0.6, giro: [0, 0.8] }),
  polvito: estilo({ forma: HUMO, tam: [0.16, 0.34], crece: [2.4, 3.6], vida: [0.35, 0.75], g: -0.2, roce: 4, alfa: 0.42, ero: 0.95, luz: 0.35, giro: [0, 1] }),
  humito: estilo({ forma: HUMO, tam: [0.14, 0.24], crece: [3, 4.5], vida: [0.45, 0.85], g: -0.7, roce: 2.4, alfa: 0.3, ero: 0.9, luz: 0.4, giro: [0, 1] }),
  humo: estilo({ forma: HUMO, tam: [1.3, 2.1], crece: [2, 2.7], vida: [1.3, 2.5], g: -0.9, roce: 2.2, alfa: 0.88, ero: 1, luz: 0.95, giro: [0.1, 0.6] }),
  fuego: estilo({ forma: FUEGO, tam: [1.1, 1.7], crece: [1.7, 2.3], vida: [0.32, 0.62], g: -2, roce: 5, alfa: 1, suma: 0.12, ero: 1.05, luz: 0.3, nucleo: 0.35, giro: [0.3, 1.6] }),
  llama: estilo({ forma: FUEGO, tam: [0.22, 0.38], crece: 0.5, vida: [0.35, 0.65], g: -3, roce: 1.5, suma: 0.3, ero: 0.9, nucleo: 0.15, giro: [0.5, 2] }),
  anillo: estilo({ forma: F.anillo, crece: 5, vida: 0.28, suma: 0.5, alfa: 0.8, nucleo: 0.12 }),
  ondaPiso: estilo({ forma: F.anillo, crece: 7, vida: 0.38, suma: 0.45, alfa: 0.7, nucleo: 0.1, modo: 'plana' }),
  polvoPiso: estilo({ forma: F.corona, crece: 4, vida: [0.5, 0.7], alfa: 0.6, luz: 0.3, ero: 0.8, modo: 'plana' }),
  astilla: estilo({ forma: F.astilla, tam: [0.09, 0.2], crece: 0.8, vida: [0.45, 0.9], g: 14, roce: 0.8, luz: 0.5, giro: [6, 18] }),
  cascote: estilo({ forma: F.trozo, tam: [0.06, 0.15], crece: 0.8, vida: [0.45, 0.9], g: 15, roce: 0.6, luz: 0.7, giro: [5, 15] }),
  pasto: estilo({ forma: F.pasto, tam: [0.12, 0.24], crece: 0.8, vida: [0.5, 0.9], g: 9, roce: 1.8, luz: 0.5, giro: [3, 9] }),
  hoja: estilo({ forma: F.hoja, tam: [0.16, 0.3], crece: 0.9, vida: [1.2, 2.6], g: 3.2, roce: 2.2, luz: 0.55, giro: [1.5, 6] }),
  vidrio: estilo({ forma: F.esquirla, tam: [0.12, 0.3], crece: 0.5, vida: [0.45, 0.95], g: 11, roce: 1.4, suma: 0.55, alfa: 0.95, nucleo: 0.25, giro: [4, 14] }),
  hexa: estilo({ forma: F.hexa, crece: 1.45, vida: [0.18, 0.28], suma: 0.5, alfa: 0.95, nucleo: 0.12, rot: 0 }),
  gota: estilo({ forma: F.gota, tam: [0.09, 0.2], crece: 0.6, vida: [0.5, 0.95], g: 15, roce: 0.4, alfa: 0.9, luz: 0.3, estira: 0.02, nucleo: 0.1 }),
  espuma: estilo({ forma: HUMO, tam: [0.4, 0.8], crece: [1.7, 2.3], vida: [0.35, 0.65], g: 3, roce: 2.5, alfa: 0.7, ero: 1, luz: 0.25 }),
  ondaAgua: estilo({ forma: F.onda, tam: [0.7, 0.9], crece: [4, 5], vida: [0.9, 1.4], alfa: 0.55, modo: 'plana' }),
  cruz: estilo({ forma: F.mas, tam: [0.13, 0.24], crece: 0.7, vida: [0.7, 1.2], g: -0.6, roce: 1, suma: 0.25, nucleo: 0.15, rot: 0 }),
  hexaChico: estilo({ forma: F.hexa, tam: [0.14, 0.26], crece: 0.6, vida: [0.6, 1.1], g: -0.6, roce: 1, suma: 0.3, nucleo: 0.15, rot: 0 }),
  lucecita: estilo({ forma: F.punto, tam: [0.05, 0.1], crece: 0.2, vida: [0.5, 1], g: -0.8, roce: 1.2, suma: 1 }),
  destellito: estilo({ forma: F.estrella, tam: [0.14, 0.32], crece: 0.2, vida: [0.35, 0.75], g: 2, roce: 2, suma: 0.55, giro: [1, 4], nucleo: 0.4 }),
  dato: estilo({ forma: F.cuadro, tam: [0.08, 0.19], crece: 0.25, vida: [0.6, 1.35], g: -2.4, roce: 1.6, suma: 0.35, nucleo: 0.1, giro: [0, 3], rot: [-0.4, 0.4] }),
  haz: estilo({ forma: F.haz, crece: 0.15, vida: 0.5, suma: 0.45, alfa: 0.7, nucleo: 0.1, modo: 'tramo', rot: 0 }),
  estelaHumo: estilo({ forma: F.haz, tam: 0.03, crece: 5, vida: [0.5, 0.7], g: -0.1, alfa: 0.34, suma: 0.25, nucleo: 0, modo: 'tramo', rot: 0 }),
  viento: estilo({ forma: F.raya, tam: [0.04, 0.07], crece: 1, vida: [0.22, 0.4], suma: 0.6, alfa: 0.5, estira: 0.16, nucleo: 0 }),
  papel: estilo({ forma: F.papel, tam: [0.17, 0.3], crece: 0.9, vida: [2, 3.6], g: 3.4, roce: 1.9, luz: 0.4, giro: [3, 11] }),
  rayo: estilo({ forma: F.haz, estira: 1, crece: 0.55, vida: [0.14, 0.2], suma: 1, nucleo: 0.9, modo: 'tramo', rot: 0 }),
  electrico: estilo({ forma: F.electrico, tam: [0.4, 0.9], crece: 1.1, vida: [0.07, 0.14], suma: 1, nucleo: 0.9 }),
  // marcas en el piso y las paredes (otro sistema, que se dibuja antes que lo demás)
  quemado: estilo({ forma: F.quemado, vida: [16, 20], alfa: 0.8, luz: 0.6, modo: 'plana' }),
  agujero: estilo({ forma: F.agujero, tam: [0.17, 0.25], vida: [10, 14], alfa: 0.9, luz: 1, modo: 'plana' }),
  agujeroCaliente: estilo({ forma: F.brillo, tam: 0.12, crece: 0.5, vida: 0.7, suma: 1, modo: 'plana' }),
};

const FOGONAZO = { escopeta: 1.6, tactica: 1.45, francotirador: 1.55, revolver: 1.3, pistola: 0.85, subfusil: 0.9, lanzacohetes: 1.7 }; // tamaño
const VAINA = { escopeta: [[0.036, 0.036, 0.09], '#c22f2a'], tactica: [[0.036, 0.036, 0.09], '#c22f2a'], francotirador: [[0.026, 0.026, 0.12], '#d9a43a'], revolver: null, lanzacohetes: null };
const BRONCE = [[0.02, 0.02, 0.062], '#e0ab3f'];
const CAE = { Arena: '#e3cf9c', Nieve: '#f4f9ff', Piedra: '#b9b2a6', Madera: '#c9ab80', Metal: '#b8c0c8', Agua: '#e8f6ff' }; // color de lo que se levanta del piso

/**
 * P: partículas; M: marcas (otro Particulas); trozos: escombros.js; suelo(x, z, y): altura del piso; superficie(x, y, z):
 * 'Pasto', 'Arena'…; cant(n): cuántas van según la calidad; pocos(): efectos reducidos; sacudir(f).
 */
export function crearEstallidos({ P, M, trozos, camera, suelo, superficie, cant, pocos, sacudir }) {
  const T = (...a) => P.tirar(...a);
  const lejos = (at, d) => at.distanceTo(camera.position) > d;
  // dirección al azar en media esfera alrededor de (nx, ny, nz), con cuánto se abre (0 recto, 1 media esfera)
  const D = [0, 0, 0];
  function cono(nx, ny, nz, abre) {
    let x = azar(-1, 1), y = azar(-1, 1), z = azar(-1, 1); const l = Math.hypot(x, y, z) || 1;
    x = nx + x / l * abre; y = ny + y / l * abre; z = nz + z / l * abre; const m = Math.hypot(x, y, z) || 1;
    D[0] = x / m; D[1] = y / m; D[2] = z / m; return D;
  }
  const normalPiso = (x, z, y) => { const e = 0.7, dx = suelo(x + e, z, y) - suelo(x - e, z, y), dz = suelo(x, z + e, y) - suelo(x, z - e, y); return Math.abs(dx) > 1.6 || Math.abs(dz) > 1.6 ? [0, 1, 0] : [-dx, 2 * e, -dz]; };
  const terreno = (s) => rgb(s === 'Pasto' ? '#c4b288' : CAE[s] || '#cbbd9f'); // color del polvo: el del pasto es tierra seca

  const fx = {
    // ---------- Tiros ----------
    // fogonazo en la boca del arma: flor de frente, lengua hacia adelante, chispas, humito y la vaina que salta
    fogonazo(at, dir, arma) {
      const g = FOGONAZO[arma] || 1, claro = rgb('#fff0b8'), naranja = rgb('#ff9b3d');
      T(E.flor, at.x + dir.x * 0.06, at.y + dir.y * 0.06, at.z + dir.z * 0.06, 0, 0, 0, claro, naranja, 0.5 * g);
      T(E.destello, at.x, at.y, at.z, 0, 0, 0, naranja, naranja, 0.75 * g, 0, 0.55);
      const l = azar(0.55, 0.85) * g;
      T(E.boca, at.x, at.y, at.z, dir.x * l, dir.y * l, dir.z * l, claro, naranja, 0.3 * g);
      if (lejos(at, 60)) return;
      for (let i = cant(arma === 'escopeta' || arma === 'tactica' ? 8 : 4); i > 0; i--) { const [x, y, z] = cono(dir.x, dir.y, dir.z, 0.3), f = azar(7, 16); T(E.chispa, at.x, at.y, at.z, x * f, y * f, z * f, claro, naranja, 0.8); }
      if (pocos()) return;
      for (let i = arma === 'lanzacohetes' ? 6 : g > 1.2 ? 3 : 1; i > 0; i--) T(E.humito, at.x + dir.x * 0.2, at.y + dir.y * 0.2, at.z + dir.z * 0.2, dir.x * azar(0.6, 2) + azar(-0.3, 0.3), dir.y + azar(0.2, 0.7), dir.z * azar(0.6, 2) + azar(-0.3, 0.3), rgb('#e4e0da'), rgb('#b9b5ae'), g);
      const v = VAINA[arma] === undefined ? BRONCE : VAINA[arma];
      if (v && !lejos(at, 22)) {
        // sale para la derecha del que tira, un poco hacia atrás
        const h = Math.hypot(dir.x, dir.z) || 1, rx = -dir.z / h, rz = dir.x / h, k = azar(1.6, 2.6);
        trozos.tirar(at.x - dir.x * 0.4, at.y - dir.y * 0.4 + 0.03, at.z - dir.z * 0.4, rx * k - dir.x * 0.4, azar(2, 3), rz * k - dir.z * 0.4, v[0], v[1], 1.6, undefined, 0.45);
      }
    },
    // humo finito que queda un momento por donde pasó una bala pesada
    estelaHumo(a, b) { T(E.estelaHumo, a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, rgb('#ffffff'), rgb('#dfe6ee')); },
    // impacto de bala: según de qué es lo que golpeó. marca = queda el agujero (paredes y piso quietos)
    impacto(at, n, color = '#bdb3a2', clase = 'piedra', marca = false) {
      const nx = n ? n.x : 0, ny = n ? n.y : 1, nz = n ? n.z : 0, c = rgb(color), oscuro = mezcla(c, '#2a2420', 0.35), claro = mezcla(c, '#ffffff', 0.45);
      const x = at.x + nx * 0.04, y = at.y + ny * 0.04, z = at.z + nz * 0.04, tierra = clase === 'Pasto' || clase === 'Arena' || clase === 'Nieve';
      if (clase === 'Agua') { fx.salpicar(at, 0.45); return; }
      const de = (e, k, f0, f1, abre, a, b, esc = 1) => { for (let i = cant(k); i > 0; i--) { const [dx, dy, dz] = cono(nx, ny, nz, abre), f = azar(f0, f1); T(e, x, y, z, dx * f, dy * f + 0.6, dz * f, a, b, esc); } };
      if (clase === 'metal') {
        T(E.estrella, x, y, z, 0, 0, 0, rgb('#fff6da'), rgb('#ffcf6b'), azar(0.55, 0.8));
        de(E.chispa, 9, 4, 12, 0.85, rgb('#fff3c4'), rgb('#ff8f2e'));
        de(E.humito, 1, 0.4, 1, 0.4, claro, c, 0.8);
      } else {
        T(E.destello, x, y, z, 0, 0, 0, rgb('#fff0cc'), rgb('#ffd9a0'), 0.32, 0, 0.8);
        if (!tierra) de(E.chispa, clase === 'madera' ? 1 : 3, 3, 8, 0.8, rgb('#ffe7a0'), rgb('#ff9a3c'), 0.8);
        de(clase === 'madera' ? E.astilla : clase === 'Pasto' ? E.pasto : E.cascote, tierra ? 4 : 5, 2, 5.5, 0.75, clase === 'Pasto' ? rgb('#7fb04e') : claro, clase === 'Pasto' ? rgb('#5d8a3a') : oscuro);
        if (tierra) { for (let i = cant(2); i > 0; i--) T(E.polvo, x, y, z, nx + azar(-0.4, 0.4), ny * azar(1.5, 3.2), nz + azar(-0.4, 0.4), claro, c, 0.9); }
        de(E.polvito, 4, 0.8, 3.6, 0.6, claro, c);
      }
      if (marca && n && !tierra && !lejos(at, 60)) {
        M.tirar(E.agujero, at.x + nx * 0.012, at.y + ny * 0.012, at.z + nz * 0.012, nx, ny, nz, claro, claro);
        T(E.agujeroCaliente, at.x + nx * 0.02, at.y + ny * 0.02, at.z + nz * 0.02, nx, ny, nz, rgb('#ffb04a'), rgb('#c2300a'));
      }
    },
    // bala que le pega a un jugador: celeste con hexágono (escudo), estrella amarilla (cabeza) o blanco (vida)
    golpeJugador(at, escudo, cabeza, roto) {
      if (roto) { fx.escudoRoto(at); return; }
      const c = rgb(escudo ? '#58bfff' : cabeza ? '#ffd23f' : '#ffffff'), b = rgb('#ffffff'), fin = rgb(escudo ? '#1f7fe8' : cabeza ? '#ff9a1f' : '#ff6a5a');
      T(E.destello, at.x, at.y, at.z, 0, 0, 0, c, c, cabeza ? 0.9 : 0.6, 0, 0.8);
      if (escudo) {
        T(E.hexa, at.x, at.y, at.z, 0, 0, 0, c, fin, 0.55);
        for (let i = cant(6); i > 0; i--) { const [x, y, z] = cono(0, 0.3, 0, 1), f = azar(2, 5); T(E.vidrio, at.x, at.y, at.z, x * f, y * f + 1, z * f, rgb('#a9e2ff'), fin, 0.6); }
      } else if (cabeza) { T(E.estrella, at.x, at.y, at.z, 0, 0, 0, rgb('#fff3b8'), c, 2.2); T(E.anillo, at.x, at.y, at.z, 0, 0, 0, c, fin, 0.25); }
      else T(E.estrella, at.x, at.y, at.z, 0, 0, 0, b, c, 0.8);
      for (let i = cant(cabeza ? 12 : 7); i > 0; i--) { const [x, y, z] = cono(0, 0.35, 0, 1), f = azar(3, 8); T(E.chispa, at.x, at.y, at.z, x * f, y * f, z * f, b, c, 1.1); }
    },
    // el escudo se rompió: el hexágono se abre, onda y vidrios celestes que caen
    escudoRoto(at) {
      const c = rgb('#6fcbff'), azul = rgb('#1c78ea'), b = rgb('#e6f7ff');
      T(E.resplandor, at.x, at.y, at.z, 0, 0, 0, c, azul, 2.6);
      T(E.hexa, at.x, at.y, at.z, 0, 0, 0, b, azul, 1.5);
      T(E.hexa, at.x, at.y, at.z, 0, 0, 0, c, azul, 2.1, 0.05, 0.6);
      T(E.anillo, at.x, at.y, at.z, 0, 0, 0, b, azul, 0.6);
      for (let i = cant(26); i > 0; i--) { const [x, y, z] = cono(0, 0.25, 0, 1), f = azar(3, 8.5), r = azar(0.2, 0.55); T(E.vidrio, at.x + x * r, at.y + y * r * 1.6, at.z + z * r, x * f, y * f + 1.5, z * f, Math.random() < 0.35 ? b : c, azul, 1.15); }
      for (let i = cant(10); i > 0; i--) { const [x, y, z] = cono(0, 0.2, 0, 1), f = azar(6, 13); T(E.chispa, at.x, at.y, at.z, x * f, y * f, z * f, b, c, 1.3); }
    },

    // ---------- Pico ----------
    // chispas de un golpe
    chispas(at, color = '#ffe9a8', n = 6) {
      const c = rgb(color), ch = rgb('#fff1c2');
      for (let i = cant(n); i > 0; i--) { const [x, y, z] = cono(0, 0.6, 0, 1), f = azar(2.5, 7); T(E.chispa, at.x, at.y, at.z, x * f, y * f, z * f, ch, c, 1.1); }
      T(E.polvo, at.x, at.y, at.z, azar(-0.6, 0.6), azar(0.3, 1), azar(-0.6, 0.6), mezcla(c, '#ffffff', 0.3), c, 0.7);
    },
    // golpe de pico contra algo: astillas, cascotes o chispas según el material, y un golpe que se nota
    pico(at, n, color, clase) {
      const nx = n ? n.x : 0, ny = n ? n.y : 0.5, nz = n ? n.z : 0, c = rgb(color), claro = mezcla(c, '#ffffff', 0.4), oscuro = mezcla(c, '#2a2420', 0.3);
      const x = at.x + nx * 0.05, y = at.y + ny * 0.05, z = at.z + nz * 0.05;
      T(E.estrella, x, y, z, 0, 0, 0, rgb('#ffffff'), rgb('#ffe9b0'), clase === 'metal' ? 0.95 : 0.6);
      if (clase === 'metal') for (let i = cant(14); i > 0; i--) { const [dx, dy, dz] = cono(nx, ny, nz, 0.95), f = azar(4, 11); T(E.chispa, x, y, z, dx * f, dy * f + 1, dz * f, rgb('#fff3c4'), rgb('#ff8f2e'), 1.2); }
      else for (let i = cant(9); i > 0; i--) { const [dx, dy, dz] = cono(nx, ny, nz, 0.85), f = azar(2.5, 6); T(clase === 'madera' ? E.astilla : E.cascote, x, y, z, dx * f, dy * f + 1.4, dz * f, claro, oscuro, 1.25); }
      for (let i = cant(3); i > 0; i--) { const [dx, dy, dz] = cono(nx, ny, nz, 0.6), f = azar(0.6, 2); T(E.polvo, x, y, z, dx * f, dy * f + 0.3, dz * f, claro, c, 0.95); }
    },
    // punto débil: estrella celeste, anillo y rayitos
    critico(at, n) {
      const c = rgb('#7fe3ff'), b = rgb('#ffffff'), x = at.x + n.x * 0.1, y = at.y + n.y * 0.1, z = at.z + n.z * 0.1;
      T(E.estrella, x, y, z, 0, 0, 0, b, c, 1.9);
      T(E.anillo, x, y, z, 0, 0, 0, c, c, 0.3);
      for (let i = cant(3); i > 0; i--) T(E.electrico, x + azar(-0.2, 0.2), y + azar(-0.2, 0.2), z + azar(-0.2, 0.2), 0, 0, 0, b, c, 1, azar(0, 0.08));
      for (let i = cant(16); i > 0; i--) { const [dx, dy, dz] = cono(n.x, n.y + 0.2, n.z, 0.9), f = azar(4, 11); T(E.chispa, x, y, z, dx * f, dy * f, dz * f, b, c, 1.4); }
    },
    // un árbol que recibe un golpe (caen unas hojas) o que se cae (nube de hojas, astillas y polvo)
    arbol(r, roto) {
      const verde = rgb('#6cbf45'), v2 = rgb('#3f8f35'), alto = (r.s || 1) * 4;
      for (let i = cant(roto ? 34 : 5); i > 0; i--) {
        const a = azar(0, TAU), d = azar(0.4, 2.2) * (r.s || 1), v = roto ? azar(0.8, 3.5) : azar(0, 0.6);
        T(E.hoja, r.x + Math.cos(a) * d, r.y + alto * azar(0.65, 1.35), r.z + Math.sin(a) * d, Math.cos(a) * v, roto ? azar(0, 3) : 0, Math.sin(a) * v, Math.random() < 0.5 ? verde : v2, v2, roto ? 1.25 : 1);
      }
      if (!roto) return;
      trozos.romper([r.x - 0.4, r.y, r.z - 0.4, r.x + 0.4, r.y + alto * 0.8, r.z + 0.4], '#8a6138', 'madera', cant(12));
      for (let i = cant(9); i > 0; i--) { const a = azar(0, TAU); T(E.polvo, r.x, r.y + azar(0.1, 1.4), r.z, Math.cos(a) * azar(1, 3), azar(0.3, 1), Math.sin(a) * azar(1, 3), rgb('#e0d2b4'), rgb('#b59d76'), 2.1); }
    },
    roca(r) {
      const s = (r.s || 1) * 1.1;
      trozos.romper([r.x - s, r.y, r.z - s, r.x + s, r.y + s * 1.3, r.z + s], '#9a978f', 'piedra', cant(14));
      for (let i = cant(11); i > 0; i--) { const a = azar(0, TAU); T(E.polvo, r.x + Math.cos(a) * s * 0.5, r.y + azar(0.1, s), r.z + Math.sin(a) * s * 0.5, Math.cos(a) * azar(1, 3), azar(0.3, 1.2), Math.sin(a) * azar(1, 3), rgb('#e3e0d8'), rgb('#a9a59b'), 2.4); }
    },

    // ---------- Explosiones ----------
    explosion(at, color = '#ff9a3c', escala = 1) {
      const e = escala, { x, y, z } = at, cf = rgb(color), amarillo = rgb('#ffe58a'), rojo = rgb('#c22a08'), blanco = rgb('#fff8e2');
      const piso = suelo(x, z, y + 1), cerca = y - piso < 3.2 * e, lej = lejos(at, 140);
      const s = superficie(x, piso, z), tierra = terreno(s), agua = s === 'Agua' && cerca;
      // el humo va primero: queda atrás del fuego
      for (let i = cant(lej ? 6 : 11); i > 0; i--) {
        const [dx, dy, dz] = cono(0, 0.45, 0, 1), f = azar(3, 8) * e, k = Math.random();
        T(E.humo, x + dx * 0.5 * e, y + dy * 0.5 * e, z + dz * 0.5 * e, dx * f, dy * f + 1.4, dz * f, k < 0.6 ? rgb('#4a413b') : rgb('#6b615a'), k < 0.5 ? rgb('#8f867d') : rgb('#b3aaa0'), e, 0.04 + Math.random() * 0.05);
      }
      // onda contra el piso, luz y polvo que corre
      if (cerca) {
        const n = normalPiso(x, z, piso + 0.6);
        T(E.luzPiso, x, piso + 0.12, z, n[0], n[1], n[2], cf, rojo, 11 * e);
        T(E.ondaPiso, x, piso + 0.15, z, n[0], n[1], n[2], blanco, cf, 1.5 * e, 0.02);
        if (!lej) {
          for (let i = cant(14), t = i; i > 0; i--) { const a = i / t * TAU + azar(-0.2, 0.2), f = azar(9, 13) * e; T(E.polvo, x + Math.cos(a) * 0.7 * e, piso + 0.25, z + Math.sin(a) * 0.7 * e, Math.cos(a) * f, azar(0.2, 1), Math.sin(a) * f, mezcla(tierra, '#ffffff', 0.25), tierra, 2.4 * e, 0.03); }
          if (agua) fx.salpicar({ x, y: piso, z }, 2.2 * e);
          else M.tirar(E.quemado, x, piso + 0.04, z, n[0], n[1], n[2], rgb('#1d1815'), rgb('#2c2622'), azar(4.6, 5.6) * e);
        }
      }
      // fuego que sale rápido y frena, con el centro más claro
      for (let i = cant(lej ? 8 : 15); i > 0; i--) {
        const [dx, dy, dz] = cono(0, 0.35, 0, 1), f = azar(5, 15) * e;
        T(E.fuego, x + dx * 0.4 * e, y + dy * 0.4 * e, z + dz * 0.4 * e, dx * f, dy * f + 1, dz * f, i % 3 ? rgb('#ffc53d') : amarillo, i % 2 ? rgb('#ea4d10') : rgb('#ff8c22'), e * 1.15, Math.random() * 0.045);
      }
      // destello de 2 o 3 cuadros, encima de todo
      T(E.destello, x, y, z, 0, 0, 0, blanco, cf, 8 * e);
      T(E.estrella, x, y, z, 0, 0, 0, blanco, amarillo, 9 * e);
      T(E.anillo, x, y, z, 0, 0, 0, blanco, cf, 1.8 * e, 0.02, 0.75);
      for (let i = cant(lej ? 6 : 22); i > 0; i--) { const [dx, dy, dz] = cono(0, 0.6, 0, 1), f = azar(9, 24) * e; T(E.chispaLarga, x, y, z, dx * f, dy * f, dz * f, blanco, cf, e, 0.02); }
      if (!lej) {
        for (let i = cant(10); i > 0; i--) { const [dx, dy, dz] = cono(0, 0.8, 0, 1), f = azar(2, 6) * e; T(E.brasa, x + dx, y + dy + 0.3, z + dz, dx * f, dy * f + 1, dz * f, amarillo, rojo, 1.2, 0.15); }
        if (cerca && !agua) for (let i = cant(9); i > 0; i--) { const [dx, dy, dz] = cono(0, 1, 0, 0.8), f = azar(5, 12) * e; trozos.tirar(x, piso + 0.2, z, dx * f, dy * f, dz * f, [azar(0.1, 0.3), azar(0.08, 0.2), azar(0.1, 0.3)], i % 2 ? '#3b332d' : s === 'Pasto' ? '#6b5236' : '#8d8478', azar(1, 1.8), piso); }
      }
      const d = at.distanceTo(camera.position);
      if (d < 45 * e) sacudir((1 - d / (45 * e)) * 0.9 * e);
    },
    // granada de impulso: aire que se abre en anillos, brillo celeste y rayitos (sin fuego ni humo)
    impulso(at, color = '#4fd8ff', radio = 5) {
      const c = rgb(color), claro = rgb('#d8f6ff'), azul = rgb('#1f7fe8'), { x, y, z } = at, piso = suelo(x, z, y + 1);
      T(E.destello, x, y, z, 0, 0, 0, claro, c, radio);
      T(E.estrella, x, y, z, 0, 0, 0, claro, c, radio * 1.1);
      for (const [d, k] of [[0, 0.36], [0.07, 0.28], [0.14, 0.2]]) T(E.anillo, x, y, z, 0, 0, 0, claro, c, radio * k, d, 1 - d * 3);
      if (y - piso < 2.5) T(E.ondaPiso, x, piso + 0.12, z, 0, 1, 0, claro, azul, radio * 0.42);
      for (let i = cant(30); i > 0; i--) { const [dx, dy, dz] = cono(0, 0.35, 0, 1), f = azar(12, 24); T(E.chispaLarga, x, y, z, dx * f, dy * f, dz * f, claro, c, 0.9); }
      for (let i = cant(5); i > 0; i--) { const [dx, dy, dz] = cono(0, 0.4, 0, 1), f = azar(0.6, 2); T(E.electrico, x + dx * f, y + dy * f, z + dz * f, 0, 0, 0, claro, c, 2, azar(0, 0.12)); }
      for (let i = cant(12), t = i; i > 0; i--) { const a = i / t * TAU; T(E.polvo, x + Math.cos(a), piso + 0.3, z + Math.sin(a), Math.cos(a) * 13, azar(0.2, 1), Math.sin(a) * 13, rgb('#f2fbff'), rgb('#bfe6f7'), 1.7); }
      const d = at.distanceTo(camera.position);
      if (d < 30) sacudir((1 - d / 30) * 0.5);
    },
    // cohete en vuelo: fuego atrás y humo parejo entre donde estaba (antes) y donde está
    humoCohete(at, dt, antes = at) {
      const l = Math.hypot(at.x - antes.x, at.y - antes.y, at.z - antes.z), n = Math.min(12, Math.max(1, Math.round(l / (pocos() ? 1 : 0.4))));
      for (let i = 0; i < n; i++) {
        const k = (i + Math.random()) / n, x = antes.x + (at.x - antes.x) * k, y = antes.y + (at.y - antes.y) * k, z = antes.z + (at.z - antes.z) * k;
        T(E.polvo, x, y, z, azar(-0.4, 0.4), azar(0.1, 0.7), azar(-0.4, 0.4), rgb('#f4efe8'), rgb('#a5a09a'), 1.5);
        if (i % 2 === 0) T(E.llama, x, y, z, azar(-0.3, 0.3), 0, azar(-0.3, 0.3), rgb('#ffe08a'), rgb('#ff5a1a'), 1.1);
      }
      T(E.destello, at.x, at.y, at.z, 0, 0, 0, rgb('#ffcf7a'), rgb('#ff9a3c'), 1.1, 0, 0.9);
    },

    // ---------- Construir y romper ----------
    construir(centro, color, ancho = 4) {
      const c = rgb(color), polvo = mezcla(c, '#efe6d6', 0.65), { x, y, z } = centro, r = ancho / 2;
      for (let i = cant(12); i > 0; i--) {
        // en el borde del cuadrado de la pieza, para afuera
        const lado = i & 3, u = azar(-1, 1), px = lado < 2 ? (lado ? 1 : -1) : u, pz = lado < 2 ? u : lado === 2 ? 1 : -1;
        T(E.polvo, x + px * r, y + 0.15, z + pz * r, px * azar(0.6, 1.8), azar(0.2, 0.8), pz * azar(0.6, 1.8), mezcla(polvo, '#ffffff', 0.3), polvo, 1.05);
      }
      for (let i = cant(7); i > 0; i--) T(E.destellito, x + azar(-r, r) * 0.95, y + azar(0.2, ancho * 0.9), z + azar(-r, r) * 0.95, 0, azar(0.3, 1), 0, rgb('#ffffff'), c, 0.9, azar(0, 0.12));
    },
    // algo que se rompe (construcción o pieza del mapa): pedazos 3D, astillas y una nube de polvo
    romper(caja, color, clase = 'piedra') {
      const [x0, y0, z0, x1, y1, z1] = caja, c = rgb(color), claro = mezcla(c, '#ffffff', 0.5), polvo = mezcla(c, '#d8cfbf', 0.6);
      const vol = Math.max(0.3, (x1 - x0) * (y1 - y0) * (z1 - z0)), esc = Math.min(1.6, 0.7 + vol / 40);
      trozos.romper(caja, color, clase, cant(Math.max(4, Math.min(20, Math.round(4 + vol * 0.35)))));
      const e = clase === 'madera' ? E.astilla : clase === 'metal' ? E.chispa : E.cascote;
      for (let i = cant(Math.min(20, 6 + Math.round(vol / 2))); i > 0; i--) T(e, azar(x0, x1), azar(y0, y1), azar(z0, z1), azar(-4, 4), azar(0, 5), azar(-4, 4), clase === 'metal' ? rgb('#fff3c4') : claro, clase === 'metal' ? rgb('#ff8f2e') : c, 1.5);
      for (let i = cant(Math.min(12, 3 + Math.round(vol / 5))); i > 0; i--) T(E.polvo, azar(x0, x1), azar(y0, y1), azar(z0, z1), azar(-1.4, 1.4), azar(-0.2, 1), azar(-1.4, 1.4), mezcla(polvo, '#ffffff', 0.35), polvo, 2.3 * esc, Math.random() * 0.06);
      M.borrar((x, y, z) => x > x0 - 0.15 && x < x1 + 0.15 && y > y0 - 0.15 && y < y1 + 0.15 && z > z0 - 0.15 && z < z1 + 0.15); // los agujeros se van con la pared
    },

    // ---------- Loot ----------
    // juntar loot: destello, anillo y estrellitas del color del objeto (más si es épico o legendario)
    recoger(at, color, rareza = 0) {
      const c = rgb(color), b = rgb('#ffffff'), k = 1 + rareza * 0.12;
      T(E.destello, at.x, at.y + 0.35, at.z, 0, 0, 0, c, c, 1.1 * k);
      T(E.anillo, at.x, at.y + 0.35, at.z, 0, 0, 0, b, c, 0.3 * k);
      for (let i = cant(8 + rareza * 3); i > 0; i--) { const a = azar(0, TAU), v = azar(0.8, 2.4) * k; T(E.destellito, at.x, at.y + 0.3, at.z, Math.cos(a) * v, azar(1.5, 4) * k, Math.sin(a) * v, i % 3 ? c : b, c, 0.85); }
    },
    // cofre que se abre: columna dorada, estrellas y papelitos de luz
    cofre(at) {
      const oro = rgb('#ffc53d'), b = rgb('#fff6d0'), n = rgb('#ff8f1f'), { x, y, z } = at;
      T(E.destello, x, y + 0.7, z, 0, 0, 0, b, oro, 3);
      T(E.haz, x, y + 0.3, z, 0, 5.5, 0, oro, n, 1.7);
      T(E.anillo, x, y + 0.6, z, 0, 0, 0, b, oro, 0.6);
      T(E.ondaPiso, x, y + 0.08, z, 0, 1, 0, oro, n, 0.6);
      for (let i = cant(22); i > 0; i--) { const a = azar(0, TAU), v = azar(0.6, 3); T(E.destellito, x, y + 0.6, z, Math.cos(a) * v, azar(3, 8), Math.sin(a) * v, i % 3 ? oro : b, n, 1.25, Math.random() * 0.12); }
    },

    // ---------- Moverse ----------
    // aterrizar: anillo de polvo del color del piso (o salpicadura si es agua)
    aterrizar(at, agua, fuerza = 1) {
      const f = Math.min(1.6, Math.max(0.5, fuerza));
      if (agua) { fx.salpicar(at, f); return; }
      const s = superficie(at.x, at.y, at.z), c = terreno(s), claro = mezcla(c, '#ffffff', 0.45), polvo = claro;
      for (let i = cant(Math.round(13 * f)), t = i; i > 0; i--) {
        const a = i / t * TAU + azar(-0.2, 0.2), v = azar(4, 7) * f;
        T(E.polvo, at.x + Math.cos(a) * 0.3, at.y + 0.12, at.z + Math.sin(a) * 0.3, Math.cos(a) * v, azar(0.1, 0.7), Math.sin(a) * v, polvo, c, 1.15 * f);
      }
      if (f > 0.8) T(E.polvoPiso, at.x, at.y + 0.1, at.z, 0, 1, 0, polvo, c, 0.9 * f);
      if (s === 'Pasto') for (let i = cant(Math.round(8 * f)); i > 0; i--) { const a = azar(0, TAU), v = azar(1.5, 4); T(E.pasto, at.x, at.y + 0.1, at.z, Math.cos(a) * v, azar(2, 4.5), Math.sin(a) * v, rgb('#86bb52'), rgb('#4f7f34')); }
      if (fuerza > 1.2) sacudir(0.15);
    },
    // algo cae en el agua: corona de gotas, espuma y ondas que se abren. f = tamaño
    salpicar(at, f = 1) {
      const b = rgb('#f4fbff'), c = rgb('#8fd3f7');
      for (let i = cant(Math.round(16 * f)); i > 0; i--) { const a = azar(0, TAU), s = azar(0.8, 3.2) * f; T(E.gota, at.x, at.y + 0.05, at.z, Math.cos(a) * s, azar(3, 7.5) * Math.sqrt(f), Math.sin(a) * s, b, c, 0.7 + 0.5 * f); }
      for (let i = cant(Math.round(5 * f)); i > 0; i--) { const a = azar(0, TAU); T(E.espuma, at.x, at.y + 0.1, at.z, Math.cos(a) * azar(0.5, 2) * f, azar(1.5, 4) * f, Math.sin(a) * azar(0.5, 2) * f, b, rgb('#d5eefb'), f); }
      T(E.ondaAgua, at.x, at.y + 0.1, at.z, 0, 1, 0, b, c, f);
      T(E.ondaAgua, at.x, at.y + 0.1, at.z, 0, 1, 0, b, c, f * 0.7, 0.16);
    },
    // polvito de los pasos al correr, según el piso (desliza = más cantidad y para los costados)
    pisada(at, desliza = false) {
      if (pocos() && !desliza) return;
      const s = superficie(at.x, at.y, at.z), c = terreno(s), claro = mezcla(c, '#ffffff', 0.5);
      if (s === 'Agua') { fx.salpicar(at, 0.3); return; }
      const suave = claro, n = desliza ? 2 : 1;
      for (let i = 0; i < n; i++) T(E.polvo, at.x + azar(-0.2, 0.2), at.y + 0.1, at.z + azar(-0.2, 0.2), azar(-0.4, 0.4) * n, azar(0.2, 0.6), azar(-0.4, 0.4) * n, suave, c, desliza ? 0.95 : 0.6, 0, desliza ? 1 : 0.7);
      if (s === 'Pasto' && (desliza || Math.random() < 0.5)) for (let i = 0; i < n; i++) T(E.pasto, at.x + azar(-0.15, 0.15), at.y + 0.08, at.z + azar(-0.15, 0.15), azar(-1, 1), azar(1.2, 2.6), azar(-1, 1), rgb('#86bb52'), rgb('#4f7f34'), 0.75);
      if (desliza && (s === 'Metal' || s === 'Piedra')) for (let i = cant(3); i > 0; i--) T(E.chispa, at.x, at.y + 0.05, at.z, azar(-2.5, 2.5), azar(0.6, 2.4), azar(-2.5, 2.5), rgb('#fff3c4'), rgb('#ff8f2e'), 0.8);
    },
    // rayitas de viento alrededor de la cámara al caer (v = velocidad del jugador)
    viento(v, dt) {
      const l = Math.hypot(v.x, v.y, v.z);
      if (l < 16) return;
      let n = Math.min(4, dt * Math.min(70, (l - 12) * 2) * (pocos() ? 0.4 : 1));
      n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
      const c = camera.position, ux = v.x / l, uy = v.y / l, uz = v.z / l;
      for (let i = 0; i < n; i++) {
        const [dx, dy, dz] = cono(0, 0, 0, 1), r = azar(2.5, 8), k = dx * ux + dy * uy + dz * uz, a = azar(-4, 14);
        T(E.viento, c.x + (dx - ux * k) * r + ux * a, c.y + (dy - uy * k) * r + uy * a, c.z + (dz - uz * k) * r + uz * a, -ux * 12, -uy * 12, -uz * 12, rgb('#ffffff'));
      }
    },

    // ---------- Vida, escudo y eliminados ----------
    // curarse (cruces verdes) o ponerse escudo (hexágonos celestes) que suben girando alrededor del cuerpo
    curar(at, escudo) {
      const c = rgb(escudo ? '#58c4ff' : '#5dff7f'), b = rgb(escudo ? '#dff5ff' : '#e4ffe6'), fin = rgb(escudo ? '#1f7fe8' : '#17b84a');
      T(E.ondaPiso, at.x, at.y + 0.1, at.z, 0, 1, 0, b, c, 0.32);
      T(E.resplandor, at.x, at.y + 0.9, at.z, 0, 0, 0, c, fin, 2.2, 0, 0.7);
      for (let i = cant(12), t = i; i > 0; i--) { const a = i / t * TAU * 2, k = i / t; T(escudo ? E.hexaChico : E.cruz, at.x + Math.cos(a) * 0.55, at.y + 0.1 + k * 0.7, at.z + Math.sin(a) * 0.55, -Math.sin(a) * 0.9, azar(1.4, 2.4), Math.cos(a) * 0.9, i % 4 ? c : b, fin, 1, k * 0.25); }
      for (let i = cant(9); i > 0; i--) { const a = azar(0, TAU), r = azar(0.35, 0.7); T(E.lucecita, at.x + Math.cos(a) * r, at.y + azar(0.1, 1.5), at.z + Math.sin(a) * r, 0, azar(0.8, 2), 0, b, c, 1, Math.random() * 0.2); }
      if (escudo) T(E.hexa, at.x, at.y + 1, at.z, 0, 0, 0, b, c, 1.7, 0.12, 0.6);
    },
    // eliminado: el cuerpo se desarma en cuadraditos de luz de su color, con una columna que sube
    eliminado(at, color = '#ffffff') {
      const c = rgb(color), b = rgb('#ffffff'), cel = rgb('#59d8ff'), { x, y, z } = at;
      T(E.resplandor, x, y + 1, z, 0, 0, 0, c, cel, 3);
      T(E.haz, x, y, z, 0, 7, 0, cel, c, 1.3, 0, 0.8);
      T(E.ondaPiso, x, y + 0.1, z, 0, 1, 0, b, cel, 0.45);
      T(E.anillo, x, y + 1, z, 0, 0, 0, b, c, 0.45);
      for (let i = cant(46); i > 0; i--) T(E.dato, x + azar(-0.36, 0.36), y + azar(0, 1.9), z + azar(-0.36, 0.36), azar(-1.4, 1.4), azar(0.8, 4), azar(-1.4, 1.4), i % 4 ? c : i % 8 ? b : cel, i % 2 ? cel : c, 1, Math.random() * 0.18);
    },
    // ganó: papelitos de colores que caen alrededor (se llama cada tanto mientras festeja)
    festejo(at) {
      const l = ['#ffd23f', '#ff4d6d', '#38b6ff', '#7ed957', '#ffffff', '#b15cff'];
      for (let i = cant(16); i > 0; i--) { const a = azar(0, TAU), r = azar(0.5, 5), c = rgb(l[i % l.length]); T(E.papel, at.x + Math.cos(a) * r, at.y + azar(4, 7), at.z + Math.sin(a) * r, azar(-1.5, 1.5), azar(-1, 2), azar(-1.5, 1.5), c, c, 1, Math.random() * 0.4); }
      const a = azar(0, TAU), x = at.x + Math.cos(a) * 5, y = at.y + azar(5, 8), z = at.z + Math.sin(a) * 5, c = rgb(l[(Math.random() * l.length) | 0]);
      T(E.destello, x, y, z, 0, 0, 0, rgb('#ffffff'), c, 3);
      for (let i = cant(30); i > 0; i--) { const [dx, dy, dz] = cono(0, 0.1, 0, 1), f = azar(7, 10); T(E.chispaLarga, x, y, z, dx * f, dy * f, dz * f, mezcla(c, '#ffffff', 0.25), c, 1.1); }
    },

    // ---------- Autos y fogatas ----------
    // humo de las ruedas (x, y, z = la rueda): c = color de lo que levanta
    rueda(x, y, z, vx, vz, quema) {
      const s = superficie(x, y, z), goma = s === 'Piedra' || s === 'Metal' || s === 'Madera', c = goma ? rgb('#f1f1f1') : terreno(s);
      if (s === 'Agua') { T(E.gota, x, y + 0.1, z, azar(-2, 2), azar(2, 4), azar(-2, 2), rgb('#f4fbff'), rgb('#8fd3f7')); return; }
      if (goma && !quema) return;
      T(E.polvo, x + azar(-0.1, 0.1), y + 0.15, z + azar(-0.1, 0.1), vx * 0.15 + azar(-0.6, 0.6), azar(0.4, 1.2), vz * 0.15 + azar(-0.6, 0.6), mezcla(c, '#ffffff', 0.35), goma ? rgb('#c9ccd2') : c, quema ? 1.5 : 1.1, 0, quema ? 0.9 : 0.75);
      if (s === 'Pasto' && Math.random() < 0.4) T(E.pasto, x, y + 0.1, z, vx * 0.1 + azar(-1, 1), azar(1.5, 3.5), vz * 0.1 + azar(-1, 1), rgb('#86bb52'), rgb('#4f7f34'));
    },
    // motor dañado: humo blanco, después negro, y fuego cuando está por explotar. grave de 0 a 1
    motor(x, y, z, grave) {
      const gris = grave > 0.5 ? rgb('#3a3431') : rgb('#d8d5d0'), fin = grave > 0.5 ? rgb('#7d7670') : rgb('#a8a49e');
      T(E.polvo, x + azar(-0.3, 0.3), y, z + azar(-0.3, 0.3), azar(-0.3, 0.3), azar(1.5, 2.6), azar(-0.3, 0.3), gris, fin, 1.3 + grave);
      if (grave > 0.6) T(E.llama, x + azar(-0.4, 0.4), y - 0.1, z + azar(-0.4, 0.4), azar(-0.3, 0.3), azar(0.8, 1.6), azar(-0.3, 0.3), rgb('#ffe08a'), rgb('#f0420e'), 1.6);
    },
    turbo(x, y, z, vx, vz) {
      T(E.llama, x, y, z, vx * 0.55 + azar(-0.4, 0.4), azar(0, 0.4), vz * 0.55 + azar(-0.4, 0.4), rgb('#bfeaff'), rgb('#ff7a1f'), 0.95);
      if (Math.random() < 0.4) T(E.chispa, x, y, z, vx * 0.4 + azar(-2, 2), azar(0, 2), vz * 0.4 + azar(-2, 2), rgb('#fff3c4'), rgb('#ff8f2e'));
    },
    fogata(x, y, z) {
      T(E.llama, x + azar(-0.25, 0.25), y + 0.25, z + azar(-0.25, 0.25), azar(-0.15, 0.15), azar(0.6, 1.4), azar(-0.15, 0.15), rgb('#ffe08a'), rgb('#f0420e'), 1.35);
      if (Math.random() < 0.35) T(E.brasa, x + azar(-0.2, 0.2), y + 0.5, z + azar(-0.2, 0.2), azar(-0.5, 0.5), azar(1, 2.2), azar(-0.5, 0.5), rgb('#ffd36b'), rgb('#ff4a10'), 0.8);
      if (Math.random() < 0.22) T(E.polvo, x, y + 1, z, azar(-0.2, 0.2), azar(0.9, 1.5), azar(-0.2, 0.2), rgb('#cfc9c2'), rgb('#a8a29b'), 1.2, 0, 0.5);
    },

    // ---------- Tormenta ----------
    // rayo que cae del cielo en (x, z): zigzag con ramas que titila dos veces, luz y tierra que salta
    rayo(x, z) {
      const y = Math.max(suelo(x, z, 400), 0), b = rgb('#f4eaff'), v = rgb('#a56bff'), N = pocos() ? 9 : 15, alto = 150;
      for (const [demora, alfa] of [[0, 1], [0.11, 0.8]]) {
        let px = x + azar(-22, 22), py = y + alto, pz = z + azar(-22, 22);
        const ax = px, az = pz;
        for (let i = 1; i <= N; i++) {
          const k = i / N, ab = (1 - k) * 9 + (i === N ? 0 : 1.2), qx = ax + (x - ax) * k + azar(-ab, ab), qy = y + alto * (1 - k), qz = az + (z - az) * k + azar(-ab, ab), dx = qx - px, dy = qy - py, dz = qz - pz;
          T(E.rayo, px - dx * 0.03, py - dy * 0.03, pz - dz * 0.03, dx * 1.06, dy * 1.06, dz * 1.06, v, v, 5.5, demora, alfa * 0.4);
          T(E.rayo, px - dx * 0.03, py - dy * 0.03, pz - dz * 0.03, dx * 1.06, dy * 1.06, dz * 1.06, b, v, 1.5, demora, alfa);
          if (!demora && i > 3 && i < N - 1 && Math.random() < 0.35) { const rx = azar(-16, 16), rz = azar(-16, 16), ry = -azar(8, 18); T(E.rayo, qx, qy, qz, rx * 0.55, ry * 0.55, rz * 0.55, b, v, 0.9, 0.02, 0.9); T(E.rayo, qx + rx * 0.55, qy + ry * 0.55, qz + rz * 0.55, rx * 0.3, ry * 0.6, rz * 0.5, b, v, 0.6, 0.02, 0.8); }
          px = qx; py = qy; pz = qz;
        }
      }
      T(E.destello, x, y + 1, z, 0, 0, 0, b, v, 16);
      T(E.luzPiso, x, y + 0.2, z, 0, 1, 0, b, v, 22);
      T(E.ondaPiso, x, y + 0.2, z, 0, 1, 0, b, v, 1.8);
      for (let i = cant(16); i > 0; i--) { const [dx, dy, dz] = cono(0, 0.8, 0, 1), f = azar(6, 16); T(E.chispaLarga, x, y + 0.3, z, dx * f, dy * f, dz * f, b, v, 1.5); }
      for (let i = cant(6); i > 0; i--) { const a = azar(0, TAU); T(E.humo, x, y + 0.4, z, Math.cos(a) * 3, azar(0.5, 2), Math.sin(a) * 3, rgb('#8a78a8'), rgb('#5d4a80'), 0.8); }
    },
    // mota que sube pegada a la pared de la tormenta
    mota(x, y, z) { T(E.lucecita, x, y, z, azar(-0.6, 0.6), azar(1.5, 4), azar(-0.6, 0.6), rgb(Math.random() < 0.3 ? '#f2e6ff' : '#b07cff'), rgb('#8a4dff'), 2.4); },
  };
  return fx;
}
