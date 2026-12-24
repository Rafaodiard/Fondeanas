# Trampas de pinchos y trampolines

Volver a [[Inicio]] · código en [[pinchos.js]] · se ponen sobre las piezas de [[Construcción]] · salen en los cofres y el piso ([[items.js]])

Tres objetos que se llevan en la barra y se ponen en una construcción (2026-12-23).

- **Trampa de pinchos** (hasta 4 por lugar): va en un piso, en una pared (de los dos lados) o en un piso visto desde abajo, como techo. Se arma en 0,7 s. Cuando un rival se acerca suena y a los 0,32 s salen los pinchos: 150 de daño al que siga ahí. Vuelve a servir 5 s después. No lastima al que la puso ni a su equipo.
- **Trampolín** (hasta 2 por lugar): va sobre un piso entero. Al pisarlo, cualquiera sale unos 27 m para arriba y en lo más alto se abre el paracaídas. No hay daño por esa caída.
- **Fogata** (hasta 3 por lugar, 2026-12-24): va sobre un piso entero. Cura 2 de vida por segundo, hasta 100, a todos los que estén a menos de 3,6 m, también rivales; no a los derribados. A los 25 s se apaga y el piso queda libre.
- **Dónde van**: en la pieza entera que se mira, propia o ajena, sin huecos de edición y de a una por pieza. Mirando al suelo ponen también un piso, que no gasta material. La vista previa es azul si se puede y si no, dice por qué.
- **Se rompen con su pieza**: romper el piso o la pared la saca. Una pieza con trampa no se puede editar.
- **Bots**: no las juntan ni las ponen.

## Red

- `{ t: 'trampa', slot, key, cara }` sobre una pieza, o `{ t: 'trampa', slot, piso: [i, j, y] }` con piso nuevo. El servidor revisa el objeto, la distancia y la pieza, y avisa a todos `{ t: 'trampa', key, tr }`. `tr` viaja también con la pieza (`structPublic`).
- `{ t: 'trampaSalta', key }`: alguien la activó. El daño lo decide el servidor cuando salen los pinchos.
- `{ t: 'trampaFuera', key }`: se apagó la fogata.
- `{ t: 'rebote', key }`: el que pisa el trampolín salta en el momento y avisa; el servidor revisa que esté al lado y le perdona la velocidad y la caída.

Pruebas: `node tools/pinchos/pruebas.mjs` (reglas y servidor) y `node tools/pinchos/navegador.mjs`. El salto con los controles contra trampas prendidos: `node tools/pinchos/juego.mjs`. Para tenerlas al empezar: `SF_ARMAS=9` (con un arma) o `10` (con la fogata, sin armas).
