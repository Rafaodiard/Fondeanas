// Pilotos y karts para elegir, con sus características (de 1 a 5). La suma de piloto + kart es siempre pareja: ninguno es
// el mejor en todo. Lo usan el menú, el juego y el servidor.
export const PILOTOS = [
  { id: 'carpincho', nombre: 'Tranca', animal: 'Carpincho', velocidad: 4, aceleracion: 2, manejo: 2, peso: 5, frase: 'No se apura por nada, pero cuando agarra velocidad no lo frena nadie.' },
  { id: 'yaguarete', nombre: 'Manchas', animal: 'Yaguareté', velocidad: 5, aceleracion: 2, manejo: 3, peso: 3, frase: 'El más rápido del monte. Le cuesta arrancar.' },
  { id: 'llama', nombre: 'Pompona', animal: 'Llama', velocidad: 3, aceleracion: 3, manejo: 4, peso: 3, frase: 'Dobla con elegancia y escupe a quien la choca.' },
  { id: 'pinguino', nombre: 'Fresco', animal: 'Pingüino', velocidad: 2, aceleracion: 5, manejo: 4, peso: 2, frase: 'Sale como un tiro y en el hielo se siente en casa.' },
  { id: 'tatu', nombre: 'Bolita', animal: 'Tatú', velocidad: 3, aceleracion: 4, manejo: 3, peso: 3, frase: 'Parejo en todo, con caparazón y todo.' },
  { id: 'hornero', nombre: 'Barro', animal: 'Hornero', velocidad: 2, aceleracion: 4, manejo: 5, peso: 2, frase: 'Livianito: dobla donde ningún otro puede.' },
  { id: 'zorro', nombre: 'Pícaro', animal: 'Zorro', velocidad: 4, aceleracion: 3, manejo: 4, peso: 2, frase: 'Siempre encuentra el atajo.' },
  { id: 'yacare', nombre: 'Mordisco', animal: 'Yacaré', velocidad: 5, aceleracion: 1, manejo: 2, peso: 5, frase: 'Pesado y veloz. Mejor no cruzársele.' },
];
export const KARTS = [
  { id: 'clasico', nombre: 'Clásico', velocidad: 3, aceleracion: 3, manejo: 3, peso: 3, todoterreno: 3, frase: 'El de siempre: no falla.' },
  { id: 'choripan', nombre: 'Choripán', velocidad: 4, aceleracion: 3, manejo: 2, peso: 4, todoterreno: 3, frase: 'Recién salido de la parrilla.' },
  { id: 'colectivo', nombre: 'Colectivo', velocidad: 4, aceleracion: 2, manejo: 2, peso: 5, todoterreno: 3, frase: 'Con fileteado y todo. Correrse al fondo.' },
  { id: 'mate', nombre: 'Mate', velocidad: 2, aceleracion: 5, manejo: 3, peso: 3, todoterreno: 3, frase: 'Una cebada y sale disparado.' },
  { id: 'buggy', nombre: 'Buggy', velocidad: 2, aceleracion: 3, manejo: 4, peso: 3, todoterreno: 5, frase: 'La banquina también es pista.' },
  { id: 'formula', nombre: 'Fórmula', velocidad: 5, aceleracion: 2, manejo: 4, peso: 1, todoterreno: 1, frase: 'Vuela en la recta. Que no lo choquen.' },
];
export const pilotoDe = (id) => PILOTOS.find((p) => p.id === id) || PILOTOS[0];
export const kartDe = (id) => KARTS.find((k) => k.id === id) || KARTS[0];
/** Características sumadas (1 a 5): pesa un poco más el kart. */
export function combinar(p, k) {
  const a = pilotoDe(p), b = kartDe(k), o = { todoterreno: b.todoterreno };
  for (const c of ['velocidad', 'aceleracion', 'manejo', 'peso']) o[c] = a[c] * 0.45 + b[c] * 0.55;
  return o;
}
