// Controles: teclado, joystick y pantalla táctil, todo junto en { acel, freno, dir, salto, usar, mira }.
//   Teclado   flechas o WASD · espacio: saltar y derrapar · E, X, Shift o Enter: usar el poder · C o Q: mirar atrás
//   Joystick  A o RT acelerar · B o LT frenar · RB o X derrapar · LB o Y poder · stick o cruceta doblar
const T = { ArrowUp: 'acel', KeyW: 'acel', ArrowDown: 'freno', KeyS: 'freno', ArrowLeft: 'izq', KeyA: 'izq', ArrowRight: 'der', KeyD: 'der', Space: 'salto', KeyE: 'usar', KeyX: 'usar', ShiftLeft: 'usar', ShiftRight: 'usar', Enter: 'usar', KeyC: 'mira', KeyQ: 'mira' };
export const esTactil = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

export class Entrada {
  constructor() {
    this.e = { acel: 0, freno: 0, dir: 0, salto: false, mira: false }; this.t = {}; this.toque = {}; this.activa = false; this.usos = 0; this.usoAntes = false; this.modo = 'teclado';
    this.al = null; // al('pausa')
    addEventListener('keydown', (ev) => {
      if (!this.activa || ev.ctrlKey || ev.metaKey || ev.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName)) return;
      if (ev.code === 'Escape' || ev.code === 'KeyP') { if (!ev.repeat) this.al?.('pausa'); return; }
      const c = T[ev.code]; if (!c) return;
      ev.preventDefault(); this.modo = 'teclado';
      if (c === 'usar' && !this.t.usar) this.usos++;
      this.t[c] = true;
    });
    addEventListener('keyup', (ev) => { const c = T[ev.code]; if (c) this.t[c] = false; });
    addEventListener('blur', () => { this.t = {}; this.toque = {}; });
  }
  /** Botones táctiles: elementos con data-toque="izq|der|salto|freno|usar". */
  tactil(raiz) {
    const quien = new Map();
    const marcar = (id, el) => { const antes = quien.get(id); if (antes === el) return; if (antes) { this.toque[antes.dataset.toque] = false; antes.classList.remove('apretado'); } if (el) { quien.set(id, el); this.toque[el.dataset.toque] = true; el.classList.add('apretado'); if (el.dataset.toque === 'usar') this.usos++; } else quien.delete(id); };
    raiz.addEventListener('pointerdown', (ev) => { const el = ev.target.closest('[data-toque]'); if (!el) return; ev.preventDefault(); el.releasePointerCapture?.(ev.pointerId); this.modo = 'tactil'; marcar(ev.pointerId, el); });
    // se puede deslizar el dedo de izquierda a derecha sin levantarlo
    raiz.addEventListener('pointermove', (ev) => { if (!quien.has(ev.pointerId)) return; const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-toque]'); if (el) marcar(ev.pointerId, el); });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (ev) => { if (quien.has(ev.pointerId)) marcar(ev.pointerId, null); });
    raiz.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }
  /** Se llama una vez por cuadro. */
  leer() {
    const { e, t, toque } = this;
    let dir = (t.der ? 1 : 0) - (t.izq ? 1 : 0), acel = t.acel ? 1 : 0, freno = t.freno ? 1 : 0, salto = !!t.salto, mira = !!t.mira;
    if (this.modo === 'tactil') { dir = dir || (toque.der ? 1 : 0) - (toque.izq ? 1 : 0); freno = freno || (toque.freno ? 1 : 0); salto ||= !!toque.salto; acel = acel || (toque.freno ? 0 : 1); }
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p && p.connected && p.buttons.length > 8) : null;
    if (g) {
      const b = (i) => !!g.buttons[i]?.pressed, v = (i) => g.buttons[i]?.value || 0, x = Math.abs(g.axes[0]) > 0.16 ? Math.sign(g.axes[0]) * (Math.abs(g.axes[0]) - 0.16) / 0.84 : 0;
      const d = x || (b(15) ? 1 : 0) - (b(14) ? 1 : 0), a = Math.max(b(0) ? 1 : 0, v(7)), f = Math.max(b(1) ? 1 : 0, v(6)), usa = b(3) || b(4);
      if (d || a || f || usa) this.modo = 'joystick';
      dir = dir || d; acel = Math.max(acel, a); freno = Math.max(freno, f); salto ||= b(5) || b(2); mira ||= b(10) || (g.axes[3] || 0) > 0.7;
      if (usa && !this.usoAntes && this.activa) this.usos++; this.usoAntes = usa;
      if (b(9) && !this.pausaAntes && this.activa) this.al?.('pausa'); this.pausaAntes = b(9);
      this.vibrador = g.vibrationActuator;
    }
    e.dir = dir; e.acel = acel; e.freno = freno; e.salto = salto; e.mira = mira;
    return e;
  }
  /** ¿Pidió usar el poder desde la última vez? */
  uso() { const n = this.usos; this.usos = 0; return n > 0; }
  vibrar(ms, fuerza = 0.6) { if (this.modo === 'joystick') this.vibrador?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: fuerza, weakMagnitude: fuerza * 0.7 }).catch(() => {}); else if (this.modo === 'tactil') navigator.vibrate?.(ms * 0.4); }
}
