// Tiras de fotos de los efectos de Kartazo con el juego de verdad: cada escena en varios momentos, una debajo de la otra.
// Uso: node tools/karts/efectos.mjs carpeta [escena…]   (PISTA=costanera, CALIDAD=alta, ANCHO=480, ALTO=300)
import { createRequire } from 'node:module';
import { levantar } from '../util_servidor.mjs';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const [dir = '/tmp/karts-efectos', ...cuales] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const S = await levantar(), { PISTA = 'costanera', CALIDAD = 'alta', ANCHO = 480, ALTO = 300 } = process.env;
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fallas = 0;
try {
  const p = await nav.newPage({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 });
  const mal = (m) => { fallas++; console.log('ERROR', m); };
  p.on('pageerror', (e) => mal(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|401/.test(m.text())) mal(m.text()); });
  await p.addInitScript((c) => localStorage.setItem('kz-calidad', c), CALIDAD);
  await p.goto(`http://localhost:${S.PORT}/juegos/karts/`); await p.waitForFunction("window.KZ?.pantalla === 'menu'", null, { timeout: 120000 });
  const tiras = await p.evaluate(async ({ pista, cal, W, H, cuales }) => {
    const { Carrera } = await import('./js/carrera.js'), { NIVELES } = await import('./js/calidad.js'), { M } = await import('./js/poderes.js'), T = await import('three');
    KZ.render.setAnimationLoop(null); KZ.garaje.soltar();
    const g = [['zorro', 'clasico', '#ff4b3a'], ['carpincho', 'choripan', '#ffc72e']].map(([piloto, kart, color], i) => ({ id: i + 1, nombre: '', piloto, kart, color }));
    const hud = new Proxy({}, { get: () => () => {} }), c = new Carrera({ render: KZ.render, red: { ahora: () => 5000, mandar() {} }, info: { n: 1, pista, vueltas: 3, cilindrada: 'normal', poderes: true, larga: 1, grilla: g }, yo: 1, nivel: cal, calidad: NIVELES[cal], hud, entrada: KZ.entrada });
    await c.cargar(); const eje = c.pista.eje, dt = 1 / 60, fx = c.fx, D = M.SUELO | M.DER_D;
    KZ.render.setPixelRatio(1.5); KZ.render.setSize(W, H, false);
    // marcas(t) de los karts, y lo que pasa de golpe en t = 0,5 (o = lugar del kart). v = velocidad. cam = [atrás, alto]
    const E = {
      derrape: { m: (t) => D | (t < 0.5 ? 0 : t < 0.7 ? M.NIVEL1 : t < 0.95 ? M.NIVEL2 : M.NIVEL1 | M.NIVEL2), t: [0.4, 0.55, 0.72, 0.99, 1.2] },
      turbo: { m: (t) => M.SUELO | (t > 0.5 ? M.TURBO : 0) }, nitro: { m: (t) => M.SUELO | (t > 0.5 ? M.TURBO : 0), pre: () => { c.nitro = 1; } },
      tierra: { m: () => M.SUELO, blando: true }, rebufo: { m: () => M.SUELO, rebufo: true }, murga: { m: () => M.SUELO | M.MURGA },
      burbuja: { m: (t) => M.SUELO | (t < 0.5 ? M.BURBUJA : 0), v: 6 },
      caja: { m: () => M.SUELO, v: 5, ya: (o) => fx.caja(o.x, o.y + 1.4, o.z) }, alfajor: { m: () => M.SUELO, v: 5, ya: (o) => fx.alfajor(o.x, o.y + 1, o.z) },
      choque: { m: () => M.SUELO, v: 5, ya: (o) => fx.choque(o.x, o.y + 0.6, o.z, 0.8) }, aterriza: { m: () => M.SUELO, v: 5, ya: (o) => fx.polvo(o.x, o.y, o.z, '#dfe4ec', 8) },
      truco: { m: () => 0, v: 5, ya: (o) => fx.estrellas(o.x, o.y + 1, o.z) },
      bombucha: { m: () => M.SUELO, v: 3, ya: (o) => fx.golpe('bombucha', o.x, o.y, o.z) }, dulce: { m: () => M.SUELO, v: 3, ya: (o) => fx.golpe('dulce', o.x, o.y, o.z) }, barrilete: { m: () => M.SUELO, v: 3, ya: (o) => fx.golpe('barrilete', o.x, o.y, o.z) },
      meta: { m: () => M.SUELO, v: 6, ya: (o) => fx.meta(o.x, o.y + 3, o.z), t: [0.55, 0.8, 1.3, 2, 2.8] },
    }, sal = {}, cv = document.createElement('canvas'), x = cv.getContext('2d');
    for (const n of cuales.length ? cuales : Object.keys(E)) {
      const e = E[n], ts = e.t || [0.53, 0.6, 0.7, 0.85, 1.1], v = e.v ?? 26; let k = 0, hecho = false;
      fx.P.vaciar(); fx.antes = []; fx.fiesta = 0; c.nitro = 0; e.pre?.(); cv.width = W * ts.length; cv.height = H;
      for (let t = 0; k < ts.length; t += dt) {
        c.karts.forEach((r, i) => { const s = eje.metros(1.1) + t * v + (i ? 11 : 0), q = eje.punto(s, i ? 2.4 : -1.2), o = c.pista.ubicar(q.x, q.z, q.y, r.ub), y = c.pista.piso(o), m = e.m(t), der = m & M.DER_D; Object.assign(r, { x: q.x, y, z: q.z, ang: q.ang - (der ? 0.15 : 0), angVis: der ? -0.42 : 0, v, dir: der ? 0.5 : 0, pend: o.pend, per: o.per, piso: y, rumboPista: q.ang, blando: !!e.blando, marcas: m }); if (!i) { r.k.piso = e.blando ? 'tierra' : 'asfalto'; r.k.rebufo = e.rebufo ? 1 : 0; } });
        const r = c.karts[0], q = eje.punto(eje.metros(1.1) + t * v - 5.6, -1.2), a = eje.punto(eje.metros(1.1) + t * v + 6, -1.2);
        if (!hecho && t > 0.5) { hecho = true; e.ya?.(r); }
        c.t += dt; c.cam.position.set(q.x, r.y + 2.6, q.z); c.cam.lookAt(new T.Vector3(a.x, r.y + 0.7, a.z)); c.cam.fov = 62; c.cam.aspect = W / H; c.cam.updateProjectionMatrix(); c.cam.updateMatrixWorld(); c.dibujarKarts(dt); fx.mover(dt, c.cam, H * 1.5);
        if (t + dt >= ts[k]) { c.mundo.mover(dt, c.cam); KZ.render.render(c.escena, c.cam); x.drawImage(KZ.render.domElement, W * k++, 0, W, H); }
      }
      x.font = '16px sans-serif'; x.fillStyle = '#000'; x.fillText(n, 8, 20); sal[n] = cv.toDataURL('image/jpeg', 0.9);
    }
    return sal;
  }, { pista: PISTA, cal: CALIDAD, W: +ANCHO, H: +ALTO, cuales });
  for (const n in tiras) fs.writeFileSync(path.join(dir, n + '.jpg'), Buffer.from(tiras[n].split(',')[1], 'base64'));
  console.log(Object.keys(tiras).join(' '));
} finally { await nav.close(); S.cerrar(); }
process.exit(fallas ? 1 : 0);
