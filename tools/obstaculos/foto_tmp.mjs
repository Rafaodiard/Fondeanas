import { createRequire } from 'node:module'; import fs from 'node:fs';
import { levantar } from '/home/user/fondeanas/tools/util_servidor.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [salida, spec, wh = '640x360'] = process.argv.slice(2), l = JSON.parse(spec), [w, h] = wh.split('x').map(Number);
const s = await levantar(); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 900)); });
await p.goto(`http://localhost:${s.PORT}/juegos/obstaculos/prueba.html`); await p.waitForFunction('window.listo', null, { timeout: 30000 }).catch(() => console.log('no cargó'));
const fotos = []; for (const [id, c, m, o = {}] of l) { const r = await p.evaluate(([id, c, m, o]) => foto(id, c, m, o), [id, c, m, { w, h, ...o }]); console.log(id, r.calls, r.tris); fotos.push(r.d); }
const C = Math.ceil(Math.sqrt(l.length)); await p.setViewportSize({ width: w * C, height: h * Math.ceil(l.length / C) });
await p.setContent(`<body style="margin:0;font-size:0">${fotos.map((f) => `<img src="${f}" width=${w}>`).join('')}`); await p.waitForTimeout(300); await p.screenshot({ path: salida, type: 'jpeg', quality: 85 });
await b.close(); s.cerrar(); process.exit(0);
