// Vuelca los trajes ya vestidos (cuerpo con las piezas que se ven + prendas), en reposo y en metros, para modelar los accesorios
// encima de lo que de verdad hay abajo (accesorios.py los usa para apoyar correas, cinturones y sombreros).
//   node tools/blender/accesorios_maniqui.mjs salida.json [ids...]        (sin ids: los 38 trajes)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), PORT = 3900 + Math.floor(Math.random() * 40), [salida, ...pedidos] = process.argv.slice(2);
if (!salida) { console.log('uso: node tools/blender/accesorios_maniqui.mjs salida.json [ids...]'); process.exit(1); }
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-maniqui-'));
const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: datos }, stdio: 'ignore' });
process.on('exit', () => { server.kill(); fs.rmSync(datos, { recursive: true, force: true }); });
await new Promise((r) => setTimeout(r, 900));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 64, height: 64 } });
p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
await p.route('**/visor.html', async (r) => { const q = await r.fetch(); await r.fulfill({ response: q, body: (await q.text()).replace('"imports": {', '"imports": { "meshoptimizer/": "/vendor/meshoptimizer/",') }); });
await p.goto(`http://localhost:${PORT}/visor.html`);
await p.waitForFunction(() => window.VISOR, null, { timeout: 60000, polling: 200 });
const r = await p.evaluate(async (pedidos) => {
  const THREE = await import('three'), M = await import('/js/models.js'), K = await import('/js/skins.js'), P = await import('/js/piezas.js'), { ASSETS } = await import('/js/assets.js'), A = await import('/js/aspecto.js');
  const ids = pedidos.length ? pedidos : K.SKINS.filter((s) => s.tipo === 'personaje').map((s) => s.id), out = { piezas: P.PIEZAS, huesos: {}, trajes: {} }, v = new THREE.Vector3();
  ASSETS.personaje.updateMatrixWorld(true);
  ASSETS.personaje.traverse((o) => { if (o.isBone) { v.setFromMatrixPosition(o.matrixWorld); out.huesos[o.name] = v.toArray(); } });
  for (const id of ids) {
    const pj = M.createCharacter('#e0453a', { personaje: id }), mallas = [], ar = A.armadoDe(K.SKIN[id].look);
    pj.traverse((o) => {
      if (!o.isSkinnedMesh || o.parent?.type === 'Bone' || !ASSETS.personaje.getObjectByName(o.skeleton.bones[0].name)) return;
      const m = new THREE.Matrix4().multiplyMatrices(ASSETS.personaje.getObjectByName(o.skeleton.bones[0].name).matrixWorld, o.skeleton.boneInverses[0]);
      const g = o.geometry, n = g.attributes.position.count, usa = new Int32Array(n).fill(-1), pos = [], pz = [], idx = [];
      for (const i of g.index.array) { if (usa[i] < 0) { usa[i] = pz.length; v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m); pos.push(+v.x.toFixed(5), +v.y.toFixed(5), +v.z.toFixed(5)); pz.push(Math.round(g.attributes._pieza?.getX(i) ?? -1)); } idx.push(usa[i]); }
      mallas.push({ nombre: o.name, pos, pz, idx });
    });
    out.trajes[id] = { cual: ar.cual, medidas: ar.medidas, mallas };
  }
  return JSON.stringify(out);
}, pedidos);
await b.close();
fs.writeFileSync(salida, r); console.log(salida, (r.length / 1e6).toFixed(1), 'MB');
process.exit(0);
