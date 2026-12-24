// Los dibujos grandes: la fachada del casino (menú), el cuarto (casa) y la vereda (derrota). SVG hechos por código, sin archivos.
const azarFijo = (n) => { let a = n; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };
const estrellas = (n, alto, r = azarFijo(7)) => Array.from({ length: n }, () => `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(r() * alto).toFixed(0)}" r="${(0.6 + r() * 1.6).toFixed(1)}" fill="#fff6df" opacity="${(0.25 + r() * 0.6).toFixed(2)}"/>`).join('');

function edificios(y, color, luz, semilla, wMin, wMax, hMin, hMax) {
  const r = azarFijo(semilla);
  let x = -20, o = '';
  while (x < 1620) {
    const w = wMin + r() * (wMax - wMin), al = hMin + r() * (hMax - hMin);
    o += `<rect x="${x.toFixed(0)}" y="${(y - al).toFixed(0)}" width="${w.toFixed(0)}" height="${al.toFixed(0)}" fill="${color}"/>`;
    for (let a = x + 12; a < x + w - 16; a += 22) for (let b = y - al + 16; b < y - 20; b += 30) if (r() < 0.3) o += `<rect x="${a.toFixed(0)}" y="${b.toFixed(0)}" width="9" height="14" fill="${luz}" opacity="${(0.35 + r() * 0.6).toFixed(2)}"/>`;
    x += w + 3;
  }
  return o;
}

const focos = (x1, y1, x2, y2, n) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1); return `<circle class="foco" style="--i:${i % 3}" cx="${(x1 + (x2 - x1) * k).toFixed(1)}" cy="${(y1 + (y2 - y1) * k).toFixed(1)}" r="5"/>`; }).join('');

export const fachada = () => `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
  <defs>
    <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071512"/><stop offset=".6" stop-color="#123029"/><stop offset="1" stop-color="#3d2a22"/></linearGradient>
    <linearGradient id="frente" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#274a40"/><stop offset="1" stop-color="#16302a"/></linearGradient>
    <linearGradient id="vereda" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2320"/><stop offset="1" stop-color="#0d0f0e"/></linearGradient>
    <radialGradient id="halo"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>
    <linearGradient id="puerta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdf94"/><stop offset="1" stop-color="#d98a35"/></linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#cielo)"/>${estrellas(130, 520)}
  <circle cx="690" cy="120" r="46" fill="#f6ecd0"/><circle cx="708" cy="110" r="42" fill="#0a1d18"/>
  ${edificios(780, '#0d211c', '#e3b554', 11, 70, 150, 120, 360)}
  <g transform="translate(1120 0)">
    <ellipse cx="0" cy="420" rx="640" ry="460" fill="url(#halo)" opacity=".55"/>
    <path d="M-330 780V330h70v-70h80v-60h90v-50h180v50h90v60h80v70h70v450z" fill="url(#frente)"/>
    <path d="M-330 330h70v-70h80v-60h90v-50h180v50h90v60h80v70h70" fill="none" stroke="#d9a94a" stroke-width="5"/>
    ${[-285, -215, -145, -75, 75, 145, 215, 285].map((x) => `<g transform="translate(${x} 0)"><path d="M-17 470v-90a17 17 0 0 1 34 0v90z" fill="#ffd685"/><path d="M-17 470v-90a17 17 0 0 1 34 0v90zM0 363v107M-17 420h34" fill="none" stroke="#8a5a1e" stroke-width="4"/></g>`).join('')}
    <path d="M-40 330V200M0 330V185M40 330V200" stroke="#d9a94a" stroke-width="6" stroke-linecap="round"/>
    <rect x="-290" y="505" width="580" height="104" rx="14" fill="#5e0f1d" stroke="#d9a94a" stroke-width="6"/>
    ${focos(-268, 523, 268, 523, 21)}${focos(-268, 592, 268, 592, 21)}
    <text x="0" y="577" text-anchor="middle" font-family="Limelight,serif" font-size="58" letter-spacing="8" fill="#ffe9b5">CASINO</text>
    <path d="M-120 780V650h240v130z" fill="url(#puerta)"/><path d="M0 650v130M-60 650v130M60 650v130" stroke="#8a4a1a" stroke-width="6"/>
    <path d="M-160 650L-130 612h260l30 38z" fill="#8c1a2b" stroke="#d9a94a" stroke-width="3"/>
    <path d="M-330 780h660" stroke="#0a1613" stroke-width="6"/>
    <path d="M-60 780L-150 900h300L60 780z" fill="#7a1425"/>
  </g>
  <rect y="780" width="1600" height="120" fill="url(#vereda)" style="mix-blend-mode:multiply"/>
  <path d="M1060 780L970 900h300l-90-120z" fill="#8c1a2b"/><path d="M1060 780L970 900M1180 780l90 120" stroke="#d9a94a" stroke-width="4"/>
  <g fill="#050c0a" transform="translate(166 0)"><rect x="560" y="470" width="9" height="320"/><path d="M540 470h48l-9-40h-30z" fill="#ffd685"/><circle cx="564" cy="450" r="120" fill="url(#halo)"/></g>
</svg>`;

/** El cuarto. La clase .durmiendo apaga la luz y .manana aclara la ventana (casino.css). */
export const cuarto = () => `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="pared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a5a4c"/><stop offset="1" stop-color="#2c4539"/></linearGradient>
    <linearGradient id="nocheV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1b2b"/><stop offset="1" stop-color="#2a3a4c"/></linearGradient>
    <linearGradient id="diaV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ec7e0"/><stop offset="1" stop-color="#ffd9a0"/></linearGradient>
    <radialGradient id="velador"><stop offset="0" stop-color="#ffd98c" stop-opacity=".75"/><stop offset="1" stop-color="#ffd98c" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#pared)"/>
  ${Array.from({ length: 27 }, (_, i) => `<path d="M${i * 62} 0v640" stroke="#ffffff" stroke-opacity=".035" stroke-width="24"/>`).join('')}
  <rect y="640" width="1600" height="260" fill="#5b3a22"/><path d="M0 640h1600" stroke="#2a190d" stroke-width="10"/>
  ${[700, 770, 850].map((y) => `<path d="M0 ${y}h1600" stroke="#43290f" stroke-width="3" opacity=".6"/>`).join('')}
  <g transform="translate(760 40)"><rect width="330" height="330" fill="#e9dfc8"/><rect x="16" y="16" width="298" height="298" fill="url(#nocheV)"/><g class="dia"><rect x="16" y="16" width="298" height="298" fill="url(#diaV)"/><circle cx="230" cy="220" r="42" fill="#fff0bf"/></g>
    <g class="nocturno"><circle cx="230" cy="86" r="25" fill="#f6ecd0"/><circle cx="60" cy="60" r="2" fill="#fff"/><circle cx="110" cy="120" r="2" fill="#fff"/><circle cx="150" cy="50" r="2" fill="#fff"/></g>
    <path d="M16 314v-70h50v-40h60v60h46v-90h52v70h40v-40h50v110z" fill="#101c1a" opacity=".85"/><path d="M165 16v298M16 165h298" stroke="#e9dfc8" stroke-width="12"/>
    <path d="M-34-20h70v380h-50c20-120 10-260-20-380zM364-20h-70v380h50c-20-120-10-260 20-380z" fill="#8c1a2b"/><path d="M-50-22h430" stroke="#c79a4a" stroke-width="12" stroke-linecap="round"/></g>
  <g transform="translate(1400 150)"><rect x="-90" width="180" height="130" fill="#6d4526"/><rect x="-76" y="14" width="152" height="102" fill="#d8c79c"/><path d="M-60 100l40-50 30 30 25-36 35 56z" fill="#5f8060"/><circle cx="36" cy="40" r="10" fill="#c3513a"/></g>
  <g transform="translate(640 440)">
    <rect x="-20" y="-70" width="36" height="320" rx="12" fill="#6d4526"/><rect x="620" y="40" width="32" height="210" rx="12" fill="#6d4526"/><rect y="130" width="640" height="70" fill="#7d5230"/>
    <rect x="6" y="70" width="626" height="74" rx="18" fill="#efe6d2"/><rect x="26" y="28" width="150" height="66" rx="26" fill="#fffaf0"/>
    <path class="frazada" d="M170 74c60-34 130-8 200-16 100-12 190-6 264 16v90c0 14-8 20-20 20H190c-12 0-20-6-20-20z" fill="#a52a34"/><path d="M170 110h464M170 146h464" stroke="#e3b554" stroke-width="7" opacity=".7"/>
    <g class="zzz" font-family="Limelight,serif" fill="#fff6df"><text x="170" y="10" font-size="34">z</text><text x="200" y="-30" font-size="46">z</text><text x="240" y="-80" font-size="60">z</text></g>
  </g>
  <g transform="translate(1420 480)"><ellipse class="luzV" cx="0" cy="-20" rx="330" ry="290" fill="url(#velador)"/><rect x="-80" y="80" width="160" height="130" fill="#6d4526"/><rect x="-66" y="100" width="132" height="42" fill="#7d5230"/><circle cx="0" cy="121" r="6" fill="#e3b554"/><path d="M-6 80V10H6v70z" fill="#c79a4a"/><path d="M-50 10l22-62h56l22 62z" fill="#ffdf9a"/>
    <path d="M36 80c-8-10-10-26-4-34h26c6 8 4 24-4 34z" fill="#7a4a22"/><path d="M48 48l10-28" stroke="#cfcfcf" stroke-width="4"/></g>
</svg>`;

export const vereda = () => `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
  <defs><linearGradient id="gris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151b21"/><stop offset="1" stop-color="#3a4347"/></linearGradient><radialGradient id="faro"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".6"/><stop offset="1" stop-color="#ffe3a0" stop-opacity="0"/></radialGradient></defs>
  <rect width="1600" height="900" fill="url(#gris)"/>${edificios(740, '#1b2428', '#9c8a5c', 5, 90, 170, 200, 470)}
  <rect y="740" width="1600" height="160" fill="#23292b"/><path d="M0 740h1600" stroke="#3f494c" stroke-width="8"/>
  <g transform="translate(1160 0)"><ellipse cx="0" cy="560" rx="260" ry="300" fill="url(#faro)"/><rect x="-5" y="330" width="10" height="430" fill="#0b0f10"/><path d="M-26 330h52l-10-44h-32z" fill="#ffe3a0"/>
    <ellipse cx="0" cy="792" rx="240" ry="26" fill="#ffe3a0" opacity=".14"/>
    <g transform="translate(-86 700)"><rect x="-70" y="40" width="190" height="14" rx="4" fill="#6b4527"/><rect x="-70" y="12" width="190" height="11" rx="4" fill="#6b4527"/><path d="M-54 54v44M104 54v44" stroke="#15191a" stroke-width="9"/>
      <g fill="#0f1416"><circle cx="22" cy="-34" r="19"/><path d="M-6-40c4-22 50-22 56 0l12 2v7H-18v-7z"/><path d="M-4-12c10-12 44-12 54 0l8 56H-12z"/><path d="M-8 40h52l20 12v44H46V62H0z"/></g></g>
    <g transform="translate(96 786)"><ellipse rx="19" ry="7" fill="#7f1521"/><ellipse cy="-4" rx="19" ry="7" fill="#c3202e"/><ellipse cy="-4" rx="10" ry="3.600" fill="none" stroke="#fff6df" stroke-width="2"/></g></g>
  ${Array.from({ length: 70 }, (_, i) => { const x = (i * 197) % 1640, y = (i * 311) % 880; return `<path class="gota" style="--i:${i % 7}" d="M${x} ${y}l-7 30" stroke="#b9cbd2" stroke-opacity=".28" stroke-width="2"/>`; }).join('')}
</svg>`;
