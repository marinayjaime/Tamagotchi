# Pruebas en navegador

Necesitan Node y Playwright con Chromium. Simulan un iPhone por tamaño y tacto, pero **no son Safari**.

    node scripts/navegador/servidor.js &          # puerto 8123
    node scripts/navegador/recorrido.js           # juego completo de principio a fin
    node scripts/navegador/condiciones.js [caso]  # corrupta, pestanas, sinconexion, caida, quieto, sinalmacen, hogares
    node scripts/navegador/clinica.js [parte]     # prevencion, malestar o todo
    node scripts/navegador/costumbres.js          # aprender, actuar sola y escenas
    node scripts/navegador/juegos.js              # Bosque de memoria, premio y récord
    node scripts/navegador/habilidades.js         # práctica, talentos, aviso y guardado
    node scripts/navegador/jardin.js              # Jardín de colores: arrastre, teclado, semilla y récord
    node scripts/navegador/latidos.js             # Latidos de luz: partida a tiempo, teclado y récord
    node scripts/navegador/activos.js <estanque|coro_estanque|a_la_cazuela> [bioma] [ANCHOxALTO] [carpeta] [linaje]   # una partida entera de los juegos con sitio propio
    HORA=21 CIELO=summer:rain:0 node scripts/navegador/salidas.js <forest|beach|market> <historia:capítulo> <carpeta> [ANCHOxALTO] [bioma] [linaje]   # un paseo entero: el capítulo, los sitios sueltos, el puesto, recargar y volver
    node scripts/navegador/aseo.js <bath|teeth> [bioma] [ANCHOxALTO] [carpeta] [linaje] [etapa]   # el baño y los dientes con el dedo, enteros y a medias
    node scripts/navegador/pantalla.js            # app instalada en iPhone: pantalla entera aunque iOS mida de menos
    node scripts/navegador/faenas.js <carpeta> [ANCHOxALTO]   # las faenas del huerto con el dedo y lo que cuestan
    node scripts/navegador/ficha.js <carpeta> [ANCHOxALTO]   # la ficha de su nombre: cómo está, qué sabe y cómo es
    node scripts/navegador/medida.js <carpeta> [ANCHOxALTO]   # «Prueba del móvil» y calidad automática, con ritmos simulados
    HOGAR=n node scripts/navegador/decorar.js <carpeta> [ANCHOxALTO]   [muebles|pintar|paredes]   # el editor de la casa y la subida de nivel; por partes, menos de un minuto cada una
    HOGAR=n CALIDAD=n node scripts/navegador/vecinos.js <carpeta> [ANCHOxALTO]   # una visita entera, paquete, favores y viaje a su casa (tarda 4 o 5 minutos)
    node scripts/navegador/tiempo.js [carpeta] [ANCHOxALTO]   # estaciones, tiempo, huerto, colección de temporada y su ajuste
    node scripts/navegador/hallazgos.js [carpeta] [ANCHOxALTO]   # encontrar algo, el álbum de la colección, completar una serie y los regalos de nivel
    node scripts/navegador/guia.js                # tarjeta «qué hacer ahora» y Camino
    node scripts/navegador/misiones.js            # misiones, medallas y cobro único
    node scripts/navegador/regresiones.js         # fallos ya corregidos
    node scripts/navegador/disposicion.js 390x844 # solapes, textos cortados y zonas táctiles
    node scripts/navegador/caminos.js [hogares]   # todos los tamaños por casa, baño y jardín sin atravesar muebles
    node scripts/navegador/pelicula.js <carpeta> pearlcove 390x844 '0.1;!bath;#Bathe;2;#Happy;.5'   # rueda una escena y saca fotogramas exactos
    node scripts/navegador/sonido.js              # niveles de la música y los efectos
