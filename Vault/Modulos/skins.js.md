# skins.js

Volver a [[Inicio]] · sistema: [[Cuentas, tienda y skins (sistema)]]

Archivo: `public/js/skins.js` (2026-11-26). Catálogo de skins, compartido entre el cliente y el servidor (sin dependencias salvo [[items.js]] para las rarezas).

- `SKINS`: las 84 skins. Cada una: `id`, `nombre`, `tipo` (`personaje`, `mochila`, `pico`, `planeador`, `envoltorio`), `rareza` (0 a 4), `desc`, y según el tipo:
  - traje: `tag` (`humano`, `monstruo`, `animal`, `robot`), `look` (colores por zona del héroe: `chaleco`, `pantalon`, `camisa`, `bufanda`, `cuero`, `piel`, `metal`; `patron`, `brillo`, `acabado` con `en: [zonas | 'acc']`; `acc`: accesorios de `accesorios.glb`, `skins.glb` o, si empiezan con `cab_`, cabezas enteras de `cabezas.glb` (sus colores los escribe `cabezas_export.py`), incluido el equipo propio de cada traje (`pecho_*`, `cad_*`, `espalda_*`, `hombro_*`...), con el color de cada material) e `incluye` (mochila que viene con el traje).
  - mochila: `modelo` (nodo `acc_<modelo>` de `accesorios.glb`; la capa y las alas de dragón, de `skins.glb`) y `colores`.
  - pico: `modelo` (nodo `pico_*`) o, sin modelo, el pico de `armas.glb` con otro acabado.
  - planeador: `tela` (`Tela`, `TelaClara`), `patron`, `brillo`.
  - envoltorio: `patron`, `brillo`, `acabado`.
- `SKIN` (por id), `RAREZAS` (= `RARITIES`), `TIPOS`, `ORDEN_TIPOS`, `PRECIOS` (por tipo y rareza), `precio(s)`, `vendible(s)`, `GRATIS`, `EQUIPO_INICIAL`, `OPCIONALES` (mochila y envoltorio pueden ir vacíos), `equipoValido(eq, tiene)`.

Lo interpreta [[aspecto.js]]; las reglas de la tienda están en [[tienda.js]].

## Cuerpo y ropa de los trajes (2026-12-23)

Además de los colores, `look` lleva: `cuerpo` (`'f'`), `complexion` (`'robusto'`, `'fino'`), `peinado` (ver `PEINADOS` en [[piezas.js]]; `null` = rapado), `barba`, `panuelo`, `mangas` y `manga`, `ocultar` (piezas o conjuntos) y `ropa` (prendas de `ropa.glb` con sus colores `A`, `B`, `C`, `Metal`). Los ids, nombres, rarezas y precios no cambiaron.

| Prenda | Trajes |
|---|---|
| `buzo` (con la capucha caída) | oso, rana, zorro |
| `campera` | explorador, punk, bombero, dj, lobo, gallo |
| `tapado` | vaquero, vampiro, calavera, pinguino |
| `tunica` | vikingo, mago, ninja, rey, calabaza |
| `recto` | lenador, chef, gato, tele |
| `armadura` | astronauta, caballero, robot, mecha |
| `capucha` (puesta) | ninja |

## Bailes (2026-11-28)

- Tipo `baile` (`TIPOS.baile`, último en `ORDEN_TIPOS`), con `clip` (nombre del clip en el personaje), `bpm` (tempo de su música) y `foto` (de 0 a 1: el cuadro del baile para la foto de la tienda). 11 bailes; el gratis es `paso_basico` (clip `Baile`). `PRECIOS.baile`: 150, 300, 500, 800, 1200. Ver [[Bailes]].
- `RANURAS_BAILE` (6) y `EQUIPO_INICIAL.bailes` (congelado: el Paso Básico en el primer lugar y el resto `null`).
- `equipoValido` limpia la ruleta lugar por lugar (solo bailes tuyos, sin repetir, 6 lugares); un equipo de antes de los bailes recibe la inicial.
- `clipBaile(id)`: el clip de un baile (`true` = `Baile`). `puesta(equipo, s)`: si una skin está puesta (para los bailes, si está en la ruleta). `baileValido(equipo, b)`: lo que el servidor deja pasar en `state` (ver [[Protocolo de red]]).
