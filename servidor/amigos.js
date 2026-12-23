// Amigos de la cuenta, los mismos en todos los juegos de la página: pedidos, lista, dónde está jugando cada uno e
// invitaciones a la sala. La lista se guarda en la cuenta (u.amigos, con los nombres en minúsculas); quién está
// conectado y las invitaciones viven solo en memoria.
//   GET  /api/amigos                                     la lista, los pedidos y las invitaciones
//   POST /api/amigos/pedir | aceptar | sacar {usuario}   sacar también rechaza un pedido o cancela uno enviado
//   POST /api/amigos/invitar {usuario}                   lo invita a la sala donde está quien invita
//   POST /api/amigos/descartar {usuario}                 borra la invitación que mandó ese usuario
const MAX_AMIGOS = 100;
const MAX_PEDIDOS = 50;
const CONECTADO_MS = 45_000;  // la página pregunta cada 15 s: si pasan 45 sin preguntar, se fue
const INVITACION_MS = 3 * 60_000;

const clave = (nombre) => String(nombre ?? '').trim().toLowerCase().slice(0, 40);
const error = (mensaje, codigo = 400) => ({ ok: false, error: mensaje, codigo });

export class Amigos {
  // lugares(): Map de cuenta en minúsculas → { juego, nombre, ruta, sala, entra }: en qué sala está cada uno ahora
  constructor(cuentas, { lugares = () => new Map() } = {}) {
    this.cuentas = cuentas;
    this.lugares = lugares;
    this.vistos = new Map();        // cuenta → cuándo preguntó por última vez
    this.invitaciones = new Map();  // cuenta invitada → Map(quién invita → { sala, juego, hasta })
  }

  de(u) {
    u.amigos ||= {};
    for (const k of ['lista', 'recibidas', 'enviadas']) if (!Array.isArray(u.amigos[k])) u.amigos[k] = [];
    return u.amigos;
  }
  poner(u, campo, c) { const l = this.de(u)[campo]; if (!l.includes(c)) l.push(c); }
  quitar(u, campo, c) { const a = this.de(u); a[campo] = a[campo].filter((x) => x !== c); }

  ver(u) {
    const yo = clave(u.usuario), t = this.cuentas.ahora(), a = this.de(u), lugares = this.lugares();
    this.vistos.set(yo, t);
    const nombres = (l) => l.map((c) => this.cuentas.usuario(c)?.usuario).filter(Boolean);
    const amigos = a.lista.map((c) => {
      const o = this.cuentas.usuario(c);
      if (!o) return null;
      const lugar = lugares.get(c) || null;
      return { usuario: o.usuario, conectado: !!lugar || t - (this.vistos.get(c) ?? -Infinity) < CONECTADO_MS, lugar };
    }).filter(Boolean);
    amigos.sort((x, y) => (!!y.lugar - !!x.lugar) || (y.conectado - x.conectado) || x.usuario.localeCompare(y.usuario));
    return { ok: true, amigos, recibidas: nombres(a.recibidas), enviadas: nombres(a.enviadas), invitaciones: this.invitacionesDe(yo, a, lugares, t), lugar: lugares.get(yo) || null };
  }

  // Solo valen mientras quien invitó siga siendo amigo y siga en esa sala
  invitacionesDe(yo, a, lugares, t) {
    const mias = this.invitaciones.get(yo);
    if (!mias) return [];
    const aca = lugares.get(yo);
    for (const [quien, inv] of mias) {
      const l = lugares.get(quien);
      if (inv.hasta < t || !a.lista.includes(quien) || l?.sala !== inv.sala || l.juego !== inv.juego || (aca?.sala === inv.sala && aca.juego === inv.juego)) mias.delete(quien);
    }
    if (!mias.size) this.invitaciones.delete(yo);
    return [...mias].map(([quien, inv]) => ({ id: inv.id, usuario: this.cuentas.usuario(quien).usuario, lugar: lugares.get(quien) }));
  }

  pedir(u, nombre) {
    const yo = clave(u.usuario), c = clave(nombre), o = c && this.cuentas.usuario(c);
    if (!o) return error('No existe ningún usuario con ese nombre.', 404);
    if (c === yo) return error('Ese sos vos.');
    const a = this.de(u), b = this.de(o);
    if (a.lista.includes(c)) return error(`${o.usuario} ya es tu amigo.`, 409);
    if (a.recibidas.includes(c)) return this.aceptar(u, c); // los dos se pidieron: ya son amigos
    if (a.enviadas.includes(c)) return error(`Ya le mandaste un pedido a ${o.usuario}. Falta que lo acepte.`, 409);
    if (a.lista.length >= MAX_AMIGOS) return error(`Llegaste al máximo de ${MAX_AMIGOS} amigos.`);
    if (a.enviadas.length >= MAX_PEDIDOS) return error('Tenés muchos pedidos sin responder. Cancelá alguno.');
    if (b.recibidas.length >= MAX_PEDIDOS) return error(`${o.usuario} tiene demasiados pedidos sin responder.`);
    this.poner(u, 'enviadas', c);
    this.poner(o, 'recibidas', yo);
    this.cuentas.guardar();
    return { ...this.ver(u), aviso: `Le mandaste un pedido a ${o.usuario}.` };
  }

  aceptar(u, nombre) {
    const yo = clave(u.usuario), c = clave(nombre), o = this.cuentas.usuario(c);
    if (!o || !this.de(u).recibidas.includes(c)) return error('Ese pedido ya no está.', 404);
    if (this.de(u).lista.length >= MAX_AMIGOS) return error(`Llegaste al máximo de ${MAX_AMIGOS} amigos.`);
    if (this.de(o).lista.length >= MAX_AMIGOS) return error(`${o.usuario} llegó al máximo de amigos.`);
    this.soltar(u, yo, o, c);
    this.poner(u, 'lista', c);
    this.poner(o, 'lista', yo);
    this.cuentas.guardar();
    return { ...this.ver(u), aviso: `${o.usuario} y vos ya son amigos.` };
  }

  soltar(u, yo, o, c) {
    for (const campo of ['lista', 'recibidas', 'enviadas']) { this.quitar(u, campo, c); if (o) this.quitar(o, campo, yo); }
  }
  sacar(u, nombre) {
    const c = clave(nombre);
    this.soltar(u, clave(u.usuario), this.cuentas.usuario(c), c);
    this.cuentas.guardar();
    return this.ver(u);
  }

  invitar(u, nombre) {
    const yo = clave(u.usuario), c = clave(nombre), o = this.cuentas.usuario(c);
    if (!o || !this.de(u).lista.includes(c)) return error('Solo podés invitar a tus amigos.', 403);
    const l = this.lugares().get(yo);
    if (!l) return error('Primero entrá a una sala y después invitalo.');
    if (!this.invitaciones.has(c)) this.invitaciones.set(c, new Map());
    const t = this.cuentas.ahora();
    this.invitaciones.get(c).set(yo, { id: `${yo}-${t}`, juego: l.juego, sala: l.sala, hasta: t + INVITACION_MS });
    return { ...this.ver(u), aviso: `Invitaste a ${o.usuario}.` };
  }
  descartar(u, nombre) {
    this.invitaciones.get(clave(u.usuario))?.delete(clave(nombre));
    return this.ver(u);
  }

  // La llama servidor/api.js, ya con la sesión revisada
  atender(u, metodo, ruta, cuerpo) {
    if (ruta === '/api/amigos') return metodo === 'GET' ? this.ver(u) : error('Método no permitido.', 405);
    const accion = ruta.slice('/api/amigos/'.length);
    if (metodo !== 'POST' || !['pedir', 'aceptar', 'sacar', 'invitar', 'descartar'].includes(accion)) return error('No existe esa acción.', 404);
    return this[accion](u, cuerpo.usuario);
  }
}
