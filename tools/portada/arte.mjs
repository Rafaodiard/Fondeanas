// Saca la imagen de la isla que se usa de fondo en la pantalla de carga y en el menú (public/portada/img/isla.jpg y
// isla-fondo.jpg), con el juego de verdad: arma el mundo, frena el juego y dibuja una sola vez desde donde se le diga.
//   node tools/portada/arte.mjs salida.png ancho alto '{"pos":[x,y,z],"mira":[x,y,z],"fov":50,"gente":[…],"bus":[x,y,z,giro]}'
// gente: [{ sk, x, z, giro, pose, arma, dy }], en metros desde la cámara: x a la derecha, z hacia adelante.
// Necesita Playwright (en la nube viene instalado). Con ESCENAS=archivo.json hace varias: [{ salida, ancho, alto, … }].
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
const [salida, ancho, alto, datos] = process.argv.slice(2);
const escenas = process.env.ESCENAS ? JSON.parse(fs.readFileSync(process.env.ESCENAS, 'utf8')) : [{ salida, ancho: +ancho, alto: +alto, ...JSON.parse(datos) }];

const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-arte-'));
const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: carpeta }, stdio: 'ignore' });
process.on('exit', () => server.kill());
await new Promise((r) => setTimeout(r, 1200));
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => console.log('error:', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('sf-opciones', JSON.stringify({ calidad: 'alta', calidadV2: true }));
    localStorage.setItem('sf-invitado', '1');
    sessionStorage.setItem('sf-aviso-placa', '1');
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => (window.__frenado ? 0 : raf(f));
  });
  await page.goto(`http://localhost:${PORT}/salto-final`);
  await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 180000 });
  await page.evaluate(() => document.getElementById('btnCreate').click());
  await page.waitForFunction(() => window.__game.world?.camMeshes, null, { timeout: 120000 });
  await page.evaluate(async () => { await window.__detalleListo; window.__frenado = true; });
  for (const e of escenas) {
    const png = await page.evaluate(async (e) => {
      const THREE = await import('three');
      const M = await import('/js/models.js');
      const g = window.__game, { scene, camera, world, renderer } = g;
      document.body.style.pointerEvents = 'none';
      for (const o of scene.children) if (o.isSprite) o.visible = false;
      if (g.fx?.pared) g.fx.pared.visible = false;
      const lejos = e.lejos || 1600;
      camera.fov = e.fov || 50; camera.aspect = e.ancho / e.alto; camera.far = lejos * 2; camera.updateProjectionMatrix();
      const suelo = (x, z) => world.groundHeight(x, z, 400);
      const pos = new THREE.Vector3(...e.pos); if (e.pisoDe) pos.y = suelo(pos.x, pos.z) + e.pisoDe;
      camera.position.copy(pos); camera.lookAt(new THREE.Vector3(...e.mira)); camera.updateMatrixWorld(true);
      if (scene.fog) { scene.fog.near = lejos * 0.3; scene.fog.far = lejos; }
      for (const o of world.estaticos || []) (o.mesh || o).visible = true;
      const ade = new THREE.Vector3(); camera.getWorldDirection(ade); ade.y = 0; ade.normalize();
      const der = new THREE.Vector3(-ade.z, 0, ade.x);
      const puestos = [];
      for (const q of e.gente || []) {
        const c = M.createCharacter('#ff5a5f', q.sk || {});
        if (q.arma !== '') M.setHeld(c, q.arma || 'pico', q.color);
        const p = pos.clone().addScaledVector(der, q.x).addScaledVector(ade, q.z);
        p.y = (q.y ?? suelo(p.x, p.z)) + (q.dy || 0);
        c.position.copy(p);
        c.rotation.y = Math.atan2(-(pos.x - p.x), -(pos.z - p.z)) + (q.giro || 0);
        for (let i = 0; i < 12; i++) M.animateCharacter(c, q.estado || 'ground', q.vel || 0, 0.12, !!q.apunta, q.pose ? { pose: q.pose } : {});
        c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
        scene.add(c); puestos.push(c);
      }
      if (e.bus) { const b = scene.children.find((o) => o.userData.props && !o.isMesh); if (b) { b.visible = true; b.position.set(...e.bus.slice(0, 3)); b.rotation.y = e.bus[3] || 0; } }
      // la sombra, alrededor de donde se mira
      const sol = scene.children.find((o) => o.isDirectionalLight && o.castShadow);
      if (sol) {
        const c = pos.clone().addScaledVector(ade, e.sombraZ ?? 60), dir = sol.position.clone().sub(sol.target.position).normalize(), r = e.sombra || 90;
        sol.target.position.copy(c); sol.position.copy(c).addScaledVector(dir, 400); sol.target.updateMatrixWorld(); sol.updateMatrixWorld();
        Object.assign(sol.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 900 }); sol.shadow.camera.updateProjectionMatrix();
        sol.shadow.mapSize.set(4096, 4096); sol.shadow.map?.dispose(); sol.shadow.map = null; sol.shadow.needsUpdate = true;
      }
      renderer.setPixelRatio(1); renderer.setSize(e.ancho, e.alto, false);
      renderer.shadowMap.needsUpdate = true;
      for (let i = 0; i < 2; i++) renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      for (const c of puestos) scene.remove(c);
      return url;
    }, e);
    fs.writeFileSync(e.salida, Buffer.from(png.split(',')[1], 'base64'));
    console.log('guardada', e.salida);
  }
} finally {
  await browser.close();
  server.kill();
  fs.rmSync(carpeta, { recursive: true, force: true });
}
