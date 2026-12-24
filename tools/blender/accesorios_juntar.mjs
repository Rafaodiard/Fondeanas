// Achica un GLB con EXT_meshopt_compression de muchos nodos chicos: gltf-transform deja una vista de datos por atributo de cada pieza
// (el índice en JSON pesa casi tanto como la geometría); esto las junta en una sola por tipo de dato, sin tocar los números.
//   TALLER=/carpeta node tools/blender/accesorios_juntar.mjs archivo.glb        (lo pisa; usa el meshoptimizer del taller)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const req = createRequire(path.join(process.env.TALLER || '/tmp/taller_accesorios', 'x.js')), { MeshoptDecoder, MeshoptEncoder } = req('meshoptimizer'), EXT = 'EXT_meshopt_compression';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const archivo = process.argv[2], glb = fs.readFileSync(archivo), nj = glb.readUInt32LE(12), j = JSON.parse(glb.subarray(20, 20 + nj).toString()), bin = glb.subarray(28 + nj), grupos = new Map(), de = [];
j.bufferViews.forEach((v, i) => {
  const e = v.extensions[EXT], cl = [e.mode, e.byteStride, e.filter, v.target].join(), datos = new Uint8Array(e.count * e.byteStride);
  MeshoptDecoder.decodeGltfBuffer(datos, e.count, e.byteStride, bin.subarray(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength), e.mode, 'NONE');     // sin el filtro: vuelve a salir igual
  if (!grupos.has(cl)) grupos.set(cl, { v, e, partes: [], n: 0 });
  const g = grupos.get(cl); de[i] = [g, g.n * e.byteStride]; g.partes.push(datos); g.n += e.count;
});
const G = [...grupos.values()], salen = []; let en = 0, suelto = 0;
j.bufferViews = G.map(({ v, e, partes, n }) => {
  const c = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(Buffer.concat(partes)), n, e.byteStride, e.mode), largo = n * e.byteStride, r = { buffer: 1, byteOffset: suelto, byteLength: largo, target: v.target };
  if (v.byteStride) r.byteStride = v.byteStride;
  r.extensions = { [EXT]: { buffer: 0, byteOffset: en, byteLength: c.length, mode: e.mode, byteStride: e.byteStride, count: n, ...(e.filter && { filter: e.filter }) } };
  salen.push(c, Buffer.alloc(-c.length & 3)); en += c.length + (-c.length & 3); suelto += largo + (-largo & 3); return r;
});
for (const a of j.accessors) { const [g, o] = de[a.bufferView]; a.bufferView = G.indexOf(g); a.byteOffset = (a.byteOffset || 0) + o; if (!a.byteOffset) delete a.byteOffset; if (!a.normalized) delete a.normalized; }
j.buffers[0].byteLength = en; j.buffers[1].byteLength = suelto;
let txt = Buffer.from(JSON.stringify(j)); txt = Buffer.concat([txt, Buffer.alloc(-txt.length & 3, 32)]);
const cab = Buffer.alloc(20), b = Buffer.alloc(8); cab.write('glTF'); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + txt.length + en, 8); cab.writeUInt32LE(txt.length, 12); cab.write('JSON', 16); b.writeUInt32LE(en, 0); b.write('BIN\0', 4);
fs.writeFileSync(archivo, Buffer.concat([cab, txt, b, ...salen])); console.log(`${path.basename(archivo)}: ${glb.length} -> ${28 + txt.length + en} bytes`);
