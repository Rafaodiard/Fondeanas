// Dónde va cada mesa en cada piso. [juego, x, z, giro]: con giro 0 la mesa mira a +z (quien juega se para de ese lado).
// Cada piso tiene los juegos de los anteriores y suma los suyos, que van a la vista. tools/casino/planos.mjs revisa que nada se pise.
const P = Math.PI, O = P / 2, L = -P / 2; // O: contra la pared del oeste · L: contra la del este
export const PLANOS = {
  1: { ancho: 30, largo: 24, alto: 4.8, mesas: [
    ['tragamonedas', -14.3, -4.5, O], ['poker', -14.3, 4.5, O], ['ruleta', -7.2, -6, 0], ['dados', -7.2, 6.2, P], ['blackjack', 7.2, -6, 0], ['bacara', 7.2, 6.2, P]] },
  2: { ancho: 38, largo: 30, alto: 5, mesas: [
    ['carpinchos', 16.9, 0, L], ['lluvia', -9, -14.5, 0], ['rueda', 9, -14.5, 0],
    ['tragamonedas', -18.3, -5, O], ['poker', -18.3, 5, O], ['ruleta', -9.5, -3.6, 0], ['dados', -9.5, 8, P], ['blackjack', 8.4, -4.4, 0], ['bacara', 8.4, 8, P]] },
  3: { ancho: 44, largo: 34, alto: 4.8, mesas: [
    ['baldosas', 0, 1.5, 0], ['globo', -10.5, -13.6, 0], ['mayormenor', 10, -10.5, 0],
    ['carpinchos', 19.9, 2, L], ['lluvia', -21.5, -8, O], ['rueda', 12, 16.5, P], ['tragamonedas', -21.3, 2, O], ['poker', -21.3, 10, O],
    ['ruleta', -12, -3.6, 0], ['dados', -12, 9, P], ['blackjack', 11.5, -2.4, 0], ['bacara', 11, 8, P]] },
  4: { ancho: 52, largo: 40, alto: 6.4, mesas: [
    ['vaca', 0, 1.5, 0], ['gallina', -11, -12, 0], ['pulpo', 11.5, -18.6, 0],
    ['baldosas', 0, 13.8, P], ['globo', -22.5, -14, O], ['mayormenor', 13, -9.5, 0], ['carpinchos', 23.9, 2, L], ['lluvia', -25.5, -4.5, O], ['rueda', 14, 19.5, P], ['tragamonedas', -25.3, 4, O], ['poker', -25.3, 12, O],
    ['ruleta', -13, -2.6, 0], ['dados', -13, 10, P], ['blackjack', 13.5, -1, 0], ['bacara', 13.5, 10.5, P]] },
  5: { ancho: 58, largo: 46, alto: 0, mesas: [
    ['constelacion', -12, -22, 0], ['tarot', 9.5, -15.5, 0], ['parca', -9.5, -10.5, 0],
    ['vaca', 20, -14, 0], ['gallina', 0, 9, 0], ['pulpo', 21, -21.6, 0], ['baldosas', 0, 17, P], ['globo', -25.5, -15, O], ['mayormenor', 9, -5.5, 0], ['carpinchos', 26.9, 3, L],
    ['lluvia', -28.5, -5.5, O], ['rueda', 14, 22.5, P], ['tragamonedas', -28.3, 4, O], ['poker', -28.3, 12, O], ['ruleta', -15, 0, 0], ['dados', -15, 13, P], ['blackjack', 14.5, 1, 0], ['bacara', 14.5, 12.5, P]] },
};
// El lugar que ocupa cada mesa [ancho, fondo], sin contar a quien juega
export const TAMANO = { ruleta: [4.2, 2.6], blackjack: [2.8, 2.4], tragamonedas: [4.6, 1.2], poker: [3.6, 1.2], dados: [3.8, 2.8], bacara: [3.2, 2.6], carpinchos: [11, 4], lluvia: [3.4, 0.9], rueda: [3.8, 0.9],
  globo: [3.4, 3.2], baldosas: [7.4, 7.4], mayormenor: [2.8, 2.4], vaca: [7.6, 7.6], gallina: [4.6, 2.2], pulpo: [5, 2.6], tarot: [3.4, 3.2], parca: [3.2, 2.8], constelacion: [6, 1.4] };
