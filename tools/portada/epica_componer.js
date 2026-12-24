// Junta las capas de la portada de Fortnine (epica_capas.js) en una sola imagen, con canvas 2D: rayos, haces, estelas, brasas,
// resplandor y color. Lo carga tools/portada/epica.mjs en una página en blanco; no usa nada del juego.
const imagen = async (url) => { const i = new Image(); i.src = url; await i.decode(); return i; };
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x]; };
function sorteo(semilla) { let a = semilla >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Un rayo: línea quebrada que se parte al medio varias veces, con ramas más finas
function rayo(x, r, a, b, grosor, vueltas = 7) {
  let pts = [a, b];
  for (let v = 0, d = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.16; v < vueltas; v++, d *= 0.54) {
    pts = pts.flatMap((p, i) => { const q = pts[i + 1]; return q ? [p, [(p[0] + q[0]) / 2 + (r() - 0.5) * d * 2, (p[1] + q[1]) / 2 + (r() - 0.5) * d]] : [p]; });
  }
  for (let i = 1; i < pts.length; i++) { x.lineWidth = Math.max(0.6, grosor * (1 - 0.65 * i / pts.length)); x.beginPath(); x.moveTo(...pts[i - 1]); x.lineTo(...pts[i]); x.stroke(); }
  if (grosor > 1.6) for (let k = 0; k < 4; k++) { const p = pts[Math.floor((0.15 + r() * 0.6) * pts.length)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) * (0.18 + r() * 0.2), g = Math.PI / 2 + (r() - 0.5) * 2; rayo(x, r, p, [p[0] + Math.cos(g) * l, p[1] + Math.sin(g) * l], grosor * 0.42, 5); }
}

// Junta todo. capas: { cielo, isla, humo, humo2, bus, figuras: [url…] } y e: dónde va cada cosa (en partes del ancho y el alto).
export async function componer({ capas, e }) {
  const { ancho: W, alto: H } = e, [cv, x] = lienzo(W, H), r = sorteo(e.semilla || 7), ojo = [e.ojo[0] * W, e.ojo[1] * H];
  const I = Object.fromEntries(await Promise.all(Object.entries(capas).filter(([, v]) => typeof v === 'string').map(async ([k, v]) => [k, await imagen(v)])));
  const figuras = await Promise.all(capas.figuras.map(imagen));
  const con = (modo, alfa, f) => { x.save(); x.globalCompositeOperation = modo; x.globalAlpha = alfa; f(x); x.restore(); };
  // lo desenfocado se dibuja aparte, chico (1/k), y se desenfoca una sola vez: con el filtro puesto en cada trazo tardaba minutos
  const difuso = (modo, alfa, px, f, k = px > 5 ? 4 : 2) => { const [a, y] = lienzo(W / k, H / k), [b, z] = lienzo(W / k, H / k); y.scale(1 / k, 1 / k); f(y); z.filter = `blur(${px / k}px)`; z.drawImage(a, 0, 0); con(modo, alfa, () => x.drawImage(b, 0, 0, W, H)); };
  const radial = (cx, cy, R, paradas, ax = 1, ay = 1) => { x.save(); x.translate(cx, cy); x.scale(ax, ay); const g = x.createRadialGradient(0, 0, 0, 0, 0, R); paradas.forEach(([t, c]) => g.addColorStop(t, c)); x.fillStyle = g; x.fillRect(-R, -R, 2 * R, 2 * R); x.restore(); };
  x.drawImage(I.cielo, 0, 0, W, H);
  // rayos, del más lejano al más cercano
  for (const q of e.rayos) {
    const traza = (c, k) => (y) => { y.strokeStyle = c; y.lineCap = 'round'; rayo(y, sorteo(q.semilla), [q.de[0] * W, q.de[1] * H], [q.a[0] * W, q.a[1] * H], q.grosor * k); };
    difuso('screen', 0.8, 26, traza('#7a4dff', 7)); difuso('screen', 1, 6, traza('#b79bff', 2.6)); con('screen', 1, traza('#fbf4ff', 1));
  }
  // la isla, con el horizonte metido en la bruma encendida
  x.drawImage(I.isla, 0, 0, W, H);
  const hz = e.horizonte * H;
  con('screen', 0.75, () => radial(ojo[0], hz, W * 0.62, [[0, '#ff9a55'], [0.35, '#b2478aaa'], [1, '#5a2a9000']], 1, 0.17));
  con('screen', 0.5, () => { const g = x.createLinearGradient(0, hz - 260, 0, hz + 170); g.addColorStop(0, '#8a4fd000'); g.addColorStop(0.6, '#b062dc'); g.addColorStop(1, '#8a4fd000'); x.fillStyle = g; x.fillRect(0, hz - 260, W, 430); });
  // haces de luz que salen del ojo
  difuso('screen', 0.34, 7, (y) => { for (let i = 0; i < 46; i++) { const a = r() * 6.283, w = 0.008 + r() * 0.035, R = W * (0.35 + r() * 0.5), g = y.createRadialGradient(...ojo, 40, ...ojo, R); g.addColorStop(0, '#ffd08a'); g.addColorStop(1, '#ff7a3a00'); y.fillStyle = g; y.beginPath(); y.moveTo(...ojo); y.lineTo(ojo[0] + Math.cos(a - w) * R, ojo[1] + Math.sin(a - w) * R); y.lineTo(ojo[0] + Math.cos(a + w) * R, ojo[1] + Math.sin(a + w) * R); y.fill(); } });
  const pone = (im, f, alfa = 1) => { const h = f.tam * H, w = h * (im.width / im.height); x.save(); x.globalAlpha = alfa; x.translate(f.x * W, f.y * H); x.rotate((f.giro || 0) * Math.PI / 180); if (f.espejo) x.scale(-1, 1); x.drawImage(im, -w / 2, -h / 2, w, h); x.restore(); };
  // estelas de los que saltaron del bus
  for (const t of e.estelas || []) {
    const [a, b, c] = [t.de, t.medio, t.a].map(([u, v]) => [u * W, v * H]), g = x.createLinearGradient(...a, ...c); g.addColorStop(0, t.color + '00'); g.addColorStop(1, t.color);
    const linea = (w) => (y) => { for (let i = 0; i < 40; i++) { const p = (k) => { const s = 1 - k; return [s * s * a[0] + 2 * s * k * b[0] + k * k * c[0], s * s * a[1] + 2 * s * k * b[1] + k * k * c[1]]; }; y.strokeStyle = g; y.lineCap = 'round'; y.lineWidth = w * (0.15 + 0.85 * i / 40); y.beginPath(); y.moveTo(...p(i / 40)); y.lineTo(...p((i + 1) / 40)); y.stroke(); } };
    difuso('screen', 0.9, 8, linea(t.grosor * 3)); con('screen', 1, linea(t.grosor));
  }
  pone(I.bus, e.bus);
  // los personajes, de atrás para adelante, cada uno con su resplandor
  e.figuras.forEach((f, i) => {
    if (i === e.humoAntesDe) x.drawImage(I.humo2, 0, 0, W, H);
    if (f.brillo) { const [s, y] = lienzo(figuras[i].width >> 2, figuras[i].height >> 2); y.drawImage(figuras[i], 0, 0, s.width, s.height); y.globalCompositeOperation = 'source-in'; y.fillStyle = f.brillo; y.fillRect(0, 0, s.width, s.height);
      const [b, z] = lienzo(s.width, s.height); z.filter = `blur(${f.halo || 9}px)`; z.drawImage(s, 0, 0); con('screen', 0.85, () => pone(b, f, 0.85)); }
    pone(figuras[i], f);
  });
  // fogonazos: una estrella de puntas desparejas con el centro blanco
  for (const d of e.destellos || []) {
    const R = d.r * W, estrella = (k, c) => (y) => { const s = sorteo(d.semilla || 4); y.fillStyle = c; y.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, l = R * k * (i % 2 ? 0.2 : 0.45 + s() * 0.55); y.lineTo(d.x * W + Math.cos(a) * l, d.y * H + Math.sin(a) * l); } y.fill(); };
    difuso('screen', 1, 22, estrella(1.5, '#ff6a1a')); difuso('screen', 1, 3, estrella(0.95, '#ffc04a')); difuso('screen', 1, 2, estrella(0.55, '#fffbe6'));
  }
  x.drawImage(I.humo, 0, 0, W, H);
  // brasas: chicas y nítidas lejos, grandes y desenfocadas cerca
  for (const [n, t0, t1, alfa, borroso] of [[190, 1, 3.4, 0.95, 0], [46, 4, 9, 0.55, 2.5], [12, 16, 36, 0.32, 9]]) {
    const brasas = (y) => { for (let i = 0; i < n; i++) {
      const px = W * (0.12 + 0.88 * Math.pow(r(), 0.8)), py = H * (1 - Math.pow(r(), 1.3)), t = t0 + (t1 - t0) * r() * r(), a = Math.atan2(py - ojo[1], px - ojo[0]) + (r() - 0.5) * 0.8, l = t * (1 + r() * 3.5) * (borroso ? 0.4 : 1);
      y.strokeStyle = ['#ff9a2a', '#ff6a1a', '#ffc25a', '#b070ff'][Math.floor(r() * 3.5)]; y.lineCap = 'round'; y.lineWidth = t; y.beginPath(); y.moveTo(px, py); y.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); y.stroke();
    } };
    if (borroso) difuso('lighter', alfa, borroso, brasas); else con('lighter', alfa, brasas);
  }
  // resplandor de lo más claro (a un cuarto del tamaño), contraste y bordes oscuros
  const [ch, y] = lienzo(W >> 2, H >> 2); y.filter = 'brightness(0.72) contrast(3.4) blur(9px)'; y.drawImage(cv, 0, 0, W >> 2, H >> 2);
  con('screen', 0.42, () => x.drawImage(ch, 0, 0, W, H));
  con('soft-light', 0.45, () => { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2a1a90'); g.addColorStop(0.6, '#b08080'); g.addColorStop(1, '#ff9a50'); x.fillStyle = g; x.fillRect(0, 0, W, H); });
  con('multiply', 0.8, () => radial(W * 0.58, H * 0.48, W * 0.72, [[0, '#ffffff'], [0.55, '#ffffff'], [1, '#2a1c58']], 1, 0.8));
  const [fin, z] = lienzo(e.salida[0], e.salida[1]); z.filter = 'contrast(1.06) saturate(1.1)'; z.drawImage(cv, 0, 0, ...e.salida);
  return fin.toDataURL('image/jpeg', e.calidad || 0.86);
}
