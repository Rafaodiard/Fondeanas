// Reduce una malla cuidando normales y colores (meshoptimizer). Lo llama cabezas_base.py: node cabezas_reducir.mjs entrada salida
// Entrada: JSON { v, i, meta, na, pesos } en la primera línea y después posiciones f32, atributos f32 e índices u32.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { MeshoptSimplifier } = await import(createRequire((process.env.TALLER || '.') + '/').resolve('meshoptimizer'));
await MeshoptSimplifier.ready;
const [, , entrada, salida] = process.argv, b = fs.readFileSync(entrada), fin = b.indexOf(10), q = JSON.parse(b.subarray(0, fin).toString()), d = b.buffer.slice(b.byteOffset + fin + 1, b.byteOffset + b.length);
const P = new Float32Array(d, 0, q.v * 3), A = new Float32Array(d, q.v * 12, q.v * q.na), I = new Uint32Array(d, q.v * (12 + 4 * q.na), q.i);
const [r, err] = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, A, q.na, q.pesos, null, Math.min(q.i, q.meta * 3), 1, ['Prune', 'RegularizeLight']);
fs.writeFileSync(salida, Buffer.from(r.buffer, r.byteOffset, r.byteLength));
if (process.env.CUENTA) console.log(`   reducida ${q.i / 3} -> ${r.length / 3} (error ${err.toFixed(4)})`);
