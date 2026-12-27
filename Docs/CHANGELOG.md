# Cambios

## 0.1.0 (sin publicar)

### Mundo nuevo (27-12-2026)
- Un solo mundo por hogar, en corte, con dormitorio, cocina, baño y jardín a la vista. La criatura va andando de un sitio a otro; ya no hay cambios de pantalla.
- Ocho parcelas y 33 criaturas nuevas, hechas en `ArtStudio/`: pelo de verdad, cabeza grande, ojos y boca que cambian de expresión, orejas y cola con inercia, y la mirada sigue al dedo.
- La cámara enseña la casa entera al empezar, se acerca en los cuidados, el huevo y el nacimiento, y se puede arrastrar, girar y ampliar.
- Ducha con chorros, espuma en la bañera y en la cabeza, vapor, burbujas y patito; al salir se sacude, gotea y da las gracias. Comer, beber, jugar y el aseo también terminan en agradecimiento.
- Tocar el suelo, la cama, el puente, el banco o los bancales la lleva allí.
- Sonido nuevo: una caja de música compone una melodía suave por bioma. Fuera el viento y el agua constantes. Voces, ronroneo, ducha y pasos.
- Las tarjetas de nivel y nacimiento esperan a que acabe la animación.
- En horizontal se ve la casa entera y el globo ya no tapa los botones.

### Cozy V2 (sustituido)
- Las 33 criaturas, los 8 hogares y sus jardines usan los modelos 3D de Codex; el arte anterior queda solo como reserva si el paquete nuevo no carga.
- Lugar nuevo, «Cocina y baño»: al bañarla o llevarla al aseo va allí, y se baña dentro de la bañera.
- El huevo se mueve al darle calor, tiembla cuando falta poco y se abre antes de que nazca la criatura.
- Gestos nuevos: hablar, sentarse y mirar alrededor.
- Cielo en 3D con las horas del día y estrellas; ya no hay una ilustración detrás de la escena. Faroles con luz propia que siguen a la lámpara.
- Sin conexión se guarda solo lo de la partida (su hogar, su forma y las siguientes). El resto, unos 100 MB, a petición en Ajustes.

### Juego
- Cuarto minijuego, «Latidos de luz», desde la infancia: tocar cada farol cuando se cierra su anillo; se juega igual sin sonido.
- Prólogo ilustrado, elección de hogar y linaje, nombres, huevo, nacimiento y primeros cuidados.
- 10 necesidades, 33 formas con evolución ramificada, rasgos, vínculo, XP, diario, tienda de comida y un minijuego.
- Clínica ficticia: seis malestares con causa visible, revisión con tres instrumentos, cuidados sin penalización por equivocarse, cepillado, cuidado gratuito e historial.
- Cinco habilidades que mejoran con cuidados reales y veinte talentos que cambian el juego, en la ficha de la criatura.
- Tercer minijuego, «Jardín de colores», desde la infancia: cadenas de plantas iguales, tres encargos y semillas comodín.
- Las semillas y la XP de los minijuegos salen de una recarga común; la lista avisa cuando el premio está reducido.
- Misiones de primeros pasos, diarias y semanales, y 25 medallas con 70 peldaños, en el nuevo «Cuaderno».
- Segundo minijuego, «Bosque de memoria», y una lista de minijuegos con el récord de cada uno.
- Costumbres que aprende por repetición espaciada, vínculo y edad, y que luego hace por su cuenta.
- Escenas espontáneas: saluda, baila, curiosea, practica saltos o trae semillas, según su personalidad.
- Diálogos de `DialogueSystem` ligados a lo que ocurre en la partida.

### App
- Motor Swift en WebAssembly, escena en three.js, instalable y sin conexión.
- Guardado doble con recuperación, copia exportable y protección ante varias pestañas.
- La criatura rodea los muebles y la cámara se aparta de lo que la tapa.

### Corregido en la revisión del 27-12-2026
- La evolución se quedaba a medias al cambiar de sitio o importar una copia durante la transformación.
- La criatura no aparecía al empezar de nuevo con el mismo linaje.
- Una partida ilegible borraba el hogar y la memoria del diálogo.
- Dormía con los ojos abiertos después de parpadear, y podía comentar sucesos anteriores.
- Los paneles se reconstruían cada tres segundos y se comían toques.
- Horario, pausa, volumen de voz y límite del nombre del cuidador.
- Del refugio solo se podía salir desde Ajustes.
- La app no arrancaba si el navegador bloqueaba el almacenamiento.
