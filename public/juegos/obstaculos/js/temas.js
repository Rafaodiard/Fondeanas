// Los temas de los recorridos: paleta de las piezas, cielo, luz, niebla, lo que hay abajo y lo que se ve alrededor.
//
// cielo: [arriba, medio, horizonte]   sol: [color, fuerza, [dirección]]   hemi: [cielo, suelo, fuerza]
// niebla: [color, desde, hasta]       abajo: { tipo, alto, c1, c2, c3 } (mundo.js, shader del fondo)
// alrededor: [modelo, cuántos, [distancia mínima, máxima al recorrido], [escala mínima, máxima], alto, { gira, flota }]
//   alto: 'abajo' lo apoya en el fondo; un número, metros sobre el recorrido
export const TEMAS = {
  valle: {
    pal: { piso: '#9be35f', piso2: '#7bcf4b', borde: '#fff3d6', pared: '#4f8dff', poste: '#ff9f1c', acento: '#ffd23f', acento2: '#38b6ff', peligro: '#ff4d6d', blanco: '#ffffff', metal: '#6b7a99', madera: '#e3a35c', madera2: '#c98744', cinta: '#46506e', hielo: '#bfefff', puerta: '#ff8fab' },
    cielo: ['#2f8df0', '#8fd3ff', '#e9f8ff'], sol: ['#fff2d0', 2.7, [-0.45, 0.8, 0.35]], hemi: ['#dff1ff', '#7fae62', 1.25], niebla: ['#cfeeff', 90, 330],
    abajo: { tipo: 'pasto', alto: -26, c1: '#7cc653', c2: '#5fae45', c3: '#a5dc74' }, nubes: 16,
    alrededor: [['molino_torre', 8, [36, 80], [1.2, 1.9], 'abajo'], ['arbol', 90, [22, 110], [1.7, 3], 'abajo'], ['flor', 44, [18, 55], [1.8, 4], 'abajo'], ['isla', 7, [42, 95], [0.5, 1.1], -3, { flota: 1 }], ['globo', 7, [34, 90], [0.7, 1.3], 10, { flota: 1 }]],
  },
  playa: {
    pal: { piso: '#ffe08a', piso2: '#ffcf5c', borde: '#ff7a59', pared: '#25c2c9', poste: '#ff7a59', acento: '#ff5c8a', acento2: '#2ec4ff', peligro: '#ff4757', blanco: '#ffffff', metal: '#6f8094', madera: '#e8b06a', madera2: '#cf9048', cinta: '#46506e', hielo: '#7fe3ff', puerta: '#ff9d5c' },
    cielo: ['#1f9bea', '#7fdcf6', '#fff1cf'], sol: ['#fff0c4', 2.9, [0.4, 0.85, 0.3]], hemi: ['#e6fbff', '#d8c48a', 1.2], niebla: ['#d5f5ff', 100, 360],
    abajo: { tipo: 'agua', alto: -13, c1: '#19b5d8', c2: '#0f93c4', c3: '#d9fbff' }, nubes: 10,
    alrededor: [['faro', 5, [42, 90], [1, 1.5], 'abajo', { isla: true }], ['palmera', 60, [20, 85], [1.3, 2.3], 'abajo', { isla: true }], ['sombrilla', 30, [19, 55], [1.3, 1.9], 'abajo', { isla: true }], ['globo', 6, [36, 90], [0.7, 1.3], 13, { flota: 1 }]],
  },
  fabrica: {
    pal: { piso: '#ffb84d', piso2: '#ffa22e', borde: '#d7263d', pared: '#d7263d', poste: '#1b98e0', acento: '#ffe14d', acento2: '#1b98e0', peligro: '#e8304a', blanco: '#fff8e7', metal: '#7d8aa3', madera: '#d99b5b', madera2: '#bd7d3f', cinta: '#3b4460', hielo: '#c9f2ff', puerta: '#ff7a9c' },
    cielo: ['#7a5cf0', '#ffa8c8', '#ffe7bd'], sol: ['#ffe2b8', 2.6, [0.5, 0.7, 0.45]], hemi: ['#fff0f6', '#c98d5a', 1.2], niebla: ['#ffdcc9', 80, 310],
    abajo: { tipo: 'caramelo', alto: -22, c1: '#f7a531', c2: '#e98a1a', c3: '#ffd98a' }, nubes: 9,
    alrededor: [['chimenea', 16, [40, 90], [1, 1.6], 'abajo'], ['tanque', 18, [28, 70], [0.8, 1.2], 'abajo'], ['balde', 16, [30, 80], [0.8, 1.4], 'abajo'], ['pochoclo', 34, [16, 60], [1.2, 3.4], 0, { flota: 1, gira: 0.3 }]],
  },
  canon: {
    pal: { piso: '#f4a259', piso2: '#ea8c3d', borde: '#8f3f2b', pared: '#00a6a6', poste: '#5b3a8c', acento: '#ffd23f', acento2: '#00b8b8', peligro: '#d7263d', blanco: '#fff6e5', metal: '#6c6f8c', madera: '#d49a5c', madera2: '#b57a3e', cinta: '#4a4460', hielo: '#c9f2ff', puerta: '#ff8f66' },
    cielo: ['#2c7fd8', '#9fdcf5', '#ffe3bd'], sol: ['#ffe8c2', 2.9, [-0.5, 0.75, 0.4]], hemi: ['#ffeeda', '#c4773f', 1.15], niebla: ['#ffe1c2', 90, 340],
    abajo: { tipo: 'arena', alto: -24, c1: '#e8a35e', c2: '#d88b45', c3: '#f6c588' }, nubes: 8,
    alrededor: [['mesa_roca', 34, [40, 115], [1.1, 2.4], 'abajo'], ['cactus', 60, [20, 80], [1.8, 3.4], 'abajo'], ['globo', 8, [32, 85], [0.7, 1.4], 14, { flota: 1 }]],
  },
  neon: {
    pal: { piso: '#3a2f8f', piso2: '#30267a', borde: '#ff3fd0', pared: '#5b2fd6', poste: '#17e0ff', acento: '#ff3fd0', acento2: '#17e0ff', peligro: '#ff3d6e', blanco: '#ffffff', metal: '#5a5f9c', madera: '#6a4bd8', madera2: '#5639bd', cinta: '#241d5c', hielo: '#35d7ff', puerta: '#ff5fd2' },
    cielo: ['#0d0a33', '#2a1468', '#8a2a9e'], sol: ['#c9b8ff', 1.5, [-0.35, 0.8, 0.45]], hemi: ['#a99bff', '#7a2fa0', 1.55], niebla: ['#3b1a78', 70, 300], brilla: 0.75, estrellas: true,
    abajo: { tipo: 'grilla', alto: -26, c1: '#160c46', c2: '#ff3fd0', c3: '#17e0ff' }, nubes: 0,
    alrededor: [['edificio', 80, [30, 115], [0.8, 1.7], 'abajo'], ['globo', 5, [34, 70], [0.7, 1.2], 12, { flota: 1 }]],
  },
  nieve: {
    pal: { piso: '#eaf6ff', piso2: '#cfe8fb', borde: '#3d8bff', pared: '#3d6bd6', poste: '#ff5a5f', acento: '#ffd23f', acento2: '#5cc8ff', peligro: '#ff4757', blanco: '#ffffff', metal: '#7386a8', madera: '#d39a63', madera2: '#b97d45', cinta: '#46506e', hielo: '#a8e8ff', puerta: '#ff8fab' },
    cielo: ['#2469d6', '#86c5f7', '#fbeeff'], sol: ['#fff3e0', 2.5, [0.45, 0.7, 0.4]], hemi: ['#eaf4ff', '#9db8dc', 1.2], niebla: ['#dcecfb', 80, 320],
    abajo: { tipo: 'nieve', alto: -24, c1: '#f2f9ff', c2: '#d3e6f8', c3: '#ffffff' }, nubes: 12, copos: true,
    alrededor: [['pico', 24, [85, 150], [0.9, 1.9], 'abajo'], ['pino', 110, [21, 100], [1.6, 3.2], 'abajo'], ['muneco', 16, [20, 50], [1.6, 2.8], 'abajo'], ['globo', 5, [34, 80], [0.7, 1.3], 13, { flota: 1 }]],
  },
  feria: {
    pal: { piso: '#ff8fab', piso2: '#ffe3ec', borde: '#ffd23f', pared: '#e63964', poste: '#ffd23f', acento: '#ffd23f', acento2: '#4361ee', peligro: '#e63946', blanco: '#ffffff', metal: '#7d7f9c', madera: '#e3a35c', madera2: '#c98744', cinta: '#46506e', hielo: '#bfefff', puerta: '#ff8fab' },
    cielo: ['#4a4fd8', '#f78fb3', '#ffe0b0'], sol: ['#ffdcb0', 2.6, [0.45, 0.65, 0.5]], hemi: ['#ffe9f4', '#a86a92', 1.25], niebla: ['#ffcfc4', 80, 300],
    abajo: { tipo: 'agua', alto: -15, c1: '#6a7bff', c2: '#4b57d8', c3: '#ffd9ec' }, nubes: 10,
    alrededor: [['vuelta', 5, [58, 85], [1.3, 1.9], 2, { gira: 0.12, eje: 'z' }], ['globo', 14, [36, 90], [0.7, 1.5], 6, { flota: 1 }], ['balde', 10, [44, 80], [0.8, 1.3], 'abajo'], ['caramelo', 26, [32, 75], [1.2, 2.4], 'abajo']],
  },
  merienda: {
    pal: { piso: '#ffb84d', piso2: '#ffa22e', borde: '#fff3d6', pared: '#4f8dff', poste: '#ff9f1c', acento: '#ffd23f', acento2: '#38b6ff', peligro: '#ff4d6d', blanco: '#ffffff', metal: '#6b7a99', madera: '#e3a35c', madera2: '#c98744', cinta: '#46506e', hielo: '#bfefff', puerta: '#ff8fab', galleta: '#f2b866', galleta2: '#ff9ebb', galleta3: '#9b5f37' },
    cielo: ['#43a6e8', '#b7ecff', '#fff4d9'], sol: ['#fff0d0', 2.6, [-0.4, 0.85, 0.35]], hemi: ['#ffffff', '#e0b684', 1.3], niebla: ['#e8f6ff', 90, 320],
    abajo: { tipo: 'mantel', alto: -58, c1: '#ff6b81', c2: '#fff6ec', c3: '#ffffff' }, nubes: 10,
    alrededor: [['caramelo', 18, [55, 105], [2.4, 4.6], 'abajo'], ['balde', 7, [70, 120], [2, 3.2], 'abajo'], ['globo', 8, [40, 90], [0.8, 1.5], 4, { flota: 1 }]],
  },
};
export const COLOR_GALLETA = { galleta: '#f2b866', galleta2: '#ff9ebb', galleta3: '#a4673d' };
