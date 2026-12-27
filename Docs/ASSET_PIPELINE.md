# Flujo de recursos

1. Codex produce en su rama. Desde la rama de desarrollo no se modifica.
2. Se espera a `ArtDirectionV2/READY.json` con `status: ready`.
3. Se comprueba contra [`CONTRATO_ARTE.md`](CONTRATO_ARTE.md): identificadores, 19 clips, anclas, tamaño y suma `sha256`.
4. Se copia la carpeta a la rama de desarrollo. `Web/data/art.json` ya la busca antes que la v1.
5. Se repite la batería de escena de [`TEST_PLAN.md`](TEST_PLAN.md) con los recursos reales y después se prueba en Safari.

**Ilustraciones del prólogo** (`Web/illustrations`): los hogares y el prólogo se generan con el código de `Web/illustrations/src`. La portada es la ilustración conceptual de Codex (`ArtDirectionV2/Concepts/Brumin_Mistwood.png`).

**Bibliotecas de terceros**: three.js r170 (MIT), en `Web/vendor` con su licencia.
