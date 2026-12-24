// La pantalla de cada juego: montar(mesa) dibuja en mesa.pano y mesa.pie (ver mesa.js).
import ruleta from './ruleta.js';
import blackjack from './blackjack.js';
import tragamonedas from './tragamonedas.js';
import poker from './poker.js';
import dados from './dados.js';
import bacara from './bacara.js';

export const MESAS = { ruleta, blackjack, tragamonedas, poker, dados, bacara };
