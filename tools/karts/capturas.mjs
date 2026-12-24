// Saca las imágenes de Kartazo con el juego de verdad: las cuatro tarjetas de pista (public/juegos/karts/img/) y la portada
// (public/portada/img/karts.jpg). Uso: node tools/karts/capturas.mjs [pistas|portada]
import { createRequire } from 'node:module';
import { levantar, RAIZ } from '../util_servidor.mjs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');

const que = process.argv[2], S = await levantar(), URL = `http://localhost:${S.PORT}/juegos/karts/`;
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// una pose por pista: lugar (u), altura y distancia de la cámara, y dónde va cada kart respecto de ese lugar [metros, costado, volante]
const ESCENAS = {
  costanera: { u: 16.9, cam: [9.5, 3.2, -4], mira: [-7, 0.6, 0.5], karts: [[1.5, 0.6, 0.5], [-3.5, -3, 0.2], [-5, 3.6, 0.3], [-11, -1, 0], [-15, 3, 0]] },
  quebrada: { u: 1.15, cam: [9.5, 2.6, 4], mira: [-8, 1.8, -0.5], karts: [[1, -0.6, -0.5], [-4.5, 2.6, 0], [-6, -3.4, 0], [-12, 0.5, 0], [-17, -2.6, 0]] },
  glaciar: { u: 9.6, cam: [9.5, 2.4, -3.6], mira: [-9, 2.4, 0], karts: [[1, 0.8, 0.4], [-4.5, -2.8, 0], [-6.5, 3, 0], [-12, 0, 0], [-17, 2.6, 0]] },
  feria: { u: 13.2, cam: [9.5, 2.6, 4], mira: [-9, 1.8, -1], karts: [[1, -0.8, -0.4], [-4.5, 2.6, 0], [-6, -3.2, 0], [-12, 0, 0], [-17, -2.6, 0]] },
};
async function foto(pista, archivo, w, h, op = {}) {
  const p = await nav.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.addInitScript(() => localStorage.setItem('kz-calidad', 'alta'));
  await p.goto(URL); await p.waitForFunction("window.KZ?.pantalla === 'menu'", null, { timeout: 120000 });
  await p.evaluate(async ({ pista, E }) => {
    const T = await import('three'), { Carrera } = await import('./js/carrera.js'), { NIVELES } = await import('./js/calidad.js'), { M } = await import('./js/poderes.js');
    KZ.render.setAnimationLoop(null); KZ.garaje.soltar();
    const g = [['zorro', 'clasico', '#ff4b3a'], ['carpincho', 'choripan', '#ffc72e'], ['llama', 'colectivo', '#2f8cff'], ['pinguino', 'mate', '#35c86b'], ['yaguarete', 'formula', '#a45bff']].map(([piloto, kart, color], i) => ({ id: i + 1, nombre: '', piloto, kart, color }));
    const hud = new Proxy({}, { get: () => () => {} }), c = new Carrera({ render: KZ.render, red: { ahora: () => 5000, mandar() {} }, info: { n: 1, pista, vueltas: 3, cilindrada: 'normal', poderes: true, larga: 1, grilla: g }, yo: 99, nivel: 'alta', calidad: { ...NIVELES.alta, lejos: 200 }, hud, entrada: KZ.entrada });
    await c.cargar(); const eje = c.pista.eje, s = eje.metros(E.u), dt = 1 / 30, P = (a, y, d) => { const q = eje.punto(s + a, d); return new T.Vector3(q.x, q.y + y, q.z); };
    for (const r of c.karts) if (r.cartel) r.cartel.material.visible = false;
    for (let n = 0; n < 26; n++) {
      E.karts.forEach(([a, d, dir], i) => { const r = c.karts[i], q = eje.punto(s + a - (25 - n) * 0.8, d), der = Math.abs(dir) > 0.35; const o = c.pista.ubicar(q.x, q.z, q.y, r.ub), y = c.pista.piso(o); Object.assign(r, { x: q.x, y, z: q.z, ang: q.ang - dir * 0.15, angVis: der ? -Math.sign(dir) * 0.42 : 0, v: 26, dir: der ? dir : 0.15, pend: o.pend, per: o.per, piso: y, rumboPista: q.ang, blando: false, marcas: M.SUELO | (der ? (dir > 0 ? M.DER_D : M.DER_I) | M.NIVEL2 : 0) | (i === 3 ? M.TURBO : 0) }); });
      c.t += dt; c.cam.position.copy(P(...E.cam)); c.cam.lookAt(P(...E.mira)); c.cam.fov = E.fov || 44; c.tamanio(); c.cam.updateMatrixWorld(); c.dibujarKarts(dt); c.mundo.mover(dt, c.cam); c.fx.mover(dt, c.cam, innerHeight);
    }
    if (E.tiro) { const t = P(...E.tiro); c.fx.tiro({ id: 5, tipo: 'bombucha', x: t.x, y: t.y, z: t.z, ang: 0, edad: 0.3 }); c.fx.mover(0.001, c.cam, innerHeight); }
    KZ.render.setPixelRatio(2); KZ.render.setSize(innerWidth, innerHeight, false); c.tamanio(); KZ.render.render(c.escena, c.cam);
    document.querySelectorAll('.capa,.modal').forEach((x) => { x.style.display = 'none'; });
    const im = new Image(); im.src = KZ.render.domElement.toDataURL('image/jpeg', 0.95); im.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99'; document.body.append(im); await im.decode();
  }, { pista, E: { ...ESCENAS[pista], ...op } });
  await p.screenshot({ path: path.join(RAIZ, archivo), type: 'jpeg', quality: 84 }); await p.close(); console.log(archivo);
}
if (que !== 'portada') for (const id in ESCENAS) await foto(id, `public/juegos/karts/img/${id}.jpg`, 640, 400);
if (que !== 'pistas') await foto('costanera', 'public/portada/img/karts.jpg', 1280, 720, { u: 1.1, cam: [7.6, 1.5, -2.9], mira: [-6, 1.75, 0.5], fov: 47, karts: [[1.5, -0.8, 0.5], [-3.2, 2.7, 0], [-4.8, -3.6, 0], [-9.5, 0.4, 0], [-12, 4, 0]] });
await nav.close(); S.cerrar(); process.exit(0);
