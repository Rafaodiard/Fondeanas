// Con qué calidad arranca cada compu (calidad.js, clasificar): nombres reales de placas y navegadores que los esconden.
// Uso: node tools/rendimiento/equipo.mjs   → tiene que terminar con "todo OK".
const { clasificar, texturasALaMitad } = await import('../../public/js/calidad.js');
let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
const D3D = (n) => `ANGLE (X, ${n} (0x0000743F) Direct3D11 vs_5_0 ps_5_0, D3D11)`;
const casos = [
  // [qué, datos, tipo, nivel]
  ['Radeon RX de notebook, con el (TM) en el medio', { gpu: D3D('AMD Radeon(TM) RX 6550M'), nucleos: 12, memoria: 16 }, 'dedicada', 'alta'],
  ['GeForce', { gpu: D3D('NVIDIA GeForce RTX 3060'), nucleos: 12, memoria: 16 }, 'dedicada', 'alta'],
  ['i3 con Intel UHD y 6 GB (el navegador dice 4)', { gpu: D3D('Intel(R) UHD Graphics 620'), nucleos: 4, memoria: 4 }, 'integrada', 'muybaja'],
  ['i5 con Iris Xe', { gpu: D3D('Intel(R) Iris(R) Xe Graphics'), nucleos: 8, memoria: 16 }, 'integrada', 'baja'],
  ['Ryzen con gráficos integrados', { gpu: D3D('AMD Radeon(TM) Graphics'), nucleos: 12, memoria: 8 }, 'integrada', 'baja'],
  ['Ryzen viejo: "RX Vega 11 Graphics" también es integrada', { gpu: D3D('AMD Radeon(TM) RX Vega 11 Graphics'), nucleos: 8, memoria: 8 }, 'integrada', 'baja'],
  ['Intel Arc', { gpu: D3D('Intel(R) Arc(TM) A750 Graphics'), nucleos: 12, memoria: 16 }, 'dedicada', 'alta'],
  ['Windows sin placa', { gpu: D3D('Microsoft Basic Render Driver') }, 'software', 'minima'],
  ['Brave sin aceleración (esconde el nombre)', { gpu: 'Brave', sinPlaca: true }, 'software', 'minima'],
  ['Brave con placa dedicada', { gpu: 'Brave', ms: 2 }, 'desconocida', 'alta'],
  ['Brave en un i3', { gpu: 'Brave', ms: 20, nucleos: 4 }, 'desconocida', 'muybaja'],
  ['Placa con nombre raro que casi no anda', { gpu: 'Mozilla', ms: 90 }, 'desconocida', 'minima'],
  ['Celular', { gpu: 'Adreno (TM) 640', movil: true }, 'celular', 'muybaja'],
];
console.log('Calidad de arranque según la compu');
for (const [que, datos, tipo, nivel] of casos) { const r = clasificar(datos); ok(r.tipo === tipo && r.nivel === nivel, `${que}: ${r.tipo}, ${r.nivel}`); }
ok(texturasALaMitad('muybaja', { memoria: 8 }) && texturasALaMitad('alta', { memoria: 4 }) && !texturasALaMitad('alta', { memoria: 16 }), 'texturas a la mitad en calidades bajas o con poca memoria');
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
