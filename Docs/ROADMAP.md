# Hoja de ruta

Estados: **hecho** (programado y con la prueba indicada ejecutada), **parcial**, **pendiente**, **fuera** (imposible en web).
«Navegador» significa Chromium con tamaño de móvil. **Nada se ha probado aún en un iPhone real.**

## Rediseño (`Docs/REDISENO.md`)
| Tarea | Estado | Prueba ejecutada |
| --- | --- | --- |
| Economía de una moneda, huerto que crece solo, precios y ampliaciones | hecho | Swift; simulación de 1, 3 y 6 visitas al día (`scripts/economia.py`) |
| Cinco tiendas con existencias fijas por día, encargos y tarro fuera de horario | hecho | Swift (recargar y atrasar el reloj no cambian nada) y navegador |
| Llegada ilustrada con los diez pasos pedidos; se puede cerrar en cualquiera | hecho | Navegador (`llegada.js`, `reanudar.js`), tres casas |
| Historia de 90 días: 66 escenas y 18 cartas | hecho | Swift (condiciones y orden) y 30 días en navegador. **Los días 31 a 90 solo se han comprobado en Swift** |
| Casa vacía, editor, suelos y papeles, ampliaciones, piezas en el prado | hecho | Swift y navegador |
| Álbum de 150 piezas, diario, vecinos, cartas, mapa de ocho biomas | hecho | Navegador (`vuelta.js`, 390×844 y 320×568) |
| Criatura autónoma sin castigos: sale, usa lo que se compra y vuelve | hecho | Swift y navegador |
| Motor 2.5D de Codex en hogares, jardines, prados, tiendas y paseos | hecho | Las 11 pruebas de `Render25D` y comparación antes/después de los ocho biomas |
| Traer la partida de la versión anterior sin tocarla | hecho | Swift y navegador (`antigua.js`) |
| Safari en un iPhone real: fluidez, sonido, teclado e instalación | **pendiente** | |
| Traducción al inglés de la historia | pendiente | |

Límites conocidos del arte: cinco hogares, sus jardines, los paseos y 21 criaturas están derivados de las láminas de Codex, no son originales suyos. En las praderas, un mueble pegado a la barandilla delantera queda medio tapado.

**Siguiente tarea:** probar en el iPhone y ajustar fluidez y sonido con lo que salga.

---

# Versión anterior (retirada; commit `45f1e59`)

Lo que sigue describe la versión que se retiró el 28-12-2026. En el rediseño, necesidades, clínica, muerte, niveles, misiones, medallas y minijuegos están apagados.

## Fase 0: base — hecho
| Tarea | Estado | Prueba ejecutada |
| --- | --- | --- |
| Motor puro con reloj y azar inyectables | hecho | Suite de Swift |
| Motor en WebAssembly y app web instalable | hecho | Navegador, sin conexión |
| Reglas y catálogo en JSON | hecho | Suite de Swift |

## Fase 1: mascota viva — hecho salvo prueba en iPhone
| Tarea | Estado | Prueba ejecutada |
| --- | --- | --- |
| Prólogo, hogar, linaje y nombres | hecho | Swift y navegador |
| Huevo, calor y nacimiento | hecho | Swift y navegador. El huevo es una luz hasta tener su modelo |
| Comer, beber, caricias, jugar, baño, aseo, dormir, limpiar | hecho | Swift y recorrido completo en navegador |
| 10 necesidades que se afectan entre sí, ausencias, cambio de reloj | hecho | Swift |
| Medidores a la vista y resumen al volver | hecho | Navegador |
| Estado grave, cuidados de urgencia, muerte, recuerdo y herencia | hecho | Swift, simulación de 30 días y navegador (`muerte.js`) |
| Guardado en tres copias que resiste el cierre de golpe, recuperación, copia, dos pestañas | hecho | Swift y navegador (cierre forzado a 0,15, 1,5 y 9 s). **Sin probar en un iPhone real** |
| Minijuego Rocío veloz | hecho | Swift y navegador |
| Minijuego Bosque de memoria y lista con récords | hecho | Swift y navegador |
| Caminar sin atravesar muebles y vivir a su aire por toda la casa | hecho | Swift y navegador, 8 hogares |
| Prueba en iPhone real | **pendiente** | |

## Fase 2: profundidad — parcial
| Tarea | Estado |
| --- | --- |
| Modos de cuidado, horarios, rasgos, gustos, vínculo, diario | hecho |
| 33 formas y evolución ramificada según el cuidado | hecho |
| Diálogos ligados a sucesos, recuerdos y personalidad | hecho |
| Clínica ficticia: 6 malestares con causa, revisión, cuidados, prevención e historial | hecho (Swift y navegador) |
| Baño y cepillado arrastrando, orden de juguetes y cama | pendiente |
| Cacas y pis: digestión, aviso, accidente, limpieza con el dedo, retrete, aprendizaje y consecuencias | hecho (Swift y navegador, `cacas.js`). **Sin probar en un iPhone real** |
| Física de juguetes, telas; sombras y faroles coherentes | hecho (navegador, `cacas.js`, `caminos.js`). **Sin probar en un iPhone real** |
| Costumbres (beber, comer, ordenar, cepillarse, aseo) y 5 escenas espontáneas según la personalidad | hecho (Swift y navegador) |
| Vida propia: 26 actividades, huerto, obras, cocina, cuadros y 8 oficios, también con la app cerrada | hecho (Swift y navegador). **Sin probar en un iPhone real** |
| Huerto con el dedo (cavar, sembrar, regar, quitar hierbas, cosechar) y materiales, sobres y simiente que cuestan | hecho (Swift y navegador, `faenas.js`). **Sin probar en un iPhone real** |
| Ficha del nombre: cómo está (y cuánto aguanta), qué sabe y cómo es | hecho (Swift y navegador, `ficha.js`). **Sin probar en un iPhone real** |
| Editor de la casa: 140 muebles, suelos y papeles por habitación, paredes, puertas y ventanas; 14 niveles de casa y 7 estancias con estrellas y efecto | hecho (Swift y navegador, `decorar.js`; segunda versión del editor, un paso cada vez, probada a 390×844, 320×568 y 844×390). **Sin probar en un iPhone real** |
| Etapas con lista de tareas y medallas largas | hecho (Swift y simulación) |
| Estaciones y tiempo: lluvia que riega, nieve que cuaja, niebla, viento y arcoíris; cultivos, actividades, hallazgos, muebles y vecinos de época | hecho (Swift y navegador, `tiempo.js`). El sonido de lluvia y viento no se ha escuchado. **Sin probar en un iPhone real** |
| Presentación: valle de islas, relato con las estaciones, hogar girando el valle, entrada en la casa real, crías, nombre y huevo sin cortes | hecho; probado en Chromium (`intro.js`: 390×844, 320×568, horizontal y movimiento reducido). **Sin probar en un iPhone real**: fluidez y memoria |
| Notificaciones con la app cerrada | fuera sin servidor |

## Fase 3: juegos y progresión — parcial
| Tarea | Estado |
| --- | --- |
| XP 1–100, monedas y registro sin duplicados | hecho |
| Tienda e inventario | parcial: comida |
| Misiones (inicio, día, semana) y 191 peldaños de medalla | hecho (Swift y navegador) |
| Historias de varios días: 6 historias y 32 capítulos en bosque, playa y mercado, con recuerdo para la casa | hecho (Swift y navegador, `salidas.js`). **Sin probar en un iPhone real** |
| Tercer minijuego, «Jardín de colores», y premios compartidos | hecho (Swift y navegador) |
| 5 habilidades (0–20) y 20 talentos | hecho (Swift y navegador) |
| Las otras 11 habilidades | pendiente: llegan con su actividad (cocina, huerto, pesca…) |
| Cuarto minijuego, «Latidos de luz» | hecho (Swift y navegador) |
| Pesca en el estanque, Coro de ranas y A la cazuela: escena propia en cada hogar, con la criatura dentro; cuaderno de 12 peces, canciones que luego toca en casa y platos que van a la despensa | hecho (Swift y navegador, `activos.js`). **Sin probar en un iPhone real**; el sonido no se ha escuchado |
| Bañarla y cepillarle los dientes con el dedo | hecho (Swift y navegador, `aseo.js`). **Sin probar en un iPhone real** |

## Fases 4 a 6 — pendientes
Armario, escuela, generaciones y ampliación de contenido. Del mundo explorable ya hay tres sitios: bosque, playa y mercado.

## Fase 7: integraciones de Apple — fuera
## Fase 8: distribución — sustituida por GitHub Pages

## Arte
| Tarea | Estado |
| --- | --- |
| Paperwood V5 (`e9cf82f`): todo el juego en papel ilustrado, sin modelos 3D | hecho; probado en Swift y en Chromium con tamaño de iPhone. **Sin probar en un iPhone real**: fluidez, memoria y Safari |
| Dibujos de Codex en uso: 3 hogares, 3 jardines, 150 muebles, 20 suelos y papeles, 12 formas | hecho |
| Lo que Codex no entrega (5 hogares y jardines, 8 prados, salidas, minijuegos, obras, cultivos, comida, huevo y 21 formas), pintado con los pinceles de `ArtStudio/paper` a partir de sus láminas | hecho; si Codex entrega el suyo, se sustituye |
| Menús con nombre, tarjeta «qué hacer ahora», Camino con dos barras, sonidos de sembrar y andar | hecho; probado en Chromium (390, 360, 320 y horizontal). Los sonidos se han medido, no escuchado |
| Casa editable con 14 niveles, estancias con estrellas y paredes | hecho; probado en Swift y en Chromium (390×844 y 320×568) |
| Vecinos: 12, con visitas, meriendas, regalos, paquetes, favores, planes y casas que se visitan y cambian | hecho; probado en Swift y en Chromium (`vecinos.js`). **Sin probar en un iPhone real** |
| Colección: 72 hallazgos en 12 series (4 de estación), y lo que trae cada nivel | hecho; probado en Swift y en Chromium (`hallazgos.js`, 390×844 y 320×568). **Sin probar en un iPhone real** |
| Salir de casa: bosque, playa y mercado, puesto que compra y vende, 6 recuerdos | hecho; probado en Swift y en Chromium (`salidas.js`, 390×844, 320×568 y 844×390, de día, de noche, con lluvia y nieve). **Sin probar en un iPhone real**: fluidez y memoria |
| «Prueba del móvil» en Ajustes: fluidez por sitio, avisos, sonidos marcados y copiar el informe; la calidad baja y sube sola y reconoce el límite de 30 por segundo del ahorro de batería | hecho; probado en Chromium con ritmos simulados (`medida.js`). **Falta el informe de un iPhone real** |
| Los 16 vecinos de Codex, cada uno con su lámina: gestos, tiendas, casas, visitas, paseos, conversaciones, cuaderno y cartas | hecho; probado en Swift (295 pruebas) y en Chromium (`llegada.js`; `vuelta.js` a 390×844, 320×568 y 844×390). **Sin probar en un iPhone real** |
| Las cinco tiendas y las dieciséis casas de vecinos de Codex, cada una con su lámina, su suelo, sus huecos de venta y sus anclajes | hecho; probado en Swift (296 pruebas) y en Chromium: tocar y comprar en las cinco tiendas, visitar las casas, lámina que no carga, `llegada.js` y `vuelta.js` a 390×844, 320×568 y 844×390. **Sin probar en un iPhone real** |
| Escenas fijas: nadie camina; viñetas según hora, carácter y circunstancias, y hoja de papel al cambiar | hecho; probado en Swift (293 pruebas) y en Chromium con el vigilante de movimiento (`llegada.js` en tres casas; `vuelta.js` en 390×844 y 844×390, con menús también en 320×568). **Sin probar en un iPhone real** |
| Casa de Codex entera en los ocho biomas y decorar en todo el suelo y los muros dibujados | hecho; probado en Swift (cada pieza cabe en cada casa recién estrenada) y en Chromium. **Sin probar en un iPhone real** |
| Cosecha de 500 semillas cada 2 horas y tiendas cada 6 | hecho; probado en Swift y simulado con `economia.py` |
| Retirada única de las partidas anteriores a esta versión | hecho; probado en Chromium (`estreno.js`) |
| Partidas de la versión de la cuadrícula: la casa pasa a la lámina entera al abrirlas | hecho; probado en Swift (301 pruebas, ocho casas) y en Chromium con `heredada.js` y partidas hechas con la versión anterior en cuatro casas. **Sin probar en un iPhone** |
| 112 poses de Codex: 64 de vecinos y 48 de la criatura, según hora, sitio, rutina y visitas | hecho; probado en Swift (307 pruebas) y en Chromium: las 64 y las 48 una a una, y en su rutina a tres horas. **Sin probar en Safari ni en un iPhone real** |
| Las cinco casas propias: suelo, muros, revestimientos, ampliaciones, oclusión y partidas anteriores | hecho; probado en Swift y en Chromium a 390×844 y 1440×900, con partidas hechas en la versión publicada en las cinco. **Sin probar en Safari ni en un iPhone real** |
| Piloto V6 en la Pradera del Rocío: casa de dos plantas, ocho muebles de cuatro caras, árboles y agua que responden, plaza nueva | hecho; probado en Swift y en Chromium (`llegada.js` de noche, `heredada.js` con una partida de la versión publicada, decorar en las dos plantas). **Sin probar en Safari ni en un iPhone real** |
| Mochila, martillo y móvil: mapa, recompensas, Momentos, colecciones, enciclopedia y correo | hecho; probado en Swift y en Chromium a 390×844, 320×568, 844×390 y 1280×800. **Sin probar en Safari ni en un iPhone real** |
| Tanda 1 de muebles de cuatro caras: 20 piezas, capas delanteras, arrimar a los muros y lector por datos para las siguientes | hecho; probado en Swift (321 pruebas), en Chromium (caras, muros de la planta baja, criatura dentro, partidas anteriores) y en WebKitGTK 2.52.6 (24 vistas y la criatura durmiendo en tres camas). Los muros del altillo, solo en Swift. **Sin probar en Safari de iOS** |
| Cosecha sin acumular, tiendas siempre abiertas, noche en los interiores y salas sin desenfoque | hecho; probado en Swift y en Chromium. **Sin probar en un iPhone real** |
| Pradera del Rocío: paisaje continuo, prado V6, capas vivas, agua, mariposas, luciérnagas y luz por hora | hecho; probado en Chromium (`llegada.js`, `reanudar.js`, `antigua.js`, `heredada.js` y `vuelta.js`, más casa, prado y plaza de día y de noche) y en WebKitGTK 2.52.6. **Sin probar en Safari de iPhone: los 60 fotogramas por segundo no están medidos** |
| Decorar: cada pieza queda donde se suelta, en las dos plantas y en los muros | hecho; probado arrastrando con el ratón en Chromium (`decorar.js`: ocho casas, partidas antiguas, 390×844, 320×568, 844×390 y 1280×800) y en WebKitGTK 2.52.6. **Sin probar en un iPhone real** |
| Muebles inclinados con la pared, barandilla y altillo que tapan lo de detrás | hecho; mirado en Chromium con las cuatro caras de once muebles y la criatura dentro, objetos encima y partidas antiguas. **Sin probar en un iPhone real** |
| V6 en los otros siete biomas y cuatro caras en el resto del catálogo | pendiente del visto bueno de Jaime al piloto y de los dibujos de Codex |

## Siguiente tarea
**Recibir el informe de «Prueba del móvil» de Jaime** y ajustar fluidez y sonidos con esos datos. Después, **F3-06, quinto minijuego**.
Antes, si es posible: probar en un iPhone la fluidez, el sonido y el teclado.
