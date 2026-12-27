# NIDO: guía breve para quien programa

- App web para Safari. El motor es Swift (`Packages/GameCore`) compilado a WebAssembly; `Web/` solo dibuja y transporta.
- Reparto: Codex hace el arte (`ArtDirection*`) y los diálogos (`DialogueSystem`). Aquí no se modelan criaturas ni se escriben diálogos.
- Las reglas y los números viven en Swift y en `Packages/GameCore/Sources/GameCore/Resources/*.json`. JavaScript nunca decide valores del juego.
- Al cambiar Swift: pruebas, `scripts/web.sh` y subir `Web/engine`. Si cambian propiedades almacenadas de un `struct`, compilar desde cero: la compilación incremental ha dado fallos falsos.
- Textos de la interfaz: solo en `scripts/textos.py`. No editar `Web/i18n/*.json` a mano.
- Arte nuevo: seguir `Docs/CONTRATO_ARTE.md`. El paquete en uso es `ArtDirectionV2` (Cozy V2); no se edita aquí. `ArtDirection` es la reserva.
- Nada se marca como probado en `Docs/ROADMAP.md` sin haber ejecutado la prueba.
- Especificación completa: `Docs/PROMPT_MAESTRO.md`. Lo que la contradice está en `Docs/DECISIONS.md` y manda.
