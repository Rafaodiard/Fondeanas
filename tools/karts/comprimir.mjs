// Comprime un GLB de Kartazo con meshopt (posiciones y normales en enteros). Uso: node comprimir.mjs entra.glb sale.glb
// Necesita: npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 (en la raíz del repo).
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

await MeshoptEncoder.ready;
const [,, entra, sale] = process.argv;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(entra);
await doc.transform(dedup(), prune({ keepAttributes: true }), weld(), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeGeneric: 8, pattern: /^(POSITION|NORMAL|COLOR_0|_MAT)$/i }), reorder({ encoder: MeshoptEncoder }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(sale, doc);
console.log(sale, (fs.statSync(sale).size / 1024).toFixed(0), 'KB');
