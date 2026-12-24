// Feria: parque de diversiones de noche. La pista se cruza a sí misma por un puente de luces y pasa por la vuelta al mundo.
export default {
  id: 'feria', nombre: 'Feria nocturna', lugar: 'Luces y juegos', dificultad: 3, vueltas: 3, ancho: 14.5, margen: 3, piso: 'asfalto', afuera: 'pasto', hondo: 6,
  largada: 0.5, escala: 1.25,
  eje: [
    [-40, 108, 1], [14, 110, 1], [66, 102, 1], [106, 70, 1], [112, 22, 1.5], [78, -12, 3.5], [32, -22, 7.5], [-14, -20, 9.5], [-58, -24, 8], [-104, -44, 4.5], [-134, -90, 2],
    [-104, -128, 1], [-52, -122, 1], [-22, -84, 1], [-20, -40, 0.8], [-16, 4, 0.8], [-34, 42, 1.2], [-82, 40, 2], [-124, 8, 3], [-154, 42, 3], [-138, 88, 2], [-94, 106, 1],
  ],
  tramos: [
    { de: 8.08, a: 8.58, hueco: true },
    { de: 5.6, a: 8.6, puente: true, piso: 'metal', margen: 0.6 }, { de: 10.6, a: 13.4, margen: 2 }, { de: 17.6, a: 19.8, margen: 2, peralte: undefined },
  ],
  ramas: [{ ancho: 6.5, piso: 'pasto', blando: true, puntos: [[-112, -52, 4], [-102, -76, 2.6], [-84, -94, 1.6], [-62, -100, 1.2], [-38, -98, 1.1]] }],
  rampas: [{ u: 7.88, ancho: 15.5, largo: 8, alto: 2, planeo: 5 }, { u: 1.7, d: -3.6, ancho: 6, largo: 6, alto: 1.7 }, { u: 14.5, ancho: 14, largo: 7, alto: 1.9 }, { u: 20.7, d: 3.4, ancho: 6, largo: 6, alto: 1.6 }],
  turbos: [{ u: 2.6, d: 3 }, { u: 5.3, d: -3 }, { u: 5.3, d: 3 }, { u: 7.55, d: -3 }, { u: 7.55, d: 3 }, { u: 14.1, d: 0 }, { u: 18.1, d: -3 }],
  cajas: [{ u: 1.35, n: 6 }, { u: 4.4, n: 5 }, { u: 7.1, n: 5 }, { u: 12.7, n: 5 }, { u: 17.2, n: 5 }],
  moviles: [{ tipo: 'pelota', u: 3.55, n: 2, sep: 13, salto: 0.4 }, { tipo: 'auto', u: 9.5, d: -3, n: 2, sep: 0, salto: 0.5 }, { tipo: 'auto', u: 11.6, d: 3, n: 2, sep: 0, salto: 0.5 }, { tipo: 'auto', u: 16.45, d: -2.8, n: 2, sep: 0, salto: 0.5 }],
  alfajores: [{ u: 0.8, d: 3, n: 6 }, { u: 3.2, d: -4, n: 6, dd: 0.8 }, { u: 6.1, d: 0, n: 7 }, { u: 8.1, d: 0, n: 7, sep: 4.6, arco: 2.5, alto: 2.2 }, { u: 10.4, d: 4, n: 6, dd: -0.6 }, { u: 14.6, d: 0, n: 7, sep: 4.4, arco: 3, alto: 1.8 }, { u: 18.6, d: -4, n: 6 }],
};
