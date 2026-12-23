// Dibujos de las cajas de la tienda (menu.js): un cajón en perspectiva, distinto para cada una. Son SVG, así que casi no
// pesan, y la tapa va en un grupo aparte (.tapa) para levantarla con CSS.
// Cada caja define sus colores y qué lleva pintado. Lo de los costados se dibuja en un rectángulo de 80 × 70 y se
// acuesta sobre cada cara con una matriz.
const IZQ = 'matrix(1 .425 0 .97 20 74)', DER = 'matrix(1 -.425 0 .97 100 108)', TAPA = 'matrix(.88 .38 -.88 .36 100 26)';

const tablas = (c) => [0, 1, 2, 3].map((i) => `<path d="M0 ${i * 17.5 + 0.7}H80V${i * 17.5 + 16.6}H0z" fill="${c[i % c.length]}"/>`).join('');
const marco = (color, w = 9) => `<path d="M0 0H80V70H0zM${w} ${w}V${70 - w}H${80 - w}V${w}z" fill-rule="evenodd" fill="${color}"/>`;
const emblema = (d, color, escala = 1) => `<path transform="translate(${40 - 16 * escala} ${35 - 16 * escala}) scale(${escala})" d="${d}" fill="${color}" fill-rule="evenodd"/>`;

// en 32 × 32
const ESTRELLA = 'M16 1l4.6 9.6 10.4 1.4-7.6 7.3 1.9 10.5L16 24.7 6.7 29.8l1.9-10.5L1 12l10.4-1.4z';
const PICOS = 'M4 2c5 0 9 2 12 5 3-3 7-5 12-5-2 1-5 3-8 7l10 15-4 4-10-12L6 28l-4-4L12 9C9 5 6 3 4 2z';
const GARRAS = 'M3 1c4 8 4 18 1 30 6-9 8-20-1-30zM13 0c4 9 4 20 0 32 8-10 9-22 0-32zM24 1c4 8 4 18 1 30 6-9 8-20-1-30z';
const NOTAS = 'M10 4l19-3v20a5 4.2 0 1 1-4-4.1V9l-11 1.8V25a5 4.2 0 1 1-4-4.1z';
const CORONA = 'M2 8l7 7 7-12 7 12 7-7-3 16H5zM5 26h22v4H5z';

const CAJONES = {
  recluta: {
    tapa: ['#d89a57', '#8c5426', '#a96a35'], canto: '#3f9b3c',
    izq: tablas(['#96602f', '#8a5628']) + marco('#2f7a2d') + emblema(ESTRELLA, '#f3e7c8', 0.95),
    der: tablas(['#b87a41', '#ab6f38']) + marco('#46ab42') + emblema(ESTRELLA, '#fff6dc', 0.95),
    arriba: '<path d="M0 0H100V100H0zM12 12V88H88V12z" fill-rule="evenodd" fill="#63c95e"/><path d="M37 12v76M63 12v76" stroke="#8c5426" stroke-width="2"/>',
  },
  arsenal: {
    tapa: ['#6f8fb5', '#1c2f4f', '#2a466f'], canto: '#ffc62e',
    izq: `<path d="M0 0H80V70H0z" fill="#24405f"/><path d="M0 52H80V66H0z" fill="#ffc62e"/><path d="M0 60l8-8h11L5 66H0zM16 66l14-14h11L27 66zM38 66l14-14h11L49 66zM60 66l14-14h6v5l-9 9z" fill="#16243a"/>${emblema(PICOS, '#9fd2ff', 1).replace('19)', '10)')}`,
    der: `<path d="M0 0H80V70H0z" fill="#33597f"/><path d="M0 52H80V66H0z" fill="#ffd34d"/><path d="M0 60l8-8h11L5 66H0zM16 66l14-14h11L27 66zM38 66l14-14h11L49 66zM60 66l14-14h6v5l-9 9z" fill="#1d2f4a"/>${emblema(PICOS, '#d5ecff', 1).replace('19)', '10)')}`,
    arriba: '<path d="M10 10H90V90H10z" fill="#3f9fff"/><path d="M22 22H78V78H22z" fill="#5d7ea6"/><path d="M36 42h28v16H36z" fill="#16243a"/>',
  },
  salvaje: {
    tapa: ['#a35be8', '#3d1470', '#5a2399'], canto: '#d6ff4d',
    izq: `<path d="M0 0H80V70H0z" fill="#431a78"/><path d="M0 0H80V8l-10 12L60 8 50 20 40 8 30 20 20 8 10 20 0 8z" fill="#f4ecff"/>${emblema(GARRAS, '#c6f53a', 1.05).replace(/translate\(([\d.]+) ([\d.]+)\)/, 'translate($1 24)')}`,
    der: `<path d="M0 0H80V70H0z" fill="#6529ad"/><path d="M0 0H80V8l-10 12L60 8 50 20 40 8 30 20 20 8 10 20 0 8z" fill="#fff"/>${emblema(GARRAS, '#d6ff4d', 1.05).replace(/translate\(([\d.]+) ([\d.]+)\)/, 'translate($1 24)')}`,
    arriba: '<path d="M18 30h20v14H18zM62 30h20v14H62z" fill="#d6ff4d"/><path d="M25 32h6v10h-6zM69 32h6v10h-6z" fill="#25083f"/><path d="M20 62h60l-10 14-10-14-10 14-10-14-10 14z" fill="#fff"/>',
  },
  fiesta: {
    tapa: ['#ff8fe4', '#a51f86', '#d23fb0'], canto: '#ffe14d',
    izq: `<path d="M0 0H80V70H0z" fill="#c12d9d"/><g fill="#ff9be8"><circle cx="13" cy="18" r="5"/><circle cx="13" cy="50" r="5"/><circle cx="67" cy="18" r="5"/><circle cx="67" cy="50" r="5"/></g><path d="M30 0h20v70H30z" fill="#e8b500"/>${emblema(NOTAS, '#fff', 0.9)}`,
    der: `<path d="M0 0H80V70H0z" fill="#ea4fc6"/><g fill="#ffc4f2"><circle cx="13" cy="18" r="5"/><circle cx="13" cy="50" r="5"/><circle cx="67" cy="18" r="5"/><circle cx="67" cy="50" r="5"/></g><path d="M30 0h20v70H30z" fill="#ffd92e"/>${emblema(NOTAS, '#fff', 0.9)}`,
    arriba: '<path d="M38 0h24v100H38zM0 38h100v24H0z" fill="#ffe14d"/>',
    encima: '<path d="M100 58C78 28 52 30 58 46c4 10 26 13 42 12zM100 58c22-30 48-28 42-12-4 10-26 13-42 12z" fill="#ffe14d"/><path d="M100 58C84 42 68 38 70 46c2 6 18 11 30 12zM100 58c16-16 32-20 30-12-2 6-18 11-30 12z" fill="#c98a00"/><ellipse cx="100" cy="58" rx="10" ry="8" fill="#fff3a6"/>',
  },
  leyenda: {
    tapa: ['#ffe680', '#a85f00', '#d98a10'], canto: '#7b2ff0',
    izq: `<path d="M0 0H80V70H0z" fill="#c67a08"/>${marco('#8c4f00', 7)}<path d="M7 7H73V63H7z" fill="none" stroke="#ffd860" stroke-width="2"/>${emblema(CORONA, '#ffe98f', 1.05)}`,
    der: `<path d="M0 0H80V70H0z" fill="#f2a51c"/>${marco('#c47a06', 7)}<path d="M7 7H73V63H7z" fill="none" stroke="#fff0a8" stroke-width="2"/>${emblema(CORONA, '#fffbe0', 1.05)}`,
    arriba: '<path d="M0 0H100V100H0zM14 14V86H86V14z" fill-rule="evenodd" fill="#ffd23f"/><path d="M50 26L74 50 50 74 26 50z" fill="#8f45ff"/><path d="M50 26L74 50H26z" fill="#c79bff"/>',
  },
};

/** SVG de la caja (viewBox 200 × 190). id: el de tienda.js. */
export function dibujoCaja(id) {
  const c = CAJONES[id] || CAJONES.recluta, [claro, oscuro, medio] = c.tapa;
  return `<svg viewBox="0 0 200 190" aria-hidden="true">
    <path d="M100 178 20 142V74l80 34Z" fill="#0b1238"/><g transform="${IZQ}">${c.izq}</g><g transform="${DER}">${c.der}</g>
    <path d="M20 74l80 34 80-34v9l-80 34-80-34z" fill="#060a24" opacity=".4"/>
    <g class="boca"><path d="M20 74l80-34 80 34-80 34z" fill="#1a0f05"/><path d="M34 74l66-28 66 28-66 28z" fill="#fff3b0"/></g>
    <g class="tapa"><path d="M12 62v14l88 38V100Z" fill="${oscuro}"/><path d="M188 62v14l-88 38V100Z" fill="${medio}"/>
      <path d="M12 71v5l88 38v-5zM188 71v5l-88 38v-5z" fill="${c.canto}"/><path d="M100 24 12 62l88 38 88-38Z" fill="${claro}"/><g transform="${TAPA}">${c.arriba}</g>${c.encima || ''}</g></svg>`;
}
