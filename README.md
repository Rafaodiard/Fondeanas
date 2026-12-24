# Fortnine

> **Nombre nuevo (2026-12-23):** el juego se llamaba Salto Final. La dirección (`/salto-final`), el servicio de Render y los nombres internos (`sf-*`, `SF_*`) siguen igual para no romper links ni partidas guardadas.

> **Página de juegos (2026-12-02):** la página principal (`/`) ahora es una lista de juegos y Fortnine está en **`/salto-final`**. Ver [Portada de juegos](#portada-de-juegos).

Battle royale 3D para navegador: una isla con 10 pueblos distintos, bus volador, caída libre con planeo y picada, paracaídas que se abre y se cierra, deslizarse, tormenta que se achica, salas privadas a las que se entra con un código, bots para jugar solo o completar la sala, y cuentas con pavos, tienda, cajas, 84 skins, 11 bailes con su propia música y un acceso a la tienda pirata que toca 1 en 500 al abrir un cofre.

## Cómo jugar en tu compu

```bash
npm install
npm start
```

Abrí http://localhost:3000 (la portada con la lista de juegos) y tocá **Jugar** en Fortnine, o andá directo a http://localhost:3000/salto-final. Poné tu nombre y tocá **Jugar con amigos**: se crea una sala. Tus amigos entran con el código de 5 letras (o con el botón *Copiar enlace para invitar* de la sala, que da un link `http://TU-IP:3000/salto-final?sala=CODIGO` si están en tu misma red; los links viejos `/?sala=CODIGO` también siguen andando). Para jugar por internet (por ejemplo desde la escuela) mirá [Jugar online](#jugar-online-render-gratis).

**Después de cada `git pull`, cerrá el servidor (Ctrl+C) y volvé a correr `npm start`.** El servidor carga su código una sola vez al arrancar: si sigue prendido, el navegador recibe los archivos nuevos pero el servidor sigue con la lógica vieja, y lo nuevo no anda (por ejemplo, los autos muestran *E Manejar* pero no te dejan subir). Si pasa, el juego muestra un cartel rojo arriba que lo avisa y la consola del servidor también.

Para jugar solo contra bots, tocá el botón grande **Jugar**: crea una sala con bots y la empieza enseguida; arriba del botón elegís cuántos jugadores y la dificultad (ver [Bots](#bots)).

## Portada de juegos

La página principal (`/`) es una lista de juegos: arriba el juego destacado grande con su botón **Jugar**, abajo *Todos los juegos* con una tarjeta por juego y al final *Más juegos en camino*. Hoy están Fortnine (`/salto-final`), [Gran Tropezón](#gran-tropezón-carrera-de-obstáculos) (`/juegos/obstaculos/`), [Kartazo](#kartazo-carreras-de-karts) (`/juegos/karts/`) y [La Última Ficha](#la-última-ficha-casino-por-noches) (`/juegos/casino/`); desde el menú de cada uno, **← Juegos** vuelve a la portada.

![Portada con la lista de juegos](docs/portada.jpg)

**Sumar un juego nuevo:**

1. Poné sus archivos en `public/juegos/<id>/` con su `index.html` (o un HTML suelto en `public/`).
2. Agregá un objeto a la lista `JUEGOS` de `public/portada/juegos.js`: `id`, `nombre`, `tipo`, `descripcion`, `imagen` (16:9, en `public/portada/img/`), `ruta` (`"/juegos/<id>/"`, o una ruta propia con `pagina: "archivo.html"`), `etiquetas` y `color`. `destacado: true` lo pone grande arriba y `proximamente: true` lo muestra sin dejar entrar. El servidor lee la misma lista para saber qué página sirve cada ruta.
3. Corré `node tools/portada/pruebas.mjs` (tiene que decir "todo OK").
4. Si es online con salas por código: su servidor va en `servidor/juegos/<id>.js` y se anota en `servidor/juegos/indice.js`. `servidor/juegos/salas.js` ya trae crear, unirse, partida rápida, anfitrión, chat, bots y volver después de un corte, y `public/juegos/comun/red.js` es la conexión del navegador (a `/ws/<id>`). Pruebas: `node tools/juegos/pruebas.mjs`.
5. Para que use la cuenta: `montarCuenta(elemento)` de `public/cuenta/panel.js` pone el botón con usuario, pavos y amigos; y en el servidor, `premiar(sala, j, { partida, puesto, detras })` de `crearSalas` da los pavos al terminar.

El nombre del sitio ("Pochoclo Arcade") y el lema se cambian en `SITIO`, en el mismo archivo; en el logo la última palabra del nombre va en dorado. La portada de Fortnine (la tormenta en remolino, la isla, el bus y tres personajes) se arma con los modelos del juego: `node tools/portada/epica.mjs` la rehace en un minuto.

## Gran Tropezón (carrera de obstáculos)

El segundo juego de la portada, en `/juegos/obstaculos/`. Hasta 24 corredores largan a la vez y en cada ronda quedan afuera los últimos, hasta que gana uno solo. Se puede jugar con amigos por código, con cualquiera (**Jugar**) o contra bots, con el traje que tenés puesto en tu cuenta.

![Gran Tropezón: cuatro momentos de una partida](docs/obstaculos.jpg)

- **Rondas:** 2, 3 o 4 según cuántos arrancan (con 24 pasan 15, 10, 6 y gana 1). Antes de cada una la cámara muestra el recorrido; después, los que quedan afuera caen por una trampa, y al final hay podio.
- **Doce recorridos.** Carreras: *Valle de los Molinos*, *La Puerta Equivocada*, *La Pochoclera*, *Cuesta de las Bochas*, *Noche de Neón* y la final *La Cumbre*, donde gana el primero que toca el pochoclo de oro. De aguantar: *La Calesita* y *La Merienda* (galletitas que se rompen al pisarlas), que también puede ser final, *El Memotest* (memorizar los dibujos del piso y pararse en el que piden), *Paredón y Después* (paredes que empujan: hay que encontrar el hueco o saltar la parte baja) y *La Cola del Zorro* (hay menos colas que corredores: se roban agarrando y pasan los que terminan con una). En *La Marea Dulce* se trepa mientras sube el caramelo, y al que lo toca lo deja afuera. Entre la primera ronda y la final siempre hay una que no es de correr. Las carreras se arman en el momento: los tramos (zigzag, columnas, toboganes de hielo, empujones, prensas…) salen en otro orden y no siempre son los mismos. Algunos tienen un atajo: una viga angosta al costado, o una pared que se puede trepar.
- **Controles:** WASD o flechas para correr, Espacio salta, Shift, F o clic se zambulle, E o clic derecho agarra a otro, 1 a 8 gestos, Enter chat. También anda con joystick y en el celular, parado o acostado.
- **Movimiento:** si un salto queda corto, el corredor se agarra del borde y trepa; zambullirse cuesta abajo o en hielo lo hace resbalar de panza (llega a 12 m/s, corriendo son 7,6) y saltando se sale; dos que se chocan se pasan la velocidad, y una zambullida empuja al otro.
- **Bots:** Fácil, Normal o Difícil cambia cuánto piensan cada paso y cuánto corren: los menos hábiles van hasta un 16 % más lento.
- **Efectos** (`public/juegos/obstaculos/js/efectos.js`, con el motor de partículas que comparten los tres juegos): polvo al correr, saltar y resbalar, golpes con destello y estrellas, estrellitas sobre el que quedó mareado, ondas en las camas elásticas, puertas que se hacen astillas, salpicaduras en el agua y el caramelo, y papelitos y fuegos artificiales en la meta y el podio. En calidad baja salen menos partículas.
- **Calidad:** se elige sola según la compu (Mínima, Muy baja, Baja, Media o Alta) y baja o sube según los cuadros por segundo. Se puede fijar en Opciones.
- **Cómo funciona:** los obstáculos no viajan por la red: se calculan con la hora de la ronda, así que todos los ven en el mismo lugar. Cada persona mueve a su corredor y el servidor decide quién llegó, quién cayó y quién pasa. Cada persona baja 1,3 KB/s con 8 corredores (medido) y unos 4 con 24 (calculado).
- **Código:** `public/juegos/obstaculos/js/` (`fisica.js`, `recorridos.js` y `reglas.js` también los usa el servidor), `servidor/juegos/obstaculos.js` y `obstaculosBots.js`. Los modelos (`tropezon.glb`) salen de `tools/blender/tropezon.py`.

```bash
node tools/obstaculos/movimiento.mjs  # hasta dónde salta, trepa, resbala y empuja (menos de 1 s)
node tools/obstaculos/bots.mjs        # corren bots solos por cada recorrido: se puede terminar y cuánto tardan (acepta recorrido, semillas, bots y dificultad)
node tools/obstaculos/rondas.mjs      # Memotest, Paredón, La Cola del Zorro y La Marea Dulce (~1 min)
node tools/obstaculos/servidor.mjs    # una partida entera contra el servidor de verdad (~1 min)
node tools/obstaculos/navegador.mjs   # dos personas en el navegador, de la sala al podio (~1 min; CAPTURAS=carpeta)
node tools/obstaculos/captura.mjs     # rehace la imagen de la portada
node tools/obstaculos/efectos.mjs /tmp/efectos  # una tira de fotos de cada efecto (salto, golpe, caída, meta, fuegos artificiales)
```

Para probar: `SF_TROPEZON=molinos,merienda` fija los recorridos, `SF_TROPEZON_RAPIDO=0.1` acorta las esperas y `SF_TROPEZON_AGUANTE=20` pone un tope de segundos a las rondas de aguantar.

## Kartazo (carreras de karts)

El juego de karts de la portada, en `/juegos/karts/`. Hasta 12 corredores entre personas y rivales de la compu. Se puede correr con cualquiera (**Correr ya**), con amigos por código (**Crear sala**) o **Contra la compu**, y usa la misma cuenta, los mismos amigos y los mismos pavos que los demás juegos.

![Kartazo: las cuatro pistas](docs/karts.jpg)

- **Cuatro pistas:** Costanera, Quebrada, Glaciar y Feria nocturna, todas con atajo y rampas. Se corren sueltas (se vota o la elige quien creó la sala) o las cuatro seguidas en una **copa** por puntos.
- **Ocho pilotos y seis karts** que se combinan (carpincho, yaguareté, llama, pingüino, tatú, hornero, zorro y yacaré; clásico, choripán, colectivo, mate, buggy y fórmula). Cambian la velocidad, la aceleración, el manejo y el peso, y ninguno es mejor en todo.
- **Manejo:** saltar mientras doblás empieza un derrape, que carga un turbo de tres niveles. También dan turbo los trucos en las rampas, las flechas del piso, salir justo en la largada y andar pegado atrás de otro. Los alfajores suben un poco la velocidad máxima (hasta diez). Cada pista tiene un salto enorme (el muelle sobre el mar, el cañón, una grieta en el hielo, el final del puente de la feria) donde se abre un barrilete y se planea: se puede doblar en el aire, y frenando se baja antes. Contra una pared el kart resbala en vez de quedar clavado. La cámara se abre de golpe con cada turbo, muestra el kart de costado en el derrape y se hunde al caer de un salto, y la carrocería se mueve con amortiguadores.
- **Obstáculos que se mueven:** pelotas de playa gigantes, piedras que caen rodando, llamas que cruzan, bolas de nieve, pingüinos que se tiran de panza y autitos chocadores. Las piedras y las bolas de nieve te hacen un trompo; los demás te hacen rebotar. Con la burbuja, la murga o el bondi pasás igual. También hay público que salta en la largada y en los saltos grandes, gaviotas, cóndores y globos.
- **Diez poderes** en las cajas: nitro, triple nitro, bombucha, triple bombucha, barrilete, dulce de leche, burbuja, nieve loca, murga y bondi expreso. A los que van últimos les tocan los mejores.
- **Controles:** flechas o WASD, Espacio salta y derrapa, E o Shift usa el poder, C mira para atrás, Escape pausa. También anda con joystick y en el celular, con botones en la pantalla.
- **Calidad:** se elige sola según la placa (Mínima, Baja, Media o Alta) y la resolución sube y baja durante la carrera para que ande fluido. Se puede fijar en Opciones. En Mínima y Baja los karts y el decorado se simplifican al cargar.
- **Rivales:** buscan pasarte por el costado, se te pegan atrás para juntar rebufo, te cierran el paso, van a las cajas y a las flechas de turbo y se meten en los atajos cuando tienen un nitro. Cada animal corre distinto (el yaguareté pelea, el zorro busca atajos, el pingüino no se sale de la línea). Unos andan un poco adelante tuyo y otros atrás según la dificultad, y en la última vuelta se juntan.
- **Cómo funciona:** cada persona mueve su kart con la misma física que usa el servidor para los rivales, y el servidor controla que el avance sea posible, reparte los poderes y decide la llegada. Las posiciones de todos van juntas en un mensaje binario 15 veces por segundo (21 bytes por kart: 1,9 KB/s por persona con 6 karts, medido). Si se corta la conexión, el kart sigue corriendo solo hasta que volvés.
- **Código:** `public/juegos/karts/js/` (`pista.js`, `pistas/`, `moviles.js`, `fisica.js`, `piloto.js`, `poderes.js` y `catalogo.js` también los usa el servidor) y `servidor/juegos/karts.js`. Los modelos salen de `tools/blender/karts/`; los sonidos y la música se hacen por código.

```bash
node tools/karts/vueltas.mjs     # los rivales dan vueltas por cada pista: se puede terminar y cuánto tardan
node tools/karts/pruebas.mjs     # poderes, red y una carrera entera contra el servidor de verdad (~1 min)
node tools/karts/juego.mjs       # dos personas en el navegador, copa, cortes, teclado, celular y calidades (~3 min; CAPTURAS=carpeta)
node tools/karts/efectos.mjs /tmp/efectos  # una tira de fotos de cada efecto (derrape, turbo, cajas, golpes, meta)
node tools/karts/capturas.mjs    # rehace las imágenes de las pistas y la de la portada
```

## La Última Ficha (casino por noches)

El juego de casino de la portada, en `/juegos/casino/`: un casino en 3D y en primera persona, que se recorre caminando. Cada noche se va al casino con la plata que quedó: si se llega al objetivo se puede volver a casa a dormir, y si la plata llega a cero se pierde. Se juega solo o hasta 6 personas en una sala con código, con **una sola billetera para todos**. La plata es del juego: no son pavos ni se cambia por nada.

- **El lugar:** se aparece en la calle, se entra por la puerta, se camina entre las mesas, se sube en ascensor (los pisos cerrados dicen qué noche abren) y se vuelve a casa en remís, donde está la cama. Las mesas son de verdad: uno se sienta, pone fichas y aprieta los botones de la mesa.
- **Controles:** en la compu, WASD, mouse, E (o clic) para usar, Shift para correr, Esc para levantarse u opciones, R para ir al remís cuando se llegó al objetivo, T para escribir. En el celular, el pulgar izquierdo camina, el derecho mira y se toca lo que se quiere usar; al sentarse, los botones de la mesa aparecen en grande.
- **Noches:** se arranca con $1.000 y un objetivo de $1.150, que sube cada noche (y siempre pide ganar al menos un 10 % sobre lo que llevás). Al llegar podés volver a casa o seguir arriesgando; si bajás del objetivo, hay que volver a alcanzarlo. Desde la segunda noche hay un *juego de la noche* que paga un 10 % más.
- **Pisos:** con el correr de las noches se abren pisos. Cada uno tiene los juegos de los anteriores y suma los suyos.
- **Piso 1, Salón Clásico:** ruleta, blackjack, tragamonedas, video póker, dados y punto y banca, con las reglas y los pagos de siempre.
- **Piso 2, La Kermés (noche 2):** carrera de carpinchos, lluvia de fichas y rueda de la fortuna.
- **Piso 3, Sala de los Nervios (noche 4):** el globo (cobrar antes de que explote), baldosas flojas y mayor o menor.
- **Piso 4, El Zoológico (noche 6):** la vaca loca (adivinar en qué pastito hace lo suyo), la gallina en la ruta (cobrar o cruzar otro carril) y el pulpo, piedra, papel o tijera en cadena.
- **Piso 5, La Terraza (noche 8):** cartas del destino, los dados de la Parca (ella elige primero y cada dado le gana a otro) y constelaciones.
- **De a varios:** cada uno es un animal con el chaleco de su color. Todos caminan por el mismo casino, se ven jugar (las cartas, la ruleta y lo que gana o pierde cada uno) y las mesas ocupadas no se pueden usar. Para volver a casa tienen que querer todos; si quiere la mayoría, los demás tienen 20 segundos para terminar. Quien arma la sala puede poner un tope por apuesta (toda la plata, la mitad o un cuarto).
- **Seguir después:** la partida queda guardada en el navegador y en el menú aparece **Seguir**.
- **Cómo funciona:** los sorteos y la plata los lleva el servidor (`servidor/juegos/casino.js`, con el azar de `crypto`); el navegador solo recibe lo que se puede ver. El 3D no baja modelos ni imágenes: todo se arma por código, con la luz ya pintada en cada vértice, y la calidad se ajusta sola para que ande en compus flojas.
- **Código:** `public/juegos/casino/js/` (`reglas.js` y `reglas/` también los usa el servidor; `tres/` es el mundo: `motor.js`, `lugares.js`, `caminar.js`, `juegos.js`; `mesas3d/` es cada mesa). **Sumar un juego:** sus reglas en `reglas/<id>.js`, su mesa en `mesas3d/<id>.js`, una línea en cada `indice.js`, en `JUEGOS` de `reglas.js` y en `PLANOS` de `tres/planos.js` (dónde va en cada piso), y cómo se juega en `tools/casino/estrategias.mjs`.

```bash
node tools/casino/reglas.mjs     # cuánto devuelve cada juego en promedio, objetivos y pisos (acepta el id de un juego)
node tools/casino/planos.mjs     # que en ningún piso se pisen las mesas ni tapen el paso
node tools/casino/navegador.mjs  # todas las mesas, una noche entera caminando, y dos personas (partes: noches amigos piso1…piso5; CAPTURAS=carpeta)
node tools/casino/captura.mjs    # rehace la imagen de la portada
```

## Jugar online (Render gratis)

El juego se puede subir a [Render](https://render.com) gratis y sin tarjeta: queda en una página pública (`https://salto-final.onrender.com` o parecida) a la que entra cualquiera con el link, sin correr nada en ninguna compu. Funciona por HTTPS y WebSocket seguro (WSS) en el puerto 443, que es lo que suelen dejar pasar las redes de las escuelas.

### Cómo subirlo (lo hace Rafael con su cuenta)

1. Entrá a https://render.com, tocá **Get Started** y registrate con **GitHub** (plan gratis, no pide tarjeta).
2. En el panel de Render: **New → Blueprint**. Conectá GitHub si te lo pide y dale acceso al repo `Rafaodiard/Fondeanas`. Elegilo: Render lee el archivo `render.yaml` del repo y muestra el servicio `salto-final` (plan Free). Tocá **Apply** / **Deploy Blueprint**.
   - Si en vez de eso te pide una tarjeta, cancelá y hacelo a mano con **New → Web Service**: elegí el repo, rama `main`, Language **Node**, Region **Virginia**, Build Command `npm ci && npm run comprimir`, Start Command `npm start`, Instance Type **Free**. En **Advanced** poné Health Check Path `/salud` y agregá las variables `SF_BOTS_MAX` = `4`, `SF_NAV_MS` = `2` y `NODE_VERSION` = `22`.
3. Esperá a que el deploy diga **Live** (tarda unos minutos). Arriba a la izquierda está la dirección del juego (`https://salto-final.onrender.com` si el nombre estaba libre).
4. Abrí la dirección (muestra la lista de juegos), tocá **Jugar** en Fortnine (o abrí `https://…onrender.com/salto-final`), poné tu nombre y tocá **Crear sala**. Pasales a tus amigos el link y el código de 5 letras (o el link `https://…onrender.com/salto-final?sala=CODIGO`, que ya entra a la sala).
5. **Probalo una vez desde la red de la escuela** antes del día que quieran jugar: abrí `https://…onrender.com/salud`. Si ves `{"ok":true,…}`, la página pasa; después creá una sala para ver que también pase el WebSocket (si la red lo cortara, el menú dice *No se pudo conectar con el servidor*). Si la escuela bloquea `onrender.com`, avisá: hay que buscar otro hosting.

Cada vez que se mergea algo a `main`, Render lo sube solo (`autoDeployTrigger: commit` en `render.yaml`). Ojo: el deploy reinicia el servidor y **corta las partidas y salas que estén abiertas**. Si molesta, en Render → el servicio → **Settings → Auto-Deploy** se puede poner en *Off* y subir a mano con **Manual Deploy** cuando no haya nadie jugando.

### Límites del plan gratis (medidos el 2026-11-26 y, con 50 jugadores, el 2026-12-23)

- **Se duerme.** Sin nadie conectado 15 minutos, Render apaga el servidor. El que entra después espera ~1 minuto con una pantalla de carga de Render. Abrí la página un ratito antes de jugar. Con el servidor dormido o reiniciado se pierden las salas (viven en la memoria del servidor).
- **750 horas por mes** para todos los servicios gratis de la cuenta: alcanza para tener uno solo prendido todo el mes. Si se acaban, Render lo suspende hasta el mes siguiente.
- **5 GB por mes de datos que salen del servidor.** Es lo primero que se acaba. Si se pasa (sin tarjeta cargada), Render lo suspende hasta el mes siguiente. Con 50 personas jugando salen **0,38 GB por hora** (antes, 4 GB): alcanza para unas **13 horas por mes con 50 a la vez**. Cada persona que juega gasta unos 8 MB por hora. La primera visita a la página baja 11 MB, pero solo 0,9 MB salen de Render: los modelos y sonidos vienen de jsDelivr, una copia gratis de los repos públicos (si la red lo bloquea, sale todo de Render). Al volver a entrar, casi nada. En Gran Tropezón, con 50 en 3 salas salen 0,43 GB por hora, y 0,59 con las salas llenas de 24 (unas 8 horas por mes). En Kartazo, 0,59 GB por hora con 50 en 5 salas. Los 5 GB son para todos los juegos juntos.
- **0,1 CPU y 512 MB.** Alcanza para 50 personas en 4 salas (74 % de la CPU y 260 MB como mucho) y también para 75. Con 100 está en el tope: no se corta, pero hay tirones de medio segundo. Son medidas de una simulación con los mismos límites, no de Render. Los **bots** son lo que más CPU gasta (cada uno ~4 % de un núcleo), así que en Render las salas tienen bots hasta **4 jugadores en total** (`SF_BOTS_MAX=4`; las opciones de más quedan grisadas en la sala).
- **Si hace falta más:** con una tarjeta cargada, cada GB de más sale 0,15 dólares; el plan Starter (7 dólares por mes) da 5 veces más CPU y no se duerme, pero incluye los mismos 5 GB. Precios del 2026-12-23.
- **El disco se borra** en cada deploy, reinicio o cuando se duerme. Nada que se quiera guardar puede ir a un archivo: por eso las cuentas van a una base Postgres gratis aparte (ver [Cuentas online](#cuentas-online-base-gratis-en-neon)).
- Opcional: para que no se duerma durante el horario de la escuela se puede usar un servicio gratis como UptimeRobot o cron-job.org que abra `https://…onrender.com/salud` cada 10 minutos. Un solo servicio prendido todo el mes usa ~744 de las 750 horas.

### Variables de entorno del servidor

| Variable | Para qué | En Render |
|---|---|---|
| `PORT` | Puerto donde escucha (3000 si no está). | La pone Render sola. |
| `SF_BOTS_MAX` | Tope de jugadores en total con bots por sala (redondea para abajo a 0, 4, 8, 12, 16, 20 o 24). Sin la variable, sin tope. | `4` |
| `SF_NAV_MS` | Milisegundos por cuadro (20 por segundo) para armar los caminos de los bots. 6 si no está. | `2` |
| `DATABASE_URL` | Postgres donde se guardan las cuentas. Sin la variable van a `datos/cuentas.json`, que en Render se borra. Si está pero la base no responde, el servidor no arranca. | la de Neon |
| `SF_ADMIN_USUARIO`, `SF_ADMIN_CLAVE` | Crean la cuenta admin al arrancar (ver [Cuentas, tienda y skins](#cuentas-tienda-y-skins)). | las que elijas |
| `SF_JUGADORES_MAPA` | Fija para cuántos jugadores es el mapa (ver [el mapa según los jugadores](#mecánicas)), para probar. Sin la variable se cuentan las personas y los bots de la partida. | sin poner |
| `SF_PRUEBAS` | `1` deja mover a un jugador de golpe a cualquier lado (lo usan las pruebas y las capturas). Sin la variable el servidor revisa cada movimiento (`servidor/trampas.js`). | sin poner |
| `SF_CONEXIONES` | Conexiones de juego abiertas a la vez desde una misma dirección de internet (120 si no está; toda una escuela suele salir por la misma). | sin poner |
| `SF_ARMAS` | `1` arranca cada partida con 5 armas y munición, para probar (otro número: empieza por esa arma de `items.js`; `7` trae las nuevas y las granadas; `9`, también las trampas y trampolines; `10`, granadas, trampas, trampolines y fogatas sin armas). | sin poner |
| `SF_TORMENTA` | Multiplica los tiempos de la tormenta, para probar el final sin esperar (`0.1` = diez veces más rápido). | sin poner |
| `CDN` | `0` hace que los modelos y sonidos salgan siempre de este servidor y no de jsDelivr. | sin poner |
| `SF_CDN` | Dirección de otra copia de `public/` para bajar los modelos y sonidos (afuera de Render, que ya la arma sola). | sin poner |
| `SF_WS_COMPRIMIR` | `1` comprime los mensajes del WebSocket (permessage-deflate): gastan unas 5 veces menos datos, pero en 0,1 CPU traba la partida. Apagado si no está. | sin poner |

El servidor aguanta mensajes mal armados: valida cada campo (`servidor/validar.js`), limita cuántos mensajes y tiros acepta y un error en una sala no corta las demás. Pruebas: `node tools/combate/servidor.mjs`.

`GET /salud` contesta `{"ok":true,"version":…,"salas":…,"conectados":…,"uptime":…}` (lo usa Render como health check). Las pruebas de todo esto: `node tools/hosting/pruebas.mjs`.

Para simular muchas personas contra el servidor de verdad con los límites de Render gratis (Linux y root):

```bash
node tools/carga/jugadores.mjs --n 50 --cpu 0.1 --mem 512               # CPU, memoria, datos por hora, atrasos y cortes
node tools/carga/jugadores.mjs --n 50 --cpu 0.1 --mem 512 --arranques   # otra sala empieza mientras las demás juegan
node tools/carga/jugadores.mjs --n 50 --cpu 0.1 --mem 512 --visitas 50  # 50 personas abren la página a la vez
node tools/carga/carrera.mjs --n 50 --cpu 0.1 --mem 512                 # lo mismo en Gran Tropezón
node tools/carga/carrera.mjs --karts --cpu 0.1 --mem 512                # y en Kartazo (--total 8 suma rivales de la compu)
node tools/red/reparto.mjs                                              # posiciones en binario, quién recibe qué y jsDelivr
node tools/red/islas.mjs                                                # la isla de cada partida, armada de a poco
npm run comprimir                                                       # deja los archivos comprimidos con brotli (lo corre Render)
```

### Cuentas online (base gratis en Neon)

Las cuentas, los pavos y las skins tienen que sobrevivir a que Render se duerma o se reinicie, así que en Render se guardan en Postgres. [Neon](https://neon.tech) tiene un plan gratis sin tarjeta que no se vence (el Postgres gratis de Render se borra a los 30 días).

1. Registrate en https://neon.tech (con GitHub o Google) y creá un proyecto (región *AWS US East*, la más cerca de Render Virginia).
2. En **Connect**, copiá la *connection string*: `postgresql://usuario:clave@…neon.tech/neondb?sslmode=require`.
3. En Render → el servicio → **Environment**, poné `DATABASE_URL` con esa dirección y `SF_ADMIN_USUARIO` / `SF_ADMIN_CLAVE` con la cuenta admin que quieras (si creaste el servicio con el Blueprint, Render ya te las pidió). Guardá: se reinicia solo.
4. En **Logs** tiene que aparecer `Cuentas en Postgres (N cuentas)`. La tabla (`sf_datos`) la crea el servidor solo.

### Por qué Render (opciones revisadas en noviembre de 2026)

- **Render**: el único con plan gratis sin tarjeta que corre un servidor Node prendido con WebSockets.
- **Koyeb**: tiene una instancia gratis (0,1 CPU, se duerme a la hora), pero desde febrero de 2026 pide tarjeta para registrarse.
- **Railway**: después de la prueba de 30 días da 1 dólar por mes, que no alcanza para tener el servidor prendido.
- **Fly.io**: sin plan gratis estable para cuentas nuevas (prueba corta; lo demás pide tarjeta).
- **Hugging Face Spaces**: los Spaces con Docker (los que corren Node) pasaron a ser pagos; gratis solo quedan las páginas estáticas.
- **Glitch**: dejó de hostear proyectos en julio de 2025.
- **Correr el servidor en una compu con un túnel** (Cloudflare Tunnel, etc.): descartado porque depende de que esa compu esté prendida y las redes de las escuelas suelen bloquear los túneles.

## Bots

Los bots completan la sala hasta un total de jugadores: si en la sala hay 3 personas y elegís 12, entran 9 bots. Se juega igual solo o con amigos.

- **Dónde se eligen.** En la sala, el anfitrión elige *Completar la sala hasta* (sin bots, 4, 8, 12, 16, 20 o 24 jugadores) y la *Dificultad* (Fácil, Normal o Difícil); los demás ven lo elegido y la lista muestra cuántos bots van a entrar. En **Configuración → Juego** quedan guardados para las salas que crees. El botón **Jugar** del menú usa los *Jugadores* y los *Bots* elegidos en la tarjeta de arriba (se guardan en la misma configuración) y arranca la partida directo.
- **Qué hacen.** Son jugadores que maneja el servidor, con la misma física, vida, escudo e inventario que vos, y se llaman "Bot" + un animal (Bot Carpincho, Bot Tero…). Eligen dónde caer y saltan del bus cuando les queda cerca, planean y abren el paracaídas, buscan armas, munición, curas y cofres caminando por las calles, entrando por las puertas y subiendo escaleras, pican árboles para tener madera, se curan cuando están tranquilos y escapan de la tormenta. Cuando ven a alguien (las paredes y las construcciones les tapan la vista; los vidrios no), reaccionan, eligen el arma según la distancia, se mueven de costado y saltan; si les tiran, a veces levantan una pared (y en difícil una rampa), y si una construcción tapa al enemigo le tiran a la construcción. Se pelean también entre ellos.
- **Dificultad.** Cambia cuánto ven (45, 70 o 100 m), cuánto tardan en reaccionar, la puntería y los tiros a la cabeza, cuánto construyen y si persiguen al que se les escapó.
- **Ritmo de la partida.** Si los bots se eliminan entre ellos más rápido de lo que se cierra la tormenta, se pegan menos entre ellos hasta que se empareja, así los rivales duran más. A vos te pegan igual que siempre.
- **Fin de la partida.** Si quedás último, ganás. Si ya no queda ninguna persona viva, la partida termina a los pocos segundos y vuelve a la sala ("Quedaban N bots en pie").

Para mirar una partida solo de bots: `SF_BOTS_HASTA_EL_FINAL=1 npm start` sigue la partida hasta el final aunque ya no quede nadie vivo (podés mirarla como espectador), y `SF_BOTS_DEBUG=1` muestra en la consola qué hace cada bot cada 10 segundos. Las pruebas:

```bash
node tools/bots/pruebas.mjs      # rutas, llegar caminando a los cofres, salir de pisos altos, que se vea cuando se curan
node tools/bots/partida.mjs      # una partida entera solo con bots (12 jugadores, normal; acepta total, dificultad y segundos)
```

## Una cuenta para todos los juegos

Se entra una sola vez, en la portada o en cualquier juego, y el usuario, los pavos, las skins y los amigos son los mismos en todos.

- **Amigos:** se agregan por nombre de usuario y el otro tiene que aceptar. En el panel *Amigos* se ve quién está conectado y en qué juego; **Unirme** entra a su sala e **Invitar** le manda un cartel.
- **Pavos en los demás juegos:** 20 por jugar, 12 por cada persona que queda atrás y 2 por cada bot (hasta 10 de cada uno), y 100 por ganar (25 si eran solo bots). Hay un tope de 1.500 por día entre todos esos juegos. Se cambia en `PREMIOS_JUEGO`, en `public/js/tienda.js`.
- **Código:** `public/cuenta/` (sesión, botón y panel) y `servidor/amigos.js`. Pruebas: `node tools/cuentas/amigos.mjs`, `node tools/cuentas/navegador.mjs` y `node tools/cuentas/juegos.mjs` (con dos cuentas en Gran Tropezón y en Kartazo).

## Cuentas, tienda y skins

Al abrir el juego podés **crear una cuenta** (arrancás con **1000 pavos**, la moneda del juego) o seguir como invitado. Los pavos son virtuales: no se compran ni se cambian por plata.

- **Skins (84):** 38 trajes (16 humanos, 10 monstruos, 8 animales, 4 robots), 14 mochilas, 11 picos, 10 planeadores y 11 envoltorios para las armas, en las mismas cinco rarezas del loot (Común a Legendaria). Los trajes tienen cuerpo de varón o de mujer, tres complexiones, seis peinados y ropa propia con volumen (buzo con capucha, campera, tapado, túnica, pantalón recto, armadura). Todas usan el mismo esqueleto, la misma altura y la misma hitbox: son solo de mirar, ninguna da ventaja. Las capas, las colas, las alas y las antenas se mueven solas con la carrera y el viento, y los ocho trajes con brillo (lava, galaxia, neón, pulso y holograma) se encienden con cada eliminación. Se ven en la partida, también en los demás jugadores y en los bots.
- **Bailes (11):** ver [Bailes](#bailes).
- **Tienda:** 2 destacadas y 6 del día (uno de ellos siempre es un baile), distintas para cada cuenta, que cambian a la medianoche de Buenos Aires. **Sortear otras** la vuelve a sortear: 100, 200, 400, 800 y 1600 pavos. Al tocar una skin se abre su **ficha** a pantalla completa con el personaje en 3D; para comprar hay que **mantener apretado** el botón, así nadie gasta sin querer, y al comprar aparece el festejo con *Equipar*.
- **Casillero:** se ordena por rareza, últimas o nombre, se filtra por rareza y con *Ver las que me faltan* muestra el resto y en qué caja sale cada una. Equipar lo que tenés (también con doble clic) y vender (devuelve el 40 %; pide tocar dos veces). En la sala de espera, *Cambiar skins*.
- **Cajas:** ruleta como en los shooters. Recluta (300), Arsenal (400, picos y envoltorios), Salvaje (600, monstruos, animales, robots y mochilas), Fiesta (350, solo bailes) y Leyenda (1200, de Rara para arriba). El menú muestra la probabilidad de cada rareza. Si sale una repetida, devuelve la mitad de lo que vale.
- **Apuestas:** cara o cruz (de 10 a 2000 pavos, 50 y 50) y contrato (5 skins de una rareza por 1 de la siguiente).
- **Pavos por partida:** 20 por jugar, 25 por eliminar a una persona, 10 por un bot (hasta 20), y 150 por ganar contra personas o 60 si eran solo bots. Ganar en menos de un minuto no da los de la victoria, y las partidas dan hasta 5000 pavos por día.
- **Seguridad:** las contraseñas se guardan cifradas y no se aceptan las más comunes; probar contraseñas a lo bruto se frena por cuenta, sin bloquear al resto de la escuela (que sale a internet con la misma IP). Los nombres con malas palabras no se pueden registrar, y un invitado que lo intenta aparece como *Jugador NN* (la lista está en `servidor/nombres.js`). Si alguien se olvidó la contraseña, la cuenta admin le pone una nueva desde la pestaña *Admin*.
- **Trampas en la partida:** el servidor revisa que nadie vuele, corra de más, se meta abajo del piso, pegue a través de una pared o una puerta cerrada, ni mande una bala a donde no iba; al que se mueve mal lo devuelve a donde estaba. Lo que no puede saber es si apunta un programa o si alguien modificó su navegador para ver a los demás a través de las paredes.
- **Cuenta admin:** la crean las variables de entorno al arrancar (nunca hay una contraseña en el repo). Tiene la pestaña *Admin* para buscar usuarios y darles o sacarles pavos y skins (y darles un acceso a la tienda pirata, para probarla).
- **Tienda pirata:** cada cofre que abrís en una partida con cuenta tiene **1 chance en 500** de darte el **acceso a la tienda pirata**. Aparece el cartel dorado *ACCESO PIRATA · ENCONTRASTE* con rayos y chispas, y el cofre larga un haz dorado que ve toda la sala. Al volver al menú se abre *¡Acceso a la tienda pirata desbloqueado!*: al tocar **Reclamar**, por **14 días** todo lo de tu tienda del día sale **gratis** (con la cuenta regresiva en la tienda). Se guarda en la cuenta y no se transfiere; lo reclamado gratis no se vende ni va a contratos; volver a sortear, las cajas y las apuestas siguen costando. Otro acceso con la tienda activa suma 14 días más.

```bash
SF_ADMIN_USUARIO=Rafael SF_ADMIN_CLAVE='una-clave-larga' npm start
```

| Variable | Para qué |
|---|---|
| `SF_ADMIN_USUARIO`, `SF_ADMIN_CLAVE` | crea la cuenta admin (o le pone esa clave y le da admin si ya existía). Es la única admin: si la cambiás por otra, la anterior deja de serlo |
| `DATABASE_URL` | guarda las cuentas en Postgres (para hostings sin disco fijo, como Render gratis con Neon). Si está pero la base no responde, el servidor no arranca, para no perder cuentas |
| `SF_DATOS` | sin `DATABASE_URL`, carpeta donde va `cuentas.json` (por defecto `datos/`, que no se sube a git) |
| `SF_LIMITE_LOGIN` | contraseñas mal puestas por minuto para una cuenta desde un mismo lugar (8) |
| `SF_PROXY` | `1` si el hosting tiene un proxy adelante, para leer la IP de verdad (en Render se detecta solo) |
| `SF_PIRATA_CHANCE` | chance de encontrar el acceso a la tienda pirata por cofre, de 0 a 1 (1 en 500 si no está). Para probar la animación: `SF_PIRATA_CHANCE=1` |

Las contraseñas se guardan con scrypt y las sesiones como hash, todo lo que cambia pavos o skins lo decide el servidor. Para ver todas las skins: `/skins.html`. Pruebas:

```bash
node tools/seguridad/cuentas.mjs # malas palabras, saldos, sesiones, contraseñas a lo bruto y permisos del admin
node tools/seguridad/partida.mjs # trampas en la partida: volar, correr de más, tirar a través de paredes y pavos sin jugar; y que a quien juega bien no se lo frene
node tools/seguridad/juego.mjs   # lo mismo en el navegador, con los controles prendidos: saltar del bus, aterrizar, correr y deslizarse
node tools/cuentas/pruebas.mjs   # cuentas, tienda, probabilidades de las cajas, apuestas, admin, API y pavos por partida
node tools/desafios/pruebas.mjs  # desafíos del día: sorteo, cuenta, premio, y el aviso en una partida de verdad
node tools/menu/pruebas.mjs      # el menú en el navegador: crear cuenta, comprar, equipar, caja, cara o cruz, admin, sala de espera en 3D y partida
node tools/skins/pruebas.mjs     # la vitrina de skins carga sin errores, los accesorios van en su lugar y cada baile se baila
node tools/skins/laminas.mjs trajes hoja.jpg   # fotos de los trajes para mirarlos (también cara, torso, poses) y medir: triángulos y llamadas de cada uno. ENERGIA=5 los muestra con cinco eliminaciones
node tools/pirata/pruebas.mjs    # tienda pirata: chance 1 en 500, 14 días gratis, no se vende, cofres en el servidor (CAPTURAS=carpeta: en el navegador)
```

### Bailes

Los bailes se compran en la tienda o salen de las cajas como cualquier skin, y cada uno trae **su propia música**, hecha para su tempo. Todos son originales, animados sobre el mismo personaje.

| Baile | Rareza | Pavos |
|---|---|---|
| Paso Básico | Común | gratis (viene con la cuenta) |
| Palmas Arriba | Común | 150 |
| Modo Robot, Cumbia del Muelle, Twist de Feria | Poco común | 300 |
| Fiebre Disco, La Ola | Rara | 500 |
| Guitarra Invisible, Malambo | Épica | 800 |
| Trompo, Campeón | Legendaria | 1200 |

- **Ruleta de 6 bailes:** en el *Casillero*, pestaña Bailes, elegís un lugar de la ruleta y le ponés un baile (✕ lo vacía). Al probar un baile en el menú, el personaje lo baila con su música.
- **En la partida:** **mantené B** y se abre la ruleta; mové el mouse hacia el baile y **soltá B** (o hacé clic). **Un toque corto de B** repite el último baile y **B mientras bailás** lo corta. Moverse, saltar o disparar también lo cortan.
- Los demás ven tu baile y escuchan su música si están cerca (hasta 30 m, más bajo cuanto más lejos). Se baja o se apaga en **⚙ Configuración → Sonido → Música de los bailes**.
- El servidor solo deja bailar lo que tenés en la ruleta. Los bots tienen su ruleta y a veces festejan bailando cuando eliminan a alguien.

```bash
node tools/bailes/pruebas.mjs             # catálogo, clips, música al tempo, ruleta de la cuenta, tienda, Caja Fiesta y el baile por red
node tools/bailes/pruebas_navegador.mjs   # en el navegador: la ruleta con B, elegir, cortar, animación, música y lo que ve el otro jugador
```

## Menú y sala de espera

- **Pantalla de carga:** la isla con tres personajes, el bus y los paracaídas de fondo (una imagen de 118 KB sacada del juego), barra de avance y consejos que van cambiando; si algo falla, lo dice y ofrece recargar.
- **Menú:** la isla de fondo, logo y botones con la fuente Anton (guardada en `public/fonts/`, no se baja de otro sitio). En *Jugar* tu personaje posa grande al medio (se gira arrastrando y, si lo tocás, saluda); a la izquierda tu nombre, tu **nivel** y tus números (victorias, eliminaciones y partidas), y a la derecha la tarjeta del modo (cuántos juegan y qué tan difíciles son los bots), el botón **Jugar** (contra bots), **Jugar con amigos** en solos, dúos o escuadrones, y unirse con un código. Abajo de tu perfil, los **desafíos del día** y lo destacado de la tienda. El nivel sale de las estadísticas de la cuenta y es solo para mostrar.
- **Desafíos del día:** tres por cuenta, uno fácil, uno intermedio y uno difícil (abrir cofres, eliminar con escopeta, ganar…). Dan 60, 90 y 150 pavos, más 100 si hacés los tres, y la misma cantidad de XP. Cambian a la misma hora que la tienda. En la partida un aviso a la izquierda dice cuánto llevás. Los sortea, cuenta y paga el servidor.
- **Sala de espera:** de fondo la isla y, adelante, los de la sala en 3D uno al lado del otro (hasta 5, vos al medio), cada uno con sus skins, su pose y su nombre arriba (👑 el anfitrión), y el que llega saluda; los lugares libres tienen un **+ Invitar** que copia el enlace. Abajo a la izquierda, el **chat de la sala**. A la derecha el código grande (tocalo para copiarlo), **Copiar enlace para invitar**, la lista de jugadores, los bots, **Empezar** y **Salir**, que vuelve al menú sin recargar la página. En la partida, *Salir de la partida* está en la pantalla de pausa.
- En el celular las pestañas se deslizan de costado y el personaje queda arriba del panel. Si la compu tiene activado *reducir movimiento*, el fondo y los botones no se animan.

![Pantalla de carga con la isla y los personajes](docs/carga.jpg)
![Menú: el personaje al medio, los desafíos del día y el botón Jugar](docs/lobby_menu.jpg)
![Sala de espera con los jugadores en 3D y el chat](docs/lobby_sala.jpg)

## El mapa

Una isla fija de 1200 × 1200 m, la misma en todas las partidas, con todas las estructuras y el terreno modelados en 3D:

| Pueblo | Cómo es |
|---|---|
| **Altoplaza** (centro) | Ciudad con edificios de varios pisos, locales con toldo, plaza con fuente y veredas |
| **Villa Cardo** (oeste) | Barrio de casas con jardín, cercas y cobertizos |
| **Puerto Bruma** (sur) | Malecón, galpones, contenedores, grúa, muelles, botes y faro |
| **Granja Los Álamos** (este) | Granero con altillo, silos a los que se sube por la escalera, tractor, molino, tanque de agua y campos de trigo, lechuga y maíz |
| **Médanos** (este, desierto) | Casas de adobe con terraza y mercado |
| **Parque Remolino** (sureste) | Rueda de la fortuna, calesita, montaña rusa y kioscos |
| **Palafitos** (suroeste) | Casas sobre pilotes en la ciénaga, unidas por pasarelas |
| **Cantera Roja** (noroeste) | Pozo escalonado de roca roja con tolva, andamio y contenedores |
| **Refugio Nevado** (montaña) | Lodge y cabañas en la nieve, con teleférico hasta la cumbre |
| **Observatorio Cumbre** (norte) | Cúpula con telescopio, laboratorios y antena sobre un cerro |

Entre los pueblos hay rutas con postes de luz, caminos de tierra, un río con puentes, indicadores de caminos y más de 40 lugares chicos con un poco de loot (estación de servicio, torres de vigía, capilla en ruinas, camping, cobertizos, ruinas...). El agua tiene olas, cambia de color con la profundidad y hace espuma en la orilla.

**Luz, cielo y suelo (2026-12-22).** Tarde clara con sol cálido, cielo con nubes modeladas y sombras azuladas. El suelo tiene pasto con pinceladas, playas, barro, nieve y roca en capas con bordes irregulares; el asfalto tiene huellas y grietas, las veredas son de baldosas con cordón y el río sigue sus orillas. Todo se dibuja por código (`public/js/ambiente.js` y `public/js/terreno.js`), sin bajar texturas, con menos detalle en las calidades bajas. Pruebas: `node tools/mundo/pruebas.mjs`.

**Vegetación (2026-12-23).** Nueve especies de árboles según el lugar (roble, pino, álamo, ceibo, jacarandá, lapacho, abedul, sauce y palmera), arbustos con flores, cactus y rocas talladas, todos modelados por código. Alrededor del jugador hay pasto que se mueve con el viento y se aplasta al pisarlo, flores y juncos en la ciénaga. Los árboles cercanos usan un modelo detallado y los lejanos uno liviano; en Mínima y Muy baja no hay pasto. El lugar, la vida y el choque de cada árbol y cada roca son los de siempre.

![Bosque con pasto y flores](docs/mapa_bosque.jpg)

**Edificios e interiores (2026-12-23).** Las casas tienen postigos, puertas pintadas, techos con cenefa, buhardillas, porche con baranda o techito sobre la puerta. Los edificios de Altoplaza vienen en tres estilos (pilares y cornisa, balcones a los que se sale, o moderno con aires y un cartel grande en la terraza) y cada negocio tiene toldo rayado y su nombre. Adentro las paredes están pintadas con friso de madera, hay lámparas, alfombras, cuadros, bibliotecas, cocina con heladera, televisor y dormitorios separados por un tabique. También son nuevos el granero, el laboratorio, el refugio con hogar, la calesita con caballitos, la vuelta al mundo con cabinas de vidrio y la heladería. Todo choca y se rompe por piezas como siempre, y si se rompe la pared de un negocio se va también su cartel.

![Interiores: casa, departamento y negocio](docs/mapa_interiores.jpg)

**Cada pueblo con lo suyo (2026-12-23).** 146 objetos nuevos repartidos por la isla: mesitas con sombrilla, semáforos y guirnaldas en Altoplaza; tendederos, huertas, piletas y plazas de juegos en Villa Cardo; redes, nasas y montacargas en el puerto; girasoles, fardos y espantapájaros en la granja; nopales y una osamenta en Médanos; carpa de circo, tazas giratorias y arco de globos en el parque; hongos, nenúfares y farolitos en Palafitos; vías con vagoneta y excavadoras en la cantera; muñecos de nieve, trineos y leña en el refugio, y paneles, antena parabólica y un sistema solar en el observatorio. Entre pueblos aparecieron lugares para encontrarse: el mate gigante, el avión caído, el círculo de piedras, el arco de roca y los globos aerostáticos. Todos chocan y se rompen, salvo las piedras, el arco y las vías.

![Objetos nuevos de los pueblos y lugares entre pueblos](docs/mapa_detalles.jpg)

**Caminos prolijos.** Todas las calles y rutas forman una sola red: ninguna se corta de golpe. Cada punta llega a otra calle (en los cruces la que sigue de largo queda arriba, y las puntas y las esquinas se redondean, sin huecos en forma de cuña) o termina en un remate: una rotonda, un playón, un estacionamiento o la puerta de una estructura. El terreno debajo de las calles se alisa para que el pasto no asome en los cruces.

![Villa Cardo: rotonda al final de la calle, esquinas redondeadas y el camino de tierra que sale hacia la montaña](docs/mapa_caminos.jpg)

**Todo se rompe.** Cada estructura del mapa está armada en piezas (tramos de pared, baldosas de piso, aguas del techo, escaleras, muebles, tramos de muelle y de puente) que se rompen con el pico, a tiros y con explosiones. Cada pieza es de madera, piedra o metal y su vida depende del material y del tamaño. Cuando se rompe lo que sostiene algo, lo que queda en el aire se cae, y el loot y los cofres que estaban encima bajan al piso nuevo. Los cimientos, el malecón, los postes de luz, los carteles y las torres del teleférico no se rompen.

Sin errores de colisión: las puertas quedan al ras del piso, no se atraviesan techos ni pisos aunque se caiga rápido, todas las escaleras se suben (con baranda sólida), las ventanas tienen vidrio que frena al jugador pero deja pasar las balas, los puentes siguen la pendiente de las dos orillas y todo el loot se alcanza caminando. Lo revisan las pruebas automáticas:

```bash
node tools/mapa/pruebas.mjs
```

Además de las colisiones, las pruebas revisan lo que se ve: caras al revés, partes que se atraviesan sin chocar, pisos falsos, caras que titilan (dos superficies en el mismo plano), estructuras metidas en otras, en el terreno o en las calles, piezas sin apoyo y que los derrumbes tiren lo que tienen que tirar. También revisan los caminos (`tools/mapa/caminos.mjs`): que ninguna calle se corte de golpe ni quede con un hueco antes de otra, que toda la red esté unida, que las plazoletas no pisen estructuras y que el terreno no asome por arriba de las calles. Con `TODAS=1` lista todas las caras que titilan en vez de las primeras.

Para recorrer la isla sin jugar, con el servidor levantado abrí http://localhost:3000/mapa.html (arrastrá para girar, rueda para acercar, WASD para moverte).

## Mecánicas

- **Nada se agarra a través de una pared.** Los cofres y las armas del piso solo se ofrecen (y el servidor solo los da) si no hay una pared, un vidrio, una puerta cerrada o un piso en el medio. Prueba: `node tools/loot/alcance.mjs`.
- **Bus volador.** El bus es un colectivo de línea retro de dos tonos con ala alta sobre el techo, dos motores con hélices que giran, cola en cruz, portaequipajes con valijas, cartel de destino iluminado, baliza que destella y reflejos en el cromo y los vidrios.
- **Caída libre con control.** Yendo adelante con la mirada al horizonte se **planea**: cae lento (24 m/s) y llega lejos (unos 200 m desde el bus). Mirando abajo se va en **picada**: cae rápido (72 m/s) pero casi no avanza. En el medio se mezcla de a poco, y al doblar el cuerpo se ladea hacia la curva.
- **Paracaídas.** Se abre y se cierra con la tecla de saltar mientras estés a más de **80 m** del piso (o del agua). Si bajás de esa altura se abre solo y ya no se puede cerrar. Abierto avanza más rápido con adelante (21 m/s), frena con atrás (y cae más despacio) y se mueve de costado con A/D; tirar de un freno baja ese lado de la vela y el cuerpo se inclina. Sale arrugado y se infla al abrirse, y al tocar el piso el personaje amortigua con las rodillas.
- **Moverse a pie.** Se corre a 7 m/s y con **Shift** se va en sprint a 9,5 mientras quede energía (unos 8 segundos; la barra aparece cuando se gasta y se recupera sola). El sprint es solo hacia adelante y se corta al apuntar o disparar. De costado y para atrás se va un poco más lento. **Ctrl** quieto o corriendo normal **agacha**: vas más despacio, hacés menos ruido, apuntás mejor y pasás por lugares bajos (en Configuración se elige alternar o mantener apretado). Saltando contra un borde de hasta unos 3 metros el personaje **se agarra y trepa** solo. El salto perdona: vale si lo apretás un poco antes de tocar el piso o un poco después de salir de un borde, y sube lo mismo a cualquier cantidad de FPS.
- **Si se corta la conexión** en medio de la partida, el juego vuelve a entrar solo: el servidor te guarda el personaje 20 segundos (queda quieto en su lugar y le pueden pegar). Cerrar la pestaña sigue contando como irse.
- **Daño por caída.** Hasta tres pisos (12 m) no pasa nada; de ahí para arriba saca cada vez más y seis pisos matan. El escudo no lo frena. Lo calcula el servidor. Caer al agua, trepar o abrir el paracaídas no lastima.
- **Deslizarse.** En sprint, **Ctrl** te tira al piso con un impulso: en el plano recorre unos 16 m, en bajada acelera y sigue, en subida frena. Se puede doblar un poco, saltar en medio sin perder velocidad y disparar mientras te deslizás.
- **Autos.** 14 autos estacionados en las calles de los pueblos y en las rutas (hatchback modelado en Blender, cada uno de su color). Se suben hasta cuatro: conductor, acompañante y dos atrás. Aceleran fuerte, frenan, doblan menos cuanto más rápido van, derrapan con el freno de mano y tienen **turbo** (3 s, se recarga solo). Suben y bajan con el terreno, saltan en los lomos, chocan contra casas, árboles, construcciones y otros autos, y no entran al agua honda. **Según la velocidad rompen o no lo que chocan**: despacio rebotan sin dañar nada; más rápido dañan lo que chocan (se ven las grietas) y, si el golpe alcanza, lo rompen y siguen de largo, más lentos y un poco dañados según lo que rompieron. Con vida llena: madera desde 45 km/h, árboles desde 55 km/h (los gruesos aguantan más), piedra casi a fondo (89 km/h), metal solo con turbo; las rocas, los postes y lo fijo del mapa los frenan siempre. Lo que ya está dañado se rompe más fácil. Lo decide el servidor y lo ven todos; los números están en la tabla `EMBESTIDA` de `public/js/autos.js`. Un choque fuerte los abolla; a las 800 de vida explotan. Atropellar a alguien rápido le hace daño y lo empuja. Se les puede disparar y pegar con el pico (dan metal), y uno se puede parar arriba. Al bajarse se sale por la propia puerta (o por donde haya lugar) con parte del envión, y el auto sigue solo hasta frenar. Adentro: cámara de persecución, velocímetro, vida del auto, turbo, sonido de motor, derrape y bocina, y el conductor con las manos en el volante, que gira con la dirección.
- **Loot** en el piso y en **cofres**, con cinco rarezas (común, poco común, rara, épica y legendaria) que suben el daño y bajan el tiempo de recarga. Los rifles y subfusiles salen seguido, el francotirador poco y el lanzacohetes solo en cofres.
  - **Los cofres se abren manteniendo E** un segundo: aparece una barra que se llena, y si soltás la tecla o te alejás se cancela. El servidor controla el tiempo, así que no se puede abrir de un toque, y los bots también lo mantienen.
  - **La munición y los materiales (madera, piedra y metal) se agarran solos** al pasar cerca, sin apretar nada, igual para los bots; avisa a la izquierda qué agarraste. No pasa a través de paredes, y si ya tenés el máximo queda en el piso lo que no entra. Lo que sale de un cofre se agarra cuando termina de caer. Las armas y las curaciones se siguen agarrando con E. Las pruebas: `node tools/loot/recoger.mjs` (con el servidor y en el navegador; `CAPTURAS=carpeta` guarda capturas).
  - Cofre modelado en Blender (tablas, herrajes dorados, cerradura, manijas, tapa con bisagra e interior que brilla). Cerrado tiene un aura dorada que late y motas que suben; al abrirlo la tapa salta con rebote, sale una ráfaga de chispas y el loot sale volando del cofre hasta el piso. Cada cofre mira hacia el lado con más lugar libre (no queda con la cerradura contra la pared).
  - Objetos del piso modelados uno por uno: vendas, botiquín, frasco y bidón de escudo (vidrio con líquido que brilla), una caja por tipo de munición (con la franja del color de la munición y balas arriba), cohete, y pilas de madera, piedra y metal. Flotan y giran despacio sobre un anillo del color del objeto; las armas suman un haz de luz más alto y chispas más numerosas cuanto más rara es el arma.
  - Para verlo todo junto: `/loot.html` (vitrina del loot).
  - **El loot no atraviesa paredes.** Lo que sale de un cofre, lo que soltás y lo que deja alguien al morir sale para los lados que estén libres y frena antes de las paredes, ventanas, muebles altos, construcciones, árboles y rocas: un cofre contra la pared nunca tira cosas al cuarto de al lado ni afuera de la casa. Si sale por el borde de un balcón o una escalera cae al piso de abajo, y en el agua queda flotando. Si alguien construye una pared encima de un objeto, el objeto sale para su lado; si un piso o una rampa lo atraviesa, queda arriba; si se rompe lo que tenía abajo, cae. El salto desde el cofre tampoco pasa techos bajos. Las pruebas: `node tools/loot/pruebas.mjs` (con el reparto de antes, 1164 de 2640 objetos de los cofres del mapa salían del otro lado de una pared; ahora ninguno).
- **Armas:** pistola, revólver, subfusil, rifle de asalto, rifle de ráfaga (tres tiros por toque), escopeta, escopeta táctica (pega menos y tira casi el doble de rápido), francotirador con mira y lanzacohetes con daño en área. Cada una usa su tipo de munición. **El daño baja con la distancia**, el primer tiro apuntando quieto va justo al centro y en ráfaga la mira se abre y la cámara patea (y vuelve sola). La escopeta carga de a un cartucho y se puede cortar la recarga disparando. La bala del francotirador y el cohete **viajan**: hay que adelantarse, y una pared levantada a tiempo los frena. Cambiar de arma lleva un momento. Cada arma tiene su propio retroceso al disparar (sube, patea y se corre hacia atrás) y sus recargas animadas, revisadas para que el arma no atraviese el cuerpo. Al revólver se le abre el tambor, se le meten las seis balas juntas y se cierra con la palma; con cada tiro cae el martillo y el tambor gira.

  ![Escopeta táctica, rifle de ráfaga y revólver en la mano, y la recarga del revólver](docs/armas_nuevas.jpg)

- **Personaje animado** con esqueleto: camina, trota, corre y esprinta mezclando los ciclos según la velocidad, con los brazos al costado del cuerpo (sin meterse en la cadera, el cinturón ni el chaleco) y el pico sostenido al costado mientras corre. Las piernas van hacia donde caminás (de costado, en diagonal y para atrás) mientras el pecho sigue la mira; el cuerpo se ladea en las curvas, amortigua al caer de un salto y se sacude al recibir un golpe. Parado, los pies quedan clavados y se acomodan con un pasito al girar. Los demás ven adónde mirás, también para arriba y para abajo. Agacharse, trepar, nadar, gatear derribado, levantar a un compañero, picar, sacar cada arma, curarse, tomar escudo, construir con el plano en la mano, abrir cofres y tirar granadas tienen su propia animación, y las ve todo el mundo.
- **Eliminados y victoria:** al que eliminan cae para el lado del golpe, baja un dron de rescate, lo levanta con un haz de luz y se lo lleva deshecho en puntitos. El que gana (o todo el equipo) festeja con la cámara de frente.
- **Inventario** con 5 slots y el pico fijo. Cada lugar muestra la **foto del arma u objeto**, sacada al cargar el juego del mismo modelo 3D que se ve en la mano (con la franja del color de la rareza), sobre el fondo de su rareza, con la munición o la cantidad arriba. Arriba de la barra se lee el nombre de lo que tenés en la mano y, si es un arma, su rareza. Las pruebas (necesitan Playwright): `node tools/iconos/pruebas.mjs` (con `CAPTURAS=carpeta` guarda una hoja con todas las fotos).

  ![Barra de items con la foto de cada arma y objeto, y el nombre del arma en la mano](docs/barra_iconos.jpg)

- **Pico:** saca madera de los árboles y piedra de las rocas, y rompe cualquier estructura del mapa dando el material de la pieza (madera, piedra o metal, el doble en el golpe que la rompe). Los árboles, las rocas y las estructuras se rompen.
- **Daño visible y golpes críticos:** las paredes, pisos, techos y demás piezas del mapa, y las construcciones, se van agrietando y oscureciendo a medida que pierden vida (lo ven todos en la sala). Debajo de la mira aparece la barra de vida de lo que golpeás o mirás con el pico, con la parte recién perdida en blanco. Al picar una estructura, un árbol o una roca aparece un **punto débil** (círculo celeste) cerca del golpe: pegarle ahí es un crítico que hace el doble de daño (100 en vez de 50), con número celeste, destello y sonido propio, y el punto se mueve a otro lado. Si le pegás a otro lado el punto se queda; si dejás de picar 6 s, se va.
- **Construcción** (ver abajo): pared, piso, rampa y techo en una grilla de 4 m, en madera, piedra o metal, que se pueden editar.
- **Escudo y curación:** vendas, botiquín, frasco azul y bidón azul.
- **Mapa, brújula y marcas:** arriba a la derecha hay un minimapa que te sigue (con el norte arriba; se aleja en el bus y en la caída) con la tormenta, la próxima zona, el recorrido del bus, los autos y tus marcas; si estás afuera de la zona, una línea te muestra por dónde ir. Arriba al centro, una brújula con hacia dónde mirás y a cuántos metros está cada marca. Con **M** se abre el mapa grande de la isla (relieve, agua, río, calles, casas, grilla A–J / 1–10 y los pueblos): rueda para acercar, arrastrar para moverlo y **clic para marcar** un lugar (otro clic la mueve, clic sobre ella o clic derecho la saca). También se marca sin abrir el mapa con el **clic de la rueda** (o T) mirando a un lugar. Cada jugador tiene una marca de su color que se ve en el mapa, en el minimapa, en la brújula y en el mundo como un haz de luz con la distancia. La ve toda la sala (se puede desactivar en Configuración).
- **Tormenta que se nota.** La pared se mueve (remolinos que suben, rayas y ondas) y se ve más fuerte de cerca, con motas brillantes que suben pegadas a ella. Adentro de la tormenta la niebla se cierra y todo se tiñe de violeta (también el cielo), aparece una viñeta violeta que late con cada golpe (una vez por segundo, con un zumbido), vuelan motas con el viento, caen relámpagos con trueno y suena la tormenta. Arriba al centro, un aviso fijo dice el daño por segundo y a cuántos metros está la zona segura, con una flecha que apunta hacia ella. Cuando la tormenta empieza a cerrarse aparece un anuncio con sonido. Antes no se notaba porque el servidor saca la vida en golpes muy chiquitos (10 por segundo) que no llegaban a prender la viñeta roja.

  ![Adentro de la tormenta: bruma violeta, viñeta, motas y el aviso con la flecha a la zona segura](docs/tormenta_adentro.jpg)
  ![La pared de la tormenta de cerca, desde la zona segura](docs/tormenta_pared.jpg)

- **El mapa se agranda o se achica según cuántos juegan.** Se cuentan las personas y los bots de la partida: con pocos jugadores la isla es **físicamente más chica**, con su costa y el mar alrededor, y con muchos se juega la isla entera. La isla chica es un pedazo redondo de la isla de siempre alrededor de un pueblo: quedan solo los pueblos que entran enteros, las rutas y el río se cortan en la costa (las rutas terminan en una plazoleta) y hay menos árboles, rocas, cofres y loot, en proporción a la tierra que quedó. Las casas y los pueblos tienen el tamaño de siempre. Sobre esa isla la tormenta se cierra como siempre: el primer círculo tapa toda la isla, los que siguen se achican en proporción y la partida dura menos. El bus la cruza (con menos jugadores el viaje es más corto). Cada partida cae alrededor de un pueblo distinto, siempre con cofres y loot para todos. En la sala, al lado de *Jugadores*, se ve qué isla toca, y en el bus el mapa grande (M) y el minimapa se encuadran sobre la isla de la partida.

  | Jugadores | Mapa | Tamaño de la isla (de costa a costa, más o menos) | La tormenta se cierra del todo |
  |---|---|---|---|
  | 1 (solo, para explorar) | Isla entera | la isla de siempre | a los 480 s |
  | 2 a 4 | Isla chica | 380 a 490 m | a los 353-374 s |
  | 5 a 11 | Isla mediana | 540 a 790 m | a los 384-430 s |
  | 12 a 17 | Isla grande | 820 a 970 m | a los 437-465 s |
  | 18 o más | Isla entera | la isla de siempre | a los 480 s |

  Con los totales del menú de bots: 4 → chica, 8 → mediana, 12 y 16 → grande, 20 y 24 → entera. Para probar una isla chica estando solo: `SF_JUGADORES_MAPA=3 npm start`. Las pruebas: `node tools/zonaJuego/pruebas.mjs` (arma las islas y una partida en el servidor) y `node tools/zonaJuego/capturas.mjs 3` (la abre en el navegador y saca capturas).

  ![Isla chica para 4 jugadores: el mapa grande en el bus](docs/mapa_isla_chica.jpg)

  ![La isla chica desde el paracaídas, con el mar alrededor](docs/isla_chica_desde_arriba.jpg)

- **La tormenta cambia de lado y el final se mueve.** Cada círculo cae en cualquier parte de adentro del anterior, así que no se sabe de antemano dónde termina. Al final la zona no se queda quieta: es un círculo de unos 10 a 20 m que se va corriendo hasta cerrarse, y hay que moverse con él.

- **Solos, dúos y escuadrones.** El anfitrión elige el modo en la sala. Los equipos se arman solos y cada uno se puede pasar a otro o armar uno nuevo. En la partida ves la vida de tus compañeros arriba a la izquierda, su nombre sobre la cabeza y dónde están en el mapa; no se pueden lastimar entre ustedes y las marcas las ve solo tu equipo.
- **Derribado y levantar.** Con un compañero en pie, quedarte sin vida no te elimina: quedás en el piso, arrastrándote, hasta 50 segundos. Un compañero te levanta manteniendo **E** al lado tuyo 8 segundos y volvés con 30 de vida. Gana el último equipo, y el puesto y la victoria son de todos. Pruebas: `node tools/equipos/pruebas.mjs` y `node tools/equipos/navegador.mjs`.

  ![Levantar a un compañero derribado](docs/equipos.jpg)

- **Volver a la partida.** En dúos y escuadrones, si te eliminan y queda un compañero en pie, a los 30 segundos caés de nuevo del cielo cerca de él, con una pistola, algo de madera y 25 de escudo. Cada eliminación de tu equipo te acerca 5 segundos la vuelta. La cuenta se ve en grande abajo y, para los demás, en la lista del equipo. Cuando la tormenta ya va avanzada (el tercer círculo cerrado) el que cae no vuelve, y si cae el equipo entero se termina para todos. Pruebas: `node tools/equipos/volver.mjs` y `node tools/equipos/volver_navegador.mjs`.

  ![La cuenta para volver y la caída](docs/volver.jpg)

- **Puertas.** Las 177 puertas de las casas arrancan cerradas y se abren y se cierran con un toque de **E**; corriendo contra una cerrada se abre de un empujón, con más ruido. Siempre se abren para el lado contrario al tuyo. Cerradas frenan balas, granadas, explosiones y la vista, así que sirven para esconderse y curarse. Una pared construida y editada con hueco de puerta también tiene su puerta, y la puede abrir cualquiera. Los derribados pueden abrirlas. Pruebas: `node tools/puertas/pruebas.mjs` y `node tools/puertas/navegador.mjs`.

  ![Una puerta recién abierta](docs/puertas.jpg)

- **Trampas, trampolines y fogatas.** Salen en los cofres y en el piso, y se ponen con el clic en una construcción; mirando al suelo ponen también su piso, sin gastar material. La trampa de pinchos va en pisos, paredes y techos planos: cuando un rival se acerca suena, y un tercio de segundo después salen los pinchos y hacen 150 de daño. El trampolín manda a cualquiera unos 27 metros para arriba y en lo más alto se abre el paracaídas. La fogata va en un piso y cura 2 de vida por segundo, durante 25 segundos, a todos los que estén al lado. Se rompen con la pieza donde están. Pruebas: `node tools/pinchos/pruebas.mjs` y `node tools/pinchos/navegador.mjs`.

  ![Trampas de pinchos en un piso y una pared, un trampolín y una fogata](docs/trampas.jpg)

- **Granadas.** La granada explota a los 2,6 segundos, rebota y hace hasta 100 de daño; lo que está detrás de una pared no lo recibe. La de impulso explota al tocar algo y manda a volar a todos los que están cerca (también al que la tiró), sin daño por la caída que viene después. Con el botón apretado se ve el arco de por dónde va a ir; al soltar se tira y con el otro botón te arrepentís.

- **Suministros.** Cuando la tormenta empieza a cerrarse caen cajas en globo adentro de la próxima zona, marcadas en el mapa y con un haz de luz. Traen un arma épica o legendaria, curaciones, munición y materiales, y se abren manteniendo **E** 2,5 segundos. Si le tirás al globo, la caja cae de golpe.

  ![Una caja de suministros recién abierta](docs/suministro.jpg)

- **Canjeadoras y bancos de mejoras.** En todos los pueblos menos Palafitos hay uno de cada uno al costado de la calle, marcados en el mapa. La canjeadora muestra girando en la vidriera un arma rara, épica o legendaria y te la da, con balas, por 150, 300 o 500 materiales; después de cada canje ofrece otra. El banco de mejoras le sube una rareza al arma que tenés en la mano por 60 a 380 materiales. Se paga con cualquier mezcla de madera, piedra y metal, manteniendo **E**. Prueba: `node tools/puestos/pruebas.mjs`.

  ![Una canjeadora con un arma en la vidriera y un banco de mejoras](docs/puestos.jpg)

- **Efectos en todo el juego:** cada tiro tiene fogonazo, vaina que salta y estela, y cada impacto muestra de qué es lo que golpeaste: la madera tira astillas, el metal chispas, la piedra cascotes y el pasto terrones; en las paredes queda el agujero de la bala unos segundos. Si le pegás a alguien se ve celeste con vidrios (escudo), una estrella amarilla (cabeza) o blanco (vida), y cuando el escudo se rompe estalla en pedazos. Las explosiones van por capas: destello, onda, fuego que frena, chispas, humo oscuro que se deshace, tierra que salta y una mancha quemada en el piso. Los cohetes dejan estela de humo; al construir sale polvo, al romper algo saltan pedazos 3D que rebotan, los árboles se caen con una nube de hojas, los cofres largan una columna dorada, el loot brilla más cuanto más raro es, al caer se ven rayitas de viento, el polvo de los pasos y del aterrizaje es del color del piso (o salpica, si es agua), los autos levantan tierra y humean si están rotos, y al ganar hay papelitos y fuegos artificiales. En la tormenta caen rayos alrededor. En pantalla: arcos rojos que marcan de dónde te pegaron, bordes rojos que laten con poca vida y un destello celeste cuando te rompen el escudo. Todo está pensado para no pesar: las partículas se calculan en la placa de video y son un solo dibujo por cuadro con tope fijo (más uno para las marcas y otro para los pedazos). En Configuración (Video) hay *Efectos visuales* (Altos / Bajos) y *Sacudida de cámara*. Cada efecto se puede ver por separado en `/efectos.html`. Las pruebas: `node tools/efectos/pruebas.mjs` (con `CAPTURAS=carpeta` guarda capturas).

- **Sonido que te ubica.** Los tiros, los pasos, los cofres, los autos y las construcciones suenan desde donde pasan: por el lado que corresponde, más bajos y más apagados de lejos. Cada arma, cada material y cada piso (pasto, arena, ruta, madera, piedra, metal, agua) tiene su propio sonido. Se oyen los pasos de los rivales cerca y el zumbido de un cofre cerrado, hay ambiente según la zona (viento, mar, pájaros, grillos) y sonidos distintos para pegar en el cuerpo, en el escudo y en la cabeza, romper el escudo, eliminar, ganar y perder. Todo se calcula en el navegador: no se descarga ningún archivo de audio. Pruebas: `node tools/audio/pruebas.mjs`.
- **Música propia.** El menú y la sala, el vuelo en el bus y los últimos 3 en pie (si la partida arrancó con 5 o más) tienen su tema, compuesto para el juego y hecho por código, sin archivos para descargar. El resto de la partida va sin música, para oír los pasos; la del final se calla con los tiros y todas se callan mientras suena un baile. Se baja o se apaga en **⚙ Configuración → Sonido → Música**.
- **Los rivales no llevan el nombre encima.** Jugando solo se ve el de tus compañeros; el de los demás aparece recién cuando mirás la partida después de morir.
- **Mirar a otros.** Al morir seguís la partida mirando a otro jugador (clic: el siguiente). Contra una pared la cámara no lo muestra por dentro, y al terminar los nombres sobre las cabezas se esconden para que se lea bien el resultado.

- **Pantalla de la partida.** Vida y escudo grandes abajo al centro (lo que perdés queda en blanco un momento, y al curarte se ve hasta dónde va a llegar), materiales, munición y armas abajo a la derecha con el fondo del color de su rareza, y debajo del mapa la tormenta, los vivos y tus eliminaciones. La mira marca distinto si pegaste en el cuerpo, en el escudo o en la cabeza, si rompiste el escudo y si eliminaste; el daño seguido al mismo rival se suma en un solo número. Con el cargador vacío avisa que recargues o que no te quedan balas. Al acercarte a un arma, una tarjeta la compara con la que tenés en la mano. El tamaño se cambia en **Configuración → Juego → Tamaño del HUD**. Pruebas: `node tools/hud/pruebas.mjs`.

  ![En la partida: cartel de eliminación, vida, armas, materiales y la lista de eliminaciones](docs/hud_partida.jpg)

![La pausa: seguir, mapa, configuración, desafíos del día y teclas](docs/hud_pausa.jpg)

- **Eliminado, victoria y tabla.** Si te eliminan ves en qué puesto quedaste, quién fue, con qué arma, a cuántos metros y cuánta vida le quedaba. Al terminar la partida aparece el ganador con una tabla de los cinco primeros (eliminaciones y daño), tu puesto, tu puntería y cuánto falta para volver a la sala.

  ![Eliminado: puesto, quién fue, con qué arma y tus números](docs/hud_eliminado.jpg)
  ![Victoria: último en pie, con la tabla de la partida](docs/hud_victoria.jpg)

- Al morir, el jugador tira todo lo que tenía. También hay daño por caída, tormenta por fases, chat y modo espectador.

## Construcción

Como en los battle royale del género:

- **Cuatro piezas:** pared, piso, rampa y techo (una pirámide baja). Cada una cuesta 10 del material. Arriba del inventario está la barra con las cuatro piezas y la tecla de cada una, y el material que estás usando con cuánto te queda.
- **Grilla de encastre:** todas las piezas van en una grilla de celdas de 4 × 4 × 4 m, y cada una tiene que arrancar donde termina otra, como en el juego original. Las paredes van en los lados de una celda, los pisos en su cara de abajo, y la rampa o el techo (uno de los dos) adentro. Un piso solo se puede poner en el suelo, en el borde de arriba (o de abajo) de una pared, en el borde alto o bajo de una rampa o pegado al borde de otro piso; nunca a media pared. El techo va arriba de un piso o de paredes; las paredes, una arriba de otra o de costado. Dos piezas se sostienen cuando comparten un borde entero de la grilla (tocarse en una punta no alcanza), y todo lo que se arma cerca de una construcción queda en su misma grilla de altura. El servidor revisa las mismas reglas, así que un cliente tramposo no puede meter piezas corridas.
- **Vista previa:** la pieza aparece como un holograma azul donde va a ir, y en rojo si no se puede, con el motivo en la ayuda de construcción (no encaja con la grilla de al lado, no tiene apoyo o no alcanza el material). Se ubica sola según hacia dónde mirás: la pared en el borde de tu celda, el piso adelante (mirando arriba, sobre tu cabeza; mirando abajo, bajo los pies), la rampa adelante subiendo hacia donde mirás (R la gira) y el techo adelante o sobre tu cabeza. Parado en una rampa, la pieza de adelante va un nivel más arriba, así se sube construyendo rampas seguidas. **Pared y rampa van juntas:** con una pared adelante la rampa sale contra ella y se le pasa por arriba, y con una rampa adelante la pared va del otro lado, así que se puede subir corriendo sin trabarse. Las piezas aparecen **en el mismo instante del clic**, sin esperar al servidor. Manteniendo el clic se construye seguido.
- **Se levantan de a poco:** la pieza aparece en holograma y se va llenando de abajo hacia arriba; arranca con el 30 % de su vida y llega al máximo cuando termina (madera 150 en 2,5 s, piedra 300 en 5 s, metal 450 en 7,5 s). Apuntando a una construcción se ve su vida debajo de la mira, y las dañadas se ven agrietadas.
- **Apoyo y derrumbes:** una pieza nueva tiene que apoyarse en el suelo o en una estructura del mapa, o compartir un borde con otra construcción. Si se rompe lo que sostiene algo (una pieza tuya o una pieza del mapa), todo lo que deja de llegar al piso pasando de borde en borde se cae.
- **Para construir rápido** (opciones en la pestaña Juego de la configuración): *Confirmar la edición al soltar la tecla* (prendida de fábrica: mantenés F, marcás y al soltar se confirma; un toque corto deja la edición abierta como antes), *Construir seguido manteniendo el clic* (prendida) y *Volver a la pared al entrar a construir* (apagada: Q vuelve a la última pieza). Si una rampa o un piso aparece donde estás parado, te sube arriba en vez de dejarte adentro.
- **Edición** (F mirando una construcción tuya): aparece la grilla de la pieza y se marcan baldosas con clic (manteniendo apretado se marcan varias). F otra vez (o soltar F, si la mantuviste) confirma; clic derecho la deja como nueva. Una pieza editada sigue sosteniendo lo que tiene arriba.
  - Pared (3×3): lo marcado se saca. Así se hacen puertas (con hoja que se abre y se cierra), ventanas, arcos o media pared, y se puede pasar y disparar por el hueco.
  - Piso (2×2): lo marcado se saca y se cae por el hueco.
  - Rampa (3×3, vista desde arriba): se arrastra en la dirección en que tiene que subir, y si marcás solo una o dos columnas queda una rampa angosta.
  - Techo (2×2): las esquinas marcadas se levantan (una esquina, medio techo inclinado, o las cuatro para un techo plano alto).
- **Editar antes de poner** (F en modo construcción, sin una pieza tuya en la mira): se edita la pieza transparente, con la misma grilla, y después cada clic la pone ya con esa forma. La forma queda guardada por tipo de pieza (un punto amarillo en la barra lo avisa) y se ve igual mires para donde mires: una puerta a la izquierda sigue a la izquierda. F y clic derecho la vuelve entera; en cada partida se arranca con piezas enteras.
- **Material automático:** si se te termina el material elegido, pasa solo al siguiente que alcance para una pieza. Con clic derecho en modo construcción se cambia a mano.
- Las piezas nuevas no se pueden poner cayendo ni planeando. Los pisos, rampas y techos de construcción hacen de techo: saltando abajo no se atraviesan.

Las pruebas de la construcción (choques con las piezas editadas, que lo que se ve coincida con lo que se pisa, la grilla de encastre, apoyo, derrumbes y vida) y las del servidor rechazando piezas mal puestas por red:

```bash
node tools/construccion/pruebas.mjs
node tools/construccion/red.mjs
node tools/construccion/juego.mjs      # la pieza aparece al instante y el servidor la confirma o la saca (Playwright)
node tools/construccion/forma.mjs      # editar la pieza antes de ponerla (Playwright)
CAPTURAS=capturas node tools/construccion/capturas.mjs   # fotos del encastre en el juego (Playwright)
```

Para probar a construir sin juntar materiales: `SF_MATS=500 npm start` arranca cada partida con 500 de cada material.

## Controles

Estas son las teclas de fábrica. **Todas se pueden cambiar** desde **⚙ Configuración** (botón en el menú, en la sala de espera, o Esc durante la partida): cada acción tiene una tecla principal y una secundaria, y sirven también los botones y la rueda del mouse.

| Tecla | Acción |
|---|---|
| WASD o flechas | Moverse |
| Shift | Sprint (gasta energía) |
| Espacio | Saltar del bus / abrir y cerrar el paracaídas / saltar |
| Ctrl | Agacharse / deslizarse (en sprint) |
| Clic izquierdo | Disparar, usar el pico, usar un consumible o construir |
| Clic derecho | Apuntar (con el francotirador, mira telescópica). En modo construcción cambia el material y editando deja la pieza como nueva |
| E | Agarrar arma o curación / abrir cofre (mantener) / subir al auto |
| R | Recargar (en modo construcción, girar la rampa) |
| 1 a 6 o rueda | Pico y slots |
| Z / X / C / V | Construir pared / piso / rampa / techo |
| Q | Entrar y salir del modo construcción |
| F | Editar la construcción que mirás, o la transparente antes de ponerla / confirmar la edición |
| G | Tirar el objeto que tenés en la mano |
| B | Bailar: mantener abre la ruleta de bailes, un toque repite el último, otra vez lo corta |
| M | Abrir y cerrar el mapa (con el mapa abierto: clic marca, clic derecho saca la marca, rueda acerca, arrastrar mueve) |
| Clic de la rueda o T | Marcar el lugar al que apuntás (otra vez en el mismo lugar la saca) |
| Enter | Chat |
| Esc | Soltar el mouse y abrir la pausa: seguir, mapa, configuración, salir, desafíos del día y teclas (la partida no se frena). Otra vez Esc abre la configuración; con el mapa abierto, lo cierra |

En el auto:

| Tecla | Acción |
|---|---|
| W / S (o ↑ / ↓) | Acelerar / frenar y marcha atrás |
| A / D (o ← / →) | Doblar |
| Espacio | Freno de mano (derrapar) |
| Shift | Turbo |
| F | Cambiar de asiento |
| Clic izquierdo o H | Bocina |
| E | Bajarse |

En pantalla no hay una lista de controles: en el auto aparece una ayuda corta con sus teclas arriba del velocímetro, y en modo construcción o editando aparece, arriba de la barra de piezas, una ayuda corta con las teclas de construcción. Los carteles del juego (esa ayuda, números de los slots, "Apretá … para saltar del bus", "E Mantené para abrir el cofre", barra de construcción) muestran la tecla que tenga asignada cada jugador.

## Configuración

El panel tiene cuatro pestañas y todo se guarda en el navegador (`localStorage`), así que queda para la próxima vez:

- **Juego:** sensibilidad del mouse, sensibilidad apuntando y con mira telescópica, invertir el eje vertical, apuntar y agacharse manteniendo o alternando, sprint automático, mouse sin aceleración, números de daño (y si el daño seguido se suma en uno solo), tamaño del HUD, las opciones de construcción (confirmar la edición al soltar, construir seguido, volver a la pared al entrar a construir), compartir tus marcas con la sala, zoom del minimapa (cerca, medio o lejos), y los bots de las salas que crees (hasta cuántos jugadores completan y su dificultad).
- **Video:** calidad gráfica (Automática por defecto, Mínima, Muy baja, Baja, Media o Alta; ver [Calidad automática](#calidad-automática-y-compus-flojas)), resolución 3D, campo de visión, color de la mira, contador de FPS, efectos visuales (altos o bajos: menos partículas) y sacudida de cámara.
- **Sonido:** volumen general y, por separado, efectos, ambiente, interfaz, música y música de los bailes. Se escuchan mientras movés el deslizador.
- **Controles:** cambiar cualquier tecla. Si elegís una que ya usaba otra acción, se la saca a esa y te avisa. Una tecla puede repetirse entre combate y construcción (por ejemplo, R recarga y en modo construcción gira la rampa) porque no se usan a la vez. Lo mismo con los controles del auto (grupo *Vehículos*): solo valen sentado en un auto, así que repiten las de a pie.

Las pruebas del registro de controles y opciones:

```bash
node tools/controles/pruebas.mjs
```

## Rendimiento

### Menos trabajo para la placa (2026-12-23)

- **El cielo y el suelo se dibujan al final**, así la placa no pinta lo que después tapa un edificio.
- **Los dibujos de las paredes** (ladrillos, tablas…) no se calculan a más de 170 m, donde ya estaban borrados. Se ve igual.
- **Suelo, calles y río sin brillos** en Baja, Muy baja y Mínima (el agua, solo en las dos últimas): cuesta menos por píxel y casi no se nota.
- **El detalle fino de los edificios se corta antes** en Baja, Muy baja y Mínima.
- **La calidad Automática baja primero la nitidez** (80 %) y recién después el nivel, y vuelve a subirla cuando sobran FPS. Si va por debajo de 24 FPS baja de nivel directamente.

Medido el 2026-12-23 en la nube, en 3 pueblos a 1536 × 735, contra la versión anterior a las dos tandas de ese día (promedio de dos corridas; varían hasta un 30 %, así que es una referencia, no FPS de una compu real):

| Tiempo por cuadro con GPU simulada | Antes | Ahora |
|---|---|---|
| Alta | 630 ms | 480 ms (−24 %) |
| Baja | 375 ms | 255 ms (−33 %) |
| Mínima | 140 ms | 120 ms (−13 %) |

### Menos memoria y aviso cuando falta la placa (2026-12-23)

Pensado para una compu con un i3 y 6 GB de RAM, donde la memoria de la placa sale de la misma RAM:

- **Edificios** (`public/js/mallas.js`): los vértices ocupan 28 bytes en vez de 44 y las caras comparten los repetidos (1,1 millones en vez de 2). Además quedaban guardadas toda la partida unas listas de más de 200 MB que solo servían para armar el mapa. La imagen de los edificios es idéntica.
- **Texturas a la mitad** en Baja, Muy baja y Mínima, o con 4 GB o menos según el navegador (`public/js/assets.js`): ocupan un cuarto. Se elige al abrir el juego.
- El personaje del menú suelta su imagen y sus sombras durante la partida.
- Los cofres y el loot que no se ven no recalculan su posición en cada cuadro.

| Memoria de JavaScript en partida (Mínima, sin contar la placa) | Antes | Ahora |
|---|---|---|
| Objetos | 263 MB | 61 MB |
| Mallas, sonidos y animaciones | 175 MB | 128 MB |

**Brave y otros navegadores que esconden la placa:** el juego ya no depende solo del nombre. Le pregunta al navegador si está dibujando sin placa y, si no sabe cuál es, hace una prueba corta de dibujo. El aviso dice qué dirección abrir en cada navegador (`brave://settings/system`, `chrome://settings/system`…). También reconoce los nombres con marca en el medio, como "Radeon(TM) RX".

### Menos llamadas de dibujo (2026-12-23)

- **Autos, bus y armas del piso en pocas mallas** (`public/js/fusion.js`): un auto venía partido en unas 50 mallas, una por color de cada parte; ahora son 7 (carrocería, vidrios, cuatro ruedas y volante). El bus son 6 y un arma del piso 2. Se ven igual.
- **Luces del loot en dos mallas** (`public/js/lucesLoot.js`): los anillos, halos, haces y chispas de todos los cofres y objetos se dibujan juntos.
- **Detalle fino de cerca**: las molduras, patas de mesa y otras partes chicas de los edificios no se dibujan cuando ocuparían menos de 1,6 píxeles. Con la mira puesta se ven desde más lejos.
- En Baja, Muy baja y Mínima los modelos se simplifican un poco más.

Medido el 2026-12-23 en la nube (`tools/rendimiento/escena.mjs`; Alta en 4 pueblos y desde arriba, Mínima en 5 y desde arriba). En Altoplaza, en Alta, las llamadas bajaron de 752 a 351:

| | Antes, Alta | Ahora, Alta | Antes, Mínima | Ahora, Mínima |
|---|---|---|---|---|
| Llamadas de dibujo por cuadro | 396 | 259 (−34 %) | 121 | 116 |
| Triángulos por cuadro | 1,14 millones | 0,96 millones (−16 %) | 452 mil | 313 mil (−31 %) |
| Tiempo por cuadro con GPU simulada | 264 ms | 236 ms (−11 %) | 59 ms | 49 ms (−17 %) |

### Calidad automática y compus flojas

Desde el 2026-12-01 el juego se adapta a la compu (`public/js/calidad.js`) y no dibuja lo que no se ve:

- **Calidad Automática (por defecto):** al abrir el juego mira qué placa de video tenés y arranca en un nivel acorde (placa integrada → Baja, dedicada → Alta). En la partida mide los FPS: si van por debajo de 40 baja solo la nitidez y después el nivel, y si sobran (más de 57 durante 10 s) sube uno. Lo que aprendió queda guardado para la próxima vez. Si elegís un nivel a mano, se respeta.
- **Niveles:** Alta (como siempre), Media (sombras más chicas), Baja (sin sombras), **Muy baja** y **Mínima** (además menos resolución, niebla más cerca, sin las nubes de cerca, menos partículas, cofres y loot solo de cerca y el minimapa se redibuja menos seguido). Con *Mostrar FPS* el contador dice en qué nivel estás.
- **Lo que no se ve no se dibuja:** el terreno va en 36 trozos (antes era una sola malla de 180 mil triángulos que se dibujaba entera aunque miraras al piso), lo que queda más lejos que la distancia de dibujo no se dibuja, y los cofres, el loot, los autos y los otros jugadores se apagan si están fuera de la pantalla o **tapados** por paredes o el terreno (rayos desde la cámara, de a poco en cada cuadro). En Alta, eso no cambia ni un píxel de la imagen (lo revisa `tools/rendimiento/recorte.mjs`).
- **Sin placa de video:** si el navegador dibuja por software (aceleración por hardware apagada, que da 0-10 FPS en cualquier compu) aparece un aviso con cómo prenderla: la dirección de los ajustes de ese navegador, prender la aceleración gráfica y reiniciarlo. El juego también le pide al navegador la placa buena en las notebooks que tienen dos.
- Con el menú principal abierto no se dibuja la isla de fondo (el menú la tapa entera).

Medido el 2026-12-01 en la nube (`node tools/rendimiento/escena.mjs`, mismos 11 lugares; GPU simulada por la CPU, sirve para comparar):

| | Antes | Ahora en Alta | Ahora en Automática (sin placa → Mínima) |
|---|---|---|---|
| Llamadas de dibujo por cuadro (promedio) | 649 | 274 (−58 %) | 93 (−86 %) |
| Triángulos por cuadro | 883 mil | 619 mil (−30 %) | 333 mil (−62 %) |
| JS de three.js para dibujar | 9,7 ms | 5,3 ms | 4,1 ms |
| Tiempo por cuadro con GPU simulada | 779 ms | 534 ms | 97 ms (8 veces más rápido) |

En los pueblos (Puerto Bruma, Altoplaza) las llamadas bajaron de ~1200 a 400-700 en Alta; la mitad eran cofres y loot que no se veían.

### Optimización del 2026-11-28

Optimizado el 2026-11-28 sin cambiar cómo se juega ni cómo se ve:

- **Detalle según la distancia** (`public/js/detalle.js`): el loot del piso, los cofres, los autos, los personajes y el bus tienen niveles simplificados (con [meshoptimizer](https://github.com/zeux/meshoptimizer), comparten los vértices con el modelo original). Cada malla usa el más simple cuyo error mide menos de medio píxel en pantalla, así que no se nota (con la mira del francotirador vuelve el detalle completo). Los niveles se preparan mientras estás en el menú.
- **Rayos rápidos** (`public/js/rayos.js`, con [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh)): el pico, los disparos, la barra de vida de lo que mirás y la cámara que no atraviesa paredes ya no prueban triángulo por triángulo las mallas del mapa.
- **Árboles, arbustos y rocas por zonas de 200 m**: la cámara y la sombra del sol solo dibujan las zonas que ven, y solo los cercanos usan el modelo completo.
- Lo que no se mueve (mapa, loot lejano, cofres quietos lejos) no recalcula sus matrices en cada cuadro; los efectos aditivos de dos caras se dibujan en una pasada.
- **Servidor**: las grillas de navegación de los bots (lo que más CPU gasta) se arman ~37 % más rápido con el mismo resultado, y el mensaje de estado de cada jugador (el que más se manda) pesa 36 % menos (no viajan los campos en falso o 0).

Medido el 2026-11-28 en la nube (`node tools/rendimiento/escena.mjs`, misma partida y mismos 11 lugares, antes y después; la GPU es simulada por la CPU, así que sirve para comparar, no son FPS de una compu real):

| | Antes | Después |
|---|---|---|
| Triángulos por cuadro (promedio) | 2,15 millones | 0,89 millones (−59 %) |
| Tiempo por cuadro con GPU simulada | 2,5 s | 0,77 s (3,2 veces más rápido) |
| JS de three.js para dibujar | 11,4 ms | 8,6 ms |
| Rayos del pico y de la cámara (cada cuadro) | 3,8 + 3 ms | 0,3 + 0,1 ms |
| Armar una grilla de navegación de un bot | 67-76 ms | 41-49 ms |
| Servidor con 11 bots (150 s de partida) | 13,5 % de un núcleo | 10,4 % (−23 %) |
| Estado de un jugador por la red | 145 bytes | 93 bytes |

Con el detalle según la distancia cambian como mucho 74 de 518 mil píxeles de la imagen (0,014 %) en los lugares de la prueba. Las llamadas de dibujo quedaron casi iguales (~650 por cuadro).

Para medir y revisar:

```bash
node tools/rendimiento/escena.mjs       # llamadas de dibujo, triángulos y tiempo por cuadro en 10 pueblos y desde arriba
                                        # (DESGLOSE=1 separa por tipo de objeto, CALIDAD=alta|media|baja|muybaja|minima fija el nivel)
node tools/rendimiento/equipo.mjs       # con qué calidad arranca cada compu, también si el navegador esconde la placa
node tools/rendimiento/detalle.mjs      # el detalle según la distancia no cambia lo que se ve (CAPTURAS=carpeta guarda imágenes)
node tools/rendimiento/recorte.mjs      # el recorte de lo que no se ve no cambia la imagen y la calidad automática baja y sube
node tools/rendimiento/navegacion.mjs   # tiempo de las grillas de los bots y huella (la vigente está en `Vault/Sistemas/Rendimiento.md`)
```

## Estructura

- `server.js`: servidor HTTP + WebSocket. Maneja salas por código, el tamaño del mapa según los jugadores, el recorrido del bus, la tormenta, la vida, el daño, las piezas del mapa que se rompen, los bots y quién gana.
- `public/index.html` + `public/portada/`: la portada con la lista de juegos (`juegos.js` la lista, `portada.js` la arma, `portada.css` el estilo, `img/` las portadas). `tools/portada/pruebas.mjs`: sus pruebas y las de las rutas. `public/salto-final.html`: la página de Fortnine (`/salto-final`).
- `servidor/hosting.js`: qué página sirve cada dirección (`rutaPagina`: portada, juegos y redirecciones de los links viejos) y lo que necesita el servidor en un hosting: archivos con ETag y gzip, `/salud`, latido de los WebSocket (un ping cada 25 s) y el tope de bots. `render.yaml`: la configuración de Render. `tools/hosting/pruebas.mjs`: sus pruebas. Ver [Jugar online](#jugar-online-render-gratis).
- `public/js/estados.js`: las posiciones y los tiros en binario (compartido). `servidor/reparto.js`: qué recibe cada jugador y cada cuánto, según la distancia. `servidor/islas.js`: arma la isla de cada partida de a poco para no frenar a las demás salas.
- `servidor/cdn.js` y `public/juegos/comun/cdn.js`: modelos y sonidos desde jsDelivr. `tools/hosting/comprimir.mjs`: archivos comprimidos con brotli. `tools/carga/`: simulador de muchos jugadores.
- `servidor/juegos/`: los demás juegos online de la portada. `salas.js`: salas por código compartidas; `indice.js`: la lista de juegos con salas. `public/juegos/comun/red.js`: su conexión en el navegador (reloj sincronizado y reconexión sola). `tools/juegos/pruebas.mjs`: sus pruebas.
- `servidor/bots.js`: los bots (solo corren en el servidor): salto del bus, caída, loot, pelea, construcción, curación y tormenta. Sus acciones pasan por el mismo `handleGame` que las de los jugadores.
- `servidor/navegacion.js`: grillas de lugares donde se puede estar parado (terreno, pisos, escaleras, techos, agua) y rutas por ellas, para que los bots caminen por el mapa.
- `public/js/zonaJuego.js`: tamaño del mapa según cuántos juegan (compartido por el servidor y el cliente): radio de la isla de la partida, alrededor de qué pueblo cae (`mapa.isla`), el recorrido del bus y las fases de la tormenta (`planearPartida`). La isla chica la arma `world.js` con `new World(seed, size, mapa.isla)`. `tools/zonaJuego/pruebas.mjs` y `tools/zonaJuego/capturas.mjs`: sus pruebas.
- `public/js/opcionesBots.js`: totales y dificultades de los bots, compartido por el servidor, la sala y Configuración.
- `tools/bots/`: pruebas de los bots (`pruebas.mjs`) y una partida entera solo con bots (`partida.mjs`).
- `public/js/world.js`: arma la isla (terreno, pueblos, rutas, río, árboles, rocas, cofres y agua) igual en el servidor y en todos los clientes (o, con pocos jugadores, la isla chica de la partida: `new World(seed, size, isla)` corta un pedazo redondo con costa y mar), y mueve al jugador contra el mapa en pasos chicos (piso, techo y paredes).
- `public/js/isla.js`: diseño de la isla: pueblos con sus calles y estructuras, rutas (con el remate de cada punta que no llega a otra calle), río, teleférico y lugares chicos entre pueblos.
- `public/js/planos.js`: planos de todas las estructuras (casas, edificios, faro, grúa, granero, cúpula, etc.). De la misma lista de piezas salen lo que se ve, lo que choca y las piezas que se rompen.
- `public/js/colision.js`: sólidos del mapa (cajas, rampas y cilindros) en una grilla espacial.
- `public/js/planosDetalle.js`: planos de los objetos propios de cada pueblo y de los lugares raros entre pueblos (mate gigante, avión caído, carpa de circo...). Dónde va cada uno está en `DETALLES` de `isla.js`.
- `public/js/mallas.js`: junta las estructuras en pocas mallas y les dibuja texturas procedurales (ladrillo, tablas, tejas, chapa, adobe...).
- `public/mapa.html`: visor del mapa (`/mapa.html`).
- `tools/mapa/pruebas.mjs`: pruebas automáticas del mapa (colisiones, loot alcanzable, las pruebas visuales de `tools/mapa/visuales.mjs` y la de caminos de `tools/mapa/caminos.mjs`).
- `public/js/autos.js`: los autos, compartido por el cliente y el servidor: medidas, asientos, física de manejo (motor, frenos, dirección, derrape, turbo, ruedas contra el piso), choques, qué rompen según la velocidad (tabla `EMBESTIDA` e `impacto`), dónde pega un disparo, dónde se baja cada uno y el estado que viaja por la red.
- `public/js/manejar.js`: los autos en el juego: mallas, manejar el propio, ver los de los demás, subir, bajar y cambiar de asiento, gente sentada, atropellos, HUD, minimapa y sonidos.
- `tools/autos/pruebas.mjs`: pruebas de los autos (lugares de salida libres, manejar desde cada uno sin meterse en nada, choque contra una casa, agua, dos autos, techo, balas, bajarse y red): `node tools/autos/pruebas.mjs`. `tools/autos/embestidas.mjs` (a qué velocidad se rompe cada material y la física de atravesar o rebotar) y `tools/autos/servidor.mjs` (las embestidas contra el servidor: velocidad que no se puede mentir, cosas lejos, el que no maneja, árboles y rocas): `node tools/autos/embestidas.mjs` y `node tools/autos/servidor.mjs`.
- `public/js/items.js`: armas, rarezas, munición, consumibles y materiales, y el punto débil del pico (`PUNTO_DEBIL`) (lo usan el cliente y el servidor).
- `public/js/golpes.js`: daño visible en el cliente: grietas encima de las piezas dañadas (shader procedural), barra de vida de lo que golpeás o mirás y el punto débil del pico (círculo, crítico, número, aro y sonido). El servidor elige el punto débil y decide si un golpe fue crítico.
- `tools/golpes/pruebas.mjs`: pruebas del punto débil y la vida de lo dañado contra el servidor de verdad (por WebSocket): `node tools/golpes/pruebas.mjs`.
- `public/js/sonidos.js`: el banco de sonidos: más de 100 efectos hechos por código (sin archivos de audio), que se calculan una sola vez al entrar.
- `public/js/audio.js`: el motor de sonido: reproduce los sonidos del banco según de dónde vienen y a qué distancia, con un volumen por canal (efectos, ambiente, interfaz, música y bailes) y un tope de sonidos a la vez para compus flojas. Los tiros, golpes y explosiones dejan un eco distinto adentro de una casa, entre edificios o a campo abierto (se apaga en calidad Mínima y Muy baja), y lo que pasa en el piso de abajo se oye apagado.
- `public/js/sonidoJuego.js`: los sonidos que salen de lo que pasa en la partida: pasos según el piso (también los de los demás), recarga por etapas, bus, cofres cercanos, el eco del lugar y el ambiente de cada zona (pájaros, grillos, olas, ráfagas, campanitas en los pueblos). `public/js/sonidoMenu.js`: los sonidos de los botones del menú y la configuración.
- `tools/audio/pruebas.mjs`: pruebas del sonido (`PARTE=banco` o `PARTE=partida` para correr una mitad; `WAV=carpeta` guarda los sonidos para escucharlos).
- `public/js/musicaFondo.js`: la música de fondo (temas, arreglos y cuándo suena cada uno). `public/js/sintetizador.js`: los instrumentos, que también usa Gran Tropezón. `tools/audio/musica.mjs`: sus pruebas (`WAV=carpeta` guarda cada tema para escucharlo).
- `public/js/punteria.js`: dispersión, retroceso, cadencia y cambio de arma del jugador propio. `public/js/proyectiles.js`: balas y cohetes que viajan. `public/js/lanzables.js`: cómo vuela y rebota una granada (la misma cuenta en el servidor y en el juego), `public/js/granadas.js`: el arco y las granadas en pantalla, `servidor/granadas.js`: tirarlas, explotar y empujar. `public/js/suministros.js` (dónde y cuándo caen, compartido), `public/js/suministros3d.js` (cómo se ven) y `servidor/suministros.js` (globo, abrir y qué traen): las cajas en globo. `tools/granadas/`: sus pruebas, contra el servidor (`pruebas.mjs`) y en el juego (`navegador.mjs`). `tools/combate/`: pruebas del servidor (`servidor.mjs`) y de las armas en el juego (`juego.mjs`).
- `public/js/puestos.js`: reglas y precios de las canjeadoras y los bancos de mejoras (compartido). `public/js/planosPuestos.js`: su dibujo. `public/js/puestos3d.js`: el arma de la vidriera y los destellos. `servidor/puestos.js`: ofertas, cobro y mejora. Dónde están: `PUESTOS` en `public/js/isla.js`. `tools/puestos/pruebas.mjs`: sus pruebas.
- `public/js/equipos.js`: modos de equipo y reglas del derribado (compartido). `servidor/equipos.js`: compañeros, derribar, levantar y puestos. `public/js/equipoJuego.js`: los compañeros en pantalla y el cartel de derribado. `tools/equipos/`: sus pruebas, contra el servidor (`pruebas.mjs`) y en el juego (`navegador.mjs`).
- `public/js/puertas.js`: las puertas que se abren y se cierran, de la isla y de las construcciones (compartido con el servidor). `public/js/puertas3d.js`: su dibujo y el giro de la hoja. `tools/puertas/`: sus pruebas.
- `public/js/pinchos.js`: reglas de las trampas de pinchos y los trampolines (compartido). `servidor/pinchos.js`: ponerlas, quién las pisa y el daño. `public/js/pinchos3d.js`: sus modelos, la vista previa y el movimiento. `tools/pinchos/`: sus pruebas.
- `tools/partidas/completa.mjs`: juega una partida entera con tres navegadores, sin variables que aflojen los controles, y mira que nadie se trabe, que el servidor no corrija a nadie y que se pueda empezar otra.
- `public/js/efectos.js` (y `public/efectos.css`): junta los efectos visuales de Fortnine: estelas de las balas, sacudida de cámara, daño direccional, poca vida y todo lo de la tormenta (pared con shader, bruma violeta, viñeta, motas, rayos, sonido, aviso y anuncio). `tools/efectos/pruebas.mjs`: sus pruebas (necesitan Playwright).
- `public/js/particulas.js`: el motor de partículas, sin nada propio de un juego: cada una se escribe una sola vez al nacer y la placa de video calcula el resto. `public/js/estallidos.js`: el catálogo de efectos sueltos de Fortnine (tiros, impactos, explosiones, escudo, loot, autos, rayos…). `public/js/escombros.js`: los pedazos 3D y las vainas que rebotan. `public/efectos.html`: vitrina para mirar cada efecto (`/efectos.html`). `tools/efectos/vitrina.mjs`: saca una tira de fotos de cada uno.
- `public/js/musica.js`: la música de cada baile, sintetizada al tempo de su animación. `public/js/ruletaBailes.js`: la ruleta de bailes de la partida. `tools/bailes/`: sus pruebas.
- `public/models/*.glb`: modelos 3D hechos en Blender (personaje, `cuerpos.glb` con el cuerpo femenino y las complexiones, `ropa.glb` con las prendas, bus volador, auto, paracaídas, armas y pico, cofre y objetos del piso). El color de la ropa y de las rarezas se tiñe en el juego.
- `public/js/loot.js`: objetos del piso y cofres en el juego, con sus efectos (anillo, haz y chispas por rareza, aura del cofre, apertura animada y loot que sale volando). `public/loot.html`: vitrina del loot (`/loot.html`).
- `public/js/lugarLoot.js`: dónde cae el loot sin atravesar paredes (compartido por el servidor, el cliente y las pruebas): reparte lo que sale de un cofre o de un jugador, acomoda lo que tapa una construcción nueva y deja caer lo que quedó en el aire. `tools/loot/pruebas.mjs`: sus pruebas (`node tools/loot/pruebas.mjs`). `tools/loot/recoger.mjs`: pruebas de los cofres con mantener y de la munición y los materiales que se agarran solos.
- `public/js/assets.js`: carga los GLB. Si alguno no carga, el juego usa los modelos procedurales de `models.js`.
- `public/js/models.js`: arma los personajes, el bus, el paracaídas, las armas y los objetos del piso a partir de los GLB. Si un GLB no carga, usa modelos low-poly hechos con primitivas como respaldo.
- `public/js/rig.js`: anima el personaje con su esqueleto (capas de piernas, torso y brazo izquierdo, mezcla de locomoción, poses de armas, recargas, bombeo y retroceso por arma, caída libre, paracaídas, aterrizaje y deslizarse). Cuelga el paracaídas de los hombros, lo abre con la vela inflándose, baja los frenos y dibuja sus cuerdas hasta las manos. Después dobla la columna para mirar y apuntar adonde va la cámara, con topes para que los brazos no se metan en el cuerpo.
- `public/js/fundirAcc.js`: junta los accesorios de un personaje en una sola malla, para dibujarlo en pocas llamadas.
- `public/js/colgantes.js`: capas, colas y alas que se mueven con la carrera, el viento y los giros.
- `public/js/eliminacion.js`: el dron que se lleva a los eliminados.
- `public/js/cuerpoVivo.js`: capas de animación por código sobre los clips (dirección de las piernas, vaivén del pecho, ladeo, caída, golpes). Pruebas: `node tools/animaciones/pruebas.mjs` (en Node, con los modelos) y `node tools/animaciones/juego.mjs` (en el navegador, con otro jugador).
- `public/visor.html`: visor del personaje para revisar sus animaciones (`/visor.html`), con controles para la dirección de la caminata, la caída (planeo / picada), el paracaídas (giro y freno), aterrizar, deslizarse y todas las acciones. `node tools/animaciones/laminas.mjs salida.jpg` saca una lámina con todas.
- `tools/blender/`: scripts de Blender que generan el personaje (`heroe_*.py`; `heroe_armar.sh` rehace de cero el cuerpo, las caras, los peinados y las prendas de `ropa.py`; `heroe_caida.py` hace los clips de caída, paracaídas, aterrizaje y deslizarse `heroe_movimiento.py` caminar, correr, agacharse, trepar, nadar y derribado, `heroe_acciones.py` pico, curas, construcción, eliminado, victoria y poses, y `heroe_bailes.py` los bailes de la tienda (`public/models/animaciones_bailes.glb`), sobre el esqueleto que trae `heroe_importar.py` del GLB del juego), el paracaídas (`paracaidas.py`), las armas (`armas_*.py`), el bus volador (`bus.py`) y sus animaciones, el auto (`auto.py`), el cofre y los objetos del piso (`loot_modelos.py`, `loot_export.py`), y las granadas, la caja de suministros y su globo (`granadas_modelos.py`, `granadas_export.py`). `heroe_reemplazar_clips.mjs` cambia solo algunos clips del personaje sin tocar el resto del GLB. `recargas_control.py`, `armas_choque.py` y `brazos_choque.py` revisan las animaciones sin renderizar (brazos, saltos entre cuadros, cuánto se mete el arma en el cuerpo y cuánto se meten los brazos y las manos en el cuerpo con las mismas mezclas del juego, mirando derecho, abajo y arriba). `tools/texturas/`: máscaras de la cara y el tatuaje.
- `Vault/`: vault de Obsidian que documenta el proyecto (empezar por `Vault/Inicio.md`) y grafo del código generado con graphify en `Vault/graphify-out`.
- `public/js/caida.js`: física de la caída libre (planeo / picada), el paracaídas (altura límite, frenos) y el deslizamiento, y los parámetros de animación que viajan por la red. Pruebas: `node tools/caida/pruebas.mjs`.
- `public/js/interpolar.js`: los demás jugadores se mueven parejo aunque la conexión salte: cada uno se dibuja un momento atrás en el tiempo, siguiendo el reloj del que mandó la posición. Pruebas de la red: `node tools/red/interpolar.mjs`, `servidor.mjs`, `juego.mjs` y `otra_partida.mjs`.
- `public/js/movimiento.js`: moverse a pie (correr, sprint con energía, agacharse, saltar, trepar bordes y la tabla del daño por caída, que usa el servidor). Pruebas: `node tools/movimiento/pruebas.mjs` (física), `node tools/movimiento/servidor.mjs` (daño por caída) y `node tools/movimiento/juego.mjs` (con las teclas, en el navegador).
- `public/js/main.js`: el juego en sí (cámara en tercera persona, física, disparo, red).
- `public/js/pausa.js`: "Hacé clic para jugar" y la pausa, lo que se ve en la partida con el mouse suelto.
- `public/js/hud.js` y `public/hud.css`: la pantalla de la partida (vida, inventario, munición, golpes, números de daño, avisos, eliminado, y la pantalla final con la tabla, los pavos ganados y cuánto subió el nivel). `tools/hud/pruebas.mjs`: sus pruebas (`PARTE=servidor` o `PARTE=pantalla`, `CAPTURAS=carpeta`).
- `public/js/ambiente.js`: luz, cielo, nubes y tono de la imagen. `public/js/terreno.js`: materiales del terreno, las calles y el agua. `public/js/vegetacion.js`: árboles, arbustos, cactus y rocas. `public/js/pasto.js`: pasto, flores y juncos.
- `public/js/calidad.js`: calidad gráfica según la compu, automática según los FPS, y recorte de lo que no se ve (lejos, fuera de la pantalla o tapado). `public/js/detalle.js`: detalle según la distancia de los modelos (LOD) sin que cambie lo que se ve. `public/js/rayos.js`: rayos rápidos con BVH. `public/js/fusion.js`: junta en pocas mallas los modelos de muchas piezas. `public/js/lucesLoot.js`: luces de cofres y loot en dos mallas. `tools/rendimiento/`: mediciones y pruebas del rendimiento (ver [Rendimiento](#rendimiento)).
- `public/js/mapaHud.js`: minimapa que sigue al jugador, mapa grande (M), brújula y marcas (en el mapa y en el mundo, compartidas con la sala, o solo con tu equipo). Pinta la isla una vez por partida con los datos del mundo (relieve, agua, río, calles, casas). Estilos en `public/mapaHud.css`. Pruebas (Node, servidor y navegador): `node tools/mapaHud/pruebas.mjs`.
- `public/js/construccion.js`: reglas de la construcción, compartidas por el cliente y el servidor: grilla de encastre (bordes de cada pieza, qué va donde, dónde cae la vista previa), ediciones válidas, superficie que se pisa y cajas que chocan de cada pieza editada, apoyo, derrumbes, vida que crece y qué baldosa se mira al editar.
- `public/js/construccion3d.js`: mallas de las construcciones (texturas de tablas, bloques de piedra y chapa con remaches, marcos que rodean también los huecos editados), holograma de la vista previa, grilla de edición y el relleno de la pieza mientras se levanta.
- `public/js/construir.js`: la construcción en el juego: modo construcción, dónde va cada pieza, colocar seguido, edición, material automático y la barra de piezas del HUD (la vida de lo que se mira la muestra `golpes.js`). Registra sus controles en `controles.js`.
- `tools/construccion/pruebas.mjs`: pruebas de la construcción. `tools/construccion/red.mjs`: el servidor rechaza piezas que no encajan.
- `public/js/skins.js`: catálogo de skins, rarezas y precios (cliente y servidor). `public/js/tienda.js`: reglas de la tienda, cajas, apuestas y pavos por partida (cliente y servidor).
- `public/js/aspecto.js`: cómo se ve cada skin (cuerpo, piezas que se esconden, prendas, shader de colores, patrones y efectos, luz de borde, trajes que se encienden, accesorios colgados de los huesos). `public/js/piezas.js`: la tabla de piezas del personaje, que también leen los scripts de Blender. `public/models/accesorios.glb`: sombreros, equipo de cada traje y mochilas (`tools/blender/accesorios*.py`). `public/models/cabezas.glb`: las 18 cabezas enteras (`tools/blender/cabezas*.py`). `public/models/skins.glb`: colas, capas y picos (`tools/blender/skins_base.py`, `skins.py`, `skins_export.py` y `skins_podar.mjs`). `public/skins.html`: vitrina de todas las skins.
- `public/js/cajasDibujo.js`: el dibujo de cada caja (SVG).
- `public/js/menu.js`: el menú con cuentas (tienda, casillero, cajas, apuestas, admin) y quién lleva la vitrina a la sala de espera. `public/js/vitrina.js`: el personaje del menú, los de la sala de espera en 3D (modo sala) y las fotos de las tarjetas.
- `public/fonts/`: la fuente Anton de los títulos y botones (licencia OFL en `OFL-anton.txt`). `public/menu.css`: todo el estilo de la pantalla de carga, el menú, la tienda, las cajas y la sala. `public/style.css`: lo que queda en común (base, miras, HUD del auto, configuración y ruleta de bailes).
- `public/js/pirata.js` y `public/pirata.css`: la tienda pirata (medalla, cartel en la partida, pantalla de reclamar, tienda gratis).
- `public/js/desafios.js`: catálogo de los desafíos del día. `servidor/desafios.js`: los sortea, los cuenta y paga el premio.
- `servidor/cuentas.js`: cuentas, pavos, skins, tienda (y tienda pirata), cajas, apuestas y admin. `servidor/api.js`: la API `/api/*`. `servidor/almacenPg.js`: guardar en Postgres con `DATABASE_URL`. `servidor/nombres.js`: limpia los nombres y frena las malas palabras.
- `servidor/trampas.js`: revisa que lo que manda cada navegador (moverse, tirar, el auto) sea posible.
- `public/js/controles.js`: registro central de acciones y teclas (con contexto: siempre, combate, construcción o vehículo) y de las opciones del juego, guardados en `localStorage`. Cualquier control u opción nueva se agrega acá con `registrarAccion` / `registrarOpcion`.
- `public/js/configuracion.js`: el panel de configuración (pestañas Juego, Video, Sonido y Controles).
- `tools/controles/pruebas.mjs`: pruebas del registro de controles y opciones.

## Capturas

![Tienda del día: destacadas a la izquierda y las del día a la derecha](docs/menu_tienda.jpg)
![La ficha de una skin: el personaje con la skin puesta y mantener para comprar](docs/menu_ficha.jpg)
![Tienda pirata: el cartel dorado al encontrar el acceso en un cofre](docs/pirata_cartel.jpg)
![Tienda pirata: el haz dorado que larga el cofre (lo ve toda la sala)](docs/pirata_haz.jpg)
![Tienda pirata: ¡Acceso a la tienda pirata desbloqueado! con el botón Reclamar](docs/pirata_desbloqueado.jpg)
![Tienda pirata: reclamado, todo gratis por 14 días](docs/pirata_reclamado.jpg)
![Tienda pirata activa: precios tachados, GRATIS y cuenta regresiva](docs/pirata_tienda.jpg)
![Casillero: orden, filtro por rareza y las que faltan](docs/menu_casillero.jpg)

![Las cinco cajas, cada una con su dibujo y sus probabilidades](docs/menu_cajas.jpg)

![Abriendo una caja: la ruleta en movimiento](docs/menu_caja.jpg)

![Configuración por temas](docs/menu_config.jpg)
![Apuestas: cara o cruz y contrato](docs/menu_apuestas.jpg)
![Panel admin: dar pavos y skins](docs/menu_admin.jpg)
![Los 38 trajes: humanos, monstruos, animales y robots, todos del mismo tamaño](docs/skins_trajes.jpg)
![Mochilas](docs/skins_mochilas.jpg)
![Picos](docs/skins_picos.jpg)
![Los 11 bailes, de izquierda a derecha: Paso Básico, Palmas Arriba, Modo Robot, Cumbia del Muelle, Twist de Feria, Fiebre Disco, La Ola, Guitarra Invisible, Malambo, Trompo y Campeón](docs/bailes.jpg)
![Ruleta de bailes en la partida: mantené B y elegí con el mouse](docs/bailes_ruleta.jpg)

![Golpe crítico en el punto débil: 100 de daño, chispas celestes y la barra de vida de la pared](docs/golpes_critico.jpg)
![Paredes con distinto daño: las grietas se abren a medida que pierden vida](docs/golpes_grietas.jpg)
![Bus volador desde el juego](docs/bus.png)
![Bus volador renderizado en Blender](docs/bus_blender.jpg)
![Combate](docs/combate.png)
![Piezas de construcción en madera, piedra y metal, editadas](docs/construccion.png)
![Editando una pared: la grilla de 3×3](docs/construccion_edicion.png)
![Una pared editada antes de ponerla: sale ya con la puerta](docs/construccion_forma.jpg)
![La puerta hecha y la barra de piezas arriba del inventario](docs/construccion_puerta.png)
![Grilla de encastre: la rampa que sube hasta el borde del piso de arriba encaja (azul)](docs/encastre_encaja.png)
![Un piso sin nada que lo sostenga: rojo, con el motivo en la ayuda](docs/encastre_no_encaja.png)
![Parado en la rampa: el piso de adelante va en su borde alto](docs/encastre_piso_rampa.png)
![Personajes](docs/personajes.png)

### Bots

![La sala con bots: completar hasta N jugadores y dificultad](docs/bots_sala.jpg)
![Mirando a un bot (Bot Tero, con francotirador) después de morir](docs/bots_partida.jpg)

### Loot

![Cofres y loot del piso por rareza](docs/loot_vitrina.jpg)
![Cofre en una casa](docs/loot_cofre_casa.jpg)
![Cofre abierto con su loot](docs/loot_cofre_abierto.jpg)

### Autos

![Auto renderizado en Blender](docs/auto_blender.jpg)
![El conductor con las manos en el volante](docs/auto_conductor.jpg)
![Conductor y acompañante](docs/auto_acompanante.jpg)

### Caída, paracaídas y deslizarse

![Caída libre planeando](docs/caida_libre.jpg)
![Paracaídas abierto](docs/paracaidas.jpg)
![Deslizándose](docs/deslizarse.jpg)

### La isla

![Mapa de la isla con los 10 pueblos](docs/mapa_minimapa.png)
![Altoplaza desde el aire](docs/mapa_altoplaza.jpg)
![Calle de Altoplaza a la altura de un jugador](docs/mapa_calle.jpg)
![Puerto Bruma con el faro, la grúa y los muelles](docs/mapa_puerto.jpg)
![Refugio Nevado y el teleférico](docs/mapa_montana.jpg)
![Parque Remolino con la vuelta al mundo y la montaña rusa](docs/mapa_parque.jpg)
