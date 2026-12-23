# Armas y disparo

Volver a [[Inicio]] · datos en [[items.js]], lógica en [[main.js]] y [[server.js]]

## Armas (`WEAPONS`)

Números de 2026-12-22 (Claude, tomados de los del género). Daño de común a legendaria.

| Arma | Munición | Daño | Cabeza | Entre tiros | Cargador | Recarga | Sacar | Notas |
|---|---|---|---|---|---|---|---|---|
| Pistola | ligera | 25 a 29 | ×1,75 | 0,15 s | 16 | 1,5 s | 0,25 s | semiautomática |
| Subfusil | ligera | 17 a 21 | ×1,6 | 0,083 s | 30 | 2,1 s | 0,25 s | automática |
| Rifle de asalto | media | 30 a 36 | ×1,5 | 0,18 s | 30 | 2,4 s | 0,35 s | automática |
| Escopeta | cartuchos | 92 a 128 (10 perdigones) | ×1,75, tope 170 | 1,2 s | 5 | 0,75 s por cartucho | 0,55 s | dibujo de perdigones fijo |
| Francotirador | pesada | 105 a 116 | ×2,5 | 1,5 s | 1 | 2,5 s | 0,6 s | mira telescópica, bala a 260 m/s que cae |
| Lanzacohetes | cohetes | 97 a 121 | no | 1,3 s | 1 | 2,8 s | 0,6 s | área de radio 5, cohete a 50 m/s |
| Escopeta táctica (2026-12-23) | cartuchos | 72 a 88 (10 perdigones) | ×1,5, tope 132 | 0,67 s | 8 | 0,6 s por cartucho | 0,45 s | pega menos y tira más seguido |
| Revólver (2026-12-23) | pesada | 76 a 84, de rara a legendaria | ×2 | 1,05 s | 6 | 2,1 s | 0,4 s | semiautomática, patea fuerte |
| Rifle de ráfaga (2026-12-23) | media | 27 a 33 | ×1,5 | 0,56 s entre ráfagas | 30 | 2,3 s | 0,35 s | tres tiros a 0,07 s |

- El daño por rareza está en `dmg[rareza]` de cada arma; las rarezas solo acortan la recarga (`RARITIES.reload`).
- **Distancia** (`lejos`, `factorDistancia`): entero hasta cierta distancia y después baja parejo hasta un mínimo. El rifle: entero a 50 m, 66 % a 120 m. La escopeta: entero a 6 m, 52 % a 15 m.
- `danioTiro(it, n, nh, d)` hace la cuenta (perdigones, cabezas, distancia y tope) y la usa el servidor.
- Las demás columnas de la tabla están explicadas arriba de `WEAPONS` en [[items.js]].

## Sensación al tirar ([[punteria.js]])

- El primer tiro apuntando y quieto va justo al centro de la mira. Cada tiro seguido abre la dispersión (`flor`) y al soltar se cierra. Caminar la abre 1,35 veces, correr más, y en el aire el doble.
- La mira de la pantalla se abre con la misma dispersión que tienen las balas.
- La cámara patea (`retro`) y vuelve sola el 62 %; lo que ya se corrigió con el mouse no vuelve dos veces.
- Cambiar de arma tiene demora (`saca`) y no saltea la cadencia del arma anterior. Un clic hecho hasta 0,14 s antes de poder tirar no se pierde. La cadencia no depende de los FPS.

- **Ráfaga** (`rafaga: [tiros, segundos]`): un toque tira los tres aunque se suelte el gatillo; cambiar de arma la corta. Manteniendo apretado sigue de ráfaga en ráfaga. `tirosPorSegundo` da el ritmo real para el servidor, los bots y el cartel de daño por segundo.

## Flujo de un disparo

1. El cliente (`tryShoot` en [[main.js]]) hace los raycasts y manda `shoot` con `n` (número de tiro), `from`, `to` y `hits` (cada uno con `n` perdigones y `nh` a la cabeza).
2. El servidor revisa que el jugador esté en el piso, que el arma tenga balas, que haya terminado de sacarla y la cadencia por arma (con lugar para tiros que llegan amontonados por la red), descuenta una bala y reenvía `shot` a los demás.
3. `aplicarImpacto` valida el rango y aplica daño a jugadores (`damagePlayer`, el escudo absorbe primero) o a estructuras (`damageStruct` para las construidas, `damagePieza` para las del mapa: ver [[Estructuras rompibles]]). Al tirador le manda `hitConfirm`.
4. **Balas y cohetes que viajan** (armas con `vel`, [[proyectiles.js]]): `shoot` lleva `v` (velocidad) en vez de `hits`. El que tiró los mueve en su pantalla y los choca contra lo que hay en ese momento, así una pared levantada a tiempo frena el cohete. Cuando pegan manda `impacto` `{ n, at, h }`. El servidor lo acepta una sola vez por tiro y solo si la bala pudo haber llegado en ese tiempo. Los demás dibujan la misma bala con el `v` de `shot`, y la oyen silbar si pasa cerca. Los cohetes de los bots los sigue llevando el servidor con el tiempo de viaje.
5. `explode`: el que dispara recibe la mitad del daño; también rompe las piezas del mapa dentro del radio.

## Recarga

`reload` toma munición del tipo del arma; el cargador se llena al 95 % del tiempo de recarga (que depende de la rareza). La **escopeta carga de a un cartucho** (`cartucho`): cada uno que entra ya se puede tirar y disparar corta la recarga. El clip de [[rig.js]] repite la parte del medio y el sonido de [[audio.js]] suena una vez por cartucho. Cambiar de arma (`sel`) corta la recarga. Las animaciones de recarga y bombeo están en [[rig.js]] y [[Pipeline de armas]].

Pruebas: `node tools/combate/servidor.mjs` (reglas del servidor) y `node tools/combate/juego.mjs` (puntería en Node y tiros en el navegador).

## Animación del arma en el personaje

- Posturas para sostener y apuntar: tabla `ARMAS` de `heroe_clips.py` ([[Pipeline del héroe]]). Las recargas arrancan y terminan en esa misma postura.
- Recargas y bombeo: `heroe_recargas.py` ([[Pipeline de armas]]), reproducidos por [[rig.js]].
- Retroceso: cada tiro (propio, o el `shot` de otro jugador) marca `recoil = 1` en [[main.js]] y `retroceso` en [[rig.js]] lo convierte en un impulso a un resorte amortiguado. Con la tabla `RETRO` cada arma inclina el pecho (`sube`), levanta el arma en la mano (`flip`), la corre hacia atrás (`atras`) y gira un poco el torso a un lado al azar (`giro`). Apuntando el retroceso es el 70 %.
- Control: `armas_choque.py` mide cuánto se mete el arma en el cuerpo en cada pose y cada cuadro de las recargas ([[Pipeline de armas]]).

## Apuntar

Clic derecho, solo con armas (`canAim`). Con el francotirador se ve la mira telescópica (`#scope` en [[salto-final.html]]).

## Íconos en la barra (2026-11-26)

Cada arma de la barra de items se ve con su foto, sacada del mismo modelo de `armas.glb` con la franja de su rareza ([[iconos.js]]). Al costado de la barra se lee el nombre y la rareza del arma que tenés en la mano.

**2026-12-22.** Los perdigones a la cabeza se cuentan uno por uno (`nh`). La cadencia la controla el servidor por arma. Con la tormenta el inventario llega 2 veces por segundo en vez de 10.
