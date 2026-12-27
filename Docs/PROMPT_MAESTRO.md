# PROMPT MAESTRO PARA CLAUDE CODE
## NIDO — Simulador de vida de una mascota virtual para iPhone

> Instrucción para Claude Code: este documento es la especificación de producto, diseño, simulación, arquitectura y criterios de aceptación. No es una petición de ideas ni una maqueta. Construye el videojuego progresivamente en un proyecto iOS real. Lee TODO el documento antes de modificar archivos. Las cifras son objetivos iniciales ajustables mediante configuración; no son reglas trasladadas de otro videojuego. El nombre NIDO es provisional y no se ha verificado su disponibilidad como marca.

---

# 0. Misión

Actúa como un equipo senior de desarrollo de videojuegos móviles: director creativo, game designer de sistemas, programador experto en Swift, desarrollador de juegos 2D/2.5D, diseñador de interacción, animador de personajes, diseñador de economía, QA y especialista en iOS.

Quiero crear una mascota virtual extraordinariamente completa para **mi iPhone**, no una demo. Debe ser un ser digital que nazca, necesite cuidados, crezca físicamente, desarrolle una personalidad única, aprenda, tenga recuerdos, viva aventuras y mantenga una relación emocional conmigo a lo largo de meses o años. Debe sentirse viva cuando entro en cualquier momento del día, y el mundo debe avanzar de manera coherente cuando la aplicación está cerrada.

Toma como inspiración las mecánicas generales del género de mascotas virtuales: incubación, crecimiento, nutrición, higiene, descanso, comunicación, juegos, afinidad, generaciones, genética, escuela, oficios, coleccionismo, decoración, exploración y celebraciones. **No clones un juego comercial existente, su interfaz, personajes, siluetas características, nombres, tablas de evolución, niveles, textos, sprites, música ni sonidos.** Diseña un universo, personajes y activos propios. No uses «Tamagotchi» como nombre o marca del producto. No descargues activos protegidos. No reproduzcas un dispositivo clásico con sus botones o carcasa. Las referencias externas sirven únicamente para estudiar mecánicas de género.

No quiero una aplicación de formularios con una criatura estática. Quiero un videojuego, expresivo, táctil, inmersivo, emocionante, profundo y con una presentación visual premium. Debe ser divertido en sesiones de 30 segundos y ofrecer también actividades de 20 minutos.

## 0.1. Principios no negociables

- Una mascota principal con identidad estable, no un personaje intercambiable ni una colección sin conexión emocional.
- Un nacimiento memorable, crecimiento visible y evolución influida por muchas decisiones.
- El usuario puede elegir un modo tranquilo o exigente. El juego no debe penalizar la vida real en el modo predeterminado.
- Offline-first, sin cuentas, servidores ni suscripciones obligatorios. Sin anuncios, compras con dinero real, cajas de pago, azar de pago ni energía comprable.
- No usar datos de salud reales para evaluar a la persona. Las necesidades son exclusivamente de la criatura ficticia.
- No usar notificaciones culpabilizadoras, falsa urgencia, barreras artificiales para impedir salir ni rachas punitivas.
- Español de España como idioma inicial, inglés alternativo y arquitectura localizable.
- No dejar funcionalidades de mentira: cada control visible debe funcionar, estar claramente bloqueado con su requisito real o quedar fuera hasta que esté implementado.
- No considerar terminado un sistema por dibujar su interfaz. Debe existir lógica, persistencia, feedback, pruebas y recuperación de errores.
- Diferenciar los sistemas vitales del progreso: la mascota puede estar al máximo de nivel y seguir teniendo vida, necesidades y personalidad.
- Todas las reglas de balance deben vivir en configuración versionada, no dispersas por las vistas.

## 0.2. Método de trabajo obligatorio

1. Inspecciona primero el repositorio, AGENTS.md/CLAUDE.md si existen, Xcode, versión de Swift, dispositivos simulados, dependencias, signing y capacidades reales. No borres trabajo existente.
2. Crea README.md, SPEC.md (resumen de este documento), ROADMAP.md, ARCHITECTURE.md, GAME_DESIGN.md, CONTENT_CATALOG.md, ASSET_PIPELINE.md, TEST_PLAN.md, CHANGELOG.md y DECISIONS.md. Crea un CLAUDE.md breve que indique dónde está la especificación y cómo continuar sin perder contexto.
3. Divide todas las funciones en tickets con ID, dependencia, criterios de aceptación y estado: pendiente / en curso / probado / bloqueado. No marques «probado» sin ejecutar la prueba.
4. Si el repositorio está vacío, inicia el proyecto iOS y configura un target principal, tests unitarios y tests de UI. El nombre interno debe ser configurable.
5. Construye primero un vertical slice jugable (huevo → nacimiento → alimentación → juego → dormir → guardar → reabrir → evolución); después amplía por fases.
6. Tras cada fase ejecuta builds y tests disponibles; corrige errores antes de avanzar. Guarda commits pequeños y descriptivos cuando el repositorio permita hacerlo. No publiques ni cambies cuentas, firmas, servicios de terceros o ramas remotas sin autorización.
7. Si falta un activo o capacidad, implementa solo una solución original y funcional o documenta la dependencia y mantenla desactivada. No simules que el trabajo está completo.
8. Evita detenerte cada dos pasos para pedir aprobación. Toma decisiones técnicas reversibles, documenta las relevantes y pregunta solo por decisiones irreversibles o requisitos externos.
9. Al acercarte al límite de contexto, actualiza ROADMAP.md, deja un registro exacto de los últimos cambios y reanuda leyendo esa documentación. No repitas trabajo ni reescribas módulos correctos por estética.
10. No intentes producir todo mediante una sola respuesta de código. Trabaja sobre archivos, ejecuta comandos y deja una aplicación compilable en cada fase. No entregues únicamente un plan.

# 1. Identidad y dirección artística

Nombre provisional: NIDO. Cada criatura se denomina «compañero» en español. Vive en un pequeño valle que se descubre por etapas, con casas, huertos, talleres, bosque, costa y lugares misteriosos. No hay necesidad de copiar el mundo de ninguna marca.

## 1.1. Estilo visual

- Dioramas 2.5D originales: escenarios ilustrados con profundidad, perspectiva coherente, capas de parallax, sombras suaves, materiales reconocibles, iluminación de amanecer/tarde/noche y pequeñas partículas ambientales.
- Personaje protagonista con silueta clara, ojos expresivos, diseño anatómico fantástico propio, proporciones tiernas y detalles distintivos. Debe resultar adorable sin ser una esfera básica con dos ojos ni un emoji gigante.
- Primera dirección creativa: mezcla de ilustración artesanal y animación de videojuego contemporáneo, textura sutil, paleta de crema, verde salvia, azul nocturno, terracota y acentos coral. Cada bioma tendrá identidad propia.
- No recargar la habitación con tarjetas, porcentajes y botones encima del personaje. La mascota ocupa el centro y las funciones están alrededor, discretamente.
- Iluminación dinámica de habitaciones; ventanas muestran el clima y la hora; lámparas que cambian el ambiente real de la escena.
- Cámara que se acerca cuando le acaricio o examino; alejamiento suave al explorar. Gestos de zoom con límites, sin perder al personaje.
- Pantallas de transición bonitas pero rápidas; no usar animaciones bloqueantes en tareas repetitivas.
- La interfaz debe ser propia y optimizada para uso con una sola mano. Respetar safe areas y Dynamic Island.
- No exigir 3D real si perjudica el resultado o compromete el presupuesto de activos. La base será 2.5D animada con SpriteKit; si se crea un prototipo 3D original de alta calidad, evaluarlo aparte sin sustituir el juego funcional.
- Iconos coherentes, legibles, preferiblemente originales para objetos del mundo; SF Symbols para navegación y controles del sistema.
- Nada de recursos de terceros sin licencia comprobable. Mantener inventario de autoría/licencias por archivo.
- No usar imágenes de prueba, fondos monocromos provisionales o cajas sin personalidad en la versión que se declare lista.

## 1.2. Animaciones imprescindibles

Construir un sistema de animaciones basado en estados, capas y prioridades:

idle relajado, idle inquieto, respiración, parpadeos irregulares, mirar a cámara, mirar al dedo, seguir objeto, caminar, trotar, girar, sentarse, levantarse, estirarse, tropezar suavemente, bostezar, temblar de frío, abanicar, esconderse, saludar, bailar, celebrar, curiosear, comer, masticar, beber, relamerse, oler comida, rechazar comida, lavarse, burbujas de baño, secarse, cepillarse, usar el baño, jugar, coger juguete, pintar, leer, estudiar, dormir, cambiar de postura durante el sueño, despertar, soñar, cansarse, enfermar, recuperarse, pedir ayuda, abrazar un peluche, sorprenderse, saltar de alegría, entristecerse, frustrarse, recibir un regalo, abrir correo, escuchar música original si hay derechos, tomar fotos, regar plantas, cocinar, viajar, evolucionar, envejecer y despedirse de forma respetuosa cuando el modo lo permita.

No todas requieren un spritesheet independiente: permitir rig de piezas, animación de huesos o interpolación de transformaciones cuando dé movimiento natural. Crear clips reutilizables con variantes por tamaño y morfología. No deformar al personaje como gelatina al moverlo.

- Configurar transiciones idle ↔ acción ↔ idle; las acciones esenciales no deben superponerse de forma incoherente.
- La lógica de juego decide las acciones; el render no cambia estadísticas por fotograma.
- Sonidos sincronizados opcionales y vibración sutil; controles globales.
- Reducir movimiento si el sistema lo solicita, y alternativa sin flashes.
- Mantener 60 FPS como objetivo práctico en el dispositivo objetivo; 30 FPS adaptativo si el render o batería lo aconsejan. No garantizar métricas sin medirlas.

# 2. Primer acceso, incubación y nacimiento

El primer arranque debe sentirse como un acontecimiento, no como un onboarding corporativo.

1. Vista inicial del valle al amanecer. Selección de una de tres semillas/huevos originales: bosque, agua, cielo. Cada uno tiene un perfil de rasgos y estética inicial, no una clase que sea mejor que las otras.
2. El usuario elige modo de cuidado (sereno, estándar, reto), configuración de sonido y hora de descanso; no pedir permisos innecesarios.
3. Selección del nombre de la criatura (editable posteriormente; 1–24 caracteres, admite Unicode y emoji, normalización segura), nombre opcional del cuidador, pronombres opcionales sin imponer género.
4. La incubación dura, inicialmente, 60–180 segundos de tiempo real; configurable. Mostrar calor, sonido, latidos y pequeñas grietas; sostener o acariciar reconforta al huevo sin exigir completar cada gesto. Permitir omitir animaciones largas, no el registro del nacimiento.
5. El huevo responde al tacto suavemente. Si cierro la aplicación y pasa el tiempo, se produce la eclosión pendiente o se muestra una breve escena al regresar. Nunca se duplica un nacimiento.
6. Cinemática breve: aparecen grietas, luz cálida, primer movimiento, primera mirada, un pequeño sonido propio. Guardar momento exacto y crear fotografía/recuerdo de nacimiento.
7. Tutorial contextual interactivo: primer alimento, primer trago, primera caricia, primer descanso. No enseñar 30 sistemas de golpe.
8. Mostrar un mensaje personalizable de bienvenida, guardar los datos y permitir jugar inmediatamente.

Genera un identificador de criatura, semilla RNG reproducible, genotipo, gustos, capacidades, rasgos latentes y fecha de nacimiento. No revelar de golpe todas las evoluciones o secretos.

# 3. Ciclo vital: edad real, etapas, tamaño y evolución

Separar claramente:
- Edad cronológica: tiempo real desde nacimiento.
- Edad efectiva de desarrollo: progreso bajo reglas del simulador, pausas, sueño y modo de cuidado.
- Nivel general (1–100 y prestigio opcional).
- Experiencia, habilidades, vínculo y forma biológica.

Propuesta inicial de calendario estándar (tiempo acumulado de desarrollo, sujeto a cuidado y mínimos):
- Semilla/huevo: 1–3 minutos.
- Recién nacido: nacimiento a 2 horas. Se mueve poco, gatea o se arrastra; necesidades simplificadas; no puede salir solo.
- Bebé: 2 h–24 h. Descubre juguetes, sonidos, alimentos básicos, aprende a comunicarse.
- Infantil: día 1–3. Camina, explora la casa, puede comenzar aprendizaje básico y huerto.
- Juvenil: día 3–7. Aparecen más habilidades, amistades, escuela, decoración, primeras expediciones.
- Adolescente: día 7–14. Evolución física intermedia, preferencias claras, personalidad visible y especialización.
- Adulto joven: día 14–30. Época de gran autonomía, profesiones, exploración, proyectos y vínculos.
- Adulto maduro: día 30 en adelante. Continúa indefinidamente en modo sereno; en modo reto puede entrar en etapa veterana.
- Veterano: voluntario en sereno/estándar; en reto, después del día 90 efectivo si se elige envejecimiento. Rasgos visuales suaves, experiencia y calma; nuevas actividades de mentoría.
- Legado: opcional. Puede jubilarse en el santuario, enseñar habilidades a una nueva criatura o iniciar otra generación sin perder su historia.

Los tiempos no deben bloquear toda evolución por un descuido pequeño. No hacer que un día sin jugar elimine semanas de avance. Una etapa puede retrasarse por salud crítica, pero con recuperación definida.

## 3.1. Evolución ramificada

La transformación no es simplemente «alcanzar nivel X»:

Calcular un perfil de desarrollo con medias ponderadas de los cuidados recientes, variedad, descanso, salud, habilidades, personalidad, hábitat, genotipo y experiencias clave. Ejemplo de pesos iniciales:
- Cuidados y bienestar 30%.
- Afinidad con el entorno 20%.
- Habilidades y actividades 20%.
- Personalidad y preferencias 15%.
- Genética 10%.
- Experiencias singulares 5%.

Aplicar filtros de elegibilidad por etapa y rasgos; calcular puntuación por cada forma candidata; desempatar con RNG determinista y acotado. Una evolución queda fijada transaccionalmente y no se puede rerollear cerrando la app. Permitir ramificaciones entre etapas y prever formas de amplitud comparable.

No etiquetar una criatura como «fea», «mala» o inferior como castigo. El cuidado activa rasgos y fortalezas distintas. Las formas raras tienen habilidades alternativas, no ventajas absolutas.

La pantalla de evolución:
- Anticipa señales con sutileza: sueño peculiar, cambio de brillo, crecimiento, gestos distintos.
- Reproduce metamorfosis original y revela nueva silueta, color, rasgos, habilidad pasiva y un mensaje del diario.
- Antes y después guardados en álbum.
- Revelar solo una pista de evolución futura, jamás todo el árbol automáticamente.
- Si se cruzan varias etapas durante una ausencia, simular cada transición en orden y resumirlas: no generar tres cinemáticas consecutivas sin control.

## 3.2. Catálogo original de criaturas

Diseñar un catálogo modular, no una lista de nombres sin diseños. Primera versión profunda: 3 linajes iniciales con 3 formas neonatales, 6 formas infantiles, 9 juveniles, 12 adultas base y 3 especiales descubribles = 33 formas de crecimiento sin contar huevos ni veteranos; 3 huevos originales. Objetivo de expansión: 50+ formas con variaciones genéticas. Confirmar que todas cuentan con activos, configuraciones y transiciones alcanzables; no anunciar el objetivo como contenido disponible hasta entregarlo.

Ejemplos de linajes originales (nombres provisionales inventados):
- Linaje brumal: pelaje suave, orejas de hoja y cola discreta; afinidad bosque y tierra.
- Linaje nácar: aletas pequeñas, piel perlada, branquias fantasiosas o cresta ondulada; afinidad agua y costa.
- Linaje lucero: pliegues alares, antenas delicadas y detalles luminosos; afinidad aire y altura.

Ejemplos de formas adultas originales: Brumel, Luminza, Topazú, Raízel, Orelia, Nácaro, Ondel, Lluviaz, Coralín, Nubel, Alisca, Sidera. Diseñar para cada una paleta, silueta, patrón, movimiento, rasgos expresivos, preferencia de hábitat, habilidad, accesorios compatibles y animaciones. Revisar originalidad y nombres antes de publicación.

Cada forma tiene identificador estable, requisitos, variaciones, rasgos dominantes, posibles formas posteriores, límites de escala y sockets para accesorios. El juego debe incluir una enciclopedia con siluetas desconocidas y descubrimientos reales, no spoilers de todo el contenido escondido.

# 4. Motor de simulación vital y tiempo real

Este es el corazón del juego. Implementar un dominio puro en Swift, independiente de SpriteKit, SwiftUI y red. La UI presenta un snapshot; las acciones generan comandos; un motor valida y aplica cambios.

## 4.1. Persistencia temporal

Guardar lastSimulatedAt (fecha absoluta), bornAt, stageStartedAt, últimos eventos, secuencia de events, estado actual, semilla RNG y configuración activa. No depender de timers del sistema para que la criatura exista.

- Al abrir o volver a foreground: ejecutar reconcile(to: now).
- Al ejecutar una acción: reconciliar primero y aplicar después.
- En foreground: actualizar presentación con intervalos razonables (segundos para UI si procede; simulación según eventos).
- En background y al cerrar: persistir snapshot atómico.
- El tiempo transcurre mediante integración por segmentos: límites de sueño, alimentación, necesidades críticas, cambios de etapa, expiración de tareas, fin de viaje y eventos diarios.
- Para ausencias largas, usar cálculo analítico o bloques grandes; no iterar cada segundo ni simular cada minuto de un año.
- Una observación debe dar el mismo resultado si se calcula en un único bloque o en muchos bloques equivalentes, con misma semilla y eventos.
- Para relojes hacia atrás, no otorgar XP/recompensas ni repetir días. Asumir delta negativo cero y registrar anomalía no punitiva; guardar una referencia de tiempo máximo observado y estrategia de recuperación.
- Gestionar zona horaria, cambio de horario, horas repetidas, cambio manual de fecha y reinicios. Usar Date absoluto para duraciones y Calendar para calendarios locales. No usar texto de fecha como clave hasta normalizarlo.
- Diferenciar tiempo real de desarrollo y ocio. Si se activa cuidador/pausa, guardar intervalo y limitar solo las reglas que corresponda (viajes y eventos pueden tener reglas distintas).
- Los cambios de modo aplican desde el instante del cambio, no retroactivamente.

## 4.2. Necesidades visibles

Valores 0–100, donde 100 = óptimo, salvo variables explícitamente inversas. Guardar Float/Double, redondear únicamente para mostrar. Clamps siempre.

| Necesidad | Significado | Descenso estándar despierto inicial | Acciones |
|---|---|---:|---|
| Saciedad | Alimentación | 5/h | Comer alimentos |
| Hidratación | Agua | 6/h | Beber; alimentos con agua |
| Energía | Descanso | 5/h | Dormir, siesta; auto-descanso |
| Alegría | Estado anímico | 3/h | Jugar, hobbies, sorpresas |
| Higiene | Limpieza | 3/h | Baño, cepillado, secado |
| Confort | Entorno/temperatura | 1/h según ambiente | Calefacción ficticia, mantas, ventilación, muebles |
| Compañía | Necesidad social | 2/h | Contacto, amigos, visitas |
| Salud | Bienestar físico ficticio | 0/h en condiciones normales | Cuidados, descanso, clínica |
| Estímulo | Curiosidad y variedad | 3/h | Aprender, explorar, actividades |
| Comodidad intestinal | Necesidad de baño; 100=sin urgencia | 2/h + digestión posterior | Ir al baño, limpiar |

Estos valores son parámetros de partida, no datos de salud animal o humana. Todos deben ajustarse tras simulación y pruebas de juego. Cambios por edad: bebé ×1,25–1,50; infantil ×1,10; adolescente ×1,00; adulto ×0,85–1,00; veterano según rasgo individual. Reducir necesidades nocturnas sensiblemente, recuperación de energía mientras duerme y ritmo de desgaste más lento en ausencia.

Necesidades secundarias no deben convertirse en diez obligaciones cada cinco minutos. Pantalla principal muestra 4–5 prioritarias agrupadas; resto en panel de bienestar. Permitir que varias acciones resuelvan necesidades a la vez (paseo: alegría, estímulo, compañía).

## 4.3. Umbrales, condiciones y advertencias

- 80–100: muy bien.
- 55–79: bien.
- 30–54: necesita atención pronto.
- 10–29: necesidad significativa.
- 0–9: crítico.

Reglas:
- Una necesidad crítica genera un evento con inicio y plazo de atención; no cuenta cien errores por segundo.
- Una alerta persistente se agrupa y tiene cooldown. Una acción corrige la causa y cierra el evento.
- Salud desciende lentamente solo si concurren factores de riesgo ficticios (necesidades bajas mantenidas, suciedad, frío extremo simulado, falta de sueño) y tras un margen de gracia.
- No usar un contador oculto de «mal cuidador» que castigue irreversiblemente. Mantener history de atención para evolución y aprendizaje, con ventanas de recuperación.
- En el modo sereno, el deterioro nunca puede producir muerte ni pérdida del personaje. Tras 18–24 h puede recibir cuidados automáticos básicos y dejar un informe neutral.
- En estándar, permitir deterioro recuperable y clínica; ausencia prolongada deriva a refugio provisional, sin muerte por defecto.
- En reto, permitir elección explícita y reversible de riesgo de pérdida irreversible (desactivado hasta consentir; advertencias claras en ajustes, tiempo de gracia, clínica/refugio). Nunca muerte instantánea por una notificación perdida, un cambio horario o fallo de persistencia.
- El juego no debe culpar al usuario. Mensajes descriptivos: «Necesita descansar» en lugar de «Me has abandonado».

## 4.4. Modo cuidador, vacaciones y ayuda

- Cuidador automático configurable: trabajo, estudios, noche, vacaciones, viaje, enfermedad del usuario.
- Modo pausa manual de 1 h, 8 h, 1 día, 1 semana o ilimitado; conserva la mascota. Desactivar mediante acción explícita.
- Modo vacaciones: el compañero visita una guardería/refugio; vuelve con historia y sin pérdida de progreso, con costes opcionales de moneda dentro del juego no prohibitivos.
- Ayuda de emergencia gratuita: agua, alimento básico, descanso y clínica inicial siempre disponibles.
- Horas silenciosas; horarios personalizables. La criatura respeta el día/noche configurado.
- Eventos de ausencia como «durmió», «leyó un cuento», «regó su planta», «la cuidadora lo ayudó». No inventar acciones incompatibles con lo simulado.

## 4.5. Equilibrio y prueba de ritmos

Crear herramienta de simulación para avanzar 1 h, 8 h, 24 h, 7 d, 30 d, 1 año con perfiles: cuidador casual (1–2 visitas/día), moderado (4), intensivo, vacaciones, abandono, cambios de hora y dispositivo.

Objetivo estándar: dos o tres sesiones cortas al día bastan para mantener una mascota razonablemente bien; los jugadores frecuentes desbloquean variedad, no supervivencia exclusiva. Dormir ocho horas no debe desencadenar una crisis en el modo predeterminado. Ajustar números si la simulación contradice el objetivo.

# 5. Alimentación, hidratación, digestión y cocina

## 5.1. Comida

Implementar despensa con categorías e inventario: básicos, fruta, verdura, semillas, cereales ficticios, platos cocinados, sopas, postres, snacks, bebidas y culinaria regional. Inicialmente 40 alimentos distintos funcionales con activos, efectos y reacciones; ampliar a 100+ según fases.

Cada alimento: id, nombre, icono/arte, categoría, porción ficticia, restauración de saciedad, hidratación, alegría, energía o confort cuando proceda, riqueza/rareza, precio, receta, restricciones por etapa, clima o gustos, animación específica y posible efecto de variedad. Sin calorías reales, peso corporal como castigo ni consejos de alimentación humana.

- Agua y alimento básico ilimitados/gratuitos; ingredientes especiales consumibles.
- Desayuno, comida, merienda, cena sin horarios rígidos.
- Animación para arrastrar alimento al plato o acercarlo al personaje; masticación, partículas, sonidos propios opcionales.
- La criatura muestra si está saciada y puede rechazar comida por lleno, aburrimiento, gusto, sueño o malestar.
- Cada comida restaura valores coherentes y dispara digestión posterior; no se puede duplicar consumo haciendo doble tap.
- Descubrir gustos mediante experiencia, no revelarlos todos desde el principio. Historial de últimas comidas para balance de variedad.
- Algunos platos mejoran temporalmente humor, confort o familiaridad de receta; evitar bonificaciones que obliguen a alimentar compulsivamente.
- Sobrealimentación ficticia provoca rechazo o incomodidad transitoria, nunca juicio estético.
- Caducidad opcional solo para alimentos especiales, configurable. Evitar pérdidas masivas por ausencia; compostaje como alternativa.

Ejemplos originales: sopa de nube, tostada de semilla dorada, perlas de rocío, crema de calabaza del valle, bayas lunares, galletas de hojarasca, infusión de pétalo, brochetas de bosque. Crear recetas propias y alternativas asequibles.

## 5.2. Cocina jugable

- Recetas de 2–5 ingredientes, con categorías.
- Interacciones: cortar deslizando, mezclar girando, amasar, decorar, ajustar tiempo de cocción ficticio, servir.
- Versiones sencilla y avanzada; la sencilla nunca da un resultado inservible.
- Desbloqueo de recetas por nivel de cocina, mercado, viajes, amigos o diario.
- Preparar lotes y guardar sobras.
- Libro culinario con recetas descubiertas, fotos de platos, ingredientes faltantes y posibilidad de marcar favoritas.
- Cenas especiales para cumpleaños de la criatura, visitas o estaciones.
- No solicitar cámara, red o sensores para cocinar.

## 5.3. Hidratación

- Cuenco, fuente, bebedero y vaso.
- Acciones manuales y auto-bebida si se dispone de agua.
- Beber afecta hidratación sin consumir dinero real. El agua siempre está disponible.
- Diferencias visuales al beber, rellenar, cambiar recipiente; limpieza ligera del recipiente.

## 5.4. Digestión y baño

- Tras comer, programar uno o varios eventos de digestión con plazo y semilla persistidos. El baño aparece en rutinas normales, no cada vez que se abre la pantalla.
- Señales: inquietud, mira hacia puerta, gesto, icono discreto.
- Enseñar hábito de ir al baño y reforzar autonomía.
- Si no llega a tiempo, limpieza sin humillación: recoger y lavar con interacción de deslizamiento; después ofrecer feedback.
- La suciedad de una habitación y la higiene personal son diferentes. El baño afecta a ambos de manera razonable.
- Implementar auto-uso de baño en adultos entrenados si es accesible; registrar evento.
- Papelera y compost, con efectos ambientales cosméticos/útiles.

# 6. Higiene, salud ficticia y clínica

- Baño animado: agua, temperatura cómoda, espuma, esponja al arrastrar, aclarado, toalla/aire; limpiar zonas visibles sin convertirlo en tarea larga.
- Cepillado de pelaje o escamas según morfología; cuidado de pequeños accesorios.
- Cepillado dental opcional de 10–20 segundos, con variante original de juego; no moralizar sobre hábitos reales.
- Lavado de manos/patas, orden de habitación, cambio de ropa, limpieza de juguetes y cama.
- Entrenar hábitos para automatizar acciones de manera gradual.
- Higiene de entorno: polvo suave, objetos desordenados, manchas lavables. Nunca imágenes desagradables o gráficas.

Sistema de estados ficticios: sano, cansado, resfriado de bruma, malestar digestivo, pequeñas molestias dentales ficticias, estrés por mucho estímulo, irritación ambiental, recuperación. Cada estado declara causas simuladas, duración, síntomas animados, impacto, condición de salida y compatibilidad con otros. No imitar diagnósticos reales ni dosificar medicamentos reales.

- Examen de clínica con estetoscopio de juguete, lupa, termómetro ficticio y animaciones; resultados sencillos.
- Tratamiento ficticio: descanso, abrigo, bebida, remedio mágico del juego, cuidado de clínica gratuito cuando sea necesario.
- No generar enfermedad puramente aleatoria letal o imposible de prevenir.
- No vender curas obligatorias; nunca bloquear atención esencial por moneda.
- Notificaciones neutras, sin amenazas.
- Historial clínico pequeño con episodio, hábito relacionado y recuperación; datos solo de mascota.
- Revisiones opcionales y prevención mediante descanso, higiene y cuidado.
- En retos difíciles, añadir recuperación gradual y refugio protector antes de cualquier pérdida que se haya activado voluntariamente.

# 7. Sueño, rutina, horarios y autonomía

- Ciclo circadiano según hora local o horario manual del cuidador.
- Luz ambiental con amanecer, mañana, tarde, ocaso, noche. En dormitorio, lámpara independiente.
- Recién nacido duerme por periodos cortos y variados. Adulto: horario flexible, objetivo de descanso suficiente dentro de ficción.
- Dormir manualmente: botón, gesto tapar con manta, apagar luz, cuento corto, ambiente original autorizado de sonidos suaves, respiración lenta y sueños visuales.
- Si el usuario está ausente, la criatura puede dormir por sí sola a la hora configurada; no castigar por olvidar pulsar una lámpara.
- Siestas, despertares graduales, bostezos, pesadillas ocasionales no angustiosas, estiramiento matinal.
- Durante la noche, puede moverse en cama, cambiar postura y soñar; no pedir atención repetitiva.
- Un sueño no se reinicia al cambiar de habitación o al cerrar la app.
- Reloj en la casa, calendario y registro de última siesta.
- Desbloquear ropa de dormir, mantas, camas, cuentos y objetos reconfortantes.
- La mascota puede desarrollar hábitos automáticos: beber, usar baño, guardar juguetes, leer, regar, dormir, pedir comida. No todas las acciones se automatizan a la vez; se aprenden por repetición espaciada, vínculo y madurez.
- Mantener equilibrio: la autonomía reduce tedio, no sustituye la interacción emocional.

# 8. Emociones, confianza y personalidad persistente

Separar estado emocional de rasgo permanente. Un adulto tranquilo puede estar triste en un momento, una mascota inquieta puede dormir bien.

Estados emocionales principales: alegría, ternura, curiosidad, calma, aburrimiento, sorpresa, frustración, timidez, cansancio, entusiasmo, inquietud, tristeza leve, orgullo, interés, confianza. Representarlos con expresión, posturas, mirada, sonidos y acciones; no solo una etiqueta.

Variables latentes 0–100: sociabilidad, curiosidad, energía temperamental, creatividad, paciencia, valentía, independencia, orden, sensibilidad, perseverancia, empatía, humor, exploración, afinidad natural. Inicializar por genotipo + RNG reproducible y modificar gradualmente con experiencias. No cambiar personalidad entera por una comida.

- 12–16 arquetipos emergentes (curioso, tranquilo, bromista, protector, artista, aventurero, soñador, activo, metódico, sociable, tímido, explorador, etc.) derivados de rasgos, no seleccionados por una tabla rígida.
- Dos rasgos dominantes y secundarios. Mostrar descripción humana del compañero.
- Preferencias por alimentos, juguetes, colores, ambientes, muebles, horarios, tipos de juego, lugares y actividades.
- Las preferencias se descubren con uso; algunas evolucionan por repetición, experiencias positivas y edad.
- Vínculo 0–100 (representación gráfica de relación) + experiencia de vínculo acumulada para hitos sin perderlos. Niveles: desconocidos, confianza inicial, compañeros, grandes amigos, vínculo profundo.
- Reaccionar al nombre, buscar contacto, recordar juego favorito, acercarse cuando vuelvo, enseñar un objeto descubierto, ofrecer regalo pequeño.
- Las caricias funcionan con gestos suaves, detección de posición y cooldown; no se gana XP infinita tocando.
- No asociar sufrimiento grave con no acariciar. La mascota tiene capacidad de autoentretenerse.
- Refuerzo positivo: felicitar cuando aprende, consolar cuando falla, modelar hábitos; correcciones suaves sin sistema de maltrato ni agresión.
- Pequeñas burbujas de pensamiento para comunicar necesidades ("agua", "cuento", "quiero salir"), icono + texto accesible al tocar.
- Dialoguito contextual a partir de plantillas locales y estado (sin API de IA). Variantes de frase por rasgo, memoria y hora. No afirmar que la criatura tiene conciencia real.

# 9. Vida autónoma: IA conductual y escenas emergentes

Desarrollar un planificador de acciones en dos niveles:
1. Estado global: despierto, dormido, en viaje, en clínica, con cuidador, evolucionando.
2. Acciones locales: caminar, observar, explorar objeto, comer si tiene alimento asignado, beber, ir al baño, jugar, descansar, interactuar, visitar, regar, leer.

Asignar utilidad según necesidades, preferencias, accesibilidad de objeto, etapa, hora, novedad y cooldown; agregar variación RNG pequeña. Prioridades: seguridad y salud > necesidades altas > acciones solicitadas > hobbies > idle. Un usuario puede interrumpir una actividad normal, pero respetar animaciones esenciales y transacciones.

Ejemplo: si hidratación <35, hay agua, está despierto y la habilidad de auto-bebida está desbloqueada, dirigirse a fuente, animación, consumir agua gratuita y registrar evento.

- Sistema de navegación simple en habitaciones con anclas y zonas transitables; detectar límites de muebles sin atascarse.
- Interacciones semánticas por mobiliario (cama → dormir, biblioteca → leer, caja → coger juguete, piano decorativo → acción sin reproducción de música protegida, ventana → mirar).
- No mover la criatura cada segundo sin propósito.
- Durante ausencia, simular eventos significativos acotados, no renderizar ni recorrer coordenadas.
- Diario: guardar eventos relevantes, no cada paso. Resumen de lo ocurrido desde última visita, 3–5 elementos.
- Usar seed para que las acciones emergentes no se vuelvan aleatorias al recargar la app.
- Si acción no puede completarse, cancelar con fallback seguro sin perder moneda/objetos.

# 10. Niveles, XP y progresión de largo plazo

Tres progresiones distintas: nivel general de la criatura; nivel de vínculo; dominio por habilidad. La edad y forma no dependen enteramente del nivel.

## 10.1. Nivel general

Rango 1–100; después, prestigio opcional sin reiniciar necesidades, colección, historia o habilidades. XP persistente y monotónica excepto si se reinicia explícitamente una partida.

Fórmula inicial por nivel: XP necesaria para pasar de L a L+1 = ceil(50 + 18*L + 1.15*L^1.65), L de 1 a 99. No guardar un total ambiguo: guardar XP total o progreso de nivel con fuente única de verdad. Aplicar múltiples subidas si corresponde. Visualizar XP actual, objetivo y próximos desbloqueos.

Propuesta de recompensas:
- Primer cuidado significativo del día: 8–15 XP por categoría.
- Baño/descanso/alimentación cuando satisface necesidad: 2–10.
- Juego completado: 10–40 según duración y dificultad.
- Aprendizaje: 8–25.
- Misión diaria: 25–70.
- Expedición: 30–100 según riesgo y tiempo.
- Descubrimiento o receta nueva: 15–50.
- Hito vital: 50–150.
- Interacciones repetidas con necesidad ya satisfecha: poco o cero XP.
- Límite suave de repetición por acción (rendimientos decrecientes), no bloqueo de cariño o cuidado.
- Recompensas exactamente una vez por ActionID/MissionID; no farmear reiniciando pantalla.

Calibrar curvas: con juego habitual se alcanza el nivel 10 durante primeras sesiones/días; nivel 30 en semanas; nivel 60 en meses, nivel 100 como objetivo de largo plazo. Calcular con simulaciones y modificar curva/XP, no prometer fechas exactas sin balance. No deben existir 90 niveles vacíos.

## 10.2. Hitos y desbloqueos iniciales

1 nacimiento/primer cuidado; 2 juguete; 3 primer libro; 4 receta simple; 5 jardín; 6 personalización básica; 8 exploración cercana; 10 escuela/habilidades; 12 taller; 15 nuevas zonas de casa; 18 mercado ampliado; 20 mascota autónoma con hábitos; 25 rutas de bosque; 30 profesión inicial cuando es adulto; 35 colección avanzada; 40 costa; 45 proyectos especiales; 50 observatorio; 55 mentoría; 60 expediciones largas; 65 estilos de interior; 70 expediciones raras; 75 recetas maestras; 80 festival propio; 85 casa avanzada; 90 genealogía ampliada; 95 expedición de legado; 100 celebración y prestigio opcional. Entre hitos hay recompensas pequeñas significativas (cosmético, historia, moneda, plano o capacidad). Un nivel jamás bloquea el cuidado vital.

## 10.3. Habilidades

Sistemas independientes 0–100 o 1–20 de dominio:
- Cocina, jardinería, arte, música/ritmo sin obras protegidas, lectura, lógica, exploración, atletismo ficticio, sociabilidad, artesanía, pesca no violenta, astronomía, investigación natural, cuidado de criaturas, organización, fotografía.
- Cada habilidad tiene práctica, experiencia, recompensas, hitos y animaciones.
- Habilidades se mejoran por actividades que realmente las usan; no por pulsar un botón al azar.
- Árbol de talentos con ramas pequeñas que desbloquean herramientas, recetas, nuevas variantes de juego, autonomía o estética. Evitar talentos superiores que vuelvan inútiles al resto.
- Permitir reaprender/especializarse sin borrar horas de progreso.
- Ver progreso histórico y habilidad favorita del compañero.

# 11. Aprendizaje, escuela, comunicación y oficios

## 11.1. Educación por etapas

- Infantil: escuela de descubrimiento, colores, formas, canciones originales autorizadas o juegos silenciosos de ritmo, palabras sencillas, coordinación y ordenar objetos.
- Juvenil: clases de arte, lógica, naturaleza, cocina, cuidado y habilidades sociales.
- Adolescente: proyectos, prácticas, elección flexible de especialidad; examen/minijuego sin penalización fuerte por fallar.
- Adulto: profesiones y proyectos personales; formación continua.
- Veterano: mentoría y transmisión de recuerdos, recetas y habilidades seleccionadas a nueva generación.
- Agenda y calendario de clases con posibilidad de jugar fuera de horarios. Actividades opcionales y sin pérdida vital.

Enseñar gestos y palabras seleccionadas: saludo, gracias, pedir agua, pedir juguete, ir a cama, limpiar, guardar objeto, preparar plato, explorar. Aprendizaje por práctica y afinidad; mascota puede usar espontáneamente lo aprendido. Comunicación por iconos y pequeñas frases; personalización de apodos permitida.

## 11.2. Profesiones

Al ser adulto, desbloquear contratos ficticios. Profesiones iniciales:
1. Jardinero: cuidar, combinar plantas, pedidos de flores.
2. Cocinero: recetas, pedidos y cocina interactiva.
3. Explorador: rutas y descubrimientos.
4. Artesano: fabricar objetos.
5. Artista: ilustraciones, cerámica y decoración.
6. Bibliotecario: organizar, resolver acertijos y narrar historias.
7. Guardián de estrellas: observaciones y mapas del cielo ficticio.
8. Fotógrafo: encuadres del mundo y álbum.
9. Cuidador de naturaleza: restaurar hábitats y ayudar a fauna ficticia.
10. Músico de ritmo: minijuegos de pulsaciones y percusión original, sin canciones protegidas.

Cada profesión declara requisitos por habilidades, tareas, minijuego, recompensa de moneda/XP, rango (aprendiz, profesional, especialista, maestro), horarios flexibles, uniforme, reconocimiento y proyecto final. El jugador puede cambiar de oficio. No exigir trabajar cada día. No reproducir listas, minijuegos ni textos específicos de otros títulos.

# 12. Minijuegos jugables

Los minijuegos deben tener interacción y mecánicas auténticas, no contadores que aumentan automáticamente al pulsar. Crear un protocolo común GameDefinition, GameSession, seeded RNG, dificultad, puntuación, duración, reglas de fin, recompensas, récord y accesibilidad. Pueden usar módulos independientes SwiftUI/SpriteKit. Pausar si se pierde foreground; determinar reanudación o cancelación segura.

Primera entrega profunda: 6 minijuegos; objetivo de catálogo 20, cada uno con variantes y dificultad. El contenido bloqueado debe aparecer solo si está implementado.

1. Rocío veloz: atrapar gotas de distintos tamaños desplazando un cuenco, evitando gotas de barro sin violentar a nadie.
2. Bosque de memoria: memorizar y emparejar ocho símbolos naturales con niveles.
3. Taller de formas: arrastrar piezas a siluetas, rotar y completar objetos.
4. Sendero flotante: saltar entre plataformas de hojas con física coherente y controles simples.
5. Jardín de colores: encadenar plantas compatibles en un tablero, con objetivos de variedad.
6. Latidos de luz: juego de ritmo visual/retroalimentación háptica con patrones originales, sin partituras o melodías de terceros.
7. Cocina exprés: preparar pedidos con ingredientes y orden.
8. Esculturas de arcilla: girar y moldear pieza siguiendo marcas.
9. Ruta estelar: conectar puntos y descubrir constelaciones ficticias; sin necesidad de GPS.
10. Vuelo de cometa: equilibrar tensión y dirección del viento simulado.
11. Pesca de tesoros: encontrar objetos bajo el agua, sin capturar ni hacer daño a animales.
12. Puzle de mapas: reconstruir rutas con piezas hexagonales.
13. Clasificador de semillas: distinguir símbolos y colores a velocidad creciente.
14. Fotografía del valle: tomar imágenes de objetos o gestos en ventanas de tiempo.
15. Sendero de obstáculos: esquivar obstáculos inofensivos con saltos o deslizamientos.
16. Mercado de trueque: acertar cantidades de suministros y combinaciones.
17. Faroles: resolver un tablero de luz y reflejos.
18. Burbujas musicales: tocar patrones rítmicos originales, modo silencioso totalmente jugable.
19. Nido de palabras: formar palabras sencillas o categorizar, localizable.
20. Navegación en barca de papel: guiar una barca evitando remolinos ficticios.

Para todos:
- Tutorial en una pantalla, demostración corta, práctica, pausa, reinicio, abandonar.
- Fácil/medio/difícil y adaptación a dominio; evitar niveles injustos o necesidad de reflejos extremos.
- Duración de 30 s–3 min; metas y desafío opcional largo.
- Puntuación transparente, récord local, medallas, desafíos semanales, recompensa justa por participación significativa.
- Recompensas máximas acotadas por sesión y duración. No costes para jugar partidas normales.
- Registro de dificultad, puntuación, tiempo, combo y objetivos. No otorgar premios duplicados al reanudar.
- No todos los juegos deben ser cronometrados; ofrecer alternativa sin presión.
- Los récords no bloquean la crianza. Permitir juegos favoritos.
- Evolución de participación de la criatura: bebé observa, adulto juega y gesticula, veterano enseña.

# 13. Casa, habitaciones, inventario espacial y personalización

La casa debe ser lugar de vida, no una colección de menús. Comenzamos con una estancia pequeña y ampliamos a un hogar completo, sin perder recuerdos ni tener que pagar por necesidades básicas.

## 13.1. Habitaciones

- Dormitorio: cama, lámpara, mesilla, peluche, ventana, armario, cuentos.
- Cocina/comedor: mesa, sillas, placa, horno ficticio, almacenaje, nevera, fuente, utensilios.
- Baño: bañera accesible, lavabo, ducha, espejo, toallero, zona de higiene y baño.
- Salón: sofá, alfombra, estantería, juguetes, ventana, rincón de lectura.
- Habitación de juegos: pelota, bloques, comba, rompecabezas, instrumentos visuales, mesa de dibujo.
- Estudio/taller: banco de trabajo, herramientas ficticias, ordenador decorativo, obras, estantería de materiales.
- Jardín/terraza: huerto, plantas, fuente, bancos, observación de aves ficticias, faroles, comedero ornamental.
- Invernadero/observatorio pequeño como mejoras tardías.
- Santuario de recuerdos y fotografías, accesible desde que haya algún hito.
- Espacio de visitas para amigos y nueva generación, si se desbloquea.
- Posibilidad de ampliar plantas o teletransportarse por mapa de habitaciones; navegación sencilla.

## 13.2. Editor de espacios

- Rejilla lógica con anclaje, no mover los objetos a píxeles incontrolables.
- Arrastrar y soltar, girar en ángulos compatibles, deshacer/rehacer, recolocar, guardar presets, previsualizar y confirmar compra.
- Objetos con tamaño, puntos de interacción, colisiones y capa (suelo, pared, mesa, techo).
- No bloquear puertas o zonas necesarias: validar layout antes de guardar. Botón de restablecer con confirmación.
- Los objetos se dividen en decorativos, funcionales y de aprendizaje. No forzar comprar decoración para acceder al baño o agua.
- Colores alternativos, papel de pared, suelo, cuadros, alfombras, lámparas, ventanas, textiles, plantas, mobiliario; 60+ objetos iniciales funcionales y estéticos en conjunto a lo largo de las fases; 150+ como expansión.
- Cada mueble declara interacciones reales, animaciones, huella de navegación y condiciones de uso.
- Los muebles favoritos aumentan bienestar, novedad o confort modestamente; ningún objeto caro es necesario para la salud.
- Polvo/desorden evoluciona con el tiempo en modo estándar/retador. Opción de limpieza rápida y hábitos autónomos.
- Iluminación y sonidos ambientales configuran la sensación de cada habitación.
- Cambio de estación se refleja en ventanas y jardín. Decoraciones festivas son opcionales.
- Fotografiar diseño de casa y guardar sin necesidad de Internet.
- Botón para visitar cada habitación desde mapa conciso; transición rápida y continuidad del personaje.

## 13.3. Vestuario y apariencia

- Accesorios por capa: cabeza/orejas, cuello, cara, espalda, torso, patas, cola según forma. No equipar incompatibles. Vista previa a tamaño correcto.
- Catálogo inicial de 40 accesorios/ropa, crecimiento a 120+. Conjuntos guardables, combinar colores, tintes, prendas de estación y ropa de dormir.
- Ropa que sigue huesos o sockets del personaje, sin atravesar el cuerpo al caminar.
- Equipar, quitar, guardar, marcar favorito. No consumir objeto al vestir.
- Trajes pueden modificar confort ficticio por clima o solo estética; no impedir salida por falta de un accesorio caro.
- Espejo interactivo, armario, animación de vestirse, reacción según gusto.
- Descubrir nuevas paletas y patrones cosméticos mediante evolución, herencia, eventos y artesanía. Separar rasgos genéticos de accesorios.
- Evitar transformar al compañero irreversiblemente sin confirmación y vista previa.
- Álbum de conjuntos; diario de «primera prenda propia».

# 14. Huerto, invernadero, naturaleza y artesanía

## 14.1. Huerto

- Parcelas ampliables, selección de semilla, plantación, riego, cuidado y cosecha.
- Etapas visibles: semilla, brote, crecimiento, flor/fruto, madurez, descanso opcional.
- Cada planta declara tiempo/curva de crecimiento, humedad, luz, estación/entorno, rendimiento, ingredientes y variantes.
- Tiempo real reconciliable al volver, sin timers por planta. Regar una vez se registra en log de acción. No duplicar cosecha cerrando la app.
- 12 plantas iniciales: bayas de bruma, trébol claro, flor de papel, menta estelar, calabacita dorada, perla de rocío, junco plateado, seta luminosa ficticia, lenteja de nube, brote coral, girasol mini y árbol de luna. Arte original y propiedades propias.
- Compostaje de ingredientes sobrantes, herramientas, macetas, macizos, riego automático desbloqueable.
- Polinización e hibridación ficticia con variantes de color y formas genéticas reproducibles.
- Ausencia prolongada en modos normales no arruina todo: plantas entran en latencia o cuidador las riega.
- Encargos de vecinos, regalos, cocina, artesanía, descubrimientos y álbum botánico.
- Minijuego de jardinería, pero opción de cuidado rápido accesible.

## 14.2. Materiales y fabricación

Materiales: madera, piedra pulida, arcilla, hilo, tela, pétalos, vidrio de rocío ficticio, pigmentos, semillas, conchas, hojas resistentes, cristales, metal decorativo y otros originales.

- Obtener por exploración, huerto, regalos, encargos o tienda.
- Planos de 2–6 ingredientes; nivel de taller y descubrimiento de recetas.
- Fabricar con interacción sencilla: combinar, lijar, coser, pintar, ensamblar.
- Versiones de tintes y materiales, previsualización, confirmación de gasto y entrega atómica.
- Objetos repetibles o únicos, desmontaje con recuperación parcial cuando proceda.
- Sin máquinas que obliguen a esperar horas para cualquier acción básica. Trabajos largos opcionales, notificación solo si se opta.
- 25 recetas iniciales completas y 70+ objetivo de expansión: ropa, juguetes, mueble, herramienta, farol, maceta, dispensador, recuerdos y mejoras.
- El inventario debe permitir ver de dónde sale cada ingrediente y en qué recetas pendientes se usa.
- No usar un sistema de inventario que duplica cada material al entrar en la vista.

# 15. Mundo explorable y actividades fuera de casa

Crear un mapa ilustrado original, no una copia de ningún mapa comercial. El valle tiene biomas conectados que se desbloquean por edad, nivel, relación y descubrimientos. El jugador puede explorar manualmente o enviar a su compañero a una expedición breve y segura.

Zonas iniciales y objetivos:
1. Patio del nido: descubrir objetos, jugar, aprender a orientarse.
2. Pradera del rocío: flores, bichos imaginarios, primeros materiales.
3. Bosque de la bruma: senderos, plantas raras, diario natural.
4. Río de cristal: rutas suaves, barca de papel, piedras.
5. Aldea de los faros: vecinos, mercado, talleres, café ficticio.
6. Costa de nácar: conchas, agua, pesca de tesoros, atardeceres.
7. Cuevas luminosas: puzles de luz, cristales; sin violencia ni peligro gráfico.
8. Colinas del viento: cometas, nubes, miradores.
9. Invernadero antiguo: botánica, restauración progresiva.
10. Observatorio: astronomía ficticia, expediciones y relatos.
11. Archipiélago de las hojas: aventura tardía, navegación y faros.
12. Santuario de memorias: legado, árboles familiares y visitas.

Cada zona incluye arte, clima, horario, NPCs originales, recursos, puntos de interés, 3–8 misiones locales, secretos, colección, interacción libre, rutas y tabla de eventos configurada. Desbloquear 3 zonas reales inicialmente y desarrollar el resto progresivamente.

- Mapa de progreso con áreas descubiertas; no marcar secretos hasta hallarlos.
- Caminatas de tiempo corto (30 segundos–3 min jugables), trayectos narrativos con selección de ruta.
- Expediciones asíncronas: 15 min, 1 h, 3 h, 8 h según edad/recursos; mostrar ETA, actividad y explicación. El compañero come/bebe/descansa según preparación; rescate gratuito si hay conflicto de salud.
- Preparar mochila, elegir compañero/vecino, ruta, 1–3 objetos útiles y objetivo.
- Recompensas coherentes con zona, actividad y dificultad, no un cofre aleatorio sin sentido.
- Eventos: observar animal ficticio, encontrar objeto perdido, buscar una flor, ayudar a vecino, reparar puente, lluvia inesperada, atajo, mural, picnic.
- En cada expedición, elegir entre opciones benignas con consecuencias de recursos/descubrimiento y rasgos; no contenido violento.
- Regreso con animación, resumen de ruta, objetos, recuerdos, XP y pequeña historia.
- Rutas que no necesitan ubicación real. Si existiera opción de pasos reales, es estrictamente opt-in y siempre tiene alternativa en pantalla.
- Sistema de transporte original: caminar, barca, pequeño tranvía del valle, globo decorativo o teleférico ficticio, sin imitar trayectos específicos.
- Viajes largos opcionales, recuerdos y postales.
- Algunas actividades ocurren en casa durante lluvia o noche; no bloquear todo el mapa por una estación.
- Objetos y personajes interactivos, no solo imágenes de paisajes.

# 16. Calendario, clima, estaciones, eventos y sorpresas

- Ciclo de 24 h según configuración, calendario local del dispositivo e intervalos absolutos para simulación.
- Primavera, verano, otoño, invierno como estaciones decorativas de hemisferio configurable; modo ficticio sin usar geolocalización.
- Clima simulado: soleado, nublado, lluvia leve, niebla, viento, nieve fantástica, arcoíris raro. Basado en seed + bioma + fecha; no APIs meteorológicas en V1.
- Efectos visuales sutiles en ventana y mundo, efectos de confort y acciones disponibles de baja severidad.
- Recompensas estacionales recuperables en futuros años o catálogo, no presión de tiempo.
- Festivales inventados: Fiesta del Rocío (primavera), Noche de Faroles (verano), Feria de Semillas (otoño), Festival de Luces del Nido (invierno).
- Cumpleaños real de nacimiento, evolución aniversario, primer día de casa, cumpleaños del cuidador si lo introduce voluntariamente.
- Eventos cotidianos dinámicos: día perfecto de picnic, invitación, planta florece, visita de amigo, regalo, objeto perdido.
- Registrar eventos con unique event ID por fecha/ciclo y estado completion; si cambia la hora no se entregan premios dos veces.
- No FOMO: archivar eventos y permitir recordarlos o repetirlos cuando vuelvan a estar disponibles.
- Buzón de cartas de NPCs, invitaciones, agradecimientos, pequeña historia y recompensas; no spam.
- Configuración para eventos festivos según preferencia; ausencia no impide continuar.

# 17. Relaciones, NPCs, amistades y nueva generación

## 17.1. Barrio vivo offline

- Diseñar 8–12 vecinos originales con forma, aficiones, ocupación, rutina, habitación/entorno y personalidad distinta.
- Crea vínculos por saludos, favores, regalos, juegos y visitas. Afinidad 0–100; distintos hitos abren relatos y recetas.
- Visitas a su casa o a la nuestra. Confirmar invitación, preparar actividad y recordar luego.
- Enviar regalos desde inventario, recibir agradecimiento y regalos acotados.
- Interacciones espontáneas con NPCs en plaza o casa, sin requerir servidor.
- Conflictos suaves (no les gusta un regalo, necesitan ayuda, se olvidan de algo); se resuelven sin humillación.
- Mascota puede hacer amigos y participar en encuentros; nunca obligarla a buscar pareja para acceder a funciones esenciales.
- Agenda de amigos, notas sobre gustos conocidos, álbum conjunto y calendario de cumpleaños ficticios.

## 17.2. Generaciones y genética

- Una generación nueva es opcional, disponible al adulto cuando se cumplen requisitos de madurez y vínculo. No se hace automáticamente ni vende a la criatura actual.
- Elegir continuar con el adulto, adoptar nueva criatura, crear nueva generación con otro compañero NPC compatible o construir legado individual.
- La mecánica es fantástica y no explícita: ceremonia de unión, semilla compartida y nacimiento. Permitir cualquier combinación compatible sin imponer pareja/género.
- Representar genes discretos para paleta, marcas, orejas/aletas/antenas, cola, ojos, textura, tamaño, afinidad ambiental, predisposiciones de habilidad. Por cada locus, dos alelos o una abstracción equivalentemente documentada.
- Generar descendencia con una elección por progenitor y mutación cosmética baja configurable (p. ej. 1–3% por locus; valor de juego, no biología real), con restricciones de compatibilidad visual.
- RNG persistente; no rerolls al cerrar o cancelar.
- Genética influye en rasgos iniciales y forma; crianza y entorno siguen importando.
- Una variante rara no es moral o funcionalmente superior. Evitar toda jerarquía que convierta la herencia en valoración de personas.
- Árbol genealógico navegable con fotos, nombre, nacimiento/desarrollo, profesiones, logros, relaciones, forma y recuerdos.
- Legado: heredar una selección de recetas, juguetes especiales, recuerdos y bonificaciones pequeñas; no toda la XP. Moneda e inventario del hogar permanecen salvo regla explícita.
- El compañero anterior permanece como vecino del santuario, mentor o miembro familiar visitable. No borrar su historia.
- Opción de mantener varias mascotas en el futuro con máximo configurable (una principal en V1, hasta tres activas en fase avanzada) y rutinas gestionables.
- Evitar duplicar obligaciones vitales: las mascotas secundarias pueden vivir con cuidadores previos y visitarse.
- Medalla de genealogía, álbum familiar, exposición de objetos heredados.
- Si se activa modo de pérdida irreversible, ofrecer memorial pacífico, recuerdos y continuación clara; no imágenes angustiosas ni mensajes culpabilizadores.

# 18. Economía interna, tienda y gestión de inventario

Moneda virtual original: «semillas» (o nombre configurable). Materiales como recursos separados. No integrar StoreKit ni dinero real por defecto. No compras de salud.

## 18.1. Economía de partida

- Saldo de bienvenida: 120 semillas.
- Agua, alimento básico, baño, cama, cuidados esenciales y clínica inicial gratuitos.
- Juego corto: 5–20 semillas, según desempeño/duración; tarea simple: 5–25; expedición: 20–100; trabajo ficticio: 15–75.
- Básicos especiales: 5–15; comida elaborada: 8–35; ropa: 25–120; juguete: 20–100; muebles: 40–300; ampliación de casa: 150–600.
- Ningún objeto caro debe exigir semanas de grind temprano. Ajustar precios mediante simulación de 7/30/90 días.
- No recompensar mirar anuncios ni pagar para recuperar a la mascota.
- Recompensas por cuidado solo cuando la necesidad se satisface de forma significativa, no con cada toque.
- Evitar generadores de moneda infinita: objetos vendidos por menos que su compra/fabricación equivalente, premios idempotentes, validación de cantidades y capacidad.
- No inflar precios según saldo ni precios personalizados.
- Mercado rotatorio de NPCs con catálogo base siempre disponible y artículos rotatorios que regresan.
- Recompensas raras son cosméticas/coleccionables y su obtención está explicada.

## 18.2. Inventario

Categorías: comida, bebidas, ingredientes, materiales, juguetes, ropa, muebles, herramientas, semillas, recetas, objetos de misión, recuerdos, cartas, trofeos.

Cada registro: itemID, cantidad, adquiridaAt, variantes, estadísticas de uso, origen, estado equipado/colocado, stack o serializado, base de venta, expiración opcional. Protocolo para items únicos.

Funciones:
- Buscar, filtros, ordenar, nuevo/favorito, cantidad, ficha de objeto, usar, equipar, regalar, vender, colocar, fabricar.
- Filtros de compatibilidad por forma/edad.
- Inventario de materiales apilable amplio, sin límite injusto para obligar a pagar; capacidad secundaria configurable.
- Acciones con confirmación cuando consumen objetos únicos o implican venta múltiple.
- Registro contable de ganancias/gastos, con razón de cada entrada.
- Validar no negativos, no overflow, no inventario duplicado, no compra sin fondos, no vender lo equipado o lo requerido para una misión sin aviso.
- Transacciones atómicas: compra, venta, regalo, recompensa, fabricación, cosecha o expedición.
- Deshacer decoración sin duplicar item; batch updates para editores.

# 19. Misiones, logros, diario y coleccionismo

## 19.1. Misiones

Tipos:
- Tutorial: nacimiento, alimentación, hidratación, descanso, primera caricia, primer juego y primera evolución.
- Diarias opcionales: descubre una preferencia, riega planta, juega una partida, da un paseo, prepara un plato, visita vecino. Elegir 3–5 según desbloqueos; no exigir necesidades artificiales.
- Semanales: 3–5 objetivos flexibles y variados.
- Historias por región: reparar mirador, restaurar jardín, recuperar libro, preparar festival, encontrar mapa.
- Personales: cultivar planta favorita, aprender habilidad, desarrollar oficio.
- Colección: descubrir recetas, peces/tesoros ficticios no vivos, ropa, variantes, historias.
- Secretas y easter eggs originales que no se revelan hasta descubrirlas.
- Proyectos de largo plazo: biblioteca, invernadero, observatorio, álbum de todas las estaciones.

Modelo: missionID + version, condición objetiva por eventos, progreso, dependencias, fecha de activación, fecha límite opcional, reward bundle, claimedAt, estado. Las misiones cuentan acciones reales y no reinician por calendario si ya se reclamó la recompensa. Las diarias son opcionales; no perder una racha ni reiniciar progreso vital si no se hacen.

## 19.2. Logros y medallas

- 50 logros iniciales diseñados en catálogo, 150+ como objetivo. Al menos los implementados deben ser alcanzables y probados.
- Categorías: cuidados, vínculos, edad, evolución, comunidad, viajes, creatividad, comida, jardinería, artesanía, investigación, profesiones, minijuegos, colección.
- Logros de primer uso y dominación, p. ej. primera palabra, primera planta, primera visita, receta descubierta, varios lugares visitados, gran amigo, álbum completo de una estación.
- Evitar logros que premien privación o sufrimiento de la criatura.
- Medalla visual, fecha, condición conocida o pista si es secreto, progreso para los públicos. Sin comparaciones sociales obligatorias.
- Game Center opcional posterior: solo si se configura realmente, no fingir integración. Mantener logros locales independientes.

## 19.3. Diario cronológico y álbum

Momentos: nacimiento, primer baño, primer amigo, preferencias descubiertas, evolución, primeras recetas, viajes, oficio, logros, cumpleaños, cambios de casa, visita, legado. Cada entrada incluye timestamp, personaje, motivo, título y descripción contextual, posible imagen original capturada, referencias a lugar/item.

- Vistas cronológica, por año y por hitos.
- Filtrar favoritos, fotos, recuerdos de generaciones.
- Álbum con cámara virtual que captura escena y añade marco opcional; permiso Fotos solo para exportar si técnicamente necesario. Guardado interno funciona sin permiso.
- Exportar tarjeta bonita de compañero (nombre, etapa, edad, nivel, foto, historia breve), sin datos de cuidador ni identificadores personales.
- No generar una foto del usuario por defecto.
- Diario editable en notas propias y recuerdos marcados; entradas automáticas no cambian retroactivamente.
- Resumen semanal de momentos, sin puntuaciones culpabilizadoras.
- Enciclopedia: criaturas, flora, objetos, recetas, regiones, amigos, profesiones, logros, curiosidades. Mostrar descubierto/desconocido y pistas opcionales.
- Exportar un recuerdo o todo el diario en formato compartible (imagen/PDF o texto local, según fase).

# 20. Experiencias táctiles específicas de un iPhone

- Tap: saludar, seleccionar objeto, abrir información.
- Doble tap: gesto alegre o interacción contextual, no aceptar compras repetidamente.
- Acariciar: arrastrar dedo suavemente por cabeza/lomo, feedback de ojos y postura.
- Arrastrar: alimentos, juguetes, decoración, objetos de minijuego.
- Mantener pulsado: abrazar, inspeccionar, mostrar opciones.
- Pinza: acercar/alejar cámara dentro de límites.
- Deslizar: cambiar habitación cuando no se está arrastrando un objeto o jugando.
- Gestos reversibles y equivalente mediante botón para accesibilidad.
- Vibraciones Core Haptics/UIFeedbackGenerator donde sea apropiado, desactivables.
- Sonidos ambientales ligeros originales o con licencias adecuadas: lluvia, hojas, pasos, agua, burbujas, fogata sin peligro, sonidos de criatura. No reconstruir música existente. No depender de música para jugar.
- Control de volumen separado para ambiente, efectos, voz ficticia; opción silencio y vibración.
- Si se ofrecen funciones con acelerómetro/Core Motion, hacerlas opcionales: mecer al bebé o dirigir minijuego; nunca exigir agitar el móvil; alternativa táctil.
- Micrófono opcional (fase avanzada): detectar energía del sonido local para reacción o grabar mensaje voluntario, sin subida de audio y sin escucha permanente. Permiso contextual y botón claro de parar. No necesario para comunicación.
- Cámara real opcional (fase avanzada): modo foto AR o capturar color de objetos con permiso, procesamiento local y sin guardado automático; alternativa virtual 100% funcional.
- ARKit/RealityKit opcionales solo tras comprobar soporte del dispositivo, modelos originales y viabilidad; permitir colocar compañero en superficie, sombra coherente, escala, rotación, animaciones, captura voluntaria. No venderlo como implementado sin probarlo.
- No solicitar contactos, ubicación, salud, micrófono o cámara en el primer inicio. El núcleo no pide permisos.
- Si se agregan pasos reales mediante Core Motion/HealthKit, consentimiento explícito, no enviar datos fuera, solo convertir un intervalo en materiales cosméticos y ofrecer ruta virtual equivalente. No inferir salud, peso o condición física del jugador; no imponer metas de pasos.

# 21. Diseño de navegación y pantallas

## 21.1. Pantalla principal

Al entrar, ver en menos de unos segundos la habitación del compañero con la criatura animada y hora visual. Nada de pantalla inicial cubierta por modal de promociones.

Capas:
- Parte superior: nombre/estado, nivel discreto, monedas, hora o clima, acceso a ajustes.
- Centro: diorama a pantalla amplia, mascota expresiva, objetos funcionales.
- Burbujas de necesidad ocasionales; tocar abre acción contextual.
- Parte inferior: navegación compacta con Casa, Cuidados, Juego, Mundo, Diario. Icono + texto según espacio. Acceso a tienda/armario/inventario dentro de secciones naturales.
- Bandeja de acciones rápidas: alimento, agua, acariciar, descanso, mostrar más. Se adapta a etapa y estado.
- Indicador de XP corto, sin ocupar espacio de vida.
- Medidores principales en barra/resumen; tocar muestra panel completo, prioridades y causas.
- Acciones urgentes no salen mediante diez banners; priorizar una o dos y permitir ignorarlas.
- Si hay novedades al volver de ausencia, una tarjeta plegable «Mientras no estabas» con 3–5 sucesos auténticos.
- Tutoriales contextuales de una frase y botón «entendido»; ayuda accesible y opción omitir.

## 21.2. Pantallas funcionales

- Cuidado: comida, bebida, higiene, baño, descanso, salud, afecto, hábitos.
- Cocina: despensa, receta, proceso y plato.
- Casa: mapa, editor, armario, compañeros.
- Juego: catálogo de minijuegos reales, récords, dificultad y recompensas.
- Mundo: mapa, exploración, viaje, aldeas, encuentros.
- Perfil de mascota: forma, edad, tamaño, nivel, XP, vínculo, rasgos, gustos conocidos, habilidades y evolución registrada.
- Escuela, profesión, jardín, taller.
- Inventario y mercado.
- Diario, álbum, enciclopedia y logros.
- Familia, amigos y legado.
- Calendario y misiones.
- Ajustes: modo de cuidado, alertas, horario, sonido/vibración, privacidad, exportar/importar, idioma, accesibilidad, créditos y reinicio.

## 21.3. Microinteracciones

- Alimentar: selección de item → acercar plato → animación → resultado sutil → inventario actualizado.
- Acariciar: ojos se cierran, pequeña expresión, haptic opcional; no surge constantemente un cartel «+XP».
- Descubrir favorito: reacción única, ficha añadida y recuerdo.
- Evolución/subir nivel: animación especial corta, opción omitir, visual de desbloqueo.
- Comprar: previsualizar, precio y saldo, confirmar cuando corresponda, entrega clara.
- Cualquier descuento o requisito se muestra antes de confirmar. Mostrar error concreto (no fondos, etapa, semilla faltante).
- Loading solo donde sea real; nada de esperar ficticiamente.
- Estados vacíos útiles, recuperaciones, navegación atrás y cierre predecibles.
- VoiceOver: describir personaje, necesidades y acciones; no depender solo de color. Etiquetas accesibles para controles.
- Dynamic Type en interfaces de texto y menús, contraste adecuado, Reduce Motion, modo de alto contraste si necesario.
- Soporte claro para vertical en iPhone; comprobar tamaños compactos y grandes. No forzar rotación para cuidar la mascota. iPad opcional con layout adaptativo.
- Diseño en modo oscuro y claro de componentes, sin convertir todas las escenas en la misma pantalla.

# 22. Funcionalidades del sistema Apple

La aplicación no puede ejecutar un bucle de juego 24/7 en segundo plano. iOS administra y decide el tiempo de ejecución. La simulación se reconcilia usando fechas persistidas. Todas las integraciones siguientes deben verificarse con el SDK y dispositivos reales.

## 22.1. Notificaciones locales

- Solicitar permiso tras explicar valor, después del tutorial; permitir rechazar y seguir jugando.
- UserNotifications. Programar unas pocas alertas futuras inferidas por motor al final de sesión: recordatorio de descanso, necesidad prioritaria, viaje terminado, planta lista o evento elegido.
- No programar una alerta por cada barra. Deduplicar por identifier, agrupar, cancelar cuando se atienda y recalcular al volver.
- Preferencias por tipo: cuidado, descubrimientos, viajes, huerto, festivales; modo silencioso, horas de descanso y frecuencia máxima.
- Evitar mensajes negativos, avisos nocturnos no solicitados y «te echo de menos» repetitivos.
- No confiar en la entrega exacta ni en la recepción para avanzar simulación. El sistema puede agrupar, retrasar o silenciar notificaciones.
- Botón de prueba de notificaciones accesible en ajustes/desarrollo, sin pedir notificaciones remotas.
- Deep links hacia acción o habitación adecuada; validar destino aunque ya no sea relevante.

## 22.2. WidgetKit y App Intents

Después de consolidar guardado y transacciones:
- Widget pequeño: retrato original, estado dominante y nivel.
- Mediano: resumen de bienestar, siguiente actividad o viaje.
- Pantalla de bloqueo: símbolo, necesidad más relevante o tiempo de expedición.
- Widgets con snapshots/timelines, no mascota animada continuamente ni refresh por segundo.
- Si tiene sentido, botones de interacción como dar agua o saludar mediante App Intents, compatibles con versión de iOS, transacción atomizada e idempotente.
- Acceso a datos compartidos por App Group configurado de verdad; serializar escrituras entre extensiones. Un snapshot cacheado puede ser de solo lectura si no hay garantías de concurrencia.
- Un intent reconcilia antes de aplicar y devuelve feedback. Si la acción no es segura en widget, abrir la app.
- App Intents/Siri: «ver cómo está mi compañero», «abrir cuidados», «dar agua» cuando sea apropiado y validado.
- No crear una Live Activity permanente para toda la vida de la mascota: usarla solo opcionalmente para expedición/incubación de duración finita, si las capacidades y restricciones lo permiten. No prometer actualizaciones garantizadas, tiempo real continuo o soporte en cualquier iPhone.
- Apple Watch opcional posterior: estado básico, saludo, cuidado rápido, widgets/complicaciones y sincronización; no desarrollarlo antes del núcleo. No asumir que el usuario tiene Watch.

## 22.3. Almacenamiento y sincronización iCloud

- V1 completamente local, sin cuenta; datos sobreviven a cierre/arranque y actualización.
- Exportación manual de copia de seguridad versionada, importación local con validación y confirmación; nunca sobreescribir la partida actual antes de validar.
- iCloud/CloudKit opcional, fase avanzada, con entitlements y testing reales. No activar si el equipo no está configurado. No prometer recuperación tras desinstalar si solo hay copia local.
- Si se habilita sync: estrategia de resolución de conflictos explícita, no sumar saldos de dos snapshots, evitar duplicaciones mediante IDs y ledger, elegir versión consistente o pedir decisión para conflictos destructivos. No borrar si falta red.
- Mostrar último guardado y estado local/iCloud auténtico; botón de exportar.
- Evitar guardar todo como preferencias de usuario; separar configuración ligera de data de juego.
- Seguridad: no secretos en código, usar Keychain únicamente para credenciales si necesarias; ninguna API externa base.

# 23. Arquitectura técnica recomendada

## 23.1. Proyecto

Preferencia: nativo iOS, Swift con SwiftUI + SpriteKit en SpriteView. Elige deployment target razonable tras inspeccionar Xcode y device; sugerencia iOS 18+ si todas las APIs necesarias soportadas y el usuario no indica compatibilidad anterior. No usar una PWA ni WebView como sustitución silenciosa. No requerir Unity/Unreal ni backend, salvo justificación técnica y consentimiento posterior. Mantener dependencias mínimas.

Estructura sugerida:
- App/ (entrypoint, dependencies, app lifecycle, navigation, settings)
- Domain/ (entities, rules, commands, results, pure simulation, tests)
- Simulation/ (time reconciliation, scheduler, evolution, AI, balance)
- Persistence/ (store, migrations, backup, transaction handling)
- Content/ (JSON/typed manifests, validators, localization)
- Features/Onboarding, Home, Care, Kitchen, Garden, Games, World, School, Career, Inventory, Shop, Craft, Social, Journal, Settings
- Rendering/ (SpriteKit scenes, assets, rig, animation controllers, camera, environment, interactions)
- Services/ (notifications, haptics, audio, clock, backups, support interfaces)
- Widgets/ (separate extension when ready)
- Tests/Unit, Tests/Integration, Tests/UI
- Assets.xcassets, Resources, Docs, scripts
- Packages/ optional local GameCore if improves testability.

Arquitectura de flujo:
1. Renderer/View emits GameCommand(actionID, timestamp, payload).
2. GameStore actor/MainActor facade loads current revision and reconciles.
3. GameEngine pure validates preconditions and returns new state/events.
4. Persist atomic revision and transaction ledger.
5. Publish state snapshot via Observable/ObservableObject appropriate to SDK.
6. UI updates, scene animation, haptic/audio side effects based on events.
7. NotificationService reschedules independently; failure does not invalidate saved game.
8. Consume presentation events with acknowledgment so that animations don't reaward state.

No duplicar fuentes de verdad (SpriteKit no tiene hambre propia distinta de la UI, widget no guarda su propia partida). No usar timers dentro de cada vista para la misma necesidad.

## 23.2. Datos y entidades

Modelo conceptual (adaptar a almacenamiento elegido):
- GameSave: schemaVersion, gameID, contentVersion, revision, createdAt, lastSimulatedAt, maxObservedTime, rngState, activePetID, playMode, timePolicy, playerSettings, wallet, inventory, home, pets, quests, achievements, travel, journal, ledger, world, backups metadata.
- Pet: id, name, pronouns, birthday, effectiveAge, stage, formID, genome, rngState, needs, healthStates, traits, preferences, bondCurrent, bondXP, totalXP, skills, habits, relationshipIDs, currentActivity, sleepState, lastCareEvents, evolutionHistory, placedRoom, generationID, status.
- NeedState: satiety, hydration, energy, happiness, hygiene, comfort, social, health, stimulation, bathroomComfort.
- CareEvent: id, petID, type, startedAt, dueAt, resolvedAt, response, severity, context.
- GameAction: UUID, type, petID, itemID optional, targetID optional, timestamp, validated payload.
- ItemDefinition: stableID, localizedTitleKey, category, effects, price, sprite, stackBehavior, compatibility, recipeRefs, rarity, useAction.
- InventoryEntry: itemID, quantity, instanceID/variant optional, acquiredAt, equipped/placedRef, source.
- LedgerEntry: transactionID, timestamp, currencyDelta, itemDeltas, reason, sourceID, previousRevision, newRevision.
- SkillProgress: skillID, XP, level computed, unlockedTalents, practiceHistory.
- EvolutionDefinition: formID, compatibleLineages, stage, eligibility predicates, scoring weights, variantConfig, animations, baseTraits.
- Genome: loci with valid alleles, seed, inheritedFrom.
- Relationship: npcID/petID, affinity, knownPreferences, meetings, events, unlockedStory.
- MissionDefinition/Progress: objective, trigger, thresholds, reward, repeatPolicy, periodKey, completedAt, claimedTransactionID.
- AchievementProgress: achievementID, condition, progression, awardedAt, transactionID.
- TravelInstance: id, routeID, start/end timestamps, seed, resources, state, resolvedEvents, rewardClaimID.
- PlantInstance: id, definitionID, plantedAt, wateredAt, stage, harvestState, genome/variant, season.
- Home: rooms, unlockedRooms, placements, presets, accessFlags.
- JournalEntry: eventID, timestamp, petID, type, metadata, optional imageReference, flags.
- Settings: language, notifications, sound, haptics, accessibility, sleepSchedule, careMode, privacyOptions, seasonMode.
- ScheduledEvent: eventID, kind, dueAt, deterministic payload, resolution status; separate simulated events from local notification requests.

Persist enum values with stable string identifiers, not ordinal fragile. Use clear bounds, default values for old versions, migrations and validation of references. JSON content data versioned separate from saves; migrations de IDs when replacing assets.

## 23.3. Motor de reglas

Implementar comandos tipo:
createEgg, hatch, renamePet, feed, giveWater, petGesture, startSleep, wake, bath, toilet, cleanRoom, useToy, completeMiniGame, claimReward, cook, plant, waterPlant, harvest, craft, buy, sell, equip, placeFurniture, moveFurniture, visitNPC, gift, startTrip, resolveTrip, chooseEvent, study, practiceSkill, chooseCareer, completeJob, adopt, beginLegacy, updateSettings, startCareMode, advanceTime.

Cada comando:
- Reconciliar a instante correcto.
- Validar ID, rango, estado, accesibilidad, edad, inventario, saldo y cooldown.
- Calcular efectos con reglas de configuración.
- Devolver error tipado si falla; sin cambios parciales.
- Aplicar estado y eventos en una transacción.
- Persistir, emitir snapshot y efectos.
- Tolerar repetición idempotente si actionID ya registrado.

RNG: generador pseudoaleatorio seedable, persistible y testeable. No llamar random() desde vistas para decisiones de juego. Aleatoriedad visual separada y no afecta a recompensas.
Clock: protocolo ClockService/TimeProvider con now, implementación real y fake clock para pruebas. No llamar Date() indiscriminadamente en reglas.
Config: tipos explícitos, defaults seguros, validador para referencias, rangos, precios, tasas, calendarios, XP, recetas, evolución. Script que compruebe que cada item, zona, misión y receta referenciada existe.

## 23.4. Base de datos

Elegir una opción fiable. Para V1 se admite snapshot Codable escrito atómicamente a Application Support + copias rotatorias + ledger acotado, si el tamaño y concurrencia son aceptables; o SwiftData si aporta migraciones y consultas robustas sin complejidad excesiva. Documentar la decisión.

- Nunca sobrescribir la única copia antes de validar nueva.
- Serializar escrituras. Guardado transaccional y recovery si ocurre crash entre etapas.
- Backup de última versión válida, checksum/manifest si procede.
- Si archivo está corrupto, intentar copia anterior y avisar claramente; jamás reset silencioso.
- Migraciones versionadas con fixtures de saves antiguos y pruebas.
- Export/import con tamaño, schema, referencias, seguridad de paths y rangos validados. Sin ejecutar código importado.
- Registro acotado/compactado después de garantizar idempotencia. Mantener contadores y momentos históricos importantes; no crecer un log infinito por cada frame.
- Fotos/activos generados de álbum como archivos separados con referencias y límites; limpieza de huérfanos con cuidado.
- UI de reset: confirmación explícita de pérdida, copia previa opcional; no ejecutar por toques accidentales.

# 24. Performance, batería, accesibilidad, privacidad y calidad

- Objetivo de carga en frío rápida y retorno instantáneo al juego; medir con Instruments o métricas disponibles, no afirmar resultados sin datos.
- Mantener un SpriteKit scene cuando sea apropiado; descargar escenas pesadas que no se muestran. Utilizar atlas, reutilizar nodos, texturas a tamaño adecuado y preloading selectivo.
- Desactivar render cuando app no visible, Reduce Motion y en condiciones de ahorro. No usar polling de red.
- Controlar memoria de sprites; perfiles de tamaño de activos; resolución suficiente para pantallas Retina, evitando texturas enormes sin motivo.
- Minijuegos terminan/pausan bien al entrar una llamada, bloquear pantalla, cambiar app o recibir aviso.
- El audio se detiene o adapta ante interrupciones y respeta modo silencio según preferencias.
- Gestos no provocan scroll accidental o navegación incoherente.
- Offline total en modo base, probar con modo avión.
- Datos privados locales; no publicidad, analítica remota, tracking ni SDKs innecesarios. Si se agrega analítica opt-in, usar eventos agregados mínimos y no incluir nombre de persona, fotos ni audio.
- Configuración de privacidad describe qué se guarda, exportación y borrado. No declarar App Privacy ni publicar sin verificar requisitos vigentes.
- No pedir fecha de nacimiento real, contacto, dirección, ubicación exacta o permisos sensibles para jugar.
- En caso de soporte de menores, no chat libre online, no contactos de desconocidos, no exposición de datos, no compras.
- Voz y textos claros, traducción correcta. Formatos fecha/unidades según localización; sin texto incrustado en sprites cuando pueda ser localizable.
- Hit targets cómodos, etiquetas accesibles, información no dependiente de color, alternativas a gestos de precisión, tamaño de texto adaptable en menús.
- Ajustes: dificultad, movimiento, vibración, contraste, sonido, horas, texto, idioma, modo de cuidado y backup.
- Registrar errores en consola o logs locales sin información sensible ni spam. Reportar problemas accionables.

# 25. Multiplayer opcional, no dependencia del núcleo

Primera versión offline: relaciones con NPCs, visitas y regalos del barrio. Esto debe ser plenamente jugable sin conexión. No construir un servidor antes de verificar que el usuario lo quiere.

Fase opcional:
- Códigos/QR de invitación o snapshots compartibles voluntariamente; no publicar identificadores o fotos sin confirmación.
- Intercambio local vía mecanismos compatibles (p. ej. MultipeerConnectivity solo tras probar permisos y entitlements).
- Visitas asíncronas: recibir copia visual y perfil limitado. No entregar acceso de escritura al save ajeno.
- Juegos cooperativos o retos amistosos.
- Regalos y comercio seguro: origen, transactionID, confirmación, límites y protección contra duplicados. Si es offline entre usuarios, no prometer prevención absoluta frente a manipulación de archivos.
- Generaciones con compañero de amigo si ambas partes consienten; genes compartidos sin datos personales.
- Rankings opcionales de minijuegos, no de bienestar o «mejor cuidador».
- Sin chat libre, sin contenido no moderado, sin nombres ofensivos públicos; si se amplía a red real, documentar moderación, coste, privacidad, autenticación, control de abuso, protección de menores y sincronización.
- No codificar credenciales ni introducir costes de nube inadvertidos. No habilitar features fantasma de multiplayer.

# 26. Contenido cuantitativo y criterios de profundidad

Definir un catálogo inicial implementado por fases, con assets originales funcionales. No generar cientos de entries que solo cambian una palabra. Cada contenido debe tener utilidad, aspecto y comportamiento diferenciados.

Objetivos acumulados de producto completo (no afirmar que están ya implementados):
- 3 huevos/linajes iniciales, 33 formas de crecimiento base, 50+ formas con expansiones y muchas combinaciones cosméticas por genes.
- 10 necesidades principales y varios estados emocionales.
- 14 rasgos latentes, 12–16 arquetipos, preferencias descubiertas.
- 100 niveles + vínculo y 16 habilidades.
- 20 minijuegos con reglas y controles distintos.
- 40 alimentos funcionales iniciales, 100+ como meta; 30 recetas culinarias como primera expansión.
- 12 plantas iniciales y expansión a 30.
- 10 profesiones y diferentes rangos.
- 12 zonas explorables, cada una con actividades, recursos y escenas.
- 8–12 NPCs originales, relaciones y misiones.
- 8–10 habitaciones y editor.
- 60+ muebles, 40+ prendas/accesorios, posteriormente 150/120.
- 25 recetas de artesanía inicialmente; 70+ meta.
- 50 logros iniciales, 150+ meta.
- 40 misiones de historia distribuidas en regiones objetivo.
- 4 festivales, cumpleaños, eventos cotidianos y secretos.
- Álbum, enciclopedia, diario, historia familiar, backups.
- Todos los estados vitales y animaciones de mayor importancia implementados antes de introducir contenido decorativo excesivo.

Requisito de catálogo: cada ficha incluye stableID, claves localizadas, descripción útil, sprite/arte, requisitos, interacciones, fuentes de obtención y reglas. Validar assets faltantes y referencias rotas automáticamente.

# 27. Plan de desarrollo por hitos verificables

No empieces por las 20 pantallas y no programes AR o iCloud antes de confirmar que una criatura puede sobrevivir, aprender y evolucionar con guardado fiable.

### Fase 0 — Base
- Inspección, estrategia técnica, repo, targets, estructura de docs, CI local si posible, fake clock, manifest de contenidos y reglas.
- Crear build que abre pantalla de prototipo interactivo.
- Criterio: compila en Xcode/simulador disponible; documentación del entorno y comando reproducible.

### Fase 1 — Mascota realmente viva
- Huevo, nacimiento, personaje original animado, casa de dos habitaciones mínimas, tiempo real, necesidades básicas, alimento/agua, cariño, higiene, sueño, guardado, restauración, 1 minijuego jugable, primer nivel y transformación inicial.
- Pruebas de cerrar/reabrir, 8 h, 24 h y 7 d, cambio de reloj, recompensas duplicadas, modo sereno.
- Criterio: flujo completo jugable, no mockups, sin red.

### Fase 2 — Profundidad vital
- Todas las necesidades y clínica ficticia, horarios, modos, rasgos, gustos, vínculo, hábitos, IA de conducta, etapas de crecimiento y ramas iniciales, diarios y notificaciones locales.
- Primer catálogo real de formas y eventos.
- Criterio: dos mascotas con diferente cuidado muestran rasgos y evolución diferenciados, con tests reproducibles.

### Fase 3 — Juegos y progresión
- Motor de XP 1–100, economía, inventario, tienda, 6 minijuegos, misiones, logros iniciales, árbol de habilidades.
- Criterio: XP consistente, 6 juegos jugables, ledger sin duplicación, economía simulada 30 días.

### Fase 4 — Casa y actividades
- Más habitaciones, editor, armario, cocina, recetas, huerto, artesanía, escuela, oficios básicos y hábitos autónomos.
- Criterio: se puede decorar, vestir, cultivar, cocinar y fabricar; guardar y reabrir preserva todo; no colisiones bloqueantes.

### Fase 5 — Mundo y legado
- 3 zonas explorables inicialmente y ampliación progresiva, excursiones asíncronas, biomas, NPCs, regalos, historia local, clima/estaciones, álbum, genealogía, adopción o generación nueva y santuario.
- Criterio: viaje puede continuar con app cerrada; retorno/recompensas una sola vez; una generación nueva conserva recuerdos anteriores.

### Fase 6 — Contenido y pulido
- Completar catálogo de criaturas, habitaciones, profesiones, minijuegos, regiones, eventos, alimentos y objetos hasta objetivos aprobados.
- Revisar diseño con capturas reales de iPhone, corregir visuales, animaciones, arte, rendimiento, localización y accesibilidad.
- Criterio: pruebas de juego a corto/largo plazo, estabilidad y contenido efectivamente disponible, no placeholders.

### Fase 7 — Integraciones Apple
- Widget de inicio y bloqueo, App Intents y shortcuts; opcionales iCloud, Game Center, Live Activity finita o AR tras validar dispositivos y permisos.
- Criterio: widgets muestran snapshot coherente, acciones no duplican transacciones, ausencia de permisos no rompe juego.
- Si faltan capacidades de signing, deja núcleo íntegro y explica pasos para activarlas. No uses servicios de pago sin permiso.

### Fase 8 — Preparación para distribución personal
- Build Release, signing local manual con Apple ID/equipo autorizado, instalación/simulador, exportación de datos, README de instalación.
- Documentar configuración real, limitaciones, tamaño, duración estimada de assets pendientes y features.
- Si se quiere App Store más adelante: revisar requisitos actuales, privacidad, licencias, capturas, icono, clasificación, pruebas, aprobación y costes. No asumir publicar ni crear cuentas.
- No subir a App Store, TestFlight, GitHub remoto o servicios cloud sin solicitud explícita.

# 28. QA exhaustivo y criterios de aceptación

Cada sistema nuevo necesita pruebas unitarias para reglas, pruebas de integración para save/acciones y una prueba de UI o manual de flujo. Crear fixtures y scripts de simulación para reproducir escenarios.

## 28.1. Tiempo y persistencia

- Crear huevo, cerrar antes de nacer, abrir después: eclosión una vez.
- Cerrar durante evolución/animación: al reabrir, forma y XP correctos; no repetir recompensa.
- Cerrar durante compra, consumo, cosecha, minijuego o expedición: estado anterior o posterior íntegro, nunca mezcla.
- Reabrir tras 5 min, 8 h, 24 h, 7 d, 30 d y 365 d. Performance acotada y resultados coherentes.
- Comparar reconcile en varios bloques vs uno con mismos eventos.
- Cambio de hora adelante/atrás, cambio de zona, DST, fecha inválida, reloj congelado.
- Cambio de modo, pausa de vacaciones, cuidador y reanudación.
- Datos corruptos, almacenamiento lleno, permiso denegado, versión antigua, import inválido y migración.
- Sin servidor y con modo avión debe funcionar el núcleo.

## 28.2. Simulación

- Todos los valores finitos dentro de rangos, efectos por edad, recuperación y umbrales.
- La mascota predeterminada no sufre pérdida irreversible por ausencia. Salud de usuario no usada.
- Dormir 8 h recupera energía sin crisis artificial en modo habitual.
- Alimento básico y agua accesibles con cero monedas.
- Salud se recupera mediante cuidado ficticio sin bloqueo.
- Conducta autónoma no ejecuta acciones incompatibles con sueño, viaje o clínica.
- Eventos únicos al entrar/salir de necesidad crítica.
- Rutinas y eventos de temporada no se duplican al modificar reloj.
- Evolución determinista con inputs idénticos, distintas trayectorias con distintos perfiles.
- Todas las formas declaradas alcanzables mediante búsqueda/simulación de condiciones.
- Descendencia válida, rasgos compatibles, genealogía sin ciclos inválidos.

## 28.3. Economía, acciones e inventario

- Rechazar cantidades negativas, NaN, overflow, precio incorrecto, item desconocido, falta de requisitos.
- Repetir ActionID, MissionID, JourneyID: un consumo o pago.
- Comprar/vender/fabricar con recursos exactos y insuficientes.
- Equipar/colocar no duplica ni destruye item.
- Editor con bloqueos, colisiones, restauración y presets.
- XP con level-up múltiple y máximo.
- MiniGameResult imposible no genera monedas por bug interno.
- Balance de 7/30/90 días y prueba de crecimiento de save.
- Plantas y recetas completas, recompensas por misiones al cumplir condición real.

## 28.4. UX y gráficos

- Navegar todo sin pérdida de estado, botón atrás, cancelar y abrir otra habitación.
- Capturas de pantallas compactas y grandes de iPhone, light/dark, texto enorme, VoiceOver.
- Gestos de arrastre y navegación no interfieren; teclado de nombre no tapa campos.
- Personaje visible y consistente en cada habitación, accesorios compatibles; cero sprites de prueba visibles.
- Animaciones no bloquean acciones ni duplican eventos; FPS y memoria medidos.
- Pausa del render en background, interrupciones de audio, reanudación de minijuegos.
- Botones de acción y permisos denegados tienen explicación/fallback.
- Notificaciones agrupadas, horas silenciosas, reprogramación y cancelación correspondientes.
- Widget opcional: acciones idempotentes y datos actualizados según capacidad real de iOS.

## 28.5. Herramientas de desarrollo

Implementar un panel de debug **solo en Debug**, no visible en Release:
- Avanzar fake clock en unidades predefinidas.
- Crear criatura de etapa/formas distintas.
- Semillas RNG reproducibles y mostrar seed.
- Ajustar necesidades y XP, activar eventos, añadir items, inspeccionar ledger, resetear fixture.
- Simular cambio de fecha/ausencia.
- Validación de catálogo y assets, exportar un informe local.
- Mostrar métricas de reconciliación, cantidad de eventos y render.
- Opción de cargar escenarios de test sin tocar partida normal.
- Nunca incluir cheating panel en distribución Release.

# 29. Entregables que espero de Claude Code

- Proyecto abierto en Xcode, con fuentes completas y assets propios.
- Compilación funcional y tests ejecutados/documentados; no solamente fragmentos.
- README con requisitos de Xcode, cómo abrir, ejecutar en simulador y mi iPhone, selección de equipo de desarrollo, signing y limitaciones.
- Arquitectura, documentación de simulación, reglas, catálogo, fases y decisiones.
- Archivos de contenido editables, con validadores y datos de ejemplo reales.
- Arte original y inventario de licencias/autores; si se usan generadores de imágenes, requieren autorización/capacidad real del entorno y revisión de individualidad, consistencia y formatos. No fingir que Claude creó recursos que no están en el proyecto.
- Animaciones, minijuegos y escenas funcionales de cada fase.
- Backup/import/export probado.
- Lista de funciones: implementadas y verificadas, implementadas sin poder probar en dispositivo, pendientes, bloqueadas.
- Capturas y/o vídeo de ejecución real cuando el entorno lo permita; no representar mockups como captura de producto terminado.
- Comando de build/tests comprobado. No inventar scheme o nombre de target. Usa el nombre real descubierto.
- Plan de próximos pasos y backlog sin features falsas.
- Instalación en iPhone: guía específica para conectar iPhone a Mac con Xcode, seleccionar el dispositivo y equipo de desarrollo, firmar la app, activar Developer Mode si iOS lo requiere y ejecutar. Si se requiere cuenta Apple Developer para alguna capacidad/distribución, documentar coste/requisito actual verificado, no asumir que es indispensable para probar localmente. No habilitar firmas o publicar sin aprobación.

# 30. Instrucción inmediata para empezar

Antes de producir código indiscriminadamente, inspecciona el entorno. En el repositorio crea todos los archivos de documentación y el inventario de requisitos. Resume en un máximo de 10 líneas:
- arquitectura escogida;
- target y disponibilidad de Xcode;
- cómo implementar simulación offline;
- dirección artística y pipeline de activos;
- primer conjunto de pantallas y sistemas;
- limitaciones técnicas reales;
- qué fase implementas ahora.

Después empieza a programar. No te quedes esperando mi confirmación si no falta una decisión esencial. Prioriza que en la primera fase pueda instalar la aplicación en mi iPhone, elegir un huevo, verlo nacer, interactuar con una criatura original realmente animada, cuidarla y volver a abrir la app comprobando que recuerda su vida. Continúa por el roadmap y mantén las fases futuras documentadas.

Al finalizar cada fase dime qué puedo probar exactamente, qué pruebas has ejecutado, qué queda sin verificar y cuál es el siguiente ticket. Si los recursos de contexto se agotan, conserva el proyecto y los estados; no me obligues a empezar desde cero. El objetivo completo es el conjunto de esta especificación, no una aplicación vacía con las secciones dibujadas.

---

# ANEXO A — Referencias de investigación (para contexto, no para reproducir contenido)

Estas referencias documentan mecánicas generales que se han tenido en cuenta al redactar la especificación. No hay que recrear los productos o importar sus activos. Las cifras de NIDO, las especies inventadas y sus reglas son propuestas originales, sujetas a balance. No se afirma que se hayan leído todas las guías existentes en Internet.

- Bandai, guía/manual de Original Tamagotchi: atención, necesidades, edad, salud, higiene, descanso y desarrollo según cuidados. https://tamagotchi-official.com/manual/toy/original/Original_st_webmanual.pdf
- FAQ oficial Original (ES): eclosión, formas de crecimiento y atención. https://tamagotchi-official.com/es/series/original/faq/
- Bandai, manual de Tamagotchi Connection (ES): amistades, regalos, moneda interna y generaciones. https://tamagotchi-official.com/manual/toy/connection/connection_web_manual_IS_ES.pdf
- Manual Connection V4 alojado por TamaPlanet: escuela, habilidades, oficios y encargos. https://tamaplanet.com/images/docs/Tama_Manuals/tama_v4.pdf
- Bandai, manual Tamagotchi Uni (ES): cuidados ampliados, etapas, accesorios, habitaciones, juegos, artesanía. https://tamagotchi-official.com/manual/toy/uni/Uni_WEB_IS_ES.pdf
- Bandai, guía oficial Uni: personalidad, gustos, decoración, paseos, fabricación, encuentros y viajes. https://tamagotchi-official.com/us/news/02_86/
- Guía no oficial de Uni: ejemplos de organización de crecimiento, gustos, descubrimiento y registros. https://jordan-heath.github.io/TamagotchiUniGuide/
- Bandai, Tamagotchi Pix: actividades de fotografía, cocina, juego, amistades y profesiones. https://www.bandai.com/brands/tamagotchi/tamagotchi-pix/tamagotchi-pix-nature-green
- Bandai, Tamagotchi On: herencia de rasgos, árbol genealógico y generaciones. https://www.bandai.com/tamagotchi-on-magic-purple
- Bandai, Tamagotchi Paradise: cuidado a escalas, biomas, formas condicionadas por entorno y herencia; sistema de laboratorios y colecciones. https://tamagotchi-official.com/us/series/paradise/news/01_1010/
- Outfit7, descripción de su género de mascotas virtuales: rutinas e interacción durante el crecimiento. https://talkingtom.com/about
- Apple, SpriteKit: render de juego 2D y animación. https://developer.apple.com/documentation/spritekit
- Apple, SpriteView: integración de escenas SpriteKit y SwiftUI. https://developer.apple.com/documentation/spritekit/spriteview
- Apple, estrategias de ejecución en segundo plano: iOS decide qué runtime concede; reconciliar estado con tiempo persistido. https://developer.apple.com/documentation/backgroundtasks/choosing-background-strategies-for-your-app
- Apple, WidgetKit e interactividad de widgets y Live Activities mediante App Intents: https://developer.apple.com/documentation/widgetkit/adding-interactivity-to-widgets-and-live-activities

# ANEXO B — Lista de comprobación de diseño de contenido

Cada vez que se añada una función, preguntarse:
1. ¿La criatura puede mostrarlo con expresión o acción real?
2. ¿Se desbloquea de forma intuitiva y se puede usar?
3. ¿Tiene efecto y reglas verificables?
4. ¿Se guarda y recupera correctamente?
5. ¿Existen alternativas accesibles y offline?
6. ¿La economía y el tiempo resisten duplicaciones?
7. ¿El jugador gana variedad o vínculo sin tener que repetir una tarea vacía?
8. ¿Se integra visualmente con el universo original?
9. ¿Se ha probado realmente?
10. ¿Está marcada en el roadmap con su estado real?

# FIN DEL PROMPT
