# Puertas

Volver a [[Inicio]] · código en [[puertas.js]] · las paredes donde van en [[planos.js]] y [[Construcción]]

Las 177 puertas de la isla (vanos de hasta 1,9 m) y las de las paredes construidas se abren y se cierran (2026-12-23).

- **Usarlas**: un toque de E a menos de 2,4 m, mirándola. Cartel "Abrir puerta" o "Cerrar puerta". Un arma o un cofre al lado gana si está más cerca. Los derribados también pueden.
- **Corriendo**: contra una cerrada, de frente, se abre sola a 1,15 m, con un ruido más fuerte.
- **Para qué lado**: el contrario al del que la abre. Arrancan cerradas en cada partida.
- **Cerrada** frena a los jugadores, los autos, las balas, las granadas, las explosiones, la vista de los bots y la cámara, y apaga los sonidos del otro lado. **Abierta** solo frena las balas que le pegan a la hoja: así nadie se engancha al pasar.
- **Se rompe con su pared**: un tiro a la hoja daña esa pared ([[Estructuras rompibles]]). Un auto rápido la rompe igual que a la pared.
- **Construidas**: la hoja aparece al editar la pared con hueco de puerta y la puede abrir cualquiera. Editar otra parte de la misma pared no la cierra.
- **Bots**: para sus rutas las puertas están siempre abiertas, y al llegar a una cerrada la abren.

## Red

`{ t: 'puerta', id, a, c }`: `id` es el número de la puerta o la clave de la construcción; `a` 0 cerrada, 1 abierta hacia adentro, -1 hacia afuera; `c` 1 si fue corriendo. El que la usa la ve moverse en el momento. El servidor revisa que esté a mano, que no la mueva más de 5 veces por segundo, y avisa a todos con `por`; si no la acepta, le manda a ese jugador cómo quedó. Las abiertas van en `puertas` al entrar a una partida empezada.

Pruebas: `node tools/puertas/pruebas.mjs` (todas las puertas de la isla, en los dos sentidos, y el servidor) y `node tools/puertas/navegador.mjs`.
