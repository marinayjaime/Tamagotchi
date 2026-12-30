# Pruebas en navegador

Necesitan Node y Playwright con Chromium. Simulan un iPhone por tamaño y tacto, pero **no son Safari**. Cada una dura menos de dos minutos, acaba en «0 fallos» o los enumera, y deja las fotos en la carpeta que se le diga: hay que mirarlas.

    node scripts/navegador/servidor.js &                             # puerto 8123
    node scripts/navegador/llegada.js <carpeta> [bioma] [ANCHOxALTO] # la presentación entera, tocando la pantalla
    node scripts/navegador/reanudar.js [carpeta]                     # cerrar la app en cada paso de la llegada y volver
    node scripts/navegador/vuelta.js <carpeta> [ANCHOxALTO] [días] [sitios|menus]   # todos los sitios y menús; botones que se pisan, se salen o son pequeños
    node scripts/navegador/antigua.js <partida.json> [carpeta]       # traer una partida de la versión anterior sin tocarla
    node scripts/navegador/heredada.js <partida.json> [carpeta] [ANCHOxALTO]   # una partida guardada con otra versión se abre con esta y deja decorar en toda la casa; hay una en partidas/cuadricula.json
    node scripts/navegador/decorar.js <bioma | partida.json> [carpeta] [ANCHOxALTO] [pieza]   # lleva una pieza a 42 puntos de la casa y mira que se quede ahí; deja un mapa en verde y rojo

Pasar `decorar.js` siempre que cambien el editor, la cámara o el suelo de una casa: con una pieza pequeña, una grande y una de pared.
Pasar `heredada.js` siempre que cambien la casa o el guardado: las demás empiezan una partida nueva y no ven lo que le pasa a quien ya jugaba.

Todas llevan un vigilante (`quietos()` en `lib.js`): falla si un personaje se mueve, aparece o desaparece a la vista, o si habla alguien a quien no se ve.

`lib.js` tiene lo común: abrir, hacer fotos, pasar conversaciones, saltar días. Las pruebas de la versión anterior están en su rama.
