// Catálogo de skins (compartido entre cliente y servidor, sin dependencias).
// Cada skin es cosmética: todas usan el mismo esqueleto, el mismo tamaño y la misma hitbox (la del servidor), así
// ninguna da ventaja. Lo que cambia es el aspecto:
//   personaje  traje: colores por zona del héroe, patrones, efectos y accesorios modelados (cascos, cabezas, colas)
//   mochila    lo que va colgado en la espalda
//   pico       el pico (modelos nuevos de skins.glb o el de armas.glb con otro acabado)
//   planeador  la tela del paracaídas
//   envoltorio el acabado de las armas
//   baile      un baile (clip del héroe en animaciones_bailes.glb, tools/blender/heroe_bailes.py) con su música
//              (public/js/musica.js). Se equipan hasta RANURAS_BAILE en la ruleta (equipo.bailes) y se bailan con B.
// El aspecto ("look") lo interpreta public/js/aspecto.js:
//   zonas del héroe: chaleco, pantalon, camisa (y guantes/rodilleras), bufanda, cuero (botas, cinturones y pelo), piel
//   patron:  { tipo, a, b, c, esc, en: [zonas] }   tipos: camo, rayas, cuadros, manchas, escamas, vendas, circuito,
//            pelaje, lunares, degrade, llamas
//   brillo:  { tipo, color, fuerza, esc, en: [zonas] }   tipos: holo, lava, galaxia, neon, pulso
//   acabado: { tipo: 'oro' | 'cromo', en: [zonas] }   (metálico)
//   acc:     { idDelAccesorio: { A, B, C, D, Ojo, Luz, Metal, Vidrio } }   colores de cada material del modelo
//   'acc' en una lista "en" aplica el patrón/brillo/acabado también al material A de los accesorios.
// incluye: id de una mochila que viene con el traje (se agrega a la cuenta al conseguirlo).

import { RARITIES } from './items.js';

export const RAREZAS = RARITIES; // misma clasificación (y colores) que el loot: Común … Legendaria

export const TIPOS = {
  personaje: { nombre: 'Trajes', uno: 'Traje', icono: '🧍' },
  mochila: { nombre: 'Mochilas', uno: 'Mochila', icono: '🎒' },
  pico: { nombre: 'Picos', uno: 'Pico', icono: '⛏' },
  planeador: { nombre: 'Planeadores', uno: 'Planeador', icono: '🪂' },
  envoltorio: { nombre: 'Envoltorios', uno: 'Envoltorio', icono: '🎨' },
  baile: { nombre: 'Bailes', uno: 'Baile', icono: '💃' },
};
export const ORDEN_TIPOS = ['personaje', 'mochila', 'pico', 'planeador', 'envoltorio', 'baile'];

// Precio en pavos por tipo y rareza (Común, Poco común, Rara, Épica, Legendaria).
export const PRECIOS = {
  personaje: [400, 700, 1000, 1500, 2200],
  mochila: [150, 300, 500, 750, 1100],
  pico: [200, 400, 600, 900, 1300],
  planeador: [200, 400, 600, 900, 1300],
  envoltorio: [100, 250, 400, 600, 900],
  baile: [150, 300, 500, 800, 1200],
};

const TODO = ['chaleco', 'pantalon', 'camisa', 'bufanda', 'cuero', 'piel'];
const ROPA = ['chaleco', 'pantalon', 'camisa', 'bufanda'];

// ---------------------------------------------------------------------------------------------------------------
// TRAJES. tag: humano | monstruo | animal | robot (las cajas filtran por tag)
const TRAJES = [
  // ---- humanos ----
  { id: 'recluta', nombre: 'Recluta', rareza: 0, tag: 'humano', gratis: true, desc: 'El de siempre. El chaleco toma el color que te toca en la sala.', look: { chalecoJugador: true } },
  { id: 'explorador', nombre: 'Exploradora de Médanos', rareza: 0, tag: 'humano', desc: 'Conoce cada duna de la isla.', look: {
    cuerpo: 'f', peinado: 'trenza', pelo: '#6b3f1f', ocultar: ['chaleco', 'rodilleras'], mangas: 'largas', manga: '#c9a66b',
    camisa: '#f1e6cc', ruedos: '#a8874f', pantalon: '#7a6b48', bufanda: '#b5652b', guantes: '#6b4a2a', botas: '#5a3a20', correas: '#5a3a20', ojos: '#4a7a3a', coletero: '#b5652b',
    ropa: { campera: { A: '#a98452', B: '#5a3a20', Metal: '#d4af37' } },
    acc: { gorra: { A: '#dcb878', B: '#7c5226', C: '#4a2f18', D: '#ffb52e', Metal: '#d4af37' },
      pecho_brujula: { B: '#6b3f1e', C: '#4a5a3a', D: '#fff6e0', Ojo: '#d62828', Vidrio: '#5ab0c8', Metal: '#d4af37' }, cad_rinonera: { A: '#b5652b', B: '#6b3f1e', C: '#4a6b4a', Metal: '#d4af37' }, lumbar_rollo: { A: '#b5452b', B: '#6b3f1e', C: '#e8c98a', D: '#f1e6cc', Metal: '#d4af37' } } } },
  { id: 'surfista', nombre: 'Surfista Turquesa', rareza: 0, tag: 'humano', desc: 'Llega a la isla en tabla, no en bus.', look: {
    cuerpo: 'f', peinado: 'cola', pelo: '#e3b862', ocultar: ['tactico', 'guantes', 'cargo'], mangas: 'sin',
    camisa: '#2ec4b6', ruedos: '#fefae0', pantalon: '#f4a261', botas: '#fefae0', suelas: '#2ec4b6', cordones: '#2ec4b6', cinturon: '#fefae0', piel: '#d3956b', ojos: '#2f86a8', coletero: '#ffd23f',
    patron: { tipo: 'rayas', a: '#2ec4b6', b: '#fefae0', esc: 9, en: ['camisa'] },
    acc: { lentes: { Vidrio: '#2a1a40', Metal: '#ffc93a' },
      pecho_caracoles: { A: '#fff4e0', B: '#6b3a1e', C: '#6b3a1e', D: '#ffb48a' }, espalda_tabla: { A: '#ff6f59', B: '#fefae0', C: '#1f3a4a', D: '#2ec4b6' }, pierna_tobillera: { A: '#1f3a4a', B: '#ffd23f', C: '#1f3a4a' } } } },
  { id: 'lenador', nombre: 'Leñador del Norte', rareza: 1, tag: 'humano', desc: 'Corta un pino de tres golpes.', look: {
    complexion: 'robusto', peinado: 'corto', ocultar: ['tactico'], mangas: 'largas', manga: '#b22222',
    pantalon: '#2f4b7c', camisa: '#b22222', ruedos: '#1a1a1a', cuero: '#6b3a1e', pelo: '#7a3b12', barba: '#7a3b12', guantes: '#8a6236',
    ropa: { recto: { A: '#2f4b7c', B: '#263c63' } },
    patron: { tipo: 'cuadros', a: '#b22222', b: '#1a1a1a', esc: 11, en: ['camisa'] },
    acc: { gorro_lana: { A: '#2f7a42', B: '#f6f1e2', C: '#7a4420' },
      pecho_arnes: { A: '#8a4f22', B: '#f0d9a8', Metal: '#d4af37' }, espalda_hacha: { A: '#c0241c', B: '#c08a4a', C: '#4a2c16', Metal: '#c9d0d8' } } } },
  { id: 'punk', nombre: 'Punk Fucsia', rareza: 1, tag: 'humano', desc: 'Tres acordes y una cresta.', look: {
    cuerpo: 'f', peinado: null, pelo: '#2a1626', ocultar: ['tactico', 'cargo'],
    pantalon: '#3a1f5c', camisa: '#ff2fa0', guantes: '#17171b', botas: '#17171b', cordones: '#ff2fa0', cinturon: '#17171b', piel: '#f0c3a0', ojos: '#8a4fd0',
    ropa: { campera: { A: '#1b1b21', B: '#ff2fa0', C: '#1b1b21', Metal: '#e6e6ec' } },
    acc: { mohicano: { A: '#ff2fa0' }, lentes: { Vidrio: '#0b0b0b', Metal: '#dddddd' },
      hombro_pinchos: { A: '#26262e', Metal: '#e6e6ec' }, cad_cadenas: { A: '#17171b', Metal: '#e6e6ec' }, antebrazo_pinchos: { A: '#ff2fa0', Metal: '#e6e6ec' } } } },
  { id: 'bombero', nombre: 'Bombera de Altoplaza', rareza: 1, tag: 'humano', desc: 'Apaga incendios, prende partidas.', look: {
    cuerpo: 'f', peinado: 'trenza', pelo: '#a8481e', ocultar: ['tactico'], mangas: 'largas', manga: '#4f4a3a',
    pantalon: '#4f4a3a', camisa: '#c0392b', ruedos: '#c0392b', guantes: '#c0392b', botas: '#1f1f22', suelas: '#e8c83a', cordones: '#e8c83a', cinturon: '#c0392b', metal: '#d4af37', ojos: '#4f8a3f', coletero: '#c0392b',
    ropa: { campera: { A: '#4f4a3a', B: '#c0392b', C: '#4f4a3a', Metal: '#d4af37' } },
    patron: { tipo: 'rayas', a: '#4f4a3a', b: '#e8f060', esc: 4, en: ['prenda', 'pantalon'] },
    acc: { casco_bombero: { A: '#d8261c', C: '#26262b', Metal: '#e8b93a', D: '#f2f560' },
      espalda_oxigeno: { A: '#ffc21a', C: '#26262b', D: '#f2f560', Metal: '#dfe3ea', Ojo: '#ffffff' }, cad_manguera: { D: '#f0d27a', C: '#26262b', B: '#b5793a', Metal: '#d9a92c' } } } },
  { id: 'chef', nombre: 'Chef Caótica', rareza: 1, tag: 'humano', desc: 'Su especialidad: ensalada de plomo.', look: {
    cuerpo: 'f', peinado: 'bob', pelo: '#2b1d17', ocultar: ['chaleco', 'rodilleras', 'funda', 'guantes', 'cargo'], mangas: 'largas', manga: '#f5f5f0',
    camisa: '#f5f5f0', ruedos: '#d62828', bufanda: '#d62828', pantalon: '#eeeeee', cinturon: '#d62828', botas: '#1d1d20', cordones: '#1d1d20', piel: '#b87a52', ojos: '#6a4426',
    ropa: { recto: { A: '#eeeeee', B: '#d62828' } },
    patron: { tipo: 'cuadros', a: '#202020', b: '#eeeeee', esc: 16, en: ['prenda'] },
    acc: { gorro_chef: { A: '#ffffff', B: '#d62828', C: '#b9793f', D: '#c4200f' },
      pecho_delantal: { A: '#d62828', B: '#fbf7ee', C: '#b9793f', D: '#ffd23f', Metal: '#dfe3ea' }, muslo_delantal: { A: '#d62828', B: '#fbf7ee' }, cad_chef: { A: '#d62828', B: '#fbf7ee', Metal: '#dfe3ea' } } } },
  { id: 'vaquero', nombre: 'Vaquero del Médano', rareza: 2, tag: 'humano', desc: 'Más rápido que su sombra (y que la tormenta).', look: {
    ocultar: ['tactico', 'guantes', 'cargo'],
    pantalon: '#33507a', camisa: '#c9b38a', cuero: '#3d2412', bolsillos: '#3d2412', metal: '#d4af37', panuelo: '#a4161a', pelo: '#3a2415', ojos: '#5a7a96',
    ropa: { tapado: { A: '#8f6239', B: '#5a361b', Metal: '#d4af37' } },
    acc: { sombrero_vaquero: { A: '#b06f35', B: '#3a2212', C: '#e2c48a', D: '#e9dfc8', Metal: '#dfe3ea' },
      pecho_canana: { B: '#4a2c16', C: '#7a4a22', Metal: '#f0b93a' }, cad_vaquero: { A: '#6b3f1e', B: '#4a2c16', C: '#efe2c4', D: '#d9b98a', Metal: '#dfe3ea' } } } },
  { id: 'vikingo', nombre: 'Vikingo de Escarcha', rareza: 2, tag: 'humano', desc: 'Vino del Refugio Nevado con hambre.', look: {
    complexion: 'robusto', peinado: 'largo', pelo: '#c75d1a', barba: '#c75d1a', ocultar: ['tactico', 'cargo'], mangas: 'sin',
    camisa: '#6f5c45', ruedos: '#4a3b2a', pantalon: '#4a3b2a', guantes: '#3d2f22', botas: '#5a4028', cinturon: '#2f2117', metal: '#c8b27a', piel: '#eab38e', ojos: '#4a86b0',
    ropa: { tunica: { A: '#7a6547', B: '#3d2c1c', C: '#2f2117' } },
    acc: { casco_vikingo: { Metal: '#b4bcc8', A: '#f6ecd4', B: '#a9702c' },
      hombreras_piel: { A: '#8b7355', B: '#4a3b2a' },
      espalda_escudo: { A: '#2f6a9a', B: '#e8dcc0', C: '#5a4028', Metal: '#aeb6c0' }, cad_vikingo: { A: '#f0e2c0', B: '#5a3418', C: '#c9b28a', Metal: '#c8b27a' } } } },
  { id: 'buzo', nombre: 'Buzo Abisal', rareza: 2, tag: 'humano', incluye: 'tanque', desc: 'Encontró el loot del barco hundido.', look: {
    ocultar: ['chaleco', 'bufanda', 'rodilleras', 'cargo'], mangas: 'largas', manga: '#2f3b44',
    pantalon: '#2f3b44', camisa: '#2f3b44', ruedos: '#e0a030', guantes: '#e0a030', botas: '#1e2a30', suelas: '#e0a030', cordones: '#1e2a30', correas: '#e0a030', cinturon: '#e0a030', bolsillos: '#1e2a30',
    acc: { casco_buzo: { Metal: '#d8893c', B: '#c79a3a', Vidrio: '#12384a' },
      pecho_buzo: { A: '#7a4a2a', B: '#c79a3a', C: '#6f7a84', D: '#d9502e', Ojo: '#fff6e0' }, cad_plomos: { A: '#7a4a2a', B: '#c79a3a', C: '#6f7a84' }, pierna_cuchillo: { A: '#e0a030', B: '#c79a3a', C: '#1e2a30' } } } },
  { id: 'mago', nombre: 'Maga de Feria', rareza: 2, tag: 'humano', desc: 'Saca conejos, cohetes y escopetas de la galera.', look: {
    cuerpo: 'f', peinado: 'bob', pelo: '#6a2bd4', ocultar: ['tactico', 'cargo', 'guantes'], mangas: 'largas', manga: '#efe7f7',
    pantalon: '#1a1030', camisa: '#efe7f7', botas: '#1a1030', cordones: '#ffd23f', cinturon: '#ffd23f', ojos: '#8a4fd0',
    ropa: { tunica: { A: '#3a1f6b', B: '#ffd23f', C: '#ff5fa8' } },
    patron: { tipo: 'lunares', a: '#3a1f6b', b: '#ffd23f', esc: 11, en: ['prenda'] },
    acc: { galera: { A: '#1a1a1a', B: '#6a2bd4', Ojo: '#ffffff', D: '#d62828' },
      pecho_monio: { A: '#ff5fa8', B: '#ffd23f', D: '#7df9ff' }, cad_pociones: { A: '#6b2f8a', B: '#4a2c16', C: '#39d98a', D: '#ff4f6a', Luz: '#7df9ff', Ojo: '#ffffff', Metal: '#ffd23f' } } } },
  { id: 'astronauta', nombre: 'Astronauta Cometa', rareza: 3, tag: 'humano', incluye: 'jetpack', desc: 'Saltó del bus desde la órbita.', look: {
    cuerpo: 'f', ocultar: ['tactico', 'cargo'], mangas: 'largas', manga: '#f2f2f2',
    pantalon: '#f2f2f2', camisa: '#f2f2f2', guantes: '#ff7b00', correas: '#ff7b00', cinturon: '#8a8f98', rodilleras: '#c4c8cf', botas: '#d9d9d9', suelas: '#ff7b00', cordones: '#ff7b00', metal: '#cccccc',
    ropa: { armadura: { A: '#f2f2f2', B: '#ff7b00' } },
    acc: { casco_espacial: { A: '#f2f2f2', B: '#ff7b00', Vidrio: '#c9a227', Metal: '#cccccc', Luz: '#7df9ff' },
      pecho_consola: { A: '#ffffff', B: '#ff7b00', C: '#2a2f3a', Luz: '#7df9ff', Metal: '#cccccc' }, espalda_vital: { A: '#ffffff', B: '#ff7b00', C: '#2a2f3a', Luz: '#7df9ff', Metal: '#cccccc' }, antebrazo_panel: { A: '#ffffff', B: '#ff7b00', C: '#2a2f3a', Luz: '#7df9ff' } } } },
  { id: 'caballero', nombre: 'Caballero Óxido', rareza: 3, tag: 'humano', desc: 'Armadura vieja, golpe nuevo.', look: {
    complexion: 'robusto', ocultar: ['tactico', 'cargo'], mangas: 'largas', manga: '#7c828b',
    pantalon: '#5a1f1f', camisa: '#7c828b', guantes: '#9aa0a8', rodilleras: '#a8adb5', correas: '#3a2a1c', botas: '#7c828b', suelas: '#3a3a3a', cordones: '#7c828b', cinturon: '#8b1a1a', metal: '#c9a227',
    ropa: { armadura: { A: '#a8adb5', B: '#c9a227' } },
    acabado: { tipo: 'cromo', en: ['prenda', 'guantes', 'botas'] },
    acc: { yelmo: { Metal: '#bcc4d0', C: '#0b0b0e', B: '#d9a92c', A: '#d3222a' },
      espalda_espada: { Metal: '#dfe5ee', B: '#d9a92c', A: '#7a1620' } } } },
  { id: 'ninja', nombre: 'Ninja Tormenta', rareza: 3, tag: 'humano', incluye: 'katana', desc: 'Se mueve con los relámpagos. Se enciende con cada eliminación.', look: {
    cuerpo: 'f', peinado: null, ocultar: ['chaleco', 'rodilleras', 'funda', 'cargo', 'bufanda'], mangas: 'sin',
    camisa: '#1b1f3a', ruedos: '#4cc9f0', pantalon: '#1b1f3a', bufanda: '#11131f', guantes: '#0d0f1a', botas: '#0d0f1a', suelas: '#0d0f1a', cordones: '#4cc9f0', cinturon: '#4cc9f0', metal: '#cfd8e3', ojos: '#4cc9f0', pelo: '#15151c', panuelo: '#11131f',
    brillo: { tipo: 'neon', color: '#4cc9f0', fuerza: 1.6, esc: 7, en: ['prenda', 'pantalon'] },
    ropa: { tunica: { A: '#1b1f3a', B: '#4cc9f0', C: '#4cc9f0' }, capucha: { A: '#1b1f3a', B: '#4cc9f0' } },
    acc: { mascara_ninja: { A: '#11131f', B: '#4cc9f0', Metal: '#cfd8e3' },
      hombro_ninja: { A: '#2a3166', B: '#4cc9f0', Metal: '#cfd8e3' }, muslo_kunai: { A: '#2a3166', B: '#4cc9f0', C: '#11131f', Metal: '#cfd8e3' }, antebrazo_ninja: { A: '#c8d4ea', B: '#4cc9f0', Metal: '#8fa0b8' } } } },
  { id: 'rey', nombre: 'Rey del Salto', rareza: 4, tag: 'humano', incluye: 'capa_real', desc: 'Ganó tantas partidas que se coronó solo. Se enciende con cada eliminación.', look: {
    complexion: 'robusto', peinado: 'largo', pelo: '#8a5a2a', barba: '#8a5a2a', ocultar: ['tactico', 'cargo', 'guantes'], mangas: 'largas', manga: '#d4af37',
    pantalon: '#4a0d6b', camisa: '#4a0d6b', ruedos: '#d4af37', cinturon: '#b22222', botas: '#6b1420', suelas: '#d4af37', cordones: '#d4af37', metal: '#d4af37',
    ropa: { tunica: { A: '#5a1282', B: '#e6b83c', C: '#e6b83c' } },
    acabado: { tipo: 'oro', en: ['manga', 'cordones', 'suelas'] },
    brillo: { tipo: 'pulso', color: '#ffcf4a', fuerza: 0.35, en: ['manga'] },
    acc: { corona: { Metal: '#e2b53a', Luz: '#a8001c', D: '#1f5fe0', C: '#6a14a0' },
      pecho_real: { Metal: '#e2b53a', C: '#d0102c', D: '#1f5fe0' } } } },
  { id: 'dj', nombre: 'DJ Holograma', rareza: 4, tag: 'humano', desc: 'La pista de baile es toda la isla. Se enciende con cada eliminación.', look: {
    cuerpo: 'f', peinado: 'cola', pelo: '#ff5fc8', ocultar: ['tactico', 'cargo'], mangas: 'cortas',
    camisa: '#1b1b26', ruedos: '#ff2fd0', pantalon: '#d8d8e8', guantes: '#15151b', botas: '#f4f4fa', suelas: '#ff2fd0', cordones: '#ff2fd0', cinturon: '#15151b', piel: '#a5673f', ojos: '#d06fd8', coletero: '#7df9ff',
    ropa: { campera: { A: '#e8e8f0', B: '#15151b', C: '#f4f4fa', Metal: '#ff2fd0' } },
    brillo: { tipo: 'holo', fuerza: 1.2, esc: 2, en: ['prenda', 'pantalon'] },
    acc: { auriculares: { A: '#eeeeee', C: '#222222', Luz: '#ff2fd0' }, lentes: { Vidrio: '#ff2fd0', Metal: '#eeeeee' },
      pecho_cadena: { C: '#15151b', Luz: '#7df9ff', Metal: '#ffcf4a' }, antebrazo_luz: { Luz: '#7df9ff', D: '#ff2fd0' } } } },

  // ---- monstruos ----
  { id: 'zombi', nombre: 'Zombi del Pantano', rareza: 1, tag: 'monstruo', desc: 'Cayó en Palafitos y nunca se fue.', look: {
    complexion: 'fino', peinado: 'corto', pelo: '#2a2f22', ocultar: ['tactico', 'guantes', 'antiparras'], piel: '#7d9a6a', ojos: '#d8d24a',
    pantalon: '#3b4a5a', camisa: '#7a6a5a', cuero: '#3a3a2a', cinturon: '#3a2a20', botas: '#3a3026',
    patron: { tipo: 'manchas', a: '#7a6a5a', b: '#3f3a2a', esc: 9, en: ['camisa', 'pantalon'] },
    acc: { pecho_costillas: { A: '#8f7d6a', B: '#4a6a8a', C: '#5a1420', Ojo: '#e8dfc4' }, hombro_algas: { A: '#4f8a3a', D: '#d8503a', Ojo: '#e8dfc4' }, pierna_grillete: { Metal: '#8a8f96' } } } },
  { id: 'calabaza', nombre: 'Calabaza Errante', rareza: 2, tag: 'monstruo', desc: 'Le brillan los ojos cuando te ve.', look: {
    ocultar: ['chaleco', 'rodilleras', 'funda', 'cargo'], mangas: 'largas', manga: '#2a1a3a', camisa: '#2a1a3a', ruedos: '#e8730c', pantalon: '#2a1a3a', bufanda: '#3a6b1f', piel: '#4a7a2a', guantes: '#3a6b1f', botas: '#2a1a3a', suelas: '#e8730c', cordones: '#e8730c', cinturon: '#3a6b1f',
    ropa: { tunica: { A: '#e8730c', B: '#3a6b1f', C: '#3a6b1f' } },
    patron: { tipo: 'rayas', a: '#e8730c', b: '#c95c06', esc: 14, en: ['prenda'] },
    acc: { cab_calabaza: { A: '#ffa02e', B: '#6fae3a', C: '#ffd98a', Luz: '#ffe27a' },
      cad_farol: { B: '#4a8a2a', C: '#2a2a30', Luz: '#ffcc33' } } } },
  { id: 'momia', nombre: 'Momia de Médanos', rareza: 2, tag: 'monstruo', desc: 'Tres mil años esperando el bus.', look: {
    complexion: 'fino', ocultar: ['tactico', 'cargo', 'cinturon'], piel: '#d8c9a3', camisa: '#d8c9a3', pantalon: '#d8c9a3', cuero: '#d8c9a3', suelas: '#8a7a55', cordones: '#a8956b',
    patron: { tipo: 'vendas', a: '#d8c9a3', b: '#a8956b', esc: 22, en: TODO },
    acc: { cab_momia: { A: '#fff0cc', C: '#7a6442', Ojo: '#fff6dc', Luz: '#9dff7a' },
      pecho_usej: { A: '#d9482e', D: '#19b5b0', Metal: '#e2b53a' }, antebrazo_vendas: { A: '#efe3c2', B: '#bfa878' }, muslo_vendas: { A: '#efe3c2' } } } },
  { id: 'vampiro', nombre: 'Conde Medianoche', rareza: 2, tag: 'monstruo', incluye: 'capa_noche', desc: 'Solo juega partidas de noche.', look: {
    complexion: 'fino', peinado: 'largo', pelo: '#0f0f14', ocultar: ['tactico', 'cargo', 'guantes', 'antiparras'],
    piel: '#d9d4e3', ojos: '#c0142a', cuero: '#111111', pantalon: '#15151b', camisa: '#efe9f2', cinturon: '#111111', metal: '#d4af37',
    ropa: { tapado: { A: '#1b1a22', B: '#8c1024', Metal: '#d4af37' } },
    acc: { cuello_vampiro: { A: '#111111', B: '#7a0a1a', D: '#b22222' },
      pecho_jabot: { A: '#ffffff', D: '#e0102a', Metal: '#e2b53a' } } } },
  { id: 'alien', nombre: 'Visitante Verde', rareza: 2, tag: 'monstruo', desc: 'Vino a estudiar a los humanos. Mal momento.', look: {
    complexion: 'fino', ocultar: ['tactico', 'cargo'], mangas: 'largas', manga: '#c0c6cc',
    piel: '#7ddc5a', camisa: '#c0c6cc', ruedos: '#7ddc5a', pantalon: '#c0c6cc', guantes: '#7ddc5a', botas: '#3a3a4a', suelas: '#7ddc5a', cordones: '#3a3a4a', cinturon: '#7ddc5a', metal: '#3a3a4a',
    acabado: { tipo: 'cromo', en: ['camisa', 'pantalon'] },
    acc: { cab_alien: { A: '#d2ff9e', C: '#1f4a1a', Ojo: '#ffffff' },
      pecho_alien: { A: '#4a3a8a', Luz: '#b6ff4a' } } } },
  { id: 'calavera', nombre: 'Calavera de Carnaval', rareza: 3, tag: 'monstruo', desc: 'La fiesta sigue después del final.', look: {
    cuerpo: 'f', ocultar: ['tactico', 'cargo'],
    piel: '#efe9dc', pantalon: '#1a1a1a', camisa: '#efe9dc', guantes: '#ff3fa4', cinturon: '#ff7b00', botas: '#1a1a1a', cordones: '#ff3fa4', suelas: '#ff7b00',
    ropa: { tapado: { A: '#1a1a1a', B: '#ff3fa4', Metal: '#ffd23f' } },
    patron: { tipo: 'lunares', a: '#1a1a1a', b: '#ff3fa4', esc: 10, en: ['prenda'] },
    acc: { cab_calavera: { A: '#fff8ea', B: '#ff4fa8', C: '#1a1016', D: '#ff8a1e', Pinta: '#19c2b0', Ojo: '#fffdf2', Luz: '#ff5fb0' },
      galera: { A: '#111111', B: '#ff3fa4', Ojo: '#ffffff', D: '#ffd23f' },
      pecho_flores: { A: '#ff8a1a', B: '#3a7a2a', D: '#ff3fa4' } } } },
  { id: 'lobo', nombre: 'Lobo de Luna Llena', rareza: 3, tag: 'monstruo', desc: 'Aúlla cuando cierra la tormenta.', look: {
    complexion: 'robusto', ocultar: ['tactico', 'guantes'], piel: '#6b5a4a', camisa: '#3d3f47', ruedos: '#2c2e35', pantalon: '#3a4a66', cuero: '#3a2f26',
    ropa: { campera: { A: '#9c2f2a', B: '#efe3c4', C: '#efe3c4', Metal: '#c8ccd2' } },
    patron: { tipo: 'pelaje', a: '#6b5a4a', b: '#3f342a', esc: 10, en: ['piel'] },
    acc: { cab_lobo: { A: '#94806c', B: '#f0e4cf', C: '#2a2024', D: '#a8323c', Ojo: '#ffffff' }, cola_lobo: { A: '#8c7865' },
      pecho_placas: { Metal: '#dfe5ee' } } } },
  { id: 'yeti', nombre: 'Yeti Glaciar', rareza: 3, tag: 'monstruo', desc: 'El Refugio Nevado es su casa.', look: {
    complexion: 'robusto', ocultar: ['chaleco', 'rodilleras', 'funda', 'cargo', 'cinturon'], piel: '#f2f6fa', camisa: '#f2f6fa', pantalon: '#e1e8f0', bufanda: '#4f9ad6', guantes: '#7fa6c9', botas: '#7fa6c9', suelas: '#3a5a78', cordones: '#f2f6fa',
    patron: { tipo: 'pelaje', a: '#f2f6fa', b: '#c3d3e3', esc: 9, en: ['camisa', 'pantalon', 'piel'] },
    acc: { cab_yeti: { A: '#ffffff', B: '#8cc4ee', C: '#14202e', Ojo: '#ffffff' }, hombreras_piel: { A: '#f2f6fa', B: '#7fa6c9' },
      pecho_hielo: { A: '#8fdcff', B: '#fff6e4', C: '#7a5a3a' } } } },
  { id: 'demonio', nombre: 'Demonio de Lava', rareza: 4, tag: 'monstruo', incluye: 'alas_demonio', desc: 'Sale de la Cantera Roja cuando hace calor. Se enciende con cada eliminación.', look: {
    complexion: 'robusto', peinado: null, ocultar: ['tactico', 'guantes', 'cargo', 'antiparras'], mangas: 'sin', piel: '#8a1a14', pelo: '#1a0a0a', ojos: '#ffb02e', cuero: '#111111', camisa: '#1a0a0a', pantalon: '#1a0a0a', metal: '#ff7a1a',
    brillo: { tipo: 'lava', color: '#ff7a1a', fuerza: 2.2, esc: 7, en: ['piel', 'camisa', 'pantalon', 'acc'] },
    acc: { cuernos_diablo: { A: '#1a1a1a' }, cola_diablo: { A: '#8a1a14' },
      hombro_demonio: { A: '#1a1a1a' } } } },
  { id: 'espectro', nombre: 'Espectro Galáctico', rareza: 4, tag: 'monstruo', desc: 'Adentro tiene todo el universo. Se enciende con cada eliminación.', look: {
    complexion: 'fino', peinado: 'corto', ocultar: ['tactico', 'cargo', 'cinturon', 'antiparras'], piel: '#5a4a8a', pelo: '#b28cff', ojos: '#ffffff', camisa: '#241a4a', pantalon: '#1a1438', guantes: '#241a4a', botas: '#1a1438', suelas: '#b28cff', cordones: '#b28cff',
    brillo: { tipo: 'galaxia', color: '#b28cff', fuerza: 1.5, esc: 3, en: TODO },
    acc: { halo: { Luz: '#c9a0ff' },
      hombro_cristal: { A: '#8a6af0', Luz: '#d9c0ff' } } } },

  // ---- animales ----
  { id: 'gallo', nombre: 'Gallo Bravo', rareza: 0, tag: 'animal', desc: 'Kikirikí y a saltar.', look: {
    ocultar: ['tactico', 'guantes'], piel: '#ffb02e', brazos: '#fafafa', camisa: '#fafafa', ruedos: '#d62828', pantalon: '#3a5a8a', bufanda: '#d62828', botas: '#d98a1a', suelas: '#8a4a10', cordones: '#fafafa', cinturon: '#d62828',
    ropa: { campera: { A: '#d62828', B: '#fff3d6', C: '#fff3d6', Metal: '#ffd23f' } },
    acc: { cab_gallo: { A: '#ffffff', B: '#ff3a34', C: '#1c1412', D: '#ffb62e', Ojo: '#ffffff' },
      pecho_medalla: { A: '#2f6fd6', B: '#ffffff', Metal: '#ffcf3a' } } } },
  { id: 'oso', nombre: 'Oso Mamerto', rareza: 1, tag: 'animal', desc: 'Abraza fuerte. Pega más fuerte.', look: {
    complexion: 'robusto', ocultar: ['tactico', 'guantes'], piel: '#7a4a2a', pantalon: '#3a5a8a', botas: '#5a361e', cordones: '#ffd23f',
    ropa: { buzo: { A: '#d62828', B: '#ffd23f', C: '#fff6ea', Metal: '#ffd23f' } },
    patron: { tipo: 'pelaje', a: '#7a4a2a', b: '#5a361e', esc: 10, en: ['piel'] },
    acc: { cab_oso: { A: '#a8683a', B: '#f2d3a6', C: '#2a1a18', D: '#e8707a', Ojo: '#ffffff' },
      cad_miel: { A: '#ffb300', B: '#fff1c9', C: '#5a361e', D: '#d9772a', Metal: '#ffd23f' } } } },
  { id: 'gato', nombre: 'Gata Callejera', rareza: 1, tag: 'animal', desc: 'Siete vidas, una sola partida.', look: {
    cuerpo: 'f', ocultar: ['chaleco', 'rodilleras', 'funda', 'guantes', 'cargo'], mangas: 'sin', piel: '#8a8a8a', camisa: '#d62828', ruedos: '#f2f2f2', pantalon: '#2a2a30', bufanda: '#ffd23f', botas: '#f2f2f2', suelas: '#d62828', cordones: '#d62828', cinturon: '#f2f2f2',
    ropa: { recto: { A: '#2a2a30', B: '#d62828' } },
    patron: { tipo: 'rayas', a: '#8a8a8a', b: '#4a4a4a', esc: 14, en: ['piel'] },
    acc: { cab_gato: { A: '#a9abb4', B: '#f6b3b3', C: '#2a2628', D: '#ffffff', Ojo: '#ffffff' }, cola_gato: { A: '#a9abb4' },
      pecho_cascabel: { A: '#d62828', C: '#3a2a10', Metal: '#ffcf3a' }, cad_pescado: { A: '#d62828', B: '#f6f0e0', C: '#111111' } } } },
  { id: 'rana', nombre: 'Rana Charquito', rareza: 1, tag: 'animal', desc: 'Salta más alto que nadie (mentira, igual que todos).', look: {
    cuerpo: 'f', ocultar: ['tactico', 'guantes', 'cargo'], piel: '#4caf50', pantalon: '#2e7d32', botas: '#ffd23f', suelas: '#e0a800', cordones: '#fff3b0',
    ropa: { buzo: { A: '#ffd23f', B: '#f3b400', C: '#fffbe6', Metal: '#dfe4ea' } },
    patron: { tipo: 'manchas', a: '#4caf50', b: '#2e7d32', esc: 12, en: ['piel'] },
    acc: { cab_rana: { A: '#7fe06a', B: '#fbffdc', C: '#16301a', D: '#3f9a44', Pinta: '#ff7f96', Ojo: '#ffffff' },
      pecho_nenufar: { A: '#2f9e44', B: '#ff8fc0', D: '#ffd23f' } } } },
  { id: 'zorro', nombre: 'Zorro Nocturno', rareza: 2, tag: 'animal', desc: 'Lootea los cofres antes que vos.', look: {
    complexion: 'fino', ocultar: ['tactico'], piel: '#e8711c', pantalon: '#3d3a30', guantes: '#1b2026', botas: '#2b231c', cordones: '#e8711c',
    ropa: { buzo: { A: '#2b4a3a', B: '#1b2b24', C: '#e8711c', Metal: '#cfd8e3' } },
    acc: { cab_zorro: { A: '#ff8a2b', B: '#fff8ec', C: '#2a2024', Ojo: '#ffffff' }, cola_zorro: { A: '#e8711c', B: '#fff6ea' },
      pecho_alforja: { A: '#7a4a24', B: '#4a2c16', Metal: '#dfe3ea' } } } },
  { id: 'pinguino', nombre: 'Pingüino de Penacho', rareza: 2, tag: 'animal', desc: 'Elegante hasta en la tormenta.', look: {
    complexion: 'robusto', ocultar: ['tactico', 'cargo'], piel: '#1a1a1f', pantalon: '#1a1a1f', camisa: '#fafafa', bufanda: '#d62828', guantes: '#1a1a1f', botas: '#ffb02e', suelas: '#c97d10', cordones: '#1a1a1f', cinturon: '#d62828',
    ropa: { tapado: { A: '#22222a', B: '#101014', Metal: '#ffd23f' } },
    acc: { cab_pinguino: { A: '#4a4f70', B: '#ffffff', C: '#120c10', D: '#ffd84a', Pinta: '#ff7a2e', Ojo: '#ffffff' },
      pecho_corbata: { A: '#d62828', C: '#111111', Ojo: '#ffffff', Metal: '#ffcf3a' } } } },
  { id: 'tiburon', nombre: 'Tiburón de Bruma', rareza: 3, tag: 'animal', incluye: 'aleta', desc: 'Nada por el río hasta tu pueblo.', look: {
    complexion: 'robusto', ocultar: ['tactico', 'cargo', 'guantes'], mangas: 'sin', piel: '#5d7d9a', pantalon: '#2a3f55', camisa: '#eef2f5', ruedos: '#ff7b00', cinturon: '#ff7b00', botas: '#22303f', suelas: '#ff7b00', cordones: '#ff7b00',
    patron: { tipo: 'degrade', a: '#5d7d9a', b: '#eef2f5', esc: 1, en: ['camisa'] },
    acc: { cab_tiburon: { A: '#7fa6c8', B: '#f7fbff', D: '#d85a6a', Ojo: '#ffffff' },
      pecho_ancla: { A: '#e0c08a', Metal: '#e0a030' } } } },
  { id: 'dragon', nombre: 'Dragón Solar', rareza: 4, tag: 'animal', incluye: 'alas_dragon', desc: 'Escamas que guardan el calor del sol. Se enciende con cada eliminación.', look: {
    complexion: 'robusto', ocultar: ['chaleco', 'bufanda', 'funda', 'cargo'], mangas: 'sin', piel: '#2e8b57', pantalon: '#3a2a1a', camisa: '#1d5c39', ruedos: '#f0d27a', cuero: '#3a2a1a', guantes: '#3a2a1a', rodilleras: '#f0d27a', cinturon: '#f0d27a', metal: '#ffb02e',
    patron: { tipo: 'escamas', a: '#2e8b57', b: '#1d5c39', esc: 18, en: ['piel', 'camisa', 'acc'] },
    brillo: { tipo: 'pulso', color: '#ffb02e', fuerza: 0.25, en: ['camisa'] },
    acc: { cab_dragon: { A: '#46b877', B: '#ffd978', D: '#fff0d0', Ojo: '#ffffff' },
      cola_dragon: { A: '#2e8b57', B: '#f0d27a' },
      hombro_dragon: { A: '#2e8b57', B: '#f0d27a' } } } },

  // ---- robots ----
  { id: 'robot', nombre: 'Robot Chatarra', rareza: 2, tag: 'robot', desc: 'Hecho con piezas de autos de la isla.', look: {
    complexion: 'robusto', ocultar: ['tactico', 'cargo'], piel: '#9aa0a8', pantalon: '#5c5f66', camisa: '#3a3a3a', guantes: '#c9752a', correas: '#2a2a2a', rodilleras: '#c9752a', cinturon: '#2a2a2a', botas: '#3a3a3a', suelas: '#c9752a', cordones: '#7df9ff',
    ropa: { armadura: { A: '#c9752a', B: '#4a4d54' } },
    patron: { tipo: 'manchas', a: '#c9752a', b: '#7a3a12', esc: 8, en: ['prenda'] },
    acabado: { tipo: 'cromo', en: ['piel', 'pantalon'] },
    acc: { cab_robot: { A: '#ffa24a', B: '#3a3d44', C: '#1c1e23', D: '#9a4a1c', Metal: '#ffffff', Luz: '#eaffff' },
      espalda_escapes: { A: '#c9752a', C: '#2a2a2a', Metal: '#9aa0a8', Luz: '#7df9ff' } } } },
  { id: 'tele', nombre: 'Tele Cabezona', rareza: 2, tag: 'robot', desc: 'Siempre está en el canal de las partidas.', look: {
    complexion: 'fino', ocultar: ['arnes', 'bufanda', 'rodilleras', 'funda', 'cargo', 'guantes'], mangas: 'largas', manga: '#d9c7a3', piel: '#555555', chaleco: '#7a4a2a', ribete: '#d9c7a3', pantalon: '#3a3a44', camisa: '#d9c7a3', botas: '#4a2a18', cinturon: '#4a2a18', cordones: '#9effc9',
    ropa: { recto: { A: '#5a4632', B: '#3d2e20' } },
    patron: { tipo: 'rayas', a: '#7a4a2a', b: '#b5652b', esc: 18, en: ['chaleco'] },
    acc: { cab_tele: { A: '#fff3d6', B: '#5a4030', C: '#5c5f66', D: '#d08050', Metal: '#ffffff', Luz: '#ffffff', Vidrio: '#2a6a62' },
      pecho_tele: { A: '#d9c7a3', B: '#d9502e', C: '#2a211a', Luz: '#9effc9', Metal: '#b08a5a' } } } },
  { id: 'mecha', nombre: 'Mecha Carmesí', rareza: 3, tag: 'robot', incluye: 'alas_mecha', desc: 'Prototipo de combate con alas de acero. Se enciende con cada eliminación.', look: {
    cuerpo: 'f', ocultar: ['tactico', 'cargo'], mangas: 'largas', manga: '#cfd8e3', piel: '#cfd8e3', pantalon: '#2a2f3a', camisa: '#2a2f3a', guantes: '#ff3b3b', rodilleras: '#ff3b3b', correas: '#2a2f3a', bolsillos: '#e8eef5', cinturon: '#ff3b3b', botas: '#e8eef5', suelas: '#ff3b3b', cordones: '#2a2f3a',
    ropa: { armadura: { A: '#e8eef5', B: '#ff3b3b' } },
    acabado: { tipo: 'cromo', en: ['piel', 'manga'] },
    brillo: { tipo: 'neon', color: '#ff3b3b', fuerza: 1.8, esc: 6, en: ['pantalon'] },
    acc: { cab_mecha: { A: '#f2f6fb', B: '#ff3b3b', C: '#23262d', Metal: '#aeb6c0', Luz: '#ff2414', Vidrio: '#200608' } } } },
  { id: 'androide', nombre: 'Androide Áureo', rareza: 4, tag: 'robot', desc: 'De oro macizo y circuitos que laten. Se enciende con cada eliminación.', look: {
    ocultar: ['tactico', 'cargo'], mangas: 'largas', manga: '#d4af37', pantalon: '#d4af37', camisa: '#b8942a', cuero: '#b8942a', piel: '#d4af37', guantes: '#111111', suelas: '#111111', cordones: '#7df9ff',
    acabado: { tipo: 'oro', en: ['piel', 'camisa', 'pantalon', 'cuero'] },
    brillo: { tipo: 'neon', color: '#7df9ff', fuerza: 1.4, esc: 9, en: ['camisa', 'pantalon'] },
    acc: { cab_androide: { B: '#1a1b22', C: '#0c0d12', Metal: '#fff3c4', Luz: '#d8ffff' },
      pecho_nucleo: { Metal: '#ffcf5a', B: '#15151b', Luz: '#7df9ff' }, hombro_androide: { Metal: '#ffcf5a', B: '#15151b', Luz: '#7df9ff' } } } },
];

// ---------------------------------------------------------------------------------------------------------------
// MOCHILAS (modelo = accesorio de skins.glb)
const MOCHILAS = [
  { id: 'tanque', nombre: 'Tanque de Aire', rareza: 1, modelo: 'mochila_tanque', colores: { A: '#d9a23a', B: '#555555', C: '#222222', Metal: '#c8c8c8' } },
  { id: 'osito', nombre: 'Osito Compañero', rareza: 1, modelo: 'mochila_osito', colores: { A: '#b07a4a', B: '#e8c9a0', C: '#111111', D: '#d62828' } },
  { id: 'guitarra', nombre: 'Guitarra Criolla', rareza: 1, modelo: 'mochila_guitarra', colores: { A: '#c98a3a', B: '#5a3a1a', C: '#1a1a1a', Metal: '#dddddd' } },
  { id: 'caparazon', nombre: 'Caparazón Antiguo', rareza: 2, modelo: 'mochila_caparazon', colores: { A: '#5a7a3a', B: '#3a4a22' } },
  { id: 'katana', nombre: 'Katana Relámpago', rareza: 2, modelo: 'mochila_katana', colores: { A: '#11131f', B: '#cfd8e3', C: '#4cc9f0', D: '#4cc9f0', Metal: '#c9a227' } },
  { id: 'aleta', nombre: 'Aleta Dorsal', rareza: 2, modelo: 'mochila_aleta', colores: { A: '#5d7d9a', B: '#2a3f55' } },
  { id: 'capa_noche', nombre: 'Capa de Medianoche', rareza: 2, modelo: 'mochila_capa', colores: { A: '#111111', B: '#7a0a1a', D: '#b22222' } },
  { id: 'jetpack', nombre: 'Mochila Cohete', rareza: 3, modelo: 'mochila_jetpack', colores: { A: '#f2f2f2', B: '#ff7b00', C: '#333333', Metal: '#aaaaaa', Luz: '#7df9ff' } },
  { id: 'alas_mecha', nombre: 'Alas de Acero', rareza: 3, modelo: 'mochila_alas_mecha', colores: { A: '#e8eef5', Metal: '#9aa0a8', Luz: '#ff3b3b' } },
  { id: 'capa_real', nombre: 'Capa Real', rareza: 3, modelo: 'mochila_capa', colores: { A: '#b22222', B: '#f5f0e6', D: '#d4af37' } },
  { id: 'alas_dragon', nombre: 'Alas de Dragón', rareza: 4, modelo: 'mochila_alas_dragon', colores: { A: '#1d5c39', B: '#f0d27a', D: '#f0e6d2' } },
  { id: 'alas_demonio', nombre: 'Alas Infernales', rareza: 4, modelo: 'mochila_alas_dragon', colores: { A: '#1a0a0a', B: '#5a0a0a', D: '#ff7a1a' },
    brillo: { tipo: 'lava', color: '#ff7a1a', fuerza: 2, esc: 7 } },
  { id: 'jetpack_oro', nombre: 'Cohete Dorado', rareza: 4, modelo: 'mochila_jetpack', colores: { A: '#d4af37', B: '#111111', C: '#111111', Metal: '#d4af37', Luz: '#ff4fd8' },
    acabado: { tipo: 'oro' } },
  { id: 'osito_galaxia', nombre: 'Osito Cósmico', rareza: 3, modelo: 'mochila_osito', colores: { A: '#3a2a6a', B: '#b28cff', C: '#ffffff', D: '#7df9ff' },
    brillo: { tipo: 'galaxia', color: '#b28cff', fuerza: 1.3, esc: 4 } },
];

// ---------------------------------------------------------------------------------------------------------------
// PICOS. modelo: nodo de skins.glb (pico_*) o null = el pico de armas.glb
const PICOS = [
  { id: 'pico', nombre: 'Pico de Siempre', rareza: 0, gratis: true, modelo: null },
  { id: 'hueso', nombre: 'Hueso Garrote', rareza: 0, modelo: 'pico_hueso', colores: { A: '#efe9dc', B: '#efe9dc', C: '#5a3a1a', Metal: '#9aa0a8' } },
  { id: 'llave', nombre: 'Llave Inglesa XL', rareza: 1, modelo: 'pico_llave', colores: { A: '#d62828', Metal: '#b8bcc4' } },
  { id: 'martillo', nombre: 'Martillo de Obra', rareza: 1, modelo: 'pico_martillo', colores: { A: '#ffb02e', B: '#7a5233', C: '#222222', Metal: '#8a8f98' } },
  { id: 'chupetin', nombre: 'Chupetín Gigante', rareza: 2, modelo: 'pico_chupetin', colores: { A: '#ff4f9a', B: '#fff1f6', D: '#ff4f9a', Ojo: '#f5f5f5' } },
  { id: 'hacha', nombre: 'Hacha Doble', rareza: 2, modelo: 'pico_hacha', colores: { A: '#5a3a1a', B: '#7a5233', C: '#1a1a1a', Metal: '#c9ced6' } },
  { id: 'ancla', nombre: 'Ancla de Bruma', rareza: 2, modelo: 'pico_ancla', colores: { A: '#2a3f55', Metal: '#7a8590' } },
  { id: 'pico_neon', nombre: 'Pico Neón', rareza: 3, modelo: null, brillo: { tipo: 'neon', color: '#39ff88', fuerza: 2, esc: 30 } },
  { id: 'guadana', nombre: 'Guadaña Lunar', rareza: 3, modelo: 'pico_guadana', colores: { A: '#3a2a6a', B: '#1a1a1a', C: '#1a1a1a', Metal: '#d8e0f0', Luz: '#9ad1ff' } },
  { id: 'cristal', nombre: 'Rompecristales', rareza: 4, modelo: 'pico_cristal', colores: { A: '#2a2f3a', B: '#2a2f3a', C: '#111111', Metal: '#c9ced6', Luz: '#7df9ff' },
    brillo: { tipo: 'pulso', color: '#7df9ff', fuerza: 0.9 } },
  { id: 'pico_oro', nombre: 'Pico de Oro Macizo', rareza: 4, modelo: null, acabado: { tipo: 'oro' } },
];

// ---------------------------------------------------------------------------------------------------------------
// PLANEADORES (paracaídas): Tela = celdas de color, TelaClara = celdas claras
const PLANEADORES = [
  { id: 'clasico', nombre: 'Clásico', rareza: 0, gratis: true, desc: 'Del color que te toca en la sala.', tela: null },
  { id: 'atardecer', nombre: 'Atardecer', rareza: 0, tela: { Tela: '#ff7b00', TelaClara: '#ffd23f' } },
  { id: 'camuflado', nombre: 'Camuflado', rareza: 1, tela: { Tela: '#4b5a32', TelaClara: '#8a7a55' }, patron: { tipo: 'camo', a: '#4b5a32', b: '#2e3a22', c: '#8a7a55', esc: 1.2 } },
  { id: 'escoces', nombre: 'Escocés', rareza: 1, tela: { Tela: '#b22222', TelaClara: '#1a1a1a' }, patron: { tipo: 'cuadros', a: '#b22222', b: '#1a3a1a', esc: 1.6 } },
  { id: 'lunares', nombre: 'Lunares', rareza: 2, tela: { Tela: '#3a7bd5', TelaClara: '#ffffff' }, patron: { tipo: 'lunares', a: '#3a7bd5', b: '#ffffff', esc: 2.5 } },
  { id: 'tiburon_vela', nombre: 'Mandíbula', rareza: 2, tela: { Tela: '#5d7d9a', TelaClara: '#f2f2f2' }, patron: { tipo: 'rayas', a: '#5d7d9a', b: '#2a3f55', esc: 1.5 } },
  { id: 'llamarada', nombre: 'Llamarada', rareza: 3, tela: { Tela: '#1a0a0a', TelaClara: '#2a0a0a' }, patron: { tipo: 'llamas', a: '#1a0a0a', b: '#ff7a1a', esc: 1 },
    brillo: { tipo: 'lava', color: '#ff7a1a', fuerza: 1.2, esc: 1.2 } },
  { id: 'tormenta', nombre: 'Ojo de la Tormenta', rareza: 3, tela: { Tela: '#2a1a4a', TelaClara: '#4a2a8a' }, brillo: { tipo: 'neon', color: '#b28cff', fuerza: 1.8, esc: 1.2 } },
  { id: 'galaxia_vela', nombre: 'Vía Láctea', rareza: 4, tela: { Tela: '#0a0a1a', TelaClara: '#14143a' }, brillo: { tipo: 'galaxia', color: '#b28cff', fuerza: 1.6, esc: 0.5 } },
  { id: 'holo_vela', nombre: 'Prisma', rareza: 4, tela: { Tela: '#e8e8f0', TelaClara: '#ffffff' }, brillo: { tipo: 'holo', fuerza: 1.1, esc: 0.4 } },
];

// ---------------------------------------------------------------------------------------------------------------
// ENVOLTORIOS (todas las armas)
const ENVOLTORIOS = [
  { id: 'bosque', nombre: 'Camuflaje Bosque', rareza: 0, patron: { tipo: 'camo', a: '#4b5a32', b: '#2e3a22', c: '#8a7a55', esc: 14 } },
  { id: 'artico', nombre: 'Camuflaje Ártico', rareza: 1, patron: { tipo: 'camo', a: '#e8eef5', b: '#9aa8b8', c: '#5a6878', esc: 14 } },
  { id: 'carbono', nombre: 'Fibra de Carbono', rareza: 1, patron: { tipo: 'cuadros', a: '#1a1a1a', b: '#3a3a3a', esc: 90 } },
  { id: 'caramelo', nombre: 'Caramelo', rareza: 1, patron: { tipo: 'rayas', a: '#ff4f9a', b: '#fff1f6', esc: 30 } },
  { id: 'tigre', nombre: 'Tigre', rareza: 2, patron: { tipo: 'pelaje', a: '#e8711c', b: '#151515', esc: 22 } },
  { id: 'escamas', nombre: 'Escamas', rareza: 2, patron: { tipo: 'escamas', a: '#2e8b57', b: '#1d5c39', esc: 60 } },
  { id: 'cromo', nombre: 'Cromado', rareza: 3, acabado: { tipo: 'cromo' } },
  { id: 'circuito', nombre: 'Circuito', rareza: 3, patron: { tipo: 'circuito', a: '#111a14', b: '#39ff88', esc: 30 }, brillo: { tipo: 'neon', color: '#39ff88', fuerza: 1.8, esc: 30 } },
  { id: 'lava', nombre: 'Magma', rareza: 3, patron: { tipo: 'manchas', a: '#1a0a0a', b: '#2a0a0a', esc: 14 }, brillo: { tipo: 'lava', color: '#ff7a1a', fuerza: 2, esc: 16 } },
  { id: 'oro', nombre: 'Oro Puro', rareza: 4, acabado: { tipo: 'oro' } },
  { id: 'galaxia', nombre: 'Galaxia', rareza: 4, brillo: { tipo: 'galaxia', color: '#b28cff', fuerza: 1.5, esc: 10 } },
];

// ---------------------------------------------------------------------------------------------------------------
// BAILES. clip: animación del héroe; bpm: tempo de la animación (la música va al mismo tempo); foto: en qué parte del
// clip (0 a 1) se saca la foto de la tarjeta. Todos originales.
const BAILES = [
  { id: 'paso_basico', nombre: 'Paso Básico', rareza: 0, gratis: true, clip: 'Baile', bpm: 96, foto: 0.12, desc: 'Paso al costado, rebote y los brazos arriba. Viene con la cuenta.' },
  { id: 'palmas', nombre: 'Palmas Arriba', rareza: 0, clip: 'Palmas', bpm: 120, foto: 0.5, desc: 'Paso y cierre, y que aplauda toda la isla.' },
  { id: 'modo_robot', nombre: 'Modo Robot', rareza: 1, clip: 'Robot', bpm: 120, foto: 0.16, desc: 'Movimientos secos, como un robot recién encendido.' },
  { id: 'cumbia', nombre: 'Cumbia del Muelle', rareza: 1, clip: 'Cumbia', bpm: 90, foto: 0.25, desc: 'Un pie atrás, después el otro, y la cadera que acompaña.' },
  { id: 'twist', nombre: 'Twist de Feria', rareza: 1, clip: 'Twist', bpm: 131, foto: 0.5, desc: 'Gira la cadera para un lado y los hombros para el otro.' },
  { id: 'disco', nombre: 'Fiebre Disco', rareza: 2, clip: 'Disco', bpm: 120, foto: 0.02, desc: 'Arriba a la derecha, abajo a la izquierda. Clásico de pista.' },
  { id: 'ola', nombre: 'La Ola', rareza: 2, clip: 'Ola', bpm: 120, foto: 0.3, desc: 'Una onda que entra por una mano y sale por la otra.' },
  { id: 'rockero', nombre: 'Guitarra Invisible', rareza: 3, clip: 'Rockero', bpm: 144, foto: 0.8, desc: 'Cabeceo, rasguido y cuernos para el final.' },
  { id: 'malambo', nombre: 'Malambo', rareza: 3, clip: 'Malambo', bpm: 120, foto: 0.06, desc: 'Zapateo criollo: talón, planta, cepillado y golpe.' },
  { id: 'trompo', nombre: 'Trompo', rareza: 4, clip: 'Trompo', bpm: 120, foto: 0.62, desc: 'Una vuelta entera en una pierna y a recibir los aplausos.' },
  { id: 'campeon', nombre: 'Campeón', rareza: 4, clip: 'Campeon', bpm: 120, foto: 0.35, desc: 'Saltos, bíceps para la tribuna y el dedo al cielo.' },
];

// ---------------------------------------------------------------------------------------------------------------
const conTipo = (lista, tipo) => lista.map((s) => ({ ...s, tipo }));
export const SKINS = [
  ...conTipo(TRAJES, 'personaje'), ...conTipo(MOCHILAS, 'mochila'), ...conTipo(PICOS, 'pico'),
  ...conTipo(PLANEADORES, 'planeador'), ...conTipo(ENVOLTORIOS, 'envoltorio'), ...conTipo(BAILES, 'baile'),
];
// sin prototipo: SKIN['constructor'] tiene que ser undefined, porque el id lo manda el cliente
export const SKIN = Object.assign(Object.create(null), Object.fromEntries(SKINS.map((s) => [s.id, s])));
export const GRATIS = SKINS.filter((s) => s.gratis).map((s) => s.id);
// Ruleta de bailes: cuántos bailes se pueden llevar a la partida (se elige con B)
export const RANURAS_BAILE = 6;
const BAILES_INICIAL = Object.freeze(['paso_basico', ...Array(RANURAS_BAILE - 1).fill(null)]);
// lo que tiene puesto alguien que recién se crea la cuenta (o un invitado); mochila/envoltorio null = nada
export const EQUIPO_INICIAL = { personaje: 'recluta', mochila: null, pico: 'pico', planeador: 'clasico', envoltorio: null, bailes: BAILES_INICIAL };
// estos tipos se pueden dejar vacíos
export const OPCIONALES = new Set(['mochila', 'envoltorio']);

export const precio = (s) => (s && !s.gratis ? PRECIOS[s.tipo][s.rareza] : 0);
// el clip de animación de un baile (id de skin); true = el de siempre (clientes viejos mandaban true)
export const clipBaile = (id) => (SKIN[id]?.tipo === 'baile' ? SKIN[id].clip : id === true ? 'Baile' : null);
// ¿la skin está puesta? (los bailes van en la ruleta, el resto en su lugar)
// El baile que un jugador dice estar bailando ('state' → b): solo uno de los de su ruleta o el gratis; true (los
// clientes viejos y los bots de antes) es el paso básico. Devuelve el id del baile o false. Lo usa server.js.
export function baileValido(equipo, b) {
  if (!b) return false;
  if (b === true) return 'paso_basico';
  const s = typeof b === 'string' ? SKIN[b] : null;
  if (s?.tipo !== 'baile') return false;
  return s.gratis || (equipo?.bailes || []).includes(b) ? b : false;
}
export const puesta = (equipo, s) => !!s && !!equipo && (s.tipo === 'baile' ? (equipo.bailes || []).includes(s.id) : equipo[s.tipo] === s.id);
export const vendible = (s) => !!s && !s.gratis;

// Equipo válido: cada tipo con una skin de ese tipo (o vacío si se puede). Lo que no se reconoce vuelve al inicial.
export function equipoValido(eq, tiene = () => true) {
  const out = { ...EQUIPO_INICIAL };
  for (const tipo of ORDEN_TIPOS) {
    if (tipo === 'baile') continue;
    const id = eq?.[tipo];
    if (id === null && OPCIONALES.has(tipo)) out[tipo] = null;
    else if (typeof id === 'string' && SKIN[id]?.tipo === tipo && (SKIN[id].gratis || tiene(id))) out[tipo] = id;
  }
  // la ruleta: RANURAS_BAILE lugares, cada uno un baile que tenés (sin repetir) o vacío
  if (Array.isArray(eq?.bailes)) {
    const vistos = new Set();
    out.bailes = Array.from({ length: RANURAS_BAILE }, (_, i) => {
      const id = eq.bailes[i];
      if (typeof id !== 'string' || SKIN[id]?.tipo !== 'baile' || vistos.has(id) || !(SKIN[id].gratis || tiene(id))) return null;
      vistos.add(id);
      return id;
    });
  } else out.bailes = [...BAILES_INICIAL];
  return out;
}
