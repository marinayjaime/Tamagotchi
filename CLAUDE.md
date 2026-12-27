# NIDO: guía breve para quien programa

- App web para Safari. El motor es Swift (`Packages/GameCore`) compilado a WebAssembly; `Web/` solo dibuja y transporta.
- Reparto: el arte 3D (escenarios y criaturas) se hace aquí, en `ArtStudio/`; Codex lleva los diálogos (`DialogueSystem`). Aquí no se escriben diálogos.
- Las reglas y los números viven en Swift y en `Packages/GameCore/Sources/GameCore/Resources/*.json`. JavaScript nunca decide valores del juego.
- Al cambiar Swift: pruebas, `scripts/web.sh` y subir `Web/engine`. Si cambian propiedades almacenadas de un `struct`, compilar desde cero: la compilación incremental ha dado fallos falsos.
- Textos de la interfaz: solo en `scripts/textos.py`. No editar `Web/i18n/*.json` a mano.
- Arte: se genera con Python (`ArtStudio/README.md`) y sale en `Art/`, que es lo único que carga la app. `ArtDirection` y `ArtDirectionV2` son entregas anteriores de Codex: no se editan; de V2 solo se usa `ui/cozy.css`.
- Antes de publicar algo visual: rodarlo con `scripts/navegador/pelicula.js`, mirar los fotogramas y compararlos con lo que pidió Jaime. Que cargue sin errores no basta.
- Nada se marca como probado en `Docs/ROADMAP.md` sin haber ejecutado la prueba.
- Especificación completa: `Docs/PROMPT_MAESTRO.md`. Lo que la contradice está en `Docs/DECISIONS.md` y manda.
