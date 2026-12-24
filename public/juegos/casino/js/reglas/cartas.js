// Cartas: un número de 0 a 51. palo = 0 picas, 1 corazones, 2 tréboles, 3 diamantes; valor = 1 (as) … 13 (rey).
export const palo = (c) => Math.floor(c / 13);
export const valor = (c) => (c % 13) + 1;
export const mazo = (azar, cuantos = 1) => azar.mezclar(Array.from({ length: 52 * cuantos }, (_, i) => i % 52));
export const letra = (c) => ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][valor(c)];
