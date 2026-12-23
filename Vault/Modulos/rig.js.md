# rig.js

Volver a [[Inicio]] · [[Arquitectura]]

Archivo: `public/js/rig.js`. Personaje con esqueleto y animaciones hechas en Blender (`personaje.glb`, ver [[Pipeline del héroe]]).

## Cómo anima

- Tres capas: **piernas** (cadera, columna baja y piernas; regex `PIERNAS`), **torso** (columna alta, brazo derecho y cabeza) y **brazo izquierdo** (regex `BRAZO_L`, del hombro a los dedos). El brazo izquierdo va con el torso, salvo en las poses que llevan el objeto solo en la mano derecha (`MANO_L_LIBRE`: `SostenerPico` y `Objeto`): ahí sale de la locomoción y se balancea al correr.
- Locomoción (`LOCO`): mezcla `Quieto`, `Caminar`, `Trote`, `Correr` y `Sprint` según la velocidad, con la fase sincronizada. La tabla dice cuántos metros avanza cada ciclo y la cadencia sale de la velocidad dividida por eso (tope `CADENCIA_MAX`), así los pies no patinan (2026-12-22; antes las velocidades naturales estaban calculadas a 30 fps y los clips son de 24).
- Los pesos de cada capa se acomodan para sumar 1 al aplicarlos; las acciones del mezclador se crean la primera vez que se usan y se paran al llegar a 0 (`poner`). De cada clip solo se cargan los giros y la posición de `Hips` y `ArmaR` (el resto es igual a la pose de reposo). Las tres mallas del héroe comparten un esqueleto (`unirEsqueletos`).
- Encima de los clips van las capas de [[cuerpoVivo.js]]: dirección de las piernas, vaivén del pecho, ladeo, caída de los saltos y golpes.
- Arriba se pone la pose del arma (`POSE_ARMA`: `SostenerPico`, `Rifle`, `Pistola`, `Lanzacohetes`, `Objeto`) o su versión al apuntar (`APUNTA`), o el golpe.
  - El pico se sostiene igual a cualquier velocidad (`SostenerPico` pesa 1 en el piso y 0,4 en el aire): el brazo derecho lo lleva al costado y el izquierdo se balancea con la carrera. Antes la pose se apagaba con la velocidad (a 2,5 m/s ya no estaba) y el brazo derecho se balanceaba con el pico en la mano, que atravesaba la pierna y el torso (2026-11-26).
- Después del mezclador se dobla la columna para apuntar adonde mira la cámara (`pitch`, de -1,35 a 1,2 rad):
  - **Con arma**: corrige el ángulo del cañón y lo reparte en la cadera (17 %, con los muslos compensando para que las piernas no se muevan), `Spine`, `Spine1` y `Spine2` (27 / 28 / 28 %). Tiene tope: `CURVA_APUNTA` (-55° a +65°) apuntando y `CURVA_CADERA` (-15° a +20°) con el arma a la cadera. Más allá los antebrazos se hundían en la panza y las manos chocaban con las rodillas al correr.
  - **Recargando**: el 40 % del `pitch`, repartido en toda la columna como con arma (40 / 30 / 30 %) y con el tope de `CURVA_CADERA`. El resto lo hacen el cuello y la cabeza.
  - **Sin arma** (locomoción, pico, objeto, golpe): `Spine` 9 %, `Spine1` 14 %, `Spine2` 17 %, cuello 20 % y cabeza 30 % del `pitch`. Mirando abajo, los brazos giran para atrás lo mismo que se dobló el pecho, o sea que cuelgan; si no, las manos se metían en la funda del muslo y en los bolsillos del chaleco. Mirando arriba siguen al pecho.
  - Lo revisa `brazos_choque.py` ([[Pipeline del héroe]]).
- Recargas (`RECARGA`: `RecargaRifle`, `RecargaSubfusil`, `RecargaPistola`, `RecargaEscopeta`, `RecargaFranco`, `RecargaCohete`) y bombeo de la escopeta (`BombeoEscopeta`, `BombeoEscopetaApunta`). Los clips vienen de `animaciones_armas.glb` ([[Pipeline de armas]]). La táctica usa los de la escopeta, el de ráfaga el del rifle y el revólver tiene `RecargaRevolver` (`animaciones_revolver.glb`). El revólver además mueve `martillo` (cae con el tiro y se amartilla solo) y `tambor` (gira 60° por tiro).
- Caída libre (`animaciones_caida.glb`): mezcla `CaidaPlaneo` / `Caida` / `CaidaPicada` según `x.caida` (-1 a 1).
- Paracaídas: `Abrir` una vez al pasar de `falling` a `glider` (`abrirT`), después `Paracaidas` mezclado con `ParacaidasIzq`, `ParacaidasDer` y `ParacaidasFreno` según `x.giro` y `x.freno`. Al tocar el piso desde el aire, `Aterrizaje` (`aterrizaT`) pisa la locomoción y se corta si sale corriendo. `Deslizar` reemplaza la locomoción con `x.desliz`.
- `placeParachute` cuelga `paracaidas.glb` de `ARNES` (entre los hombros del clip `Paracaidas`) y `animarParacaidas` maneja la apertura (`paraK`: sale arrugado con la forma `Plegado` y se infla con rebote entre 0,2 y 0,75 s), el cierre, los frenos (formas `FrenoL`/`FrenoR`) y las cuerdas de los frenos hasta las manos.
- `inclinar`: todo el cuerpo (grupo `pivote`, entre la raíz y el modelo) se ladea hacia la curva: en caída libre sobre la cadera y con el paracaídas sobre los hombros, así la vela se inclina con el cuerpo; al frenar se va un poco atrás.
- Piezas móviles del arma (`PIEZAS`): cargador, cerrojo, bomba, corredera, cohete, cartucho, bala.
- Retroceso (`retroceso`, al final de `animar`): cada tiro (`recoil = 1`, lo marca [[main.js]], también en los demás) empuja dos resortes: uno rápido (`R_*`, 4,5 Hz) que mueve el arma y uno lento (`C_*`, 1,7 Hz) que mueve el cuerpo. La tabla `RETRO` da por arma: `sube` (pecho), `flip` (el arma sobre el puño), `atras` (el arma en la mano), `giro` (de costado al azar), `brazos` (se levantan los dos), `hombro` (el derecho se va atrás) y `cuerpo` (el torso entero, lento). La cabeza compensa y sigue mirando al blanco. Ver [[Armas y disparo]].
- De la cadera a la mira (`u.apK`): por tiempo y con curva, 0,17 s para levantar (sube rápido, se pasa apenas y se asienta) y 0,26 s para bajar. Parado y apuntando, `respirar` mueve el pecho y los brazos (la mira pasea menos de medio grado).

## Funciones exportadas

`setRigEnv` (iluminación de entorno con `RoomEnvironment`), `hasRig`, `createRigCharacter`, `placeGlider`, `placeParachute`, `ARNES`, `animateRig`, `weaponRig`, `rigAction`, `rigStopAction`, `rigShot`, `rigGolpeado`, `rigSacar`, `rigEliminar`, `rigRevivir`, `ELIMINADO`, `colgarObjeto`, `ponerPlano`, `vaciarManos`, `rigSaltear` (cuadro que no se dibuja: el tiempo de las acciones corre igual).

Usa [[assets.js]] y [[cuerpoVivo.js]]. Lo usan [[models.js]], [[main.js]], [[eliminacion.js]] y [[visor.html]].

## Sentado en un auto (2026-11-26)

Con `state === 'auto'`, `animateRig` llama a `animarSentado`: pose `Quieto`, piernas dobladas por asiento (tabla `PIERNA`: el conductor con los pies en los pedales, atrás más encogidos), espalda contra el respaldo y brazos con IK de dos huesos (`ik2` de [[cuerpoVivo.js]]): el conductor lleva las manos a `x.manos` (dos puntos del aro del volante que le pasa [[manejar.js]]) y gira las muñecas con `x.giro`; los pasajeros apoyan las manos en los muslos. El arma no se ve. `CADERA_SENTADO` es la altura de la cadera sobre la suela en esa pose (para apoyar la cola en el almohadón). Ver [[Autos]].

## Bailes (2026-11-28)

- `animateRig` recibe en `x.dance` el nombre del clip del baile (lo da `clipBaile` de [[skins.js]]; `true` = `Baile`). Cuando cambia el baile, el reloj de ese clip vuelve a 0: así arranca junto con su música ([[musica.js]]).
- `posarBaile(char, clip, k)`: deja al personaje quieto en la fracción `k` de un clip (solo ese clip con peso). Lo usa [[vitrina.js]] para las fotos de los bailes. Ver [[Bailes]].

## Acciones (2026-12-23)

Los clips nuevos vienen de `animaciones_movimiento.glb` y `animaciones_acciones.glb` ([[Pipeline del héroe]]). `animateRig` recibe en `x` lo que hace el jugador:

- **Cuerpo entero**, del que manda más al que manda menos: estado `eliminado`, `trepando` (0 a 1, con `trepaAlto` en metros), `derribado` (`Derribado`, y `DerribadoGatear` según la velocidad), `nada` (`NadarQuieto` / `Nadar`), `desliz`, en el aire, `dance`, `victoria`, `pose` (`Posa1`-`Posa3`, `Saludo`, `Senalar`), `abreCofre`, `reviviendo`. `agachado` cambia la locomoción (`LOCO_AGACHADO`).
- **Torso**: `usando` (tabla `USAR`: `venda`, `botiquin`, `frasco`, `bidon`; el objeto pasa a la mano que lo usa con `ponerObjeto`), `edita` (con el plano), `tirando` (`LanzarApunta`), y los gestos de `weaponAction` (tabla `GESTOS`): `colocar` (solo con el plano en la mano), `lanzar`, `agarrar`. Al cambiar de arma, `rigSacar` pone el clip de sacarla (`SACAR`).
- **Pico**: los golpes seguidos alternan `GolpeA` y `GolpeB` y al terminar vuelve con `GolpeFinA`/`GolpeFinB`. Pega a los 0,12 s (`GOLPE`). Parado pega con todo el cuerpo; caminando, las piernas siguen con lo suyo.
- **Correr a fondo** (más de 7,6 m/s): el arma se lleva cruzada (`AL_CORRER`).
- **Quieto un rato** con el pico o sin nada: un gesto suelto (`Fidget1`/`Fidget2`, tiempos en `ESPERA`).
- `SIN_NADA`: con esos clips no se ve lo que hay en la mano. `CON_CUERDA`: clips a los que el tiempo se lo pone el código (`con`), no corren solos.
- Los metros por ciclo de `LOCO` son los de los clips nuevos: caminar 1,535, trote 2,303, correr 4,301, sprint 4,802. El pie apoyado patina 0-3 % en las ocho direcciones (caminando hasta 6 %).
- **Caer de alto** (más de 14,5 m/s, unos 4 m): corriendo hacia adelante sin apuntar, `Rodada` (0,55 s; apuntar, pegar o saltar la corta); parado, `CaeFuerte` (una rodilla y una mano al piso). Solo se ve: la velocidad y la física no cambian.
- **Salto**: `Salto` o `SaltoIzq` (espejado) según el pie apoyado en `u.phase`, y al caer el paso sigue con el pie que iba adelante.
- **Rumbos** (`RUMBOS`, 2026-12-23): `Trote`, `Correr` y `AgachadoCaminar` tienen un clip de piernas cada 60° (`TroteDer`, `TroteAtrasDer`, `TroteAtras`, `TroteAtrasIzq`, `TroteIzq`…; `CicloRumbo` en `heroe_movimiento.py`). `mezclarLoco` reparte el peso entre los dos rumbos vecinos sumando los avances como vectores. Los ciclos de piernas no pasan por el mezclador de three.js: `medirCiclo` los guarda en 32 muestras y `ponerCiclos` los mezcla.
- Solo se recorren los clips con peso (`u.vivos`): 50 personajes cuestan cerca de 1 ms por cuadro en Node.

`rigEliminar(char, dx, dz)` elige `Eliminado` o `EliminadoAtras` según hacia dónde iba el golpe y `rigRevivir(char)` lo corta. `ELIMINADO` tiene los tiempos del haz (0,46 s), cuándo sube (0,9) y cuándo termina (1,5); los usa [[eliminacion.js]].

Las poses por código de tirar granadas (`lanzar`) y de derribado (`caido`) se reemplazaron por estos clips. Ver [[Granadas]] y [[Equipos y derribado]].
