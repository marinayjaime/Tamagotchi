# NIDO — nueva dirección artística, primera propuesta

## Objetivo

La propuesta anterior era correcta a nivel de técnica 3D, pero no alcanzaba el carácter cozy que buscamos: repetición de siluetas, geometría simple y decorado vacío. Esta rama es independiente y no altera los assets previos, ni la rama de Claude, ni el sistema de diálogos.

**Referencia visual a aprobar:** [Brumin en su nido del Bosque de la Bruma](Concepts/Brumin_Mistwood.png). Es una ilustración conceptual 3D, no una captura del videojuego ni un asset 3D final. La aprobación de Jaime es el paso previo a producir modelos, materiales, rigs y animaciones.

### Lo que debe mantenerse

- Brumin: criatura bebé de anatomía orgánica, silueta de semilla, cuerpo bajo, brote con hojas, patitas, ojos de avellana expresivos, pelaje corto verde musgo y vientre crema. Sin orejas largas de conejo genérico.
- Nido: habitación dentro de raíces o tronco, cálida iluminación de tarde, ventana arqueada al bosque, tejidos artesanales, madera orgánica, recuerdos, libros y plantas, alfombra tejida y lámparas cálidas.
- Materiales: madera, lana, cerámica, fibras y hojas. Microdetalle táctil sin aspecto plástico ni ruido de render.
- Paleta: verde musgo, salvia, miel, crema, tierra, albaricoque. Contraste suficiente para lectura y reconocimiento en pantalla pequeña.
- Cámara íntima, legibilidad de la cara y el cuerpo de la criatura. El concepto tiene encuadre más cinematográfico que la futura cámara jugable; probar vistas con margen para interfaz y acciones.

### Producción real posterior a la aprobación

1. Diseñar una ficha con frontal, 3/4, lateral, posterior y emociones. Validar que la silueta funciona sin color.
2. Modelar y retopologizar la criatura en malla 3D de tiempo real. Pelaje mediante textura y geometría ligera donde sea necesario; no intentar replicar pelo individual de cine en iPhone. PBR, texturas optimizadas, LODs cuando proceda y pruebas en dispositivos reales.
3. Preparar rig específico de cada especie, huesos de patas y brote, ojos y parpadeos, control de boca, blendshapes para gestos; no deformar toda la criatura como gelatina. Animación de reposo respiratoria, mirada y parpadeo con intervalos variables, caminar, trotar, giro, sentarse, dormir, beber, comer, baño, juego, caricia, sorpresa, tristeza, malestar, celebración, nacimiento y evolución. Uniones de clips sin saltos ni deslizamiento; validar puntos de contacto, colisiones y transiciones.
4. Modelar la habitación en módulos, con decoración rica sin entorpecer acciones. Ventana con luz según hora, sombras naturales, flores y hojas suaves, reflejos, lámparas, decoración interactiva; movimiento ambiental discreto. Render dinámico, no una PNG de fondo rígida.
5. Conectar los identificadores de animaciones del motor de diálogo con clips reales y fallback Idle; la UI respeta Reduce Motion.
6. Verificar la criatura y entorno juntos a escala real en iPhone antes de diseñar otras especies. Primero un vertical slice de calidad, luego aplicar la misma dirección a los 33 diseños y sus evoluciones. Ocho biomas conforme al catálogo narrativo `DialogueSystem/Sources/NidoDialogue/Resources/worlds.es.json`.
7. Cada criatura debe tener una silueta, anatomía distintiva, expresión facial, materiales y locomoción propios; el linaje comparte ADN visual, no una única malla recoloreada. Cada evolución debe conservar un motivo reconocible y transformar proporciones y rasgos.
8. No integrar automáticamente esta rama ni sustituir los modelos funcionales previos. Los conceptos se usan solo después de aprobarlos y verificar rendimiento/animaciones.

La ilustración marca una intención artística, no una promesa de que el nivel de detalle cinematográfico pueda ejecutarse idéntico en el móvil. La producción requiere optimización y pruebas reales.

## Producción Cozy V2

Esta rama de producción desarrolla la propuesta aprobada como recursos reales para la versión web. Consulta [CLAUDE_INTEGRATION.md](CLAUDE_INTEGRATION.md), el manifiesto y los informes de validación. Solo se debe integrar cuando exista READY.json con estado ready. La referencia conceptual se conserva arriba para comparar el resultado; no confundirla con un render de los recursos definitivos.
