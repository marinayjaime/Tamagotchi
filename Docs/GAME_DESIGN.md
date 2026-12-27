# Diseño de juego

Los números están en `Packages/GameCore/Sources/GameCore/Resources/balance.json`; aquí se explica la intención.

**Tono.** Los descuidos tienen consecuencias y se ven venir, pero el juego no riñe ni culpa. Una noche o una jornada fuera no matan; dejarla sin comer ni beber, sí.

**Ritmo.** En dos horas sin abrir se nota: baja un cuarto de la hidratación o del aseo. A partir de tres horas sin nadie, todo baja a un 30 % de esa velocidad, para que dormir o trabajar no la pongan en peligro. Al volver, un resumen enseña cuánto ha cambiado cada necesidad.

**Vida y muerte.** Una necesidad básica en estado crítico, pasado el margen de gracia, resta salud; varias a la vez, más. Las necesidades se arrastran entre sí: con hambre se cansa antes, con suciedad está menos a gusto. Con la salud en 25 entra en estado grave: la pantalla avisa y dice cuánto queda. Se la salva con agua, comida y tratamientos separados 40 minutos, hasta 45 de salud. Si llega a cero, muere y es definitivo: queda su recuerdo en el Cuaderno, se conservan la casa, las semillas y las medallas, y el huevo siguiente hereda parte de su mejor habilidad. En modo Sereno no muere.

**Necesidades (10).** Saciedad, hidratación, energía, alegría, higiene, bienestar, compañía, salud, estímulo y aseo. Bajan con el tiempo real; más despacio dormida y en ausencias largas. En modo Sereno nunca llegan a estado crítico.

**Bucle corto (1–3 min).** Abrir, ver qué le apetece, dos o tres cuidados, un minijuego.
**Bucle diario.** Rutina de sueño, primer cuidado del día, comida nueva.
**Bucle largo.** Rasgos, vínculo, etapas y una evolución que depende de cómo se ha cuidado.

**Interfaz.** La escena manda. En pantalla solo están quién es, cómo está y cinco acciones; lo demás se abre a un toque. Seis medidores pequeños, siempre a la vista, dicen cómo está; el detalle se abre tocándolos.

**Economía.** Semillas que se ganan jugando y subiendo de nivel. No hay dinero real, anuncios ni compras.

**Antiabuso.** Cada orden tiene identificador y solo cuenta una vez. Retrasar el reloj no da recompensas. Repetir caricias o juego rinde menos hasta que se recarga.
