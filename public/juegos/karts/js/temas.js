// Cómo se ve cada pista: colores, luz, cielo, relieve natural, paredes y qué decorado va en cada lugar.
// alto(x, z): altura del terreno lejos de la calle (la calle y su banquina las pone la pista). agua: nivel, o null.
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function valor(x, z) { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
export function ruido(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (valor(i, j) * (1 - a) + valor(i + 1, j) * a) * (1 - b) + (valor(i, j + 1) * (1 - a) + valor(i + 1, j + 1) * a) * b;
}
export const montes = (x, z) => ruido(x, z) * 0.6 + ruido(x * 2.1 + 9, z * 2.1 - 4) * 0.28 + ruido(x * 4.3, z * 4.3 + 7) * 0.12;
const cerca = (x, z, cx, cz, r) => Math.max(0, 1 - Math.hypot(x - cx, z - cz) / r);

export const TEMAS = {
  costanera: {
    cielo: { arriba: '#2f8fe8', medio: '#7cc6f7', abajo: '#e9f7ff', nubes: 0.95, sol: [0.55, 0.72, 0.42], colorSol: '#fff3d6' },
    luz: { sol: '#fff0d2', fuerza: 3.0, arriba: '#cfeaff', piso: '#e8cfa0', ambiente: 1.55, exposicion: 1.02 },
    niebla: ['#cdeafb', 260, 720], agua: { nivel: 0, claro: '#59dcd6', hondo: '#1580c4', espuma: '#ffffff' },
    suelo: { a: '#f1d69a', b: '#e7c585', c: '#7cc25a', d: '#62ad4b', roca: '#cbb491', textura: 'arena' },
    calle: { base: '#5d6672', linea: '#ffffff', cordon: ['#ff4b55', '#ffffff'] },
    pared: { tipo: 'muro', alto: 0.95, grueso: 0.5, colores: ['#ffffff', '#ffffff', '#ffffff', '#3fb4e0'], tapa: '#eaf6ff', cada: 6 },
    baranda: { palo: '#b98655', riel: '#d8a873' }, puente: '#9a6a42',
    alto(x, z) {
      const playa = suave(152, 128, z + 6 * Math.sin(x * 0.03)), borde = suave(212, 170, Math.hypot(x * 0.95, z * 0.9 + 4));
      const bahia = Math.max(cerca(x, z, -52, -178, 74), cerca(x, z, -150, -128, 46), cerca(x, z, -20, -196, 60));
      const h = 2.2 + 4.2 * montes(x * 0.018, z * 0.018) + 11 * cerca(x, z, 150, 0, 95) + 4 * cerca(x, z, 40, 0, 70);
      return Math.min(h, -5 + (h + 5) * Math.min(playa, borde) * (1 - suave(0.05, 0.42, bahia)));
    },
    pasto: (x, z, y) => suave(1.6, 3.0, y) * suave(0.38, 0.56, montes(x * 0.03 + 3, z * 0.03)),
    decorado: [
      { m: ['palmera1', 'palmera2'], cada: 17, dist: [3, 8], esc: [0.85, 1.2] },
      { m: ['arbusto', 'flores', 'flores', 'roca'], cada: 9, dist: [1.6, 12], esc: [0.8, 1.5] },
      { m: ['casa1', 'casa2', 'casa3', 'casa4'], cada: 10.5, dist: [7, 7.5], esc: [1, 1.12], mira: true, de: 9.2, a: 12.6, minAlto: 1.5 },
      { m: ['casa2', 'casa1', 'casa4', 'casa3'], cada: 11, dist: [8, 8.5], esc: [1, 1.1], mira: true, de: 0.2, a: 3.0, lado: 1, minAlto: 0.8 },
      { m: ['casa3', 'casa1', 'casa2'], cada: 12, dist: [8, 9], esc: [1, 1.1], mira: true, de: 16.4, a: 18.6, minAlto: 1.5 },
      { m: ['sombrilla1', 'sombrilla2'], cada: 8, dist: [4, 15], esc: [0.95, 1.1], de: 19.6, a: 3.6, lado: -1, minAlto: 0.25 },
      { m: ['sombrilla2', 'sombrilla1'], cada: 9, dist: [6, 18], esc: [0.95, 1.1], de: 15.8, a: 18, maxAlto: 1.8, minAlto: 0.25 },
    ],
    fijos: [
      { m: 'faro', x: 196, z: 6, esc: 1.25 }, { m: 'barco', x: -62, z: -188, r: 1.1, y: -0.3, esc: 1.5 }, { m: 'barco', x: -170, z: -120, r: 2.4, y: -0.3, esc: 1.3 }, { m: 'barco', x: 60, z: 186, r: 1.7, y: -0.3, esc: 1.4 },
      { m: 'lancha', x: -30, z: 172, r: 1.2, y: 0 }, { m: 'lancha', x: 14, z: 180, r: 2.2, y: 0 }, { m: 'lancha', x: -104, z: 168, r: 0.6, y: 0 }, { m: 'lancha', x: -20, z: -124, r: 0.4, y: 0 }, { m: 'lancha', x: -78, z: -106, r: 2, y: 0 },
      { m: 'choripanes', s: 3.05, d: 15, mira: true }, { m: 'helados', s: 19.7, d: -16, mira: true }, { m: 'tribuna', s: 1.15, d: -16, mira: true, comun: true }, { m: 'tribuna', s: 21.4, d: -16, mira: true, comun: true },
    ],
  },
  quebrada: {
    cielo: { arriba: '#3a78c8', medio: '#f7b77a', abajo: '#ffe3b0', panza: 'rgba(196,110,90,.22)', nubes: 0.6, sol: [-0.62, 0.42, 0.45], colorSol: '#ffdf9e' },
    luz: { sol: '#ffd29a', fuerza: 3.5, arriba: '#ffd9b8', piso: '#c77a4c', ambiente: 1.35, exposicion: 1.0 },
    niebla: ['#f6cfa0', 230, 700], agua: null,
    suelo: { a: '#dd9a5e', b: '#cf8148', c: '#e6b474', d: '#b9653f', roca: '#b5533c', textura: 'arena' },
    calle: { base: '#b9774a', linea: '#ffe9c4', cordon: ['#2f9e94', '#fff1d8'] },
    pared: { tipo: 'muro', alto: 1.0, grueso: 0.7, colores: ['#d98f5a', '#cf8350', '#c9774a', '#e0a06a'], tapa: '#f0c896', cada: 4, rustico: true },
    baranda: { palo: '#7a4a2a', riel: '#a9744a' }, puente: '#8a5a36',
    alto(x, z) {
      const canion = 1 - Math.min(1, Math.abs(x - 26 - 14 * Math.sin(z * 0.03)) / 15), mes = suave(-6, -60, z) * suave(120, 60, Math.abs(x + 10));
      const h = 1 + 5 * montes(x * 0.02, z * 0.02) + 17 * mes + 9 * suave(-60, -130, x) * suave(80, 20, Math.abs(z - 20));
      return h - (z < -20 ? 17 * suave(0, 0.8, canion) * suave(-190, -150, z) : 0) + 14 * suave(190, 260, Math.hypot(x, z));
    },
    estratos: true,
    decorado: [
      { m: ['cardon1', 'cardon2'], cada: 13, dist: [2.5, 22], esc: [0.75, 1.25] },
      { m: ['mata', 'roca2', 'mata', 'roca1'], cada: 7, dist: [1.6, 16], esc: [0.7, 1.5] },
      { m: ['adobe'], cada: 14, dist: [8, 9], esc: [1, 1.15], mira: true, de: 19.6, a: 1.9, lado: -1 },
      { m: ['llama1', 'llama2'], cada: 34, dist: [4, 9], esc: [1, 1.15], azar: true },
    ],
    fijos: [
      { m: 'cerro1', x: 196, z: -140, esc: 1.5 }, { m: 'cerro2', x: 240, z: -30, esc: 1.7, r: 2 }, { m: 'cerro3', x: 222, z: 100, esc: 1.5, r: 1 }, { m: 'cerro2', x: -216, z: -60, esc: 1.7 }, { m: 'cerro1', x: -230, z: 60, esc: 1.6, r: 3 }, { m: 'cerro3', x: -160, z: 190, esc: 1.7, r: 2 },
      { m: 'cerro1', x: -30, z: 214, esc: 1.7, r: 4 }, { m: 'cerro2', x: 90, z: 220, esc: 1.5, r: 1 }, { m: 'cerro3', x: -160, z: -190, esc: 1.7 }, { m: 'cerro1', x: 20, z: -230, esc: 1.7, r: 2 }, { m: 'cerro2', x: 120, z: -220, esc: 1.6, r: 5 }, { m: 'cerro3', x: 10, z: 60, esc: 0.62, r: 2 },
      { m: 'arco', s: 3.3, cruza: true, esc: 1.05 }, { m: 'arco', s: 16.4, cruza: true, esc: 1.0 }, { m: 'iglesia', s: 21.2, d: 24, mira: true }, { m: 'tribuna', s: 1.2, d: -17, mira: true, comun: true },
    ],
  },
  glaciar: {
    cielo: { arriba: '#2c6fd0', medio: '#8fc7f2', abajo: '#eef8ff', nubes: 0.75, sol: [0.4, 0.62, -0.62], colorSol: '#ffffff' },
    luz: { sol: '#fff6e6', fuerza: 2.7, arriba: '#d8ecff', piso: '#b8d4f0', ambiente: 1.6, exposicion: 0.98 },
    niebla: ['#d9ecfb', 220, 700], agua: { nivel: 0, claro: '#7fd6ee', hondo: '#1f6fb0', espuma: '#f4fbff' },
    suelo: { a: '#f3f9ff', b: '#dfedfb', c: '#eaf4ff', d: '#cfe2f6', roca: '#8494b0', textura: 'nieve' },
    calle: { base: '#6a7688', linea: '#ffffff', cordon: ['#2f7fe0', '#ffffff'] },
    pared: { tipo: 'muro', alto: 1.1, grueso: 1.1, colores: ['#eaf6ff', '#d6ecfc', '#f4fbff', '#c8e4f8'], tapa: '#ffffff', cada: 3.2, rustico: true },
    baranda: { palo: '#8a5a36', riel: '#c98f5e' }, puente: '#8a5a36',
    alto(x, z) {
      const lago = Math.max(cerca(x, z, -96, 40, 98), cerca(x, z, -30, -4, 50));
      const h = 2.5 + 6 * montes(x * 0.02, z * 0.02) + 15 * suave(20, 120, x) + 16 * suave(180, 260, Math.hypot(x, z));
      return h - (h + 3.5) * suave(0.04, 0.34, lago);
    },
    decorado: [
      { m: ['pino1', 'pino2', 'pino1'], cada: 7, dist: [2.5, 26], esc: [0.75, 1.3], minAlto: 0.8 },
      { m: ['roca', 'pino2'], cada: 15, dist: [2, 14], esc: [0.6, 1.2], minAlto: 0.6 },
      { m: ['tempano1', 'tempano2'], cada: 26, dist: [9, 40], esc: [0.5, 1.1], maxAlto: -1, azar: true, y: -0.6 },
      { m: ['pingui'], cada: 12, dist: [2, 6], esc: [0.9, 1.2], de: 12, a: 17.6, mira: true },
      { m: ['munieco'], cada: 70, dist: [2.5, 5], esc: [1, 1.2], mira: true, minAlto: 0.8 },
    ],
    fijos: [
      { m: 'hielo', x: -196, z: 60, r: 1.57, esc: 1.7, y: -1 }, { m: 'hielo', x: -170, z: 128, r: 0.85 + 1.57, esc: 1.7, y: -1 }, { m: 'hielo', x: -190, z: -20, r: 1.35, esc: 1.7, y: -1 },
      { m: 'montania1', x: 240, z: -110, esc: 1.5 }, { m: 'montania2', x: 270, z: 20, esc: 1.5 }, { m: 'montania1', x: 230, z: 170, esc: 1.5, r: 2 }, { m: 'montania2', x: 110, z: 260, esc: 1.4, r: 1 }, { m: 'montania1', x: -20, z: 250, esc: 1.4, r: 3 }, { m: 'montania2', x: -260, z: 150, esc: 1.5, r: 2 },
      { m: 'montania1', x: -270, z: -60, esc: 1.5, r: 1 }, { m: 'montania2', x: -200, z: -230, esc: 1.5, r: 4 }, { m: 'montania1', x: -40, z: -260, esc: 1.5, r: 2 }, { m: 'montania2', x: 110, z: -250, esc: 1.4, r: 3 },
      { m: 'cabania', s: 2.6, d: -19, mira: true }, { m: 'cabania', s: 8.6, d: -19, mira: true, esc: 1.1 }, { m: 'cabania', s: 20.2, d: -20, mira: true }, { m: 'tribuna', s: 1.0, d: 17, mira: true, comun: true },
    ],
  },
  feria: {
    noche: true,
    cielo: { arriba: '#0b0f3a', medio: '#3a2a86', abajo: '#c0509a', nubes: 0.35, estrellas: true, sol: [-0.35, 0.7, 0.55], colorSol: '#dfe6ff' },
    luz: { sol: '#c3ccff', fuerza: 2.3, arriba: '#b3a2ff', piso: '#b060b8', ambiente: 3.1, exposicion: 1.25 },
    guirnaldas: 26,
    niebla: ['#5a3a92', 170, 620], agua: null,
    suelo: { a: '#3f8f72', b: '#357f68', c: '#4aa07a', d: '#2f7060', roca: '#6a5a8a', textura: 'pasto' },
    calle: { base: '#6a629a', linea: '#ffe36b', cordon: ['#ff4fa0', '#5fe0ff'] },
    pared: { tipo: 'muro', alto: 0.95, grueso: 0.4, colores: ['#7d3fb0', '#6a35a0'], tapa: '#ffd45f', cada: 5, neon: ['#ff5fb8', '#5fe0ff', '#ffe36b', '#8cff7a'] },
    baranda: { palo: '#d8d0ff', riel: '#ff5fb8', neon: true }, puente: '#5a4a9a',
    alto: (x, z) => 0.4 + 3 * montes(x * 0.02, z * 0.02) + 12 * suave(180, 250, Math.hypot(x, z)),
    decorado: [
      { m: ['farol'], cada: 15, dist: [1.6, 1.8], esc: [1, 1], mira: true },
      { m: ['arbol', 'arbusto', 'arbol'], cada: 11, dist: [4, 26], esc: [0.8, 1.4] },
      { m: ['kiosco1', 'kiosco2'], cada: 15, dist: [7, 8.5], esc: [1, 1.1], mira: true, de: 0.6, a: 4.4 },
      { m: ['kiosco2', 'kiosco1'], cada: 17, dist: [7, 8.5], esc: [1, 1.1], mira: true, de: 9.8, a: 13.2 },
      { m: ['globos'], cada: 34, dist: [3, 5], esc: [1, 1.2] },
      { m: ['carpa1', 'carpa2'], cada: 42, dist: [16, 24], esc: [0.9, 1.2], mira: true },
    ],
    fijos: [
      { m: 'noria_base', x: 20, z: 52, r: 0.5, esc: 1.55 }, { m: 'noria', x: 20, z: 52, r: 0.5, esc: 1.55, gira: 'z', alto: 24.8, v: 0.12, cabinas: 14 }, { m: 'calesita', x: -78, z: -84, esc: 1.35, gira: 'y', v: 0.35 }, { m: 'calesita', x: 58, z: 34, esc: 1.1, gira: 'y', v: -0.3 },
      { m: 'rusa', x: 60, z: -78, r: 0.35, esc: 1.35 }, { m: 'rusa', x: -196, z: 20, r: 1.6, esc: 1.4 }, { m: 'carpa1', x: -96, z: 72, esc: 1.3 }, { m: 'carpa2', x: -60, z: 8, esc: 1.2 }, { m: 'tribuna', s: 0.9, d: -15, mira: true, comun: true }, { m: 'tribuna', s: 21.1, d: -15, mira: true, comun: true },
    ],
  },
};
