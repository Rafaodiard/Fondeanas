// Pruebas de la música de fondo (public/js/musicaFondo.js).
// Uso: node tools/audio/musica.mjs  → tiene que terminar con "todo OK".
//   WAV=carpeta  además guarda cada tema con su arreglo entero en un .wav, para escucharlo sin entrar al juego.
//   PARTE=temas | partida  corre solo una mitad.
// Necesita Playwright (como tools/audio/pruebas.mjs).
// 1) Los temas: las notas están bien escritas y afinadas, ninguna capa satura ni queda muda, se repiten sin salto, el
//    volumen de los temas es parejo, y cuánto tardan y ocupan.
// 2) En el juego: el menú suena después del primer clic, la sala sigue con el mismo tema, el bus tiene el suyo, en la
//    partida se calla, vuelve con los últimos en pie, se calla en la pelea y con un baile, y con el volumen en 0 no hay nada.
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

const srv = spawn('node', ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT, SF_DATOS: fs.mkdtempSync('/tmp/sf-musica-') }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errores = [];
try {
  if (PARTE !== 'partida') {
    console.log('Temas');
    const page = await browser.newPage();
    page.on('pageerror', (e) => errores.push(String(e)));
    await page.goto(`http://localhost:${PORT}/js/items.js`);
    await page.setContent('<p>pruebas</p>');
    const r = await page.evaluate(async (wav) => {
      const M = await import('/js/musicaFondo.js'), out = { capas: [], temas: [], arreglos: [], ms: 0, wavs: {} }, buf = {};
      for (const id in M.TEMAS) {
        buf[id] = {}; let bytes = 0; const t0 = performance.now();
        for (const n in M.TEMAS[id].capas) buf[id][n] = await M.rendirCapa(id, n);
        const ms = performance.now() - t0;
        for (const n in buf[id]) {
          const d = buf[id][n].getChannelData(0); let pico = 0, e = 0, nan = false, paso = 0;
          for (let i = 0; i < d.length; i++) { if (d[i] !== d[i]) nan = true; pico = Math.max(pico, Math.abs(d[i])); e += d[i] ** 2; if (i) paso = Math.max(paso, Math.abs(d[i] - d[i - 1])); }
          bytes += d.length * 4;
          out.capas.push({ id, n, pico, nan, rms: 10 * Math.log10(e / d.length), salto: Math.abs(d[0] - d[d.length - 1]), paso, dur: buf[id][n].duration, vuelta: M.vuelta(id) });
        }
        out.temas.push({ id, ms, bytes });
      }
      for (const [m, A] of Object.entries(M.MOMENTOS)) {
        const T = M.TEMAS[A.tema], L = Object.values(buf[A.tema])[0].length, malas = A.arreglo.join(' ').split(' ').filter((n) => !T.capas[n]);
        if (malas.length || !(A.desde < A.arreglo.length)) { out.arreglos.push({ m, malas, pico: 9 }); continue; }
        const x = new Float32Array(L * A.arreglo.length);
        A.arreglo.forEach((v, k) => { for (const n of v.split(' ')) { const d = buf[A.tema][n].getChannelData(0), g = T.capas[n].vol * A.vol; for (let i = 0; i < L; i++) x[k * L + i] += d[i] * g; } });
        let pico = 0, e = 0; for (const v of x) { pico = Math.max(pico, Math.abs(v)); e += v * v; }
        out.arreglos.push({ m, malas, pico, rms: 10 * Math.log10(e / x.length), seg: x.length / 32000 });
        if (wav) { let s = ''; const q = new Int16Array(x.length); for (let i = 0; i < x.length; i++) q[i] = Math.max(-1, Math.min(1, x[i] * 0.6)) * 32767; const u = new Uint8Array(q.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); out.wavs[m] = btoa(s); }
      }
      out.la = M.frecuencia('A4'); out.sib = M.frecuencia('Bb3');
      return out;
    }, !!process.env.WAV);
    ok(Math.abs(r.la - 440) < 0.01 && Math.abs(r.sib - 233.08) < 0.01, 'las notas están afinadas (La 440)');
    if (process.env.DETALLE) for (const c of r.capas) console.log(`      ${(c.id + '.' + c.n).padEnd(18)} ${c.dur.toFixed(2)} s  pico ${c.pico.toFixed(2)}  ${c.rms.toFixed(1)} dB  costura ${c.salto.toFixed(3)}`);
    const malas = r.capas.filter((c) => c.nan || !(c.pico > 0.03) || c.rms < -55);
    ok(!malas.length, `${r.capas.length} capas calculadas, ninguna falla ni queda muda ${malas.map((c) => c.id + '.' + c.n)}`);
    const cortes = r.capas.filter((c) => c.salto > Math.max(0.02, c.paso) || Math.abs(c.dur - c.vuelta) > 0.001);
    ok(!cortes.length, `se repiten sin salto ni corrimiento ${cortes.map((c) => c.id + '.' + c.n)}`);
    for (const a of r.arreglos) ok(!a.malas.length && a.pico < 1.6, `${a.m}: arreglo de ${a.seg?.toFixed(0)} s, pico ${a.pico.toFixed(2)}, ${a.rms?.toFixed(1)} dB ${a.malas}`);
    const f = (m) => r.arreglos.find((a) => a.m === m).rms;
    ok(Math.abs(f('menu') - f('sala')) < 4 && Math.abs(f('bus') - f('sala')) < 6 && f('final') < f('bus') - 3, 'menú, sala y bus suenan parejos y la de los últimos en pie va más baja');
    for (const t of r.temas) ok(t.bytes < 10e6, `${t.id}: ${Math.round(t.ms)} ms de cálculo y ${(t.bytes / 1e6).toFixed(1)} MB mientras suena`);
    if (process.env.WAV) {
      fs.mkdirSync(process.env.WAV, { recursive: true });
      for (const [m, s] of Object.entries(r.wavs)) {
        const d = Buffer.from(s, 'base64'), b = Buffer.alloc(44);
        b.write('RIFF', 0); b.writeUInt32LE(36 + d.length, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
        b.writeUInt32LE(32000, 24); b.writeUInt32LE(64000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(d.length, 40);
        fs.writeFileSync(path.join(process.env.WAV, `musica_${m}.wav`), Buffer.concat([b, d]));
      }
    }
    await page.close();
  }

  if (PARTE !== 'temas') {
    console.log('En el juego');
    const j = await browser.newPage({ viewport: { width: 640, height: 360 } });
    j.setDefaultTimeout(60000);
    j.on('pageerror', (e) => errores.push(String(e)));
    await j.goto(`http://localhost:${PORT}/salto-final`);
    await j.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 180000 });
    const est = () => j.evaluate(() => window.__game.musicaFondo.estado());
    const espera = async (f, m, arg) => { const bien = await j.waitForFunction(f, arg, { timeout: 40000 }).then(() => true, () => false); ok(bien, `${m}${bien ? '' : ' ' + JSON.stringify(await est())}`); };
    ok(!(await est()).tema, 'antes del primer clic no suena nada');
    await j.evaluate(() => document.getElementById('lgInvitado')?.click());
    await j.mouse.click(5, 300);
    await espera(() => { const e = window.__game.musicaFondo.estado(); return e.tema === 'menu' && e.arreglo === 'menu' && e.nivel > 0 && e.capas.length; }, 'con el primer clic arranca la del menú');
    await j.evaluate(() => { window.__sr = 0; const P = AudioBufferSourceNode.prototype, s = P.start; P.start = function (...a) { if (this.loop && this.buffer?.duration > 6) window.__sr++; return s.apply(this, a); }; document.getElementById('btnCreate').click(); });
    await j.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden'));
    await espera(() => { const e = window.__game.musicaFondo.estado(); return e.tema === 'menu' && e.arreglo === 'sala'; }, 'en la sala sigue el mismo tema con otro arreglo');
    ok(await j.evaluate(() => window.__sr === 0), 'sin volver a arrancar');
    await j.evaluate(() => { const s = document.getElementById('botsTotal'); s.value = '8'; s.dispatchEvent(new Event('change')); });
    await j.evaluate(() => window.__game.fijarOpcion('volMusica', 0));
    await espera(() => { const e = window.__game.musicaFondo.estado(); return !e.tema && !e.enMemoria.length; }, 'con la música en 0 no suena ni ocupa memoria');
    await j.evaluate(() => window.__game.fijarOpcion('volMusica', 0.6));
    await espera(() => window.__game.musicaFondo.estado().tema === 'menu', 'al subirla vuelve');
    await j.waitForFunction(() => window.__game.room.bots?.total === 8);
    await j.evaluate(() => document.getElementById('btnStart').click());
    await espera(() => { const e = window.__game.musicaFondo.estado(); return e.tema === 'bus' && e.nivel > 0 && !e.enMemoria.includes('menu'); }, 'en el bus suena la suya y se suelta la del menú');
    await j.waitForFunction(() => Date.now() > window.__game.room.bus.start + 800);
    await j.evaluate(() => {
      const g = window.__game, c = g.world.chestSpots[0];
      g.sendMsg({ t: 'jump' });
      g.me.mesh.visible = true; g.me.state = 'ground'; g.me.onGround = true; g.me.vel.set(0, 0, 0);
      g.me.pos.set(c.x + 1.2, g.world.groundHeight(c.x + 1.2, c.z, c.y + 0.5), c.z);
    });
    await espera(() => { const e = window.__game.musicaFondo.estado(); return !e.tema && !e.enMemoria.length; }, 'al saltar se calla: en la partida se oyen los pasos');
    await j.waitForFunction(() => window.__game.room.phase === 'playing');
    // quedan 3: se marca a los demás como eliminados solo en esta pantalla
    await j.evaluate(() => { const g = window.__game; let n = 0; for (const o of g.others.values()) if (n++ >= 2) o.info.alive = false; });
    await espera(() => { const e = window.__game.musicaFondo.estado(); return e.tema === 'final' && e.nivel > 0; }, 'con 3 en pie entra la del final');
    ok(await j.evaluate(() => { const m = window.__game.musicaFondo; m.pelea(); m.revisar(); return m.estado().nivel === 0 && m.estado().tema === 'final'; }), 'con tiros cerca se calla');
    await espera(() => window.__game.musicaFondo.estado().nivel > 0, 'y vuelve cuando pasa la pelea');
    ok(await j.evaluate(() => { const g = window.__game; g.musica.tocar('paso_basico', { clave: 'prueba' }); g.musicaFondo.revisar(); const v = g.musicaFondo.estado().nivel; g.musica.parar(); g.musicaFondo.revisar(); return v === 0 && g.musicaFondo.estado().nivel > 0; }), 'mientras suena un baile, se calla');
  }
  ok(!errores.length, `sin errores en la página ${errores.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
  srv.kill();
}
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
