// Lista de juegos de la portada (public/index.html → portada/portada.js). Para sumar un juego nuevo alcanza con
// agregar un objeto acá; el servidor (servidor/hosting.js rutaPagina) también lee esta lista para saber en qué
// dirección vive cada juego.
//
// Campos de cada juego:
//   id          identificador único, en minúsculas y con guiones (también se usa para el color y las pruebas)
//   nombre      el nombre que se ve en la tarjeta
//   tipo        el género en pocas palabras ("Battle royale", "Carreras", …)
//   descripcion una o dos oraciones
//   imagen      portada 16:9 (1280×720 va bien), relativa a public/
//   ruta        a dónde lleva "Jugar": "/salto-final", o "/juegos/<id>/" si el juego tiene su propia carpeta
//   pagina      (opcional) el HTML del juego dentro de public/ cuando la ruta no es una carpeta
//   etiquetas   chips cortos que se ven en la tarjeta
//   color       color de acento de la tarjeta
//   destacado   (opcional) true = va grande arriba de todo; si ninguno lo tiene, va el primero
//   proximamente (opcional) true = se muestra pero todavía no se puede entrar (sin ruta)

// nombre del sitio: la última palabra va en dorado en el logo ("Pochoclo Arcade" → POCHOCLO + ARCADE)
export const SITIO = {
  nombre: 'Pochoclo Arcade',
  lema: 'Juegos para jugar en el navegador con tus amigos, sin instalar nada.',
};

export const JUEGOS = [
  {
    id: 'salto-final',
    nombre: 'Fortnine',
    tipo: 'Battle royale',
    descripcion: 'Saltá del bus volador sobre una isla con 10 pueblos, juntá armas, construí para cubrirte y quedá último en pie mientras la tormenta se cierra.',
    imagen: 'portada/img/salto-final.jpg',
    ruta: '/salto-final',
    pagina: 'salto-final.html',
    etiquetas: ['3D', 'Online', 'Salas con código', 'Bots', 'Construcción'],
    color: '#ffd23f',
    destacado: true,
  },
  {
    id: 'obstaculos',
    nombre: 'Gran Tropezón',
    tipo: 'Carrera de obstáculos',
    descripcion: 'Hasta 24 corredores largan a la vez y en cada ronda quedan afuera los últimos. Esquivá molinos, bochas y puertas falsas, y tocá primero el pochoclo de oro.',
    imagen: 'portada/img/obstaculos.jpg',
    ruta: '/juegos/obstaculos/',
    etiquetas: ['3D', 'Online', 'Salas con código', 'Bots', '12 recorridos'],
    color: '#ff5c8a',
  },
  {
    id: 'karts',
    nombre: 'Kartazo',
    tipo: 'Carreras de karts',
    descripcion: 'Derrapá, juntá alfajores y tirá bombuchas en cuatro pistas argentinas. Corré solo, con cualquiera o con tus amigos, hasta 12 en la misma carrera.',
    imagen: 'portada/img/karts.jpg',
    ruta: '/juegos/karts/',
    etiquetas: ['3D', 'Online', 'Salas con código', 'Rivales de la compu', 'Copa'],
    color: '#ff4b3a',
  },
  {
    id: 'casino',
    nombre: 'La Última Ficha',
    tipo: 'Casino por noches',
    descripcion: 'Caminá por un casino de cinco pisos y sentate a jugar. Cada noche hay que llegar al objetivo para volver a dormir a casa. Jugá solo o con amigos y una sola billetera: si se quedan sin plata, pierden.',
    imagen: 'portada/img/casino.jpg',
    ruta: '/juegos/casino/',
    etiquetas: ['3D en primera persona', 'Solo o hasta 6', 'Salas con código', 'Plata compartida', 'Plata de mentira'],
    color: '#e3b554',
  },
];
