# Decisiones

La más reciente manda. «Jaime» indica que la tomó la persona dueña del proyecto.

| # | Decisión | Motivo |
| --- | --- | --- |
| 1 | App web en Safari, no nativa (Jaime) | Se trabaja y se juega solo desde el teléfono, sin Mac ni instaladores |
| 2 | Codex hace el arte; aquí no se modelan criaturas ni escenarios (Jaime) | Una única dirección artística |
| 3 | Los diálogos vienen de `DialogueSystem` (Jaime) | Los lleva Codex |
| 4 | Cozy V2 no se integra hasta `READY.json` con `status: ready` (Jaime) | Evitar mezclar arte a medias |
| 5 | Conservar el motor en Swift y compilarlo a WebAssembly | Ya tenía sus pruebas; reescribirlo en JavaScript habría costado fallos nuevos. Coste: 3,9 MB de descarga inicial |
| 6 | El navegador no decide valores | Una sola fuente de reglas y pruebas sin navegador |
| 7 | Paquetes de arte por prioridad | Cozy V2 puede llegar por partes sin romper lo que ya funciona |
| 8 | Medir el suelo sobre la geometría | Un escenario nuevo funciona sin preparar una malla de colisión |
| 9 | Ilustrar el prólogo y los hogares | Petición de Jaime: no solo texto. Son ilustraciones de presentación, no habitaciones fingidas |
| 10 | Avisar en cada hogar sin escena propia | No prometer un entorno que aún no existe |
| 11 | Sin notificaciones con la app cerrada | Exigen servidor; no se simulan |
| 12 | `scripts/paquete.py` convierte los GLB a glTF en JSON | Hay alojamientos que no sirven archivos `.glb` |

| 13 | El enlace del juego es GitHub Pages, no un artefacto (Jaime) | `https://marinayjaime.github.io/Tamagotchi/`, desde `claude/amazing-archimedes-5o7kr6` |
| 14 | Las partículas de `weather.js` se usan solo como polen, hojas y luciérnagas | El juego no tiene meteorología; lluvia o nieve serían un dato falso |
| 15 | Copia sin conexión por partida, no de todo el paquete | Cozy V2 pesa 104 MB; bajarlo entero sin pedirlo gastaría datos y espacio del teléfono |
| 16 | Los modelos y materiales de Cozy V2 no se retocan; se ajustan luz y cámara | El color es de Codex. Las paredes de Mistwood y Starlit Grove son muy oscuras también en sus vistas previas |

## Pendientes de Jaime
- Nombre definitivo.

## Clínica (27-12-2026)
- Ningún malestar aparece por azar: cada uno sale de una causa que se ve en la clínica («Conviene vigilar») antes de que ocurra. Los números están en `balance.json` → `clinic`.
- Solo hay uno a la vez. Sin cuidados se pasa solo cuando la causa desaparece; nunca lleva a una pérdida ni cuesta semillas.
- No está en recién nacidos. En modo sereno, la ausencia no puede causar ninguno.
- El nombre del malestar no llega a la interfaz hasta terminar la revisión.
- `DialogueSystem` no tiene frases propias para la clínica. Se usan `need_health` y `need_recovered`, que encajan. **Pendiente de Codex**, si se quieren: malestar, revisión, cuidado equivocado, cuidado acertado y cepillado.
- Los dibujos de los instrumentos son iconos de interfaz; Cozy V2 puede sustituirlos. (sustituidos por esculturas propias; ver «Comida y objetos»)

## Costumbres y escenas (27-12-2026)
- Una práctica cuenta como mucho una vez cada 3 o 6 horas: repetir seguido no enseña más.
- Una costumbre recupera menos que el cuidado y tiene pausa, para que siga haciendo falta el cuidador. No da experiencia.
- Las escenas solo ocurren con el cuidador presente. Si tocaba una durante la ausencia, espera a la vuelta.
- La hora y la elección salen del azar guardado en la partida: recargar no las cambia. El regalo de semillas es como mucho uno al día.
- Lo que se lee en esas escenas es un aviso de interfaz, no la voz de la criatura. **Pendiente de Codex**, si se quieren frases: costumbre aprendida, actuar por su cuenta y cada escena.

## Bosque de memoria (27-12-2026)
- Tres niveles de 4, 6 y 8 parejas y 120 segundos. El tiempo no corre mientras se enseñan las cartas. Fallar no resta.
- El motor no envía a la pantalla lo que hay en una carta tapada.
- Cada minijuego tiene su propia recarga de premio, así que con dos se gana más al día. El simulador de economía solo cuenta el primero: **hay que revisarlo** cuando haya más juegos.
- Los símbolos son dibujos de interfaz. Codex puede sustituirlos en `Web/js/ui.js`.

## Misiones y medallas (27-12-2026)
- Son opcionales y no hay rachas. Lo cumplido y no recogido se cobra solo al cambiar el día o la semana.
- Solo cuenta lo que hace el cuidador; lo que la criatura hace por su cuenta no completa misiones. Acariciar o jugar sin pausa tampoco.
- Las del día salen de la partida y la fecha: recargar o retrasar el reloj no las cambia. Ninguna pide provocar una necesidad.
- Las medallas no dan semillas y ninguna premia enfermar, descuidar ni ensuciar. Las partidas anteriores reciben las suyas sin avisos.
- **Economía** (`nido-sim`, 30 días, dos minijuegos, sin comprar nada): 1540, 3168 y 5554 semillas según se juegue poco, medio o mucho; las misiones ponen entre 431 y 446. Sobran semillas para lo que hay en venta: hay que ajustar premios o precios al añadir muebles y ropa.

## Jardín de colores y premios compartidos (27-12-2026)
- Tablero de 6 × 7, 18 movimientos y tres encargos de 13. Va por movimientos, sin reloj. En partidas simuladas se gana el 5 % con cadenas de 3, el 46 % con cadenas de 4, el 61 % con 5 y casi siempre con cadenas largas. Perder también da premio.
- Todos los minijuegos comparten una recarga de semillas y XP: cuatro partidas con premio completo, que se recuperan en 8 horas; después, el 25 %. La diversión y la energía siguen contando por juego.
- Con tres juegos la simulación de 30 días da 2014, 4584 y 5739 semillas (poco, medio, mucho). Sin recarga común, jugar mucho daba 7249.

## Habilidades y talentos (27-12-2026)
- Solo existen las cinco que ya tienen actividad: agilidad, lógica, compañía, cuidado propio y orden. Las otras once del documento llegarán con sus sistemas; no se enseñan vacías.
- Cuenta el cuidado que hacía falta: bañar a quien está limpio o acariciar sin pausa no enseña. Pasada la práctica normal del día rinde cada vez menos, hasta cero. El nivel nunca baja.
- En los niveles 4 y 10 se elige uno de dos talentos. Se puede cambiar cada 20 horas sin perder práctica. Son mejoras del 10 al 50 %, en cosas distintas, para que ninguna sea obligatoria.
- En 30 días simulados la mejor habilidad llega al nivel 8, 13 o 15 según se juegue poco, medio o mucho.
- Las partidas anteriores empiezan con la mitad de lo que ya habían practicado, hasta el nivel 5.
- **Rama de arte**: desde hoy el usuario vigila la rama de Codex. No se comprueba de forma periódica; se integra cuando él avise y `READY.json` lo confirme.

## App nativa borrada (27-12-2026)
- Autorizado por Jaime. Fuera `App/`, `Nido.xcodeproj`, `project.yml`, `scripts/generar-proyecto.sh` y las pruebas en macOS. Sigue en el historial de git: el último commit que la contiene es `1abda92`.
- GitHub prueba el motor, la simulación, los recursos 3D y los textos. Las pruebas de navegador se ejecutan a mano (`scripts/navegador/`).

## Arte y mundo propios (27-12-2026)
- Jaime rechaza Cozy V2 («demasiado geométrico», «texturas de porcelana», «el jardín es patético») y decide: «Lo rehaces todo tú». El arte 3D pasa a hacerse aquí; los diálogos siguen siendo de Codex.
- **Una parcela por hogar, no habitaciones sueltas.** Las zonas (`home`, `kitchen`, `care`, `garden`) son sitios del mismo modelo. El motor exige las anclas; sin ellas rechaza el modelo.
- **Generado por código** (Python): 33 criaturas y 8 parcelas coherentes, retocables en bloque y sin licencias de terceros. A cambio, cada pieza se cambia en el código y no en un editor 3D.
- El pelo son capas dibujadas por la GPU, menos cuanto más lejos. Hay tres niveles de calidad y la app baja sola si no llega a 40 imágenes por segundo.
- La criatura se dibuja entre un 22 % y un 60 % más grande que su medida real: es la protagonista y de pequeña no se veía.
- `ArtDirection` y `ArtDirectionV2` siguen en el repositorio pero la app no los carga, salvo la hoja de estilo de la interfaz y las ilustraciones ya preparadas del prólogo.
- **Error de proceso que no se repite**: Cozy V2 se dio por bueno porque cargaba sin fallos. Ahora se ruedan escenas y se miran antes de publicar.

## La criatura vive sola y el dibujo es plano (27-12-2026)
- Jaime: «El personaje si yo clico en un sitio no tiene que ir. Tiene que vivir solo». Fuera las órdenes `area`, `go` y `tap` del motor. Los botones de lugares solo mueven la cámara, 14 segundos.
- Jaime: «se sigue sintiendo muy volumétrico», «de porcelana». Se acaba el pelo por capas y la luz realista: luz mate de dos tonos, trazo de tinta y sin brillos. La cámara mira de frente a la casa, sin esquina.
- Al empezar no se preguntan pronombres ni el nombre de quien cuida.
- **Guardado**: tres copias independientes. `localStorage` sola no basta: se comprobó matando el navegador. La prueba `condiciones cierre` lo repite a 0,15, 1,5 y 9 segundos.
- **Error de proceso que no se repite**: compilar el WebAssembly de forma incremental tras cambiar propiedades guardadas dio un motor que leía mal la memoria. Con esos cambios, siempre carpeta nueva en `NIDO_SCRATCH`.

## Puede morir (27-12-2026)
- Jaime: «el tamagotchi tiene que morir si es necesario y no se atienden sus necesidades». Contradice el documento maestro, que lo prohibía, y manda esto. Fuera el refugio.
- Simulado 30 días en modo estándar: sin nadie muere al día y medio; con una sola visita diaria vive, con descuidos; con dos o más vive bien. El modo Sereno sigue sin muerte.
- Las partidas anteriores empiezan a contar desde que se abren con esta versión: nadie muere por ausencias pasadas.
- No hay avisos con la app cerrada: harían falta un servidor y permiso de notificaciones.

## Cacas, luz, espacio y física (27-12-2026)
- Jaime: «que haga cacas y que haya que limpiarlo», «que no se solapen elementos NUNCA», «que todo tenga físicas».
- El intestino es del motor (`Engine/Gut.swift`, números en `balance.json`). El sitio exacto de cada caca lo elige la escena, donde hay hueco, y lo guarda la partida.
- La física es solo dibujo (`Web/js/physics.js`): no da ni quita nada en el juego.
- **Solapes**: no se comprueba a ojo. `solapes.py` tiene que dar 0 antes de subir parcelas nuevas. Admite 4,5 cm de apoyo y trata como una sola cosa las piedras de una misma roca, el puente, el árbol y el seto. Se mide el mundo quieto; una oreja o una cola en movimiento aún puede rozar un mueble.
- **Tamaño**: el radio máximo en el suelo es 0,44 y todos los sitios de la casa y el jardín son accesibles con él (`LotTests`).
- Sin botón de «recuperar partida anterior» en la despedida: deshacía la muerte.
- Sonido: Jaime oye la ducha como «un torrente». El agua se hace con gotas sueltas, nunca con ruido continuo; `sonido.js` falla si la ducha deja de ser gotas. El icono de necesidad sobre la cabeza, en vez de la palabra, le gusta: se queda.
- Habla: durante las primeras 24 horas (recién nacida y bebé) solo hace sonidos y dice palabras sueltas. Se propuso adelantarlo y Jaime lo descarta: «tiene lógica». No se cambia. Una frase suelta no lleva detrás ninguna coletilla de adulto: el motor las pega solo desde la etapa juvenil (Jaime vio a su bebé decir «Te mando un saludo suave»). Cambio hecho en `DialogueEngine.swift`, sin tocar ningún texto de Codex; lo vigila `testBabyAndChildSpeakTheirAge`.

## Vida propia y avance lento (27-12-2026)
- Jaime: «tiene que hacer actividades mientras yo no cuido de él», «no puede ser que en dos días haya hecho la mayoría de logros y medallas», «en cada etapa haya que hacer mil cosas».
- La vida propia es del motor (`Engine/Life.swift`, números en `balance.json` → `life`) y avanza también con la app cerrada, con su propio azar: no cambia ninguna otra decisión del juego.
- **Las necesidades van delante**: con una crítica, enferma o dormida no empieza nada y suelta lo que tenga entre manos.
- Lo maduro espera dos horas y media antes de que lo recoja sola, por si quiere cogerlo quien juega.
- **Crecer pide edad y tareas.** Con la edad cumplida y la lista a medias se queda en su etapa, sin castigo. Se cuenta lo hecho en toda la partida.
- `rehearse` prepara escenas para rodarlas y solo existe en modo depuración.
- **Comida y objetos**: Jaime los vio «patéticos, geométricos y sin alma». Ya no se montan con esferas y cajas: se esculpen con campos de distancia (`sculpt.py`), que dejan fundir formas, arrugar, trenzar y poner cara. La misma escultura da el dibujo del menú y la pieza de la escena, así no pueden desentonar.

## Fácil de entender, complejo por dentro

- Jaime: «No se entiende cómo debe ser el progreso. Los menús son muy difíciles de entender. Tiene que ser fácil de entender pero compleja». Había nueve pestañas, cuatro botones sin nombre y cinco sistemas de progreso a la vez.
- **Una sola cosa que hacer**: `Guide.swift` elige el siguiente paso (cuerpo, premio, huerto, tarea de etapa, encargo) y solo propone lo que funciona en ese momento. La pantalla lo enseña en una tarjeta con un botón. JavaScript no decide nada.
- **Una sola explicación para crecer**: dos barras, «Vivir cosas» y «Cumplir la edad». El anillo del retrato es la media de las dos. De las tareas se enseñan tres posibles ahora; el resto, si se pide.
- **Cuatro menús con nombre**: Camino, Casa, Álbum y Ajustes. Nada se ha quitado: oficios, habilidades y costumbres están en «Aprende», dentro de su ficha.
- Tocar un bancal abre solo ese bancal.
- **Sonidos que se repiten**: suenan enteros al empezar la faena, se apagan y luego asoman de vez en cuando. Las pisadas son casi inaudibles y la cámara ya no suena.
- Un recién nacido puede jugar: era una de sus tareas para crecer y el juego no se lo permitía.

## El huerto cuesta y se trabaja con el dedo
- Jaime: «Los iconos de sembrar y de huerto son pésimos. Tiene que ser súper gustoso hacer todo. No puede ser que sin conseguir recursos pueda sembrar».
- **Nada sale gratis**: cavar un bancal gasta fibra y arcilla, y sembrar gasta un sobre de esa planta. Los sobres se compran con semillas doradas, los trae la criatura de sus paseos o salen de guardar simiente al cosechar (a cambio de parte de la cosecha). Los precios y costes están en `balance.json` y `catalog.json`.
- **Dos nombres para dos cosas**: «semillas doradas» es la moneda y «sobres» lo que se siembra. Antes las dos eran «semillas».
- **Con el dedo**: la cámara baja al bancal y se rasca la costra, se siembra hoyo a hoyo, se pasea la regadera y se tira de cada planta (`Web/js/chores.js`). Solo al terminar se manda una orden al motor: dejarlo a medias no gasta nada. Con teclado, el botón hace la faena entera.
- La calidad depende de cómo se ha cuidado la planta: estrellas y cosecha las calcula `Life.swift`.
- La tierra sin cavar es una costra seca en 3D; se nota a simple vista cuál está lista.

## La ficha que se abre al tocar su nombre (27-12-2026)
- Tres pestañas que responden a una pregunta cada una: «Cómo está», «Qué sabe» y «Cómo es».
- Lo primero es siempre lo que hace falta ahora, con su botón. Si no hace falta nada, dice qué será lo próximo y dentro de cuánto. Ese tiempo lo calcula el motor (`Profile.swift`) con el ritmo del momento: si duerme o sale a jugar, cambia.
- Las necesidades se leen por color y por palabras («Aguanta 3 h»); el porcentaje solo sale al tocar una.
- Cada habilidad tiene su página: con qué mejora, cuánto da cada cosa, el tope de práctica de hoy y sus dos talentos.
- El carácter y los gustos se enseñan con lo que el motor ya guardaba; la ficha no añade valores nuevos a la partida.

## La casa se decora y crece (27-12-2026)
- Jaime: «La casa tiene que tener un modo edición», «un sistema de niveles para que cada vez te deje hacer la casa más grande», «posibilidad de poner paredes».
- La casa deja de ser un modelo cerrado: es un plano (`HomePlan`) de piezas, suelos, papeles y tramos de pared. La criatura camina, se sienta y duerme según ese plano, sin sitios escritos a mano.
- **Todo se comprueba en Swift** (`HomeCheck`, `HomeSpace`): nada se pisa, nada atraviesa una pared, y a la cama, la comida, el agua, la bañera y el retrete siempre se llega. Si algo falla, la casa no se guarda y se dice por qué.
- Subir de nivel cuesta encanto, estrellas en las estancias, materiales, semillas doradas y un rato de obra. La casa va de 13×11 a 19×17 baldosas.
- Una estancia bien puesta (dormitorio, baño, cocina…) tiene de una a cinco estrellas y un efecto pequeño: por ejemplo, dormir descansa algo más.
- Lo que se quita va al trastero; vender devuelve solo una parte.

## Vecinos (28-12-2026)
- Jaime: «Mi Tamagotchi tiene que recibir visitas de otros tamagotchis con regalos», «hacer amigos, posibilidad de visitar sus casas. Que con el tiempo las casas de mis amigos cambien».
- Son doce, cada uno con su forma, su hogar, sus gustos y cuatro planes. Aparecen poco a poco: el último, a partir del día 46.
- Son personajes del juego, no otras personas: no hay conexión entre jugadores ni sale ningún dato del móvil.
- Vienen de día, se quedan 35 minutos y nadie se enfada si no se les atiende. La amistad no baja.
- El cariño que se puede ganar al día tiene un tope; los favores y los planes, no. Diez corazones llevan meses.
- Con dos corazones se puede ir a su casa: 12 minutos, una vez al día, y hay algo escondido entre los muebles.
- Su casa sale de `VillageHouse.plan` con las mismas reglas que la propia. Mejora con los días, la amistad y cada plan cumplido.
- El reparto se define en `scripts/vecinos.py`, que escribe `balance.json`. Añade también sus encargos, medallas y tareas de crecer.
- No hablan: los diálogos son de Codex. Aquí solo hay rótulos de botones y avisos.

## Colección y regalos de nivel (28-12-2026)

- Ocho series de seis hallazgos. Salen al terminar lo que hace por su cuenta (pescar, mirar pájaros, trabajar el huerto…), así que coleccionar premia que tenga una vida variada, no tocar más la pantalla.
- Reparto 62/27/9/2 y suelo de compasión: tras nueve hallazgos sin nada raro, el siguiente lo es. Los repetidos dejan semillas. No hay compra ni forma de pagar por abrirlos.
- Medido en el simulador (75 días, cuidado normal): 34 de 48, a algo más de uno al día. Los extraordinarios quedan para meses.
- Una serie completa da una pieza de la casa y un 15 % más de práctica en su oficio. La colección es de la casa: pasa a la siguiente criatura.
- Cada nivel trae algo y se dice antes: semillas siempre, un sobre cada dos niveles y un mueble cada cinco.
- El motor web tiene tope de peso en `scripts/web.sh`: un `import Foundation` suelto lo cuadruplica.

## Un hogar, una casa: vuelta de diseño (28-12-2026)

- Jaime: «dale una vuelta más al diseño de todo el entorno y del interior de las casas. Tiene que ser complejo y trabajado todo». Los ocho hogares eran la misma casa con otros colores.
- Fuera, cada uno tiene su casita, farolillos, valla, puente, camino, segundo árbol, dos rincones en el prado y un horizonte propio (`ArtStudio/estilo.py`).
- Dentro, trece muebles y todos los remates (tejas, aleros, jardineras, pomos, felpudo) tienen ocho modelos (`estilo_muebles.py`). **La huella es la misma en los ocho**, así que un plano vale en cualquier hogar; la marca el modelo de Claro de la Bruma y las alturas de `home.json` son las del más alto.
- Cada bioma empieza con su distribución: tres planos y sus espejos, con cuatro cosas propias (`HomePlan.starts`). Solo se aplica al crear la criatura; quien ya tiene casa la conserva. La diferencia de encanto entre biomas es menor de 30 puntos.
- Lo que hace tiene que verse: `scripts/navegador/vista.js` mide desde la cámara cuánto queda tapada en cada sitio de la casa y falla si pasa de la mitad. Por eso ningún mueble alto va delante de la mesa.
- Dormir sin sueño ya no se puede (energía de 80 o más), y acostarla y despertarla seguido cuenta una sola vez cada 90 minutos.
- «Que no se solapen elementos nunca»: `solapes.py` da 0 en los ocho.
- Presupuesto: ninguna parcela pasa de 222.000 triángulos.

## Estreno: partida nueva (28-12-2026)

- Jaime: «cuando hayas acabado de aplicar todos los cambios elimina la partida que tengo en curso». La partida vive en su móvil, así que la retira la propia app al abrirse (`vault.premiere`): borra las tres copias y el historial de lo empezado antes del 28-12-2026 a las 03:20 UTC.
- Ocurre una sola vez por navegador, y nunca toca una partida posterior.

## Estaciones y tiempo (28-12-2026)

- Jaime eligió que el tiempo cambie lo que ya existe, sin menú nuevo. Se ve en la escena y en un círculo junto al nombre, que abre el Huerto.
- El tiempo lo inventa el juego a partir de la partida (`GameCore/Sky`): no usa ubicación ni internet y sale igual al volver a abrir.
- En Ajustes se elige hemisferio norte, sur o una estación por semana. Por defecto, norte.
- La lluvia riega el huerto; la nieve cuaja, cubre tejado y jardín y se derrite. Dentro de la casa no entra nada.
- Cada estación tiene un cultivo, una receta, actividades, seis hallazgos y un mueble. Todo vuelve al año siguiente: nada se pierde por no entrar. Quien quiera ir más deprisa tiene la opción semanal.
- Los hogares mágicos conservan su color y cambian poco: flores en primavera, hojas en otoño y nieve en invierno. El Bosque Ámbar es siempre naranja.
- Medido en el simulador (75 días, cuidado diario): 42 de 72 hallazgos.
- El guardado no cambia de versión: los campos nuevos son opcionales.

## Presentación de una historia nueva (28-12-2026)

- Jaime: «cuando vas a empezar una historia nueva, la intro esté extremadamente trabajada. Ahora es bastante cutre con dibujos cutres de cada sitio». Se retiran la portada y los tres dibujos del relato; las ocho láminas de los hogares quedan solo como fondo de los minijuegos.
- Toda la presentación es la escena 3D del juego (`Web/js/cine.js`): un valle de ocho islas sobre las nubes, con un nido en el centro (`ArtStudio/valley.py`). Se elige hogar girando el valle con el dedo.
- Al elegir, la cámara baja entre nubes al hogar de verdad, con la casa con la que se empezará (orden `premiere` del motor, que no crea partida). Las tres crías esperan en el jardín; la elegida responde al escribir su nombre.
- Acaba en el huevo, en su cama, y el juego sigue desde esa misma cámara, sin corte.
- Los textos narrativos no cambian: son los del paquete de diálogos.
- Con movimiento reducido no hay giros ni planos en marcha.

## Más juego activo (28-12-2026)

- Jaime pidió tres juegos ligados a lo que la criatura ya hace (pescar, cocinar y tocar) y cuidados arrastrando el dedo.
- Los tres juegos ocurren en un sitio propio en 3D (`ArtStudio/juegos.py`, `Web/js/playset.js`) con la criatura de la partida. Las reglas están en Swift (`MiniGames/FishingGame`, `ChoirGame`, `CookGame`), que recibe el gesto y devuelve lo que pasa.
- Lo que se consigue se queda: los peces en su cuaderno, las canciones las toca ella luego con el laúd, y el plato va a la despensa y gasta ingredientes de verdad. Sin ingredientes se puede hacer una sopa de prueba, que no da comida.
- Comparten la recarga de premios con los demás minijuegos: tener más juegos no da más semillas al día.
- Baño y dientes a mano valen lo mismo que los de siempre más un poco de confort y vínculo. Si se dejan a medias, ella termina sola. Con movimiento reducido se usa el cuidado de siempre.
- Al frotar, el motor limita cuánto se limpia por segundo: agitar el dedo a lo loco no va más deprisa.

## Salir de casa (28-12-2026)

- Jaime pidió «un bosque, una playa o un mercado, con historias que duran varios días». Son tres sitios enteros en 3D (`ArtStudio/salidas.py`, `Web/js/outdoors.js`), iguales para los ocho hogares; solo cambian con la estación, el tiempo y la hora.
- Hay un paseo al día por sitio, de media hora. Cada paseo da para cuatro sitios sueltos (uno más por cada historia acabada en ese sitio) y, aparte, para el capítulo de hoy.
- Seis historias, dos por sitio y 32 capítulos. Cada capítulo cierra un día: el siguiente no se abre hasta mañana. Algunos piden algo del huerto, de la cocina, del taller o una canción, y cinco solo se pueden hacer al anochecer.
- Lo que se hace fuera se queda: el puente, el faro pintado, la tortuga libre o el tiovivo en marcha siguen ahí en cada visita. Al acabar una historia se gana un recuerdo para la casa, que no se compra ni se vende.
- Las historias se cuentan con la escena y con rótulos de función. Aquí no se escriben diálogos: si se quieren frases, son de Codex.
- No hay castigo por no ir ni por dejar una historia a medias.
- La tortuga no aparece hasta que se la puede ayudar.
- Primero se descarga el sitio y después se gasta el paseo: sin conexión no se pierde nada.

## Editor de la casa, segunda versión (28-12-2026)

Jaime: «es extremadamente agobiante y no se entiende nada». El primero enseñaba a la vez cuatro pestañas, once categorías, precios, ventas, encanto y estrellas, y tapaba un tercio de la pantalla.

- **Un paso cada vez.** Al entrar hay tres botones: Añadir, Pintar y Paredes. Lo demás aparece cuando hace falta y se cierra con «Hecho». «Guardar casa» solo sale si hay cambios.
- **Los muebles se cogen directamente**: tocar acerca la vista, arrastrar mueve. Las alfombras hay que tocarlas antes, porque ocupan media habitación. Si donde se suelta no cabe, se queda en el hueco más cercano. Soltar en el panel de abajo guarda la pieza.
- **Se prueba antes de pagar.** Un mueble, suelo o papel que no es suyo se ve ya puesto en casa y entonces se compra o se quita. El motor sigue cobrando y validando; el borrador solo pasa por alto que falta comprar lo que está a prueba.
- **Pintar va por habitaciones**: se toca una y se elige suelo o papel. Baldosa a baldosa queda como opción.
- **Paredes desde arriba**, con los muebles aplanados como en un plano. «Habitación» levanta los lados de esquina a esquina y busca para la puerta un sitio desde el que se siga llegando a todo.
- El encanto solo aparece cuando cambia. El detalle por estancias está en «Tu casa», plegado.

## Fluidez y sonido: medir antes de recortar (28-12-2026)

- «Prueba del móvil» apunta en el propio aparato imágenes por segundo y tirones de cada sitio, errores de la página y sonidos que no gustan. No envía nada: el informe sale por captura o copiándolo.
- La calidad bajaba y ya no volvía a subir. Ahora sube cuando sobra margen, y si al subir vuelve a ir lento espera cada vez más antes de reintentar.
- En ahorro de batería el navegador puede limitar a 30 por segundo. Antes eso se tomaba por lentitud y dejaba el juego borroso sin ganar nada; ahora se reconoce por el ritmo regular y se recupera la nitidez.
- Descartado: partir bosque y mercado en franjas para no dibujar lo que queda fuera. La imagen salía idéntica, pero ahorraba entre un 2 y un 5 % y pasaba de 38 a 90 órdenes de dibujo.

## Paperwood V5: de 3D a papel ilustrado (28-12-2026)

Jaime: «Quiero sustituir completamente la estética 3D anterior por esta nueva estética 2D ilustrada» y «No quiero que el juego termine mezclando estéticas 2D y 3D». Sustituye a todo lo anterior sobre modelos, luz, contorno y muebles esculpidos.

- **Sobre el juego real.** El motor, las reglas, los diálogos y el guardado no cambian de forma: la partida que hubiera sigue valiendo.
- **three.js se queda como mesa de montaje**: cámara fija, láminas y recortes de papel. Así siguen valiendo las colisiones, las rutas y las interacciones del motor, y no hay modelos que cargar. Los muebles se ordenan por su huella, no por su dibujo.
- **Los dibujos de Codex se usan tal cual**: tres hogares, tres jardines, 150 piezas, 20 suelos y papeles y 12 criaturas. Las criaturas se deforman como papel para moverse; ojos y boca se separan para parpadear y hablar.
- **Lo que no venía se ha pintado con sus texturas**: cinco hogares y jardines, estanque, cocina, salidas, cultivos, obras, comida, herramientas y 21 formas (derivadas de las 12 de su familia). Si Codex lo entrega, sustituye a lo nuestro.
- Los dibujos de Codex traen un solo punto de vista. Por eso la casa se mira desde dos esquinas, que son la misma lámina en espejo, y no se gira libremente.
- La casa ampliable y las paredes propias se dibujan dentro de la lámina con sus suelos, papeles y molduras, porque el editor permite plantas que una ilustración fija no puede traer.
- Los modelos 3D, su taller y los guiones que los fotografiaban se han retirado: `Art/` pasa de 71 a 32 MB. Están en el historial, hasta `757e145`.

## Rediseño: simulador de vida tranquilo (28-12-2026)

Jaime: «simulador de vida cozy, contemplativo y de progresión lenta». El detalle está en `REDISENO.md`. Sustituye a lo anterior sobre necesidades, muerte, niveles, misiones, medallas, materiales y minijuegos.

- **Se apaga, no se borra.** Los sistemas antiguos siguen en Swift, inactivos cuando la partida tiene `cozy`. Así las partidas de antes se siguen leyendo y la versión estable no se queda sin pruebas. El JavaScript, los estilos y los guiones de la interfaz anterior sí se han quitado: están en el commit `45f1e59`.
- **Una moneda y nueve cultivos.** Con el tope de tres cosechas, quien entra una vez al día ganaba seis veces menos que quien entra seis. Los cultivos lentos dan más por visita y los rápidos más por hora.
- **Las tiendas no cierran del todo.** Fuera de horario falta el tendero, pero se puede comprar. Un horario estricto dejaría fuera a quien solo juega de noche.
- **Textos narrativos.** Jaime pidió introducción, cartas y conversaciones; van en `story.json` y `Web/i18n/cuentos.es.json` y los dicen los vecinos o el narrador. Lo que dice la criatura sigue siendo de Codex (`DialogueSystem`), sin cambios, y las primeras 24 horas solo hace sonidos.
- **La casa de Codex se ve entera.** De salida no hay suelo ni papel encima de la lámina: pintar es una elección. Lo mismo en tiendas y casas de vecinos, que ya no llevan tabiques.
- **Las piezas de exterior van al prado**, en ocho sitios fijos. En el jardín tapaban los bancales.
- **Al entrar en casa la criatura está dentro.** Con la casa vacía casi todos sus sitios favoritos caían fuera y se estrenaba la casa sin nadie.
- **Solo español.** La historia está escrita en español; el inglés se oculta hasta que exista la traducción entera.
- **La partida antigua no se toca.** La versión nueva guarda aparte y copia la anterior solo si quien juega lo pide.
- **La versión anterior se retira** (28-12-2026, Jaime: «borremos la anterior y nos quedamos con esta»). La dirección principal abre el rediseño y `/nuevo/` sirve lo mismo. Las partidas antiguas guardadas en cada aparato no se borran: se ofrecen al llegar.
- **Repaso visual del 28-12-2026.** La nieve toma la luz de lo que tapa y casi no cuaja en lo que tiene color: antes blanqueaba el dibujo. La cámara de casa enseña la casa entera. En el jardín la criatura va a 0,6 de su tamaño de sala, el de la puerta. De noche las lámparas alumbran la sala, los muebles y a quien esté dentro por igual.
- **De visita, nadie tapa a quien recibe ni sale al jardín**, que desde una tienda no se ve. Lo que se vende para la pared se cuelga en los puntos de `shops.list[].walls`, donde la lámina tiene pared lisa.
- **Regalos, hallazgos y muñeco de nieve van en suelo libre**, lejos de los bancales y del arco. Lo que falta en el álbum se ve en silueta, sin nombre hasta verlo en una tienda.
- **Cada vecino es su propia lámina** (Codex, `ArtDirectionVecinos/`). Antes los 16 salían de cinco láminas recoloreadas. El dibujo no se retoca: se usa la variante sin cara y encima van ojos y boca en las coordenadas de `vecinos.json`; el movimiento lo pone el motor doblando la lámina. La altura es la que da Codex respecto a Brumel.
- **El motor los llama por su nombre**: `form` es el `id` del vecino. Las partidas guardan el vecino, no la lámina, así que no cambian.
- **Ningún letrero, globo, regalo ni hallazgo se pone encima de un vecino.** En los paseos se quedan a su lado, a la distancia que piden las dos láminas, y dentro de la pantalla.
- **Cuatro piezas y una estrella por tienda** (28-12-2026, Jaime), al principio cada 24 horas y ahora cada 6. Antes eran entre cuatro y siete, y las raras duraban dos días. La estrella cuesta al menos 500 semillas y sale primero; las otras cuatro son más baratas que ella. Las partidas con el género antiguo se ponen al día una vez al abrirlas.
- **Los precios no se ven hasta tocar la pieza** (28-12-2026, Jaime). Tampoco en la lista «Hoy hay».
- **Tiendas y casas ajenas son láminas enteras de Codex** (`ArtDirectionComercios/`), copiadas byte a byte. `rooms.json` guarda en metros por dónde se anda, dónde espera quien recibe, por dónde se entra y los huecos de venta; sale de `localizaciones.json` con `ArtStudio/paper/locales.py`. Sustituye a los planos con muebles y a los ganchos de pared de `cozy.json`.
- **Cinco huecos por tienda.** Codex dibujó 7, 4, 5, 6 y 5; se usan cinco porque Jaime pidió cuatro piezas y una estrella. Al café le faltaba uno: el quinto está puesto aquí, sobre suelo libre. Tampoco hay carteles de precio, aunque `INTEGRATION.md` los menciona.
- **La mercancía se enseña a escala de tienda.** Lo de mesa y los juguetes, en un taburete; lo de pared y las ventanas, en un caballete con el lienzo en blanco; lo pequeño, hasta 1,6 veces su tamaño de casa. Nada pasa de lo que cabe en su hueco. Al venderse algo queda el hueco y lo demás no se mueve.
- **Las casas de los vecinos ya no cambian con su historia.** Las piezas que iban ganando están pintadas en la lámina desde el principio.
- **Encuadre.** De pie se ve el 67 % del ancho de la lámina. Lo que falta por arriba y por abajo es la propia lámina reflejada y desenfocada. Dentro no llueve ni nieva.

### Escenas fijas (28-12-2026)

- **Ningún personaje camina nunca** (Jaime). Contradice el documento maestro (caminar, trotar, seguir el dedo) y manda esto. Se han quitado las rutas, los paseos, los pasos y sus sonidos. Los gestos `Walk` y `Run` siguen en los datos de cada forma porque el motor comprueba que existan, pero nada los usa.
- **500 semillas por cosecha desde el primer día** (Jaime, 29-12-2026). Se había puesto cada 2 horas pero con 32, y no se avanzaba. Para que siga habiendo metas, Jaime aprobó ese mismo día subir solo las ampliaciones (20 000–130 000) y los muebles raros (9 000–21 000); lo pequeño no cambia.
- **Cosecha cada 2 horas y tiendas cada 6** (Jaime). Con todos los cultivos iguales en tiempo desaparece la elección rápido o lento: queda una mejora detrás de otra, más fácil de entender.
- **La lámina de casa es la de Codex entera.** Antes se recortaba por su silueta y se pegaba sobre un prado: quedaba resaltada y sin tejado. Alrededor sigue el paisaje con trozos de sus propias láminas (`hogares.py`).
- **Se coloca en el suelo dibujado, no en una cuadrícula** (`HomeShell`): el contorno del suelo y los muros está medido en cada lámina. Con ello se van los tabiques (se devuelve lo que costaron) y el botón de ver desde otra esquina, y el suelo y el papel son los mismos en toda la casa. Las guirnaldas se recogen para caber en muros cortos.
- **Amberwood, cloudisles, crystaloasis, dewmeadow y snowlantern** usaron una de las tres casas vacías de Codex hasta el 29-12-2026; ya tienen lámina propia (`ArtDirectionHomes/`).

### Poses y casas propias (29-12-2026)

- **Una pose es una ilustración entera.** No se le mueven brazos ni cara: solo respira un poco. Con ella no se dibuja nada en la mano. Las doce formas dibujadas prestan sus poses a sus parientes, con el mismo filtro de color.
- **Qué pose toca lo decide Swift** (`Vignettes.swift`, `cozy.json`): hora, carácter, sitio y número de visitas. Dentro del mismo rato no cambia; JavaScript solo la enseña.
- **La planta antigua se distingue de la nueva** por el sufijo `.v5` en `plan.shell`. Al abrir, cada pieza va al sitio equivalente más cercano y la que no quepa vuelve al baúl.
- **El suelo de las cinco casas es redondeado**, como lo dibujó Codex. Se coloca en todo él, pero no es una base cuadrada como la que comentó Jaime al enseñar Tsuki's Odyssey. Cambiarlo es cosa de la lámina.
- **Los puestos de la plaza, el bosque y la playa se eligen mirando la lámina** (`POSTS` en `outdoors.js`). Calcularlos con el mapa del suelo los dejaba encima del tiovivo o dentro del claro, porque ese mapa no sabe qué hay dibujado encima.

### Piloto V6: Dewmeadow (29-12-2026)

- **El prototipo de Codex no sustituye nada.** De `NIDOV6/` se usan láminas, objetos y diseño; cantidades, estado y reglas siguen en Swift.
- **La casa V6 es otra planta (`dewmeadow.v6`) con su propia cámara**: más baja y girada 0,738 rad, medida sobre la lámina. Las demás casas conservan la suya. Jardín, prado e interiores de vecinos de la Pradera siguen con la lámina V5.
- **No hay botón de planta.** El mueble va a la planta donde está el dedo.
- **Cuatro caras solo donde Codex las ha dibujado** y solo en la casa V6. No se deforma ningún frente para fingir un costado. La vista diagonal queda para miniaturas.
- **El móvil y la barra son iguales en todos los biomas**: dos interfaces distintas según la casa confundirían. El mapa queda a un toque más que antes.
- **Sellos sin racha.** La hoja se rellena con días jugados, seguidos o no. Contradice a cualquier calendario diario que caduque: aquí no se castiga la ausencia. Se cuenta por fecha local y atrasar el reloj no da otro.
- **Momentos sale de la partida, no de un servicio.** Cada publicación se calcula con la partida, el día y la franja, así que no cambia al recargar. Las frases están en `scripts/momentos.py`; se guardan solo los «me gusta».
- **Durante la llegada la primera tienda está abierta a cualquier hora.**

### Tanda 1 de muebles cardinales y ajustes de Jaime (29-12-2026)

- **La cosecha no se acumula** (Jaime). Espera una sola, se tarde lo que se tarde. La cesta grande deja de venderse y se devuelve lo pagado. Consecuencia medida: quien entra tres veces al día avanza unas 3,5 veces más despacio.
- **Las tiendas no tienen horario** (Jaime). Siempre abiertas y con su dueño. Las horas de cada tendero solo deciden dónde se le ve cuando no está atendiendo a quien juega.
- **De noche, dentro de casa y en las tiendas hay poca luz** (Jaime). La luz de interior (`cosy` en `LIGHTS`) baja y cada farol o fuego pintado alumbra su rincón. Dónde están lo dice `Art/paper/faroles.json`, puesto a mano: buscarlos por color confundía papeles y cojines con llamas.
- **Las salas ya no se desenfocan por arriba y por abajo** (Jaime): lo que falta de lámina sigue nítido, en espejo. A los lados, en apaisado, el desenfoque se queda porque el espejo parecía otra sala igual. Si en un iPhone con iOS 26 sigue viéndose una franja difusa tras el reloj, la pone el sistema en las aplicaciones instaladas y una web no puede quitarla sin que haya que reinstalar el icono; se probó a tapar con una tira lisa y quedaba peor.
- **Las cuatro caras son dato, no código.** `muebles.py` lee cada `index.json` de `NIDOV6/`; lo que el índice no trae (asiento, espalda) se apunta en `caras.json`. Una tanda nueva no toca el motor.
- **Al arrimar un mueble a un muro se gira solo** para darle la espalda (`HomePlan.leaned`). Quien quiera otra cara, pulsa Girar.
- **La capa `-front` va por delante de la criatura y el mueble por detrás.** Dentro de un mueble no se dibuja lo que lleve en la mano.
- **Los retratos se hacen siempre con la misma medida.** Los hechos dentro de la casa V6 heredaban el estirado de su cámara y la cara salía baja.
- **Se publica siempre en la dirección principal y nunca más en `/nuevo/`** (Jaime). La carpeta se queda como estaba en la 0.5.0; no se borra porque alguien pudo añadirla a su pantalla de inicio y ahí tendría su partida.
- **Lo que se mueve está recortado, no deformado** (`Web/js/vivo.js`, `ArtStudio/paper/vivo.py`). Todas las piezas de una lámina se dibujan de una vez y las mueve la tarjeta gráfica; el fondo de debajo está repuesto. Antes ondulaba la lámina entera y parecía de gelatina.
- **El ruido de la lámina sale de una textura.** Calcularlo punto a punto era lo más caro de la escena: la casa se pinta ahora en 78 ms y no en 96 (Chromium sin tarjeta gráfica; solo sirve para comparar). El prado sube de 50 a 57 porque ahora tiene árboles y agua vivos.
- **La hora de la luz es la del reloj del móvil**; los momentos del día los sigue poniendo el motor. `Stage.setHour` solo funde uno con otro.
- **El jardín de la Pradera del Rocío sigue siendo la lámina V5 de Codex**: no hay lámina V6 de huerto y no se inventa una.
- **Al decorar manda lo que se ve en la pantalla** (`Decor.foot`). La planta y el sitio salen de dónde apoya la pieza en el dibujo; fuera del suelo, del borde que se vea más cerca del dedo. Calcularlo con el rayo y un rectángulo mandaba las piezas a la otra punta de la casa.
- **Coger un mueble no acerca la vista** en las casas dibujadas: hay que ver a dónde se lleva.
- **Los muebles de cuatro caras se inclinan con el suelo de la casa V6** (`House.leaf`, `House.foot_`). `NIDOV6/README.md` pide no deformar los muebles verticales para forzar perspectiva, pero Jaime los vio despegados de la pared y manda eso. Se inclinan, no se redibujan ni se les añaden caras; siguen siendo las cuatro vistas rectas. Una pieza que deba quedarse recta lleva `level` en sus datos; hoy ninguna.
- **La capa de la casa V6 lleva dos medidas**: en rojo, dónde cae sombra; en verde, qué tapa lo de detrás. El suelo del altillo recibe sombra y a la vez tapa la planta baja.
