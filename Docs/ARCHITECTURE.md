# Arquitectura

    Web/ (JavaScript, three.js)  ── JSON y anclas ──▶  WebBridge (Swift → WebAssembly)
      app.js       pantallas y paneles                 ├─ GameCore       reglas, tiempo, guardado
      cine.js      presentación de una historia nueva  ├─ Scene3DKit     dirección de escena y rutas
      stage.js     escena, encuadre y luz              └─ NidoDialogue   diálogos y prólogo
      paper.js     láminas, cámara fija y nieve o lluvia sobre el dibujo
      house.js     casa: suelos, paredes y muebles
      pet.js       criatura: recorte que se deforma, ojos y boca
      cards.js     objetos sueltos
      yard.js, scene.js, playset.js, outdoors.js   jardín, minijuegos y salidas
      art.js       catálogo de arte
      core.js      carga del motor y guardado

**Quién decide.** Todo lo que afecta a la partida lo decide Swift. El navegador envía órdenes (`{"op":"cmd","name":"feed",…}`) y recibe el estado completo, los sucesos y, si toca, una frase. Una orden rechazada vuelve con un código de error y la interfaz muestra lo guardado.

**Escena.** `StageDirector` decide posición, giro, clip y tiempo de la criatura. En cada fotograma el navegador lee 32 números de la memoria de WebAssembly y los dibuja.

**Dibujo.** Todo son láminas y recortes ilustrados. three.js los coloca en unidades del motor con una cámara fija y casi sin perspectiva, y los ordena por el sitio que ocupan en el suelo. No hay modelos.

**Suelo.** Cada parcela trae en sus datos por dónde se anda; `stage.js` le resta los muebles y se lo pasa a `NavGrid`, que busca rutas teniendo en cuenta el tamaño de cada criatura.

**Diálogo.** `DialogueBridge` traduce la partida a hechos. El motor de diálogo solo propone texto: no cambia valores ni usa red. Las frases de un hogar se activan solo si ese hogar se está dibujando.

**Guardado.** Dos copias alternas con comprobación, más archivos de partidas anteriores. Si las dos son ilegibles se muestra una pantalla de recuperación y no se borra nada. Una segunda pestaña no puede escribir sobre la primera.

**Sin conexión.** `sw.js` guarda lo usado y, con calma, lo que esta partida puede necesitar. El resto, si se pide en Ajustes.

**Depuración.** `?debug=1` usa una partida aparte y muestra el panel. Sin ese parámetro el motor rechaza las órdenes de depuración.

## Cambios en DialogueSystem
Para que compile en WebAssembly: `Package.swift`, `DialogueEngine.swift`, `WorldNarrative.swift` y el nuevo `WebCompat.swift`. No se ha tocado ninguna frase.
