# Especificación vigente

La especificación completa es [`PROMPT_MAESTRO.md`](PROMPT_MAESTRO.md). Este documento recoge solo lo que ha cambiado después.

| Tema | Prompt maestro | Vigente |
| --- | --- | --- |
| Plataforma | App nativa de iPhone | App web en Safari, añadida a la pantalla de inicio |
| Distribución | Xcode, firma local | GitHub Pages |
| Render | SceneKit/RealityKit | three.js con GLB |
| Arte | Producido junto al código | Lo produce Codex; se integra por contrato |
| Diálogos | Por definir | `DialogueSystem` de Codex, sin IA externa |
| Primer acceso | Elegir huevo | Prólogo ilustrado, hogar (8), linaje (3), nombres y revisión |

## Lo que la web no permite

- **Widgets, App Intents, Live Activities, Game Center**: exigen app nativa. La fase 7 queda fuera mientras el producto sea web.
- **Notificaciones con la app cerrada**: en iOS exigen un servidor que las envíe. No hay servidor y no se simulan.
- **Vibración**: Safari no ofrece una API pública. Se usa el toque del interruptor del sistema donde existe; donde no, no hay vibración.
- **Guardado**: en `localStorage`. Safari y el icono de la pantalla de inicio guardan partidas distintas; se pasan con «Exportar copia» e «Importar copia».
