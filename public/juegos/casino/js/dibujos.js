// Dibujos del casino en SVG, que las mesas pasan a texturas: palos, símbolos de la tragamonedas y de la rueda, manos y tarot.
export const PALOS = [
  '<path d="M16 2C11 9 3 13 3 20a6 6 0 0 0 11 3c0 3-1 5-3 7h10c-2-2-3-4-3-7a6 6 0 0 0 11-3C29 13 21 9 16 2z"/>',
  '<path d="M16 29C7 21 2 16 2 10a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 6-5 11-14 19z"/>',
  '<path d="M16 2a6.500 6.500 0 0 0-5 10.700A6.500 6.500 0 1 0 14 23c0 3-1 5-3 7h10c-2-2-3-4-3-7a6.500 6.500 0 1 0 3-10.300A6.500 6.500 0 0 0 16 2z"/>',
  '<path d="M16 1l11 15-11 15L5 16z"/>',
];
const S = (x) => `<svg viewBox="0 0 64 64" aria-hidden="true">${x}</svg>`;
export const SIMBOLO = {
  cereza: S('<path d="M34 8C24 18 20 26 19 38M34 8c4 12 9 18 12 28M34 8c8-5 17-3 21 3-8 5-16 4-21-3z" fill="none" stroke="#3f8f4a" stroke-width="4" stroke-linecap="round"/><circle cx="18" cy="46" r="12" fill="#d3202f"/><circle cx="46" cy="45" r="12" fill="#b8142a"/><path d="M12 42a7 7 0 0 1 6-5M40 41a7 7 0 0 1 6-5" stroke="#ffb4b4" stroke-width="3" fill="none" stroke-linecap="round"/>'),
  limon: S('<path d="M8 40C6 24 20 10 38 12c4 0 7-3 11-2 5 2 5 7 7 11 2 5 1 9 0 13C52 50 36 58 24 53c-4-1-7 1-11-1-4-3-4-8-5-12z" fill="#f4cd2f"/><path d="M17 36c1-9 9-16 19-16" stroke="#fff3b0" stroke-width="4" fill="none" stroke-linecap="round"/>'),
  campana: S('<path d="M32 6a5 5 0 0 1 5 5c10 3 13 12 13 24 0 6 3 9 6 12H8c3-3 6-6 6-12 0-12 3-21 13-24a5 5 0 0 1 5-5z" fill="#e8a72c"/><path d="M22 20c-3 4-4 9-4 15" stroke="#ffe39a" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="32" cy="52" r="6" fill="#a86a12"/><path d="M8 47h48" stroke="#a86a12" stroke-width="4" stroke-linecap="round"/>'),
  bar: S('<rect x="4" y="18" width="56" height="28" rx="5" fill="#17211d"/><rect x="7" y="21" width="50" height="22" rx="3" fill="none" stroke="#e3b554" stroke-width="2"/><text x="32" y="40" text-anchor="middle" font-family="Limelight,serif" font-size="21" fill="#fff6df">BAR</text>'),
  siete: S('<path d="M12 10h42v9C42 30 36 42 35 56H19c2-14 9-25 20-34H22l-1 6h-9z" fill="#c51f2f" stroke="#6d0f1b" stroke-width="2.500" stroke-linejoin="round"/><path d="M16 14h33" stroke="#ff9d9d" stroke-width="3" stroke-linecap="round"/>'),
  diamante: S('<path d="M16 10h32l12 16-28 32L4 26z" fill="#58c7e0"/><path d="M4 26h56L48 10H16z" fill="#a6ebf7"/><path d="M22 26l10 32 10-32-10-16z" fill="#d9fbff"/><path d="M16 10l6 16M48 10l-6 16" stroke="#3b9fb8" stroke-width="1.500"/>'),
};

const COLOR_FICHA = { 1: '#e9dfc8', 10: '#2f6fb2', 50: '#c3202e', 100: '#1f2624', 500: '#6b3fa0', 1000: '#d9862b', 5000: '#2f8f5b', 10000: '#c79a2e', 50000: '#8a1538' };
export const corto = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n)).replace('.', ',');
export const colorFicha = (n) => COLOR_FICHA[Object.keys(COLOR_FICHA).map(Number).filter((v) => v <= n).pop() || 1];

/** Los dibujos de la rueda de la fortuna, sobre 64×64. */
export const FIGURA = {
  sol: `${Array.from({ length: 8 }, (_, i) => `<path d="M32 3l5 13H27z" fill="#fff3d9" transform="rotate(${i * 45} 32 32)"/>`).join('')}<circle cx="32" cy="32" r="14" fill="#fff3d9"/>`,
  luna: '<path d="M42 8a25 25 0 1 0 14 34A21 21 0 0 1 42 8z" fill="#fff3d9"/>',
  estrella: '<path d="M32 5l8 18 20 2-15 13 5 20-18-11-18 11 5-20L4 25l20-2z" fill="#fff3d9"/>',
  pez: '<path d="M4 18l15 11C26 17 48 16 60 32 48 48 26 47 19 35L4 46c4-9 4-19 0-28z" fill="#fff3d9"/><circle cx="48" cy="29" r="3" fill="#1f5c4f"/>',
  corona: '<path d="M6 16l14 13L32 9l12 20 14-13-6 36H12z" fill="#f2d27c"/>',
};

export const MANO = {
  piedra: '<path d="M10 40c-2-14 6-26 20-28 14-3 26 6 26 21 0 13-9 21-23 21S12 50 10 40z" fill="#9aa5a8"/><path d="M20 26c4-5 9-7 15-7M40 40l7-5" stroke="#d5dcde" stroke-width="4" stroke-linecap="round" fill="none"/>',
  papel: '<path d="M14 6h27l11 11v41H14z" fill="#fffaf0"/><path d="M41 6v11h11z" fill="#d9cdb4"/><path d="M21 26h24M21 35h24M21 44h16" stroke="#9aa5a8" stroke-width="3" stroke-linecap="round"/>',
  tijera: '<path d="M20 4l16 34M44 4L28 38" stroke="#dfe8e8" stroke-width="6" stroke-linecap="round"/><circle cx="21" cy="48" r="9" fill="none" stroke="#c3202e" stroke-width="6"/><circle cx="43" cy="48" r="9" fill="none" stroke="#c3202e" stroke-width="6"/><circle cx="32" cy="31" r="2.500" fill="#5a6a6e"/>',
  duda: '<text x="32" y="48" text-anchor="middle" font-family="Limelight,serif" font-size="46" fill="#fff3d9" opacity=".6">?</text>',
};
export const TAROT = {
  mundo: '<circle cx="32" cy="32" r="22" fill="#2f6fb2"/><path d="M18 20c8-6 16 0 14 6s-10 4-10 10-8 2-8-4 0-9 4-12zM38 30c8-3 14 2 12 9s-10 11-13 5-4-12 1-14z" fill="#3f9a5a"/><circle cx="32" cy="32" r="28" fill="none" stroke="#c79a2e" stroke-width="3" stroke-dasharray="7 5"/>',
  sol: `<g transform="translate(0 0)">${Array.from({ length: 8 }, (_, i) => `<path d="M32 2l5 14H27z" fill="#e9a63a" transform="rotate(${i * 45} 32 32)"/>`).join('')}</g><circle cx="32" cy="32" r="14" fill="#f2c43a"/><path d="M27 30v2M37 30v2M26 37c4 4 8 4 12 0" stroke="#8a5a1e" stroke-width="2.500" fill="none" stroke-linecap="round"/>`,
  estrella: '<path d="M32 3l7 22 22 7-22 7-7 22-7-22-22-7 22-7z" fill="#e9b93a"/><path d="M32 18l3 11 11 3-11 3-3 11-3-11-11-3 11-3z" fill="#fff3d9"/>',
  luna: '<path d="M42 6a27 27 0 1 0 15 36A22 22 0 0 1 42 6z" fill="#7a8fb8"/><circle cx="50" cy="20" r="2.500" fill="#e9b93a"/>',
  rueda: '<circle cx="32" cy="32" r="25" fill="none" stroke="#8a5a1e" stroke-width="6"/><path d="M32 8v48M8 32h48M15 15l34 34M49 15L15 49" stroke="#8a5a1e" stroke-width="3.500"/><circle cx="32" cy="32" r="7" fill="#c79a2e"/>',
  colgado: '<path d="M8 6h48M14 6v54" stroke="#6b4022" stroke-width="5" stroke-linecap="round"/><path d="M38 6v12" stroke="#c79a2e" stroke-width="3"/><path d="M38 18v18M38 26l9 8M33 36h10v10H33z" stroke="#3f6fa8" stroke-width="6" stroke-linejoin="round" fill="#3f6fa8"/><circle cx="38" cy="53" r="6" fill="#d9a07a"/>',
  torre: '<path d="M20 60V22h24v38z" fill="#8f969c"/><path d="M16 22v-9h7v4h6v-4h7v4h6v-4h6v9z" fill="#6f777d"/><path d="M50 2L38 22h9L36 42" stroke="#e9a63a" stroke-width="5" fill="none" stroke-linejoin="round"/><path d="M27 60V48a5 5 0 0 1 10 0v12z" fill="#2b2320"/>',
  diablo: '<path d="M12 6c-1 10 3 16 9 18M52 6c1 10-3 16-9 18" stroke="#6d1520" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M32 16c14 0 20 9 20 20S42 60 32 60 12 47 12 36s6-20 20-20z" fill="#c3202e"/><path d="M20 32l9 4M44 32l-9 4" stroke="#2b0a0e" stroke-width="3.500" stroke-linecap="round"/><path d="M22 46c6 6 14 6 20 0" stroke="#2b0a0e" stroke-width="3.500" fill="none" stroke-linecap="round"/>',
  muerte: '<path d="M32 5c16 0 24 10 24 23 0 9-5 14-9 16v12H17V44c-4-2-9-7-9-16C8 15 16 5 32 5z" fill="#e4dcc8"/><circle cx="22" cy="29" r="6.500" fill="#1c1c26"/><circle cx="42" cy="29" r="6.500" fill="#1c1c26"/><path d="M32 35l-4 8h8zM25 49v7M32 49v7M39 49v7" stroke="#1c1c26" stroke-width="2.500" fill="#1c1c26"/>',
};
