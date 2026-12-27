# Cambios

## 0.1.0 (sin publicar)

### Juego
- Prólogo ilustrado, elección de hogar y linaje, nombres, huevo, nacimiento y primeros cuidados.
- 10 necesidades, 33 formas con evolución ramificada, rasgos, vínculo, XP, diario, tienda de comida y un minijuego.
- Clínica ficticia: seis malestares con causa visible, revisión con tres instrumentos, cuidados sin penalización por equivocarse, cepillado, cuidado gratuito e historial.
- Cinco habilidades que mejoran con cuidados reales y veinte talentos que cambian el juego, en la ficha de la criatura.
- Tercer minijuego, «Jardín de colores», desde la infancia: cadenas de plantas iguales, tres encargos y semillas comodín.
- Las semillas y la XP de los minijuegos salen de una recarga común; la lista avisa cuando el premio está reducido.
- Misiones de primeros pasos, diarias y semanales, y 22 medallas con 61 peldaños, en el nuevo «Cuaderno».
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
