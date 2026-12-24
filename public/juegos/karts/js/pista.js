// Geometría de una pista, compartida por el servidor (bots, posiciones, poderes) y el navegador (física y dibujo). No usa
// Three.js. Una pista es un corredor principal cerrado y, si tiene, atajos ("ramas") que salen y vuelven a él.
//
// Cada corredor se guarda como una lista de cortes cada PASO metros: centro, dirección, normal hacia la DERECHA, medio
// ancho de la calle, banquinas, peralte y banderas (puente, túnel, hueco, borde abierto, piso). Un kart siempre recuerda en
// qué corredor y corte está, así los puentes que pasan por arriba de otra parte de la pista no se confunden.
//
// En los datos (pistas/*.js) los lugares se dan en "u": el número de punto del eje, con decimales (5.5 = a mitad de camino
// entre el punto 5 y el 6). Así se puede mover un punto sin recalcular dónde va cada cosa.

import { armarMoviles } from './moviles.js';

export const PASO = 1.6;
export const RADIO_KART = 0.95;
export const PISOS = ['asfalto', 'tierra', 'arena', 'nieve', 'hielo', 'madera', 'metal', 'pasto'];
const F = { PUENTE: 1, HUECO: 2, TUNEL: 4, ABIERTO_I: 8, ABIERTO_D: 16 };
export { F as BANDERAS };

const lerp = (a, b, t) => a + (b - a) * t;
export const angDif = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// Catmull-Rom centrípeta: pasa por todos los puntos sin rulos aunque estén a distancias muy distintas
function catmull(p0, p1, p2, p3, t, n) {
  const d = (a, b) => Math.max(1e-4, Math.hypot(a[0] - b[0], a[1] - b[1]) ** 0.5);
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), tt = lerp(t1, t2, t);
  const out = new Array(n);
  for (let k = 0; k < n; k++) {
    const A1 = ((t1 - tt) * p0[k] + (tt - t0) * p1[k]) / (t1 - t0), A2 = ((t2 - tt) * p1[k] + (tt - t1) * p2[k]) / (t2 - t1), A3 = ((t3 - tt) * p2[k] + (tt - t2) * p3[k]) / (t3 - t2);
    const B1 = ((t2 - tt) * A1 + (tt - t0) * A2) / (t2 - t0), B2 = ((t3 - tt) * A2 + (tt - t1) * A3) / (t3 - t1);
    out[k] = ((t2 - tt) * B1 + (tt - t1) * B2) / (t2 - t1);
  }
  return out;
}

function suavizar(a, radio, cerrado, veces = 2) {
  const n = a.length;
  for (let v = 0; v < veces; v++) {
    const c = Float32Array.from(a);
    for (let i = 0; i < n; i++) {
      let s = 0, m = 0;
      for (let k = -radio; k <= radio; k++) {
        let j = i + k;
        if (cerrado) j = (j + n) % n; else if (j < 0 || j >= n) continue;
        s += c[j]; m++;
      }
      a[i] = s / m;
    }
  }
}

class Corredor {
  constructor(def, puntos, cerrado, id) {
    this.id = id; this.cerrado = cerrado; this.blando = !!def.blando; // blando: frena como la banquina (atajo que pide un turbo)
    // puntos: [x, z, y, ancho]. 1) muestreo fino  2) cortes a distancia pareja
    const esc = def.escala ?? 1, P = puntos.map((p) => [p[0], p[1], (p[2] ?? 0) * esc, p[3] ?? def.ancho ?? 13]); // escala: cuánto se exageran las alturas
    const n = P.length, tramos = cerrado ? n : n - 1, fino = [];
    const en = (i) => {
      if (cerrado) return P[(i + n * 2) % n];
      if (i < 0) return P[0].map((v, k) => 2 * v - P[1][k]);
      if (i >= n) return P[n - 1].map((v, k) => 2 * v - P[n - 2][k]);
      return P[i];
    };
    for (let i = 0; i < tramos; i++) for (let k = 0; k < 40; k++) fino.push([...catmull(en(i - 1), en(i), en(i + 1), en(i + 2), k / 40, 4), i + k / 40]);
    fino.push([...en(tramos).slice(0, 4), tramos]);
    let L = 0;
    const acum = [0];
    for (let i = 1; i < fino.length; i++) { L += Math.hypot(fino[i][0] - fino[i - 1][0], fino[i][1] - fino[i - 1][1]); acum.push(L); }
    const N = Math.max(4, Math.round(L / PASO)) + (cerrado ? 0 : 1);
    this.n = N; this.largo = L; this.paso = L / (cerrado ? N : N - 1);
    for (const k of ['x', 'y', 'z', 'tx', 'tz', 'w', 'mi', 'md', 'per', 'curva', 'u', 'linea', 'pend']) this[k] = new Float32Array(N);
    this.f = new Uint8Array(N); this.piso = new Uint8Array(N);
    for (let i = 0, j = 0; i < N; i++) {
      const s = i * this.paso;
      while (j < fino.length - 2 && acum[j + 1] < s) j++;
      const t = Math.min(1, (s - acum[j]) / Math.max(1e-6, acum[j + 1] - acum[j])), a = fino[j], b = fino[j + 1];
      this.x[i] = lerp(a[0], b[0], t); this.z[i] = lerp(a[1], b[1], t); this.y[i] = lerp(a[2], b[2], t); this.w[i] = lerp(a[3], b[3], t) / 2; this.u[i] = lerp(a[4], b[4], t);
    }
    suavizar(this.y, 3, cerrado); suavizar(this.w, 3, cerrado);
    for (let i = 0; i < N; i++) {
      const a = this.vecino(i, -1), b = this.vecino(i, 1), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / l; this.tz[i] = dz / l;
      this.pend[i] = (this.y[b] - this.y[a]) / l;
    }
    for (let i = 0; i < N; i++) {
      const a = this.vecino(i, -2), b = this.vecino(i, 2);
      const g = angDif(Math.atan2(this.tx[b], this.tz[b]), Math.atan2(this.tx[a], this.tz[a]));
      this.curva[i] = g / (this.paso * 4); // > 0 dobla a la izquierda (ver `ang` en fisica.js)
    }
    suavizar(this.curva, 2, cerrado);
    // banquinas y banderas por tramos
    this.mi.fill(def.margen?.[0] ?? def.margen ?? 4); this.md.fill(def.margen?.[1] ?? def.margen ?? 4);
    this.piso.fill(PISOS.indexOf(def.piso || 'asfalto'));
    for (const t of def.tramos || []) this.enRango(t.de, t.a, (i) => {
      if (t.puente) this.f[i] |= F.PUENTE;
      if (t.hueco) this.f[i] |= F.HUECO;
      if (t.tunel) this.f[i] |= F.TUNEL;
      if (t.abierto) this.f[i] |= F.ABIERTO_I | F.ABIERTO_D;
      if (t.margen !== undefined) { this.mi[i] = t.margen[0] ?? t.margen; this.md[i] = t.margen[1] ?? t.margen; }
      if (t.piso) this.piso[i] = PISOS.indexOf(t.piso);
    });
    suavizar(this.mi, 4, cerrado, 1); suavizar(this.md, 4, cerrado, 1);
    // del lado de adentro de una curva la banquina no puede pasar del centro de la curva
    for (let i = 0; i < N; i++) {
      const R = 1 / Math.max(1e-4, Math.abs(this.curva[i])), tope = Math.max(0.6, R * 0.8 - this.w[i]);
      if (this.curva[i] > 0) this.mi[i] = Math.min(this.mi[i], tope); else this.md[i] = Math.min(this.md[i], tope);
    }
    suavizar(this.mi, 3, cerrado, 1); suavizar(this.md, 3, cerrado, 1);
    // peralte: la calle se inclina hacia adentro de la curva (derecha arriba si dobla a la izquierda)
    for (let i = 0; i < N; i++) this.per[i] = Math.max(-0.2, Math.min(0.2, this.curva[i] * (def.peralte ?? 3.2)));
    for (const t of def.tramos || []) if (t.peralte !== undefined) this.enRango(t.de, t.a, (i) => { this.per[i] = t.peralte; });
    suavizar(this.per, 6, cerrado);
  }

  vecino(i, d) { const j = i + d; return this.cerrado ? (j + this.n) % this.n : Math.max(0, Math.min(this.n - 1, j)); }
  enRango(de, a, f) {
    const M = this.cerrado ? Math.round(this.u[this.n - 1] + 0.5) : Infinity;
    for (let i = 0; i < this.n; i++) { const u = this.u[i]; if (de <= a ? u >= de && u <= a : u >= de || u <= a) f(i); }
    return M;
  }
  /** Metros desde el principio para un lugar dado en u. */
  metros(u) {
    let mejor = 0, d = Infinity;
    for (let i = 0; i < this.n; i++) { const e = Math.abs(this.u[i] - u); if (e < d) { d = e; mejor = i; } }
    return mejor * this.paso;
  }
  corte(s) { const i = Math.floor(s / this.paso); return this.cerrado ? ((i % this.n) + this.n) % this.n : Math.max(0, Math.min(this.n - 2, i)); }

  /** Dónde cae (x, z) en este corredor buscando alrededor del corte `i0` (o en todo, si es null). Escribe en `o`. */
  ubicar(x, z, i0, o, radio = 10) {
    const { n } = this;
    let mejor = -1, md = Infinity;
    if (i0 == null) { for (let i = 0; i < n; i++) { const dx = x - this.x[i], dz = z - this.z[i], d = dx * dx + dz * dz; if (d < md) { md = d; mejor = i; } } } else {
      for (let k = -radio; k <= radio; k++) {
        let i = i0 + k;
        if (this.cerrado) i = (i + n) % n; else if (i < 0 || i >= n) continue;
        const dx = x - this.x[i], dz = z - this.z[i], d = dx * dx + dz * dz;
        if (d < md) { md = d; mejor = i; }
      }
    }
    if (mejor < 0) mejor = Math.max(0, Math.min(n - 1, i0));
    // proyección sobre el segmento que sale o el que llega: da un resultado continuo
    const av = (x - this.x[mejor]) * this.tx[mejor] + (z - this.z[mejor]) * this.tz[mejor];
    let i = av >= 0 ? mejor : this.vecino(mejor, -1), j = this.vecino(i, 1);
    if (i === j) { i = this.vecino(j, -1); }
    // t donde la recta (corte interpolado) pasa por el punto
    const da = (x - this.x[i]) * this.tx[i] + (z - this.z[i]) * this.tz[i], db = (x - this.x[j]) * this.tx[j] + (z - this.z[j]) * this.tz[j];
    const t = Math.max(0, Math.min(1, da / Math.max(1e-6, da - db)));
    const cx = lerp(this.x[i], this.x[j], t), cz = lerp(this.z[i], this.z[j], t);
    let tx = lerp(this.tx[i], this.tx[j], t), tz = lerp(this.tz[i], this.tz[j], t);
    const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    o.c = this; o.i = mejor; o.a = i; o.b = j; o.t = t; o.tx = tx; o.tz = tz;
    o.s = (i + t) * this.paso;
    o.d = (x - cx) * -tz + (z - cz) * tx; // + = a la derecha
    o.fuera = !this.cerrado && (da < -1 && i === 0 || db > 1 && j === n - 1);
    o.w = lerp(this.w[i], this.w[j], t); o.mi = lerp(this.mi[i], this.mi[j], t); o.md = lerp(this.md[i], this.md[j], t);
    o.f = this.f[mejor]; o.piso = this.piso[mejor];
    o.per = lerp(this.per[i], this.per[j], t); o.y0 = lerp(this.y[i], this.y[j], t); o.pend = lerp(this.pend[i], this.pend[j], t);
    o.y = o.y0 + o.per * o.d;
    return o;
  }
  /** Punto del mundo a `s` metros y `d` a la derecha. */
  punto(s, d = 0, o = {}) {
    let q = s / this.paso;
    if (this.cerrado) q = ((q % this.n) + this.n) % this.n; else q = Math.max(0, Math.min(this.n - 1.001, q));
    const i = Math.floor(q), t = q - i, j = this.vecino(i, 1);
    let tx = lerp(this.tx[i], this.tx[j], t), tz = lerp(this.tz[i], this.tz[j], t);
    const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    o.x = lerp(this.x[i], this.x[j], t) - tz * d; o.z = lerp(this.z[i], this.z[j], t) + tx * d;
    o.y = lerp(this.y[i], this.y[j], t) + lerp(this.per[i], this.per[j], t) * d;
    o.tx = tx; o.tz = tz; o.i = i; o.ang = Math.atan2(tx, tz); o.w = lerp(this.w[i], this.w[j], t); o.pend = lerp(this.pend[i], this.pend[j], t); o.per = lerp(this.per[i], this.per[j], t);
    return o;
  }
}

export class Pista {
  constructor(def) {
    this.def = def; this.id = def.id; this.vueltas = def.vueltas || 3;
    const eje = this.eje = new Corredor(def, def.eje, true, 0);
    this.largo = eje.largo;
    this.corredores = [eje];
    this.ramas = (def.ramas || []).map((r, k) => {
      const c = new Corredor({ ...def, tramos: [], margen: 1, ...r }, r.puntos, false, k + 1);
      // dónde sale y dónde vuelve, en metros del eje: el avance por el atajo se reparte parejo entre los dos
      const o = {};
      c.s0 = eje.ubicar(c.x[0], c.z[0], null, o).s; c.s1 = eje.ubicar(c.x[c.n - 1], c.z[c.n - 1], null, o).s;
      c.salto = ((c.s1 - c.s0) % this.largo + this.largo) % this.largo;
      this.corredores.push(c);
      return c;
    });
    this.lineaRapida();
    this.rampas = (def.rampas || []).map((r) => {
      const c = this.corredores[r.rama || 0], s = c.metros(r.u);
      return { ...r, c, s, d: r.d || 0, ancho: r.ancho || c.w[c.corte(s)] * 2, largo: r.largo || 5, alto: r.alto || 1.3 };
    });
    this.turbos = (def.turbos || []).map((r) => { const c = this.corredores[r.rama || 0], s = c.metros(r.u); return { c, s, d: r.d || 0, ancho: r.ancho || 3.4, largo: r.largo || 5, ...c.punto(s, r.d || 0) }; });
    this.cajas = [];
    for (const g of def.cajas || []) {
      const c = this.corredores[g.rama || 0], s = c.metros(g.u), w = c.w[c.corte(s)], n = g.n || 5, l = g.ancho ?? w * 1.5;
      for (let k = 0; k < n; k++) { const d = (g.d || 0) + (n === 1 ? 0 : (k / (n - 1) - 0.5) * l); this.cajas.push({ ...c.punto(s, d), c, s, d, alto: g.alto || 0 }); }
    }
    this.alfajores = [];
    for (const g of def.alfajores || []) {
      const c = this.corredores[g.rama || 0], s = c.metros(g.u), n = g.n || 5;
      for (let k = 0; k < n; k++) this.alfajores.push({ ...c.punto(s + k * (g.sep ?? 3.2), (g.d || 0) + (g.dd || 0) * k), alto: (g.alto || 0) + (g.arco ? Math.sin(((k + 0.5) / n) * Math.PI) * g.arco : 0) });
    }
    this.moviles = armarMoviles(def, eje); // pelotas, piedras, pingüinos: se mueven según la hora del servidor
    this.temp = [{}, {}];
    this.sLargada = eje.metros(def.largada ?? 0); // la meta
  }

  // Trazado ideal: cada corte se corre hacia donde la curva queda más abierta, sin salirse de la calle. Lo siguen los bots.
  lineaRapida() {
    for (const c of this.corredores) {
      const d = c.linea, { n } = c;
      for (let v = 0; v < 260; v++) for (let i = 0; i < n; i++) {
        const k = 5, a = c.vecino(i, -k), b = c.vecino(i, k);
        const ax = c.x[a] - c.tz[a] * d[a], az = c.z[a] + c.tx[a] * d[a], bx = c.x[b] - c.tz[b] * d[b], bz = c.z[b] + c.tx[b] * d[b];
        const lado = ((ax + bx) / 2 - c.x[i]) * -c.tz[i] + ((az + bz) / 2 - c.z[i]) * c.tx[i], tope = Math.max(0, c.w[i] - 2.2);
        d[i] = Math.max(-tope, Math.min(tope, d[i] * 0.4 + lado * 0.6));
      }
      if (!c.cerrado) { d[0] = d[1] = d[n - 1] = d[n - 2] = 0; }
    }
  }

  /** Avance en metros del eje (0..largo) para un lugar de cualquier corredor. */
  avance(c, s) { return c.id === 0 ? s : (c.s0 + (s / c.largo) * c.salto) % this.largo; }

  /**
   * Dónde está un kart. `k.cor` y `k.corte` son su corredor y corte del paso anterior (se actualizan). Devuelve
   * { c, s, d, w, y, dentro, … }: `lim` negativo = adentro de las paredes; en los atajos manda el corredor que lo contiene.
   */
  ubicar(x, z, y, k) {
    const [A, B] = this.temp, act = this.corredores[k.cor] || this.eje;
    act.ubicar(x, z, k.corte, A, 8);
    this.limite(A);
    let r = A;
    if (this.ramas.length) {
      const av = this.avance(act, A.s);
      for (const c of this.corredores) {
        if (c === act) continue;
        if (c.id) { // atajo: solo si estamos cerca de su tramo
          const da = ((av - c.s0 + this.largo * 1.5) % this.largo) - this.largo / 2;
          if (act.id || da < -25 || da > c.salto + 25) continue;
        }
        c.ubicar(x, z, null, B);
        if (B.fuera) continue;
        this.limite(B);
        if (Math.abs(B.y - y) > 4 && Math.abs(A.y - y) < 4) continue;
        // se cambia si acá está adentro y allá no, o si acá pisa calle y allá banquina
        const calleA = Math.abs(A.d) < A.w && !A.fuera, calleB = Math.abs(B.d) < B.w;
        if ((B.lim < 0 && A.lim >= 0) || A.fuera || (calleB && !calleA && B.lim < 0) || (A.lim >= 0 && B.lim < A.lim)) { r = B; break; }
      }
    }
    k.cor = r.c.id; k.corte = r.i;
    return r;
  }
  limite(o) { // cuánto se pasó de la pared (con el radio del kart); borde abierto = no hay pared
    const i = -o.d - (o.w + o.mi) + RADIO_KART, d = o.d - (o.w + o.md) + RADIO_KART;
    o.lim = Math.max(i, d); o.ladoLim = i > d ? -1 : 1;
    o.abierto = !!(o.f & (i > d ? F.ABIERTO_I : F.ABIERTO_D));
    return o;
  }
  /** Altura del piso en ese lugar, con las rampas. -Infinity en los huecos y fuera de los bordes abiertos. */
  piso(o) {
    o.planeo = 0;
    if (o.f & F.HUECO) return -Infinity;
    if (o.abierto && o.lim > RADIO_KART) return -Infinity;
    let h = 0;
    for (const r of this.rampas) {
      if (r.c !== o.c) continue;
      let ds = o.s - r.s;
      if (r.c.cerrado) { if (ds < -this.largo / 2) ds += this.largo; if (ds > this.largo / 2) ds -= this.largo; }
      if (ds < 0 || ds > r.largo || Math.abs(o.d - r.d) > r.ancho / 2) continue;
      const t = ds / r.largo;
      h = Math.max(h, r.alto * t * t * (1.6 - 0.6 * t)); // arranca suave, para no frenar en seco
      if (r.planeo) o.planeo = r.planeo; // al salir de esta rampa se abre el barrilete y se planea
    }
    return o.y + h;
  }
  /** Dónde se vuelve después de caerse: si era un hueco, del otro lado (si no, no habría envión para saltarlo). */
  dondeVuelve(cor, s) {
    const c = this.corredores[cor]; let hueco = false;
    for (let q = 0; q < 85; q += c.paso) { const h = c.f[c.corte(s + q)] & F.HUECO; if (h) hueco = true; else if (hueco) return s + q + 5; else if (q > 35) break; }
    return s;
  }
  /** Lugar de largada n (0 = primero). Dos filas en zigzag detrás de la meta. */
  grilla(n) { return this.eje.punto(this.sLargada - 6 - n * 3.4, (n % 2 ? 1 : -1) * Math.min(3.4, this.eje.w[0] * 0.5)); }
}
