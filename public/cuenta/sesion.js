// La sesión de la cuenta, una sola para toda la página: se entra en la portada o en cualquier juego y vale en todos.
// La usan la portada, el menú del battle royale (public/js/menu.js), las salas de los demás juegos
// (public/juegos/comun/red.js) y el botón de cuenta y amigos (panel.js).
//
//   sesion.cuenta            null si es invitado; si no: usuario, pavos, equipo, skins, stats…
//   sesion.alCambiar(f)      f(cuenta) cada vez que cambia (entró, salió, ganó pavos, compró, equipó)
//   await sesion.lista       ya se sabe si hay sesión o no
//   sesion.api(ruta, cuerpo) pedido a /api/<ruta> con la sesión puesta
const CLAVE = 'sf-token'; // no cambiar: quien ya entró alguna vez tiene su sesión guardada con este nombre
const leer = () => { try { return localStorage.getItem(CLAVE) || ''; } catch { return ''; } };
const guardar = (t) => { try { if (t) localStorage.setItem(CLAVE, t); else localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };

let token = leer(), cuenta = null, pedida = 0, desfase = 0;
const oyentes = new Set();

function poner(c) {
  if (c === cuenta) return;
  cuenta = c;
  for (const f of [...oyentes]) f(c);
}
function cambiarToken(t) { token = t; guardar(t); }

async function api(ruta, cuerpo) {
  const con = token;
  let j;
  try {
    const r = await fetch(`/api/${ruta}`, {
      method: cuerpo === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(con ? { Authorization: `Bearer ${con}` } : {}) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    const hora = Date.parse(r.headers.get('Date') || '');
    if (hora) desfase = hora + 500 - Date.now();
    try { j = await r.json(); } catch { j = { ok: false, error: r.status === 404 ? 'El servidor no tiene cuentas: reinicialo con npm start.' : 'El servidor no respondió bien.' }; }
    if (r.status === 401 && con && ruta !== 'entrar' && ruta !== 'registro') {
      if (con === token) { cambiarToken(''); poner(null); }
      j.error = 'Se venció la sesión. Volvé a entrar.';
    }
  } catch {
    j = { ok: false, error: 'No se pudo conectar con el servidor.' };
  }
  return j;
}

async function cargar() {
  pedida = Date.now();
  const con = token;
  if (!con) { poner(null); return null; }
  const j = await api('cuenta');
  if (j.ok && con === token) poner(j.cuenta);
  return cuenta;
}
async function abrir(ruta, usuario, clave) {
  const j = await api(ruta, { usuario, clave });
  if (j.ok) { cambiarToken(j.token); poner(j.cuenta); }
  return j;
}

export const sesion = {
  get token() { return token; },
  get cuenta() { return cuenta; },
  get desfase() { return desfase; }, // hora del servidor menos la de esta compu, en ms
  alCambiar(f) { oyentes.add(f); return () => oyentes.delete(f); },
  entrar: (usuario, clave) => abrir('entrar', usuario, clave),
  registrar: (usuario, clave) => abrir('registro', usuario, clave),
  async salir() { const p = api('salir', {}); cambiarToken(''); poner(null); await p; },
  poner, api, cargar,
  lista: null,
};
sesion.lista = cargar();

// Entró o salió en otra pestaña: esta lo sigue. Al volver a la pestaña se traen los pavos que haya ganado en otra.
addEventListener('storage', (e) => {
  if (e.key !== CLAVE && e.key !== null) return;
  const t = leer();
  if (t !== token) { token = t; cargar(); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && token && cuenta && Date.now() - pedida > 10_000) cargar(); });
