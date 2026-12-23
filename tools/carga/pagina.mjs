// Lo que baja el navegador al abrir un juego, sin navegador: sigue los import, estilos y modelos desde la página.
import http from 'node:http';

const pedir = (puerto, ruta, agent, headers) => new Promise((ok, mal) => {
  const r = http.get({ host: '127.0.0.1', port: puerto, path: ruta, agent, headers }, (res) => {
    const l = []; let n = 0;
    res.on('data', (d) => { n += d.length; l.push(d); });
    res.on('end', () => ok({ estado: res.statusCode, etag: res.headers.etag, bytes: n, cuerpo: Buffer.concat(l) }));
  });
  r.on('error', mal);
});

/** Las direcciones de todos los archivos que usa una página, con su ETag. */
export async function archivosDe(puerto, pagina = '/salto-final') {
  const agent = new http.Agent({ keepAlive: true, maxSockets: 6 }), listos = new Map(), cola = [pagina];
  const html = String((await pedir(puerto, pagina, agent, {})).cuerpo);
  const mapa = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)?.[1] || '{"imports":{}}').imports;
  const resolver = (dir, de) => {
    if (/^(data|https?|blob):/.test(dir)) return null;
    for (const [k, v] of Object.entries(mapa)) if (dir === k || (k.endsWith('/') && dir.startsWith(k))) return new URL(v + dir.slice(k.length), 'http://x' + pagina).pathname;
    return /^[./]/.test(dir) || de === pagina ? new URL(dir, 'http://x' + de).pathname : null;
  };
  while (cola.length) {
    const ruta = cola.pop();
    if (!ruta || listos.has(ruta)) continue;
    const r = await pedir(puerto, ruta, agent, {});
    if (r.estado !== 200) continue;
    listos.set(ruta, r.etag);
    const tx = /\.(js|css)$/.test(ruta) || ruta === pagina ? String(r.cuerpo) : '';
    if (ruta === pagina) for (const m of tx.matchAll(/(?:src|href)="([^"#]+\.(?:js|css|woff2|jpg|png|svg))"/g)) cola.push(resolver(m[1], pagina));
    if (ruta.endsWith('.js')) for (const m of tx.matchAll(/(?:^|[\s;}])(?:import|export)\s*(?:[\w*{][^'";]*?from\s*)?['"]([^'"]+)['"]/g)) cola.push(resolver(m[1], ruta));
    if (ruta.endsWith('/assets.js')) for (const m of String(r.cuerpo).match(/const FILES = [^\n]*|const CLIPS_HEROE = [^\n]*/g).join().matchAll(/'(\w+)'/g)) cola.push(`/models/${m[1]}.glb`);
  }
  agent.destroy();
  return listos;
}

/** Una visita: pide todo con 6 conexiones, como un navegador. repetida: ya lo tiene guardado. sinModelos: salen de jsDelivr. */
export async function visitar(puerto, archivos, { repetida = false, sinModelos = false } = {}) {
  const agent = new http.Agent({ keepAlive: true, maxSockets: 6 }), t = performance.now();
  let bytes = 0;
  const l = [...archivos].filter(([r]) => !sinModelos || !r.endsWith('.glb'));
  await Promise.all(l.map(async ([ruta, etag]) => {
    const r = await pedir(puerto, ruta, agent, { 'Accept-Encoding': 'gzip, br', ...(repetida ? { 'If-None-Match': etag } : {}) });
    bytes += r.bytes + 250; // 250: encabezados
  }));
  agent.destroy();
  return { ms: performance.now() - t, bytes, pedidos: l.length };
}
