// Deja comprimidos de antemano los archivos que sirve la página (brotli al máximo), en .comprimidos/. Lo corre Render al armar
// cada versión (render.yaml): así el servidor, que tiene 0,1 CPU, no comprime nada con gente jugando y se bajan menos datos.
// Sin esa carpeta todo anda igual: servidor/hosting.js comprime con gzip la primera vez que se pide cada archivo.
// Uso: node tools/hosting/comprimir.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { COMPRIMIBLE, COMPRIMIDOS, etagDe } from '../../servidor/hosting.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const brotli = promisify(zlib.brotliCompress), C = zlib.constants;
const carpetas = ['public', 'node_modules/three/build', 'node_modules/three/examples/jsm', 'node_modules/meshoptimizer', 'node_modules/three-mesh-bvh'];
const lista = carpetas.flatMap((c) => fs.readdirSync(path.join(raiz, c), { recursive: true }).map((f) => path.join(raiz, c, f)))
  .filter((f) => COMPRIMIBLE.has(path.extname(f)) && fs.statSync(f).isFile() && fs.statSync(f).size >= 1024);
fs.rmSync(COMPRIMIDOS, { recursive: true, force: true });
fs.mkdirSync(COMPRIMIDOS, { recursive: true });
let antes = 0, despues = 0;
const uno = async () => {
  for (let f; (f = lista.pop());) {
    const d = fs.readFileSync(f);
    const b = await brotli(d, { params: { [C.BROTLI_PARAM_QUALITY]: 11, [C.BROTLI_PARAM_LGWIN]: 22, [C.BROTLI_PARAM_SIZE_HINT]: d.length } });
    antes += d.length; despues += Math.min(b.length, d.length);
    if (b.length < d.length) fs.writeFileSync(path.join(COMPRIMIDOS, `${etagDe(d)}.br`), b);
  }
};
const n = lista.length;
await Promise.all([uno(), uno(), uno(), uno()]);
console.log(`${n} archivos comprimidos: de ${(antes / 1e6).toFixed(1)} a ${(despues / 1e6).toFixed(1)} MB`);
