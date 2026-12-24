// Láminas de los personajes para revisarlos con los ojos, y medida de cuánto cuestan. No es una prueba: no dice OK ni falla.
//   node tools/skins/laminas.mjs trajes|cara|torso|poses|medir salida.jpg [ids...]      (sin ids: los 38 trajes)
// Un id puede llevar mochila: vaquero+katana. ENERGIA=5: los trajes con brillo como con 5 eliminaciones. trajes: frente y espalda · cara: cuatro lados de cerca · torso: costados · poses: correr, apuntar, recargar, deslizarse,
// saltar y bailar (para ver si asoma algo por debajo de la ropa) · medir: llamadas de dibujo y triángulos de cada traje,
// de cerca y con el detalle por distancia (detalle.js) a 4, 12, 30 y 80 m. LADO=300 cambia el tamaño de cada cuadrito.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), PORT = 3950 + Math.floor(Math.random() * 40), S = +(process.env.LADO || 300);
// [ángulo (0 = de frente), distancia, alto de la cámara, alto al que mira, campo de visión]
const VISTAS = { trajes: [[20, 3.5, 1.3, 0.98, 33], [190, 3.5, 1.6, 0.98, 33]], cara: [[0, 1.25, 1.72, 1.71, 30], [38, 1.25, 1.75, 1.71, 30], [90, 1.25, 1.72, 1.71, 30], [155, 1.35, 1.85, 1.68, 32]],
  torso: [[25, 1.7, 1.4, 1.2, 34], [70, 1.7, 1.5, 1.25, 34], [200, 1.7, 1.5, 1.2, 34], [-60, 1.7, 2.0, 1.25, 34]] };
const [modo, salida, ...pedidos] = process.argv.slice(2);
if (!(modo in VISTAS) && modo !== 'poses' && modo !== 'medir') { console.log('uso: node tools/skins/laminas.mjs trajes|cara|torso|poses|medir salida.jpg [ids...]'); process.exit(1); }

const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-laminas-'));
const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: datos }, stdio: 'ignore' });
process.on('exit', () => { server.kill(); fs.rmSync(datos, { recursive: true, force: true }); });
await new Promise((r) => setTimeout(r, 900));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: S, height: S } });
p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('consola:', m.text()));
await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });             // el visor no dibuja solo: se dibuja cuando se pide
await p.route('**/visor.html', async (r) => { const q = await r.fetch(); await r.fulfill({ response: q, body: (await q.text()).replace('"imports": {', '"imports": { "meshoptimizer/": "/vendor/meshoptimizer/",') }); });
await p.goto(`http://localhost:${PORT}/visor.html`);
await p.waitForFunction(() => window.VISOR, null, { timeout: 60000, polling: 200 });
const r = await p.evaluate(async ({ S, modo, pedidos, V, energia }) => {
  const A = await import('/js/aspecto.js'), M = await import('/js/models.js'), K = await import('/js/skins.js'), R = await import('/js/rig.js'), v = window.VISOR, err = [], tabla = [];
  document.getElementById('panel').style.display = 'none'; v.scene.remove(v.pj); v.scene.fog = null; v.renderer.setPixelRatio(1); v.renderer.setSize(S, S);
  const ids = pedidos.length ? pedidos : K.SKINS.filter((s) => s.tipo === 'personaje').map((s) => s.id);
  let pj = null; const nuevo = (id, mano) => { if (pj) v.scene.remove(pj); const [personaje, mochila] = id.split('+'); pj = M.createCharacter('#e0453a', mochila ? { personaje, mochila } : { personaje }); v.scene.add(pj); if (energia) A.energizar(pj, energia); M.setHeld(pj, mano, '#4fa3ff'); };
  const paso = (n, dt, vel, apunta, x = {}) => { for (let i = 0; i < n; i++) M.animateCharacter(pj, 'ground', vel, dt, apunta, x); };
  const camara = (g, d, alto, mira, fov, asp = 1) => { const c = v.camera, a = g * Math.PI / 180; c.fov = fov; c.aspect = asp; c.updateProjectionMatrix(); c.position.set(Math.sin(a) * d, alto, -Math.cos(a) * d); c.lookAt(0, mira, 0); c.updateMatrixWorld(true); };
  if (modo === 'medir') {
    const D = await import('/js/detalle.js'), { ASSETS } = await import('/js/assets.js'); await D.preparado;
    await D.precalcularDeAPoco(['personaje', 'cuerpos', 'ropa', 'skins', 'cabezas', 'accesorios'].map((n) => ASSETS[n]).filter(Boolean)); v.renderer.setSize(1280, 720);
    const cuenta = () => { let c = 0, t = 0; pj.traverseVisible((m) => { if (m.isMesh) { c += Array.isArray(m.material) ? m.geometry.groups.length : 1; t += Math.min(m.geometry.index?.count ?? m.geometry.attributes.position.count, m.geometry.drawRange.count) / 3; } }); return [c, Math.round(t)]; };
    for (const id of ids) { nuevo(id, null); paso(2, 0.05, 0, false); pj.updateMatrixWorld(true); const f = [id, ...cuenta()]; for (const d of [4, 12, 30, 80]) { camara(20, d, 1.6, 1, 70, 16 / 9); D.actualizarDetalle(v.camera, v.renderer, [pj]); f.push(cuenta()[1]); } tabla.push(f); }
    return { tabla, err };
  }
  const cols = modo === 'poses' ? 9 : V.length * Math.max(1, Math.floor(8 / V.length)), n = ids.length * (modo === 'poses' ? 9 : V.length);
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cols * S; cv.height = Math.ceil(n / cols) * S; let k = 0;
  const foto = (txt) => { pj.updateMatrixWorld(true); v.renderer.render(v.scene, v.camera); const x = k % cols * S, y = Math.floor(k / cols) * S; g.drawImage(v.renderer.domElement, x, y, S, S); if (txt) { g.font = 'bold 15px sans-serif'; g.lineWidth = 3; g.strokeText(txt, x + 6, y + 18); g.fillStyle = '#fff'; g.fillText(txt, x + 6, y + 18); } k++; };
  for (const id of ids) {
    const k0 = k, nom = K.SKIN[id.split('+').pop()]?.nombre || id;
    try {
      if (modo !== 'poses') { nuevo(id, null); paso(8, 0.1, 0, false); V.forEach((q, i) => { camara(...q); foto(i ? '' : nom); }); continue; }
      const F = (ang, mira = 0.95) => { camara(ang, 3.5, 1.3, mira, 34); foto(k === k0 ? nom : ''); }, corre = { vx: 0, vz: 8.6 };
      nuevo(id, null); paso(20, 0.05, 8.6, false, corre); F(60); paso(2, 0.055, 8.6, false, corre); F(150); paso(2, 0.05, 8.6, false, corre); F(20);
      nuevo(id, 'rifle'); paso(12, 0.1, 0, true, { pitch: 0.35 }); F(35); R.rigAction(pj, 'reload', 2); paso(8, 0.1, 0, false); F(-35);
      nuevo(id, 'rifle'); paso(12, 0.08, 8, false, { desliz: true, vz: 8 }); F(65, 0.6);
      nuevo(id, null); paso(8, 0.08, 5, false, { air: true, vy: 5, vz: 5 }); F(50);
      nuevo(id, null); const B = Object.keys(pj.userData.acts).filter((x) => x.startsWith('Baile')), dance = B[2 % B.length]; paso(14, 0.1, 0, false, { dance }); F(20); paso(9, 0.1, 0, false, { dance }); F(200);
    } catch (e) { err.push(`${id}: ${e.stack.slice(0, 300)}`); }
  }
  return { foto: cv.toDataURL('image/jpeg', 0.88), err };
}, { S, modo, pedidos, V: VISTAS[modo], energia: +(process.env.ENERGIA || 0) });
await b.close();
r.err.forEach((e) => console.log('ERROR', e));
if (r.tabla) {
  const txt = ['traje llamadas triángulos 4m 12m 30m 80m', ...r.tabla.map((f) => f.join(' '))], m = (k) => { const x = r.tabla.map((f) => f[k]).sort((a, c) => a - c); return `${x[0]}/${x[x.length >> 1]}/${x[x.length - 1]}`; };
  txt.push(`mínimo/mediana/máximo ${[1, 2, 3, 4, 5, 6].map(m).join('  ')}`); console.log(txt.join('\n'));
} else { fs.mkdirSync(path.dirname(path.resolve(salida)), { recursive: true }); fs.writeFileSync(salida, Buffer.from(r.foto.split(',')[1], 'base64')); console.log(salida); }
process.exit(0);
