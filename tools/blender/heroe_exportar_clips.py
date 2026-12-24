# Lo corre heroe_exportar_clips.sh: graba los clips pedidos y los deja en TALLER/salida/nuevos.glb.
CUAL, NOMBRES = ARGS[0], ARGS[1:]
cargar('heroe_movimiento.py')
if CUAL == 'acciones':
    cargar('heroe_acciones.py')
    TABLA = CLIPS_ACCIONES
else:
    TABLA = {**CLIPS_REEMPLAZO, **CLIPS_MOV}
for n in NOMBRES:
    if n in CICLOS:
        print('   metros por vuelta', n, round(ciclo(n).metros, 3))
print(exportar_movimiento(SALIDA + '/nuevos.glb', TABLA, NOMBRES))
