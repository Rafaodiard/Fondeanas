// Lo que se ve encima de la carrera. Todo se escribe solo cuando cambia (nada de tocar el HTML en cada cuadro porque sí).
import { FOTOS } from './fotos.js';
import { LISTA, M, PODERES } from './poderes.js';
import { CARGA } from './fisica.js';
import { sfx } from './sonido.js';

const $ = (id) => document.getElementById(id);
export const reloj = (ms, dec = 1) => { const t = Math.max(0, ms), m = Math.floor(t / 60000), s = Math.floor(t / 1000) % 60; return `${m}:${String(s).padStart(2, '0')}.${String(Math.floor((t % 1000) / 10 ** (3 - dec))).padStart(dec, '0')}`; };
/** Elemento nuevo: h('b.clase', 'texto' | nodo…) */
export function h(que, ...hijos) { const [t, ...c] = que.split('.'), e = document.createElement(t); e.className = c.join(' '); e.append(...hijos.filter((x) => x !== null && x !== undefined && x !== false)); return e; }
export const img = (src, alt = '') => { const i = new Image(); i.src = src; i.alt = alt; return i; };

export class Hud {
  constructor() { this.memo = {}; this.mapa = $('hMapa'); this.g = this.mapa.getContext('2d'); $('hEspuma').innerHTML = Array.from({ length: 16 }, () => { const s = 16 + Math.random() * 26; return `<i style="width:${s}vmax;height:${s * 0.8}vmax;left:${Math.random() * 100 - 14}%;top:${Math.random() * 90 - 16}%;animation-delay:${(Math.random() * 0.25).toFixed(2)}s"></i>`; }).join(''); }
  poner(id, v, f) { if (this.memo[id] === v) return; this.memo[id] = v; if (f) f($(id), v); else $(id).textContent = v; }
  iniciar(c) {
    this.c = c; this.memo = {}; for (const i of ['hCuenta', 'hCartel', 'hAviso', 'hSucesos', 'hTabla']) $(i).replaceChildren();
    $('hEspuma').classList.remove('si'); $('hRayas').classList.remove('si'); $('hContra').hidden = $('hAlerta').hidden = true; $('hMirando').hidden = !c.mira;
    $('hAlfImg').src = FOTOS.poder.alfajor; $('hAlertaImg').src = FOTOS.poder.barrilete; $('hVueltas').textContent = `/${c.info.vueltas}`; $('hPoder').hidden = c.mira || !c.info.poderes; $('hPuesto').hidden = c.mira; document.querySelector('.h-abajo').hidden = c.mira;
    this.filas = c.karts.map((r) => { const li = h('li', h('b'), img(FOTOS.piloto[r.g.piloto]), h('span', r.g.nombre)); li.style.setProperty('--c', r.g.color); if (r.g.id === c.yo) li.classList.add('yo'); $('hTabla').append(li); return li; });
    this.poder(c.poder); this.alfajores(0); this.trazar(c.pista); this.gira = 0; this.tTabla = 0; this.pAntes = 0;
  }
  cerrar() { this.c = null; clearInterval(this.gira); $('hud').hidden = true; }

  // ---------- mapa ----------
  trazar(p) {
    const e = p.eje; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < e.n; i++) { x0 = Math.min(x0, e.x[i]); x1 = Math.max(x1, e.x[i]); z0 = Math.min(z0, e.z[i]); z1 = Math.max(z1, e.z[i]); }
    const L = 360, q = (L - 60) / Math.max(x1 - x0, z1 - z0); this.pt = (x, z) => [L / 2 - (x - (x0 + x1) / 2) * q, L / 2 - (z - (z0 + z1) / 2) * q];
    const f = this.fondo = document.createElement('canvas'); f.width = f.height = L; const g = f.getContext('2d'); g.lineJoin = g.lineCap = 'round';
    const linea = (c, w, col) => { g.beginPath(); for (let i = 0; i <= c.n; i += 2) { if (i >= c.n && !c.cerrado) break; g.lineTo(...this.pt(c.x[i % c.n], c.z[i % c.n])); } if (c.cerrado) g.closePath(); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
    for (const c of p.ramas) linea(c, 12, 'rgba(12,24,62,.75)'); linea(e, 24, 'rgba(12,24,62,.8)'); for (const c of p.ramas) linea(c, 5, 'rgba(255,246,226,.6)'); linea(e, 13, '#fff6e2');
    const a = e.punto(p.sLargada, 0), n = 13; g.save(); g.translate(...this.pt(a.x, a.z)); g.rotate(-a.ang); g.fillStyle = '#ff4b3a'; g.fillRect(-n, -4, n * 2, 8); g.restore();
  }
  dibujarMapa(c) {
    const g = this.g; g.clearRect(0, 0, 360, 360); g.drawImage(this.fondo, 0, 0); const l = c.karts.slice().sort((a, b) => (a === c.mio) - (b === c.mio));
    for (const r of l) { const [x, y] = this.pt(r.x, r.z), yo = r === c.mio; g.beginPath(); g.arc(x, y, yo ? 13 : 9, 0, 7); g.fillStyle = r.g.color; g.fill(); g.lineWidth = yo ? 5 : 3; g.strokeStyle = yo ? '#fff' : '#10204a'; g.stroke(); if (yo) { g.save(); g.translate(x, y); g.rotate(-r.ang); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -25); g.lineTo(8, -13); g.lineTo(-8, -13); g.fill(); g.restore(); } }
  }

  // ---------- carteles ----------
  cuenta(t) { $('hCuenta').replaceChildren(h('span', t)); }
  aviso(t, tipo = '') { $('hAviso').replaceChildren(h(`span${tipo ? `.${tipo}` : ''}`, t)); }
  nuevaVuelta(n, ms, ult) { const d = h(`div${ult ? '.oro' : ''}`, h('b', ult ? '¡Última vuelta!' : `Vuelta ${n}`), h('small', reloj(ms, 2))); $('hCartel').replaceChildren(d); }
  meta(lugar, ms, n) { $('hCartel').replaceChildren(h(`div.queda${lugar <= 3 ? '.oro' : ''}`, h('b', lugar === 1 ? '¡Ganaste!' : `Llegaste ${lugar}.º de ${n}`), h('small', `${reloj(ms, 2)}${this.c?.marca?.vuelta ? ' · Tu mejor vuelta en esta pista' : ''}`))); $('hEspuma').classList.remove('si'); }
  llego(g, m) { this.renglon(img(FOTOS.piloto[g.piloto]), h('span', `${g.nombre} llegó ${m.lugar}.º`)); }
  suceso(de, con, a, burbuja) { this.renglon(h('span', de.nombre), img(FOTOS.poder[con] || FOTOS.poder.bombucha), h('span', burbuja ? `${a.nombre} (burbuja)` : a.nombre)); }
  renglon(...x) { const s = $('hSucesos'), d = h('div', ...x); s.append(d); while (s.children.length > 4) s.firstChild.remove(); setTimeout(() => d.remove(), 4000); }
  espuma(seg, quien) { const e = $('hEspuma'); e.classList.remove('si'); void e.offsetWidth; e.classList.add('si'); clearTimeout(this.tEsp); this.tEsp = setTimeout(() => e.classList.remove('si'), (seg - 1.2) * 1000); if (quien) this.aviso(`${quien} tiró nieve loca`, 'mal'); }

  // ---------- poder ----------
  ruleta(id, n) {
    const c = $('hPoder'), i = $('hPoderImg'); clearInterval(this.gira); c.classList.add('lleno', 'gira'); c.classList.remove('salio'); $('hPoderN').textContent = ''; let k = 0; const t0 = performance.now();
    this.gira = setInterval(() => { if (performance.now() - t0 > 1550) { clearInterval(this.gira); this.poder({ id, n }); c.classList.add('salio'); sfx.listo(); if (this.c && !(this.vistos ||= new Set()).has(id)) { this.vistos.add(id); this.aviso(`${PODERES[id].nombre}: ${PODERES[id].texto}`); } return; } i.src = FOTOS.poder[LISTA[k++ % LISTA.length]]; sfx.tic(); }, 95);
  }
  poder(p) { clearInterval(this.gira); const c = $('hPoder'); c.classList.remove('gira', 'salio'); c.classList.toggle('lleno', !!p); if (p) $('hPoderImg').src = FOTOS.poder[p.id]; $('hPoderN').textContent = p?.n > 1 ? `×${p.n}` : ''; }
  alfajores(n) { this.poner('hAlf', n); }

  // ---------- cada cuadro ----------
  cuadro(c, dt, falta) {
    const m = c.mio, k = m?.k;
    if (falta < 0 && !c.llegue) this.poner('hTiempo', reloj(-falta * 1000));
    if ((this.tTabla -= dt) <= 0) {
      this.tTabla = 0.2; const orden = c.orden.length ? c.orden : c.karts, mi = m ? c.puesto() : 0; orden.forEach((r, i) => { const f = this.filas[r.i]; if (f.dataset.n !== String(i)) { f.dataset.n = i; f.style.order = i; f.firstChild.textContent = i + 1; } f.style.display = i < 4 || Math.abs(i + 1 - mi) <= 1 ? '' : 'none'; });
      if (m) this.poner('hPuesto', mi, (e, v) => { e.firstChild.textContent = v; e.className = `h-puesto p${v}`; if (this.pAntes) { void e.offsetWidth; e.classList.add(v < this.pAntes ? 'sube' : 'baja'); } this.pAntes = v; }); else { const s = c.seguido(); this.poner('hMirando', `Mirando a ${s.g.nombre}. Entrás en la próxima carrera.`); this.poner('hVuelta', Math.max(1, Math.min(c.info.vueltas, Math.floor(s.avance / c.pista.largo) + 1))); }
      const t = m && [...c.fx.tiros.values()].find((x) => x.p.objetivo === c.yo), d = t ? Math.round(Math.hypot(t.p.x - m.x, t.p.z - m.z)) : 0; $('hAlerta').hidden = !t; if (t) { this.poner('hAlerta', d, (e, v) => { e.lastChild.textContent = `${v} m`; }); if ((this.tBip = (this.tBip || 0) - 0.2) <= 0) { this.tBip = Math.max(0.2, d / 60); sfx.alerta(); } }
    }
    if ((this.par = !this.par)) this.dibujarMapa(c);
    if (!m) return;
    this.poner('hVuelta', Math.min(c.info.vueltas, c.vuelta)); this.poner('hVel', Math.round(Math.abs(k.v) * 3.6)); this.poner('hAlf', k.alfajores);
    $('hContra').hidden = !(k.contramano > 1.1) || c.llegue; const ra = k.turbo > 0 || k.bondi > 0; if (this.rayas !== ra) { this.rayas = ra; $('hRayas').classList.toggle('si', ra); }
    const ca = $('hCarga'); if (this.der !== !!k.derrape) { this.der = !!k.derrape; ca.classList.toggle('si', this.der); } if (k.derrape) for (let i = 0; i < 3; i++) { const a = i ? CARGA[i - 1] : 0; ca.children[i].style.setProperty('--v', `${Math.max(0, Math.min(100, (k.carga - a) / (CARGA[i] - a) * 100)).toFixed(0)}%`); }
  }
}
export { M };
