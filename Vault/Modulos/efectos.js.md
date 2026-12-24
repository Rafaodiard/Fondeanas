# efectos.js

Volver a [[Inicio]] · la parte de la tormenta en [[Tormenta]] · pedido en [[Memoria/Efectos visuales y tormenta|Efectos visuales y tormenta]]

Archivo: `public/js/efectos.js` (solo cliente). Todo lo que se ve y no cambia las reglas: junta el motor ([[particulas.js]]), el catálogo de efectos sueltos ([[estallidos.js]]) y los pedazos 3D ([[escombros.js]]), y agrega estelas de balas, sacudida de cámara, indicadores en pantalla y los efectos de la [[Tormenta]]. [[main.js]] lo crea una vez con `crearEfectos({ scene, camera, renderer, hud, sfx, suelo, superficie })` (`suelo(x, z, y)`: altura del piso o del agua; `superficie(x, y, z)`: 'Pasto', 'Agua'…) y lo usa como `fx`; estilos en `public/efectos.css` (enlazado en [[salto-final.html]]).

## Cómo está hecho (rendimiento)

- **Partículas** (2026-12-23): un `Particulas` de [[particulas.js]] con tope 2200 (`parts`) y otro con tope 90 para las marcas del piso y las paredes (`marcas`: agujeros de bala y manchas quemadas). Son un dibujo cada uno; si se llenan, la nueva pisa a la más vieja. Reemplazan a los dos sistemas de puntos (1400 + 700) que se movían en el procesador.
- **Estelas** (`Estelas`): hasta 48 cintas que miran a la cámara en una sola malla; la cabeza viaja del arma al impacto (520 m/s, escopeta 420, francotirador 950) con cola que se apaga, y se ensanchan de lejos para no quedar en menos de un píxel. Reemplazan a las líneas que creaba `addTracer` en cada tiro.
- **Pared de la tormenta**: cilindro abierto de 128 lados con un `ShaderMaterial` (ruido 3D en coordenadas del mundo, así no hay costura): remolinos que suben, rayas verticales y ondas; más opaca y clara cuanto más cerca está la cámara (8 a 140 m) y se apaga arriba: de cerca entre 180 y 750 m de alto, de lejos (500 m o más) entre 40 y 300 m y un 20 % más transparente, para que no tiña el cielo de toda la partida (2026-12-23). Destella con los relámpagos (`uFlash`). Lo que queda más allá de `camera.far` (490 m en Mínima) lo dibuja `paredLejos`, una segunda pasada detrás de todo que solo se prende si hace falta: sin eso quedaba un agujero de cielo limpio con forma de arco (2026-12-24).
- **Motas de la tormenta**: 420 puntos que se calculan enteros en la placa (se repiten en una caja de 46 m que sigue a la cámara y vuelan con el viento, que gira alrededor del centro de la tormenta); no gastan nada del procesador.
- **Rayos de la tormenta** (2026-12-23): con cada relámpago cae un rayo de verdad (`fx.rayo`) a 35-130 m de la cámara, solo adentro de la tormenta, y el trueno llega más tarde cuanto más lejos cayó.
- Opción *Efectos visuales* (`efectos`, Video: Altos / Bajos; en las calidades Muy baja y Mínima de [[calidad.js]] van siempre como Bajos, con `fx.efectosPocos`): en Bajos sale un 45 % de las partículas y de los pedazos, la mitad de las motas y no hay polvo de pasos ni humo del fogonazo. Opción *Sacudida de cámara* (`sacudida`, sí). Ver [[Configuración y controles]].
- Medido el 2026-12-23 en la nube, sin placa: actualizar todo con las partículas al tope tarda 0,04 ms por cuadro, y una explosión con nueve impactos a 9 m suma hasta 1,7 ms a un cuadro de 84 ms en Mínima (2 %) y hasta 6,7 ms a uno de 460 ms en Alta.

## Efectos sueltos

La tabla con cada función y cuándo se llama está en [[estallidos.js]]. Acá quedan `estela(a, b, arma)` (la cinta de la bala; las del francotirador y el revólver dejan además un humo finito), `escudoPropio(at)` (te rompieron el escudo: vidrios alrededor y el destello celeste de `#fxEscudo`) y `explosionFx` de [[main.js]], que suma el sonido.

## Pantalla

- `#fxDanio`: arcos rojos alrededor de la mira que apuntan al que te pegó (`danioDesde`, con el `from` del mensaje `inv`; siguen apuntando mientras girás, 1,6 s, hasta 4).
- `#fxVida`: bordes rojos que laten con 25 de vida o menos.
- `#fxEscudo`: destello celeste cuando se rompe el escudo propio.
- `sacudir(f)` + `aplicarCamara(camera)`: main.js la llama después de `updateCamera`.
- `#fxTormenta`, `#fxRelampago`, `#fxAviso`, `#fxAnuncio`: los de la [[Tormenta]].

## Cada cuadro

`fx.update(dt, { t, tormenta, estado, jugador, vida, vivo, corriendo, desliza, nada, vel })`: `desliza` y `nada` cambian el polvo de los pasos por más cantidad o por ondas en el agua, y `vel` (solo cayendo o en paracaídas) prende las rayitas de viento; `tormenta` es lo que devuelve `updateStorm` (o `null` fuera de partida), `jugador` es `me.pos` si está jugando (si no, los efectos de la tormenta siguen a la cámara, por ejemplo mirando a otro). `fx.reiniciar()` en `showLobby` y `setupMatch` vacía todo y devuelve la niebla. `fx.nieblaBase(cerca, lejos)` (2026-12-01): [[calidad.js]] acerca la niebla en las calidades bajas; si la bruma de la tormenta la está tiñendo, cambia la que va a volver al salir. Los objetos llevan `userData.keep` para que `ensureWorld` no los borre.

Lo prueba `tools/efectos/pruebas.mjs` (ver [[Tormenta]]).
