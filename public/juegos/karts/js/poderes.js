// Los poderes de Kartazo: qué toca según el puesto y cómo se mueven los que se tiran. Compartido por el servidor (que
// reparte, y decide si le pegan a los rivales de la compu) y el navegador (que dibuja y decide si le pegan al propio).

export const PODERES = {
  nitro: { nombre: 'Nitro', texto: 'Un empujón al toque', usos: 1, peso: [22, 20, 8, 0] },
  nitro3: { nombre: 'Triple nitro', texto: 'Tres empujones', usos: 3, peso: [0, 12, 22, 14] },
  bombucha: { nombre: 'Bombucha', texto: 'Sale derecho y rebota en las paredes', usos: 1, peso: [22, 18, 8, 0] },
  bombucha3: { nombre: 'Triple bombucha', texto: 'Tres para repartir', usos: 3, peso: [0, 12, 12, 4] },
  barrilete: { nombre: 'Barrilete', texto: 'Persigue al que va adelante', usos: 1, peso: [0, 16, 18, 10] },
  dulce: { nombre: 'Dulce de leche', texto: 'Dejás un charco pegajoso atrás', usos: 1, peso: [30, 10, 2, 0] },
  burbuja: { nombre: 'Burbuja', texto: 'Aguanta un golpe', usos: 1, peso: [26, 8, 4, 0] },
  espuma: { nombre: 'Nieve loca', texto: 'Les tapa la vista a los de adelante', usos: 1, peso: [0, 6, 12, 10] },
  bombo: { nombre: 'Murga', texto: 'Nada te frena y al que tocás lo hacés girar', usos: 1, peso: [0, 1, 14, 26] },
  bondi: { nombre: 'Bondi expreso', texto: 'Subite, maneja solo', usos: 1, peso: [0, 0, 5, 36] },
};
export const LISTA = Object.keys(PODERES);
export const RULETA = 1.7;          // segundos que gira antes de poder usarlo
export const DURA = { nitro: 1.35, burbuja: 14, espuma: 5.5, bombo: 7, bondi: 5.2, dulce: 45 };
export const CAJA_VUELVE = 3.2;
export const RADIO_CAJA = 1.9, RADIO_CHARCO = 1.55;

/** Qué toca. lugar: 0 = va primero, 1 = va último. El bondi es solo para el que quedó lejos de verdad. */
export function sortear(lugar, lejos = 0, azar = Math.random) {
  const q = Math.max(0, Math.min(3, lugar * 3)), i = Math.min(2, Math.floor(q)), t = q - i;
  const pesos = LISTA.map((id) => { const p = PODERES[id].peso; let v = p[i] + (p[i + 1] - p[i]) * t; if (id === 'bondi' && lejos < 60) v = 0; if (id === 'bombo' && lejos < 25) v *= 0.3; return v; });
  let r = azar() * pesos.reduce((a, b) => a + b, 0);
  for (let k = 0; k < pesos.length; k++) { r -= pesos[k]; if (r <= 0 && pesos[k] > 0) return LISTA[k]; }
  return 'nitro';
}

// ---------- lo que se tira ----------
const VEL = { bombucha: 50, barrilete: 46 };
/** Crea un tiro. `k` = { x, y, z, ang, v, cor, corte } de quien lo tira. */
export function nuevoTiro(id, tipo, de, k, atras = false, objetivo = 0) {
  const a = k.ang + (atras ? Math.PI : 0), s = Math.sin(a), c = Math.cos(a);
  return { id, tipo, de, objetivo, x: k.x + s * 2.4, y: k.y + 0.7, z: k.z + c * 2.4, ang: a, v: atras ? 30 : Math.max(VEL[tipo], k.v + 16), cor: k.cor || 0, corte: k.corte ?? null, edad: 0, vida: tipo === 'barrilete' ? 11 : 3.6, rebotes: 0, fin: false };
}
/** Un paso. `meta` = { x, y, z } de a quién persigue el barrilete, o null. */
export function moverTiro(p, dt, pista, meta = null) {
  p.edad += dt;
  if (p.edad > p.vida) { p.fin = true; return; }
  if (p.tipo === 'barrilete') {
    const c = pista.corredores[p.cor] || pista.eje;
    let gx, gz, d2 = Infinity;
    if (meta) { gx = meta.x; gz = meta.z; d2 = (gx - p.x) ** 2 + (gz - p.z) ** 2; }
    if (d2 > 26 * 26) { const q = c.punto((p.s ?? 0) + 11, c.linea[p.corte || 0], p._q ||= {}); gx = q.x; gz = q.z; } // lejos: sigue la calle
    const quiere = Math.atan2(gx - p.x, gz - p.z); let e = (quiere - p.ang) % (Math.PI * 2); if (e > Math.PI) e -= Math.PI * 2; if (e < -Math.PI) e += Math.PI * 2;
    p.ang += Math.max(-4.6 * dt, Math.min(4.6 * dt, e));
    if (d2 < 100 && Math.abs(e) > 1.7) p.vida = Math.min(p.vida, p.edad + 0.6); // se pasó de largo
  }
  p.x += Math.sin(p.ang) * p.v * dt; p.z += Math.cos(p.ang) * p.v * dt;
  const o = pista.ubicar(p.x, p.z, p.y, p);
  p.s = o.s;
  if (o.lim > 0.6 && !o.abierto) {
    if (p.tipo === 'bombucha') {
      if (++p.rebotes > 3) { p.fin = true; return; }
      const nx = o.tz * o.ladoLim, nz = -o.tx * o.ladoLim, vx = Math.sin(p.ang), vz = Math.cos(p.ang), vn = vx * nx + vz * nz;
      if (vn < 0) p.ang = Math.atan2(vx - 2 * vn * nx, vz - 2 * vn * nz);
      p.x += nx * (o.lim - 0.5); p.z += nz * (o.lim - 0.5);
    }
  }
  const h = pista.piso(o), alto = p.tipo === 'barrilete' ? 1.5 : 0.65;
  if (h === -Infinity) { if (p.tipo === 'bombucha') p.y -= 14 * dt; if (p.y < o.y - 6) p.fin = true; } else p.y += (h + alto - p.y) * Math.min(1, dt * 14);
}
/** ¿El tiro toca este kart? A quien lo tiró no le pega en el primer momento. */
export const tocaTiro = (p, k, id) => !(p.de === id && p.edad < 0.6) && (p.x - k.x) ** 2 + (p.z - k.z) ** 2 < 1.9 * 1.9 && Math.abs(p.y - k.y - 0.7) < 2.2;
export const tocaCharco = (c, k, id, ahora) => !(c.de === id && ahora - c.nace < 900) && k.suelo !== false && (c.x - k.x) ** 2 + (c.z - k.z) ** 2 < (RADIO_CHARCO + 0.55) ** 2 && Math.abs(c.y - k.y) < 1.6;

// ---------- estado de cada kart en la red ----------
// Un kart son 21 bytes, los mismos de ida y de vuelta. En la vuelta van todos juntos en un solo mensaje por sala.
export const M = { SUELO: 1, DER_I: 2, DER_D: 4, NIVEL1: 8, NIVEL2: 16, TURBO: 32, TROMPO: 64, VUELA: 128, BURBUJA: 256, MURGA: 512, BONDI: 1024, LENTO: 2048, CAIDO: 4096, ESPUMA: 8192, LLEGO: 16384, INMUNE: 32768 };
// los dos bits de derrape prendidos a la vez = va planeando con el barrilete
export const planeaDe = (m) => (m & 6) === 6, derrapeDe = (m) => ((m & 6) === M.DER_I ? -1 : (m & 6) === M.DER_D ? 1 : 0);
export const BYTES = 21;
const i16 = (v) => Math.max(-32768, Math.min(32767, Math.round(v))), i8 = (v) => Math.max(-127, Math.min(127, Math.round(v)));
const vuelta = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
export function marcasDe(k) {
  return (k.suelo ? M.SUELO : 0) | (k.planea ? M.DER_I | M.DER_D : k.derrape < 0 ? M.DER_I : k.derrape > 0 ? M.DER_D : 0) | ((k.nivel & 1) ? M.NIVEL1 : 0) | ((k.nivel & 2) ? M.NIVEL2 : 0) | (k.turbo > 0 ? M.TURBO : 0)
    | (k.golpe > 0 ? (k.tipoGolpe === 2 ? M.VUELA : M.TROMPO) : 0) | (k.burbuja > 0 ? M.BURBUJA : 0) | (k.murga > 0 ? M.MURGA : 0) | (k.bondi > 0 ? M.BONDI : 0) | (k.lento > 0 ? M.LENTO : 0) | (k.caido > 0 ? M.CAIDO : 0) | (k.espuma > 0 ? M.ESPUMA : 0) | (k.llego ? M.LLEGO : 0) | (k.inmune > 0 && k.golpe <= 0 ? M.INMUNE : 0);
}
/** Escribe un kart en un DataView. k = kart de fisica.js (o un estado leído). hora: ms del servidor. */
export function escribir(v, p, slot, k, hora) {
  v.setUint8(p, slot); v.setInt16(p + 1, i16(k.x * 100)); v.setInt16(p + 3, i16(k.y * 100)); v.setInt16(p + 5, i16(k.z * 100)); v.setInt16(p + 7, i16(vuelta(k.ang) * 10000)); v.setInt16(p + 9, i16(k.v * 100));
  v.setInt8(p + 11, i8(k.lat * 12)); v.setInt8(p + 12, i8((k.giro || 0) * 40)); v.setInt8(p + 13, i8((k.dir || 0) * 100)); v.setInt8(p + 14, i8((k.angVis || 0) * 100));
  v.setUint16(p + 15, k.marcas ?? marcasDe(k)); v.setUint16(p + 17, Math.max(0, Math.min(65535, Math.round((k.avance + 100) * 10)))); v.setUint16(p + 19, Math.floor(hora) & 65535);
}
export function leer(v, p, o = {}) {
  o.slot = v.getUint8(p); o.x = v.getInt16(p + 1) / 100; o.y = v.getInt16(p + 3) / 100; o.z = v.getInt16(p + 5) / 100; o.ang = v.getInt16(p + 7) / 10000; o.v = v.getInt16(p + 9) / 100;
  o.lat = v.getInt8(p + 11) / 12; o.giro = v.getInt8(p + 12) / 40; o.dir = v.getInt8(p + 13) / 100; o.angVis = v.getInt8(p + 14) / 100;
  o.marcas = v.getUint16(p + 15); o.avance = v.getUint16(p + 17) / 10 - 100; o.hora = v.getUint16(p + 19);
  return o;
}
/** Hora completa a partir de los 16 bits que viajan. */
export const horaEntera = (h, ahora) => { const b = Math.floor(ahora), d = ((b & 65535) - h + 98304) % 65536 - 32768; return b - d; };
