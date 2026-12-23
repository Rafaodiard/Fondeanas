// Láminas de las animaciones para revisarlas con los ojos: una fila por acción, el tiempo de izquierda a derecha.
//   node tools/animaciones/laminas.mjs salida.jpg [filas...]      (sin filas: todas; también el clip de un baile: Robot, Rockero…)
// LADO=220 tamaño de cada cuadrito · ANG=35 desde dónde se mira (0 = de frente, 180 = la espalda) · TRAJE=id · MOCHILA=id (las capas y colas se mueven: el
// personaje avanza de verdad y la cámara lo sigue)
// No es una prueba: no dice OK ni falla (para eso están pruebas.mjs y juego.mjs).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), PORT = 3900 + Math.floor(Math.random() * 40), S = +(process.env.LADO || 220);
// fila: [lo de la mano, velocidad, apunta, x, segundos entre cuadros, antes (qué se dispara), segundos de preparación]
const FILAS = {
  quieto: ['pico', 0, false, {}, 0.5], quietoArma: ['rifle', 0, false, {}, 0.5], caminar: ['pico', 1.6, false, {}, 0.12], trote: ['pico', 3.5, false, {}, 0.09], correr: ['pico', 7, false, {}, 0.08],
  correrArma: ['rifle', 7, false, {}, 0.08], sprint: ['pico', 9.5, false, {}, 0.066], sprintRifle: ['rifle', 9.5, false, {}, 0.066], sprintPistola: ['pistola', 9.5, false, {}, 0.066], sprintLanza: ['lanzacohetes', 9.5, false, {}, 0.066],
  agachado: ['pico', 0, false, { agachado: true }, 0.4], agachadoArma: ['rifle', 0, true, { agachado: true }, 0.4], agachadoCamina: ['rifle', 3.5, false, { agachado: true }, 0.07], lanza: ['lanzacohetes', 0, false, {}, 0.4], lanzaApunta: ['lanzacohetes', 0, true, {}, 0.4],
  salto: ['rifle', 5, false, 'salto', 0.085], trepar: ['pico', 0, false, 'trepar', 0.055, null, 0], nadar: ['pico', 4, false, { nada: true }, 0.13], flotar: ['pico', 0, false, { nada: true }, 0.25],
  derribado: ['pico', 0, false, { derribado: true }, 0.3], gatear: ['pico', 1.7, false, { derribado: true }, 0.08], reviviendo: ['pico', 0, false, { reviviendo: true }, 0.25],
  golpes: ['pico', 0, false, {}, 0.09, 'golpe'], golpeCorre: ['pico', 7, false, {}, 0.09, 'golpe'],
  sacarRifle: ['rifle', 0, false, {}, 0.05, 'saca'], sacarPistola: ['pistola', 0, false, {}, 0.035, 'saca'], sacarPico: ['pico', 0, false, {}, 0.045, 'saca'], sacarLanza: ['lanzacohetes', 0, false, {}, 0.08, 'saca'],
  frasco: ['frasco', 0, false, { usando: 'frasco' }, 0.25, null, 0], bidon: ['bidon', 0, false, { usando: 'bidon' }, 0.6, null, 0], venda: ['venda', 0, false, { usando: 'venda' }, 0.38, null, 0], botiquin: ['botiquin', 0, false, { usando: 'botiquin' }, 0.3, null, 0.3],
  plano: ['plano', 0, false, {}, 0.3], planoCorre: ['plano', 7, false, {}, 0.08], edita: ['plano', 0, false, { edita: true }, 0.2], coloca: ['plano', 0, false, {}, 0.035, 'colocar'],
  granada: ['granada', 0, false, { tirando: true }, 0.2], lanzar: ['granada', 0, false, {}, 0.07, 'lanzar'], cofre: ['pico', 0, false, { abreCofre: true }, 0.13], agarrar: ['rifle', 0, false, {}, 0.045, 'agarrar'],
  eliminado: ['rifle', 0, false, {}, 0.19, 'eliminado'], eliminadoAtras: ['rifle', 0, false, {}, 0.19, 'eliminadoAtras'], victoria: ['rifle', 0, false, { victoria: true }, 0.5], victoriaPico: ['pico', 0, false, { victoria: true }, 0.37],
  posa1: ['pico', 0, false, { pose: 'Posa1' }, 0.5], posa2: ['pico', 0, false, { pose: 'Posa2' }, 0.5], posa3: ['pico', 0, false, { pose: 'Posa3' }, 0.5], saludo: ['pico', 0, false, { pose: 'Saludo' }, 0.22, null, 0.05], espera1: ['pico', 0, false, {}, 0.31, 'espera1'], caida: ['pico', 0, false, 'caida', 0.2], paracaidas: ['pico', 0, false, 'paracaidas', 0.25], gira: ['pico', 0, false, 'gira', 0.12], frena: ['pico', 9.5, false, 'frena', 0.09],
  // arranca, frena, da la vuelta, gira parado, cae de alto (parado y corriendo)
  arranca: ['rifle', 7, false, 'arranca', 0.06, null, 0.4], frenaPico: ['pico', 7, false, 'frena', 0.06, null, 1], frenaRifle: ['rifle', 7, false, 'frena', 0.06, null, 1], vuelta: ['rifle', 7, false, 'vuelta', 0.06, null, 1], corte: ['rifle', 6.3, false, 'corte', 0.06, null, 1],
  // un tiro: tiroRifle, tiroEscopeta… (apuntando); levantar el arma; mirar arriba y abajo
  ...Object.fromEntries(['rifle', 'pistola', 'escopeta', 'francotirador', 'lanzacohetes', 'revolver', 'tactica', 'subfusil', 'rafaga'].map((a) => ['tiro' + a[0].toUpperCase() + a.slice(1), [a, 0, true, {}, 0.045, 'tiro']])),
  levanta: ['rifle', 0, false, 'levanta', 0.035], levantaPistola: ['pistola', 0, false, 'levanta', 0.035], mira: ['rifle', 0, true, 'mira', 0.2], miraPico: ['pico', 0, false, 'mira', 0.2], miraCadera: ['rifle', 0, false, 'mira', 0.2],
  giraParado: ['rifle', 0, false, 'gira', 0.09], caeAlto: ['pico', 0, false, 'cae', 0.09, null, 0.7], rueda: ['rifle', 7, false, 'cae', 0.08, null, 0.7], ruedaPico: ['pico', 7, false, 'cae', 0.08, null, 0.7], saltoIzq: ['rifle', 5, false, 'saltoIzq', 0.085],
  espera2: ['pico', 0, false, {}, 0.34, 'espera2'],
};
// Para mirar hacia dónde camina: hacia:GRADOS:VELOCIDAD[:mano[:ap|ag]] (0 adelante, 90 a la derecha), por ejemplo hacia:90:6.3:rifle:ap
// En un piso que no es plano: loma:sube|baja|costado|escalera:VELOCIDAD
const loma = (n) => { const [, f, v] = n.split(':'); return ['rifle', +v, false, { loma: f }, +v ? 0.5 / v : 0.3]; };
const hacia = (n) => { const [, g, v, mano = 'rifle', como] = n.split(':'), a = g * Math.PI / 180, x = { vx: v * Math.sin(a), vz: v * Math.cos(a), agachado: como === 'ag' }; return [mano, +v, como === 'ap', x, 0.55 / v]; };
const [salida, ...pedidas] = process.argv.slice(2);
if (!salida) { console.log('uso: node tools/animaciones/laminas.mjs salida.jpg [filas...]\nfilas:', Object.keys(FILAS).join(' ')); process.exit(1); }
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-laminas-'));
const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, PORT: String(PORT), SF_DATOS: datos }, stdio: 'ignore' });
process.on('exit', () => { server.kill(); fs.rmSync(datos, { recursive: true, force: true }); });
await new Promise((r) => setTimeout(r, 900));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: S, height: S } });
p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('consola:', m.text()));
await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });   // el visor no dibuja solo: se dibuja cuando se pide
await p.goto(`http://localhost:${PORT}/visor.html`);
await p.waitForFunction(() => window.VISOR, null, { timeout: 60000, polling: 200 });
const r = await p.evaluate(async ({ S, filas, ang, traje, mochila }) => {
  const T = await import('three'), M = await import('/js/models.js'), R = await import('/js/rig.js'), v = window.VISOR, N = 8, err = [];
  document.getElementById('panel').style.display = 'none'; v.scene.remove(v.pj); v.scene.fog = null; v.renderer.setPixelRatio(1); v.renderer.setSize(S, S);
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = N * S; cv.height = filas.length * S;
  const c = v.camera, a = ang * Math.PI / 180; c.fov = 36; c.aspect = 1; c.updateProjectionMatrix();
  filas.forEach(([nombre, [mano, vel, apunta, x0, cada, dispara, prep = 0.8]], f) => {
    try {
      const pj = M.createCharacter('#e0453a', traje || mochila ? { ...(traje && { personaje: traje }), ...(mochila && { mochila }) } : null); v.scene.add(pj);
      cada ||= pj.userData.acts[x0.dance].dur / N;                           // un baile: la vuelta entera
      const saca = dispara === 'saca';
      M.setHeld(pj, saca ? null : mano, '#4fa3ff');
      const F = { sube: (x, z) => -z * 0.45, baja: (x, z) => z * 0.45, costado: (x) => x * 0.45, escalera: (x, z) => Math.floor(-z / 0.32) * 0.2 }[x0.loma]; let piso = null;
      if (F) {
        const G = new T.BufferGeometry(), vs = [], h = 0.32, q = (a, b, c, d) => vs.push(...a, ...b, ...c, ...b, ...d, ...c), D = -60;
        for (let i = -14; i < 60; i++) { const z0 = -i * h, z1 = z0 - h, e = 1e-4, y = (x, z) => F(x, z) - D; q([-2, y(-2, z0 - e), z0], [2, y(2, z0 - e), z0], [-2, y(-2, z1 + e), z1], [2, y(2, z1 + e), z1]); q([-2, y(-2, z1 + e), z1], [2, y(2, z1 + e), z1], [-2, y(-2, z1 - e), z1], [2, y(2, z1 - e), z1]); }
        G.setAttribute('position', new T.Float32BufferAttribute(vs, 3)); G.computeVertexNormals(); piso = new T.Mesh(G, new T.MeshStandardMaterial({ color: '#b98f5e', side: 2, flatShading: true })); piso.receiveShadow = true; v.scene.add(piso);
      }
      const suelo = F && ((x, z) => F(x, z) + 60);
      const vxz = [x0.vx || 0, x0.vz ?? (x0 === 'arranca' ? 0 : vel)];
      let t = -prep, estado = x0 === 'caida' ? 'falling' : x0 === 'paracaidas' ? 'glider' : 'ground';
      const paso = (dt) => {
        const x = x0 === 'salto' ? { air: t > 0 && t < 0.68, vy: 8.5 - 25 * t } : x0 === 'trepar' ? { trepando: Math.min(1, Math.max(0.001, t / 0.4)), trepaAlto: 1.2 } : typeof x0 === 'string' ? {} : { ...x0 };
        // la velocidad llega a la que se pide como en movimiento.js (14/s)
        const quiere = x0 === 'frena' && t > 0 || x0 === 'arranca' && t < 0 ? [0, 0] : x0 === 'vuelta' && t > 0 ? [0, -vel * 0.8] : x0 === 'corte' ? [t > 0 ? -vel : vel, 0] : [x.vx || 0, x.vz ?? vel];
        const ka = typeof x0 === 'string' ? 1 - Math.exp(-14 * dt) : 1; vxz[0] += (quiere[0] - vxz[0]) * ka; vxz[1] += (quiere[1] - vxz[1]) * ka;
        const va = Math.hypot(...vxz);
        pj.position.z -= vxz[1] * dt; pj.position.x += vxz[0] * dt;
        if (F) { const g = suelo(pj.position.x, pj.position.z); pj.position.y = x0.loma === 'escalera' && pj.position.y ? pj.position.y + (g - pj.position.y) * (1 - Math.exp(-14 * dt)) : g; x.suelo = suelo; }
        if (x0 === 'cae') { x.air = t < 0; x.vy = -18 - 25 * Math.min(0, t); pj.position.y = t < 0 ? -18 * t + 12.5 * t * t * -1 : 0; if (t < -0.6) pj.position.y = 6.3; }
        if (x0 === 'saltoIzq') { x.air = t > 0 && t < 0.68; x.vy = 8.5 - 25 * t; if (t < 0 && t > -0.05) pj.userData.phase = 0.6; }
        if (x0 === 'caida') pj.position.y -= 35 * dt; else if (x0 === 'paracaidas') { pj.position.y -= 6 * dt; pj.position.z -= 12 * dt; } else if (x0 === 'gira') pj.rotation.y += 5 * dt;
        if (x0 === 'mira') x.pitch = -1.1 + 2.2 * Math.max(0, t) / 1.4;
        M.animateCharacter(pj, estado, va, dt, apunta || (x0 === 'levanta' && t > 0), { vx: vxz[0], vz: vxz[1], ...x }); t += dt;
      };
      for (let k = 0; k < Math.round(prep / 0.04); k++) paso(0.04);
      if (saca) M.setHeld(pj, mano, '#4fa3ff');
      else if (dispara === 'golpe') pj.userData.swing = 1;
      else if (dispara === 'tiro') { pj.userData.recoil = 1; M.weaponShot(pj, mano, apunta); }
      else if (dispara?.startsWith('eliminado')) { R.rigEliminar(pj, 0, dispara === 'eliminado' ? -1 : 1); estado = 'eliminado'; }
      else if (dispara?.startsWith('espera')) { const u = pj.userData; u.quietoT = u.prox = 1; u.gesto = dispara === 'espera1' ? 'Fidget1' : 'Fidget2'; }
      else if (dispara) M.weaponAction(pj, dispara);
      let otro = 0;
      for (let i = 0; i < N; i++) {
                if (dispara === 'golpe' && t - otro >= 0.5) { otro = t; pj.userData.swing = 1; }
        if (i) for (let k = 0; k < 6; k++) paso(cada / 6); else paso(0.002);
        const P = pj.position; c.position.set(P.x + Math.sin(a) * 4.3, P.y + 1.5, P.z - Math.cos(a) * 4.3); c.lookAt(P.x, P.y + 1, P.z);
        v.renderer.info.render.frame++;                                   // los huesos al día aunque la sombra no lo haya tocado (calidad.js)
        v.renderer.render(v.scene, c); g.drawImage(v.renderer.domElement, i * S, f * S, S, S);
      }
      g.font = 'bold 15px sans-serif'; g.lineWidth = 3; g.strokeText(nombre, 6, f * S + 18); g.fillStyle = '#fff'; g.fillText(nombre, 6, f * S + 18);
      v.scene.remove(pj); if (piso) v.scene.remove(piso);
    } catch (e) { err.push(`${nombre}: ${e.stack.slice(0, 300)}`); }
  });
  return { foto: cv.toDataURL('image/jpeg', 0.88), err };
}, { S, filas: (pedidas.length ? pedidas : Object.keys(FILAS)).map((n) => [n, FILAS[n] || (n.startsWith('hacia:') && hacia(n)) || (n.startsWith('loma:') && loma(n)) || ['', 0, false, { dance: n }, 0, null, 0]]), ang: +(process.env.ANG || 35), traje: process.env.TRAJE || null, mochila: process.env.MOCHILA || null });
await b.close();
r.err.forEach((e) => console.log('ERROR', e));
fs.mkdirSync(path.dirname(path.resolve(salida)), { recursive: true }); fs.writeFileSync(salida, Buffer.from(r.foto.split(',')[1], 'base64')); console.log(salida);
process.exit(0);
