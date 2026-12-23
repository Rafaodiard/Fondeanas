// Movimiento parejo de los demás jugadores aunque la conexión salte. Sin Three.js: lo usan main.js y las pruebas.
// Cada estado trae `c`, el reloj (ms) del que lo mandó. El que mira dibuja a los demás un poquito en el pasado, siguiendo
// ese reloj: así las posiciones se recorren al ritmo en que pasaron y no al ritmo en que llegaron los paquetes.

export const RED = {
  MIN: 70, MAX: 320,     // ms de retraso: con una conexión pareja queda cerca del mínimo; si salta, sube solo
  MARGEN: 1.25,          // cuántos intervalos entre estados se guardan de colchón
  ADIVINA: 130,          // ms que sigue de largo con la última velocidad si no llega nada
  SALTO: 95,             // m/s: más rápido que esto no se recorre, aparece ahí (teletransporte)
  GUARDA: 24,            // estados guardados
};
const vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Los últimos estados de un jugador. agregar(c, llegada, m) · ver(t, sale) → estado `m` que toca mostrar, o null. */
export function crearPista() {
  let l = [], base = null, tarde = 0, cada = 66, corrido = null, tPrev = null, ultC = -Infinity;

  function reiniciar() { l = []; base = null; tarde = 0; cada = 66; corrido = null; tPrev = null; ultC = -Infinity; }

  // c: reloj del que manda; llegada: reloj propio. m: { p: [x, y, z], r, i, … }
  function agregar(c, llegada, m) {
    if (!Number.isFinite(c)) c = llegada;
    // el reloj del otro arrancó de nuevo (recargó la página) o estuvo mucho sin mandar: se empieza de cero
    if (c < ultC - 3000 || (l.length && c - ultC > 1500)) reiniciar();
    if (c <= ultC) return;
    // cada cuánto llegan, mirando solo cuando se mueve (quieto, el servidor manda dos por segundo)
    const u = l.at(-1)?.m.p;
    if (u && (u[0] !== m.p[0] || u[1] !== m.p[1] || u[2] !== m.p[2])) cada += (Math.min(250, c - ultC) - cada) * 0.1;
    ultC = c;
    // base = la llegada más rápida vista (sube de a poco por si los relojes se corren); tarde = cuánto se atrasan las otras
    const d = llegada - c;
    base = base === null ? d : Math.min(d, base + 0.15);
    const t = d - base;
    tarde = t > tarde ? t : tarde + (t - tarde) * 0.02;
    l.push({ c, m });
    if (l.length > RED.GUARDA) l.shift();
  }

  function ver(ahora, sale) {
    if (!l.length) return null;
    const dt = tPrev === null ? 0 : Math.max(0, ahora - tPrev);
    tPrev = ahora;
    // corrido = diferencia entre los relojes más el retraso. Cambia de a poco (se nota menos que un tirón): el tiempo del
    // otro va a lo sumo un 10 % más lento o más rápido
    const quiere = base + Math.max(RED.MIN, Math.min(RED.MAX, cada * RED.MARGEN + tarde)), paso = dt * 0.1;
    corrido = corrido === null || Math.abs(quiere - corrido) > 1000 ? quiere : corrido + Math.max(-paso, Math.min(paso, quiere - corrido));
    const t = ahora - corrido;
    while (l.length > 2 && l[1].c <= t) l.shift();
    const a = l[0], b = l[1];
    if (!b || t <= a.c) { poner(sale, a.m.p, a.m); return a.m; }
    const seg = (b.c - a.c) / 1000, pa = a.m.p, pb = b.m.p;
    if (Math.hypot(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]) / seg > RED.SALTO) { const m = t >= b.c ? b.m : a.m; poner(sale, m.p, m); return m; }
    // pasado el último estado sigue de largo un momento (sin hundirse: la altura no se adivina)
    const k = (Math.min(t, b.c + RED.ADIVINA) - a.c) / (b.c - a.c), ky = Math.min(1, k), m = t >= b.c ? b.m : a.m;
    sale.x = pa[0] + (pb[0] - pa[0]) * k; sale.y = pa[1] + (pb[1] - pa[1]) * ky; sale.z = pa[2] + (pb[2] - pa[2]) * k;
    sale.r = a.m.r + vuelta(b.m.r - a.m.r) * ky;
    sale.i = (a.m.i || 0) + ((b.m.i || 0) - (a.m.i || 0)) * ky;
    return m;
  }
  function poner(s, p, m) { s.x = p[0]; s.y = p[1]; s.z = p[2]; s.r = m.r; s.i = m.i || 0; }

  return { agregar, ver, reiniciar, get retraso() { return corrido === null ? 0 : corrido - base; }, get hay() { return l.length > 0; } };
}
