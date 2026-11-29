# Bailes

Volver a [[Inicio]] · pedido y decisiones en [[Bailes en la tienda]] · código: [[skins.js]], [[tienda.js]], [[cuentas.js]], [[menu.js]], [[vitrina.js]], [[musica.js]], [[ruletaBailes.js]], [[rig.js]], [[main.js]], [[server.js]], [[bots.js]]

Desde 2026-11-28. Los bailes son un tipo más de skin (`baile`): se compran con pavos en la tienda o salen de cajas, se ponen en una **ruleta de 6 lugares** en el casillero y en la partida se bailan con **B**. Cada uno tiene su animación y su propia música, al mismo tempo. Los demás jugadores ven el baile y escuchan la música si están cerca.

## Los 11 bailes

| Baile | id | Rareza | Precio | Clip | Tempo | Cómo es |
|---|---|---|---|---|---|---|
| Paso Básico | `paso_basico` | Común | gratis | `Baile` | 96 | paso al costado, rebote y brazos arriba (el baile de antes) |
| Palmas Arriba | `palmas` | Común | 150 | `Palmas` | 120 | paso y cierre con palmas adelante y arriba |
| Modo Robot | `modo_robot` | Poco común | 300 | `Robot` | 120 | poses secas sostenidas |
| Cumbia del Muelle | `cumbia` | Poco común | 300 | `Cumbia` | 90 | un pie atrás y el otro, con la cadera |
| Twist de Feria | `twist` | Poco común | 300 | `Twist` | 131 | cadera para un lado, hombros para el otro |
| Fiebre Disco | `disco` | Rara | 500 | `Disco` | 120 | señalar arriba a la derecha y abajo a la izquierda |
| La Ola | `ola` | Rara | 500 | `Ola` | 120 | una onda que pasa de una mano a la otra |
| Guitarra Invisible | `rockero` | Épica | 800 | `Rockero` | 144 | cabeceo, rasguido y cuernos al final |
| Malambo | `malambo` | Épica | 800 | `Malambo` | 120 | zapateo criollo |
| Trompo | `trompo` | Legendaria | 1200 | `Trompo` | 120 | una vuelta entera en una pierna |
| Campeón | `campeon` | Legendaria | 1200 | `Campeon` | 120 | saltos, bíceps y el dedo al cielo |

Precios por rareza: 150, 300, 500, 800 y 1200 (`PRECIOS.baile`). Los clips nuevos están en `animaciones_bailes.glb` ([[Pipeline del héroe]], `heroe_bailes.py`); el Paso Básico usa el `Baile` que ya tenía `personaje.glb`. Cada vuelta del baile dura 4 u 8 tiempos de su tema, así la música y el baile no se corren.

## Tienda y cajas

- En la tienda diaria uno de los 6 del día es siempre un baile ([[tienda.js]] `rotacion`).
- **Caja Fiesta** (350 pavos): solo bailes, 40 / 32 / 18 / 8 / 2 % por rareza.
- Se venden como cualquier skin (40 %). Vender uno lo saca de la ruleta. El Paso Básico no se vende.

## La ruleta (casillero)

- `equipo.bailes`: 6 lugares, cada uno el id de un baile tuyo o `null`. Una cuenta nueva tiene el Paso Básico en el primero (`EQUIPO_INICIAL.bailes`).
- En el casillero, pestaña Bailes, arriba de las tarjetas está la ruleta: tocás un lugar para elegirlo (y ✕ lo vacía) y después *Poner en la ruleta* en un baile lo pone ahí. Sin lugar elegido va al primero libre. Si el baile ya estaba en otro lugar, se cambian.
- Al probar un baile en la vitrina, el personaje lo baila con su música ([[vitrina.js]]). La foto de la tarjeta es un cuadro del baile (`foto` en el catálogo, de 0 a 1).
- El servidor valida todo: solo bailes que tenés, sin repetir, lugares del 0 al 5 ([[cuentas.js]] `equiparBaile`, [[skins.js]] `equipoValido`).

## En la partida

- **Mantener B** (más de 0,22 s) abre la ruleta en el medio de la pantalla con las fotos de tus 6 bailes; el mouse apunta al lugar (la cámara queda quieta) y al **soltar B** se baila. También se puede elegir con un **clic**. Un lugar vacío no hace nada.
- **Un toque corto de B** repite el último baile (o el primero de la ruleta). **B mientras bailás** lo corta. Caminar, saltar, tirar o subir a un auto también lo cortan.
- La tecla se cambia en Configuración (acción *Bailar (mantener para elegir en la ruleta)*).
- El baile arranca desde el principio y su música arranca a la vez ([[musica.js]]). Se escucha tu baile, o si no bailás, el de quien baile más cerca (hasta 30 m, más bajo cuanto más lejos). También mirando a otro después de morir. Opción *Música de los bailes* en Sonido (70 % de fábrica).

## Red

`state` lleva `b`: el id del baile o `false` ([[Protocolo de red]]). El servidor solo deja pasar un baile que esté en la ruleta de ese jugador (o el Paso Básico); `true`, de los clientes viejos, llega como el Paso Básico ([[skins.js]] `baileValido`). Los invitados (sin cuenta) solo tienen el Paso Básico.

Los **bots** salen con una ruleta de 6 bailes al azar y, cuando eliminan a alguien, a veces festejan bailando uno de los suyos de 2 a 4 segundos ([[bots.js]]).

## Pruebas

- `node tools/bailes/pruebas.mjs`: catálogo, clips del GLB y sus duraciones contra el tempo, temas de música, la ruleta de la cuenta (lugares, cambiar, vaciar, vender, basura guardada), tienda y Caja Fiesta, y el servidor de verdad (equipar por la API, el baile le llega al otro, uno ajeno no pasa, invitados, bots con ruleta).
- `node tools/bailes/pruebas_navegador.mjs`: el juego en Chromium con una cuenta: abrir la ruleta con B, fotos, elegir con el mouse y con clic, toque corto, cortar, caminar, lugar vacío, cámara quieta, animación de cada clip, música propia y la del otro (cerca sí, lejos no) y lo que llega por red. `CAPTURAS=carpeta` guarda la ruleta abierta.
- `node tools/skins/pruebas.mjs`: en [[skins.html]] la fila de bailes, cada personaje bailando su clip.
- `node tools/bots/partida.mjs`: además revisa que los bots solo bailen bailes de su ruleta.
