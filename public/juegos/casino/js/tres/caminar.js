// Caminar y mirar en primera persona: teclado y mouse, dedo en el celular. También el modo sentado, con la cámara fija en una
// mesa y el puntero libre para tocar el paño y los botones.
import * as THREE from 'three';

const ALTO = 1.62, RADIO = 0.28, PASO = 0.36;
export function crearCaminar({ canvas, camara, opciones, alTocar, alUsar, alLevantar, alMover, alChat, activa }) {
  const teclas = new Set(), q = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, vel: 0, piso: 0, modo: 'camina', tactil: false, tomado: false, lugar: null, trabado: null };
  const puntero = new THREE.Vector2(0, 0), ojo = new THREE.Vector3(), mira = new THREE.Vector3(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler(0, 0, 0, 'YXZ');
  let paso = 0, pasoAntes = 0, mezcla = 0, asiento = null, volviendo = 0, jx = 0, jz = 0, dedoMira = null, dedoMueve = null, inicio = null, visto = { x: 0, y: 0 };
  let fovAntes = 60, hunde = 0, hundido = 0, tomadoEn = 0, sacude = 0; const base = () => (camara.aspect < 1 ? 88 : 74), lente = (f) => { if (Math.abs(f - camara.fov) > 0.05) { camara.fov = f; camara.updateProjectionMatrix(); } };
  const escribe = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '');
  const MUEVEN = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 };

  addEventListener('keydown', (ev) => {
    if (escribe() || !activa() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (MUEVEN[ev.code] || ev.code === 'Space') ev.preventDefault();
    if (ev.repeat) return;
    if (ev.code === 'KeyT') { ev.preventDefault(); return alChat(); }
    if (q.modo === 'sentado' && MUEVEN[ev.code]) { if (alLevantar() !== false) tomar(); }
    teclas.add(ev.code);
    if (ev.code === 'KeyE' || ev.code === 'Enter' || ev.code === 'Space') { ev.preventDefault(); alUsar(ev.code); } else alUsar(ev.code, true);
  });
  addEventListener('keyup', (ev) => teclas.delete(ev.code));
  addEventListener('blur', () => teclas.clear());

  const tomar = () => { if (q.tactil || document.pointerLockElement === canvas) return; try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* sin mouse tomado se gira arrastrando */ } };
  const soltarMouse = () => { if (document.pointerLockElement) document.exitPointerLock(); };
  const enNdc = (ev) => { const r = canvas.getBoundingClientRect(); puntero.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); };
  function girar(dx, dy) { const k = 0.0022 * opciones.sensibilidad; q.yaw -= dx * k; q.pitch = Math.max(-1.35, Math.min(1.35, q.pitch - dy * k * (opciones.invertir ? -1 : 1))); }

  canvas.addEventListener('pointerdown', (ev) => {
    if (!activa()) return;
    document.activeElement?.blur?.();
    if (ev.pointerType === 'touch' && !q.tactil) { q.tactil = true; document.body.classList.add('tactil'); }
    if (ev.pointerType === 'touch' && q.modo === 'camina' && ev.clientX < innerWidth * 0.42 && ev.clientY > innerHeight * 0.35 && dedoMueve === null) {
      dedoMueve = ev.pointerId; inicio = { x: ev.clientX, y: ev.clientY, t: performance.now(), mueve: true }; canvas.setPointerCapture(ev.pointerId); palanca(ev.clientX, ev.clientY); return;
    }
    if (document.pointerLockElement === canvas) { puntero.set(0, 0); alTocar(ev.button); return; }
    enNdc(ev);
    dedoMira = ev.pointerId; visto = { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, t: performance.now() };
    canvas.setPointerCapture(ev.pointerId);
    if (q.modo === 'camina' && ev.pointerType !== 'touch') tomar();
    if (q.modo === 'sentado' && ev.pointerType !== 'touch') { alTocar(ev.button); dedoMira = null; }
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (!activa()) return;
    if (document.pointerLockElement === canvas) { if (performance.now() - tomadoEn > 90 && Math.hypot(ev.movementX, ev.movementY) < 420) girar(ev.movementX, ev.movementY); return; } // recién tomado, el navegador a veces manda un salto
    if (ev.pointerId === dedoMueve) { const l = Math.min(1, Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y) / 46), a = Math.atan2(ev.clientY - inicio.y, ev.clientX - inicio.x); jx = Math.cos(a) * l; jz = -Math.sin(a) * l; bola?.style.setProperty('transform', `translate(${jx * 34}px,${-jz * 34}px)`); return; }
    if (ev.pointerId === dedoMira && q.modo === 'camina') { girar((ev.clientX - visto.x) * 2.1, (ev.clientY - visto.y) * 2.1); visto.x = ev.clientX; visto.y = ev.clientY; }
    enNdc(ev);
  });
  const alza = (ev) => {
    if (ev.pointerId === dedoMueve) { dedoMueve = null; jx = jz = 0; if (caja) caja.hidden = true; return; }
    if (ev.pointerId !== dedoMira) return;
    dedoMira = null;
    // un toque corto y quieto es tocar lo que hay ahí
    if (ev.type === 'pointerup' && performance.now() - visto.t < 450 && Math.hypot(ev.clientX - visto.x0, ev.clientY - visto.y0) < 14) { enNdc(ev); alTocar(0); }
  };
  canvas.addEventListener('pointerup', alza); canvas.addEventListener('pointercancel', alza);
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  document.addEventListener('pointerlockchange', () => { q.tomado = document.pointerLockElement === canvas; document.body.classList.toggle('tomado', q.tomado); if (q.tomado) { puntero.set(0, 0); tomadoEn = performance.now(); } });
  const caja = document.getElementById('palanca'), bola = caja?.firstElementChild;
  function palanca(x, y) { if (!caja) return; caja.hidden = false; caja.style.left = `${x}px`; caja.style.top = `${y}px`; bola.style.transform = ''; }
  if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) { q.tactil = true; document.body.classList.add('tactil'); }

  // ---------- choques ----------
  function empujar(x, z) {
    const L = q.lugar;
    for (let v = 0; v < 2; v++) for (const c of q.puerta ? [...L.choques, L.choques.puerta] : L.choques) {
      if (c.length === 3) { const dx = x - c[0], dz = z - c[1], r = c[2] + RADIO, d2 = dx * dx + dz * dz; if (d2 < r * r) { const d = Math.sqrt(d2) || 0.001; x = c[0] + dx / d * r; z = c[1] + dz / d * r; } } else {
        const cx = Math.max(c[0], Math.min(c[2], x)), cz = Math.max(c[1], Math.min(c[3], z)); let dx = x - cx, dz = z - cz; const d2 = dx * dx + dz * dz;
        if (d2 >= RADIO * RADIO) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); x = cx + dx / d * RADIO; z = cz + dz / d * RADIO; } else { // adentro: sale por el lado más cercano
          const s = [x - c[0], c[2] - x, z - c[1], c[3] - z], m = s.indexOf(Math.min(...s)); if (m === 0) x = c[0] - RADIO; else if (m === 1) x = c[2] + RADIO; else if (m === 2) z = c[1] - RADIO; else z = c[3] + RADIO; dx = dz = 0;
        }
      }
    }
    return [x, z];
  }
  const suelo = (x, z) => { let y = 0; for (const a of q.lugar.alturas) if (x > a[0] - 0.05 && x < a[2] + 0.05 && z > a[1] - 0.05 && z < a[3] + 0.05) y = Math.max(y, typeof a[4] === 'function' ? a[4](x, z) : a[4]); return y; };

  Object.assign(q, {
    puntero, tomar, soltarMouse,
    /** Un sacudón de cámara, y hundirse hasta `m` metros por un rato. */
    golpe(f = 1) { sacude = f; }, hundirse(m, dura = 1.3) { hunde = m; hundido = dura; },
    /** Aparecer en un lugar. */
    poner(lugar, { x, z, giro }) { q.lugar = lugar; q.x = x; q.z = z; q.yaw = giro; q.pitch = 0; q.vx = q.vz = 0; q.y = q.piso = suelo(x, z); q.modo = 'camina'; mezcla = 0; asiento = null; q.trabado = null; },
    /** Sentarse: la cámara va a `ojo` mirando a `mira` (en el mundo). */
    sentar(o, m, fov = 0) { P0.copy(camara.position); Q0.copy(camara.quaternion); P1.copy(o); M.lookAt(o, m, UP); Q1.setFromRotationMatrix(M); asiento = { fov }; q.modo = 'sentado'; mezcla = 0; volviendo = 0; soltarMouse(); puntero.set(0, -0.2); teclas.clear(); },
    parar() { if (q.modo !== 'sentado') return; E.setFromQuaternion(camara.quaternion); q.yaw = E.y; q.pitch = E.x * 0.6; P0.copy(camara.position); Q0.copy(camara.quaternion); volviendo = 1; fovAntes = asiento.fov; q.modo = 'camina'; asiento = null; },
    suelo,
    cuadro(dt) {
      let mx = 0, mz = 0;
      if (activa() && q.modo === 'camina') {
        const t = (...l) => (l.some((k) => teclas.has(k)) ? 1 : 0);
        mx = t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft') + jx; mz = t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown') + jz;
        const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
      }
      const rapido = teclas.has('ShiftLeft') || teclas.has('ShiftRight') || Math.hypot(jx, jz) > 0.93 ? 5.6 : 3.3, s = Math.sin(q.yaw), c = Math.cos(q.yaw);
      const ax = (mx * c - mz * s) * rapido, az = (-mx * s - mz * c) * rapido, k = Math.min(1, dt * 11);
      q.vx += (ax - q.vx) * k; q.vz += (az - q.vz) * k;
      q.vel = Math.hypot(q.vx, q.vz);
      if (q.lugar && q.modo === 'camina' && q.vel > 0.01) {
        const n = Math.max(1, Math.ceil(q.vel * dt / 0.12)); // de a pasitos, para no atravesar nada si los cuadros son lentos
        for (let i = 0; i < n; i++) {
          let [x, z] = empujar(q.x + q.vx * dt / n, q.z + q.vz * dt / n);
          if (suelo(x, z) - q.piso > PASO) { if (suelo(x, q.z) - q.piso <= PASO) z = q.z; else if (suelo(q.x, z) - q.piso <= PASO) x = q.x; else { x = q.x; z = q.z; } }
          if (q.trabado) [x, z] = q.trabado(x, z, q.x, q.z);
          q.x = x; q.z = z; q.piso = suelo(x, z);
        }
        paso += q.vel * dt;
        if (Math.floor(paso / 1.55) !== pasoAntes) { pasoAntes = Math.floor(paso / 1.55); alMover?.(); }
      }
      if (q.lugar) q.piso = suelo(q.x, q.z);
      if (hundido > 0) { hundido -= dt; if (hundido <= 0) hunde = 0; }
      q.y += (q.piso - hunde - q.y) * Math.min(1, dt * (hunde ? 7 : 14));
      // cámara
      const balanceo = Math.min(1, q.vel / 3.3) * (opciones.balanceo === false ? 0 : 1), b = Math.sin(paso * 4.05) * 0.028 * balanceo;
      ojo.set(q.x + c * Math.sin(paso * 2.02) * 0.014 * balanceo, q.y + ALTO + b, q.z - s * Math.sin(paso * 2.02) * 0.014 * balanceo);
      if (asiento) {
        mezcla = Math.min(1, mezcla + dt / 0.45); const e = mezcla * mezcla * (3 - 2 * mezcla);
        camara.position.lerpVectors(P0, P1, e); camara.quaternion.slerpQuaternions(Q0, Q1, e); lente(base() + (asiento.fov - base()) * e);
        if (!q.tactil) { E.set(puntero.y * 0.035 * e, -puntero.x * 0.05 * e, 0); mira.copy(puntero); camara.quaternion.multiply(q._q ||= new THREE.Quaternion()); q._q.setFromEuler(E); }
      } else {
        E.set(q.pitch, q.yaw, 0); camara.quaternion.setFromEuler(E); camara.position.copy(ojo); let f = base();
        if (volviendo > 0) { volviendo = Math.max(0, volviendo - dt / 0.35); const e = volviendo * volviendo * (3 - 2 * volviendo); camara.position.lerp(P0, e); camara.quaternion.slerp(Q0, e); f += (fovAntes - f) * e; } lente(f);
      }
      if (sacude > 0) { sacude = Math.max(0, sacude - dt * 2.2); const f = opciones.balanceo === false ? 0 : sacude * sacude * 0.05; camara.position.x += (Math.random() - 0.5) * f; camara.position.y += (Math.random() - 0.5) * f; camara.rotateZ((Math.random() - 0.5) * f * 0.8); }
      return b;
    },
  });
  return q;
}
