# Biblia visual — NIDO / Kawaii 3D

## Universo

Pequeños seres del valle, con ojos expresivos, anatomía fantástica legible, cuerpos redondeados de tacto cerámico/vinilo mate y siluetas tiernas. El carácter debe transmitirse por postura, mirada, movimiento y proporción; no por carteles sobre la cabeza. No copiar personajes ni estética identificativa concreta de una propiedad intelectual externa.

### Materiales y escala

- Piel mate suave con brillo controlado, parches de color marfil, iris oscuros con brillo de ojo húmedo y detalles en relieve.
- Materiales PBR sin texturas externas. Madera clara, tejidos mate, cerámica y elementos vegetales; luz cálida interior, luz suave de cielo en exterior.
- Base del personaje en el suelo y tamaños de etapa preservados por su raíz. En las láminas de catálogo se normaliza el encuadre para que las distintas etapas se puedan comparar visualmente; no aplicar esa normalización dentro del juego.
- Ejes de los GLB: X derecha, Y arriba, +Z frente de la criatura. Blender usa Z vertical y cara hacia -Y; el exportador convierte al sistema glTF.
- No aplicar una escala adicional completa al cambiar de etapa sin revisar el tamaño incluido en el modelo; puede multiplicarse dos veces.
- Los cambios de genotipo pueden mutar los materiales cuyos nombres terminan en Skin, Accent, Detail, Marking y Soft. Para cambios de tamaño, utilizar escala moderada de raíz; evitar modificar ojos/manos independientemente sin revisar articulaciones. Validar genética con las funciones existentes del GameCore.
- Mallas/articulaciones comparten nombres de nodos y sockets; accesorios deben engancharse a ellos, no a coordenadas absolutas.

## Linajes y catálogo

**Brumal / bosque**: verdes salvia, miel y corteza; orejas hoja/pluma o pequeños penachos, patas, cola hoja o suave pompón. Brumin → Hojuelo/Musguito → Zarzal/Helechin/Cortezo → Brumel/Raizel/Topazu/Orelia.

**Nácar / agua**: azul rocío, perla, coral y lavanda; aletas, crestas, colas en abanico o cinta, detalles nacarados. Nacarin → Burbujel/Perlina → Marejin/Espumela/Lagunel → Nacaro/Ondel/Lluviaz/Coralin.

**Lucero / cielo**: pervinca, violeta, azul noche y acentos cálidos; antenas luminosas, alas, estela de cometa o cola curva. Lucin → Chispin/Velin → Brisel/Cometin/Nocturel → Nubel/Alisca/Sidera/Luminza.

**Especiales**: Aurorel (melocotón y menta luminosos), Umbrio (azul tinta y cian), Floran (rosa floral y salvia). Son formas descubribles, no una jerarquía de valor. Las flechas muestran familias/etapas, no requisitos individuales completos: los predecesores exactos vienen del campo `from` y las reglas de evolución de GameCore.

## Movimiento y lenguaje emocional

La raíz articulada se separa de cuerpo, cabeza, brazos (patas/aletas/alas), pies, ojos, orejas, boca y cola. El peso se transmite por inclinación, elevación del cuerpo, anticipación de salto, contrapeso de brazos y seguimiento retrasado de cola/orejas. Las emociones se expresan con la combinación de ojos, apertura de boca, postura y gesto.

| Clip | Intención | Reproducción |
|---|---|---|
| Idle | respiración, leve balanceo, parpadeo | continuo |
| Walk / Run | paso alterno, brazos en contrafase | continuo, desplazamiento XZ a cargo del juego |
| Happy | alegría, gesto abierto | una vez |
| Sad | cabeza baja, orejas caídas | una vez o sostener pose con transición |
| Sleep | respiración lenta y ojos cerrados | continuo |
| Eat / Drink | inclinación al plato/recipiente, masticación | continuo durante acción |
| Pet | ojos que se cierran y gesto afectivo | una vez |
| Sick | postura cansada y pequeños movimientos | continuo |
| Wave | saludo | una vez |
| Jump | anticipación, salto y amortiguación | una vez |
| Dance | pasos y alas/brazos | continuo |
| Bathe | gesto de lavado | continuo durante acción |
| Curious | inclina la cabeza y mira | una vez |
| Evolve | giro y elevación (presentación) | una vez, cambio de modelo por el motor |
| Wake | abre ojos, estiramiento | una vez |
| Blink | parpadeo aislado | una vez, solo si no sobreescribe otra acción |
| Reject | ligera negativa | una vez |

Combinar con cross-fades de 150–250 ms, nunca activar dos clips de cuerpo completos a la vez. No usar la animación como fuente de verdad: las acciones de cuidado se registran en la lógica existente y las animaciones solo representan eventos. Añadir antelación a emoción y resolver hacia Idle/Sleep; usar temporizador independiente para parpadeo si es necesario. Los clips están muestreados, no tienen root-motion de desplazamiento horizontal; el motor mueve la entidad por una ruta con colisiones y mantiene los pies a nivel de suelo.

## Escenarios

**Casa:** refugio de madera, papel de pared salvia, cama acolchada, biblioteca, mesa, juguetes, lámpara, ventana, plantas y alfombra. Nubes de ventana, cortinas, hojas, manta, juguete y agua se mueven con el loop. Añadir interactividad por las anclas, no por una pantalla de menús superpuesta.

**Jardín:** diorama de césped, árboles con copa suave, sendero de piedra, banco, macizos, flores, faroles y fuente. Las copas y plantas oscilan, el agua fluye, las mariposas baten alas y vuelan y el polen flota en un ciclo de doce segundos. Las partículas de la fuente son geometría y se reciclan dentro de un ciclo, no un motor físico de partículas.

## Cámara visual

En casa: vista isométrica suave, con posibilidad de acercamiento sobre la criatura. Evitar que el escenario haga diminuto al personaje: encuadre de cuidado en primer plano y vista amplia contratada al editar habitación. Cámara de jardín con ligera diagonal y profundidad, desplazamiento suave. Mantener el personaje visible en las rutinas principales. La cámara y las luces de los renders son de revisión; configurar las del juego en su runtime.

## Backlog de producción visual

Estos modelos son la base procedimental original, no un acabado cinematográfico definitivo. Priorizar en el siguiente pase: transiciones entre clips en el iPhone, peso y contactos con objetos, deformations y salientes de anatomía revisadas de perfil; perfeccionar poses por criatura, normalizar shaders y material response, LODs para ver varias mascotas, decoración configurable, más habitaciones/zona, elementos de clima nocturno y eventos de evolución. No añadir funcionalidades que no estén integradas.
