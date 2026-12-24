// Láminas de los modelos de tropezon.glb para mirarlos: node tools/obstaculos/modelos.mjs salida.jpg [modelos...]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { levantar } from '../util_servidor.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [salida, ...cuales] = process.argv.slice(2), s = await levantar();
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 300, height: 300 } });
p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.goto(`http://localhost:${s.PORT}/salud`);
await p.setContent(`<script type="importmap">{"imports":{"three":"/vendor/three/build/three.module.js","three/addons/":"/vendor/three/examples/jsm/"}}</script>`);
const r = await p.evaluate(async ({ cuales, base }) => {
  const s = document.createElement('script'); s.type = 'module';
  s.textContent = `import * as T from '${base}/vendor/three/build/three.module.js'; import { GLTFLoader } from '${base}/vendor/three/examples/jsm/loaders/GLTFLoader.js'; import { MeshoptDecoder } from '${base}/vendor/three/examples/jsm/libs/meshopt_decoder.module.js'; window.L = { T, GLTFLoader, MeshoptDecoder };`;
  document.head.append(s);
  while (!window.L) await new Promise((r) => setTimeout(r, 50));
  const { T, GLTFLoader, MeshoptDecoder } = window.L, S = 260;
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  const g = await l.loadAsync(base + '/juegos/obstaculos/modelos/tropezon.glb');
  const re = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); re.setSize(S, S); re.toneMapping = T.NeutralToneMapping;
  const lista = g.scene.children.filter((o) => !cuales.length || cuales.includes(o.name)), C = Math.min(8, lista.length), cv = document.createElement('canvas'), x = cv.getContext('2d');
  cv.width = C * S; cv.height = Math.ceil(lista.length / C) * S;
  const cam = new T.PerspectiveCamera(30, 1, 0.1, 500);
  [...lista].forEach((o, i) => {
    const e = new T.Scene(); e.background = new T.Color('#9fd8f5'); e.add(new T.HemisphereLight('#ffffff', '#8fa0c0', 1.7)); const d = new T.DirectionalLight('#fff', 2.2); d.position.set(3, 6, 5); e.add(d);
    e.add(o); const c = new T.Box3().setFromObject(o), m = c.getCenter(new T.Vector3()), R = c.getSize(new T.Vector3()).length() / 2;
    cam.position.set(m.x + R * 1.9, m.y + R * 1.2, m.z + R * 3); cam.lookAt(m); re.render(e, cam);
    x.drawImage(re.domElement, (i % C) * S, Math.floor(i / C) * S); x.fillStyle = '#000'; x.font = '15px sans-serif'; x.fillText(o.name, (i % C) * S + 6, Math.floor(i / C) * S + 18);
  });
  return cv.toDataURL('image/jpeg', 0.88);
}, { cuales, base: `http://localhost:${s.PORT}` });
fs.writeFileSync(salida, Buffer.from(r.split(',')[1], 'base64'));
await b.close(); s.cerrar(); process.exit(0);
