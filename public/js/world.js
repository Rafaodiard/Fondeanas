// Generación determinística de la isla a partir de la semilla de la sala.
// Todos los clientes de una sala generan exactamente el mismo mundo.
import * as THREE from 'three';
import { GRID, MATERIALS } from './items.js';
import './planosDetalle.js'; // suma sus planos a PLANOS
import './planosPuestos.js'; // y estos
import { PUESTO } from './puestos.js';
import { PLANOS, Plano, piezasDe, vecinasDe, sinApoyo } from './planos.js';
import { PUEBLOS, RUTAS, RIO, SUELTOS, TELEFERICO, DETALLES, PUESTOS } from './isla.js';
import { Solidos, STEP } from './colision.js';
import { Puertas, puertaDePared } from './puertas.js';
import { Puertas3d } from './puertas3d.js';
import { sueloAuto, empujarDeAuto, COLORES } from './autos.js';
import { superficie, cajasPieza, DEBAJO, ESCALON_PARED } from './construccion.js';
import { makeStructMesh, empezarObra, avanzarObra, liberar } from './construccion3d.js';
export { makeStructMesh };
import { Lote, materialesMapa, TANDAS } from './mallas.js';
import { Bosque, ESPECIES, especieDe, geoChoque, geoRoca, geoCactus, materialPlanta, olvidarVegetacion } from './vegetacion.js';
import { Pasto } from './pasto.js';
import { materialTerreno, materialCalles, materialMar, materialRio, matMate, olvidarSuelos, VIA } from './terreno.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(seed) {
  const rand = rng(seed);
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const grad = (h, x, y) => {
    const g = h & 7;
    const u = g < 4 ? x : y, v = g < 4 ? y : x;
    return ((g & 1) ? -u : u) + ((g & 2) ? -2 * v : 2 * v);
  };
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    x -= Math.floor(x); y -= Math.floor(y);
    const u = fade(x), v = fade(y);
    const a = perm[X] + Y, b = perm[X + 1] + Y;
    const l1 = grad(perm[a], x, y) + u * (grad(perm[b], x - 1, y) - grad(perm[a], x, y));
    const l2 = grad(perm[a + 1], x, y - 1) + u * (grad(perm[b + 1], x - 1, y - 1) - grad(perm[a + 1], x, y - 1));
    return (l1 + v * (l2 - l1)) * 0.25;
  };
}

export const SEA_LEVEL = 0;

// Lo completa el cliente con los modelos de Blender (assets.js). El servidor no lo usa.
export const MODEL = { clone: null, cofre: null, abrirCofre: null };

const MAP_SEED = 20261124; // el mapa es fijo: todos los partidos se juegan en la misma isla
const ROT_DIR = {
  '+x': ['+x', '-z', '-x', '+z'], '-x': ['-x', '+z', '+x', '-z'],
  '+z': ['+z', '+x', '-z', '-x'], '-z': ['-z', '-x', '+z', '+x'],
};
const SIN_APLANAR = new Set(['jardin', 'seto', 'cerca', 'farol', 'banco', 'tacho', 'hidrante', 'buzon', 'cantero', 'cartel', 'auto', 'campo']);
// Estructuras que no se rompen: de los postes y las torres cuelgan cables, los carteles tienen el texto aparte.
const NO_ROMPE = new Set(['poste', 'torreTeleferico', 'cartel', 'indicador', 'malecon', 'canjeadora', 'taller']);
const CALLE_COLOR = { asfalto: '#4b4e54', vereda: '#cfc6b4', tierra: '#a8865a', arena: '#e2cb95', nieve: '#e9eff6' };

// (x,z) local -> mundo, con rotación de a cuartos de vuelta (igual que rotation.y de Three.js).
function rot2(x, z, r) {
  switch (r & 3) {
    case 1: return [z, -x];
    case 2: return [-x, -z];
    case 3: return [-z, x];
    default: return [x, z];
  }
}

export class World {
  // isla: { x, z, r } arma una isla más chica (pocos jugadores, ver zonaJuego.js): solo la tierra a unos r metros de
  // (x, z), con costa y mar alrededor, y solo los pueblos que entran enteros. Sin isla, la isla entera de siempre.
  // aPoco: no la arma; el que la pide recorre pasos() cuando puede (servidor/islas.js), sin frenar todo de una vez.
  constructor(seed, size, isla = null, aPoco = false) {
    this.seed = seed;
    this.size = size;
    this.noise = makeNoise(MAP_SEED);
    this.isla = isla?.r ? { x: isla.x, z: isla.z, r: isla.r } : null;
    // lo que encuadra el mapa grande (mapaHud.js): la isla chica o el mundo entero
    this.marco = this.isla ? { x: this.isla.x, z: this.isla.z, half: this.isla.r + 70 } : { x: 0, z: 0, half: size / 2 };
    this.res = 300; // celdas por lado
    this.cell = size / this.res;
    this.sol = new Solidos();
    this.circles = []; // troncos y rocas {x,z,r,top,bottom}
    this.solidMeshes = []; // para raycasts de disparo
    this.camMeshes = []; // para que la cámara no atraviese paredes
    this.pois = [];
    this.structs = new Map(); // construcciones de los jugadores
    this.celdas = new Map(); // las mismas por celda de la grilla: 'i,j' -> [construcciones]
    this.structMeshes = [];
    this.obras = new Set(); // construcciones que se están levantando (cliente)
    this.placed = []; // estructuras ubicadas {P, r, x, y, z, fp, piezas, ids}
    this.piezas = []; // piezas rompibles de las estructuras del mapa (mismo orden en el servidor y en el cliente)
    this.ribbons = []; // calles y rutas {pts, w, m, off, def}
    this.plazas = []; // remates redondos al final de una calle {x, z, r, m, h, rb}
    this.chestSpots = [];
    this.lootSpots = [];
    this.trees = [];
    this.rocks = [];
    this.bushes = [];
    this.cacti = [];
    this.signs = [];
    this.autoSpawns = []; // autos manejables estacionados en las calles {x, y, z, yaw, color}
    this.puestos = []; // canjeadoras y bancos de mejoras {tipo, x, y, z, r, fx, fz} (puestos.js)
    this.puertas = new Puertas(); // hojas que se abren y se cierran (puertas.js)
    this.dinamicos = []; // cosas que se mueven y chocan (autos, ver autos.js): suelo y empuje
    if (!aPoco) for (const _ of this.pasos()); // eslint-disable-line no-unused-vars
  }

  // El servidor arma una sola vez la isla (tarda medio segundo, y mientras tanto se frenan todas las salas) y cada partida
  // usa una copia: se comparte lo que no cambia nunca (terreno, calles, estructuras) y se copia lo que se rompe o se
  // mueve (sólidos, piezas, árboles, rocas, cofres). Solo sirve para un mundo sin escena.
  copia() {
    const w = Object.assign(Object.create(World.prototype), this);
    const sol = this.sol.copia(), circ = new Map(this.circles.map((c) => [c, { ...c }]));
    w.sol = sol;
    w.circles = [...circ.values()];
    w.piezas = this.piezas.map((p) => ({ ...p, solids: p.solids.map((s) => sol.list[s.id]) }));
    const conCirculo = (l) => l.map((o) => ({ ...o, circle: circ.get(o.circle) }));
    w.trees = conCirculo(this.trees); w.rocks = conCirculo(this.rocks); w.cacti = conCirculo(this.cacti);
    w.chestSpots = this.chestSpots.map((c) => ({ ...c }));
    w.puertas = this.puertas.copia();
    w.structs = new Map(); w.celdas = new Map(); w.obras = new Set();
    w.structMeshes = []; w.dinamicos = []; w.solidMeshes = []; w.camMeshes = [];
    return w;
  }

  // ---------- Terreno base ----------
  // Tierra de la isla entera: 1 adentro, 0 en el mar (la costa de siempre).
  tierraBase(x, z) {
    const n = this.noise;
    const half = this.size / 2;
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    const coastR = half * 0.84 + 70 * n(Math.cos(ang) * 1.2 + 3, Math.sin(ang) * 1.2 + 7) + 34 * n(Math.cos(ang) * 3 + 1, Math.sin(ang) * 3 + 5) + 10 * n(Math.cos(ang) * 9, Math.sin(ang) * 9)
      + 60 * bump(Math.cos(ang), Math.sin(ang), 0.72, -0.69, 0.35) - 40 * bump(Math.cos(ang), Math.sin(ang), -0.98, -0.2, 0.3);
    return 1 - smoothstep(coastR - 80, coastR + 6, r);
  }

  // Isla chica: 1 hasta unos r metros del centro y 0 en el mar, con una costa irregular (la orilla queda entre r - 10 y
  // r + 25 m). Sin isla chica, 1 en todos lados.
  corte(x, z) {
    const I = this.isla;
    if (!I) return 1;
    const dx = x - I.x, dz = z - I.z, d = Math.hypot(dx, dz);
    if (d < I.r - 48) return 1;
    const a = Math.atan2(dz, dx), c = Math.cos(a), s = Math.sin(a), n = this.noise;
    const costa = I.r + 22 + 16 * n(c * 1.3 + 31, s * 1.3 + 17) + 7 * n(c * 4 + 5, s * 4 + 9);
    return 1 - smoothstep(costa - 45, costa + 6, d);
  }
  // ¿(x, z) queda en la isla, a `margen` metros del borde de la parte segura? (siempre, en la isla entera)
  adentro(x, z, margen = 0) { return !this.isla || Math.hypot(x - this.isla.x, z - this.isla.z) <= this.isla.r - margen; }
  // Qué parte de la tierra de la isla entera queda en la chica (para repartir árboles, rocas y loot suelto igual de tupidos).
  fraccionTierra() {
    if (!this.isla) return 1;
    let toda = 0, queda = 0;
    for (let j = 0; j < 80; j++) for (let i = 0; i < 80; i++) {
      const x = (i / 79 - 0.5) * this.size, z = (j / 79 - 0.5) * this.size;
      if (this.tierraBase(x, z) < 0.5) continue;
      toda++;
      if (this.corte(x, z) > 0.5) queda++;
    }
    return toda ? queda / toda : 1;
  }

  rawHeight(x, z) {
    const n = this.noise;
    const land = this.tierraBase(x, z) * this.corte(x, z);
    let h = 9 + n(x / 260, z / 260) * 22 + n(x / 90 + 4, z / 90 + 1) * 6 + n(x / 28 + 9, z / 28 + 3) * 1.2;
    // Montaña nevada al noroeste y cerro del observatorio al norte.
    h += bump(x, z, -310, -320, 235) ** 1.4 * 118;
    h += bump(x, z, 140, -385, 150) ** 1.3 * 42;
    h += bump(x, z, -90, -200, 140) ** 1.2 * 14; // lomas de la cantera
    // Desierto al este: médanos suaves.
    const des = this.desert(x, z);
    if (des > 0) h = h * (1 - des * 0.6) + des * (5 + Math.abs(n(x / 40, z / 22)) * 9);
    // Ciénaga al suroeste: casi a nivel del mar.
    const sw = this.swamp(x, z);
    if (sw > 0) h = h * (1 - smoothstep(0, 0.5, sw)) + smoothstep(0, 0.5, sw) * (-0.5 + n(x / 22, z / 22) * 3.2 + n(x / 7, z / 7) * 0.8);
    h = h * land + -16 * (1 - land);
    // Bahía del puerto.
    const bay = 1 - smoothstep(0.75, 1.0, Math.hypot((x + 40) / 130, (z - 505) / 78));
    if (bay > 0) h = h * (1 - bay) + -8 * bay;
    return h;
  }

  // Peso del desierto (este) y de la ciénaga (suroeste), con bordes irregulares.
  desert(x, z) {
    const d = Math.hypot(x - 430, (z - 110) * 0.75) + this.noise(x / 70 + 20, z / 70) * 70;
    return 1 - smoothstep(150, 215, d);
  }

  swamp(x, z) {
    const d = Math.hypot(x + 345, z - 290) + this.noise(x / 50 + 40, z / 50 + 10) * 55;
    return 1 - smoothstep(70, 135, d);
  }

  biome(x, z, h) {
    const des = this.desert(x, z);
    const sw = this.swamp(x, z) * 1.1;
    const snow = smoothstep(36, 54, h + this.noise(x / 45, z / 45) * 12 + this.noise(x / 11 + 3, z / 11) * 4) * (1 - smoothstep(170, 250, Math.hypot(x + 300, z + 300) + this.noise(x / 40, z / 40) * 30));
    const quarry = bump(x, z, -95, -205, 48);
    return { des, sw, snow, quarry };
  }

  // ---------- Disposición del mapa (sin Three.js: la usa también el servidor) ----------
  // De a pasos cortos (unos pocos ms cada uno entre yield y yield).
  *pasos() {
    const N = this.res + 1, half = this.size / 2;
    this.N = N;
    this.heights = new Float32Array(N * N);
    this.locked = new Uint8Array(N * N);
    this.roadDist = new Float32Array(N * N).fill(1e9);
    this.riverDist = new Float32Array(N * N).fill(1e9);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) this.heights[j * N + i] = this.rawHeight(-half + i * this.cell, -half + j * this.cell);
      if (j % 10 === 9) yield;
    }
    // isla chica: solo los pueblos que entran enteros, las rutas recortadas a la parte de adentro y menos árboles y rocas
    this.pueblos = this.isla ? PUEBLOS.filter((t) => this.adentro(t.x, t.z, t.r - 5)) : PUEBLOS;
    this.rutas = this.isla ? RUTAS.map((r) => this.recortarRuta(r)).filter(Boolean) : RUTAS;
    this.teleferico = !this.isla || TELEFERICO.every(([x, z]) => this.adentro(x, z, 12)) ? TELEFERICO : [];
    this.fraccion = this.fraccionTierra();
    // 1) pueblos: meseta plana (o pozo de la cantera)
    yield;
    for (const t of this.pueblos) { this.stampTown(t); yield; }
    // 2) calles y rutas
    for (const t of this.pueblos) for (const c of t.calles) {
      const pts = c.p.map(([x, z]) => [t.x + x, t.z + z]);
      const veredas = c.m === 'asfalto' && t.tema !== 'ciencia';
      if (veredas) this.ribbons.push({ pts: resample(pts, 3), w: c.w + 5, m: 'vereda', under: true });
      this.stampRoad(pts, c.w, c.m, !!c.suave, { ...c, pueblo: t.id, veredas });
      yield;
    }
    for (const r of this.rutas) { this.stampRoad(r.p, r.w, r.m, true, r); yield; }
    this.capasCalles();
    yield;
    // 3) río (y puentes donde lo cruza una ruta)
    this.stampRiver();
    yield;
    // 4) estructuras
    for (const t of this.pueblos) {
      this.pois.push({ name: t.name, x: t.x, z: t.z, r: t.r, id: t.id, lx: t.etiqueta?.[0], lz: t.etiqueta?.[1] });
      for (const [name, opts, lx, lz, r, extra] of t.items) { this.place(name, opts, t.x + lx, t.z + lz, r, extra || {}, t); yield; }
    }
    for (const [name, opts, x, z, r, extra] of SUELTOS) { this.place(name, opts, x, z, r, extra || {}, null); yield; }
    this.suavizarCalles();
    yield;
    // puentes: el tablero va de orilla a orilla siguiendo la ruta (inclinado), 10 cm arriba del terreno en las puntas
    for (const b of this.bridges) {
      const [ax, az] = b.rot === 1 ? [1, 0] : [0, 1];
      const e1 = this.terrainHeight(b.x + (ax * b.L) / 2, b.z + (az * b.L) / 2), e0 = this.terrainHeight(b.x - (ax * b.L) / 2, b.z - (az * b.L) / 2);
      b.y = (e0 + e1) / 2 + 0.1; b.dy = e1 - e0;
      this.place('puente', { L: b.L, w: b.w + 1, y: 0, dy: b.dy }, b.x, b.z, b.rot, { pad: false, y: b.y }, null);
    }
    yield;
    this.layoutPostes();
    yield;
    // los autos se apoyan en el piso final (después de suavizar las calles y armar los puentes)
    for (const a of this.autoSpawns) a.y = this.groundHeight(a.x, a.z, this.terrainHeight(a.x, a.z) + 1);
    // Teleférico: torres con dos cables y cabinas colgando.
    const torres = this.teleferico.map(([x, z]) => {
      this.place('torreTeleferico', {}, x, z, 0, { pad: false }, null);
      const t = this.placed[this.placed.length - 1];
      t.aisl = [[x - 3.6, t.y + 13.85, z], [x + 3.6, t.y + 13.85, z]];
      return t;
    });
    for (let i = 0; i < torres.length - 1; i++) this.cable(torres[i], torres[i + 1], { sagK: 0.008, r: 0.035, cabina: i % 2 ? 0.62 : 0.38 });
    // 5) vegetación y rocas
    const rand = rng(MAP_SEED ^ 0x9e3779b9);
    yield;
    yield* this.layoutTrees(rand);
    yield* this.layoutRocks(rand);
    // Loot suelto en la naturaleza (poquito).
    for (let k = 0; k < 4000 && this.lootSpots.length < this.baseLoot + Math.round(40 * this.fraccion); k++) {
      if (k % 100 === 99) yield;
      const x = (rand() - 0.5) * this.size * 0.85, z = (rand() - 0.5) * this.size * 0.85;
      const h = this.terrainHeight(x, z);
      if (h < 2 || this.slopeAt(x, z) > 0.4 || this.nearSolid(x, z, 3) || this.inTown(x, z, 0)) continue;
      if (this.circles.some((c) => Math.abs(c.x - x) < c.r + 1 && Math.abs(c.z - z) < c.r + 1 && Math.hypot(c.x - x, c.z - z) < c.r + 0.8)) continue; // ni adentro de un árbol o una roca
      this.lootSpots.push({ x, y: h, z });
    }
    // 6) objetos propios de cada pueblo y lugares raros: al final y sin aplanar, para no mover nada de lo anterior
    for (const [name, opts, x, z, r, y] of DETALLES) { this.place(name, opts, x, z, r, y === undefined ? { pad: false } : { pad: false, y }, null); yield; }
    for (const [name, x, z, r] of PUESTOS) {
      const n = this.placed.length;
      this.place(name, {}, x, z, r, { pad: false, y: this.terrainHeight(x, z) }, null);
      if (this.placed.length === n) continue; // isla chica: ese pueblo no está
      const [fx, fz] = rot2(0, PUESTO.frente, r);
      this.puestos.push({ tipo: name, x, y: this.placed[n].y, z, r, fx: x + fx, fz: z + fz });
    }
  }

  // Isla chica: la ruta queda solo en su tramo más largo adentro de la isla (null si queda muy corta). Donde se corta por
  // la costa termina en una plazoleta, como las demás calles que no llegan a otra.
  recortarRuta(ru) {
    const pts = catmull(ru.p, 3), dentro = pts.map(([x, z]) => this.adentro(x, z, 12));
    if (dentro.every(Boolean)) return ru;
    let mejor = null, a = -1;
    for (let i = 0; i <= pts.length; i++) {
      if (i < pts.length && dentro[i]) { if (a < 0) a = i; continue; }
      if (a >= 0 && (!mejor || i - 1 - a > mejor[1] - mejor[0])) mejor = [a, i - 1];
      a = -1;
    }
    if (!mejor || mejor[1] - mejor[0] < 12) return null; // menos de unos 35 m
    const remate = { r: Math.max(5, Math.round(ru.w * 0.8)) };
    return { ...ru, p: pts.slice(mejor[0], mejor[1] + 1), ini: mejor[0] === 0 ? ru.ini : remate, fin: mejor[1] === pts.length - 1 ? ru.fin : remate };
  }

  gi(x) { return Math.round((x + this.size / 2) / this.cell); }

  // Recorre los vértices de la grilla en un rectángulo.
  eachVertex(x0, z0, x1, z1, fn) {
    const N = this.N, half = this.size / 2;
    const i0 = Math.max(0, Math.floor((x0 + half) / this.cell)), i1 = Math.min(N - 1, Math.ceil((x1 + half) / this.cell));
    const j0 = Math.max(0, Math.floor((z0 + half) / this.cell)), j1 = Math.min(N - 1, Math.ceil((z1 + half) / this.cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * N + i, -half + i * this.cell, -half + j * this.cell);
  }

  stampTown(t) {
    const R = t.r, F = t.borde || 50;
    if (t.h === 'auto') t.h0 = this.rawHeight(t.x, t.z) + (t.hOff || 0);
    this.eachVertex(t.x - R - F, t.z - R - F, t.x + R + F, t.z + R + F, (k, x, z) => {
      const lx = x - t.x, lz = z - t.z, d = Math.hypot(lx, lz);
      let w = 1 - smoothstep(R, R + F, d);
      if (t.corte !== undefined) w *= 1 - smoothstep(t.corte - 2, t.corte + 5, lz);
      if (this.isla) w *= this.corte(x, z); // isla chica: el aplanado del pueblo no levanta el mar
      if (w <= 0) return;
      let target = t.h === 'auto' ? t.h0 : t.h;
      if (t.ruido) target += (this.noise(x / 14, z / 14) * 2.6 + this.noise(x / 5, z / 5) * 0.5) * t.ruido + 0.2;
      if (t.pozo) {
        const q = 1 - smoothstep(t.pozo.r * 0.35, t.pozo.r, d);
        const steps = 3, s = q * steps, f = s - Math.floor(s);
        const terr = (Math.floor(s) + smoothstep(0.45, 1, f)) / steps;
        target -= t.pozo.prof * terr;
      }
      this.heights[k] = this.heights[k] * (1 - w) + target * w;
    });
  }

  // Suaviza y aplana el terreno a lo largo de una calle. smooth = ruta (perfil suavizado).
  // def.ini / def.fin = { r } termina la calle en una plazoleta redonda (rotonda, playón o atrio) en vez de cortarla.
  // Una calle de pueblo con suave: true se traza y se aplana como una ruta (la rampa de la cantera, que baja escalones).
  stampRoad(pts, w, m, smooth, def = {}) {
    const path = smooth ? catmull(pts, 3) : resample(pts, 3);
    const prof = path.map(([x, z]) => this.terrainHeight(x, z));
    if (smooth) {
      const raw = prof.slice();
      for (let pass = 0; pass < 3; pass++) {
        const cp = prof.slice();
        for (let i = 0; i < prof.length; i++) {
          let s = 0, c = 0;
          for (let k = -6; k <= 6; k++) { const v = cp[i + k]; if (v !== undefined) { s += v; c++; } }
          prof[i] = s / c;
        }
      }
      // las puntas quedan a la altura del lugar al que llegan (la calle del pueblo u otra ruta): sin escalón en el cruce
      const n = prof.length, K = Math.min(12, Math.floor(n / 2));
      const d0 = raw[0] - prof[0], d1 = raw[n - 1] - prof[n - 1];
      for (let i = 0; i < K; i++) { const f = smoothstep(0, 1, 1 - i / K); prof[i] += d0 * f; prof[n - 1 - i] += d1 * f; }
    }
    for (let i = 0; i < prof.length; i++) prof[i] = Math.max(prof[i], 0.9);
    const hw = w / 2 + 2.2, F = 9; // banquina plana: el pliegue del terreno queda afuera de la cinta
    const best = new Map();
    path.forEach(([px, pz], idx) => {
      this.eachVertex(px - hw - F, pz - hw - F, px + hw + F, pz + hw + F, (k, x, z) => {
        const d = Math.hypot(x - px, z - pz);
        if (d > hw + F) return;
        const b = best.get(k);
        if (!b || d < b.d) best.set(k, { d, h: prof[idx] });
      });
    });
    for (const [k, b] of best) {
      if (b.d < this.roadDist[k]) this.roadDist[k] = b.d - w / 2;
      if (this.locked[k]) continue;
      const t = 1 - smoothstep(hw, hw + F, b.d);
      this.heights[k] = this.heights[k] * (1 - t) + b.h * t;
    }
    const rb = { pts: path, w, m, def };
    this.ribbons.push(rb);
    for (const [cual, i] of [['ini', 0], ['fin', path.length - 1]]) {
      const r = def[cual]?.r;
      if (r) this.stampPlaza({ x: path[i][0], z: path[i][1], r, m: def[cual].m || m, h: prof[i], rb, vereda: def.veredas });
    }
  }

  // Alisa el terreno debajo de las calles: donde se juntan dos calles (o una calle y el aplanado de una estructura)
  // quedan escalones entre vértices de la grilla que asoman por arriba de la cinta. No toca lo aplanado por
  // estructuras ni el cauce del río.
  suavizarCalles(pasadas = 4) {
    const N = this.N, H = this.heights, rio = RIO.w / 2 + 9;
    const idx = [];
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = j * N + i;
      if (this.roadDist[k] < 1 && !this.locked[k] && this.riverDist[k] > rio) idx.push(k);
    }
    for (let p = 0; p < pasadas; p++) {
      const nv = idx.map((k) => (H[k] * 4 + H[k - 1] + H[k + 1] + H[k - N] + H[k + N] + (H[k - N - 1] + H[k - N + 1] + H[k + N - 1] + H[k + N + 1]) * 0.5) / 10);
      idx.forEach((k, n) => { H[k] = nv[n]; });
    }
  }

  // Plazoleta redonda al final de una calle: aplana el terreno y cuenta como calle (no crecen árboles ni van postes).
  stampPlaza(pq) {
    const hw = pq.r + 0.8, F = 6;
    this.eachVertex(pq.x - hw - F, pq.z - hw - F, pq.x + hw + F, pq.z + hw + F, (k, x, z) => {
      const d = Math.hypot(x - pq.x, z - pq.z);
      if (d > hw + F) return;
      this.roadDist[k] = Math.min(this.roadDist[k], d - pq.r);
      if (this.locked[k]) return;
      const t = 1 - smoothstep(hw, hw + F, d);
      this.heights[k] = this.heights[k] * (1 - t) + pq.h * t;
    });
    this.plazas.push(pq);
  }

  // Altura de dibujo de cada calle sobre el terreno. Una calle que desemboca en otra más ancha (o igual) va debajo,
  // así la que sigue de largo se ve entera en el cruce. Las plazas anchas (fuente, mercado) van arriba de las calles.
  capasCalles() {
    const rbs = this.ribbons.filter((r) => !r.under);
    const pares = [];
    for (const A of rbs) for (const p of [A.pts[0], A.pts[A.pts.length - 1]]) for (const B of rbs) {
      if (B === A || A.w > B.w) continue;
      const enB = distPoly(p, B.pts) < B.w / 2 - 0.3;
      const puntaB = Math.min(Math.hypot(p[0] - B.pts[0][0], p[1] - B.pts[0][1]), Math.hypot(p[0] - B.pts[B.pts.length - 1][0], p[1] - B.pts[B.pts.length - 1][1])) < B.w / 2 + 0.5;
      // en un cruce en T va debajo; si las dos siguen una en la otra, la más angosta va debajo
      if (enB && (!puntaB || A.w < B.w)) pares.push([A, B]);
    }
    for (const r of rbs) r.capa = 0;
    for (let it = 0; it < 8; it++) for (const [A, B] of pares) if (B.capa <= A.capa) B.capa = A.capa + 1;
    this.ribbons.forEach((rb, idx) => { rb.off = rb.under ? 0.045 : 0.07 + Math.min(rb.capa, 4) * 0.03 + (idx % 3) * 0.008; });
  }

  stampRiver() {
    let path = catmull(RIO.p, 3);
    // isla chica: el río sale de donde nace solo si ese lugar quedó en la isla, y desemboca donde cruza la costa
    if (this.isla) {
      const fin = path.findIndex(([x, z]) => !this.adentro(x, z, -25));
      path = !this.adentro(path[0][0], path[0][1], 20) ? [] : fin < 0 ? path : path.slice(0, fin);
      if (path.length < 8) { this.river = { path: [], water: [] }; this.bridges = []; return; }
    }
    const prof = path.map(([x, z]) => this.terrainHeight(x, z));
    for (let i = 1; i < prof.length; i++) prof[i] = Math.min(prof[i], prof[i - 1]);
    for (let pass = 0; pass < 2; pass++) for (let i = 1; i < prof.length - 1; i++) prof[i] = (prof[i - 1] + prof[i] + prof[i + 1]) / 3;
    this.river = { path, water: prof.map((h) => h - 0.55) };
    // Puentes: donde una ruta cruza el río.
    this.bridges = [];
    for (const rb of this.ribbons) {
      if (rb.m !== 'asfalto' && rb.m !== 'tierra') continue;
      for (let i = 0; i < rb.pts.length - 1; i += 1) {
        const [ax, az] = rb.pts[i];
        let hit = -1;
        for (let k = 0; k < path.length; k++) if (Math.hypot(path[k][0] - ax, path[k][1] - az) < 2.2) { hit = k; break; }
        if (hit < 0 || this.bridges.some((b) => Math.hypot(b.x - ax, b.z - az) < 30)) continue;
        const [bx, bz] = rb.pts[Math.min(rb.pts.length - 1, i + 2)], [cx, cz] = rb.pts[Math.max(0, i - 2)];
        const along = Math.abs(bx - cx) > Math.abs(bz - cz) ? 'x' : 'z';
        this.bridges.push({ x: ax, z: az, rot: along === 'x' ? 1 : 0, L: 28, w: rb.w, y: this.terrainHeight(ax, az) });
      }
    }
    const hw = RIO.w / 2, F = 8;
    const best = new Map();
    path.forEach(([px, pz], idx) => {
      this.eachVertex(px - hw - F, pz - hw - F, px + hw + F, pz + hw + F, (k, x, z) => {
        const d = Math.hypot(x - px, z - pz);
        const b = best.get(k);
        if (!b || d < b.d) best.set(k, { d, h: prof[idx] });
      });
    });
    for (const [k, b] of best) {
      this.riverDist[k] = Math.min(this.riverDist[k], b.d);
      const bed = b.h - 1.7;
      const t = 1 - smoothstep(hw * 0.5, hw + F, b.d);
      const target = bed * t + this.heights[k] * (1 - t);
      this.heights[k] = Math.min(this.heights[k], target);
    }
  }

  // Ubica una estructura: calcula su base, aplana el terreno debajo y registra sólidos y loot.
  place(name, opts, x, z, r, extra, town) {
    if (this.isla && !this.adentro(x, z, 6)) return; // isla chica: lo de afuera no se pone
    if (name === 'arbol' || name === 'pino' || name === 'alamo') {
      const h = this.terrainHeight(x, z), sc = opts.s || 1;
      const tree = { x, z, y: h, s: sc, r: (x * 7.1 + z * 3.3) % 6.28, pine: name === 'pino', sy: name === 'alamo' ? 1.9 : 1, sxz: name === 'alamo' ? 0.62 : 1, alive: true, town: true };
      tree.circle = { x, z, r: 0.45 * sc, bottom: h - 1, top: h + 7 * sc * tree.sy, res: 'tree', idx: this.trees.length };
      this.circles.push(tree.circle);
      this.trees.push(tree);
      return;
    }
    if (name === 'auto') {
      // autos manejables (autos.js): solo el lugar donde salen; la malla y el choque los pone manejar.js
      const [fx, fz] = rot2(0, 1, r); // el frente del plano mira a +Z local
      this.autoSpawns.push({ x, z, y: this.terrainHeight(x, z), yaw: Math.atan2(-fx, -fz), color: COLORES[opts.m] || COLORES.rojo });
      return;
    }
    const fn = PLANOS[name];
    if (!fn) return;
    const P = fn(opts);
    const b = P.bounds();
    const c = [rot2(b.x0, b.z0, r), rot2(b.x1, b.z1, r)];
    const fp = { x0: x + Math.min(c[0][0], c[1][0]), x1: x + Math.max(c[0][0], c[1][0]), z0: z + Math.min(c[0][1], c[1][1]), z1: z + Math.max(c[0][1], c[1][1]) };
    if (this.isla && ![[fp.x0, fp.z0], [fp.x1, fp.z0], [fp.x0, fp.z1], [fp.x1, fp.z1]].every(([a, bb]) => this.adentro(a, bb, 2))) return;
    if (opts.jardin) {
      const [jx, jz] = rot2(0, (opts.d || 8) / 2, r);
      // el caminito va frente a la puerta (en las casas con var impar la puerta está corrida)
      this.place('jardin', { w: (opts.w || 9) + 3, d: opts.jardin, px: name === 'casa' && opts.var % 2 ? -(opts.w || 9) * 0.2 : 0 }, x + jx, z + jz, r, {}, town);
    }
    let base = extra.y;
    if (base === undefined) {
      if (town && extra.pad !== false) base = this.terrainHeight(x, z);
      else {
        const s = [[x, z], [fp.x0, fp.z0], [fp.x1, fp.z0], [fp.x0, fp.z1], [fp.x1, fp.z1]].map(([a, bb]) => this.terrainHeight(a, bb));
        base = extra.pad === false ? Math.min(...s) : s.reduce((a, bb) => a + bb, 0) / s.length;
      }
    }
    base += extra.dy || 0;
    if (extra.pad !== false && !extra.dy && !SIN_APLANAR.has(name)) this.flatten(fp, base, town ? 5 : 9);
    // piezas rompibles: ids globales (el servidor y el cliente arman el mismo mundo en el mismo orden)
    const pz = piezasDe(P), fijaTodo = NO_ROMPE.has(name), local = [], ids = new Map();
    for (const p of pz.lista) {
      const id = this.piezas.length, a = p.aabb;
      const q = [rot2(a[0], a[2], r), rot2(a[3], a[5], r)];
      this.piezas.push({
        id, placed: this.placed.length, i: local.length, fija: p.fija || fijaTodo, clase: p.clase, color: p.color,
        hp: Math.round(MATERIALS[p.clase].hp * p.factor), solids: [], rota: false,
        aabb: [x + Math.min(q[0][0], q[1][0]), base + a[1], z + Math.min(q[0][1], q[1][1]), x + Math.max(q[0][0], q[1][0]), base + a[4], z + Math.max(q[0][1], q[1][1])],
      });
      local.push(id);
    }
    for (const [g, i] of pz.deGrupo) ids.set(g, i >= 0 ? local[i] : -1);
    const dePieza = (so, g) => { const id = ids.get(g) ?? -1; if (id >= 0) { so.pz = id; this.piezas[id].solids.push(so); } };
    // sólidos en coordenadas del mundo
    for (const s of P.solids) {
      const q = [rot2(s.x0, s.z0, r), rot2(s.x1, s.z1, r)];
      const w = { x0: x + Math.min(q[0][0], q[1][0]), x1: x + Math.max(q[0][0], q[1][0]), z0: z + Math.min(q[0][1], q[1][1]), z1: z + Math.max(q[0][1], q[1][1]), y0: base + s.y0, y1: base + s.y1 };
      if (s.up) { w.up = ROT_DIR[s.up][r & 3]; w.lo = base + (s.lo ?? s.y0); }
      if (s.vidrio) w.vidrio = true; // ventanas: frenan al jugador, no a las balas ni a la cámara
      dePieza(this.sol.addBox(w, name), s.g);
    }
    for (const cy of P.cyls) {
      const [cx, cz] = rot2(cy.x, cy.z, r);
      dePieza(this.sol.addCyl(x + cx, z + cz, cy.r, base + cy.y0, base + cy.y1, name), cy.g);
    }
    for (const { g, ...d } of P.puertas || []) {
      const [hx, hz] = rot2(d.hx, d.hz, r), pz = ids.get(g) ?? -1;
      if (pz >= 0) (this.piezas[pz].puertas ||= []).push(this.puertas.porId.size);
      this.puertas.agregar({ ...d, id: this.puertas.porId.size, pz, hx: x + hx, hz: z + hz, y0: base + d.y0, y1: base + d.y1, u: rot2(d.u[0], d.u[1], r).map(Math.round), n: rot2(d.n[0], d.n[1], r).map(Math.round) });
    }
    for (const l of P.loot) { const [lx, lz] = rot2(l.x, l.z, r); this.lootSpots.push({ x: x + lx, y: base + l.y, z: z + lz }); }
    for (const g of P.signs || []) { const [lx, lz] = rot2(g.x, g.z, r); this.signs.push({ ...g, x: x + lx, y: base + g.y, z: z + lz, r, pz: ids.get(g.g) ?? -1 }); }
    for (const ch of P.chests) { const [lx, lz] = rot2(ch.x, ch.z, r); this.chestSpots.push({ x: x + lx, y: base + ch.y, z: z + lz, rot: ((ch.rot + r) * Math.PI) / 2 }); }
    this.baseLoot = this.lootSpots.length;
    this.placed.push({ name, P, r, x, y: base, z, fp, town: town?.id, piezas: local, ids, lista: pz.lista });
  }

  // ---------- Piezas rompibles ----------
  // Rompe una pieza del mapa: deja de chocar y (en el cliente) desaparece de las mallas. Devuelve la pieza, o null.
  romperPieza(id) {
    const pz = this.piezas[id];
    if (!pz || pz.rota || pz.fija) return null;
    pz.rota = true;
    for (const s of pz.solids) this.sol.remove(s);
    if (this.lotePz) { this.lotePz.get(id)?.ocultar(id); for (const L of this.lotesChoque) L.ocultar(id); }
    this.ocultarCarteles(id);
    if (pz.puertas) for (const p of pz.puertas) { const d = this.puertas.quitar(p); if (d) this.puertas3d?.sacar(d); }
    return pz;
  }

  // Piezas de la misma estructura que quedan en el aire (sin llegar al piso por piezas sanas).
  piezasSinApoyo(id) {
    const pl = this.placed[this.piezas[id]?.placed];
    if (!pl?.lista) return [];
    if (!pl.vec) pl.vec = vecinasDe(pl.lista);
    const rotas = new Set();
    pl.piezas.forEach((gid, i) => { if (this.piezas[gid].rota) rotas.add(i); });
    return sinApoyo(pl.lista, pl.vec, rotas).map((i) => pl.piezas[i]).filter((gid) => !this.piezas[gid].fija);
  }

  // Postes de luz con cables a lo largo de las rutas asfaltadas, e indicadores a la salida de los pueblos.
  layoutPostes() {
    const libre = (x, z, minRoad) => {
      if (this.inTown(x, z, 4) || this.terrainHeight(x, z) < 0.8 || this.slopeAt(x, z) > 0.5) return false;
      if (this.gridVal(this.riverDist, x, z) < 10 || this.nearSolid(x, z, 1.6)) return false;
      if (this.bridges.some((b) => Math.hypot(b.x - x, b.z - z) < 22)) return false;
      for (const rb of this.ribbons) for (const [px, pz] of rb.pts) if (Math.hypot(px - x, pz - z) - rb.w / 2 < minRoad) return false;
      for (const pq of this.plazas) if (Math.hypot(pq.x - x, pq.z - z) - pq.r < minRoad) return false;
      return true;
    };
    const cerca = (x, z) => {
      let best = null, bd = Infinity;
      for (const t of this.pueblos) { const d = Math.hypot(t.x - x, t.z - z) - t.r; if (d < bd) { bd = d; best = t; } }
      return bd < 45 ? best : null;
    };
    const flecha = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2);
    const indicadores = [];
    for (const ru of this.rutas) {
      const path = catmull(ru.p, 3);
      const tan = (i) => { const [ax, az] = path[Math.max(0, i - 2)], [bx, bz] = path[Math.min(path.length - 1, i + 2)]; const L = Math.hypot(bx - ax, bz - az) || 1; return [(bx - ax) / L, (bz - az) / L]; };
      // indicadores en los dos extremos, del lado izquierdo de la ruta
      const ini = cerca(...path[0]), fin = cerca(...path[path.length - 1]);
      for (const [from, to, dirSign, order] of [[ini, fin, 1, path.map((_, i) => i)], [fin, ini, -1, path.map((_, i) => path.length - 1 - i)]]) {
        if (!from || !to || from === to) continue;
        for (const i of order) {
          const [px, pz] = path[i];
          if (this.inTown(px, pz, 8)) continue;
          const [tx, tz] = tan(i), sx = tx * dirSign, sz = tz * dirSign;
          const x = px + sz * (ru.w / 2 + 2.2), z = pz - sx * (ru.w / 2 + 2.2);
          if (indicadores.some((q) => Math.hypot(q[0] - x, q[1] - z) < 30) || !libre(x, z, 1.2)) break;
          indicadores.push([x, z]);
          this.place('indicador', { textos: [[to.name, flecha(sx, sz)], [from.name, flecha(-sx, -sz)]] }, x, z, 0, { pad: false }, null);
          break;
        }
      }
      if (ru.m !== 'asfalto') continue;
      // postes cada ~38 m del lado derecho, con cables entre vecinos
      let prev = null, acc = 0;
      for (let i = 1; i < path.length; i++) {
        acc += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
        if (acc < 38) continue;
        acc = 0;
        const [tx, tz] = tan(i), off = ru.w / 2 + 2.6;
        const x = path[i][0] - tz * off, z = path[i][1] + tx * off;
        if (!libre(x, z, 1.8)) { prev = null; continue; }
        const r = Math.abs(tx) > Math.abs(tz) ? 1 : 0;
        this.place('poste', {}, x, z, r, { pad: false }, null);
        const cur = this.placed[this.placed.length - 1];
        cur.aisl = [-0.9, 0, 0.9].map((lx) => { const [ax, az] = rot2(lx, 0, r); return [x + ax, cur.y + 7.62, z + az]; });
        if (prev && Math.hypot(prev.x - x, prev.z - z) < 60) this.cable(prev, cur);
        prev = cur;
      }
    }
  }

  // Cables con comba entre los puntos de amarre de dos postes (o torres). cabina: dónde cuelga una cabina (0..1).
  cable(A, B, { sagK = 0.018, r = 0.022, cabina = null } = {}) {
    const ux = B.x - A.x, uz = B.z - A.z, L = Math.hypot(ux, uz);
    const nx = -uz / L, nz = ux / L;
    const ord = (arr) => arr.slice().sort((p, q) => (p[0] * nx + p[2] * nz) - (q[0] * nx + q[2] * nz));
    const a = ord(A.aisl), b = ord(B.aisl);
    const P = new Plano();
    const sag = sagK * L, n = Math.max(10, Math.ceil(L / 4));
    const at = (w, t) => [a[w][0] + (b[w][0] - a[w][0]) * t - A.x, a[w][1] + (b[w][1] - a[w][1]) * t - 4 * sag * t * (1 - t) - A.y, a[w][2] + (b[w][2] - a[w][2]) * t - A.z];
    for (let w = 0; w < a.length; w++) {
      let last = null;
      for (let k = 0; k <= n; k++) {
        const p = at(w, k / n);
        if (last) P.tube(last, p, r, 'negro', 4);
        last = p;
      }
    }
    if (cabina !== null) {
      const [cx, cy, cz] = at(0, cabina);
      P.tube([cx, cy, cz], [cx, cy - 2.2, cz], 0.06, 'metal_osc', 5);
      P.cbox(cx, cy - 2.4, cz, 0.9, 0.2, 0.9, 'metal_osc', false);
      P.cbox(cx, cy - 4.5, cz, 2.0, 2.1, 1.8, 'rojo', false);
      P.cbox(cx, cy - 3.6, cz, 2.06, 0.8, 1.86, 'vidrio', false);
      P.cbox(cx, cy - 2.4 - 0.05, cz, 2.1, 0.12, 1.9, 'blanco', false);
    }
    this.placed.push({ name: 'cables', P, r: 0, x: A.x, y: A.y, z: A.z, fp: { x0: Math.min(A.x, B.x), x1: Math.max(A.x, B.x), z0: Math.min(A.z, B.z), z1: Math.max(A.z, B.z) } });
  }

  // Aplana exactamente la huella (así la puerta queda al ras del piso) y suaviza alrededor.
  flatten(fp, base, F) {
    const m = this.cell * 1.01;
    this.eachVertex(fp.x0 - m - F, fp.z0 - m - F, fp.x1 + m + F, fp.z1 + m + F, (k, x, z) => {
      const dx = Math.max(fp.x0 - m - x, 0, x - fp.x1 - m), dz = Math.max(fp.z0 - m - z, 0, z - fp.z1 - m);
      const d = Math.hypot(dx, dz);
      if (d <= 0) { this.heights[k] = base; this.locked[k] = 1; return; }
      if (this.locked[k]) return;
      const t = 1 - smoothstep(0, F, d);
      this.heights[k] = this.heights[k] * (1 - t) + base * t;
    });
  }

  inTown(x, z, pad = 0) { return this.pois.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + pad); }
  nearSolid(x, z, rad) {
    let hit = false;
    this.sol.near(x, z, rad, (s) => { if (!hit && x > s.x0 - rad && x < s.x1 + rad && z > s.z0 - rad && z < s.z1 + rad) hit = true; });
    // los autos estacionados también ocupan lugar (nada nace debajo de ellos)
    return hit || this.autoSpawns.some((a) => Math.abs(a.x - x) < rad + 2.3 && Math.abs(a.z - z) < rad + 2.3);
  }
  gridVal(arr, x, z) {
    const i = Math.min(this.N - 1, Math.max(0, this.gi(x))), j = Math.min(this.N - 1, Math.max(0, this.gi(z)));
    return arr[j * this.N + i];
  }

  *layoutTrees(rand) {
    const half = this.size / 2;
    const f = this.fraccion;
    for (let k = 0; k < 30000 && this.trees.length < 1300 * f; k++) {
      if (k % 500 === 499) yield;
      const x = (rand() - 0.5) * this.size, z = (rand() - 0.5) * this.size;
      const s = 0.8 + rand() * 0.7, r = rand() * Math.PI * 2, kind = rand();
      if (Math.hypot(x, z) > half) continue;
      const h = this.terrainHeight(x, z);
      if (h < 2.5 || h > 92 || this.slopeAt(x, z) > 0.55) continue;
      if (this.gridVal(this.roadDist, x, z) < 4 || this.gridVal(this.riverDist, x, z) < 7) continue;
      if (this.inTown(x, z, -6) || this.nearSolid(x, z, 4)) continue;
      const bio = this.biome(x, z, h);
      if (bio.des > 0.5) {
        if (this.cacti.length < 140 * f && kind < 0.5) this.cacti.push({ x, z, y: h, s: 0.8 + rand() * 0.6, r });
        continue;
      }
      if (bio.quarry > 0.2) continue;
      const forest = this.noise(x / 110 + 50, z / 110 + 50);
      if (forest < -0.05 && kind > 0.1) { if (this.bushes.length < 900 * f && kind < 0.5) this.bushes.push({ x, z, y: h, s: 0.6 + rand() * 0.8, r }); continue; }
      const tree = { x, z, y: h, s, r, pine: bio.snow > 0.2 || h > 38 || (kind < 0.35 && bio.sw < 0.2), alive: true };
      tree.circle = { x, z, r: 0.45 * s, bottom: h - 1, top: h + 7 * s, res: 'tree', idx: this.trees.length };
      this.circles.push(tree.circle);
      this.trees.push(tree);
    }
    // arbustos en los bordes de los pueblos
    for (let k = 0; k < 6000 && this.bushes.length < 1300 * f; k++) {
      if (k % 500 === 499) yield;
      const x = (rand() - 0.5) * this.size, z = (rand() - 0.5) * this.size;
      const h = this.terrainHeight(x, z);
      if (h < 2 || this.slopeAt(x, z) > 0.5 || this.gridVal(this.roadDist, x, z) < 2 || this.nearSolid(x, z, 1.5)) continue;
      const bio = this.biome(x, z, h);
      if (bio.des > 0.5 || bio.snow > 0.5 || bio.quarry > 0.3) continue;
      this.bushes.push({ x, z, y: h, s: 0.5 + rand() * 0.7, r: rand() * 6 });
    }
    for (const c of this.cacti) { c.circle = { x: c.x, z: c.z, r: 0.35 * c.s, bottom: c.y - 1, top: c.y + 3.2 * c.s }; this.circles.push(c.circle); }
  }

  *layoutRocks(rand) {
    for (let k = 0; k < 6000 && this.rocks.length < 320 * this.fraccion; k++) {
      if (k % 500 === 499) yield;
      const x = (rand() - 0.5) * this.size, z = (rand() - 0.5) * this.size;
      const s = 0.6 + rand() * 2.2, r = rand() * 6;
      const h = this.terrainHeight(x, z);
      if (h < 1 || this.gridVal(this.roadDist, x, z) < 3 || this.gridVal(this.riverDist, x, z) < 5) continue;
      if (this.inTown(x, z, -10) || this.nearSolid(x, z, s + 2)) continue;
      const bio = this.biome(x, z, h);
      if (rand() > 0.35 + bio.snow * 0.4 + bio.quarry * 0.6) continue;
      const rock = { x, z, y: h, s, r, alive: true };
      rock.circle = { x, z, r: s * 1.1, bottom: h - s, top: h + s * 0.75, res: 'rock', idx: this.rocks.length };
      this.circles.push(rock.circle);
      this.rocks.push(rock);
    }
  }

  // Altura interpolada igual que los triángulos de la malla.
  terrainHeight(x, z) {
    const half = this.size / 2;
    const N = this.res + 1;
    const fx = (x + half) / this.cell, fz = (z + half) / this.cell;
    const i = Math.max(0, Math.min(this.res - 1, Math.floor(fx)));
    const j = Math.max(0, Math.min(this.res - 1, Math.floor(fz)));
    const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
    const h00 = this.heights[j * N + i], h10 = this.heights[j * N + i + 1];
    const h01 = this.heights[(j + 1) * N + i], h11 = this.heights[(j + 1) * N + i + 1];
    if (u + v <= 1) return h00 + (h10 - h00) * u + (h01 - h00) * v;
    return h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
  }

  // Piso más alto debajo de (x,z) que se puede pisar desde la altura y (terreno, edificios o construcciones).
  // ignorar: un auto que no cuenta (el que está calculando su propio piso).
  groundHeight(x, z, y = Infinity, ignorar = null) {
    let h = this.terrainHeight(x, z);
    const s = this.sol.ground(x, z, y);
    if (s > h) h = s;
    for (const d of this.dinamicos) {
      if (d === ignorar) continue;
      const t = sueloAuto(d, x, z, y);
      if (t > h) h = t;
    }
    if (this.structs.size) this.structsCerca(x, z, 0.3, (st) => {
      if (st.type === 'pared') {
        // el canto de arriba de una pared (o el de una ventana baja) también se pisa
        for (const b of st.boxes) if (b.maxY > h && y >= b.maxY - ESCALON_PARED && x > b.minX - 0.12 && x < b.maxX + 0.12 && z > b.minZ - 0.12 && z < b.maxZ + 0.12) h = b.maxY;
        return;
      }
      const top = superficie(st, x, z);
      if (top !== null && y >= top - 1.2 && top > h) h = top;
    });
    return h;
  }

  // Parte de abajo más baja de una construcción por encima de la cabeza (que arrancó en `cabeza`), o Infinity.
  techoConstruido(x, z, cabeza) {
    let c = Infinity;
    this.structsCerca(x, z, 0, (st) => {
      if (st.type === 'pared') return;
      const top = superficie(st, x, z);
      if (top === null) return;
      const abajo = top - DEBAJO[st.type];
      if (abajo >= cabeza - 0.05 && abajo < c) c = abajo;
    });
    return c;
  }

  // Construcciones de las celdas que toca el cuadrado de lado 2r alrededor de (x, z).
  structsCerca(x, z, r, fn) {
    const i1 = Math.floor((x + r) / GRID), j1 = Math.floor((z + r) / GRID);
    for (let i = Math.floor((x - r) / GRID); i <= i1; i++) for (let j = Math.floor((z - r) / GRID); j <= j1; j++) {
      const l = this.celdas.get(`${i},${j}`);
      if (l) for (const s of l) fn(s);
    }
  }

  // Lo más alto que se puede pisar en (x, z) entre las alturas y0 e y1 (para trepar), o null. El terreno no cuenta.
  bordeEntre(x, z, y0, y1) {
    let h = this.sol.ground(x, z, y1 - STEP);
    for (const d of this.dinamicos) { const t = sueloAuto(d, x, z, y1); if (t <= y1 && t > h) h = t; }
    if (this.structs.size) this.structsCerca(x, z, 0.3, (st) => {
      if (st.type === 'pared') {
        for (const b of st.boxes) if (b.maxY > h && b.maxY <= y1 && x > b.minX - 0.12 && x < b.maxX + 0.12 && z > b.minZ - 0.12 && z < b.maxZ + 0.12) h = b.maxY;
        return;
      }
      const t = superficie(st, x, z);
      if (t !== null && t <= y1 && t > h) h = t;
    });
    return h >= y0 && h > this.terrainHeight(x, z) + 0.3 ? h : null;
  }

  ceilingHeight(x, z, feet) { return this.sol.ceiling(x, z, feet); }

  // Mueve un cuerpo (pies en pos) en pasos chicos: nunca atraviesa pisos, techos ni paredes aunque vaya rápido.
  moveBody(pos, vel, dt, radius = 0.45, height = 1.8) {
    const n = Math.min(40, Math.max(1, Math.ceil((Math.hypot(vel.x, vel.y, vel.z) * dt) / 0.25)));
    const h = dt / n;
    for (let k = 0; k < n; k++) {
      const prevY = pos.y;
      pos.x += vel.x * h; pos.y += vel.y * h; pos.z += vel.z * h;
      if (vel.y > 0) {
        const c = Math.min(this.sol.ceiling(pos.x, pos.z, prevY), this.structs.size ? this.techoConstruido(pos.x, pos.z, prevY + height) : Infinity);
        if (pos.y + height > c) { pos.y = Math.max(prevY, c - height); vel.y = 0; }
      }
      const g = this.groundHeight(pos.x, pos.z, Math.max(prevY, pos.y));
      if (pos.y < g) pos.y = g;
      this.collide(pos, radius, height);
    }
  }

  slopeAt(x, z) {
    const s = 4;
    const dx = this.terrainHeight(x + s, z) - this.terrainHeight(x - s, z);
    const dz = this.terrainHeight(x, z + s) - this.terrainHeight(x, z - s);
    return Math.hypot(dx, dz) / (2 * s);
  }

  insideHouse(x, z, pad = 3) { return this.nearSolid(x, z, pad); }

  // ---------- Mallas (sólo cliente) ----------
  build(scene) {
    this.scene = scene;
    const antes = new Set(scene.children);
    this.buildTerrain(scene);
    this.buildWater(scene);
    this.buildRoads(scene);
    this.buildStructures(scene);
    this.buildTrees(scene);
    this.buildPlants(scene);
    this.buildRocks(scene);
    this.pasto = new Pasto(scene, this);
    this.buildChests(scene);
    this.buildSigns(scene);
    // Lo que no se mueve nunca (terreno, agua, calles, casas, árboles, carteles): se calcula su matriz una vez y
    // three.js deja de recalcularla en cada cuadro (los cofres son grupos y siguen animándose).
    // También se anotan (estaticos) para que calidad.js no dibuje lo que queda más lejos que la distancia de dibujo.
    this.estaticos = [];
    for (const o of scene.children) {
      if (antes.has(o) || !(o.isMesh || o.isLine || o.isPoints) || o.children.length || this.chestMeshes?.includes(o)) continue;
      o.updateMatrix(); o.updateMatrixWorld(true);
      o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false;
      if (!o.userData.dinamica) this.estaticos.push(o); // lo de cerca lo prende y apaga actualizarVista
    }
  }

  terrainColor(x, z, y, slope, c) {
    const n = this.noise(x / 9, z / 9) * 0.5 + 0.5;
    const bio = this.biome(x, z, y);
    const road = this.gridVal(this.roadDist, x, z), river = this.gridVal(this.riverDist, x, z);
    if (y < -1.2 && bio.sw < 0.3) c.copy(COL.seabed);
    else if (y < 2.2 && bio.sw < 0.3) c.copy(COL.sand);
    else {
      c.copy(COL.grass).lerp(COL.grass2, n);
      if (bio.sw > 0) c.lerp(COL.mud, smoothstep(0.2, 0.6, bio.sw) * (0.5 + n * 0.5));
      if (bio.des > 0) c.lerp(COL.desert, smoothstep(0.2, 0.7, bio.des)).lerp(COL.desert2, bio.des * n * 0.5);
      if (y > 24) c.lerp(COL.alpine, smoothstep(24, 60, y) * 0.45 * (1 - bio.snow));
      if (slope > 0.42) c.lerp(bio.quarry > 0.2 ? COL.redrock : COL.rock, smoothstep(0.42, 0.62, slope));
      if (bio.quarry > 0) c.lerp(n > 0.5 ? COL.redrock : COL.redrock2, smoothstep(0, 0.5, bio.quarry));
      if (bio.snow > 0) {
        // nieve con matices: zonas azuladas (viento y sombra) y, lejos de las casas, algunas rocas que asoman
        const v = this.noise(x / 26 - 9, z / 26 + 2), r = this.noise(x / 22 + 7, z / 22 - 4);
        const lejos = smoothstep(0, 25, Math.min(...this.pois.map((t) => Math.hypot(t.x - x, t.z - z) - t.r)));
        c.lerp(COL.snow, bio.snow * (0.8 + 0.2 * smoothstep(0.3, 0.7, n + bio.snow - 0.5)));
        c.lerp(COL.snowsh, bio.snow * smoothstep(-0.08, 0.12, v) * 0.8);
        c.lerp(n > 0.5 ? COL.rock : COL.rock2, bio.snow * Math.max(smoothstep(0.7, 1.1, slope), smoothstep(0.17, 0.23, r) * 0.85 * lejos));
      }
      if (road < 2.5) c.lerp(COL.dirt, (1 - smoothstep(0, 2.5, road)) * 0.3);
      if (river < 7) c.lerp(COL.mud, (1 - smoothstep(3, 7, river)) * 0.8);
    }
    c.offsetHSL(0, 0, (n - 0.5) * 0.04);
    return c;
  }

  // Libera la memoria de la placa de lo que armó build() (partida nueva en la misma sala). Los cofres son
  // modelos compartidos y se quedan.
  liberar() {
    for (const o of this.estaticos || []) {
      o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
      for (const m of [].concat(o.material)) { m.map?.dispose(); m.dispose(); }
    }
    this.htex?.dispose();
    this.pasto?.liberar();
    olvidarSuelos(); olvidarVegetacion();
  }

  // Color de base (rgb en c) y pesos de las capas del suelo en un vértice: [arena, tierra, roca, nieve]. El shader
  // (terreno.js) corre el borde de cada capa con ruido, así ninguna termina en triángulos.
  capasSuelo(x, z, y, slope, c) {
    const n = this.noise(x / 9, z / 9) * 0.5 + 0.5, n2 = this.noise(x / 46 + 13, z / 46 - 5) * 0.5 + 0.5;
    const bio = this.biome(x, z, y);
    const road = this.gridVal(this.roadDist, x, z), river = this.gridVal(this.riverDist, x, z);
    const seco = 1 - smoothstep(0.15, 0.45, bio.sw);
    c.copy(COL.pasto).lerp(COL.pasto2, n * 0.55 + n2 * 0.45);
    if (bio.sw > 0) c.lerp(COL.barro, smoothstep(0.15, 0.6, bio.sw) * (0.55 + n * 0.45));
    if (y > 24) c.lerp(COL.alpino, smoothstep(24, 60, y) * 0.55);
    if (bio.quarry > 0) c.lerp(n > 0.5 ? COL.redrock : COL.redrock2, smoothstep(0.1, 0.16, bio.quarry));
    let arena = Math.max((1 - smoothstep(1.2, 3.3, y)) * seco, smoothstep(0.15, 0.75, bio.des));
    let tierra = Math.max((1 - smoothstep(-0.6, 2.6, road)) * 0.62, (1 - smoothstep(4, 9, river)) * 0.8 * seco, smoothstep(0, 0.06, bio.quarry) * 0.95);
    let roca = Math.max(smoothstep(0.1, 0.24, bio.quarry) * 0.85, smoothstep(0.3, 0.55, slope));
    let nieve = bio.snow;
    if (nieve > 0) {
      const r = this.noise(x / 22 + 7, z / 22 - 4);
      const lejos = smoothstep(0, 25, Math.min(...this.pois.map((t) => Math.hypot(t.x - x, t.z - z) - t.r)));
      const asoma = smoothstep(0.17, 0.25, r) * lejos;
      roca = Math.max(roca, asoma * 0.9); nieve *= 1 - asoma * 0.75;
      tierra *= 1 - bio.snow * 0.7;
    }
    return [arena, tierra, roca, nieve];
  }

  // El terreno va en trozos de TROZO_TERRENO celdas por lado (200 m): three.js descarta los que quedan fuera de la
  // pantalla y calidad.js los que quedan más lejos que la distancia de dibujo. Los bordes de los trozos comparten los
  // mismos vértices y las normales salen de la grilla entera: no quedan rendijas ni uniones a la vista. La diagonal de
  // cada celda es la misma que usan terrainHeight y rayTerrain. terrainColors guarda los colores en el orden de siempre
  // (celda por celda, 6 vértices) para el mapa (mapaHud.js).
  buildTerrain(scene) {
    const N = this.N, H = this.heights, cell = this.cell, half = this.size / 2;
    const T = TROZO_TERRENO, nt = Math.ceil(this.res / T);
    const at = (i, j) => H[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];
    const nor = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), peso = new Uint8Array(N * N * 4);
    const c = new THREE.Color(), nv = new THREE.Vector3();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      nv.set(at(i - 1, j) - at(i + 1, j), cell * 2, at(i, j - 1) - at(i, j + 1)).normalize();
      nor[k * 3] = nv.x; nor[k * 3 + 1] = nv.y; nor[k * 3 + 2] = nv.z;
      const w = this.capasSuelo(-half + i * cell, -half + j * cell, H[k], 1 - nv.y, c);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      for (let q = 0; q < 4; q++) peso[k * 4 + q] = Math.round(Math.min(1, Math.max(0, w[q])) * 255);
    }
    // colores para el mapa (un color por triángulo)
    this.terrainColors = new Float32Array(this.res * this.res * 18);
    let o = 0;
    for (let j = 0; j < this.res; j++) for (let i = 0; i < this.res; i++) {
      const x = -half + i * cell, z = -half + j * cell, a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1);
      // la normal de cada triángulo: (-dh/dx, 1, -dh/dz)
      for (const [y, sx, sz, f] of [[(a + d + b) / 3, b - a, d - a, 1 / 3], [(d + e + b) / 3, e - d, e - b, 2 / 3]]) {
        const slope = 1 - 1 / Math.hypot(sx / cell, 1, sz / cell);
        this.terrainColor(x + cell * f, z + cell * f, y, slope, c);
        for (let q = 0; q < 3; q++) { this.terrainColors[o++] = c.r; this.terrainColors[o++] = c.g; this.terrainColors[o++] = c.b; }
      }
    }
    const M = T + 1, idx = new Uint16Array(T * T * 6);
    for (let j = 0, q = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const a = j * M + i, b = a + 1, d = a + M, e = d + 1;
      idx.set([a, d, b, d, e, b], q); q += 6;
    }
    const indice = new THREE.BufferAttribute(idx, 1), mat = materialTerreno();
    this.terrenoTrozos = [];
    for (let tj = 0; tj < nt; tj++) for (let ti = 0; ti < nt; ti++) {
      const P = new Float32Array(M * M * 3), Q = new Float32Array(M * M * 3), C = new Float32Array(M * M * 3), W = new Uint8Array(M * M * 4);
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
        const gi = ti * T + i, gj = tj * T + j, k = gj * N + gi, v = j * M + i;
        P[v * 3] = -half + gi * cell; P[v * 3 + 1] = H[k]; P[v * 3 + 2] = -half + gj * cell;
        for (let q = 0; q < 3; q++) { Q[v * 3 + q] = nor[k * 3 + q]; C[v * 3 + q] = col[k * 3 + q]; }
        for (let q = 0; q < 4; q++) W[v * 4 + q] = peso[k * 4 + q];
      }
      const geo = new THREE.BufferGeometry();
      geo.setIndex(indice);
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
      geo.setAttribute('peso', new THREE.BufferAttribute(W, 4, true));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      // las calles, después el terreno y al final el cielo (ambiente.js): lo que ya quedó tapado no se vuelve a pintar
      mesh.renderOrder = 2;
      scene.add(mesh);
      this.terrenoTrozos.push(mesh);
    }
  }

  buildWater(scene) {
    const geo = new THREE.PlaneGeometry(this.size * 6, this.size * 6, 1, 1);
    geo.rotateX(-Math.PI / 2);
    // Profundidad (R) y ciénaga (G) por vértice de la grilla: color según profundidad y espuma en la orilla.
    const N = this.N, data = new Uint8Array(N * N * 4), half = this.size / 2;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, d = Math.min(20, Math.max(-4, -this.heights[k]));
      data[k * 4] = Math.round(((d + 4) / 24) * 255);
      data[k * 4 + 1] = Math.round(Math.min(1, this.swamp(-half + i * this.cell, -half + j * this.cell) * 1.3) * 255);
      data[k * 4 + 3] = 255;
    }
    const htex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    htex.magFilter = THREE.LinearFilter; htex.minFilter = THREE.LinearFilter; htex.needsUpdate = true;
    this.htex = htex;
    this.water = new THREE.Mesh(geo, materialMar({ htex, half, cell: this.cell, N }));
    this.water.position.y = SEA_LEVEL;
    scene.add(this.water);
    const { pos, rio, idx } = this.cintaRio();
    const rg = new THREE.BufferGeometry();
    rg.setIndex(idx);
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    rg.setAttribute('rio', new THREE.Float32BufferAttribute(rio, 4));
    this.rio = new THREE.Mesh(rg, materialRio());
    scene.add(this.rio);
  }

  // Agua del río (sin escena, para poder probarla): en cada punto del cauce el nivel queda por debajo de la orilla más
  // baja y la cinta se abre a cada lado hasta donde toca el terreno, así nunca queda agua colgando en el aire.
  // rio = [profundidad, metros a lo largo, de lado a lado (m), cuánto falta para la desembocadura (0 a 1)].
  cintaRio() {
    const { path, water } = this.river, n = path.length, MAX = RIO.w * 0.5 + 9, PASO = 0.5;
    const dir = path.map((_, i) => {
      const [ax, az] = path[Math.max(0, i - 2)], [bx, bz] = path[Math.min(n - 1, i + 2)], L = Math.hypot(bx - ax, bz - az) || 1;
      return [-(bz - az) / L, (bx - ax) / L];
    });
    const alt = (i, s) => this.terrainHeight(path[i][0] + dir[i][0] * s, path[i][1] + dir[i][1] * s);
    const nivel = path.map((_, i) => {
      let a = -1e9, b = -1e9;
      for (let s = 1; s <= MAX; s += PASO) { a = Math.max(a, alt(i, s)); b = Math.max(b, alt(i, -s)); }
      return Math.max(0.03, alt(i, 0) + 0.12, Math.min(water[i], a - 0.12, b - 0.12));
    });
    for (let i = 1; i < n; i++) nivel[i] = Math.min(nivel[i], nivel[i - 1]); // el agua no sube
    const suave = nivel.map((v, i) => Math.min(v, ((nivel[i - 1] ?? v) + v + (nivel[i + 1] ?? v)) / 3));
    const pos = [], rio = [], idx = [], K = 8; // K tiras a lo ancho
    let largo = 0;
    for (let i = 0; i < n; i++) {
      if (i) largo += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      const y = suave[i];
      const orilla = (lado) => { let s = 0.5; while (s < MAX && alt(i, s * lado) < y) s += PASO; return Math.min(MAX, s + 0.25) * lado; };
      const s0 = orilla(-1), s1 = orilla(1), fin = Math.min(1, (n - 1 - i) / 14);
      for (let k = 0; k <= K; k++) {
        const s = s0 + ((s1 - s0) * k) / K, x = path[i][0] + dir[i][0] * s, z = path[i][1] + dir[i][1] * s;
        pos.push(x, y, z);
        rio.push(k === 0 || k === K ? 0 : Math.max(0, y - this.terrainHeight(x, z)), largo, s, fin);
        if (i && k) { const v = i * (K + 1) + k, u = v - K - 1; idx.push(u - 1, u, v, u - 1, v, v - 1); }
      }
    }
    return { pos, rio, idx, nivel: suave };
  }

  // ¿El punto está sobre el tablero de un puente? (ahí no se dibuja la calle: el tablero la reemplaza)
  enPuente(x, z, margen = 0) {
    for (const b of this.bridges || []) {
      const [ax, az] = b.rot === 1 ? [1, 0] : [0, 1], dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx * ax + dz * az) < b.L / 2 + margen && Math.abs(-dx * az + dz * ax) < (b.w + 1) / 2 + 0.5 + margen) return true;
    }
    return false;
  }

  // Tramo [t0, t1] del segmento i..i+1 de la cinta que queda fuera de los puentes (o null si está todo sobre uno).
  tramoFueraDePuente(pts, i) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const ia = this.enPuente(ax, az), ib = this.enPuente(bx, bz);
    if (!ia && !ib) return [0, 1];
    if (ia && ib) return null;
    let lo = 0, hi = 1; // bisección hasta el borde del puente
    for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (this.enPuente(ax + (bx - ax) * m, az + (bz - az) * m) === ia) lo = m; else hi = m; }
    return ia ? [hi, 1] : [0, lo];
  }

  // Discos que redondean las calles: plazoletas de remate, puntas y esquinas (tapan los huecos en forma de cuña
  // que dejan dos cintas que se juntan en ángulo). Cada disco va un poco más abajo que su calle.
  discosCalles() {
    if (this._discos) return this._discos;
    const out = [], rbs = this.ribbons;
    const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    for (const pq of this.plazas) {
      if (pq.vereda) out.push({ x: pq.x, z: pq.z, r: pq.r + 2.5, off: 0.042, m: 'vereda' });
      out.push({ x: pq.x, z: pq.z, r: pq.r, off: pq.rb.off - 0.004, m: pq.m });
    }
    rbs.forEach((rb, idx) => {
      const pts = rb.pts, n = pts.length;
      for (const i of [0, n - 1]) {
        const p = pts[i];
        if (this.enPuente(p[0], p[1], 0.5) || this.plazas.some((pq) => pq.rb === rb && d2([pq.x, pq.z], p) < 0.5)) continue;
        if (rb.under) {
          // la vereda se redondea sólo donde dobla o se cruza con otra vereda (no a la salida del pueblo)
          if (!rbs.some((o) => o !== rb && o.under && distPoly(p, o.pts) < o.w / 2)) continue;
          out.push({ x: p[0], z: p[1], r: rb.w / 2, off: 0.042, m: rb.m });
          continue;
        }
        // una plaza ancha que termina sobre una calle más angosta no se redondea (se saldría de la plaza)
        if (rbs.some((o) => o !== rb && !o.under && o.w < rb.w && distPoly(p, o.pts) < o.w / 2)) continue;
        // dos calles que siguen una en la otra: la tapa la pone sólo la de más arriba
        const otra = rbs.some((o, j) => o !== rb && !o.under && (o.off > rb.off || (o.off === rb.off && j < idx)) && Math.min(d2(o.pts[0], p), d2(o.pts[o.pts.length - 1], p)) < Math.min(o.w, rb.w) / 2);
        if (!otra) out.push({ x: p[0], z: p[1], r: rb.w / 2, off: rb.off - 0.004, m: rb.m });
      }
      // esquinas: donde la cinta dobla más de 20° el ancho se angosta; un disco lo completa
      for (let i = 1; i < n - 1; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i], [cx, cz] = pts[i + 1];
        const u = Math.atan2(bz - az, bx - ax), v = Math.atan2(cz - bz, cx - bx);
        let da = Math.abs(v - u); if (da > Math.PI) da = 2 * Math.PI - da;
        if (da > 0.35 && !this.enPuente(bx, bz, 0.5)) out.push({ x: bx, z: bz, r: rb.w / 2, off: rb.under ? 0.042 : rb.off - 0.006, m: rb.m });
      }
    });
    return (this._discos = out);
  }

  // Triángulos de las calles (sin Three.js, para poder probarlos): pos = [x,y,z,...] y mat = material de cada triángulo.
  trisCalles() {
    if (this._tris) return this._tris;
    const pos = [], mat = [], via = []; // via: por vértice, de lado a lado (-1..1) y medio ancho (m), para el shader
    const tri = (m, ...ps) => { for (const p of ps) { pos.push(p[0], p[1], p[2]); via.push(p[3] ?? 0, p[4] ?? 1); } mat.push(m); };
    this.ribbons.forEach((rb) => {
      const off = rb.off;
      const pts = rb.pts;
      // dirección de la cinta en el punto i (promedio de los dos tramos)
      const dir = (i) => {
        const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)];
        const L = Math.hypot(bx - ax, bz - az) || 1;
        return [(bx - ax) / L, (bz - az) / L];
      };
      // borde de la cinta a la altura t del tramo i..i+1, corrido s a un costado
      const edge = (i, s, t = 0) => {
        const [ax, az] = pts[i], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)];
        const da = dir(i), db = dir(Math.min(pts.length - 1, i + 1));
        let dx = da[0] + (db[0] - da[0]) * t, dz = da[1] + (db[1] - da[1]) * t;
        const L = Math.hypot(dx, dz) || 1;
        dx /= L; dz /= L;
        const x = ax + (bx - ax) * t - dz * s, z = az + (bz - az) * t + dx * s;
        return [x, this.terrainHeight(x, z) + off, z, s / (rb.w / 2), rb.w / 2];
      };
      for (let i = 0; i < pts.length - 1; i++) {
        const w = rb.w / 2;
        const tr = this.tramoFueraDePuente(pts, i);
        if (!tr) continue;
        const [t0, t1] = tr;
        const ea = (s) => edge(i, s, t0), eb = (s) => edge(i, s, t1);
        // en celdas de 1,5 m a lo largo y 2 m a lo ancho como mucho: la cinta sigue el terreno (la grilla es de 4 m)
        // y no asoma el pasto por el medio
        const segL = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) * (t1 - t0);
        const steps = Math.max(1, Math.ceil(segL / 1.5)), lanes = Math.max(1, Math.ceil(rb.w / 2));
        for (let st = 0; st < steps; st++) {
          const ta = t0 + ((t1 - t0) * st) / steps, tb = t0 + ((t1 - t0) * (st + 1)) / steps;
          for (let l = 0; l < lanes; l++) {
            const s0 = w - (2 * w * l) / lanes, s1 = w - (2 * w * (l + 1)) / lanes;
            const a = edge(i, s0, ta), b = edge(i, s1, ta), d = edge(i, s1, tb), e = edge(i, s0, tb);
            tri(rb.m, a, b, d); tri(rb.m, a, d, e);
          }
        }
        // la línea del medio no se pinta en los primeros y últimos metros (en los cruces se juntarían varias)
        if (rb.m === 'asfalto' && rb.w >= 6 && i % 3 === 0 && i >= 4 && i < pts.length - 5) {
          const a2 = ea(0.12), b2 = ea(-0.12), d2 = eb(-0.12), e2 = eb(0.12);
          for (const p of [a2, b2, d2, e2]) p[1] += 0.01;
          tri('linea', a2, b2, d2); tri('linea', a2, d2, e2);
        }
      }
    });
    // discos (en anillos, para que sigan el terreno)
    for (const q of this.discosCalles()) {
      const seg = Math.max(14, Math.min(48, Math.ceil((q.r * Math.PI * 2) / 1.5))), rings = Math.max(1, Math.ceil(q.r / 1.5));
      const at = (k, j) => {
        if (k === 0) return [q.x, this.terrainHeight(q.x, q.z) + q.off, q.z, 0, q.r];
        const a = (j / seg) * Math.PI * 2, rr = (q.r * k) / rings, x = q.x + Math.cos(a) * rr, z = q.z + Math.sin(a) * rr;
        return [x, this.terrainHeight(x, z) + q.off, z, k / rings, q.r];
      };
      for (let k = 0; k < rings; k++) for (let j = 0; j < seg; j++) {
        const p0 = at(k, j), p1 = at(k, j + 1), p2 = at(k + 1, j + 1), p3 = at(k + 1, j);
        if (k === 0) tri(q.m, p0, p2, p3);
        else { tri(q.m, p0, p1, p2); tri(q.m, p0, p2, p3); }
      }
    }
    return (this._tris = { pos, mat, via });
  }

  // Calles en trozos de 200 m (los mismos que el terreno), para no dibujar todas las de la isla en cada cuadro.
  buildRoads(scene) {
    const { pos, mat, via } = this.trisCalles();
    const trozos = new Map(), cache = {}, c = new THREE.Color(), T = TROZO_TERRENO * this.cell;
    for (let t = 0; t < mat.length; t++) {
      const m = mat[t], o = t * 9, k = `${Math.floor(pos[o] / T)},${Math.floor(pos[o + 2] / T)}`;
      if (!cache[m]) { c.set(m === 'linea' ? '#f7f1df' : CALLE_COLOR[m] || '#888'); cache[m] = [c.r, c.g, c.b]; }
      if (!trozos.has(k)) trozos.set(k, { p: [], c: [], v: [] });
      const tz = trozos.get(k);
      // todas las caras para arriba: la normal de una cinta puede salir para abajo y quedaría a oscuras
      const e1x = pos[o + 3] - pos[o], e1z = pos[o + 5] - pos[o + 2], e2x = pos[o + 6] - pos[o], e2z = pos[o + 8] - pos[o + 2];
      for (const q of e1z * e2x - e1x * e2z > 0 ? [0, 1, 2] : [0, 2, 1]) {
        tz.p.push(pos[o + q * 3], pos[o + q * 3 + 1], pos[o + q * 3 + 2]);
        tz.c.push(...cache[m]);
        tz.v.push(via[(t * 3 + q) * 2], 0, VIA[m] ?? 2, via[(t * 3 + q) * 2 + 1]);
      }
    }
    const material = materialCalles();
    this.callesTrozos = [];
    for (const tz of trozos.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(tz.p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(tz.c, 3));
      g.setAttribute('via', new THREE.Float32BufferAttribute(tz.v, 4));
      const nn = new Float32Array(tz.p.length), nv = new THREE.Vector3();
      for (let i = 0; i < nn.length; i += 3) { this.normalSuelo(tz.p[i], tz.p[i + 2], nv); nn[i] = nv.x; nn[i + 1] = nv.y; nn[i + 2] = nv.z; }
      g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, material);
      m.receiveShadow = true;
      m.renderOrder = 1;
      scene.add(m);
      this.callesTrozos.push(m);
    }
  }

  // Suelo y agua con el material de siempre o con el mate, más barato (terreno.js). Lo elige calidad.js.
  materialesSuelo(sueloMate, aguaMate) {
    const poner = (o, mate) => { const bueno = (o.userData.bueno ??= o.material); o.material = mate ? matMate(bueno) : bueno; };
    for (const o of [...this.terrenoTrozos, ...this.callesTrozos]) poner(o, sueloMate);
    for (const o of [this.water, this.rio]) if (o) poner(o, aguaMate);
  }

  // Normal suave del terreno en un punto.
  normalSuelo(x, z, out) {
    const d = this.cell * 0.75;
    return out.set(this.terrainHeight(x - d, z) - this.terrainHeight(x + d, z), d * 2, this.terrainHeight(x, z - d) - this.terrainHeight(x, z + d)).normalize();
  }

  buildStructures(scene) {
    const mats = materialesMapa();
    const CH = 160;
    const chunks = new Map();
    const lote = (x, z) => {
      const k = `${Math.floor(x / CH)},${Math.floor(z / CH)}`;
      if (!chunks.has(k)) chunks.set(k, new Lote({ tandas: true }));
      return chunks.get(k);
    };
    const M = new THREE.Matrix4(), R = new THREE.Matrix4();
    const rand = rng(MAP_SEED + 7);
    this.lotePz = new Map(); // pieza -> lote donde están sus triángulos
    for (const p of this.placed) {
      M.makeTranslation(p.x, p.y, p.z).multiply(R.makeRotationY((p.r * Math.PI) / 2));
      const L = lote(p.x, p.z);
      let piezaDe = null;
      if (p.ids) {
        piezaDe = new Map();
        for (const [g, id] of p.ids) if (id >= 0 && !this.piezas[id].fija) piezaDe.set(g, id);
        for (const id of p.piezas) this.lotePz.set(id, L);
      }
      L.plano(p.P, M, { jitter: (rand() - 0.5) * 0.04, piezaDe });
    }
    this.puertas3d = new Puertas3d(scene, this, mats);
    this.mallasFinas = [];
    for (const L of chunks.values()) for (const m of L.meshes(mats)) {
      scene.add(m);
      m.geometry.computeBoundingBox();
      if (m.userData.tandas[0] < m.userData.tandas[2]) this.mallasFinas.push(m);
    }
    // Malla invisible con los sólidos exactos: la usan los disparos y la cámara (cada triángulo sabe de qué pieza es).
    const hidden = new THREE.MeshBasicMaterial({ visible: false });
    const cols = new Map();
    const I = new THREE.Matrix4();
    for (const s of this.sol.list) {
      if (s.dead || s.vidrio) continue;
      const k = `${Math.floor(((s.x0 + s.x1) / 2) / CH)},${Math.floor(((s.z0 + s.z1) / 2) / CH)}`;
      if (!cols.has(k)) cols.set(k, new Lote({ porTri: true }));
      const L = cols.get(k);
      L.marca = s.pz ?? -1;
      if (s.cyl) L.part({ t: 'cyl', x: s.x, y: s.y0, z: s.z, r: s.r, r2: s.r, h: s.y1 - s.y0, seg: 10, m: 'hormigon' }, I, 0);
      else if (s.up) L.part({ t: 'ramp', a: [s.x0, s.y0, s.z0, s.x1, s.y1, s.z1], up: s.up, lo: s.lo, m: 'hormigon' }, I, 0);
      else L.part({ t: 'box', a: [s.x0, s.y0, s.z0, s.x1, s.y1, s.z1], m: 'hormigon' }, I, 0);
    }
    this.lotesChoque = [...cols.values()];
    for (const L of this.lotesChoque) for (const m of L.meshes({ s: hidden, m: hidden, v: hidden, e: hidden })) {
      m.castShadow = false; m.receiveShadow = false;
      scene.add(m);
      this.solidMeshes.push(m);
      this.camMeshes.push(m);
    }
  }

  // De lejos no se dibujan las partes de los edificios que ocuparían menos de PIXEL_FINO píxeles (molduras, patas de
  // mesa, tornillos): con más resolución o con la mira puesta se ven desde más lejos. alto = píxeles de alto del dibujo.
  detalleFino(camera, alto, pixel = PIXEL_FINO) {
    const K = (alto / 2) / Math.tan((camera.fov * Math.PI) / 360) * (camera.zoom || 1) / pixel, p = camera.position;
    const lejos = [TANDAS[1] * K, TANDAS[2] * K];
    for (const m of this.mallasFinas || []) {
      if (!m.visible) continue;
      const d = m.geometry.boundingBox.distanceToPoint(p), t = m.userData.tandas;
      const n = t[d > lejos[0] ? 0 : d > lejos[1] ? 1 : 2];
      if (m.geometry.drawRange.count !== n) m.geometry.setDrawRange(0, n);
    }
  }

  // Carteles (nombres de pueblos e indicadores de caminos): texto dibujado en un canvas, en las dos caras.
  // Textos de carteles, indicadores y negocios: todos en una sola imagen y una sola malla (una llamada de dibujo).
  buildSigns(scene) {
    this.carteles = null;
    if (typeof document === 'undefined' || !this.signs.length) return;
    const ANCHO = 2048, CW = 340, M = 4, celdas = new Map(), caras = [];
    for (const g of this.signs) {
      const ang = ((g.r + (g.face || 0)) * Math.PI) / 2;
      const nx = Math.sin(ang), nz = Math.cos(ang); // normal de la cara del frente
      // ¿la flecha del frente apunta a la derecha? (derecha de quien mira el frente = (cos, -sin))
      let right = true;
      if (g.dir) { const [wx, wz] = rot2(g.dir[0], g.dir[1], g.r); right = wx * Math.cos(ang) - wz * Math.sin(ang) > 0; }
      for (const side of g.una ? [1] : [1, -1]) {
        const flip = g.dir ? (side === 1 ? !right : right) : false;
        const text = g.dir ? (flip ? `◀  ${g.text}` : `${g.text}  ▶`) : g.text;
        const h = Math.max(40, Math.round((CW * g.h) / g.w)), k = [text, g.color, g.ink, h].join('|');
        if (!celdas.has(k)) celdas.set(k, { text, h, color: g.color, ink: g.ink });
        caras.push({ g, k, x: g.x + nx * (g.d + 0.01) * side, y: g.y - g.h / 2, z: g.z + nz * (g.d + 0.01) * side, nx: nx * side, nz: nz * side });
      }
    }
    // se acomodan en filas, de la más alta a la más baja
    let fx = 0, fy = 0, fila = 0;
    for (const c of [...celdas.values()].sort((p, q) => q.h - p.h)) {
      if (fx + CW > ANCHO) { fx = 0; fy += fila + M; fila = 0; }
      c.x = fx; c.y = fy; fx += CW + 1; fila = Math.max(fila, c.h);
    }
    const cv = document.createElement('canvas');
    cv.width = ANCHO; cv.height = Math.ceil((fy + fila) / 64) * 64;
    const ctx = cv.getContext('2d');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const c of celdas.values()) {
      ctx.fillStyle = c.color; ctx.fillRect(c.x, c.y, CW, c.h);
      ctx.strokeStyle = c.ink; ctx.globalAlpha = 0.85; ctx.lineWidth = Math.max(3, c.h * 0.05);
      ctx.strokeRect(c.x + ctx.lineWidth * 1.3, c.y + ctx.lineWidth * 1.3, CW - ctx.lineWidth * 2.6, c.h - ctx.lineWidth * 2.6);
      ctx.globalAlpha = 1; ctx.fillStyle = c.ink;
      let fs = Math.round(c.h * 0.58);
      const letra = () => { ctx.font = `bold ${fs}px system-ui, sans-serif`; };
      for (letra(); ctx.measureText(c.text).width > CW - 34 && fs > 10; letra()) fs -= 1;
      ctx.fillText(c.text, c.x + CW / 2, c.y + c.h / 2 + fs * 0.06);
    }
    const pos = [], nor = [], uv = [], idx = [], deCartel = new Map();
    caras.forEach((q, i) => {
      const c = celdas.get(q.k), rx = q.nz, rz = -q.nx, w = q.g.w / 2, h = q.g.h / 2; // (rx, rz) = derecha de quien lo mira
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(q.x + rx * w * a, q.y + h * b, q.z + rz * w * a); nor.push(q.nx, 0, q.nz);
        uv.push((c.x + (a > 0 ? CW - 1 : 1)) / ANCHO, 1 - (c.y + (b > 0 ? 1 : c.h - 1)) / cv.height);
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      if (q.g.pz >= 0) { if (!deCartel.has(q.g.pz)) deCartel.set(q.g.pz, []); deCartel.get(q.g.pz).push(i); }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t }));
    mesh.name = 'carteles';
    this.carteles = { mesh, deCartel };
    scene.add(mesh);
  }

  // Saca el texto de los carteles que estaban en una pieza rota.
  ocultarCarteles(id) {
    const lista = this.carteles?.deCartel.get(id);
    if (!lista) return;
    const p = this.carteles.mesh.geometry.attributes.position;
    for (const i of lista) for (let k = 0; k < 4; k++) p.setXYZ(i * 4 + k, 0, -500, 0);
    p.needsUpdate = true;
  }

  // Árboles (vegetacion.js): la especie, el color y la nieve salen del lugar. `bosque` los dibuja con dos detalles y
  // aparte van las mallas de choque, invisibles, con las que se tiran los rayos del pico y los disparos.
  buildTrees(scene) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), eu = new THREE.Euler();
    this.instancias = [];
    this.bosque = null;
    const lista = this.trees.map((t, i) => {
      const bio = this.biome(t.x, t.z, t.y), esp = especieDe(t, bio, this.noise), cols = ESPECIES[esp].colores;
      q.setFromEuler(eu.set(0, t.r, 0));
      sc.set(t.s * (t.sxz || 1), t.s * (t.sy || 1), t.s * (t.sxz || 1));
      // el tronco baja hasta el punto más bajo de su pie: en las laderas quedaba en el aire
      const pie = Math.min(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => this.terrainHeight(t.x + a * 0.45 * t.s, t.z + b * 0.45 * t.s)));
      p.set(t.x, Math.max(t.y - 0.6, Math.min(t.y - 0.08, pie + 0.1)), t.z);
      t.matrix = m.compose(p, q, sc).clone();
      const color = new THREE.Color(cols[Math.floor(Math.abs(Math.sin(t.x * 3.7 + t.z * 1.9)) * 997) % cols.length]);
      color.offsetHSL(this.noise(t.x / 60, t.z / 60) * 0.025, 0, this.noise(t.z / 25, t.x / 25) * 0.05);
      return { x: t.x, z: t.z, esp, matriz: t.matrix, color, nieve: smoothstep(0.15, 0.6, bio.snow), vivo: true };
    });
    this.bosque = new Bosque(scene, lista, { zona: ZONA_INST, tope: 90 });
    this.instancias.push(...this.bosque.mallas);
    this.choques(scene, 'tree', this.trees, (i) => (['pino', 'palmera', 'alamo'].includes(lista[i].esp) ? lista[i].esp : 'roble'), geoChoque);
  }

  // Mallas de choque instanciadas por zona y forma. Cada árbol o roca guarda en `hit` su [malla, instancia].
  choques(scene, kind, lista, forma, armar) {
    const mat = new THREE.MeshBasicMaterial({ visible: false }), geos = {};
    for (const zona of porZona(lista.map((_, i) => i), (i) => lista[i])) {
      const grupos = {};
      for (const i of zona) (grupos[forma(i)] ||= []).push(i);
      for (const [f, ids] of Object.entries(grupos)) {
        const im = new THREE.InstancedMesh(geos[f] ||= armar(f), mat, ids.length);
        ids.forEach((i, k) => { im.setMatrixAt(k, lista[i].matrix); lista[i].hit = [im, k]; });
        im.computeBoundingSphere();
        im.userData.harvest = { kind, map: ids };
        this.solidMeshes.push(im);
        scene.add(im);
      }
    }
  }

  // Arbustos (decorativos) y cactus del desierto.
  buildPlants(scene) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const seco = this.bushes.filter((b) => b.y > 0.2 && this.gridVal(this.riverDist, b.x, b.z) > 6.5); // sin arbustos hundidos en el río
    const lista = seco.map((b) => {
      const bio = this.biome(b.x, b.z, b.y), color = new THREE.Color(bio.sw > 0.3 ? '#8f9c4c' : bio.des > 0.3 ? '#a8a860' : '#5fa83e');
      color.offsetHSL(this.noise(b.x / 40, b.z / 40) * 0.04, 0, this.noise(b.z / 15, b.x / 15) * 0.07);
      const pie = Math.min(b.y, this.terrainHeight(b.x + b.s * 0.7, b.z), this.terrainHeight(b.x - b.s * 0.7, b.z), this.terrainHeight(b.x, b.z + b.s * 0.7), this.terrainHeight(b.x, b.z - b.s * 0.7));
      m.compose(p.set(b.x, Math.max(b.y - 0.45 * b.s, pie) - 0.05, b.z), q.setFromEuler(e.set(0, b.r, 0)), s.set(b.s * 1.15, b.s * 1.1, b.s * 1.15));
      const flor = bio.snow < 0.1 && this.noise(b.x / 55 - 8, b.z / 55 + 3) > 0.02;
      return { x: b.x, z: b.z, esp: flor ? 'florido' : 'arbusto', matriz: m.clone(), color, nieve: smoothstep(0.1, 0.5, bio.snow), vivo: true };
    });
    this.matorral = new Bosque(scene, lista, { zona: ZONA_INST, tope: 80, sombra: false, hasta: 'arbustos' });
    this.instancias.push(...this.matorral.mallas);
    const mat = materialPlanta();
    for (const v of [0, 1]) {
      const ids = this.cacti.map((_, i) => i).filter((i) => i % 2 === v);
      if (!ids.length) continue;
      const geo = geoCactus(v), im = this.instanciar(scene, geo, mat, ids, (i) => { const c = this.cacti[i]; return m.compose(p.set(c.x, c.y - 0.1, c.z), q.setFromEuler(e.set(0, c.r, 0)), s.set(c.s, c.s, c.s)); });
      geo.setAttribute('nieve', new THREE.InstancedBufferAttribute(new Float32Array(ids.length), 1));
      this.solidMeshes.push(im); // frenan los disparos
    }
  }

  // Una InstancedMesh con sombra.
  instanciar(scene, geo, mat, ids, matriz, color) {
    const im = new THREE.InstancedMesh(geo, mat, ids.length);
    ids.forEach((i, k) => { im.setMatrixAt(k, matriz(i)); if (color) im.setColorAt(k, color(i)); });
    im.computeBoundingSphere();
    im.castShadow = true; im.receiveShadow = true;
    scene.add(im);
    this.instancias.push(im);
    return im;
  }

  // Rocas talladas en tres formas. Arriba tienen nieve en la montaña y musgo en el bosque.
  buildRocks(scene) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const lista = this.rocks.map((r, i) => {
      // apoyada en el punto más bajo de su base, para que en las laderas no quede un lado en el aire
      const R = r.s * 0.95, pie = Math.min(...[0, 1, 2, 3, 4, 5].map((k) => this.terrainHeight(r.x + Math.cos(k * 1.047) * R, r.z + Math.sin(k * 1.047) * R)));
      const y = Math.max(r.y - r.s * 0.75, Math.min(r.y, pie + r.s * 0.3));
      r.matrix = m.compose(p.set(r.x, y, r.z), q.setFromEuler(e.set(Math.sin(r.r * 5) * 0.16, r.r * 2, Math.cos(r.r * 3) * 0.16)), s.set(r.s, r.s, r.s)).clone();
      const bio = this.biome(r.x, r.z, r.y);
      const color = new THREE.Color('#a8a6a4').lerp(new THREE.Color('#b5593a'), bio.quarry * 0.8).lerp(new THREE.Color('#d9b583'), bio.des * 0.75).offsetHSL(0, 0, this.noise(r.x / 9, r.z / 9) * 0.08);
      return { x: r.x, z: r.z, esp: `roca${i % 3}`, matriz: r.matrix, color, nieve: smoothstep(0.15, 0.6, bio.snow), vivo: true };
    });
    this.pedregal = new Bosque(scene, lista, { zona: ZONA_INST, tope: 60, hojas: false });
    this.instancias.push(...this.pedregal.mallas);
    this.choques(scene, 'rock', this.rocks, (i) => i % 3, (v) => geoRoca(+v, true));
  }

  // Los cofres los arma loot.js (MODEL.cofre, lo inyectan main.js y mapa.html): modelo, aura y animación.
  buildChests(scene) {
    this.chestMeshes = this.chestSpots.map((c, idx) => {
      const g = MODEL.cofre ? MODEL.cofre() : new THREE.Group();
      g.position.set(c.x, c.y, c.z);
      g.rotation.y = this.chestFacing(c);
      g.userData.idx = idx;
      g.userData.open = false;
      scene.add(g);
      return g;
    });
  }

  // Hacia dónde mira el cofre: el frente (-Z del modelo) hacia el lado con más lugar libre, así no queda con la
  // cerradura contra la pared. Si el giro del plano ya deja 2 m libres adelante, se respeta.
  chestFacing(c) {
    const libre = (rot) => {
      const d = { x: -Math.sin(rot), y: 0, z: -Math.cos(rot) };
      return Math.min(4, this.sol.ray({ x: c.x + d.x * 0.45, y: c.y + 0.4, z: c.z + d.z * 0.45 }, d, 4));
    };
    if (libre(c.rot) >= 2) return c.rot;
    let mejor = c.rot, max = -1;
    for (let k = 0; k < 4; k++) {
      const rot = c.rot + (k * Math.PI) / 2;
      const l = libre(rot);
      if (l > max + 0.05) { max = l; mejor = rot; }
    }
    return mejor;
  }

  // Baja un cofre (se rompió el piso donde estaba).
  moveChest(idx, y) {
    const c = this.chestSpots[idx];
    if (!c) return;
    c.y = y;
    const m = this.chestMeshes?.[idx];
    if (m) { m.position.y = y; m.updateMatrixWorld(true); } // lejos el cofre no recalcula solo su matriz (loot.js)
  }

  // animar: alguien lo acaba de abrir (la tapa salta y sale el loot); si no, queda abierto de una (snapshot).
  openChest(idx, animar = false) {
    const c = this.chestMeshes?.[idx];
    if (!c || c.userData.open) return;
    c.userData.open = true;
    MODEL.abrirCofre?.(c, animar);
    c.updateMatrixWorld(true); // tapa abierta y aura sacada también en los cofres lejanos (loot.js no los recalcula)
  }

  // el cofre tenía el acceso a la tienda pirata: haz dorado (loot.js cofrePirata)
  cofrePirata(idx, dur) {
    const c = this.chestMeshes?.[idx];
    if (c) MODEL.cofrePirata?.(c, dur);
  }

  destroyResource(kind, idx) {
    const r = (kind === 'tree' ? this.trees : this.rocks)[idx];
    if (!r || !r.alive) return;
    r.alive = false;
    r.circle.top = -1e9; // ya no choca
    if (!this.scene) return;
    this.ponerRecurso(kind, idx, new THREE.Matrix4().makeScale(0, 0, 0), true);
  }

  // Cambia la matriz con la que se dibuja un árbol o una roca (choque: también la de los rayos).
  ponerRecurso(kind, idx, matriz, choque = false) {
    const r = (kind === 'tree' ? this.trees : this.rocks)[idx];
    const B = kind === 'tree' ? this.bosque : this.pedregal, o = B.lista[idx];
    o.matriz = matriz; o.vivo = r.alive; B.tocar(idx);
    if (choque && r.hit) { const [mesh, k] = r.hit; mesh.setMatrixAt(k, matriz); mesh.instanceMatrix.needsUpdate = true; }
  }

  // Sacudón visual al pegarle con el pico: se achica y se inclina un instante.
  shakeResource(kind, idx) {
    const r = (kind === 'tree' ? this.trees : this.rocks)[idx];
    if (!r || !r.alive || !this.scene) return;
    this.ponerRecurso(kind, idx, r.matrix.clone().multiply(new THREE.Matrix4().makeRotationZ(0.035)).multiply(new THREE.Matrix4().makeScale(0.95, 0.95, 0.95)));
    setTimeout(() => { if (r.alive) this.ponerRecurso(kind, idx, r.matrix); }, 90);
  }

  /** Una vez por cuadro (cliente): vegetación de cerca según la cámara. cerca = metros con el modelo completo. */
  actualizarVista(cam, { arboles = 60, pasto = 60, jugador = null } = {}) {
    this.bosque?.actualizar(cam, arboles);
    if (jugador) this.bosque?.despejar(cam);
    this.matorral?.actualizar(cam, arboles * 0.5);
    this.pedregal?.actualizar(cam, arboles);
    this.pasto?.actualizar(cam, pasto, jugador);
  }

  // ---------- Construcciones ----------
  // s: { key, type, i, j, y, dir, mat, e (edición), hp, max, crece (segundos que le faltan para levantarse) }
  addStruct(s) {
    if (this.structs.has(s.key)) return;
    s.e = s.e || 0;
    s.boxes = cajasPieza(s);
    this.structs.set(s.key, s);
    this.puertaStruct(s);
    const c = `${s.i},${s.j}`;
    if (this.celdas.has(c)) this.celdas.get(c).push(s); else this.celdas.set(c, [s]);
    if (this.scene) this.mallaStruct(s, s.crece || 0);
  }

  mallaStruct(s, crece = 0) {
    if (s.mesh) { this.scene.remove(s.mesh); this.structMeshes.splice(this.structMeshes.indexOf(s.mesh), 1); liberar(s.mesh); }
    s.mesh = makeStructMesh(s);
    s.mesh.userData.structKey = s.key;
    if (s.mesh.userData.hoja) s.mesh.userData.hoja.rotation.y = -(this.puertas.porId.get(s.key)?.a || 0) * Math.PI / 2;
    this.scene.add(s.mesh);
    this.structMeshes.push(s.mesh);
    if (crece > 0) { empezarObra(s.mesh, s, s.obra || crece, crece); this.obras.add(s); }
  }

  // Cambia la edición de una pieza (y la dirección de la rampa): choques y malla nuevos.
  editStruct(key, e, dir) {
    const s = this.structs.get(key);
    if (!s) return null;
    s.e = e;
    if (s.type === 'rampa' && Number.isInteger(dir)) s.dir = dir;
    s.boxes = cajasPieza(s);
    s.caja = null;
    this.puertaStruct(s);
    if (this.scene) {
      const falta = s.mesh?.userData.obra ? Math.max(0, (s.mesh.userData.obra.fin - performance.now()) / 1000) : 0;
      this.mallaStruct(s, falta);
    }
    return s;
  }

  // Hoja de una pared construida con hueco de puerta. Si ya tenía una en el mismo lugar, queda como estaba.
  puertaStruct(s) {
    const antes = this.puertas.quitar(s.key), d = puertaDePared(s);
    if (d) this.puertas.agregar({ ...d, a: antes?.col === d.col ? antes.a : 0 });
  }

  removeStruct(key) {
    const s = this.structs.get(key);
    if (!s) return;
    this.puertas.quitar(key);
    this.structs.delete(key);
    const c = `${s.i},${s.j}`, l = this.celdas.get(c);
    if (l.length > 1) l.splice(l.indexOf(s), 1); else this.celdas.delete(c);
    this.obras.delete(s);
    if (s.mesh) {
      this.scene.remove(s.mesh);
      this.structMeshes.splice(this.structMeshes.indexOf(s.mesh), 1);
      liberar(s.mesh);
    }
  }

  // Piezas que se están levantando: avanzan su relleno.
  updateStructs() {
    for (const s of this.obras) if (!s.mesh || avanzarObra(s.mesh)) this.obras.delete(s);
  }
  // Mueve una cápsula (pos = pies) resolviendo choques con paredes, árboles, rocas y construcciones.
  // choque(o, nx, nz): para los autos (autos.js). Antes de que algo rompible empuje se lo llama con lo que es
  // ({ pz } pieza del mapa, { key } construcción, { res, idx } árbol o roca) y la dirección del empujón;
  // si devuelve true, eso no empuja (el auto lo rompe y sigue de largo).
  collide(pos, radius = 0.45, height = 1.8, ignorar = null, choque = null) {
    for (const c of this.circles) {
      if (pos.y > c.top || pos.y + height < c.bottom) continue;
      const dx = pos.x - c.x, dz = pos.z - c.z;
      if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
      const d = Math.hypot(dx, dz), min = c.r + radius;
      if (d < min && d > 1e-4) {
        if (choque && c.res && choque({ res: c.res, idx: c.idx }, dx / d, dz / d)) continue;
        pos.x = c.x + (dx / d) * min; pos.z = c.z + (dz / d) * min;
      }
    }
    this.sol.push(pos, radius, height, choque && ((s, nx, nz) => s.pz >= 0 && choque({ pz: s.pz }, nx, nz)));
    if (this.structs.size) this.structsCerca(pos.x, pos.z, radius + 0.3, (s) => {
      for (const b of s.boxes) {
        // casi arriba de una pared (el final de una rampa que da contra ella): se pasa por encima
        if (!choque && s.type === 'pared' && b.maxY - pos.y <= ESCALON_PARED) continue;
        if (!choque) { pushOut(pos, b, radius, height); continue; }
        const x = pos.x, z = pos.z;
        pushOut(pos, b, radius, height);
        const dx = pos.x - x, dz = pos.z - z, d = Math.hypot(dx, dz);
        if (d > 1e-9 && choque({ key: s.key }, dx / d, dz / d)) { pos.x = x; pos.z = z; }
      }
    });
    // puertas cerradas (el auto las trata como la pared que las sostiene)
    this.puertas.cerca(pos.x, pos.z, radius + 0.1, (d) => {
      if (d.a) return;
      if (!choque) { pushOut(pos, d.cajas[0], radius, height); return; }
      const x = pos.x, z = pos.z;
      pushOut(pos, d.cajas[0], radius, height);
      const dx = pos.x - x, dz = pos.z - z, l = Math.hypot(dx, dz);
      if (l > 1e-9 && (d.key !== undefined ? choque({ key: d.key }, dx / l, dz / l) : d.pz >= 0 && choque({ pz: d.pz }, dx / l, dz / l))) { pos.x = x; pos.z = z; }
    });
    for (const d of this.dinamicos) if (d !== ignorar) empujarDeAuto(d, pos, radius, height);
  }

  // Distancia hasta donde un rayo choca con el terreno (marcha simple), o Infinity.
  rayTerrain(origin, dir, maxDist) {
    let prev = 0;
    for (let t = 0.5; t <= maxDist; t += 1) {
      const x = origin.x + dir.x * t, y = origin.y + dir.y * t, z = origin.z + dir.z * t;
      if (y < this.terrainHeight(x, z)) {
        let lo = prev, hi = t;
        for (let k = 0; k < 6; k++) {
          const mid = (lo + hi) / 2;
          const mx = origin.x + dir.x * mid, my = origin.y + dir.y * mid, mz = origin.z + dir.z * mid;
          if (my < this.terrainHeight(mx, mz)) hi = mid; else lo = mid;
        }
        return hi;
      }
      prev = t;
    }
    return Infinity;
  }

  // Mapa para el minimapa: terreno con biomas, río, calles y techos.
  minimapImage(px = 200) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = px;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(px, px);
    const half = this.size / 2;
    const c = new THREE.Color();
    for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
      const x = -half + ((i + 0.5) / px) * this.size, z = -half + ((j + 0.5) / px) * this.size;
      const h = this.terrainHeight(x, z);
      if (h < 0) c.set(h < -4 ? '#2a86c4' : '#3aa6d8');
      else { this.terrainColor(x, z, h, this.slopeAt(x, z) * 0.7, c); c.offsetHSL(0, -0.05, -Math.min(0.1, h / 900)); }
      c.convertLinearToSRGB();
      const o = (j * px + i) * 4;
      img.data[o] = c.r * 255; img.data[o + 1] = c.g * 255; img.data[o + 2] = c.b * 255; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const toM = (v) => ((v + half) / this.size) * px;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3fb0e0'; ctx.lineWidth = Math.max(1.5, (RIO.w / this.size) * px * 1.4);
    ctx.beginPath(); this.river.path.forEach(([x, z], k) => (k ? ctx.lineTo(toM(x), toM(z)) : ctx.moveTo(toM(x), toM(z)))); ctx.stroke();
    for (const rb of this.ribbons) {
      ctx.strokeStyle = rb.m === 'asfalto' ? '#5a5d63' : rb.m === 'vereda' ? '#d9d2c2' : '#b0905f';
      ctx.lineWidth = Math.max(1, (rb.w / this.size) * px * 1.6);
      ctx.beginPath(); rb.pts.forEach(([x, z], k) => (k ? ctx.lineTo(toM(x), toM(z)) : ctx.moveTo(toM(x), toM(z)))); ctx.stroke();
    }
    for (const pq of this.plazas) {
      ctx.fillStyle = pq.m === 'asfalto' ? '#5a5d63' : pq.m === 'vereda' ? '#d9d2c2' : '#b0905f';
      ctx.beginPath(); ctx.arc(toM(pq.x), toM(pq.z), Math.max(1, (pq.r / this.size) * px * 1.3), 0, Math.PI * 2); ctx.fill();
    }
    for (const p of this.placed) {
      if (['farol', 'cerca', 'auto', 'caja3', 'barriles', 'fogon', 'campo', 'tractor', 'puesto', 'carpa', 'pasarela', 'muelle', 'malecon', 'puente', 'montanaRusa', 'rueda', 'poste', 'cables', 'indicador', 'torreTeleferico', 'banco', 'tacho', 'hidrante', 'buzon', 'cartel', 'cantero', 'seto', 'jardin'].includes(p.name)) continue;
      const f = p.fp;
      ctx.fillStyle = 'rgba(70,45,35,.85)';
      ctx.fillRect(toM(f.x0), toM(f.z0), Math.max(1.5, toM(f.x1) - toM(f.x0)), Math.max(1.5, toM(f.z1) - toM(f.z0)));
    }
    return cv;
  }
}

const COL = {
  pasto: new THREE.Color('#8cc152'), pasto2: new THREE.Color('#57a04a'), barro: new THREE.Color('#7d8443'), alpino: new THREE.Color('#8fae58'),
  sand: new THREE.Color('#e8d39a'), grass: new THREE.Color('#6cbf4b'), grass2: new THREE.Color('#58a83f'),
  rock: new THREE.Color('#8a8576'), rock2: new THREE.Color('#6f6c66'), snow: new THREE.Color('#f2f6fa'), snowsh: new THREE.Color('#cddbeb'), seabed: new THREE.Color('#c9b98a'),
  mud: new THREE.Color('#6f7a3e'), desert: new THREE.Color('#e3c78f'), desert2: new THREE.Color('#d6ae72'),
  redrock: new THREE.Color('#b8603f'), redrock2: new THREE.Color('#9c4e34'), alpine: new THREE.Color('#7f9f58'), dirt: new THREE.Color('#9c8458'),
};

// Zonas de ZONA_INST metros para las mallas instanciadas (árboles, arbustos, rocas): lista de índices por zona.
const ZONA_INST = 200;
const PIXEL_FINO = 1.6; // detalleFino: lo que mide menos que esto en pantalla no se dibuja
const TROZO_TERRENO = 50; // celdas por lado de cada trozo de terreno (50 × 4 m = 200 m)
function porZona(ids, de) {
  const zonas = new Map();
  for (const i of ids) {
    const o = de(i), k = `${Math.floor(o.x / ZONA_INST)},${Math.floor(o.z / ZONA_INST)}`;
    if (!zonas.has(k)) zonas.set(k, []);
    zonas.get(k).push(i);
  }
  return [...zonas.values()];
}

function bump(x, z, cx, cz, r) {
  const d = Math.hypot(x - cx, z - cz) / r;
  return d >= 1 ? 0 : (1 - d * d) ** 2;
}

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Reparte puntos cada `step` metros a lo largo de una polilínea.
// Distancia de un punto [x, z] a una polilínea.
export function distPoly([x, z], pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

function resample(pts, step) {
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / step));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  return out;
}

// Curva suave (Catmull-Rom) por los puntos de control, remuestreada cada `step` metros.
function catmull(pts, step) {
  const dense = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < 16; k++) {
      const t = k / 16, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      dense.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  dense.push(pts[pts.length - 1]);
  return resample(dense, 0.5).filter((_, k, arr) => k % Math.round(step / 0.5) === 0 || k === arr.length - 1);
}

function pushOut(pos, b, radius, height) {
  if (pos.y + height <= b.minY || pos.y >= b.maxY) return;
  const cx = Math.max(b.minX, Math.min(pos.x, b.maxX));
  const cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
  const dx = pos.x - cx, dz = pos.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= radius * radius) return;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    pos.x = cx + (dx / d) * radius; pos.z = cz + (dz / d) * radius;
  } else {
    const ex = [b.minX - radius - pos.x, b.maxX + radius - pos.x], ez = [b.minZ - radius - pos.z, b.maxZ + radius - pos.z];
    const bx = Math.abs(ex[0]) < Math.abs(ex[1]) ? ex[0] : ex[1];
    const bz = Math.abs(ez[0]) < Math.abs(ez[1]) ? ez[0] : ez[1];
    if (Math.abs(bx) < Math.abs(bz)) pos.x += bx; else pos.z += bz;
  }
}

