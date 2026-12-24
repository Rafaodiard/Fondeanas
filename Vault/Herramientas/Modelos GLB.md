# Modelos GLB

Volver a [[Inicio]]

Carpeta `public/models/`. Los carga [[assets.js]]; si alguno falla, [[models.js]] usa primitivas.

| Archivo | Qué es | Quién lo usa | Materiales que se tiñen |
|---|---|---|---|
| `personaje.glb` | Héroe con esqueleto y clips; cuerpo `m`, un material, `_PIEZA` por vértice ([[piezas.js]]) | [[rig.js]], [[models.js]], [[aspecto.js]] | por pieza (cada traje) |
| `cuerpos.glb` | Cuerpo `f` y las complexiones `robusto` y `fino` del `m` (solo posiciones y normales); usan el esqueleto y las texturas de `personaje.glb` | [[aspecto.js]] | por pieza |
| `ropa.glb` | Prendas con piel: nodos `ropa_<prenda>` y sus variantes `_f`, `_robusto`, `_fino`, con una hoja de texturas para todas | [[aspecto.js]] | `A`, `B`, `C`, `Metal` por pieza |
| `animaciones_armas.glb` | Solo esqueleto + clips de recarga y bombeo | se suman a los clips de `personaje` en [[assets.js]] | |
| `armas.glb` | Seis armas + pico (nodo por arma, piezas móviles como nodos propios) | [[models.js]], [[rig.js]] | `Rareza` |
| `armas_nuevas.glb` | Escopeta táctica, revólver y rifle de ráfaga (2026-12-23), con sus piezas y los clips que las mueven | se suma a `armas` en [[assets.js]] | `Rareza` |
| `animaciones_revolver.glb` | Solo esqueleto + `RecargaRevolver` | se suma a los clips de `personaje` en [[assets.js]] | |
| `bus.glb` | Bus volador: nodos `Carroceria`, `Helice_D`, `Helice_I` bajo `Bus` | [[models.js]] | (ninguno; `Baliza` y `Destello` destellan) |
| `auto.glb` | Auto: nodos `Carroceria`, `Rueda_DI`, `Rueda_DD`, `Rueda_TI`, `Rueda_TD` (pivote en el buje) y `Volante` (inclinado, gira sobre su Z) bajo `Auto` | [[models.js]] (`createAuto`), [[manejar.js]] | `Pintura` (color de cada auto) |
| `animaciones_caida.glb` | Solo esqueleto + clips de caída libre, paracaídas, aterrizaje y deslizarse | se suman a los clips de `personaje` en [[assets.js]] | |
| `animaciones_movimiento.glb` | Solo esqueleto + clips de quieto con arma, agachado, trepar, nadar, derribado, levantar, correr con cada arma y gestos sueltos | se suman a los clips de `personaje` en [[assets.js]] | |
| `animaciones_acciones.glb` | Solo esqueleto + golpes de pico, eliminado, planos, sacar armas, curas, lanzar, cofre, agarrar, victoria, poses y saludo | se suman a los clips de `personaje` en [[assets.js]] | |
| `animaciones_bailes.glb` | Solo esqueleto + los 10 bailes de la tienda (`Palmas`, `Robot`, `Cumbia`, `Twist`, `Disco`, `Ola`, `Rockero`, `Malambo`, `Trompo`, `Campeon`) | se suman a los clips de `personaje` en [[assets.js]]; ver [[Bailes]] | |
| `paracaidas.glb` | Paracaídas (vela con formas `Plegado`, `FrenoL`, `FrenoR` y vacíos `Freno_L/R` para las cuerdas de los frenos) | [[models.js]], [[rig.js]] | `Tela` |
| `objetos.glb` | Objetos del piso: un nodo `objetos_<nombre>` por objeto (vendas, botiquín, frasco, bidón, `municion_<tipo>` ×5, `material_<material>` ×3) | [[loot.js]] | `Tinte` (franja de la munición y banda del cohete) |
| `granadas.glb` | Granada y granada de impulso: `objetos_granada`, `objetos_impulso` (2026-12-23) | se suma a `objetos` en [[assets.js]] | |
| `suministro.glb` | Caja de suministros (`suministro_caja`, `suministro_tapa` con pivote en la bisagra) y su globo (`globo`) | [[suministros.js]] | `BrilloCofre` |
| `casa.glb` | Casa (vieja) | nadie: ya no se carga, las casas del mapa salen de [[planos.js]] | |
| `cofre.glb` | Cofre: `cofre_cuerpo` y `cofre_tapa` (pivote en la bisagra, abre girando sobre X) | [[loot.js]] | `BrilloCofre` (se clona para apagarlo por cofre) |
| `accesorios.glb` | Sombreros, cascos, lentes, equipo de cada traje y mochilas rígidas (`acc_*`), con color por vértice | [[aspecto.js]] | todos (cada skin pinta las ranuras) |
| `skins.glb` | Accesorios de las skins: `acc_*` (colas, capa y alas de dragón) y `pico_*` | [[aspecto.js]] | todos (cada skin pinta `A`, `B`, `C`, `D`, `Ojo`, `Luz`, `Metal`, `Vidrio`) |
| `cabezas.glb` | Las 18 cabezas enteras de las skins: `acc_cab_<nombre>`, con color por vértice (`COLOR_0`) y sin texturas (2026-12-24) | [[aspecto.js]] | todos, igual que `skins.glb`, más `Pinta` |

Los árboles y las rocas ya no son GLB: los arma [[vegetacion.js]] (2026-12-23).

## De dónde salen

- `personaje.glb`, `cuerpos.glb` y `ropa.glb`: `heroe_armar.sh` → [[Pipeline del héroe]] (conserva los clips que tenga el `personaje.glb` del juego).
- `armas.glb` y `animaciones_armas.glb`: `armas_export.py` → [[Pipeline de armas]].
- `armas_nuevas.glb` y `animaciones_revolver.glb`: `armas_nuevas_export.py` → [[Pipeline de armas]].
- `bus.glb`: `bus.py` → [[Pipeline del bus]].
- `auto.glb`: `auto.py` → [[Pipeline del auto]].
- `cofre.glb` y `objetos.glb`: `loot_modelos.py` + `loot_export.py` → [[Pipeline del loot]].
- `granadas.glb` y `suministro.glb`: `granadas_modelos.py` + `granadas_export.py` → [[Pipeline del loot]].
- `animaciones_caida.glb`: `heroe_caida.py` (`exportar_caida`) → [[Pipeline del héroe]].
- `animaciones_movimiento.glb` y `animaciones_acciones.glb`: `heroe_movimiento.py` y `heroe_acciones.py` → [[Pipeline del héroe]].
- `animaciones_bailes.glb`: `heroe_bailes.py` (`exportar_bailes`) → [[Pipeline del héroe]].
- `accesorios.glb`: `accesorios_base.py` + `accesorios.py`, `accesorios_equipo.py`, `accesorios_mochilas.py` (`accesorios_export.py`) → [[Pipeline de skins]].
- `skins.glb`: `skins_base.py` + `skins.py` (`skins_export.py`) → [[Pipeline de skins]].
- `cabezas.glb`: `cabezas_base.py` + `cabezas.py` (`cabezas_export.py`) → [[Pipeline de skins]].
- `paracaidas.glb`: `paracaidas.py` (`hacer_paracaidas`, `exportar_paracaidas`) → [[Pipeline del héroe]].
- `planeador.glb` se borró el 2026-11-25: lo reemplazó el paracaídas. Si `paracaidas.glb` no carga, [[models.js]] arma un planeador con primitivas.
- Casa, árboles y roca: no hay script en el repo que los genere; están solo los GLB.

## Convenciones (según los comentarios de los scripts)

- Arma: origen en el centro del puño derecho, cañón +Y, arriba +Z en Blender (en glTF queda cañón -Z, arriba +Y). Coincide con el hueso `Arma.R` del héroe.
- Piezas móviles de cada arma como nodos `<arma>_<pieza>` (cargador, cerrojo, bomba, corredera, cohete, cartucho, bala) y vacíos de referencia `<arma>_boca`, `<arma>_mira`, `<arma>_apoyo`.
