// Controles: teclado y mouse, joystick y pantalla táctil. Deja en `e` lo que quiere el jugador, siempre relativo a la cámara.
//   e.x, e.z   -1 a 1 (derecha, adelante)   e.aprieta: tiene apretado saltar
//   e.salta(), e.zambulle()  apretó recién (se consumen)   e.agarra: tiene apretado agarrar
export function crearEntrada({ canvas, opciones, alGirar, alGesto, alChat, alSalirMouse, activa }) {
  const teclas = new Set(), e = { x: 0, z: 0, aprieta: false, agarra: false, mouse: false, _s: 0, _z: 0, tactil: false };
  const escribe = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '');
  e.salta = () => { const v = e._s; e._s = 0; return !!v; }; e.zambulle = () => { const v = e._z; e._z = 0; return !!v; };
  addEventListener('keydown', (ev) => {
    if (escribe() || !activa() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const c = ev.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c)) ev.preventDefault();
    if (ev.repeat) return;
    if (c === 'Enter' || c === 'KeyT') { ev.preventDefault(); return alChat(); }
    teclas.add(c);
    if (c === 'Space') e._s = 1;
    if (c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyF') e._z = 1;
    if (/^Digit[1-8]$/.test(c)) alGesto(Number(c[5]) - 1);
  });
  addEventListener('keyup', (ev) => teclas.delete(ev.code));
  addEventListener('blur', () => { teclas.clear(); e.agarraM = false; });
  // mouse: con un clic queda tomado; si el navegador no deja, se gira arrastrando
  let arrastra = null;
  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'touch') { if (activa() && arrastra === null) { arrastra = ev.pointerId; e._px = ev.clientX; e._py = ev.clientY; canvas.setPointerCapture(ev.pointerId); } return; }
    if (!activa()) return;
    document.activeElement?.blur?.();
    if (document.pointerLockElement === canvas) { if (ev.button === 0) e._z = 1; if (ev.button === 2) e.agarraM = true; return; }
    const p = canvas.requestPointerLock?.(); p?.catch?.(() => {});
    arrastra = ev.pointerId; e._px = ev.clientX; e._py = ev.clientY;
  });
  addEventListener('pointerup', (ev) => { if (ev.button === 2) e.agarraM = false; if (ev.pointerId === arrastra) arrastra = null; });
  addEventListener('pointercancel', (ev) => { if (ev.pointerId === arrastra) arrastra = null; });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  addEventListener('pointermove', (ev) => {
    if (!activa()) return;
    const k = 0.0024 * opciones.sensibilidad, inv = opciones.invertir ? -1 : 1;
    if (document.pointerLockElement === canvas) return alGirar(ev.movementX * k, ev.movementY * k * inv);
    if (ev.pointerId === arrastra) { const t = ev.pointerType === 'touch' ? 2.2 : 1.4; alGirar((ev.clientX - e._px) * k * t, (ev.clientY - e._py) * k * t * inv); e._px = ev.clientX; e._py = ev.clientY; }
  });
  document.addEventListener('pointerlockchange', () => { e.mouse = document.pointerLockElement === canvas; if (!e.mouse) { e.agarraM = false; alSalirMouse?.(); } });

  // táctil
  const caja = document.getElementById('tactil'), pal = document.getElementById('palanca'), bola = pal.firstElementChild; let px = 0, pz = 0, idP = null;
  const mover = (ev) => { const r = pal.getBoundingClientRect(), R = r.width / 2; let x = (ev.clientX - r.left - R) / R, y = (ev.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } px = x; pz = -y; bola.style.transform = `translate(${x * R * 0.7}px, ${y * R * 0.7}px)`; };
  pal.addEventListener('pointerdown', (ev) => { idP = ev.pointerId; pal.setPointerCapture(idP); mover(ev); }); pal.addEventListener('pointermove', (ev) => { if (ev.pointerId === idP) mover(ev); });
  for (const t of ['pointerup', 'pointercancel']) pal.addEventListener(t, () => { idP = null; px = pz = 0; bola.style.transform = ''; });
  let tSalta = false, tAgarra = false;
  const boton = (id, si, no) => { const b = document.getElementById(id); b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); b.setPointerCapture(ev.pointerId); si(); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => no?.()); };
  boton('tSaltar', () => { e._s = 1; tSalta = true; }, () => { tSalta = false; }); boton('tZambullir', () => { e._z = 1; }); boton('tAgarrar', () => { tAgarra = true; }, () => { tAgarra = false; });
  const verTactil = (si) => { e.tactil = si; document.body.classList.toggle('tactil', si); };
  if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) verTactil(true);
  addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'touch' && !e.tactil) verTactil(true); }, true);
  addEventListener('keydown', () => { if (e.tactil && matchMedia('(any-pointer: fine)').matches) verTactil(false); }, true);

  // joystick
  const antes = {};
  function mandos(dt) {
    const g = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected && q.axes.length >= 2); if (!g) return [0, 0, false, false];
    const b = (i) => !!g.buttons[i]?.pressed, z = (v) => (Math.abs(v) < 0.18 ? 0 : v), nuevo = (i) => { const v = b(i), r = v && !antes[i]; antes[i] = v; return r; };
    if (nuevo(0)) e._s = 1; if (nuevo(2) || nuevo(1)) e._z = 1;
    if (activa()) alGirar(z(g.axes[2] || 0) * dt * 2.8 * opciones.sensibilidad, z(g.axes[3] || 0) * dt * 1.8 * opciones.sensibilidad * (opciones.invertir ? -1 : 1));
    return [z(g.axes[0]), -z(g.axes[1]), b(0), b(7) || b(5)];
  }
  /** Una vez por cuadro. */
  e.leer = (dt) => {
    const t = (...l) => l.some((k) => teclas.has(k)) ? 1 : 0, [gx, gz, gs, ga] = mandos(dt);
    if (!activa()) { e.x = e.z = 0; e.aprieta = e.agarra = false; e._s = e._z = 0; return; }
    let x = t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft') + px + gx, z = t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown') + pz + gz;
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    e.x = x; e.z = z; e.aprieta = teclas.has('Space') || tSalta || gs; e.agarra = teclas.has('KeyE') || !!e.agarraM || tAgarra || ga;
  };
  e.mostrarTactil = (si) => { caja.hidden = !(si && e.tactil); };
  return e;
}
/** Para los carteles de ayuda. */
export const AYUDA = [['W A S D', 'correr'], ['Espacio', 'saltar'], ['Shift o clic', 'zambullirse'], ['E o clic derecho', 'agarrar'], ['1 a 8', 'gestos'], ['Enter', 'chat']];
