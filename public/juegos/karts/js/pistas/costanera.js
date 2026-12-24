// Costanera: pueblo de playa a la mañana. Rambla, subida al faro, calles del pueblo y muelle de madera sobre el mar.
export default {
  id: 'costanera', nombre: 'Costanera', lugar: 'Playa y muelle', dificultad: 1, vueltas: 3, ancho: 15, margen: 5, piso: 'asfalto', afuera: 'arena', hondo: 5,
  largada: 0.6, escala: 1.5,
  eje: [
    [-70, 122, 0.5], [-10, 124, 0.5], [60, 121, 0.5], [122, 104, 1], [160, 62, 3.5], [158, 10, 7.5], [124, -24, 10], [82, -16, 10.5], [62, 20, 9], [24, 40, 6.5],
    [-18, 18, 5], [-18, -34, 4], [18, -80, 3], [10, -128, 2.4], [-44, -148, 2.4], [-100, -124, 2.4], [-124, -66, 2.4], [-104, -12, 3], [-128, 42, 3.5], [-150, 88, 1.5], [-122, 116, 0.6],
  ],
  tramos: [
    { de: 13.1, a: 15.7, puente: true, piso: 'madera', margen: 0.6, abierto: false },
    { de: 13.9, a: 14.9, puente: true, piso: 'madera', margen: 0.4, abierto: true },
    { de: 8.2, a: 11.6, margen: 2.2 }, { de: 14.65, a: 15.3, hueco: true },
  ],
  ramas: [{ ancho: 7, piso: 'arena', blando: true, puntos: [[161, 44, 4.6], [140, 26, 6.4], [112, 22, 8.2], [86, 28, 9], [64, 24, 8.9], [44, 30, 7.8]] }],
  rampas: [{ u: 14.45, ancho: 16.5, largo: 8, alto: 2.2, planeo: 7 }, { u: 17.75, ancho: 15, largo: 7, alto: 1.7 }, { rama: 1, u: 1.6, largo: 5, alto: 1.4 }],
  turbos: [{ u: 2.2, d: -3.5 }, { u: 2.2, d: 3.5 }, { u: 7.2, d: -3 }, { u: 14.15, d: -3 }, { u: 14.15, d: 3 }, { u: 19.3, d: 3 }],
  cajas: [{ u: 2.75, n: 6 }, { u: 9.3, n: 5 }, { u: 15.62, n: 5 }, { u: 18.55, n: 5 }, { rama: 1, u: 2.6, n: 2, ancho: 3 }],
  moviles: [{ tipo: 'pelota', u: 3.25, n: 2, sep: 15, salto: 0.4 }, { tipo: 'pelota', u: 11.55, T: 6 }, { tipo: 'pelota', u: 20.25, n: 2, sep: 13, salto: 0.35 }],
  alfajores: [{ u: 1.3, d: 0, n: 6 }, { u: 4.2, d: -4, n: 6 }, { u: 6.3, d: 4, n: 5 }, { u: 11, d: 3, n: 6, dd: -1 }, { u: 14.66, d: 0, n: 8, sep: 4.6, arco: 4, alto: 2.4 }, { u: 16.4, d: -3, n: 6, dd: 1 }, { u: 17.85, d: 0, n: 6, sep: 4, arco: 2.6, alto: 1.4 }],
};
