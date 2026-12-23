// Prueba de la cuenta única en el navegador: crear la cuenta en la portada, amigos, invitación, entrar a la sala del amigo
// en el battle royale con la misma sesión, y cerrar sesión en otra pestaña.
// Uso: node tools/cuentas/navegador.mjs → "todo OK". CAPTURAS=carpeta guarda capturas.
import { createRequire } from 'node:module';
import { levantar, cliente, espera } from '../util_servidor.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : 'FALLA', m); if (!c) fallas++; };
const s = await levantar(), B = `http://localhost:${s.PORT}`;
const api = async (ruta, tk, cuerpo) => (await fetch(`${B}/api/${ruta}`, { method: cuerpo ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: cuerpo && JSON.stringify(cuerpo) })).json();
const beto = (await api('registro', '', { usuario: 'Beto_07', clave: 'secreta1' })).token;
const nav = await chromium.launch(), ctx = await nav.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage();
const errores = [];
p.on('pageerror', (e) => errores.push(e.message));
const foto = (n) => process.env.CAPTURAS && p.screenshot({ path: `${process.env.CAPTURAS}/${n}.png` });
try {
  console.log('Portada');
  await p.goto(B);
  await p.click('#cuenta >> text=Crear cuenta');
  await p.fill('[name=usuario]', 'Beto_07'); await p.fill('[name=clave]', 'secreta1'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('.c-error')?.textContent);
  ok(/existe/.test(await p.textContent('.c-error')), 'un usuario repetido lo dice en la ventana');
  await p.fill('[name=usuario]', 'Ana'); await foto('crear-cuenta'); await p.keyboard.press('Enter');
  await p.waitForSelector('.c-pavos');
  ok((await p.textContent('#cuenta')).includes('1.000') && !await p.$('.c-ventana'), 'crea la cuenta y muestra los pavos');
  await p.click('.c-usuario'); await p.click('text=Cambiar contraseña');
  await p.fill('[name=actual]', 'secreta1'); await p.fill('[name=nueva]', 'otra-clave-7'); await p.keyboard.press('Enter');
  await p.waitForSelector('.c-ventana', { state: 'detached' });
  ok((await api('entrar', '', { usuario: 'Ana', clave: 'otra-clave-7' })).ok && await p.evaluate(async () => (await (await import('/cuenta/sesion.js')).sesion.api('cuenta')).ok), 'cambia la contraseña y sigue adentro');
  await api('amigos/pedir', beto, { usuario: 'ana' });
  await p.click('.c-amigos'); await p.click('[aria-label="Aceptar Beto_07"]');
  await p.waitForSelector('text=Tus amigos (1)');
  await p.fill('.c-agregar input', 'nadie_99'); await p.keyboard.press('Enter'); await p.waitForSelector('.c-aviso.mal');
  ok(/No existe/.test(await p.textContent('.c-aviso')), 'acepta un pedido, y avisa si el usuario no existe');
  const c = await cliente(s.PORT);
  c.send({ t: 'create', token: beto });
  const sala = (await c.hasta((m) => m.t === 'welcome')).room.code;
  await api('amigos/invitar', beto, { usuario: 'Ana' });
  await p.keyboard.press('Escape');
  ok(!await p.$('.c-panel'), 'Escape cierra el panel');
  await p.reload(); await p.waitForSelector('.c-invitacion'); await espera(400); await foto('invitacion');
  ok((await p.textContent('.c-invitacion')).includes('Beto_07'), 'llega la invitación');
  await p.setViewportSize({ width: 390, height: 800 });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'en el celular no se sale de la pantalla');
  await p.setViewportSize({ width: 1280, height: 800 });

  console.log('Battle royale');
  await p.click('.c-invitacion .c-unirme');
  await p.waitForSelector('#lobby:not(.hidden) .c-amigos', { timeout: 240_000 });
  ok(await p.evaluate(() => window.__menu.sesion.cuenta?.usuario) === 'Ana' && (await p.textContent('#roomCode')).includes(sala), 'con la misma sesión, directo a la sala del amigo');
  await p.click('#lobby .c-amigos'); await p.waitForSelector('text=En tu sala'); await espera(400); await foto('sala');
  ok(true, 'el panel de la sala dice que está con él');
  await p.keyboard.press('Escape');
  const q = await ctx.newPage();
  await q.goto(B); await q.click('.c-usuario'); await q.click('text=Cerrar sesión');
  await p.waitForFunction(() => !window.__menu.sesion.cuenta, null, { timeout: 10_000 });
  ok(await q.isVisible('#cuenta >> text=Entrar'), 'cerrar sesión en una pestaña la cierra en las demás');
  c.ws.close();
  ok(!errores.length, `sin errores en la página ${errores.join(' | ')}`);
} catch (e) { ok(false, e.message); } finally { await nav.close(); s.cerrar(); }
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
