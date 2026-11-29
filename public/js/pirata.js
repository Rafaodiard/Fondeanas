// Tienda pirata: el acceso que se encuentra (1 en 500) al abrir un cofre en la partida, con las animaciones del género:
//   iconoPirata()               medalla dorada: rosa de los vientos con una moneda y una F (de Final) en el medio (SVG)
//   hallazgo()                  cartel grande en la partida: "ACCESO PIRATA · ENCONTRASTE · ACCESO A LA TIENDA PIRATA"
//                               con rayos de luz, destello, rayos dorados a los costados y chispas que caen
//   pantallaDesbloqueo(c, op)   en el menú: "¡Acceso a la tienda pirata desbloqueado!" con la medalla y el botón Reclamar
//   faltaPirata(ms)             "13 d 22:10:05" (lo que queda de la tienda gratis)
// Las reglas (chance, 14 días, todo gratis) las aplica el servidor: servidor/cuentas.js y public/js/tienda.js (PIRATA).
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
let nIcono = 0;

// Medalla: 4 puntas largas y 4 cortas (cada punta con una cara clara y otra oscura, como metal), aro de bronce con
// remaches, moneda naranja-dorada con brillo y la letra. Los ids de los degradados son únicos por medalla.
export function iconoPirata({ clase = '' } = {}) {
  const k = `pi${++nIcono}`;
  const punta = (ang, largo, ancho, base) => {
    const r = (a, d) => [Math.sin(a) * d, -Math.cos(a) * d];
    const a = (ang * Math.PI) / 180;
    const tip = r(a, largo), izq = r(a - ancho, base), der = r(a + ancho, base);
    const f = (p) => p.map((n) => n.toFixed(1)).join(',');
    return `<polygon points="${f(tip)} ${f(izq)} 0,0" fill="url(#${k}c)"/><polygon points="${f(tip)} ${f(der)} 0,0" fill="url(#${k}o)"/>`;
  };
  const largas = [0, 90, 180, 270].map((a) => punta(a, 97, 0.34, 34)).join('');
  const cortas = [45, 135, 225, 315].map((a) => punta(a, 70, 0.42, 30)).join('');
  const remaches = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    return `<circle cx="${(Math.cos(a) * 52).toFixed(1)}" cy="${(Math.sin(a) * 52).toFixed(1)}" r="2.2" fill="#ffe7a3"/>`;
  }).join('');
  return `<svg class="pirata-ico ${clase}" viewBox="-100 -100 200 200" aria-hidden="true">
    <defs>
      <linearGradient id="${k}c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c9"/><stop offset=".55" stop-color="#ffd257"/><stop offset="1" stop-color="#e59a1f"/></linearGradient>
      <linearGradient id="${k}o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c98419"/><stop offset="1" stop-color="#7a4307"/></linearGradient>
      <radialGradient id="${k}m" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#fff7c2"/><stop offset=".35" stop-color="#ffc53a"/><stop offset=".8" stop-color="#e8850f"/><stop offset="1" stop-color="#b85c06"/></radialGradient>
      <linearGradient id="${k}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#b8741e"/><stop offset="1" stop-color="#ffd66e"/></linearGradient>
      <linearGradient id="${k}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffe7b0"/></linearGradient>
    </defs>
    <g class="pi-puntas">${cortas}${largas}</g>
    <circle r="57" fill="none" stroke="url(#${k}a)" stroke-width="4"/>
    <circle r="52" fill="#5a3108" stroke="#3a1d02" stroke-width="2"/>
    ${remaches}
    <circle r="45" fill="url(#${k}m)" stroke="#fff0b8" stroke-width="2.5"/>
    <ellipse cx="-14" cy="-20" rx="20" ry="11" fill="#fff" opacity=".35" transform="rotate(-30 -14 -20)"/>
    <text x="2" y="25" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="66" fill="#a44f00" opacity=".55">F</text>
    <text x="0" y="22" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="66" fill="url(#${k}l)" stroke="#c46500" stroke-width="1.5">F</text>
  </svg>`;
}

// rayo dorado de los costados del cartel (con la estela naranja detrás)
const RAYO = `<svg viewBox="0 0 60 80" aria-hidden="true"><polygon points="36,0 8,44 28,44 18,80 54,30 33,30 46,0" fill="url(#prRayo)" stroke="#6b3a00" stroke-width="3" stroke-linejoin="round"/>
  <defs><linearGradient id="prRayo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7c8"/><stop offset=".5" stop-color="#ffc93c"/><stop offset="1" stop-color="#e88a12"/></linearGradient></defs></svg>`;

function chispas(n, { caen = true } = {}) {
  let h = '';
  for (let i = 0; i < n; i++) {
    const x = Math.random() * 100, d = Math.random() * 1.6, dur = 1.6 + Math.random() * 2.2, t = 6 + Math.random() * 12;
    const giro = Math.round(Math.random() * 360), deriva = Math.round((Math.random() - 0.5) * 160);
    h += `<i class="${caen ? 'pr-chispa' : 'pr-mota'}" style="left:${x.toFixed(1)}%;--d:${d.toFixed(2)}s;--dur:${dur.toFixed(2)}s;--t:${t.toFixed(0)}px;--g:${giro}deg;--x:${deriva}px"></i>`;
  }
  return h;
}

// ---------- cartel de la partida ----------
let tCartel = 0;
// dur: cuánto queda en pantalla (ms) antes de irse.
export function hallazgo({ nota = 'Reclamalo en la tienda cuando termine la partida', dur = 6200 } = {}) {
  let el = $('pirataHallazgo');
  if (!el) { el = document.createElement('div'); el.id = 'pirataHallazgo'; document.body.append(el); }
  el.className = 'pr-hallazgo';
  el.innerHTML = `<div class="pr-vineta"></div>
    <div class="pr-cartel">
      <div class="pr-rayos"></div><div class="pr-destello"></div>
      <div class="pr-titulo" data-texto="ACCESO PIRATA"><span>ACCES</span><i class="pr-medalla">${iconoPirata()}</i><span class="pr-2">PIRATA</span></div>
      <div class="pr-encontraste">ENCONTRASTE</div>
      <div class="pr-barra"><i class="pr-lado izq"><b class="pr-estela"></b>${RAYO}</i><b class="pr-texto">ACCESO A LA TIENDA PIRATA</b><i class="pr-lado der">${RAYO}<b class="pr-estela"></b></i></div>
      <div class="pr-nota">${nota}</div>
      <div class="pr-chispas">${chispas(46)}</div>
    </div>`;
  void el.offsetWidth;
  el.classList.add('ver');
  try { sfx.pirata(); } catch { /* sin audio */ }
  clearTimeout(tCartel);
  tCartel = setTimeout(() => {
    el.classList.add('fuera');
    tCartel = setTimeout(() => { el.className = 'pr-hallazgo'; el.innerHTML = ''; }, 900);
  }, dur);
}

// ---------- lo que queda ----------
export function faltaPirata(ms) {
  ms = Math.max(0, ms);
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  const hms = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return d ? `${d} d ${hms}` : hms;
}
const fecha = (ms) => new Date(ms).toLocaleString('es-AR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false });

// ---------- pantalla de "acceso desbloqueado" (menú) ----------
// cuenta: la cuenta pública (cuenta.pirata). reclamar(): pide al servidor activar uno (devuelve la respuesta de la API).
// alTerminar(irATienda): se cierra la pantalla.
export function pantallaDesbloqueo(cuenta, { reclamar, alTerminar = () => {} }) {
  const p = cuenta.pirata;
  let el = $('pirataPantalla');
  if (!el) { el = document.createElement('div'); el.id = 'pirataPantalla'; document.body.append(el); }
  const extra = p.fichas > 1 ? `<div class="pp-fichas">${Array.from({ length: Math.min(p.fichas, 6) }, () => `<i>${iconoPirata()}</i>`).join('')}<span>×${p.fichas}</span></div>` : '';
  const yaActiva = p.activa ? `<p class="pp-ya">Ya tenés la tienda pirata activa: si reclamás este, se suman ${p.dias} días más.</p>` : '';
  el.className = 'pp';
  el.innerHTML = `<div class="pp-fondo"><i class="pp-rayos"></i><i class="pp-polvo">${chispas(40, { caen: false })}</i></div>
    <div class="pp-cuerpo">
      <section class="pp-izq">
        <h2>¡ACCESO A LA TIENDA PIRATA DESBLOQUEADO!</h2>
        <p>Saqueá la tienda de Salto Final. Al reclamarlo, por <b>${p.dias} días</b> podés llevarte <b>gratis</b> todo lo que se vende con pavos en tu tienda del día.</p>
        <p class="pp-chico">No incluye cajas, apuestas ni volver a sortear la tienda. Lo que reclames gratis no se puede vender ni entregar en un contrato. Este tesoro es de tu cuenta: no se puede transferir.</p>
        ${yaActiva}
      </section>
      <section class="pp-centro">
        <div class="pp-halo"></div>
        <div class="pp-medalla">${iconoPirata({ clase: 'grande' })}<i class="pp-brillo"></i></div>
        ${extra}
      </section>
      <section class="pp-der">
        <small>TIENDA PIRATA</small>
        <h3>ACCESO A LA TIENDA PIRATA (${p.dias} DÍAS)</h3>
        <p>Saqueá la tienda: todo gratis por ${p.dias} días desde que lo reclamás.</p>
      </section>
    </div>
    <div class="pp-pie">
      <button type="button" class="pp-reclamar" id="ppReclamar">RECLAMAR</button>
      <button type="button" class="pp-despues" id="ppDespues">Después (queda en la tienda)</button>
      <p class="pp-error" id="ppError"></p>
    </div>
    <div class="pp-flash"></div><div class="pp-lluvia"></div>`;
  void el.offsetWidth;
  el.classList.add('ver');
  const cerrar = (irATienda) => {
    el.classList.add('fuera');
    setTimeout(() => { el.className = 'pp hidden'; el.innerHTML = ''; }, 450);
    alTerminar(irATienda);
  };
  $('ppDespues').onclick = () => cerrar(false);
  $('ppReclamar').onclick = async () => {
    const b = $('ppReclamar');
    b.disabled = true;
    const j = await reclamar();
    if (!j?.ok) { $('ppError').textContent = j?.error || 'No se pudo reclamar.'; b.disabled = false; return; }
    try { sfx.pirataReclamar(); } catch { /* sin audio */ }
    el.classList.add('reclamado');
    el.querySelector('.pp-lluvia').innerHTML = chispas(70);
    const hasta = j.cuenta?.pirata?.hasta;
    el.querySelector('.pp-izq').innerHTML = `<h2>¡TIENDA PIRATA ACTIVA!</h2><p>Todo lo de tu tienda del día es <b>gratis</b>${hasta ? ` hasta el <b>${fecha(hasta)}</b>` : ''}.</p><p class="pp-chico">La tienda cambia todos los días: volvé a saquearla cada día.</p>`;
    $('ppDespues').classList.add('hidden');
    b.disabled = false;
    b.innerHTML = 'IR A LA TIENDA';
    b.onclick = () => cerrar(true);
  };
}

if (typeof window !== 'undefined') window.__pirata = { hallazgo, pantallaDesbloqueo, iconoPirata, faltaPirata };
