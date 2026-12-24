// Dibujos del casino en SVG: cartas, símbolos de la tragamonedas, dados, fichas y el ícono de cada juego.
import { h } from './util.js';
import { palo, valor, letra } from './reglas/cartas.js';

const PALOS = [
  '<path d="M16 2C11 9 3 13 3 20a6 6 0 0 0 11 3c0 3-1 5-3 7h10c-2-2-3-4-3-7a6 6 0 0 0 11-3C29 13 21 9 16 2z"/>',
  '<path d="M16 29C7 21 2 16 2 10a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 6-5 11-14 19z"/>',
  '<path d="M16 2a6.500 6.500 0 0 0-5 10.700A6.500 6.500 0 1 0 14 23c0 3-1 5-3 7h10c-2-2-3-4-3-7a6.500 6.500 0 1 0 3-10.300A6.500 6.500 0 0 0 16 2z"/>',
  '<path d="M16 1l11 15-11 15L5 16z"/>',
];
const NOMBRE = ['picas', 'corazones', 'tréboles', 'diamantes'];
const pinta = (p, cls) => `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true">${PALOS[p]}</svg>`;

/** Una carta (0…51) o, con null, el dorso. */
export function carta(c, cls = '') {
  if (c === null) return h(`div.carta.dorso${cls}`, { role: 'img', 'aria-label': 'Carta tapada' });
  const p = palo(c), l = letra(c), figura = valor(c) > 10;
  return h(`div.carta${p % 2 ? '.roja' : ''}${cls}`, { role: 'img', 'aria-label': `${l} de ${NOMBRE[p]}`, html: `<b class="esq">${l}${pinta(p, 'mini')}</b>${figura ? `<i class="figura">${l}</i>` : pinta(p, 'grande')}<b class="esq abajo">${l}${pinta(p, 'mini')}</b>` });
}

const S = (x) => `<svg viewBox="0 0 64 64" aria-hidden="true">${x}</svg>`;
export const SIMBOLO = {
  cereza: S('<path d="M34 8C24 18 20 26 19 38M34 8c4 12 9 18 12 28M34 8c8-5 17-3 21 3-8 5-16 4-21-3z" fill="none" stroke="#3f8f4a" stroke-width="4" stroke-linecap="round"/><circle cx="18" cy="46" r="12" fill="#d3202f"/><circle cx="46" cy="45" r="12" fill="#b8142a"/><path d="M12 42a7 7 0 0 1 6-5M40 41a7 7 0 0 1 6-5" stroke="#ffb4b4" stroke-width="3" fill="none" stroke-linecap="round"/>'),
  limon: S('<path d="M8 40C6 24 20 10 38 12c4 0 7-3 11-2 5 2 5 7 7 11 2 5 1 9 0 13C52 50 36 58 24 53c-4-1-7 1-11-1-4-3-4-8-5-12z" fill="#f4cd2f"/><path d="M17 36c1-9 9-16 19-16" stroke="#fff3b0" stroke-width="4" fill="none" stroke-linecap="round"/>'),
  campana: S('<path d="M32 6a5 5 0 0 1 5 5c10 3 13 12 13 24 0 6 3 9 6 12H8c3-3 6-6 6-12 0-12 3-21 13-24a5 5 0 0 1 5-5z" fill="#e8a72c"/><path d="M22 20c-3 4-4 9-4 15" stroke="#ffe39a" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="32" cy="52" r="6" fill="#a86a12"/><path d="M8 47h48" stroke="#a86a12" stroke-width="4" stroke-linecap="round"/>'),
  bar: S('<rect x="4" y="18" width="56" height="28" rx="5" fill="#17211d"/><rect x="7" y="21" width="50" height="22" rx="3" fill="none" stroke="#e3b554" stroke-width="2"/><text x="32" y="40" text-anchor="middle" font-family="Limelight,serif" font-size="21" fill="#fff6df">BAR</text>'),
  siete: S('<path d="M12 10h42v9C42 30 36 42 35 56H19c2-14 9-25 20-34H22l-1 6h-9z" fill="#c51f2f" stroke="#6d0f1b" stroke-width="2.500" stroke-linejoin="round"/><path d="M16 14h33" stroke="#ff9d9d" stroke-width="3" stroke-linecap="round"/>'),
  diamante: S('<path d="M16 10h32l12 16-28 32L4 26z" fill="#58c7e0"/><path d="M4 26h56L48 10H16z" fill="#a6ebf7"/><path d="M22 26l10 32 10-32-10-16z" fill="#d9fbff"/><path d="M16 10l6 16M48 10l-6 16" stroke="#3b9fb8" stroke-width="1.500"/>'),
};

const PUNTOS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
export const dado = (n) => `<svg class="dado" viewBox="0 0 64 64" role="img" aria-label="${n}"><rect x="2" y="2" width="60" height="60" rx="12" fill="#c3202e"/><rect x="5" y="4" width="54" height="50" rx="10" fill="#dc3341"/>${PUNTOS[n].map(([x, y]) => `<circle cx="${16 + x * 16}" cy="${16 + y * 16}" r="5.500" fill="#fff6df"/>`).join('')}</svg>`;

const COLOR_FICHA = { 1: '#e9dfc8', 10: '#2f6fb2', 50: '#c3202e', 100: '#1f2624', 500: '#6b3fa0', 1000: '#d9862b', 5000: '#2f8f5b', 10000: '#c79a2e', 50000: '#8a1538' };
export const corto = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n)).replace('.', ',');
export const colorFicha = (n) => COLOR_FICHA[Object.keys(COLOR_FICHA).map(Number).filter((v) => v <= n).pop() || 1];
export const ficha = (n, cls = '') => h(`span.ficha${cls}`, { style: { '--cf': colorFicha(n) } }, h('i', {}, corto(n)));

/** Un carpincho de costado con su manta y su número. Las patas (.pa, .pb) se mueven con CSS. */
export const carpincho = (color, n) => `<svg class="carpi" viewBox="0 0 120 76" aria-hidden="true"><g fill="#6d4424"><path class="pa" d="M30 48h11v22H30z"/><path class="pb" d="M78 48h11v22H78z"/></g><g fill="#8a5a32"><path class="pb" d="M40 48h11v24H40z"/><path class="pa" d="M68 48h11v24H68z"/><path d="M12 40c0-18 16-26 38-26 14 0 24 2 32 6l4-8 7 1 1 7c12 1 20 6 21 14 1 9-6 13-17 13-3 9-12 13-30 13H40C22 60 12 54 12 40z"/></g><path d="M112 27c4 2 5 9 1 13-4 1-7-2-7-6s2-8 6-7z" fill="#5a3518"/><circle cx="96" cy="26" r="2.600" fill="#1c120a"/><path d="M38 14c10-1 22-1 32 1v31H38z" fill="${color}"/><path d="M38 14c10-1 22-1 32 1v5c-10-2-22-2-32-1zM38 42h32v4H38z" fill="#fff3d9"/><text x="54" y="38" text-anchor="middle" font-family="Limelight,serif" font-size="20" fill="#fff3d9">${n}</text></svg>`;

/** Los dibujos de la rueda de la fortuna, sobre 64×64. */
export const FIGURA = {
  sol: `${Array.from({ length: 8 }, (_, i) => `<path d="M32 3l5 13H27z" fill="#fff3d9" transform="rotate(${i * 45} 32 32)"/>`).join('')}<circle cx="32" cy="32" r="14" fill="#fff3d9"/>`,
  luna: '<path d="M42 8a25 25 0 1 0 14 34A21 21 0 0 1 42 8z" fill="#fff3d9"/>',
  estrella: '<path d="M32 5l8 18 20 2-15 13 5 20-18-11-18 11 5-20L4 25l20-2z" fill="#fff3d9"/>',
  pez: '<path d="M4 18l15 11C26 17 48 16 60 32 48 48 26 47 19 35L4 46c4-9 4-19 0-28z" fill="#fff3d9"/><circle cx="48" cy="29" r="3" fill="#1f5c4f"/>',
  corona: '<path d="M6 16l14 13L32 9l12 20 14-13-6 36H12z" fill="#f2d27c"/>',
};

// íconos de los juegos, todos sobre 96×72
const I = (x) => `<svg viewBox="0 0 96 72" aria-hidden="true">${x}</svg>`;
const naipe = (x, y, giro, t, rojo) => `<g transform="translate(${x} ${y}) rotate(${giro})"><rect x="-14" y="-20" width="28" height="40" rx="4" fill="#fff8e8" stroke="#00000033"/><text y="8" text-anchor="middle" font-family="Limelight,serif" font-size="22" fill="${rojo ? '#c3202e' : '#1c2421'}">${t}</text></g>`;
export const ICONO = {
  ruleta: I(`<circle cx="48" cy="36" r="33" fill="#7a4a1c"/><circle cx="48" cy="36" r="29" fill="#1c2421"/>${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, b = a + Math.PI / 12, p = (r, t) => `${(48 + r * Math.cos(t)).toFixed(1)} ${(36 + r * Math.sin(t)).toFixed(1)}`; return `<path d="M${p(29, a)}A29 29 0 0 1 ${p(29, b)}L${p(17, b)}L${p(17, a)}z" fill="${i ? '#c3202e' : '#2f8f5b'}"/>`; }).join('')}<circle cx="48" cy="36" r="17" fill="#a86a2c"/><path d="M48 24v24M36 36h24" stroke="#e3b554" stroke-width="4" stroke-linecap="round"/><circle cx="48" cy="36" r="5" fill="#f2d27c"/><circle cx="67" cy="22" r="4" fill="#fff"/>`),
  blackjack: I(naipe(38, 38, -12, 'A', false) + naipe(60, 36, 10, 'K', true)),
  tragamonedas: I('<rect x="18" y="6" width="54" height="60" rx="9" fill="#a3182a"/><rect x="18" y="6" width="54" height="13" rx="6" fill="#e3b554"/><rect x="24" y="24" width="42" height="22" rx="3" fill="#fff8e8"/><path d="M38 24v22M52 24v22" stroke="#b9a98a" stroke-width="1.500"/><text x="31" y="41" text-anchor="middle" font-family="Limelight,serif" font-size="16" fill="#c3202e">7</text><text x="45" y="41" text-anchor="middle" font-family="Limelight,serif" font-size="16" fill="#c3202e">7</text><text x="59" y="41" text-anchor="middle" font-family="Limelight,serif" font-size="16" fill="#c3202e">7</text><rect x="30" y="52" width="30" height="8" rx="3" fill="#5c0d18"/><path d="M72 36h7V18" stroke="#c9c2b2" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="79" cy="15" r="5" fill="#e3b554"/>'),
  poker: I([[-30, 26, 46, '10'], [-15, 37, 40, 'J'], [0, 48, 38, 'Q'], [15, 59, 40, 'K'], [30, 70, 46, 'A']].map(([g, x, y, t]) => `<g transform="translate(${x} ${y}) rotate(${g})"><rect x="-11" y="-24" width="22" height="36" rx="3" fill="#fff8e8" stroke="#00000044"/><text y="-7" text-anchor="middle" font-family="Limelight,serif" font-size="14" fill="#c3202e">${t}</text></g>`).join('')),
  dados: I('<g transform="translate(34 40) rotate(-14)"><rect x="-17" y="-17" width="34" height="34" rx="7" fill="#dc3341"/><circle cx="-8" cy="-8" r="3.500" fill="#fff"/><circle cx="8" cy="8" r="3.500" fill="#fff"/><circle cx="8" cy="-8" r="3.500" fill="#fff"/><circle cx="-8" cy="8" r="3.500" fill="#fff"/></g><g transform="translate(66 31) rotate(18)"><rect x="-15" y="-15" width="30" height="30" rx="6" fill="#dc3341"/><circle cx="-7" cy="-7" r="3" fill="#fff"/><circle r="3" fill="#fff"/><circle cx="7" cy="7" r="3" fill="#fff"/></g>'),
  bacara: I(naipe(30, 36, -4, '9', true) + naipe(66, 36, 4, '8', false) + '<circle cx="48" cy="36" r="9" fill="#e3b554"/><text x="48" y="41" text-anchor="middle" font-family="Limelight,serif" font-size="12" fill="#1c2421">9</text>'),
  carpinchos: `<svg viewBox="-4 -10 128 96" aria-hidden="true"><path d="M-4 78h128" stroke="#fff3d9" stroke-width="3" stroke-dasharray="10 7" opacity=".7"/>${carpincho('#d9862b', 1).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`,
  lluvia: I(`${[0, 1, 2, 3, 4].flatMap((f) => Array.from({ length: f + 1 }, (_, i) => `<circle cx="${48 + (i - f / 2) * 16}" cy="${12 + f * 12}" r="3" fill="#f2d27c"/>`)).join('')}<circle cx="59" cy="29" r="7.500" fill="#c3202e" stroke="#fff6df" stroke-width="2.500" stroke-dasharray="4 3"/>`),
  rueda: I(`<path d="M48 36L30 70h36z" fill="#6b431d"/><circle cx="48" cy="34" r="31" fill="#8d5423"/>${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, b = a + Math.PI / 5, p = (t) => `${(48 + 27 * Math.sin(t)).toFixed(1)} ${(34 - 27 * Math.cos(t)).toFixed(1)}`; return `<path d="M48 34L${p(a)}A27 27 0 0 1 ${p(b)}z" fill="${['#e9a63a', '#3f6fa8', '#e9a63a', '#c3202e', '#2f8f7a'][i % 5]}"/>`; }).join('')}<circle cx="48" cy="34" r="6" fill="#fff3d9"/><path d="M42 0h12l-6 12z" fill="#fff3d9"/>`),
  globo: I('<path d="M48 54c-5 7 5 9 0 17" stroke="#fff3d9" stroke-width="2" fill="none"/><path d="M48 2c15 0 25 11 25 25S58 50 51 54h-6C38 50 23 41 23 27S33 2 48 2z" fill="#d8402f"/><path d="M34 14c-3 3-5 8-4 13" stroke="#ffb9a6" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M44 54h8l3 5H41z" fill="#a82a1d"/>'),
  baldosas: I(`${[0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => { const f = x === 2 && y === 1, b = (x + y) % 2 === 0 && !f && y > 0; return `<rect x="${15 + x * 23}" y="${3 + y * 23}" width="20" height="20" rx="4" fill="${f ? '#10181b' : b ? '#f2d27c' : '#c9d4d6'}"${f ? ' stroke="#d8402f" stroke-width="2"' : ''}/>`; })).join('')}`),
  mayormenor: I(naipe(34, 38, -5, '7', false) + '<g transform="translate(68 36)"><path d="M0-26l13 17H5v7H-5v-7h-8z" fill="#8fd9a0"/><path d="M0 26L13 9H5V2H-5v7h-8z" fill="#ff9d8a"/></g>'),
};
