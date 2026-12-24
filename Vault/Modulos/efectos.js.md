# efectos.js

Volver a [[Inicio]] · la parte de la tormenta en [[Tormenta]] · pedido en [[Memoria/Efectos visuales y tormenta|Efectos visuales y tormenta]]

Archivo: `public/js/efectos.js` (solo cliente). Todo lo que se ve y no cambia las reglas: partículas, estelas de balas, fogonazos, sacudida de cámara, indicadores en pantalla y los efectos de la [[Tormenta]]. [[main.js]] lo crea una vez con `crearEfectos({ scene, camera, renderer, hud, sfx })` y lo usa como `fx`; estilos en `public/efectos.css` (enlazado en [[salto-final.html]]).

## Cómo está hecho (rendimiento)

- **Partículas** (`Particulas`): dos sistemas de puntos, uno que suma luz (chispas, fuego, destellos, brillitos; tope 1400) y uno normal (polvo, humo, pedazos; tope 700). Cada uno es **una sola llamada de dibujo**: arreglos fijos, las vivas siempre al principio y se sube a la placa solo lo que está vivo (`addUpdateRange`). Si se llena, lo nuevo no sale. Cada partícula tiene vida, tamaño inicial y final, gravedad (negativa = sube), roce y alfa; aparece rápido y se apaga en el último 45 % de su vida. Los colores van en sRGB porque el shader escribe directo en pantalla.
- **Estelas** (`Estelas`): hasta 48 cintas que miran a la cámara en una sola malla; la cabeza viaja del arma al impacto (520 m/s, escopeta 420, francotirador 950) con cola que se apaga, y se ensanchan de lejos para no quedar en menos de un píxel. Reemplazan a las líneas que creaba `addTracer` en cada tiro.
- **Pared de la tormenta**: cilindro abierto de 128 lados con un `ShaderMaterial` (ruido 3D en coordenadas del mundo, así no hay costura): remolinos que suben, rayas verticales y ondas; más opaca y clara cuanto más cerca está la cámara (8 a 140 m) y se apaga arriba (180 a 750 m). Destella con los relámpagos (`uFlash`). Lo que queda más allá de `camera.far` (490 m en Mínima) lo dibuja `paredLejos`, una segunda pasada detrás de todo que solo se prende si hace falta: sin eso quedaba un agujero de cielo limpio con forma de arco (2026-12-24).
- **Motas de la tormenta**: 420 puntos que se calculan enteros en la placa (se repiten en una caja de 46 m que sigue a la cámara y vuelan con el viento, que gira alrededor del centro de la tormenta); no gastan nada del procesador.
- Opción *Efectos visuales* (`efectos`, Video: Altos / Bajos; en las calidades Muy baja y Mínima de [[calidad.js]] van siempre como Bajos, con `fx.efectosPocos`): en Bajos sale un 45 % de las partículas, la mitad de las motas, menos escombros y no hay polvo de pasos ni humo del fogonazo. Opción *Sacudida de cámara* (`sacudida`, sí). Ver [[Configuración y controles]].
- `tools/efectos/pruebas.mjs` mide que actualizar todo con las partículas al tope tarde menos de 4 ms por cuadro (en el navegador sin placa de la nube dio 0,07 a 0,14 ms).

## Efectos sueltos (los llama main.js)

| Función | Cuándo | Qué se ve |
|---|---|---|
| `chispas(at, color, n)` | `sparks` de [[main.js]] (pico, críticos de [[golpes.js]]) | chispas que saltan y caen + polvito |
| `fogonazo(at, dir, arma)` | cada tiro propio y de los demás (hasta 200 m) | destello en la boca, dos lenguas hacia adelante, chispas y humito |
| `estela(a, b, arma)` | cada perdigón / bala | ver arriba |
| `impacto(at, n, color)` | bala que pega en algo que no es un jugador | destello, chispas que rebotan sobre la normal y polvo del color de lo golpeado (`colorSuperficie` en main.js) |
| `golpeJugador(at, escudo, cabeza)` | `hitConfirm` | destello y chispas celestes (escudo), amarillas (cabeza) o blancas |
| `explosion(at, color, escala)` | `explosionFx` (cohetes, autos que explotan) | destello, bola de fuego, humo que sube, chispas y sacudida si está a menos de 45 m |
| `humoCohete(at, dt)` | cohete en vuelo | estela de humo y fuego |
| `construir(centro, color, ancho)` | `structAdd` a menos de 60 m | polvo alrededor de la base y chispitas del material |
| `romper(caja, color)` | `structDel` y `pzRota` a menos de 120 m (junto con los `escombros` de main.js) | pedazos del color y nube de polvo |
| `recoger(at, color)` | `removeItem` de un objeto a menos de 5 m | aro de brillitos del color del objeto |
| `aterrizar(at, agua, fuerza)` | caer al piso desde la caída, el paracaídas o un salto rápido | anillo de polvo o salpicadura |
| `pisada(at)` | corriendo o deslizándose (cada 0,16 s) | polvito |
| `curar(at, escudo)` | sube la vida (verde) o el escudo (celeste) | brillitos que suben alrededor del cuerpo |
| `eliminado(at, color)` | `death` a menos de 150 m | el cuerpo se desarma en luz de su color |

## Pantalla

- `#fxDanio`: arcos rojos alrededor de la mira que apuntan al que te pegó (`danioDesde`, con el `from` del mensaje `inv`; siguen apuntando mientras girás, 1,6 s, hasta 4).
- `#fxVida`: bordes rojos que laten con 25 de vida o menos.
- `sacudir(f)` + `aplicarCamara(camera)`: main.js la llama después de `updateCamera`.
- `#fxTormenta`, `#fxRelampago`, `#fxAviso`, `#fxAnuncio`: los de la [[Tormenta]].

## Cada cuadro

`fx.update(dt, { t, tormenta, estado, jugador, vida, vivo, corriendo })`: `tormenta` es lo que devuelve `updateStorm` (o `null` fuera de partida), `jugador` es `me.pos` si está jugando (si no, los efectos de la tormenta siguen a la cámara, por ejemplo mirando a otro). `fx.reiniciar()` en `showLobby` y `setupMatch` vacía todo y devuelve la niebla. `fx.nieblaBase(cerca, lejos)` (2026-12-01): [[calidad.js]] acerca la niebla en las calidades bajas; si la bruma de la tormenta la está tiñendo, cambia la que va a volver al salir. Los objetos llevan `userData.keep` para que `ensureWorld` no los borre.

Lo prueba `tools/efectos/pruebas.mjs` (ver [[Tormenta]]).
