// ¿Se llega a jsDelivr desde esta red? Si se llega, los modelos y sonidos bajan de ahí y no gastan los datos del servidor
// (servidor/cdn.js redirige a quien tiene la cookie `cdn`). Alcanza con importar este archivo; quien quiera esperar la
// respuesta antes de pedir los modelos: await cdnListo (nunca tarda más de ESPERA y nunca falla).
const ESPERA = 1500; // ms

async function probar() {
  const corta = AbortSignal.timeout(ESPERA);
  const r = await fetch('/cdn.json', { signal: corta });
  if (r.status !== 200) return false;
  const { version, prueba, bytes } = await r.json();
  if (document.cookie.split(/;\s*/).includes(`cdn=${version}`)) return true;
  const d = await fetch(prueba, { signal: corta, credentials: 'omit' });
  if (!d.ok || (await d.arrayBuffer()).byteLength !== bytes) return false;
  document.cookie = `cdn=${version}; path=/; max-age=43200; samesite=lax`;
  return true;
}
export const cdnListo = probar().catch(() => false);
/** Falló un archivo de jsDelivr: no usarlo más por ahora. */
export function sinCdn() { document.cookie = 'cdn=; path=/; max-age=0'; }
/** Un modelo con un GLTFLoader: espera la prueba y, si falla el de afuera, lo pide de nuevo a este servidor. */
export async function traerModelo(loader, ruta) {
  await cdnListo;
  return loader.loadAsync(ruta).catch(() => { sinCdn(); return loader.loadAsync(`${ruta}?local`); });
}
