# Integración para Claude Code

## Prioridad y límites

Integrar solo `DialogueSystem/` desde la rama `dialogue/nido-living-dialogue` en la rama activa de Claude cuando sea seguro. No reemplazar GameCore ni el renderizador actual, no borrar progreso, no generar diálogos vía API. El motor de diálogo observa GameCore, pero no cambia ningún valor del juego, recompensa, necesidad, evolución ni inventario. La app muestra acciones sugeridas solo cuando están habilitadas; el jugador confirma antes del comando.

1. Añadir el paquete Swift local `DialogueSystem`, producto `NidoDialogue`, al target App/Nido. Revisar el generador del proyecto Xcode si existe (no editar a mano un proyecto generado).
2. Ejecutar `python3 DialogueSystem/Tools/validate.py` y `swift test --package-path DialogueSystem`. Compilar y ejecutar en simulador iOS. Los XCTest no se han ejecutado en el entorno original.
3. Copiar/adaptar los ejemplos de `Integration/` al target de app. Usar `GameCoreDialogueBridge.context` con `GameSession`, `snapshot`, diario/catálogo reales, acciones que la UI realmente permite, nombre localizado de alimentos y mundo activo verificado. Solo español en esta entrega.
4. Crear un controlador de presentación en main actor. Una burbuja a la vez. Instanciar `DialogueEngine` una vez y cargar el `DialogueState` correspondiente al pet.id. Guardar únicamente `proposal.nextState` cuando la burbuja realmente se muestra. Si la escritura falla, conservar en memoria, registrar error y reintentar guardado. No sobrescribir una partida corrupta. Incluir el archivo de diálogo y onboarding en backup/export/import y archivado de partidas; nunca reutilizarlo para otro petID.
5. Conectar los eventos devueltos por `GameSession.perform` con el UUID original del comando. Ordenar reacciones devueltas por prioridad y mostrar como máximo una por acción. Hitos ya existentes usan los IDs de `pendingMoments`; si hubo catch-up por ausencia, usar el informe y evitar recrear cientos de reacciones viejas. No inventar IDs/claves de memoria ni convertir eventos históricos en reacciones actuales.
6. Disparadores: `.greeting` al abrir después de conciliación, `.tap` al tocar la criatura, `.spontaneous` cada 30–60 s únicamente en pantalla visible, `.choice(id)` si se toca una elección mostrada. El motor aplica sus cooldowns; no rellenar silencio con otra frase. No hablar si hay pausa, refugio o sueño (salvo transición al sueño); prioridad absoluta a necesidad crítica. Mantener opciones visibles hasta 5 min, no forzar pausa de juego. Cumplir Reduce Motion, VoiceOver y tamaño de letra dinámico.
7. Vincular `utterance.animation` al conjunto de animaciones realmente disponible, con fallback Idle. Si `nonverbal` mostrar gesto, onomatopeya y/o sonido suave, no voz adulta ni habla del huevo. Los diálogos son texto, no grabaciones de voz. No serializar corpus completo en el bundle.
8. Tras el prototipo visual, comprobar retención a largo plazo y exposición de contenidos por edad y personalidad. Monitorizar variedad localmente, sin enviar notas o nombres a terceros.

## Creación y mundo narrativo

Antes de presentar CreateEgg, usar `NarrativeWorld` y `NarrativeOnboarding`. La secuencia es:

- Narrador: «Una luz entre las hojas», «El comienzo de una vida», «Donde echar raíces» (tres pantallas con voz textual, transición suave, posibilidad de volver/omitir leyendo).
- Elección de bioma: Bosque de la Bruma, Pradera del Rocío, Cala de Nácar, Valle de las Luciérnagas, Islas de Algodón, Arboleda de Ámbar, Cumbres de los Faroles, Oasis de Cristal.
- Elección del linaje brumal/nacar/lucero, independiente del bioma. No limitar criatura o penalizar preferencias por mundo.
- Nombre, cuidador opcional, pronombres/configuración de cuidado y descanso de GameCore.
- Revisión, aceptar; persistir `.creationPending` antes de enviar el comando real `.createEgg`. Avanzar a `.complete` solo al confirmar la creación real y ligar los datos al UUID de la criatura. Si falla, volver a revisión sin perder elecciones; recuperación conservadora tras cierre inesperado.
- Incubación real: huevo reacciona al calor sin hablar. Al eclosionar, criatura neonatal emite sonidos; vocabulario madura gradualmente. No hay narración automática de acontecimientos posteriores aún no ocurridos.
- En cada transición de edad, si el bioma está efectivamente activo, el motor propone una intervención especial de capítulo, una vez por criatura y etapa; además hay diálogos cotidianos exclusivos del mundo. En ausencia de bioma activo, usar la variante genérica.
- El renderizador aún debe implementar los biomas (recursos, iluminación día/noche, clima, animación ambiente, decoración, puntos interactivos). Usar el catálogo como contrato de identidad y entregar progresivamente. Los datos no afirman que haya un tiempo atmosférico activo: solo pasan hechos verificados como `weather:rain` y `season:autumn` desde el sistema que ya funcione. No aplicar penalizaciones ni bonificaciones económicas de bioma sin aprobación del diseñador del juego.
- Guardar perfil de mundo ligado al gameID/petID junto a la partida. No usar la elección de bioma del tutorial para activar diálogos si el mapa aún no se ha implementado. El nombre del bioma elegido permanece disponible para futuras versiones.
- Si se añade cambio de bioma posteriormente, validar acciones y registrar fecha y lugar real, no inventar visitas. Esta versión implementa solamente el hogar de inicio, no mudanzas ni exploración desbloqueable.

## Progresión narrativa

Huevo: gestos y sonidos. Recién nacido: onomatopeyas (sin habla adulta). Bebé: palabras cortas. Infancia: frases sencillas, preguntas y cuentos breves. Juvenil: acertijos, más curiosidad, descubrimientos. Adolescencia: voz más informal, expresión de intereses. Adulto joven: proyectos e ideas; adulto: reflexión y recuerdos; veterano: perspectiva y memoria. La criatura habla según necesidad, personalidad y acontecimientos, no según un calendario fijo. El carácter usa los 14 arquetipos reales de GameCore.

No usar frases de culpa por ausencia, amenazas, compra compulsiva ni dependencia afectiva. El usuario decide si quiere más historias, juegos o calma. Actividades de jardín, exploración, estudio, trabajo y artesanía aparecen solamente si la UI las habilita realmente.

## Aceptación

- Simular cada edad, las 10 necesidades, las 14 personalidades y los estados de sueño/refugio/pausa; jamás emitir diálogos imposibles por edad o falsas memorias.
- Probar 100 sesiones con cierres, reinicios, IDs duplicados, cambios de reloj, nombres vacíos, modo offline y restauración.
- Probar las ocho rutas de onboarding, vuelta atrás, rechazo de IDs desconocidos, confirmación fallida y recuperación; impedir duplicar huevos o perder bioma.
- Probar 12 cuentos, sus dos finales, respuesta de cada adivinanza, caducidad de botones y prioridad de necesidades críticas. Revisar lenguaje de niño/adulto y evitar repetir burbujas.
- Capturar pantalla de prólogo, elección de bioma, nacimiento, recuerdo real, aniversario, sugerencia y conversación. Verificar con Jaime antes de integrar la nueva dirección artística.
