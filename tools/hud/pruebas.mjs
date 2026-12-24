// Pruebas del HUD de la partida (public/js/hud.js) y de lo que manda el servidor para sus carteles.
// Uso: node tools/hud/pruebas.mjs  → tiene que terminar con "todo OK".
//   PARTE=servidor | pantalla  corre solo una mitad.   CAPTURAS=carpeta  guarda capturas de cada momento.
//   ANCHO=1366 ALTO=768  tamaño de la ventana (por defecto 1600 × 900).
// Necesita Playwright para la parte de pantalla.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { levantar, partida, espera } from '../util_servidor.mjs';

const { PARTE, CAPTURAS } = process.env;
let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };

if (PARTE !== 'pantalla') {
  console.log('Servidor');
  // isla entera: con la zona chica quedan parados en la tormenta, que les saca un poco de vida y descuadra las cuentas
  const s = await levantar({ SF_ARMAS: '1', SF_JUGADORES_MAPA: '30' });
  try {
    const [a, b, c] = await partida(s.PORT, 3, { sep: 6 });
    await a.hasta((m) => m.t === 'inv');
    const slot = 2; // rifle (tercera arma de items.js)
    const tiro = (nh) => a.send({ t: 'shoot', slot, n: ++a.n, from: [a.pos[0], a.pos[1] + 1.5, a.pos[2]], to: [b.pos[0], b.pos[1] + 1, b.pos[2]], hits: [{ pid: b.id, n: 1, nh }] });
    a.n = 0;
    a.send({ t: 'sel', slot }); await espera(500); // sacar el arma demora (saca)
    for (let i = 0; i < 12 && !a.de('death').length; i++) { tiro(i === 0 ? 1 : 0); await espera(190); }
    const golpes = a.de('hitConfirm');
    ok(golpes.length >= 2 && golpes[0].head && !golpes[1].head, `el que pega recibe cada golpe (${golpes.length}), el primero a la cabeza`);
    ok(golpes.filter((g) => g.mato).length === 1 && golpes.at(-1).mato, 'el golpe que elimina viene marcado');
    const d = await c.hasta((m) => m.t === 'death');
    ok(d && d.id === b.id && d.by === a.id && d.puesto === 3 && d.total === 3, `eliminado: puesto ${d?.puesto} de ${d?.total}`);
    ok(d?.dist === 6 && d.porHp === 100 && d.porEscudo === 0 && d.rareza !== undefined, `a ${d?.dist} m, con ${d?.porHp} de vida y arma de rareza ${d?.rareza}`);
    c.send({ t: 'fall', dmg: 100 });
    const f = await a.hasta((m) => m.t === 'matchEnd');
    ok(f?.winner === a.id && f.vuelveMs === 9000, 'fin de la partida con ganador y cuánto falta para volver');
    ok(f?.tabla?.map((p) => p.id).join() === [a.id, c.id, b.id].join() && f.tabla.map((p) => p.puesto).join() === '1,2,3', 'la tabla va por puesto');
    const yo = f?.tabla?.[0];
    ok(yo?.kills === 1 && yo.danio === 100 && yo.aciertos === golpes.length && yo.tiros >= yo.aciertos, `el ganador: ${yo?.kills} eliminación, ${yo?.danio} de daño, ${yo?.aciertos} de ${yo?.tiros} tiros`);
  } finally { s.cerrar(); }
}

if (PARTE !== 'servidor') {
  console.log('Pantalla');
  const require = createRequire(import.meta.url);
  let playwright;
  try { playwright = require('playwright'); } catch { playwright = require(path.join(process.env.NODE_PATH || '/opt/node22/lib/node_modules', 'playwright')); }
  const s = await levantar({ SF_ARMAS: '1', SF_BOTS_HASTA_EL_FINAL: '1', SF_JUGADORES_MAPA: '30' });
  const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: Number(process.env.ANCHO) || 1600, height: Number(process.env.ALTO) || 900 } });
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e)));
    await page.addInitScript(() => localStorage.setItem('sf-opciones', JSON.stringify({ calidad: 'minima', calidadV2: true })));
    await page.goto(`http://localhost:${s.PORT}/salto-final`);
    await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 120000 });
    await page.evaluate(() => document.getElementById('lgInvitado')?.click());
    await page.evaluate(() => document.getElementById('btnBots').click());
    await page.waitForFunction(() => window.__game.room?.phase === 'bus' || window.__game.room?.phase === 'playing', null, { timeout: 60000 });
    if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });
    const captura = async (n) => { if (CAPTURAS) await page.screenshot({ path: path.join(CAPTURAS, `${n}.png`), timeout: 120000 }); };
    const visible = (id) => page.evaluate((id) => { const e = document.getElementById(id); return !!e && e.getClientRects().length > 0; }, id);
    const texto = (id) => page.evaluate((id) => document.getElementById(id).innerText.replace(/\s+/g, ' ').trim(), id);
    await page.waitForFunction(() => /SALTAR|Saltar|DESPEGUE|Despegue/i.test(document.getElementById('center-msg').innerText), null, { timeout: 60000 });
    ok(true, `en el bus: "${await texto('center-msg')}"`);
    await captura('1-bus');

    // al piso, en un pueblo, sin que la tormenta ni los bots molesten: el resto se prueba con los mensajes que mandaría el servidor
    await page.waitForFunction(() => window.__game.room.phase === 'playing', null, { timeout: 60000 });
    await page.evaluate(async () => {
      const { alAlcance } = await import('/js/lugarLoot.js');
      // (la isla entera, SF_JUGADORES_MAPA: en una recortada puede no quedar ninguno que sirva)
      // un cofre sin pared en el medio desde donde se para (no se agarra nada a través de una pared)
      const g = window.__game, c = g.world.chestSpots.find((q) => q.y > 2 && Math.abs(g.world.groundHeight(q.x + 1.2, q.z + 1.2, q.y + 0.5) - q.y) < 0.3 && !g.world.nearSolid(q.x + 1.2, q.z + 1.2, 0.6) && alAlcance(g.world, { x: q.x + 1.2, y: q.y, z: q.z + 1.2 }, q));
      window.__poner = () => { g.me.state = 'ground'; g.me.vel.set(0, 0, 0); g.me.pos.set(c.x + 1.2, c.y, c.z + 1.2); g.me.yaw = Math.PI / 4; g.me.pitch = -0.2; };
      g.sendMsg({ t: 'jump' }); window.__poner();
      document.getElementById('clickToPlay').style.display = 'none'; document.getElementById('avisoPlaca')?.remove();
      window.__inv = (o = {}) => { Object.assign(g.me, { hp: 100, shield: 0, ammo: { ligera: 120, media: 90, cartuchos: 14, pesada: 6, cohetes: 2 }, mats: { madera: 230, piedra: 85, metal: 40 } }, o); g.hud.vida(); g.updateSlots(); };
      window.__inv({ hp: 82, shield: 45 });
    });
    await page.waitForFunction(() => document.getElementById('center-msg').classList.contains('hidden') && !document.getElementById('prompt').classList.contains('hidden'), null, { timeout: 60000 });
    ok(/Mantené para abrir el cofre/.test(await texto('prompt')), 'al lado del cofre aparece la tarjeta de interacción');
    const slots = await page.evaluate(() => ({ n: document.querySelectorAll('#slots .slot').length, a: [...document.querySelectorAll('#slots .slot .a')].map((e) => e.textContent) }));
    ok(slots.n === 6, `el inventario tiene ${slots.n} lugares (${slots.a.join(' ')})`);

    // con el mouse suelto: primero "Hacé clic para jugar" y, si ya se jugó, la pausa
    const pausa = await page.evaluate(() => {
      const g = window.__game, c = document.getElementById('clickToPlay'), ver = (q) => c.querySelector(q).getClientRects().length > 0, r = {};
      c.style.display = '';
      r.clic = ver('.p-clic') && !ver('.p-panel');
      g.pausa.jugando(); g.pausa.mostrar(true);
      r.panel = !ver('.p-clic') && ver('.p-panel'); r.desafios = c.querySelectorAll('.p-desafio').length; r.teclas = c.querySelectorAll('.p-teclas kbd').length;
      const salir = document.getElementById('btnSalirPartida');
      salir.click(); r.seguro = salir.textContent;
      document.getElementById('btnPausaMapa').click(); r.mapa = g.mapa.abierto && c.classList.contains('hidden'); r.volvio = salir.textContent;
      g.mapa.cerrar(); r.vuelve = !c.classList.contains('hidden');
      g.pausa.mostrar(false);
      return r;
    });
    ok(pausa.clic && pausa.panel && pausa.teclas >= 8, `"Hacé clic para jugar" y después la pausa (${pausa.teclas} teclas, ${pausa.desafios} desafíos)`);
    ok(/Seguro/.test(pausa.seguro) && !/Seguro/.test(pausa.volvio), `salir de la partida pide confirmar: "${pausa.seguro}"`);
    ok(pausa.mapa && pausa.vuelve, 'el mapa se abre desde la pausa y al cerrarlo vuelve la pausa');

    // brújula: al girar se corre la cinta, sin volver a dibujarla
    const br = await page.evaluate(async () => {
      const g = window.__game, c = document.querySelector('#brujula canvas'), ctx = c.getContext('2d');
      let dibujos = 0; const f = ctx.fillText; ctx.fillText = function (...a) { dibujos++; return f.apply(this, a); };
      const t = [];
      for (const yaw of [0, -Math.PI / 2]) { g.me.yaw = yaw; g.mapa.update(0.016, performance.now(), null, 0); t.push(Number(/\((-?[\d.]+)px/.exec(c.style.transform)[1])); }
      ctx.fillText = f;
      return { t, dibujos, paso: (document.querySelector('.br-caja').clientWidth / 112) * 90 };
    });
    ok(br.dibujos === 0 && Math.abs(Math.abs(br.t[1] - br.t[0]) - br.paso) < 2, `la brújula gira corriendo la cinta (${br.t.join(' → ')} px, ${br.dibujos} dibujos)`);

    // vida y escudo
    const barras = await page.evaluate(() => { const m = (q) => document.querySelector(q); window.__inv({ hp: 20, shield: 60, sel: 1 }); return { v: m('#hpbar .num').textContent, e: m('#shieldbar .num').textContent, poca: m('#hpbar').classList.contains('poca'), t: m('#hpbar .lleno').style.transform }; });
    ok(barras.v === '20' && barras.e === '60' && barras.poca && barras.t === 'scaleX(0.2)', `vida ${barras.v} (en rojo) y escudo ${barras.e}`);

    // munición y aviso de recargar
    const arma = await page.evaluate(async () => {
      const g = window.__game, it = g.me.slots.find((x) => x?.kind === 'weapon'), i = g.me.slots.indexOf(it), dos = () => new Promise((r) => { const n = g.renderer.info.render.frame; const id = setInterval(() => { if (g.renderer.info.render.frame > n + 1) { clearInterval(id); r(); } }, 20); });
      g.me.sel = i; const mag = it.mag;
      it.mag = 0; g.updateSlots(); await dos();
      const aviso = document.getElementById('avisoMira').innerText.replace(/\s+/g, ' ').trim();
      g.me.ammo = {}; g.updateSlots(); await dos();
      const sin = document.getElementById('avisoMira').innerText.trim();
      it.mag = mag; window.__inv(); g.me.reloading = 1; g.me.reloadSlot = i; g.hud.update(0.01); g.me.reloading = 0.5; g.hud.update(0.01);
      const cortina = document.querySelectorAll('#slots .slot .cortina')[i + 1].style.transform;
      g.me.reloading = 0; g.me.reloadSlot = -1; await dos();
      return { aviso, sin, cortina, escondido: document.getElementById('avisoMira').classList.contains('hidden') };
    });
    ok(/recargá/i.test(arma.aviso) && /sin munición/i.test(arma.sin) && arma.escondido, `cargador vacío: "${arma.aviso}" y sin balas: "${arma.sin}"`);
    ok(arma.cortina === 'scaleY(0.5)', 'la cortina de la recarga va por la mitad a la mitad del tiempo');

    // daño acumulado, golpes, lo que se agarra y eliminaciones
    const pelea = await page.evaluate(() => {
      const g = window.__game, rival = [...g.others.entries()][0], p = g.camera.position.clone().add(g.camera.getWorldDirection(g.me.vel.clone()).multiplyScalar(9));
      g.hud.reiniciar();
      for (const d of [31, 31, 47]) g.hud.danio(p, d, { clave: 'p1', color: '#ffd23f' });
      const numeros = [...document.querySelectorAll('#dmgnums div')].map((e) => e.textContent).filter(Boolean);
      g.hud.golpe('baja'); g.hud.golpe('cuerpo');
      const marca = document.getElementById('hitmarker').className;
      g.hud.recogido({ kind: 'mat', m: 'madera' }, 6); g.hud.recogido({ kind: 'mat', m: 'madera' }, 6); g.hud.recogido({ kind: 'ammo', a: 'media', count: 20 }); g.hud.recogido({ kind: 'weapon', w: 'rifle', rarity: 4, mag: 30 });
      const m = { t: 'death', id: rival[0], by: 1, cause: 'rifle', dist: 84, head: true, rareza: 3 };
      const yo = [...document.querySelectorAll('#x')], id = g.room.players.find((q) => !g.others.has(q.id)).id;
      m.by = id; g.hud.anotar(m, id); g.hud.eliminaste(m);
      g.hud.anotar({ id: [...g.others.keys()][1], by: null, cause: 'storm' }, id);
      g.hud.anotar({ id: [...g.others.keys()][2], by: [...g.others.keys()][3], cause: 'escopeta', rareza: 2 }, id);
      g.me.sel = 2; g.updateSlots();
      window.__miId = id; window.__rival = rival[0];
      return { numeros, marca, recogido: document.getElementById('pickupFeed').innerText.replace(/\s+/g, ' ').trim(), n: document.getElementById('pickupFeed').children.length, cartel: document.getElementById('elimCartel').innerText.replace(/\s+/g, ' ').trim(), lista: document.getElementById('killfeed').children.length };
    });
    ok(pelea.numeros.includes('109'), `tres golpes seguidos se suman en un número (${pelea.numeros.join(', ')})`);
    ok(pelea.marca === 'baja', 'la cruz roja de eliminación no la pisa otro golpe');
    ok(/\+12 Madera/.test(pelea.recogido) && pelea.n === 3, `lo que se agarra: "${pelea.recogido}"`);
    ok(/eliminaste a/i.test(pelea.cartel) && /84 m/.test(pelea.cartel) && pelea.lista === 3, `cartel: "${pelea.cartel}"`);
    await captura('2-pelea');

    // curarse (con hasta dónde va a llegar la barra) y arma del piso comparada con la de la mano
    const cura = await page.evaluate(() => {
      const g = window.__game;
      window.__inv({ hp: 40, shield: 0 }); g.me.use = { slot: 0, c: 'botiquin', t: 3, total: 8 }; g.hud.update(0.01);
      return { txt: document.getElementById('usetext').textContent, futuro: document.querySelector('#hpbar .futuro').style.transform, datos: g.hud.comparar({ kind: 'weapon', w: 'rifle', rarity: 4 }).length };
    });
    ok(/Botiquín · 5\.0 s/.test(cura.txt) && cura.futuro === 'scaleX(1)', `curándose: "${cura.txt}" y la barra muestra hasta dónde llega`);
    await page.evaluate(async () => {
      const g = window.__game, { iconoDe } = await import('/js/iconos.js'), it = { kind: 'weapon', w: 'rifle', rarity: 4 };
      g.me.use = null; g.me.sel = 0; g.updateSlots(); g.hud.recogido({ kind: 'ammo', a: 'media', count: 20 });
      window.__tarjeta = { tecla: 'E', color: '#ffb02e', url: iconoDe(it), rareza: 4, sub: 'Cambiar por · Legendaria', titulo: 'Rifle de asalto', datos: g.hud.comparar(it) };
      window.__inter = g.hud.interaccion; g.hud.interaccion(window.__tarjeta); g.me.state = 'quieto'; g.hud.aviso('Ya tenés la vida al máximo para esto', '#ff6b6b');
    });
    if (CAPTURAS) { await page.evaluate(() => { const g = window.__game; g.me.state = 'ground'; window.__poner(); }); await captura('3-cofre'); }

    // eliminado
    const el = await page.evaluate(() => {
      const g = window.__game, id = window.__miId;
      const yo = g.me; yo.state = 'dead'; yo.kills = 3; yo.hp = 0; yo.shield = 0; yo.spectate = window.__rival;
      g.hud.reiniciar();
      g.hud.eliminado({ id, by: window.__rival, cause: 'francotirador', puesto: 7, total: 24, dist: 132, head: true, rareza: 4, porHp: 38, porEscudo: 25, danio: 412, seg: 384 }, id);
      g.hud.update(0.01);
      return document.getElementById('eliminado').innerText.replace(/\s+/g, ' ').trim();
    });
    ok(/#7 de 24/.test(el) && /132 m/.test(el) && /38 de vida/.test(el) && /412/.test(el) && /6:24/.test(el), `eliminado: "${el}"`);
    ok(!(await visible('bars')) && !(await visible('inventario')) && await visible('mirando'), 'eliminado no se ve la vida ni el inventario, y sí a quién estás mirando');
    await espera(600);
    await captura('4-eliminado');
    ok(await page.evaluate(() => { const g = window.__game, o = g.others.get(window.__rival); return !o.tag.visible && (!o.mesh.visible || g.camera.position.distanceTo(o.mesh.position) > 0.9); }), 'al que mirás no se le ve el nombre encima ni se lo ve por dentro');

    // final: ganando y perdiendo
    for (const gane of [true, false]) {
      const f = await page.evaluate((gane) => {
        const g = window.__game, id = window.__miId, otros = [...g.others.entries()].slice(0, 5);
        g.hud.reiniciar(); g.me.state = 'ended';
        const tabla = otros.map(([k, o], i) => ({ id: k, name: o.info.name, puesto: i + (gane ? 2 : 1), kills: 5 - i, danio: 520 - i * 90, tiros: 60, aciertos: 20, seg: 700 - i * 30 }));
        const yo = { id, name: g.me.name, puesto: gane ? 1 : 9, kills: 6, danio: 731, tiros: 90, aciertos: 41, seg: 742 };
        if (gane) tabla.unshift(yo); else tabla.push(yo);
        g.hud.premio({ ganados: gane ? 185 : 60, detalle: { partida: 20, kills: 40, victoria: gane ? 125 : 0 }, antes: { nivel: 3, xp: 150, falta: 180 }, ahora: gane ? { nivel: 4, xp: 130, falta: 210 } : { nivel: 3, xp: 170, falta: 180 } });
        g.hud.fin({ winner: gane ? id : otros[0][0], tabla, vuelveMs: 9000 }, id); g.hud.update(0.01);
        return { t: document.getElementById('fin').innerText.replace(/\s+/g, ' ').trim(), filas: document.querySelectorAll('#fin .fila:not(.tit)').length };
      }, gane);
      ok((gane ? /último en pie/i : /ganó la partida/i).test(f.t) && /Volvés a la sala en \d/.test(f.t) && f.filas === (gane ? 5 : 6), `${gane ? 'victoria' : 'derrota'}: ${f.filas} filas, "${f.t.slice(0, 60)}…"`);
      await espera(2600);
      const pr = await page.evaluate(() => { window.__game.hud.update(0.01); const e = document.querySelector('#fin .premio'); return { ancho: e?.querySelector('.gan-barra i').offsetWidth, t: e?.innerText.replace(/\s+/g, ' '), x: e?.querySelector('.gan-barra i').style.transform }; });
      ok(pr.ancho > 50 && (gane ? /\+185/.test(pr.t) && /Subiste al nivel 4/.test(pr.t) && /Victoria \+125/.test(pr.t) : /\+60/.test(pr.t) && /170 de 180 XP/.test(pr.t) && !/Victoria/.test(pr.t)), `lo ganado: "${pr.t}" (${pr.x})`);
      await captura(gane ? '5-victoria' : '6-derrota');
    }

    // nada se pisa con nada, en varios tamaños de pantalla
    await page.evaluate(() => { const g = window.__game; g.hud.reiniciar(); g.me.state = 'ground'; g.me.hp = 100; window.__inv({ hp: 82, shield: 45, sel: 0 }); window.__poner(); for (const a of ['ligera', 'media', 'pesada', 'cohetes', 'cartuchos']) g.hud.recogido({ kind: 'ammo', a, count: 30 }); const k = [...g.others.keys()]; for (let i = 0; i < 5; i++) g.hud.anotar({ id: k[i], by: k[i + 1], cause: 'rifle' }, 0); });
    for (const [w, h] of [[1920, 1080], [1366, 768], [1024, 768], [1280, 600]]) {
      await page.setViewportSize({ width: w, height: h });
      const choques = await page.evaluate(() => {
        const cajas = ['bars', 'inventario', 'ladoDer', 'pickupFeed', 'brujula'].map((id) => [id, document.getElementById(id).getBoundingClientRect()]).filter(([, r]) => r.width);
        const mal = [];
        for (const [a, r] of cajas) {
          if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) mal.push(`${a} se sale`);
          for (const [b, q] of cajas) if (a < b && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) mal.push(`${a} con ${b}`);
        }
        return mal;
      });
      ok(!choques.length, `en ${w} × ${h} nada se pisa${choques.length ? ': ' + choques.join(', ') : ''}`);
    }
    ok(!errores.length, `sin errores en la página${errores.length ? ': ' + errores.join(' | ') : ''}`);
  } finally { await browser.close(); s.cerrar(); }
}

console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
