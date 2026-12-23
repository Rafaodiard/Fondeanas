// Pruebas del sonido (public/js/sonidos.js, audio.js y sonidoJuego.js).
// Uso: node tools/audio/pruebas.mjs  → tiene que terminar con "todo OK".
//   PARTE=banco | partida  corre solo una mitad (se pueden correr las dos a la vez).   DETALLE=1  lista cada sonido.
//   WAV=carpeta  además guarda cada sonido en un .wav para escucharlo.
// Necesita Playwright (en la nube viene instalado; en la PC: npm i -g playwright && npx playwright install chromium).
// 1) El banco: todos los sonidos se calculan, ninguno satura ni queda mudo, y cuánto tarda y ocupa.
// 2) Todo lo que audio.js toca existe en el banco, y cada sfx.* se puede llamar sin que falle.
// 3) Posición: lo de la izquierda sale por la izquierda, lo lejano más bajo y lo que está fuera de alcance no suena.
// 4) En una partida: el bus, los pasos según el piso, la recarga por etapas (y que se corte), el cofre que zumba, y que
//    al volver a la sala no quede nada sonando.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PARTE = process.env.PARTE;
const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(path.join(process.env.NODE_PATH || '/opt/node22/lib/node_modules', 'playwright')); }

const srv = spawn('node', ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT, SF_DATOS: fs.mkdtempSync('/tmp/sf-audio-') }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  const errores = [];
  if (PARTE !== 'partida') {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errores.push(String(e)));

  console.log('Banco de sonidos');
  await page.goto(`http://localhost:${PORT}/js/items.js`); // una página vacía del mismo sitio
  await page.setContent('<p>pruebas</p>');
  const banco = await page.evaluate(async () => {
    const S = await import('/js/sonidos.js');
    const t0 = performance.now();
    const bien = await S.prepararBanco();
    const ms = performance.now() - t0, lista = [];
    let bytes = 0;
    for (const n of [...Object.keys(S.RECETAS), ...Object.keys(S.BUCLES)]) {
      const vs = S.variantes(n);
      for (const b of vs) {
        const d = b.getChannelData(0);
        let pico = 0, suma = 0, nan = false, max50 = 0, v = 0;
        const w = Math.floor(b.sampleRate * 0.05);
        for (let i = 0; i < d.length; i++) { const x = d[i]; if (x !== x) nan = true; pico = Math.max(pico, Math.abs(x)); suma += x * x; v += x * x; if (i >= w) v -= d[i - w] ** 2; if (v > max50) max50 = v; }
        bytes += d.length * 4;
        lista.push({ n, pico, nan, rms50: 10 * Math.log10(max50 / w + 1e-12), dur: b.duration, fin: Math.abs(d[d.length - 1]) });
      }
      if (!vs.length) lista.push({ n, pico: 0 });
    }
    return { bien, ms, bytes, lista };
  });
  ok(banco.bien, `se calculó todo: ${banco.lista.length} buffers en ${Math.round(banco.ms)} ms, ${(banco.bytes / 1e6).toFixed(1)} MB en memoria`);
  const malos = banco.lista.filter((x) => x.nan || !(x.pico > 0.15) || x.pico > 1.001);
  ok(!malos.length, `ninguno satura, falla ni queda mudo${malos.length ? ': ' + malos.map((x) => x.n).join(', ') : ''}`);
  const bajos = banco.lista.filter((x) => x.rms50 < -38);
  ok(!bajos.length, `todos tienen cuerpo (ventana de 50 ms)${bajos.length ? ': ' + bajos.map((x) => `${x.n} ${x.rms50.toFixed(0)} dB`).join(', ') : ''}`);
  if (process.env.DETALLE) for (const x of banco.lista) console.log(`      ${x.n.padEnd(20)} ${x.dur.toFixed(2)} s  pico ${x.pico.toFixed(2)}  ${x.rms50.toFixed(1)} dB`);
  if (process.env.WAV) {
    fs.mkdirSync(process.env.WAV, { recursive: true });
    for (const n of new Set(banco.lista.map((x) => x.n))) {
      const { d, sr } = await page.evaluate(async (n) => { const b = (await import('/js/sonidos.js')).variantes(n)[0]; return { d: [...b.getChannelData(0)].map((x) => Math.round(x * 32767)), sr: b.sampleRate }; }, n);
      const b = Buffer.alloc(44 + d.length * 2);
      b.write('RIFF', 0); b.writeUInt32LE(36 + d.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
      b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(d.length * 2, 40);
      d.forEach((x, i) => b.writeInt16LE(x, 44 + i * 2));
      fs.writeFileSync(path.join(process.env.WAV, n + '.wav'), b);
    }
  }

  console.log('Motor');
  await page.mouse.click(10, 10);
  const motor = await page.evaluate(async () => {
    const conecta = AudioNode.prototype.connect; let salida = null;
    AudioNode.prototype.connect = function (d, ...r) { if (d instanceof AudioDestinationNode) salida = this; return conecta.call(this, d, ...r); };
    const A = await import('/js/audio.js'), S = await import('/js/sonidos.js');
    const src = await (await fetch('/js/audio.js')).text();
    const faltan = [...src.matchAll(/(?:tocar|ui)\('(\w+)'[,)]/g)].map((m) => m[1]).filter((n) => !S.RECETAS[n]);
    const recargas = [...src.matchAll(/\[0\.\d+, '(\w+)'\]/g)].map((m) => m[1]).filter((n) => !S.RECETAS[n]);
    const camara = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }, position: { x: 0, y: 0, z: 0 } };
    A.oyente({ camara, donde: null, max: 24 });
    const fallan = [];
    for (const [k, f] of Object.entries(A.sfx)) { if (typeof f !== 'function' || k === 'tocar') continue; try { k === 'ambiente' ? A.sfx.ambiente({ mar: 1 }) : ['zumbidoCofre', 'suministro', 'balaCerca', 'elimLejos'].includes(k) ? A.sfx[k]({ x: 3, y: 0, z: 0 }) : k === 'paso' ? A.sfx.paso('Pasto') : k === 'bicho' ? A.sfx.bicho('pajaro', { x: 9, y: 0, z: 0 }) : A.sfx[k](); } catch (e) { fallan.push(`${k}: ${e.message}`); } }
    const tope = A.estadoAudio().voces.length;
    A.sfx.callar();
    // paneo: se mide lo que sale por cada canal con un analizador puesto en el canal de efectos
    const { ctx } = A.salidaAudio();
    const izqDer = async (pos) => {
      await new Promise((r) => setTimeout(r, 1500));
      const orig = AudioNode.prototype.connect; let pan = null, vol = null;
      AudioNode.prototype.connect = function (d, ...r) { if (this instanceof StereoPannerNode) pan = this.pan.value; if (this instanceof GainNode && vol === null) vol = this.gain.value; return orig.call(this, d, ...r); };
      const v = A.tocar('rifle', { pos, dist: 'tiro' });
      AudioNode.prototype.connect = orig;
      return v ? { pan: pan ?? 0, vol } : null;
    };
    // eco: la energía que queda sonando de 0,55 a 1,2 s después de un golpe corto en cada lugar
    const an = ctx.createAnalyser(); an.fftSize = 2048; salida.connect(an);
    const dormir = (ms) => new Promise((r) => setTimeout(r, ms)), onda = new Float32Array(2048);
    const cola = async (lugar, prende = true) => {
      A.setEco(prende); A.ecoLugar(lugar); await dormir(2200);
      const t0 = ctx.currentTime; let suma = 0, n = 0;
      A.tocar('golpeCuerpo', { pos: { x: 3, y: 0, z: 0 }, dist: 'tiro', vol: 0.8 });
      while (ctx.currentTime - t0 < 1.2) { await dormir(20); if (ctx.currentTime - t0 < 0.55) continue; an.getFloatTimeDomainData(onda); for (const x of onda) suma += x * x; n += onda.length; }
      return 10 * Math.log10(suma / Math.max(1, n) + 1e-12);
    };
    await dormir(2500);
    const eco = { sin: await cola({}), campo: await cola({ campo: 0.8 }), calle: await cola({ calle: 1 }), apagado: await cola({ campo: 1 }, false) };
    A.setEco(true); A.ecoLugar({});
    // el auto de otro: a la izquierda, y nada si está lejísimos
    A.sfx.motor(1, 0.5, { x: -20, y: 0, z: 0 }); const auto = A.estadoAudio();
    A.sfx.motor(1, 0.5, { x: 900, y: 0, z: 0 }); const autoLejos = A.estadoAudio().motor; A.sfx.callar();
    return { eco, auto, autoLejos, faltan, recargas, fallan, tope, estado: ctx.state,
      izq: await izqDer({ x: -20, y: 0, z: 0 }), der: await izqDer({ x: 20, y: 0, z: 0 }), lejos: await izqDer({ x: 0, y: 0, z: -200 }), afuera: await izqDer({ x: 0, y: 0, z: -900 }) };
  });
  ok(motor.estado === 'running', 'después de un clic el sonido está prendido');
  ok(!motor.faltan.length && !motor.recargas.length, `todo lo que se toca existe en el banco ${motor.faltan} ${motor.recargas}`);
  ok(!motor.fallan.length, `ningún sfx falla ${motor.fallan.join(' · ')}`);
  ok(motor.tope <= 24, `nunca hay más de 24 voces (${motor.tope} con todo a la vez)`);
  ok(motor.izq?.pan < -0.5 && motor.der?.pan > 0.5, `izquierda y derecha (${motor.izq?.pan.toFixed(2)} / ${motor.der?.pan.toFixed(2)})`);
  ok(motor.lejos && motor.lejos.vol < motor.izq.vol * 0.3 && !motor.afuera, 'de lejos se oye más bajo, y a 900 m nada');
  const E = motor.eco;
  ok(E.campo > E.sin + 6 && E.calle > E.sin + 6, `un golpe deja eco en el campo y en la calle (${E.sin.toFixed(0)} dB sin eco, ${E.campo.toFixed(0)} y ${E.calle.toFixed(0)})`);
  ok(E.apagado < E.campo - 6, `en las calidades bajas el eco se apaga (${E.apagado.toFixed(0)} dB)`);
  ok(motor.auto.motor > 0 && motor.auto.motorPan < -0.3 && motor.autoLejos === 0, `el auto de otro se oye del lado que está (${motor.auto.motorPan.toFixed(2)})`);
  await page.close();
  }

  if (PARTE !== 'banco') {
  console.log('En la partida');
  const j = await browser.newPage({ viewport: { width: 640, height: 360 } });
  j.on('pageerror', (e) => errores.push(String(e)));
  await j.goto(`http://localhost:${PORT}/salto-final`);
  await j.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 180000 });
  await j.evaluate(() => document.getElementById('lgInvitado')?.click());
  await j.mouse.click(5, 300);
  // se anota todo lo que suena
  await j.evaluate(async () => {
    window.__A = await import('/js/audio.js'); window.__son = [];
    for (const k of ['paso', 'reload', 'sacar', 'glider', 'aterrizar', 'bocinaBus', 'cuenta', 'shot', 'salto', 'motorBus', 'zumbidoCofre']) {
      const f = window.__A.sfx[k];
      window.__A.sfx[k] = function (...a) { if (k !== 'motorBus' && k !== 'zumbidoCofre') window.__son.push([k, ...a.map((x) => (typeof x === 'object' ? null : x))]); else window['__' + k] = a[0]; return f.apply(this, a); };
    }
    document.getElementById('btnCreate').click();
  });
  await j.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden'), null, { timeout: 30000 });
  await j.evaluate(() => document.getElementById('btnStart').click());
  await j.waitForFunction(() => window.__motorBus > 0, null, { timeout: 60000 });
  ok(true, 'en el bus se oye el motor');
  await j.waitForFunction(() => Date.now() > window.__game.room.bus.start + 800, null, { timeout: 30000 });
  await j.waitForFunction(() => window.__son.some((x) => x[0] === 'bocinaBus'), null, { timeout: 20000 }).catch(() => {});
  ok(await j.evaluate(() => window.__son.some((x) => x[0] === 'bocinaBus')), 'al salir toca la bocina');
  const suelos = await j.evaluate(async () => {
    const g = window.__game, w = g.world, { superficieEn } = await import('/js/sonidoJuego.js');
    const en = (x, z) => superficieEn(w, x, w.groundHeight(x, z, 400), z), res = {};
    for (let x = -560; x <= 560; x += 14) for (let z = -560; z <= 560; z += 14) { const s = en(x, z); res[s] = (res[s] || 0) + 1; }
    return res;
  });
  ok(['Pasto', 'Arena', 'Nieve', 'Piedra', 'Madera', 'Agua'].every((k) => suelos[k] > 0), `pisos de la isla: ${JSON.stringify(suelos)}`);
  await j.evaluate(() => {
    const g = window.__game, c = g.world.chestSpots[0];
    g.sendMsg({ t: 'jump' });
    g.me.mesh.visible = true; g.me.state = 'ground'; g.me.onGround = true; g.me.vel.set(0, 0, 0);
    g.me.pos.set(c.x + 1.2, g.world.groundHeight(c.x + 1.2, c.z, c.y + 0.5), c.z);
  });
  await j.waitForFunction(() => window.__zumbidoCofre, null, { timeout: 20000 }).catch(() => {});
  ok(await j.evaluate(() => !!window.__zumbidoCofre), 'un cofre cerrado cerca zumba');
  await j.evaluate(() => { const g = window.__game; g.me.slots[0] = { kind: 'weapon', w: 'rifle', rarity: 0, mag: 3 }; g.me.ammo = { media: 60 }; g.selectSlot(0); window.__son.length = 0; g.pulsar('KeyR'); });
  await j.waitForFunction(() => window.__son.some((x) => x[0] === 'reload'), null, { timeout: 20000 }).catch(() => {});
  const rec = await j.evaluate(() => ({ s: window.__son.find((x) => x[0] === 'reload'), v: window.__A.estadoAudio().voces }));
  ok(rec.s?.[1] === 'rifle' && rec.s[2] > 1.5, `la recarga suena por etapas durante toda la recarga (${rec.s})`);
  await j.evaluate(() => { window.__game.selectSlot(-1); });
  await j.waitForFunction(() => !window.__A.estadoAudio().voces.some((n) => n.startsWith('carga') || n.startsWith('cerrojo')), null, { timeout: 8000 }).catch(() => {});
  ok(await j.evaluate(() => window.__son.some((x) => x[0] === 'sacar')), 'cambiar de arma suena');
  await j.evaluate(() => { window.__son.length = 0; window.__game.pulsar('KeyW'); });
  await j.waitForFunction(() => window.__son.filter((x) => x[0] === 'paso').length >= 2, null, { timeout: 40000 }).catch(() => {});
  ok(await j.evaluate(() => window.__son.filter((x) => x[0] === 'paso').length >= 2), 'caminar hace pasos');
  // adentro de una casa y a campo abierto el eco cambia solo
  const lugares = await j.evaluate(() => {
    const g = window.__game, w = g.world, A = { x: 0, y: 1, z: 0 };
    const techo = w.chestSpots.find((c) => w.sol.ray({ x: c.x, y: c.y + 1.6, z: c.z }, A, 6) < 6 && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([x, z]) => w.sol.ray({ x: c.x, y: c.y + 1.6, z: c.z }, { x, y: 0, z }, 9) < 9).length >= 3);
    let campo = null;
    for (let i = 0; i < 4000 && !campo; i++) { const x = Math.random() * 700 - 350, z = Math.random() * 700 - 350, y = w.groundHeight(x, z, 400); if (y > 4 && !w.inTown(x, z, 40) && w.sol.ray({ x, y: y + 1.6, z }, A, 9) >= 9) campo = { x, y, z }; }
    g.liberar('KeyW');
    window.__ir = (p) => { g.me.state = 'ground'; g.me.vel.set(0, 0, 0); g.me.pos.set(p.x, p.y + 0.05, p.z); };
    return { techo: techo && { x: techo.x, y: techo.y, z: techo.z }, campo };
  });
  for (const [k, clave] of [['techo', 'cuarto'], ['campo', 'campo']]) {
    await j.evaluate((p) => window.__ir(p), lugares[k]);
    const va = await j.waitForFunction((c) => window.__A.estadoAudio().eco[c] > 0.4, clave, { timeout: 25000 }).then(() => true, () => false);
    ok(va, `${k === 'techo' ? 'adentro de una casa' : 'a campo abierto'} el eco es el del lugar (${JSON.stringify(await j.evaluate(() => window.__A.estadoAudio().eco))})`);
  }
  const callado = await j.evaluate(() => { window.__game.liberar('KeyW'); window.__A.sfx.viento(1); window.__A.sfx.callar(); return window.__A.estadoAudio(); });
  ok(!callado.bucles.length && !callado.motor, `callar apaga todo lo continuo (${callado.bucles})`);
  }
  ok(!errores.length, `sin errores en la página ${errores.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
  srv.kill();
}
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
