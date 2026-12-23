// Conexión de los juegos de /juegos/<id>/ con su servidor (servidor/juegos/salas.js): mensajes por tipo, reloj sincronizado
// y volver sola después de un corte.
//
//   const red = crearRed('karts');
//   red.en('sala', (m) => …);  red.en('hola', …);      // también 'corte' y 'perdido' (de acá, no del servidor)
//   await red.entrar({ t: 'crear', nombre });           // o { t: 'unirse', codigo } o { t: 'rapida' }
//   red.mandar({ t: 'algo' });  red.ahora()             // hora del servidor en ms
import { sesion } from '/cuenta/sesion.js';

const REINTENTOS = [300, 800, 1500, 2500, 4000, 6000]; // en total ~15 s: el servidor guarda el lugar 25 s

export function crearRed(id) {
  const oyentes = new Map();
  let ws = null, clave = null, desfase = 0, mejorPing = Infinity, ping = 0, latido = 0, ultimo = 0, afuera = true, intento = 0;
  const avisar = (t, m) => { for (const f of oyentes.get(t) || []) f(m); };
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${id}`;

  function alRecibir(ev) {
    ultimo = performance.now();
    if (typeof ev.data !== 'string') return avisar('binario', ev.data);
    const m = JSON.parse(ev.data);
    if (m.t === 'pong') {
      const ida = performance.now() - m.c;
      ping = ping ? ping * 0.8 + ida * 0.2 : ida;
      // la medida con menos demora es la más exacta; se va olvidando por si cambia la conexión
      mejorPing *= 1.02;
      if (ida <= mejorPing) { mejorPing = ida; desfase = m.s + ida / 2 - performance.now(); }
      return;
    }
    if (m.t === 'hola') { clave = { codigo: m.sala.codigo, vuelta: m.vuelta }; afuera = false; intento = 0; if (mejorPing === Infinity) desfase = m.s - performance.now(); }
    if (m.t === 'noVuelve') { afuera = true; clave = null; avisar('perdido', m); cerrar(); return; }
    if ((m.t === 'pavos' || m.t === 'cuenta') && m.cuenta) sesion.poner(m.cuenta); // el botón de la cuenta se actualiza solo
    avisar(m.t, m);
  }
  const pedirHora = () => { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'ping', c: performance.now() })); };

  function conectar() {
    return new Promise((ok, mal) => {
      const s = new WebSocket(url);
      s.binaryType = 'arraybuffer';
      ws = s;
      s.onmessage = (ev) => { if (ws === s) alRecibir(ev); };
      s.onopen = () => {
        ultimo = performance.now();
        for (let i = 0; i < 4; i++) setTimeout(pedirHora, i * 120);
        clearInterval(latido);
        latido = setInterval(() => {
          pedirHora();
          if (performance.now() - ultimo > 8000) s.close(4000); // conectado pero no llega nada
        }, 2000);
        ok();
      };
      s.onerror = () => mal(new Error('No se pudo conectar con el servidor.'));
      s.onclose = () => {
        mal(new Error('No se pudo conectar con el servidor.'));
        if (ws !== s) return;
        clearInterval(latido);
        ws = null;
        if (!afuera) reintentar();
      };
    });
  }
  function reintentar() {
    if (intento >= REINTENTOS.length) { afuera = true; clave = null; return avisar('perdido', {}); }
    avisar('corte', { intento });
    setTimeout(async () => {
      if (afuera) return;
      try { mejorPing = Infinity; await conectar(); ws.send(JSON.stringify({ t: 'volver', ...clave })); } catch { /* onclose ya pidió otro intento */ }
    }, REINTENTOS[intento++]);
  }
  function cerrar() { afuera = true; clearInterval(latido); const s = ws; ws = null; s?.close(1000); }

  return {
    en(t, f) { if (!oyentes.has(t)) oyentes.set(t, []); oyentes.get(t).push(f); },
    async entrar(msg) {
      if (!ws || ws.readyState !== 1) await conectar();
      // la sesión de la cuenta es la misma en todo el sitio (public/cuenta/sesion.js)
      ws.send(JSON.stringify({ ...msg, ...(sesion.token ? { token: sesion.token } : {}) }));
    },
    mandar(msg) { if (ws?.readyState === 1) ws.send(msg instanceof ArrayBuffer || ArrayBuffer.isView(msg) ? msg : JSON.stringify(msg)); },
    salir() { if (ws?.readyState === 1) ws.send('{"t":"salir"}'); clave = null; cerrar(); },
    ahora: () => performance.now() + desfase,
    get ping() { return ping; },
    get conectado() { return ws?.readyState === 1 && !afuera; },
    // para las pruebas: corta como si se cayera la conexión
    cortar() { ws?.close(4000); },
  };
}
