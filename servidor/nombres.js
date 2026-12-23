// Nombres que ven los demás: limpia letras invisibles o apiladas y no deja pasar malas palabras. Lo usan las cuentas nuevas
// (cuentas.js), Salto Final (server.js) y los demás juegos con salas (juegos/salas.js).
// Para sumar una palabra: en DENTRO si nunca aparece adentro de una palabra normal; si no, en SUELTAS (tiene que ser la
// palabra entera). Si DENTRO rechaza un nombre bueno, su raíz va en BUENAS. Prueba: node tools/seguridad/cuentas.mjs

const DENTRO = `puta puto putit puton mierda sorete garcha pelotud boludo boluda boludit conchudo conchuda laconcha tuconcha conchadetu conchatuma
  hijodeput hijadeput pajero pajera pajear chupapij chupamel chupame lapija mipija tupija pijud pijon vergud vergota laverga miverga tetona ojete culiad culead rompecul lamecul
  caraculo miculo tuculo cojud cojon mogolic maricon retrasad subnormal sidos malparid pendej cabron gilipoll chingad chingar chingatu gonorrea
  violador violacion violart pedofil pederast prostitut hitler porno suicid drogadict cocaina
  fuck bitch nigger nigga faggot pussy whore asshole dickhead bullshit shithead motherf vagina hentai porn caralho buceta`;
const SUELTAS = `culo culos culon culona culito concha conchas pija pijas verga vergas pene penes teta tetas orto ortos forro forra forros trolo trola trolos trolas
  putear cojer garchar garcho cagar cagon cagona cagada marica maricas zorra perra mogol nazi nazis semen sexo sexy violar violo matate
  hdp hdmp hjdp lpm lptm ctm lcdtm lctm ptm fdp anal ano anus
  shit shitty fuk fck fag cunt dick dicks cock cocks slut penis cum rape rapist kys kkk milf boobs tits viado`;
const BUENAS = `comput disput reputac diputad imputa amputa pijama`;

// Letras de otros alfabetos que se ven iguales a las nuestras, y números o signos que se usan como letras.
const PARECIDAS = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', к: 'k', т: 't', м: 'm', н: 'h', в: 'b', ѕ: 's', ј: 'j', и: 'u', п: 'n', α: 'a', ε: 'e', ο: 'o', ρ: 'p', τ: 't', υ: 'u', ι: 'i', κ: 'k', ν: 'v', ø: 'o', ı: 'i', ł: 'l', đ: 'd' };
const NUMEROS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i', '€': 'e' };

const sinK = (s) => s.replace(/k/g, 'c'); // kulo = culo
// "puto" → p+u+t+o+ y "perra" → p+e+r{2,}a+: las letras repetidas de más no engañan, y "pera" no es "perra"
const patron = (p) => sinK(p).replace(/(.)\1*/g, (l) => (l.length > 1 ? `${l[0]}{${l.length},}` : `${l}+`));
const lista = (t) => t.trim().split(/\s+/).map(patron).join('|');
const RE_DENTRO = new RegExp(lista(DENTRO)), RE_SUELTA = new RegExp(`^(?:${lista(SUELTAS)})$`), RE_BUENA = new RegExp(lista(BUENAS), 'g');

const INVISIBLES = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}\u115F\u1160\u3164\uFFA0]/gu;

function mala(s) {
  const letras = sinK(s);
  if (RE_DENTRO.test(letras.replace(/[^a-z]/g, '').replace(RE_BUENA, ' '))) return true;
  // letras separadas ("c u l o", "h.d.p") cuentan como una palabra
  const juntas = letras.replace(/(?<![a-z])(?:[a-z][^a-z]+)+[a-z](?![a-z])/g, (m) => m.replace(/[^a-z]/g, ''));
  return juntas.split(/[^a-z]+/).some((p) => RE_SUELTA.test(p));
}

/** ¿Tiene una mala palabra? Mira también números por letras (put0), letras repetidas, separadas o de otro alfabeto. */
export function nombreFeo(nombre) {
  const s = String(nombre).normalize('NFKD').replace(/\p{M}/gu, '').replace(INVISIBLES, '')
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').toLowerCase().replace(/[^\x00-\x7f]/g, (c) => PARECIDAS[c] || c);
  const conLetras = s.replace(/[0134578@$!|€]/g, (c) => NUMEROS[c] || c);
  return mala(s) || mala(conLetras) || (s.includes('1') && mala(s.replace(/1/g, 'l').replace(/[034578@$!|€]/g, (c) => NUMEROS[c] || c)));
}

/** Nombre de invitado listo para mostrar: hasta 16 letras, sin nada raro. Con una mala palabra queda "Jugador NN". */
export function nombreLimpio(v) {
  const s = (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, 200) : '').normalize('NFKC')
    .replace(INVISIBLES, '').replace(/[<>]/g, '').replace(/(\p{M})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim();
  const nombre = [...s].slice(0, 16).join('').trim();
  if (!nombre) return 'Jugador';
  return nombreFeo(nombre) ? `Jugador ${10 + Math.floor(Math.random() * 90)}` : nombre;
}

/** El de una cuenta. Las que ya existían con una mala palabra siguen entrando, pero los demás ven "Jugador". */
export const nombreDeCuenta = (usuario) => (nombreFeo(usuario) ? 'Jugador' : usuario);
