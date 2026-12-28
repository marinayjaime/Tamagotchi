# NIDO: rediseño

Es la única versión desde el 28-12-2026: Jaime la probó y pidió retirar la anterior, que queda en el historial (commit `45f1e59`). Se publica desde `claude/amazing-archimedes-5o7kr6`.

## 1. En una frase

Una criatura se queda a vivir en una casa vacía de un pueblo pequeño. Quien juega recoge semillas, compra muebles en tiendas de verdad y va llenando la casa; todo lo demás ocurre solo.

Bucle: **recoger → curiosear en las tiendas → comprar → colocar → ver qué hace con ello**. Entre dos y cinco minutos. No hay nada que atender.

## 2. Auditoría

| Sistema | Decisión | Motivo |
|---|---|---|
| Hambre, sed, baño, higiene, digestión, cacas, suciedad | Fuera | Son obligaciones; contradicen el punto 10 |
| Salud, malestares, clínica, estado grave, muerte, homenajes | Fuera | Nada castiga la ausencia |
| Experiencia, niveles, habilidades, talentos, oficios | Fuera | Números que no se ven en el mundo |
| Misiones diarias y semanales, medallas, guía de «siguiente paso», tareas para crecer | Fuera | Listas de deberes. Crecer depende del tiempo |
| Materiales (madera, piedra, fibra, arcilla), sobres, comida, despensa, cocina, compost | Fuera | Una sola moneda |
| Regar, desherbar, abonar, cavar | Fuera como tareas; quedan como cosas que se le ve hacer | El dibujo ya existe y da vida |
| Minijuegos (lluvia, parejas, ritmo, pesca, cocina, coro) | Fuera de esta versión | Otra capa que aprender. Siguen en la versión estable |
| Encanto y estrellas de cada estancia | Fuera | Decorar no se puntúa |
| Caricias y vínculo | Quedan sin medidor | Se notan en lo que hace y dice |
| Actividades autónomas | Quedan y crecen | Son el centro: ahora dependen de los muebles que haya |
| Vecinos, amistad, visitas, casas de vecinos | Quedan | Corazones solo en el álbum; las tareas por capítulos pasan a ser historias |
| Bosque, playa, mercado | Quedan como lugares | Sin pasos, energía ni límite diario |
| Hallazgos (72 cosas en series) | Quedan | Son los «elementos naturales» del punto 3 |
| Obras del jardín (13) | Quedan | Se pagan con semillas y las construye ella |
| Estaciones, tiempo, hora | Quedan | |
| Diálogos de Codex | Quedan sin tocar | |
| Editor de la casa | Queda; compra fuera del editor | Comprar pasa en las tiendas |
| Evoluciones y ocho biomas | Quedan | |

## 3. Economía

Todos los números están en `cozy.json` y `home.json`; se simulan con `python3 scripts/economia.py`.

**Plantación.** Punto de partida pedido: 4 parcelas × 4 semillas cada 15 minutos, hasta tres cosechas guardadas (16 por cosecha, 48 como mucho). El tiempo sobrante no se pierde y nada se estropea.

**Problema encontrado en ese punto de partida.** Con tope de tres cosechas, quien entra una vez al día gana 48 semillas y quien entra seis, 288. Subir solo la cantidad agranda esa distancia. La solución son nueve cultivos: cuanto más tarda uno, más da por visita y menos por hora. Quien entra mucho planta rábanos; quien entra poco, calabazas. Es la única decisión de la plantación y se toma una vez.

| Cultivo | Minutos | Semillas por parcela | Cuesta |
|---|---|---|---|
| Rábano | 15 | 4 | — |
| Lechuga | 30 | 6 | 60 |
| Zanahoria | 45 | 8 | 140 |
| Fresa | 60 | 10 | 300 |
| Tomate | 90 | 12 | 700 |
| Maíz | 120 | 14 | 1 300 |
| Calabaza | 180 | 18 | 2 200 |
| Melón | 240 | 21 | 3 400 |
| Carambola | 300 | 24 | 5 000 |

Mejoras: quinta y sexta parcela (1 500 y 4 000) y cesta de cuatro y cinco cosechas (500 y 2 600).

**Otros ingresos.** Hallazgos (uno cada dos horas y media, hasta ocho esperando), encargos opcionales, regalos en cartas, vender muebles a mitad de precio.

**Precios.** Los pedidos: objetos pequeños 50–120, básicos 180–450, diseño 500–1 100, raros 1 500–3 500, ampliaciones 5 000–12 000. Tener una pieza de cada cuesta 106 700 semillas; con ampliaciones, jardín y plantación, unas 195 000.

**Resultado simulado** (mediana de 24 partidas, hitos en días, salida con 150 semillas; es una estimación con un jugador que gasta con sensatez, no una medida de jugadores reales):

| | 1 vez al día | 3 veces | 6 veces |
|---|---|---|---|
| Ingreso el día 1 / 7 / 30 | 114 / 238 / 470 | 222 / 668 / 1 026 | 474 / 1 068 / 1 336 |
| Primera pieza | el primer rato | el primer rato | el primer rato |
| 8 piezas | 13 | 5 | 4 |
| 25 piezas | 72 | 39 | 29 |
| Primera ampliación | 58 | 32 | 18 |
| 60 piezas | 146 | 88 | 68 |
| Casa al máximo | 162 | 100 | 78 |
| 120 piezas | 197 | 131 | 102 |

Jugar 16 horas seguidas el primer día da unas 1 150 semillas: seis o siete piezas, no la casa.

La simulación no cuenta los regalos de la historia ni las piezas repetidas (sillas, lámparas), que tiran en direcciones contrarias.

## 4. Comercios

| Tienda | Quién | Bioma | Horario | Se descubre | Vende |
|---|---|---|---|---|---|
| El Desván de la Marea | Coral | Cala Perla | 9–20 | Primer rato | Muebles de casa, baño, alfombras |
| La Tetera Coja (café) | Moka | Bosque Ámbar | 8–23 | Día 1 | Mesa, música, detalles; allí se conoce a los vecinos y se dejan encargos |
| El Invernadero | Trufa | Bosque Niebla | 8–19 | Día 2 | Plantas, luces, jardín; cultivos, parcelas y cesta |
| Taller Níspero | Níspero | Valle Farol | 10–19 | Día 4 | Madera, ventanas, suelos, papeles; ampliaciones y obras del jardín |
| Bazar de Media Luna | Astra | Arboleda Estrella | 17–1 | Día 7, de noche | Rarezas, cielo, antigüedades |

Cada una es un interior propio con sus muebles, su luz y su dueño dentro. Lo que se vende está puesto en la sala, sin letreros: el precio solo sale al tocar la pieza. Sobre la estrella flota una estrella. Fuera de horario la puerta sigue abierta y hay un tarro para dejar las semillas: así un horario da ambiente y no deja fuera a quien solo puede entrar de noche.

**Rotación.** Se decide con el azar guardado en la partida y el número de día: recargar no cambia nada y atrasar el reloj tampoco. Cada tienda tiene cinco piezas: cuatro normales y una estrella, que es siempre la más cara del día. Todo cambia a la vez cada 24 h, a las 5:00. Lo comprado deja su hueco hasta la reposición. Una pieza que hace tiempo que no sale tiene cada día más posibilidades, así que nada queda fuera para siempre. Lo que ya se ha visto se puede **encargar** por un 25 % más: llega en uno, dos o cuatro días.

**Catálogo.** Cada pieza tiene en `home.json` identificador, precio, rareza, tienda, colección, categoría, estación, medidas, usos y si va fuera. El nombre y la descripción van por identificador en los textos y el dibujo en `Art/`. Añadir una pieza es añadir una línea, un texto y un dibujo.

## 5. La casa

Empieza vacía y pequeña (9 × 9) y crece cinco veces hasta 19 × 17. En el prado hay ocho sitios para las piezas de exterior; el jardín es del huerto. Si no hay cama, duerme en el suelo hecha un ovillo; si no hay silla, se sienta en el suelo. Con cada pieza nueva aparece algo que antes no hacía, y la primera vez queda en el diario.

## 6. La criatura

Vive sola. Duerme de noche, sale a ratos (al café, a una tienda, al bosque, a la playa, a casa de alguien) y vuelve. Si no está en casa, la casa está vacía y el mapa enseña dónde anda; se puede ir a verla. Las primeras 24 horas solo hace sonidos y palabras sueltas. No enferma, no se pone triste por la ausencia y no pide nada.

## 7. Introducción

Sin pantallas de instrucciones. Cada paso es una escena en el sitio donde ocurre.

1. Noche y lluvia. Un farol en un camino; alguien pequeño con un hatillo. Se elige el nombre al leer la etiqueta del hatillo.
2. Tres luces en el valle: tres casas vacías que se prestan. Se elige una (bosque, pradera o cala), cada una con su arquitectura.
3. Amanece y se ve el paisaje.
4. La puerta. Dentro no hay nada: una ventana de luz en el suelo.
5. Moka llama con una bandeja de galletas quemadas. Cuenta la costumbre: la casa se presta a quien la necesita, y quien se va la deja mejor.
6. Le da un saquito con 150 semillas que dejó «quien vivió aquí antes».
7. Detrás, cuatro parcelas con rábanos ya crecidos: primera cosecha.
8. El Desván de Coral.
9. Se compra la primera pieza.
10. Se coloca. La estrena y se queda.

Se puede saltar en cualquier momento sin perder nada.

## 8. Los primeros 90 días

Un hilo recorre los tres meses: **quién vivió antes en la casa**. Cada ampliación descubre un rastro (una inicial en una viga, un dibujo tras el papel, una llave) y el pueblo se pone raro cuando se pregunta. Era Zafiro, que llega hacia el día 38 como viajera y no lo dice.

| Cuándo | Qué se abre |
|---|---|
| Primer rato | Casa, plantación, Coral, primera pieza |
| Día 1 | Una carta de Moka abre el café; el mapa |
| Días 2–6 | Trufa y el invernadero, el bosque, Níspero y el taller, Copo, los encargos |
| Días 7–13 | Astra y el bazar de noche, Kiwi, la playa, primera fiesta del pueblo |
| Días 14–30 | Perla, Brisa y el correo por el aire, las primeras casas de amigos, reforma |
| Días 31–60 | Tinta, Zafiro, rastros de la casa, tercer y cuarto bioma |
| Días 61–90 | Lira, los últimos biomas, la llave, la verdad de Zafiro, cena de todo el pueblo |
| Después | Estaciones, vecinos de temporada, colecciones, ampliaciones, historias que esperan una pieza o un tiempo concreto |

Nada caduca: si una escena no se ve, espera. Los plazos cuentan desde que se empieza, y como mucho llegan dos novedades al día para que quien vuelve tras un mes no reciba veinte cartas de golpe.

## 9. Motor 2.5D

`Render25D/` se importa tal cual y su luz, materiales, perfiles y reglas de profundidad son la fuente de verdad. El juego dibuja con WebGL, así que sus pases de sombra de silueta y de contacto se llevan a la GPU con la misma geometría. La vegetación de las láminas se separa en capas con profundidad propia. Mientras algo no esté verificado, se dibuja como antes.

## 10. Partidas anteriores

Los datos nuevos son opcionales y el esquema no cambia de versión. Una partida antigua conserva criatura, casa, muebles, semillas, amistades, hallazgos y diario; se le abren las cinco tiendas y no ve la introducción. La versión nueva guarda con otro nombre: probarla no toca la partida de la estable. Los suelos y papeles que venían puestos dejan ver la casa de Codex; los que se eligieron se conservan.

## 11. Riesgo principal

Al quitar obligaciones, volver depende solo de la curiosidad. Lo que la sostiene es el contenido: piezas, escenas y sitios. Con 150 piezas y unas 60 escenas hay para unos meses, no para años; los años dependen de seguir añadiendo catálogo e historias, y por eso ambas cosas son datos y no código.
