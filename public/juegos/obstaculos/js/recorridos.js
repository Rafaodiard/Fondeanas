// Los recorridos de Gran Tropezón, como datos: los arma igual el cliente (dibujo y choque) y el servidor (bots y control).
// Cada recorrido es una fila de tramos que se van enganchando; `semilla` cambia puertas, giros y tiempos en cada ronda.
//
//   crearRecorrido(id, semilla) → { id, nombre, tema, tipo, cuerpos, zonas, ruta, puntos, salidas, meta, vacio, deco, dura }
//
// tipo: 'carrera' (llegar a la meta) o 'aguante' (no caerse). ruta: por dónde se va [x, y, z, medio ancho libre]: la usan
// los bots y la cuenta de quién va primero. puntos: dónde se reaparece. cuerpos: ver fisica.js crearMundo.
// Lo que solo se ve va en cada parte: c (color de la paleta del tema), pat (dibujo de la superficie), c2 y b (bisel).

export function azar(semilla) {
  let s = (semilla >>> 0) || 1;
  const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.entre = (a, b) => a + (b - a) * f();
  f.signo = () => (f() < 0.5 ? -1 : 1);
  f.mezclar = (l) => { for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(f() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; };
  return f;
}

const PI = Math.PI;

class Obra {
  constructor(semilla) {
    this.az = azar(semilla);
    this.fijo = { p: [0, 0, 0], partes: [] };
    this.cuerpos = [this.fijo];
    this.zonas = []; this.ruta = []; this.puntos = []; this.salidas = []; this.deco = [];
    this.x = 0; this.y = 0; this.z = 0;               // por dónde va la obra: centro, altura del piso y borde de adelante
    this.caidas = [];
  }
  parte(p) { this.fijo.partes.push(p); return p; }
  /** Piso: (x, z) es el centro, y la cara de arriba. */
  piso(x, y, z, w, l, o = {}) { const h = o.h || 1.2; return this.parte({ f: 'caja', p: [x, y - h / 2, z], d: [w, h, l], c: 'piso', b: 0.16, ...o }); }
  caja(x, y, z, w, h, l, o = {}) { return this.parte({ f: 'caja', p: [x, y, z], d: [w, h, l], c: 'pared', b: 0.12, ...o }); }
  poste(x, y, z, r, h, o = {}) { return this.parte({ f: 'cilindro', p: [x, y + h / 2, z], d: [r, h], c: 'poste', b: 0.1, ...o }); }
  cuerpo(q) { this.cuerpos.push(q); return this.cuerpos.length - 1; }
  va(w = 6, x = this.x, y = this.y, z = this.z) { this.ruta.push([x, y, z, w]); }
  adorno(m, p, r = 0, s = 1, o = {}) { this.deco.push({ m, p, r, s, ...o }); }
  /** Punto para reaparecer (y la línea que hay que cruzar para ganarlo). */
  punto(w = 8, z = this.z) {
    this.puntos.push({ p: [this.x, this.y, z], a: w });
    this.parte({ f: 'caja', p: [this.x, this.y + 0.02, z], d: [w * 2, 0.05, 0.7], c: 'acento', pat: 'damero', b: 0, solido: false, marca: 'punto' });
    this.adorno('bandera', [this.x - w - 0.2, this.y, z], 0); this.adorno('bandera', [this.x + w + 0.2, this.y, z], PI);
  }
  /** Bordes bajos a los costados de un piso. */
  bordes(w, l, z = this.z - l / 2, y = this.y, o = {}) { for (const s of [-1, 1]) this.caja(this.x + s * (w / 2 + 0.1), y + 0.02, z, 0.5, 0.75, l, { c: 'borde', b: 0.2, ...o }); }

  // ---------- tramos ----------
  salida(w = 24) {
    const l = 17;
    this.piso(0, 0, l / 2 - 2, w, l, { pat: 'damero', c2: 'piso2' });
    this.caja(0, 1.1, l - 1.6, w, 2.4, 0.8, { c: 'pared', pat: 'rayas', c2: 'acento' });
    for (const s of [-1, 1]) this.caja(s * (w / 2 + 0.1), 0.35, l / 2 - 2, 0.6, 1.5, l, { c: 'borde', b: 0.25 });
    for (let i = 0; i < 24; i++) this.salidas.push([((i % 8) - 3.5) * 2.5, 0, 2.6 + Math.floor(i / 8) * 2.7]);
    this.puntos.push({ p: [0, 0, 3.5], a: 8 });
    this.adorno('arco_salida', [0, 0, 0.2], 0, w / 24);
    this.z = -2;
    this.va(9, 0, 0, 2); this.va(9);
  }
  llano(l, w = 18, o = {}) { this.piso(this.x, this.y, this.z - l / 2, w, l, { pat: 'damero', c2: 'piso2', ...o }); if (!o.sinBordes) this.bordes(w, l); this.z -= l; this.va(w / 2 - 1.2); }
  hueco(l) { this.z -= l; }
  /** Barras bajas que giran: se saltan. */
  aspas(n, { w = 19, vel = 1.35, dobles = 0 } = {}) {
    const L = 14.5;
    for (let i = 0; i < n; i++) {
      const z = this.z - L / 2, s = i % 2 ? -1 : 1;
      this.piso(this.x, this.y, z, w, L, { pat: 'girasol', c2: 'piso2' });
      this.poste(this.x, this.y, z, 0.95, 1.5, { c: 'poste' });
      const brazos = i < dobles ? 3 : 2, partes = [];
      for (let k = 0; k < brazos; k++) { const a = (k / brazos) * PI * 2; partes.push({ f: 'capsula', p: [Math.cos(a) * 4.7, 0, Math.sin(a) * 4.7], d: [0.42, 8], r: [0, -a, PI / 2], c: 'peligro', pat: 'anillos', c2: 'blanco', golpe: 1 }); }
      partes.push({ f: 'cilindro', p: [0, 0.1, 0], d: [1.15, 0.9], c: 'peligro', b: 0.2 });
      this.cuerpo({ p: [this.x, this.y + 0.82, z], mov: { tipo: 'gira', eje: 'y', vel: s * (vel + i * 0.12), fase: this.az() * PI }, partes, ruido: 'aspa' });
      this.adorno('veleta', [this.x, this.y + 1.7, z]);
      this.va(w / 2 - 2, this.x, this.y, this.z - 1);
      this.z -= L;
      this.va(w / 2 - 2, this.x, this.y, this.z + 1);
    }
  }
  /** Ruedas de molino paradas: se pasa entre pala y pala. */
  molinos(n, { w = 6, sep = 9, vel = 0.95 } = {}) {
    const l = n * sep + 5;
    this.piso(this.x, this.y, this.z - l / 2, w, l, { pat: 'tablas', c: 'madera', c2: 'madera2' });
    for (let i = 0; i < n; i++) {
      const z = this.z - 5 - i * sep, s = i % 2 ? -1 : 1, partes = [{ f: 'cilindro', p: [0, 0, 0], d: [0.95, 1.5], r: [PI / 2, 0, 0], c: 'acento', b: 0.2 }];
      for (let k = 0; k < 4; k++) {
        const a = (k * PI) / 2;
        partes.push({ f: 'caja', p: [Math.cos(a) * 2.7, Math.sin(a) * 2.7, 0], d: [3.7, 1.5, 0.5], r: [0, 0, a], c: 'peligro', pat: 'vela', c2: 'blanco', b: 0.16, golpe: 0.85 });
      }
      this.cuerpo({ p: [this.x, this.y + 4.72, z], mov: { tipo: 'gira', eje: 'z', vel: s * (vel + 0.1 * i), fase: this.az() * PI }, partes, ruido: 'aspa' });
      this.adorno('molino_torre', [this.x + s * (w / 2 + 3.1), this.y, z], s > 0 ? -PI / 2 : PI / 2);
      this.caja(this.x + s * (w / 2 + 1.1), this.y + 4.72, z - 0.95, w + 2.4, 0.5, 0.5, { c: 'poste', solido: false });
    }
    this.va(w / 2 - 1.3, this.x, this.y, this.z - 1.5);
    this.z -= l;
    this.va(w / 2 - 1.3, this.x, this.y, this.z + 0.6);
  }
  /** Martillos que se hamacan sobre un puente angosto. */
  pendulos(n, { w = 5, sep = 7.5, per = 2.9 } = {}) {
    const l = n * sep + 3.5, fase = this.az() * PI * 2;
    this.piso(this.x, this.y, this.z - l / 2, w, l, { pat: 'flechas', c2: 'piso2' });
    for (let i = 0; i < n; i++) {
      const z = this.z - 4.5 - i * sep;
      this.cuerpo({
        p: [this.x, this.y + 9.6, z], mov: { tipo: 'pendulo', eje: 'z', amp: 1.02, per, fase: fase + i * 1.1 }, ruido: 'zumba', modelo: 'martillo',
        partes: [{ f: 'cilindro', p: [0, -7.9, 0], d: [1.35, 3.4], r: [0, 0, PI / 2], c: 'peligro', golpe: 1.15, b: 0.3 }, { f: 'cilindro', p: [0, -3.4, 0], d: [0.2, 6.8], c: 'metal', solido: false }],
      });
      this.adorno('portico', [this.x, this.y, z], 0, 1, { w: w + 12, h: 9.6 });
    }
    this.va(w / 2 - 1, this.x, this.y, this.z - 1);
    this.z -= l;
    this.va(w / 2 - 1, this.x, this.y, this.z + 0.8);
  }
  /** Postes de goma que te despiden. */
  gomas(filas, { w = 19 } = {}) {
    const sep = 5.4, l = filas * sep + 5;
    this.piso(this.x, this.y, this.z - l / 2, w, l, { pat: 'lunares', c2: 'piso2' });
    this.bordes(w, l);
    for (let i = 0; i < filas; i++) {
      const n = i % 2 ? 4 : 3, z = this.z - 4 - i * sep;
      for (let k = 0; k < n; k++) {
        const x = this.x + (k - (n - 1) / 2) * 4.9 + this.az.entre(-0.4, 0.4);
        if (this.az() < 0.45) this.cuerpo({ p: [x, this.y, z], mov: { tipo: 'vaiven', d: [this.az.signo() * 1.7, 0, 0], per: this.az.entre(2.4, 3.6), fase: this.az() }, partes: [goma()], goma: true });
        else this.cuerpo({ p: [x, this.y, z], partes: [goma()], goma: true });
      }
    }
    this.va(w / 2 - 2, this.x, this.y, this.z - 1);
    this.z -= l;
    this.va(w / 2 - 2, this.x, this.y, this.z + 1);
  }
  /** Discos que giran sobre el vacío. */
  discos(n, { r = 5.4, vel = 0.75, barra = true } = {}) {
    const paso = r * 2 + 1.7;
    let x = this.x;
    for (let i = 0; i < n; i++) {
      const z = this.z - 1.7 - r - i * paso, s = i % 2 ? -1 : 1;
      x = this.x + s * 1.6;
      const partes = [{ f: 'cilindro', p: [0, -0.5, 0], d: [r, 1], c: 'piso', pat: 'ruleta', c2: 'acento', b: 0.18 }];
      if (barra) partes.push({ f: 'caja', p: [0, 0.75, 0], d: [r * 1.15, 1.5, 0.8], c: 'pared', pat: 'rayas', c2: 'acento2', b: 0.25 });
      this.cuerpo({ p: [x, this.y, z], mov: { tipo: 'gira', eje: 'y', vel: s * vel, fase: this.az() * PI }, partes, ruido: 'disco' });
      this.va(1.6, x + s * 2.6, this.y, z);
    }
    this.z -= n * paso + 1.7;
  }
  /** Plataformas que van y vienen de costado. */
  balsas(n, { d = 5, hueco = 2.6, corre = 7, per = 5 } = {}) {
    const f0 = this.az();
    for (let i = 0; i < n; i++) {
      const z = this.z - hueco - d / 2 - i * (d + hueco), s = i % 2 ? -1 : 1;
      this.cuerpo({ p: [this.x - (s * corre) / 2, this.y, z], mov: { tipo: 'vaiven', d: [s * corre, 0, 0], per: per + (i % 3) * 0.5, fase: f0 + i * 0.21 }, partes: [{ f: 'caja', p: [0, -0.4, 0], d: [d, 0.8, d], c: 'acento2', pat: 'flechasLado', c2: 'blanco', b: 0.2 }] });
      this.va(corre / 2, this.x, this.y, z);
    }
    this.z -= n * (d + hueco) + hueco;
  }
  /** Filas de puertas: algunas se rompen y otras no. */
  puertas(filas, { n = 5, largo = 13 } = {}) {
    const aP = 3.1, aM = 0.9, w = n * (aP + aM) + aM, H = 3.5;
    for (let i = 0; i < filas; i++) {
      this.piso(this.x, this.y, this.z - largo / 2, w + 0.6, largo, { pat: 'damero', c2: 'piso2' });
      this.bordes(w + 0.6, largo);
      const z = this.z - largo * 0.62, falsas = Math.max(1, n - 2 - Math.min(2, i));
      const cual = this.az.mezclar([...Array(n).keys()]).slice(0, falsas);
      for (let k = 0; k <= n; k++) this.caja(this.x - w / 2 + aM / 2 + k * (aP + aM), this.y + H / 2, z, aM, H, 1.5, { c: 'pared', b: 0.2 });
      this.caja(this.x, this.y + H + 0.95, z, w + 0.4, 1.9, 1.7, { c: 'pared', pat: 'rayas', c2: 'acento', b: 0.3 });
      for (let k = 0; k < n; k++) {
        const x = this.x - w / 2 + aM + aP / 2 + k * (aP + aM), falsa = cual.includes(k);
        this.cuerpo({ p: [x, this.y, z], puerta: { falsa }, partes: [{ f: 'caja', p: [0, H / 2, 0], d: [aP + 0.1, H, 0.6], c: 'puerta', pat: 'puerta', c2: 'acento2', b: 0.1 }] });
      }
      this.va(w / 2 - 1.5, this.x, this.y, this.z - 1.5);
      // la ruta pasa por la puerta más cercana al medio que se rompe: los bots la encuentran probando
      this.ruta.push([this.x, this.y, z - 1.8, w / 2 - 2, { puertas: cual.map((k) => this.x - w / 2 + aM + aP / 2 + k * (aP + aM)), zP: z }]);
      this.z -= largo;
    }
  }
  /** Cintas en contra con cosas que empujan desde los costados. */
  cintas(n, { w = 12, l = 13, vel = 4.2, punos = true } = {}) {
    for (let i = 0; i < n; i++) {
      const z = this.z - l / 2, contra = i % 2 === 0;
      for (const s of [-1, 1]) this.piso(this.x + (s * w) / 4, this.y, z, w / 2, l, { c: 'cinta', pat: 'cinta', c2: contra === (s > 0) ? 'acento' : 'acento2', cinta: [0, contra === (s > 0) ? vel : -vel * 0.55], b: 0.1 });
      if (punos) {
        const s = i % 2 ? -1 : 1, zp = z + this.az.entre(-1.5, 1.5);
        this.cuerpo({ p: [this.x + s * (w / 2 + 2.7), this.y + 1.25, zp], mov: { tipo: 'vaiven', d: [-s * w * 0.72, 0, 0], per: this.az.entre(2.7, 3.4), fase: this.az(), curva: 'golpe' }, ruido: 'piston', modelo: 'puno', lado: s,
          partes: [{ f: 'caja', p: [0, 0, 0], d: [2.6, 2.1, 3], c: 'peligro', pat: 'rayas', c2: 'blanco', golpe: 1, b: 0.35 }, { f: 'cilindro', p: [s * 4.4, 0, 0], d: [0.45, 7], r: [0, 0, PI / 2], c: 'metal', solido: false }] });
        this.caja(this.x + s * (w / 2 + 3.4), this.y + 0.6, zp, 3.2, 3.8, 4.2, { c: 'pared', b: 0.35 });
      }
      this.caja(this.x - w / 2 - 0.25, this.y - 0.1, z, 0.5, 1, l, { c: 'borde', b: 0.2 }); this.caja(this.x + w / 2 + 0.25, this.y - 0.1, z, 0.5, 1, l, { c: 'borde', b: 0.2 });
      this.va(w / 2 - 1.2, this.x, this.y, this.z - 0.5);
      this.z -= l;
    }
    this.va(w / 2 - 1.2, this.x, this.y, this.z + 0.5);
  }
  /** Prensas que bajan de golpe. */
  prensas(n, { w = 7, sep = 7 } = {}) {
    const l = n * sep + 4;
    this.piso(this.x, this.y, this.z - l / 2, w, l, { c: 'cinta', pat: 'peligro', c2: 'acento' });
    this.bordes(w, l);
    const f0 = this.az();
    for (let i = 0; i < n; i++) {
      const z = this.z - 5 - i * sep;
      this.cuerpo({ p: [this.x, this.y + 6.4, z], mov: { tipo: 'vaiven', d: [0, -5.1, 0], per: 3.3, fase: f0 + i * 0.33, curva: 'prensa' }, ruido: 'prensa', modelo: 'prensa',
        partes: [{ f: 'caja', p: [0, 0, 0], d: [w - 0.4, 2.2, 3.6], c: 'peligro', pat: 'rayas', c2: 'blanco', aplasta: true, b: 0.3 }, { f: 'cilindro', p: [0, 4.4, 0], d: [0.7, 7], c: 'metal', solido: false }] });
      this.adorno('portico', [this.x, this.y, z], 0, 1, { w: w + 2.6, h: 9.4, ancho: true });
    }
    this.va(w / 2 - 1.3, this.x, this.y, this.z - 1);
    this.z -= l;
    this.va(w / 2 - 1.3, this.x, this.y, this.z + 0.8);
  }
  /** Troncos que giran en contra, con descansos angostos entre uno y otro. */
  rodillos(n, { w = 11, r = 1.7, vel = 2.3 } = {}) {
    const hundido = 0.3, medio = Math.sqrt(r * r - (r - hundido) ** 2), sep = medio * 2 + 1.5;
    this.va(w / 2 - 1.6, this.x, this.y, this.z - 0.2);
    for (let i = 0; i < n; i++) {
      const z = this.z - medio - 0.1 - i * sep, s = i % 3 === 2 ? -0.7 : 1, ancho = w - (i % 2) * 2.4;
      this.cuerpo({ p: [this.x, this.y - r + hundido, z], mov: { tipo: 'gira', eje: 'x', vel: s * vel, fase: 0 }, partes: [{ f: 'cilindro', p: [0, 0, 0], d: [r, ancho], r: [0, 0, PI / 2], c: i % 2 ? 'acento' : 'acento2', pat: 'canaleta', c2: 'blanco', b: 0.2 }] });
      for (const l of [-1, 1]) this.caja(this.x + l * (ancho / 2 + 0.6), this.y - r - 0.2, z, 0.9, r * 1.6, 1.4, { c: 'pared' });
      this.piso(this.x, this.y - 0.02, z - sep / 2, ancho, 1.7, { h: 0.7, b: 0.08 });
    }
    this.z -= n * sep + 0.1;
    this.va(w / 2 - 2.4);
  }
  /** Chorros de aire caliente para planear de uno en otro. */
  chorros(n, { sep = 7.6 } = {}) {
    for (let i = 0; i < n; i++) {
      const x = this.x + (i % 2 ? 1 : -1) * (n > 1 ? 1.4 : 0), z = this.z - 5 - i * sep;
      this.zonas.push({ p: [x, this.y - 7, z], d: [6.4, 11.6, 6.4], v: [0, 8.6, 0], a: 40 });
      this.adorno('soplador', [x, this.y - 7.4, z]);
      this.va(1.6, x, this.y + 1.5, z);
    }
    this.z -= 5 + (n - 1) * sep + 5;
  }
  /** Subida con bolas gigantes que bajan rodando. */
  cuesta(largo, alto, { w = 17, carriles = 4, per = 7.2, r = 1.75, vel = 10.5, refugios = true } = {}) {
    const a = Math.atan2(alto, largo), L = Math.hypot(alto, largo), z0 = this.z, y0 = this.y, c = Math.cos(a), s = Math.sin(a);
    this.parte({ f: 'caja', p: [this.x, y0 + alto / 2 - 0.6 * c, z0 - largo / 2 - 0.6 * s], d: [w, 1.2, L + 0.6], r: [a, 0, 0], c: 'piso', pat: 'flechas', c2: 'piso2', b: 0.1 });
    for (const q of [-1, 1]) this.parte({ f: 'caja', p: [this.x + q * (w / 2 + 0.25), y0 + alto / 2 + 0.2, z0 - largo / 2], d: [0.7, 1.7, L + 0.5], r: [a, 0, 0], c: 'borde', b: 0.25 });
    const f0 = this.az(), orden = this.az.mezclar([...Array(carriles).keys()]);
    for (let k = 0; k < carriles; k++) for (let v = 0; v < 2; v++) {
      const x = this.x + (k - (carriles - 1) / 2) * (w / carriles), arr = [x, y0 + alto + r + 3.4, z0 - largo - 7.5], top = [x, y0 + alto + r, z0 - largo - 0.4];
      this.cuerpo({ p: [0, 0, 0], ruido: 'bola', bola: r,
        mov: { tipo: 'camino', pts: [arr, top, [x, y0 + r * c, z0 + r * s], [x, y0 + r, z0 + 8], [x, y0 - 16, z0 + 17]], per, vel, gira: r, fase: f0 + orden[k] / (carriles * 2) + v / 2 + this.az() * 0.03 },
        partes: [{ f: 'esfera', p: [0, 0, 0], d: [r], c: k % 2 ? 'peligro' : 'acento', pat: 'bocha', c2: 'blanco', golpe: 1.25 }] });
    }
    if (refugios) for (let q = 1; q <= 2; q++) for (const m of [-1, 0, 1]) {
      const f = q / 3, x = this.x + m * (w / 3.4) + (q % 2 ? w / 12 : -w / 12);
      if (Math.abs(x - this.x) > w / 2 - 1.4) continue;
      this.caja(x, y0 + alto * f + 0.8, z0 - largo * f, 2.2, 2.6, 1.3, { c: 'pared', pat: 'rayas', c2: 'acento', b: 0.3, refugio: true });
    }
    this.va(w / 2 - 1.6);
    this.z -= largo; this.y += alto;
    this.va(w / 2 - 1.6);
  }
  rampa(largo, alto, { w = 14, hielo = false, pat = 'flechas' } = {}) {
    const a = Math.atan2(alto, largo), L = Math.hypot(alto, largo), c = Math.cos(a), s = Math.sin(a);
    this.va(w / 2 - 1.4);
    this.parte({ f: 'caja', p: [this.x, this.y + alto / 2 - 0.6 * c, this.z - largo / 2 - 0.6 * s], d: [w, 1.2, L + 0.7], r: [a, 0, 0], c: hielo ? 'hielo' : 'piso', pat, c2: hielo ? 'blanco' : 'piso2', b: 0.1, ...(hielo ? { hielo: true } : {}) });
    for (const q of [-1, 1]) this.parte({ f: 'caja', p: [this.x + q * (w / 2 + 0.2), this.y + alto / 2 + 0.2, this.z - largo / 2], d: [0.7, hielo ? 2 : 1.4, L + 0.6], r: [a, 0, 0], c: 'borde', b: 0.25 });
    this.z -= largo; this.y += alto;
    this.va(w / 2 - 1.4);
  }
  /** Losas que aparecen y desaparecen en ola. */
  losas(filas, { cols = 4, d = 3.7, per = 4.4, esta = 0.66 } = {}) {
    for (let i = 0; i < filas; i++) {
      const z = this.z - 0.9 - d / 2 - i * (d + 0.8);
      for (let k = 0; k < cols; k++) {
        const x = this.x + (k - (cols - 1) / 2) * (d + 0.8);
        this.cuerpo({ p: [x, this.y, z], mov: { tipo: 'aparece', per, fase: ((k % 2) * 0.5 + i * 0.13) % 1, esta }, partes: [{ f: 'caja', p: [0, -0.35, 0], d: [d, 0.7, d], c: k % 2 ? 'acento' : 'acento2', pat: 'marco', c2: 'blanco', b: 0.15 }], losa: true });
      }
      this.va((cols * d) / 2 - 1, this.x, this.y, z);
    }
    this.z -= filas * (d + 0.8) + 0.9;
  }
  /** Camas elásticas para llegar a un piso más alto. */
  camas(sube, { n = 4, w = 18 } = {}) {
    const l = 8.5, vy = Math.sqrt(2 * 26 * (sube + 1.5));
    this.piso(this.x, this.y, this.z - l / 2, w, l, { pat: 'lunares', c2: 'piso2' });
    this.bordes(w, l);
    this.va(w / 2 - 2, this.x, this.y, this.z - 1);
    for (let k = 0; k < n; k++) this.cuerpo({ p: [this.x + (k - (n - 1) / 2) * (w / n), this.y, this.z - l + 2.6], cama: true, partes: [{ f: 'cilindro', p: [0, 0.15, 0], d: [1.75, 0.5], c: 'acento', pat: 'cama', c2: 'blanco', b: 0.15, trampolin: vy }] });
    this.va(w / 2 - 2.2, this.x, this.y, this.z - l + 2.6);
    this.z -= l; this.y += sube;
    this.va(w / 2 - 2, this.x, this.y, this.z - 1.5);
  }
  /** Escalones altos: se trepan. En cada uno hay un pedazo más bajo por donde se sube de un salto. */
  escalones(n, alto = 2.5, { w = 18, l = 6.5 } = {}) {
    this.va(w / 2 - 1.5);
    for (let i = 0; i < n; i++) {
      const bajo = this.az.signo() * (w / 2 - 2.2);
      this.y += alto;
      this.piso(this.x, this.y, this.z - l / 2, w, l, { h: alto + 1.4, pat: i % 2 ? 'damero' : 'rayas', c: i % 2 ? 'piso' : 'acento2', c2: i % 2 ? 'piso2' : 'blanco', b: 0.3 });
      this.caja(this.x + bajo, this.y - alto * 0.75, this.z + 1.1, 3.4, alto * 0.5, 2.2, { c: 'acento', b: 0.3 });
      this.va(w / 2 - 1.5, this.x, this.y, this.z - 1.6);
      this.z -= l;
    }
    this.va(w / 2 - 1.5, this.x, this.y, this.z + 1);
  }
  /** Paredes atravesadas con el paso de un lado y del otro. El que se anima las trepa y corta camino. */
  zigzag(n, { w = 18, sep = 7.5 } = {}) {
    const l = n * sep + 4, paso = 4.6, s0 = this.az.signo();
    this.piso(this.x, this.y, this.z - l / 2, w, l, { pat: 'damero', c2: 'piso2' });
    this.bordes(w, l);
    this.va(w / 2 - 2, this.x, this.y, this.z - 0.5);
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? -s0 : s0, z = this.z - 5 - i * sep, x = this.x + s * (w / 2 - paso / 2);
      this.caja(this.x - (s * paso) / 2, this.y + 1.25, z, w - paso, 2.5, 1.3, { c: 'pared', pat: 'rayas', c2: 'acento', b: 0.3 });
      this.va(1.2, x, this.y, z + 1.6); this.va(1.2, x, this.y, z - 1.6);
    }
    this.z -= l;
    this.va(w / 2 - 2, this.x, this.y, this.z + 0.5);
  }
  /** Columnas que suben y bajan, cada una a su tiempo. */
  columnas(filas, { cols = 4, d = 3.3, per = 3.6, sube = 1.7 } = {}) {
    const paso = d + 1.2;
    for (let i = 0; i < filas; i++) {
      const z = this.z - 1.2 - d / 2 - i * paso;
      for (let k = 0; k < cols; k++) this.cuerpo({ p: [this.x + (k - (cols - 1) / 2) * paso, this.y - sube / 2, z], mov: { tipo: 'vaiven', d: [0, sube, 0], per: per + (k % 2) * 0.4, fase: this.az() }, partes: [{ f: 'caja', p: [0, -1.6, 0], d: [d, 3.2, d], c: (i + k) % 2 ? 'acento' : 'acento2', pat: 'rayas', c2: 'blanco', b: 0.25 }] });
      this.va((cols * paso) / 2 - 2, this.x, this.y, z);
    }
    this.z -= filas * paso + 1.2;
  }
  /** Puente sin bordes con bloques de goma que salen de los costados y te barren. */
  empujones(n, { w = 8.5, sep = 5.6, per = 2.8 } = {}) {
    const l = n * sep + 4, f0 = this.az();
    this.piso(this.x, this.y, this.z - l / 2, w, l, { pat: 'flechas', c2: 'piso2' });
    this.va(w / 2 - 1.6, this.x, this.y, this.z - 0.5);
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? -1 : 1, z = this.z - 4.6 - i * sep;
      this.cuerpo({ p: [this.x + s * (w / 2 + 2.2), this.y + 1.15, z], mov: { tipo: 'vaiven', d: [-s * w * 0.68, 0, 0], per: per + this.az.entre(-0.2, 0.3), fase: f0 + i * 0.37 }, ruido: 'piston', goma: true, partes: [{ f: 'caja', p: [0, 0, 0], d: [3.4, 2, 2.2], c: i % 2 ? 'acento2' : 'peligro', pat: 'rayas', c2: 'blanco', b: 0.45, rebote: 9 }] });
      this.caja(this.x + s * (w / 2 + 3.6), this.y - 0.25, z, 5.6, 0.5, 1.2, { c: 'metal', b: 0.1 });
    }
    this.z -= l;
    this.va(w / 2 - 1.6, this.x, this.y, this.z + 0.8);
  }
  /** Bajada de hielo con postes de goma en el medio: de panza se va rapidísimo. */
  tobogan(largo, baja, { w = 14 } = {}) {
    const z0 = this.z, y0 = this.y, n = Math.floor((largo - 8) / 7);
    this.rampa(largo, -baja, { w, hielo: true, pat: 'olas' });
    let antes = 0;
    for (let i = 0; i < n; i++) {
      const k = (9 + i * 7) / largo; let x; do x = this.az.entre(-w / 2 + 2, w / 2 - 2); while (Math.abs(x - antes) < 2.6); antes = x;
      this.cuerpo({ p: [this.x + x, y0 - baja * k - 0.25, z0 - largo * k], partes: [goma()], goma: true });
    }
  }
  /** Un tramo con atajo: al costado hay una viga angosta y derecha, más corta pero sin red. */
  atajo(tramo) {
    const x = this.x, y = this.y, z = this.z, s = this.az.signo() * 8.1;
    tramo();
    const l = z - this.z;
    this.piso(x + s, y, z - l / 2, 0.95, l + 0.5, { h: 0.6, c: 'acento', pat: 'flechas', c2: 'blanco', b: 0.08 });
    for (let k = 1; k * 6.5 < l - 3; k++) this.caja(x + s, y + 0.3, z - k * 6.5, 0.95, 0.65, 0.6, { c: 'peligro', b: 0.12 });
  }
  /** Punto para reaparecer con un respiro. */
  descanso(l = 5, w = 18) { this.punto(Math.min(8, w / 2 - 1), this.z - 1.5); this.llano(l, w); }
  /** Uno de estos tramos, según la semilla. */
  elige(...l) { l[Math.floor(this.az() * l.length)](); }
  /** `n` de estos tramos, en cualquier orden: así el mismo recorrido nunca se corre igual. */
  mezcla(n, l) { for (const f of this.az.mezclar([...l]).slice(0, n)) f(); }
  final_(w = 20) {
    const l = 15;
    this.piso(this.x, this.y, this.z - l / 2, w, l, { pat: 'damero', c2: 'blanco', c: 'acento' });
    this.bordes(w, l);
    const z = this.z - 6;
    this.meta = { p: [this.x, this.y, z], d: [w + 6, 14, 5] };
    this.adorno('arco_meta', [this.x, this.y, z + 1.6], 0, w / 20);
    this.adorno('tribuna', [this.x, this.y + 0.2, this.z - l - 3.5], 0, 1);
    this.adorno('canon', [this.x - w / 2 + 1, this.y, z - 5], 0.6); this.adorno('canon', [this.x + w / 2 - 1, this.y, z - 5], -0.6);
    this.va(w / 2 - 2, this.x, this.y, z);
    this.va(w / 2 - 2, this.x, this.y, z - 4);
    this.z -= l;
  }
}
const goma = () => ({ f: 'cilindro', p: [0, 0.95, 0], d: [1.05, 1.9], c: 'acento', pat: 'anillosV', c2: 'blanco', b: 0.35, rebote: 10.5 });

// ---------- los recorridos ----------
export const RECORRIDOS = {
  molinos: {
    nombre: 'Valle de los Molinos', tipo: 'carrera', tema: 'valle', dura: 200, dificil: 1,
    pista: 'Saltá las barras y pasá entre las palas.',
    armar(o) {
      o.salida();
      o.aspas(2); o.descanso(5, 19);
      o.mezcla(5, [
        () => { o.molinos(4); o.descanso(6); },
        () => { o.atajo(() => o.balsas(4)); o.descanso(4); },
        () => { o.gomas(4); o.discos(3); o.descanso(4, 19); },
        () => { o.zigzag(3); o.descanso(4); },
        () => { o.columnas(4); o.descanso(5); },
        () => { o.camas(5); o.descanso(3); o.molinos(2, { vel: 1.2 }); o.tobogan(24, 8); o.descanso(4); },
      ]);
      o.aspas(2, { vel: 1.75, dobles: 2 });
      o.final_();
    },
  },
  puertas: {
    nombre: 'La Puerta Equivocada', tipo: 'carrera', tema: 'playa', dura: 200, dificil: 1,
    pista: 'Algunas puertas se rompen y otras no. Seguí al que sabe.',
    armar(o) {
      o.salida();
      o.llano(6, 20); o.puertas(2); o.descanso(3, 20);
      o.mezcla(5, [
        () => { o.rampa(12, 4.5, { w: 18 }); o.puertas(2); o.descanso(3, 20); },
        () => { o.gomas(3); o.camas(5); o.puertas(1, { n: 6 }); o.descanso(3, 20); },
        () => { o.tobogan(34, 11, { w: 14 }); o.descanso(4); o.puertas(1); },
        () => { o.empujones(4); o.descanso(4); o.puertas(1, { n: 4 }); },
        () => { o.atajo(() => o.balsas(3)); o.descanso(3, 20); o.puertas(1, { n: 6 }); },
        () => { o.zigzag(2); o.puertas(2); o.descanso(3, 20); },
      ]);
      o.puertas(1, { n: 4 }); o.puertas(1, { n: 6 });
      o.final_();
    },
  },
  pochoclera: {
    nombre: 'La Pochoclera', tipo: 'carrera', tema: 'fabrica', dura: 200, dificil: 2,
    pista: 'Cintas en contra, puños y prensas. No te quedes quieto.',
    armar(o) {
      o.salida();
      o.cintas(3); o.descanso(5, 14);
      o.mezcla(6, [
        () => { o.prensas(4); o.descanso(4, 14); },
        () => { o.rodillos(6); o.descanso(5, 14); },
        () => { o.chorros(4); o.descanso(5, 14); },
        () => { o.columnas(4); o.descanso(4, 16); },
        () => { o.empujones(5); o.descanso(4, 16); },
        () => { o.escalones(2, 2.5); o.cintas(2, { vel: 4.8 }); o.descanso(4, 14); },
      ]);
      o.cintas(2, { vel: 5 }); o.prensas(2);
      o.final_();
    },
  },
  bochas: {
    nombre: 'Cuesta de las Bochas', tipo: 'carrera', tema: 'canon', dura: 200, dificil: 2,
    pista: 'Escondete atrás de los bloques cuando bajan las bochas.',
    armar(o) {
      const cima = (w = 18) => { o.llano(9, w, { sinBordes: true }); o.punto(8, o.z + 2); };
      o.salida();
      o.llano(6, 18); o.cuesta(40, 11); cima();
      o.mezcla(3, [
        () => { o.pendulos(4); o.descanso(8); },
        () => { o.tobogan(40, 13); o.descanso(8); },
        () => { o.atajo(() => o.discos(3)); o.descanso(8); },
        () => { o.zigzag(3); o.descanso(8); },
        () => { o.empujones(4); o.descanso(8); },
      ]);
      o.cuesta(44, 14, { carriles: 5, per: 6.6 }); cima();
      o.elige(() => o.discos(2), () => o.pendulos(3, { per: 2.5 }), () => o.columnas(3)); o.descanso(6);
      o.cuesta(30, 10, { carriles: 4, per: 5.8 }); cima();
      o.final_();
    },
  },
  neon: {
    nombre: 'Noche de Neón', tipo: 'carrera', tema: 'neon', dura: 210, dificil: 3,
    pista: 'El piso aparece y desaparece. Mirá cuándo titila.',
    armar(o) {
      o.salida();
      o.losas(4); o.descanso(5);
      o.mezcla(6, [
        () => { o.pendulos(3, { per: 2.6 }); o.descanso(4); o.camas(5); o.descanso(3); },
        () => { o.atajo(() => o.balsas(4, { corre: 6.5, per: 4.4 })); o.descanso(4); },
        () => { o.tobogan(42, 14, { w: 13 }); o.descanso(5, 16); },
        () => { o.columnas(5, { per: 2.8 }); o.descanso(4); },
        () => { o.atajo(() => o.losas(4, { cols: 3, per: 4 })); o.descanso(3); },
        () => { o.empujones(4, { per: 2.2 }); o.descanso(4); },
        () => { o.escalones(2, 2.6); o.discos(2, { vel: 1 }); o.descanso(4); },
      ]);
      o.losas(3, { cols: 3, per: 3.8 }); o.descanso(3);
      o.aspas(1, { vel: 2.1, dobles: 1 });
      o.final_();
    },
  },
  cumbre: {
    nombre: 'La Cumbre', tipo: 'carrera', tema: 'nieve', dura: 220, dificil: 3, final: true,
    pista: 'El primero que toca el pochoclo de oro gana todo.',
    armar(o) {
      o.salida();
      o.rampa(14, 4, { w: 18 }); o.gomas(3); o.camas(5.5); o.descanso(5);
      o.mezcla(3, [
        () => { o.molinos(3, { vel: 1.15 }); o.descanso(5); },
        () => { o.escalones(3, 2.6); o.empujones(3, { per: 2.4 }); o.descanso(5); },
        () => { o.atajo(() => o.columnas(4, { cols: 3, per: 2.9 })); o.descanso(5); },
        () => { o.zigzag(2); o.camas(5); o.descanso(4); },
        () => { o.tobogan(30, 9); o.descanso(4); o.camas(6.5); o.descanso(3); },
      ]);
      o.cuesta(36, 12, { carriles: 4, per: 6.4 }); o.llano(9, 18, { sinBordes: true }); o.punto(8, o.z + 2);
      o.rodillos(4, { vel: 2.7 }); o.descanso(4, 16);
      o.pendulos(3, { w: 4.4, per: 2.5 }); o.camas(6); o.descanso(3);
      o.aspas(1, { vel: 2.3, dobles: 1 }); o.rampa(16, 7, { w: 12 });
      o.piso(0, o.y, o.z - 8, 16, 16, { c: 'acento', pat: 'ruleta', c2: 'blanco' });
      o.adorno('pochoclo_oro', [0, o.y, o.z - 9]);
      o.meta = { p: [0, o.y, o.z - 9], d: [4.6, 8, 4.6] };
      o.va(5, 0, o.y, o.z - 4); o.va(0.5, 0, o.y, o.z - 9);
      o.corona = true;
    },
  },
  calesita: {
    nombre: 'La Calesita', tipo: 'aguante', tema: 'feria', dura: 120, dificil: 2,
    pista: 'Saltá la barra baja y no saltes con la alta. El piso se va cayendo.',
    armar(o) {
      const R = 13.5, N = 10, cae = o.az.mezclar([...Array(N).keys()]);
      for (let k = 0; k < N; k++) {
        const partes = [], a0 = (k / N) * PI * 2, paso = (PI * 2) / N;
        // cada gajo son tres cajas en abanico, de adentro hacia afuera
        for (const [r0, r1] of [[2.5, 6.4], [6.3, 10.2], [10.1, R]]) for (const q of [-0.25, 0.25]) {
          const a = a0 + q * paso, rm = (r0 + r1) / 2;
          partes.push({ f: 'caja', p: [Math.cos(a) * rm, -0.6, Math.sin(a) * rm], d: [r1 - r0, 1.2, 2 * Math.tan(paso / 4) * r1 + 0.02], r: [0, -a, 0], c: k % 2 ? 'piso' : 'piso2', b: 0.02, gajo: true });
        }
        const orden = cae.indexOf(k), i = o.cuerpo({ p: [0, 0, 0], partes, cae: true, gajo: [a0 - paso / 2, a0 + paso / 2, 2.5, R] });
        if (orden < N - 3) o.caidas.push([i, 34 + orden * 9]);
      }
      o.poste(0, -1.2, 0, 2.7, 4.3, { c: 'pared', pat: 'anillosV', c2: 'acento', b: 0.3 });
      const s = o.az.signo();
      const barra = (y, vel, acel, max, c, n) => o.cuerpo({ p: [0, y, 0], mov: { tipo: 'gira', eje: 'y', vel, acel, max, fase: PI / 2 }, ruido: 'aspa', partes: Array.from({ length: n }, (_, k) => { const a = (k / n) * PI * 2; return { f: 'capsula', p: [Math.cos(a) * 7.8, 0, Math.sin(a) * 7.8], d: [0.42, 11.6], r: [0, -a, PI / 2], c, pat: 'anillos', c2: 'blanco', golpe: 1 }; }) });
      barra(0.86, s * 0.42, 0.027, 2.6, 'peligro', 2); barra(2.95, -s * 0.35, 0.016, 1.7, 'acento2', 1);
      o.adorno('techo_calesita', [0, 3.1, 0]);
      for (let i = 0; i < 24; i++) { const a = (i % 2) * PI + (Math.floor(i / 2) / 11 - 0.5) * 2.2, r = Math.floor(i / 2) % 2 ? 11.4 : 8.6; o.salidas.push([Math.cos(a) * r, 0, Math.sin(a) * r, Math.atan2(Math.cos(a), Math.sin(a))]); }
      o.centro = [0, 0, 0, R]; o.vacio = -14;
    },
  },
  marea: {
    nombre: 'La Marea Dulce', tipo: 'carrera', tema: 'fabrica', dura: 125, dificil: 2,
    pista: 'El caramelo sube y al que lo toca lo deja afuera. Trepá y no mires para abajo.',
    armar(o) {
      const { az } = o;
      o.salida();
      o.rampa(15, 5, { w: 18 }); o.escalones(3, 2.4); o.punto(8, o.z - 1); o.llano(3, 18);
      if (az() < 0.5) { o.aspas(1, { vel: 1.5 }); o.camas(5.5); } else { o.camas(5.5); o.gomas(2); }
      o.punto(8, o.z - 1.5); o.llano(3, 18);
      o.escalones(2, 2.6); o.cuesta(32, 10, { carriles: 4, per: 6.8 }); o.llano(8, 18, { sinBordes: true }); o.punto(8, o.z + 2);
      o.rodillos(3, { vel: 2.5 }); o.llano(3, 16); o.camas(6); o.punto(8, o.z - 1.5); o.llano(2, 18);
      o.escalones(3, 2.6); if (az() < 0.5) o.prensas(2); else o.pendulos(2, { w: 6 }); o.escalones(2, 2.7);
      o.final_();
      o.marea = { y: -13, desde: 5, vel: 0.75, acel: 0.003 };
    },
  },
  paredon: {
    nombre: 'Paredón y Después', tipo: 'aguante', tema: 'playa', dura: 125, dificil: 2,
    pista: 'Las paredes te llevan puesto. Buscá el hueco o saltá la parte baja.',
    armar(o) {
      const { az } = o, N = 10, a = 2.4, W = N * a, L = 17, alto = 4.4;
      o.piso(0, 0, 0, W, L, { pat: 'damero', c2: 'piso2', h: 1.6, b: 0.3 });
      for (const s of [-1, 1]) { o.caja(s * (W / 2 + 1.5), -0.9, -13, 1, 0.8, 74, { c: 'borde', b: 0.2 }); o.caja(s * (W / 2 + 0.75), -1.2, 0, 1.7, 0.6, L - 4, { c: 'pared', b: 0.2 }); }
      // cada pared son columnas: 0 hueco, 1 baja (se salta), 2 entera
      o.muros = [];
      let t = 3.5;
      for (let i = 0; t < 122; i++) {
        const q = Math.min(1, i / 13), vel = 4.4 + q * 4.3, dura = 62 / vel, col = Array(N).fill(2);
        const tipo = az();
        if (i > 2 && tipo < 0.3) { col.fill(1); const k = Math.round(1 + q * 6); for (const c of az.mezclar([...Array(N).keys()]).slice(0, k)) col[c] = 2; }
        else { const huecos = i < 3 ? 3 : q < 0.5 ? 2 : az() < 0.45 ? 2 : 1, ancho = q < 0.35 ? 2 : az() < 0.5 ? 2 : 1; for (let h = 0; h < huecos; h++) { const c = Math.floor(az() * (N - ancho + 1)); for (let k = 0; k < ancho; k++) col[c + k] = az() < 0.25 && i > 4 ? 1 : 0; } }
        const partes = [];
        for (let c = 0; c < N; c++) {
          let f = c; while (f + 1 < N && col[f + 1] === col[c]) f++;
          const x = ((c + f + 1) / 2 - N / 2) * a, w = (f - c + 1) * a, h = col[c] === 2 ? alto : 0.95;
          if (col[c]) partes.push({ f: 'caja', p: [x, h / 2 + 0.04, 0], d: [w - 0.06, h, 1.5], c: col[c] === 1 ? 'acento2' : i % 2 ? 'peligro' : 'acento', pat: col[c] === 1 ? 'flechasLado' : 'rayas', c2: 'blanco', b: 0.3 });
          c = f;
        }
        const cuerpo = o.cuerpo({ p: [0, 0, -44], mov: { tipo: 'pasa', desde: t - 35 / vel, dura, d: [0, 0, 62] }, partes, ruido: 'disco' });
        o.muros.push({ cuerpo, llega: t, vel, pasos: col.flatMap((v, c) => (v < 2 ? [[(c + 0.5 - N / 2) * a, v]] : [])) });
        t += 4.7 - q * 2.1;
      }
      for (let i = 0; i < 24; i++) o.salidas.push([((i % 8) - 3.5) * 2.7, 0, -1 + Math.floor(i / 8) * 2.6, 0]);
      o.centro = [0, 0, 1, L / 2]; o.vacio = -12; o.mira = { yaw: 0, pitch: 0.42 };
    },
  },
  memotest: {
    nombre: 'El Memotest', tipo: 'aguante', tema: 'neon', dura: 140, dificil: 1,
    pista: 'Mirá los dibujos antes de que se tapen. Cuando aparezca uno en la pantalla, corré a pararte en ese.',
    armar(o) {
      const { az } = o, N = 4, d = 4.7, paso = d + 0.25, turnos = 11, l = [];
      o.memo = [];
      let t = 1;
      for (let i = 0; i < turnos; i++) {
        const q = i / (turnos - 1), cuantos = Math.min(8, 2 + Math.floor(i * 0.75)), uso = az.mezclar([...Array(8).keys()]).slice(0, cuantos), pide = uso[0];
        // la que se pide está cada vez en menos baldosas (de 6 a 1)
        const buenas = Math.max(1, Math.round(6 - q * 5.2)), lugares = az.mezclar([...Array(N * N).keys()]), dibujos = Array(N * N);
        lugares.forEach((b, k) => { dibujos[b] = k < buenas ? pide : uso[1 + (k % (cuantos - 1))]; });
        const tapa = t + 4.6 - q * 1.2, pregunta = tapa + 1.3, cae = pregunta + 4.8 - q * 1.7, vuelve = cae + 2.6;
        o.memo.push({ i, desde: t, tapa, pregunta, cae, vuelve, dibujos, pide });
        t = vuelve + 0.5;
      }
      for (let b = 0; b < N * N; b++) {
        const x = ((b % N) - (N - 1) / 2) * paso, z = (Math.floor(b / N) - (N - 1) / 2) * paso;
        l.push(o.cuerpo({ p: [x, 0, z], mov: { tipo: 'falta', l: o.memo.filter((u) => u.dibujos[b] !== u.pide).map((u) => [u.cae, u.vuelve]) }, baldosa: b, partes: [{ f: 'caja', p: [0, -0.45, 0], d: [d, 0.9, d], c: (b + Math.floor(b / N)) % 2 ? 'acento' : 'acento2', b: 0.22 }] }));
      }
      o.memo.cuerpos = l;
      for (let i = 0; i < 24; i++) { const f = Math.floor(i / 6); o.salidas.push([((i % 6) - 2.5) * 2.6, 0, 5.4 - f * 3.4, 0]); }
      o.centro = [0, 0, 0, paso * 2]; o.vacio = -14; o.mira = { yaw: 0, pitch: 0.68 };
    },
  },
  cola: {
    nombre: 'La Cola del Zorro', tipo: 'aguante', tema: 'canon', dura: 80, dificil: 1,
    pista: 'Acercate a uno que tenga cola y agarrásela (con E, clic derecho o el botón Agarrar). Pasan los que terminen con una.',
    armar(o) {
      const { az } = o, L = 21, H = 2.4;
      o.piso(0, 0, 0, L * 2, L * 2, { pat: 'damero', c2: 'piso2', h: 1.6, b: 0.3 });
      // borde bajo con salidas al vacío en el medio de cada lado
      for (const s of [-1, 1]) for (const q of [-1, 1]) { o.caja(s * (L + 0.1), 0.15, q * 13.2, 0.7, 1.1, 15.6, { c: 'borde', b: 0.25 }); o.caja(q * 13.2, 0.15, s * (L + 0.1), 15.6, 1.1, 0.7, { c: 'borde', b: 0.25 }); }
      // la meseta del medio, con dos rampas y un poste de goma arriba; por los otros lados se trepa
      o.piso(0, H, 0, 11, 11, { h: H, pat: 'girasol', c: 'acento2', c2: 'blanco', b: 0.3 });
      const a = Math.atan2(H, 5.5), d = Math.hypot(H, 5.5);
      for (const s of [-1, 1]) o.parte({ f: 'caja', p: [s * 2.6, H / 2 - 0.4 * Math.cos(a), s * (5.4 + 2.75) - s * 0.4 * Math.sin(a)], d: [4.4, 0.8, d + 0.3], r: [s * a, 0, 0], c: 'acento', pat: 'flechas', c2: 'blanco', b: 0.1 });
      o.cuerpo({ p: [0, H, 0], partes: [goma()], goma: true });
      // esquinas altas: se llega por la cama elástica o trepando
      for (const s of [-1, 1]) {
        o.piso(s * 15.5, 2.1, -s * 15.5, 8, 8, { h: 2.1, pat: 'rayas', c: 'pared', c2: 'acento', b: 0.3 });
        o.cuerpo({ p: [s * 9.2, 0, -s * 15.5], cama: true, partes: [{ f: 'cilindro', p: [0, 0.15, 0], d: [1.6, 0.5], c: 'acento', pat: 'cama', c2: 'blanco', b: 0.15, trampolin: 13 }] });
        o.poste(s * 14, 0, s * 14, 0.9, 1.5, { c: 'poste' });
        o.cuerpo({ p: [s * 14, 0.82, s * 14], mov: { tipo: 'gira', eje: 'y', vel: s * 1.25, fase: az() * PI }, ruido: 'aspa', partes: [0, PI].map((k) => ({ f: 'capsula', p: [Math.cos(k) * 3.4, 0, Math.sin(k) * 3.4], d: [0.4, 5.4], r: [0, -k, PI / 2], c: 'peligro', pat: 'anillos', c2: 'blanco', golpe: 0.9 })) });
        for (const q of [-1, 1]) o.cuerpo({ p: [s * 13 + az.entre(-1, 1), 0, q * 3.4 + az.entre(-0.8, 0.8)], partes: [goma()], goma: true });
      }
      for (let i = 0; i < 24; i++) { const g = (i / 24) * PI * 2, q = i % 2 ? 11.6 : 9.4; o.salidas.push([Math.cos(g) * q, 0, Math.sin(g) * q, Math.atan2(Math.cos(g), Math.sin(g))]); }
      for (const [x, z] of [[0, 14], [0, -14], [-17, 8], [17, -8]]) o.puntos.push({ p: [x, 0, z], a: 2 });
      o.centro = [0, 0, 0, L]; o.vacio = -12; o.cola = true;
    },
  },
  merienda: {
    nombre: 'La Merienda', tipo: 'aguante', tema: 'merienda', dura: 170, dificil: 2, final: true,
    pista: 'Las galletitas se rompen cuando las pisás. No caigas a la chocolatada.',
    armar(o) {
      const r = 1.28, dx = r * Math.sqrt(3) + 0.1, dz = r * 1.5 + 0.09, R = 14.4;
      for (let capa = 0; capa < 5; capa++) for (let f = -9; f <= 9; f++) for (let k = -9; k <= 9; k++) {
        const x = (k + (f & 1) / 2) * dx, z = f * dz;
        if (Math.hypot(x, z) > R - capa * 0.5) continue;
        o.cuerpo({ p: [x, -capa * 6, z], cae: true, galletita: capa, partes: [{ f: 'cilindro', p: [0, -0.3, 0], d: [r * 0.985, 0.6], c: ['galleta', 'galleta2', 'galleta3'][capa % 3], hex: true }] });
      }
      const n = 24;
      for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, q = i % 2 ? 10.6 : 6.4; o.salidas.push([Math.cos(a) * q, 0.05, Math.sin(a) * q, Math.atan2(Math.cos(a), Math.sin(a))]); }
      o.centro = [0, 0, 0, R]; o.vacio = -30; o.pisa = 0.9;
    },
  },
};

/** Alto de la marea a la hora t (La Marea Dulce): al que lo alcanza queda afuera. */
export function mareaEn(R, t) { const m = R.marea; return m ? m.y + Math.max(0, t - m.desde) * m.vel + Math.max(0, t - m.desde) ** 2 * m.acel : -Infinity; }

/** El Memotest a la hora t: { turno, etapa: 'mira' | 'tapado' | 'busca' | 'cae', falta: segundos que quedan de la etapa }. */
export function memoEn(R, t) {
  for (const u of R.memo) {
    if (t >= u.vuelve) continue;
    const l = [['mira', u.tapa], ['tapado', u.pregunta], ['busca', u.cae], ['cae', u.vuelve]];
    for (const [etapa, hasta] of l) if (t < hasta) return { turno: u, etapa, falta: hasta - t };
  }
  return null;
}
export const DIBUJOS = ['a la estrella', 'al corazón', 'al rayo', 'a la luna', 'a la gota', 'al pochoclo', 'a la flor', 'a la corona'];

export function crearRecorrido(id, semilla = 1) {
  const D = RECORRIDOS[id];
  if (!D) return null;
  const o = new Obra(semilla * 31 + id.length * 7);
  D.armar(o);
  let y = Infinity;
  for (const n of o.ruta) y = Math.min(y, n[1]);
  // largo de la ruta hasta cada punto, para saber quién va primero
  let largo = 0;
  const hasta = o.ruta.map((n, i) => { if (i) { const p = o.ruta[i - 1]; largo += Math.hypot(n[0] - p[0], n[1] - p[1], n[2] - p[2]); } return largo; });
  const R = {
    id, semilla, nombre: D.nombre, pista: D.pista, tipo: D.tipo, tema: D.tema, dura: D.dura, final: !!D.final, cuerpos: o.cuerpos, zonas: o.zonas, ruta: o.ruta, hasta, largo,
    puntos: o.puntos, salidas: o.salidas, meta: o.meta || null, corona: !!o.corona, centro: o.centro || null, deco: o.deco, caidas: o.caidas, pisa: o.pisa || 0, vacio: o.vacio ?? y - 9,
    marea: o.marea || null, muros: o.muros || null, memo: o.memo || null, mira: o.mira || null, cola: !!o.cola,
  };
  // filas de puertas: qué cuerpo es cada una
  R.filas = o.ruta.map((n, i) => (n[4] ? { nodo: i, z: n[4].zP, puertas: o.cuerpos.flatMap((c, k) => (c.puerta && Math.abs(c.p[2] - n[4].zP) < 0.1 ? [{ i: k, x: c.p[0], falsa: c.puerta.falsa }] : [])) } : null)).filter(Boolean);
  return R;
}

/** Altura a la que ya se cayó del recorrido, según por qué tramo va. */
export function fondo(R, tramo) {
  if (R.tipo === 'aguante') return R.vacio;
  const a = R.ruta[Math.max(0, tramo - 1)], b = R.ruta[Math.min(R.ruta.length - 1, tramo + 2)];
  return Math.min(a[1], b[1]) - 7.5;
}

/** Cuánto lleva recorrido alguien en (x, y, z). `desde`: en qué tramo iba (no se busca en toda la ruta). Devuelve [metros, tramo]. */
export function avance(R, x, y, z, desde = 0) {
  let mejor = Infinity, m = R.hasta[desde] || 0, tramo = desde;
  const a0 = Math.max(0, desde - 3), a1 = Math.min(R.ruta.length - 1, desde + 6);
  for (let i = a0; i < a1; i++) {
    const a = R.ruta[i], b = R.ruta[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz || 1;
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / l2));
    const d = Math.hypot((a[0] + dx * k - x) * 0.3, (a[1] + dy * k - y) * 1.5, a[2] + dz * k - z);
    if (d < mejor - 1e-6) { mejor = d; m = R.hasta[i] + (R.hasta[i + 1] - R.hasta[i]) * k; tramo = i; }
  }
  return [m, tramo];
}
