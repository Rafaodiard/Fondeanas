// Saca de public/models/skins.glb lo que ya no se usa: los nodos que ahora están en accesorios.glb y los accesorios y picos que ningún
// traje, mochila ni pico del catálogo nombra. Lo demás queda tal cual. Se puede correr las veces que haga falta.
//   TALLER=/carpeta node tools/blender/skins_podar.mjs        (TALLER: donde están @gltf-transform y meshoptimizer)
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const req = createRequire(path.join(process.env.TALLER || '/tmp/taller_accesorios', 'x.js')), traer = (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await traer('@gltf-transform/core'), { ALL_EXTENSIONS } = await traer('@gltf-transform/extensions'), { prune } = await traer('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = await traer('meshoptimizer');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), M = path.join(RAIZ, 'public/models'), { SKINS } = await import(path.join(RAIZ, 'public/js/skins.js'));
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(`${M}/skins.glb`), nuevos = new Set((await io.read(`${M}/accesorios.glb`)).getRoot().listNodes().map((n) => n.getName())), usa = new Set();
for (const s of SKINS) { if (s.modelo) usa.add(s.modelo).add(`acc_${s.modelo}`); for (const id of Object.keys(s.look?.acc || {})) usa.add(`acc_${id}`).add(`acc_${id}_L`).add(`acc_${id}_R`); }
const fuera = doc.getRoot().listNodes().filter((n) => /^(acc|pico)_/.test(n.getName()) && (nuevos.has(n.getName()) || !usa.has(n.getName())));
console.log(`salen ${fuera.length}: ${fuera.map((n) => n.getName()).join(' ')}`);
for (const n of fuera) n.dispose();
await doc.transform(prune()); await io.write(`${M}/skins.glb`, doc);
