// Nombres de los rivales manejados por la compu de Kartazo. Cómo manejan está en public/juegos/karts/js/piloto.js.
const NOMBRES = ['Tuco', 'Mora', 'Pancho', 'Chispa', 'Rulo', 'Tita', 'Beto', 'Lola', 'Cacho', 'Nina', 'Toto', 'Pipa', 'Coco', 'Frida', 'Milo', 'Uma'];
export function nombreBot(usados) {
  const libres = NOMBRES.filter((n) => !usados.has(n));
  return (libres.length ? libres : NOMBRES)[Math.floor(Math.random() * (libres.length || NOMBRES.length))];
}
