# Arquitectura

    Web/ (JavaScript, three.js)  ── JSON y GLB ──▶  WebBridge (Swift → WebAssembly)
      app.js      pantallas y paneles                 ├─ GameCore       reglas, tiempo, guardado
      prologue.js entrada ilustrada                   ├─ Scene3DKit     dirección de escena y rutas
      stage.js    escena, cámara, luz                 └─ NidoDialogue   diálogos y prólogo
      art.js      paquetes de arte
      models.js   lectura de GLB y glTF
      core.js     carga del motor y guardado

**Quién decide.** Todo lo que afecta a la partida lo decide Swift. El navegador envía órdenes (`{"op":"cmd","name":"feed",…}`) y recibe el estado completo, los sucesos y, si toca, una frase. Una orden rechazada vuelve con un código de error y la interfaz muestra lo guardado.

**Escena.** `StageDirector` decide posición, giro, clip y tiempo de la criatura. En cada fotograma el navegador lee 32 números de la memoria de WebAssembly y los dibuja.

**Suelo.** Al cargar un escenario, `stage.js` mide qué suelo está libre a partir de la geometría y se lo pasa a `NavGrid`, que busca rutas teniendo en cuenta el tamaño de cada criatura.

**Diálogo.** `DialogueBridge` traduce la partida a hechos. El motor de diálogo solo propone texto: no cambia valores ni usa red. Los hechos de clima no se envían porque no existe un sistema de clima. Las frases de un hogar se activan solo si ese hogar se está dibujando.

**Guardado.** Dos copias alternas con comprobación, más archivos de partidas anteriores. Si las dos son ilegibles se muestra una pantalla de recuperación y no se borra nada. Una segunda pestaña no puede escribir sobre la primera.

**Sin conexión.** `sw.js` guarda lo usado y, con calma, el resto de modelos.

**Depuración.** `?debug=1` usa una partida aparte y muestra el panel. Sin ese parámetro el motor rechaza las órdenes de depuración.

## Cambios en DialogueSystem
Para que compile en WebAssembly: `Package.swift`, `DialogueEngine.swift`, `WorldNarrative.swift` y el nuevo `WebCompat.swift`. No se ha tocado ninguna frase.

## Código congelado
`App/`, `Nido.xcodeproj`, `project.yml` y el trabajo `app` de `.github/workflows/ios.yml` son la app nativa anterior al cambio a web. No se mantienen.
