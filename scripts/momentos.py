"""Lo que publican los vecinos en Momentos. Lo junta `cuentos.py`.

El motor (`Cozy/Pocket.swift`) decide quién, cuándo, dónde y qué hacía; aquí solo está la frase.
`ACTOS`: por vecino y por ilustración. `CIELO`: por vecino y por tiempo. `NOVEDADES`: lo que ha pasado; {0} es el nombre de la criatura y {1}, la obra o la colección."""

ACTOS = {
    "moka": {"mix": ["Tres huevos, harina y mucha fe.", "La receta dice «remover diez minutos». No dice con qué mano. Llevo las dos dormidas."], "tea": ["Esta taza es mía. La de al lado, de quien venga.", "Se me ha enfriado el té por mirar por la ventana. Ha valido la pena."], "cookie": ["Esta ha salido redonda. La guardo. Bueno, ya no.", "Control de calidad. Vamos por la cuarta."]},
    "coral": {"read": ["Un libro sin tapas. La historia empieza en la página nueve y mejora.", "Alguien subrayó una frase en 1912. Tenía razón."], "polish": ["Dos horas frotando. Debajo del negro había una luna.", "Sale el brillo y sale un nombre. No lo conozco. Todavía."], "vase": ["Tiene una grieta. Es por donde respira.", "Lo he puesto tres dedos a la izquierda. Ahora sí."], "daydream": ["Se vende todo menos este rato.", "Cierro los ojos y oigo el mueble de al lado."]},
    "trufa": {"water": ["Dos gotas para cada una. A la del fondo, tres. No se lo digáis a las demás.", "Regar es saludar por turnos."], "seedling": ["Ayer no estaba. Hoy sí. No sé qué más decir.", "Mide lo que mi uña y ya se inclina hacia la luz."], "seed": ["No pone de qué es. La planto igual.", "La llevo en la mano para que no tenga frío."]},
    "nispero": {"measure": ["Doce y medio. He medido otra vez. Doce y medio.", "Esto está torcido desde 1980. Lo dejo. Se ha acostumbrado."], "ruler": ["La regla mide bien. El problema es la mesa.", "Alguien ha usado mi regla para abrir un bote. Investigo."], "plane": ["Viruta fina. Buen día.", "Huele a pino. No necesito más."], "sketch": ["Es una silla. O un barco pequeño. Mañana lo sabré.", "Dibujo primero lo que sujeta. Lo bonito se apoya encima."]},
    "astra": {"crystal": ["Veo niebla. Puede ser el futuro o puede ser que haya que limpiarla.", "Hoy sale una taza. Otra vez una taza. Mensaje recibido, Moka."], "atlas": ["Le he puesto nombre a una estrella. Ella no ha dicho nada.", "Página 40: falta una constelación. La habrán prestado."], "cards": ["He sacado tres cartas y dos eran la misma. Significa algo o significa que tengo dos barajas.", "La carta dice «descansa». Nunca la había visto tan mandona."]},
    "copo": {"tea": ["Lo puse a calentar ayer. Llega en su punto.", "Buenos días. O lo que toque."], "knit": ["Iba a ser una bufanda. Va camino de camino.", "Se me ha escapado un punto. Que vuelva cuando quiera."], "blanket": ["Me he sentado un momento. Era martes.", "Si alguien me busca, soy la manta."]},
    "kiwi": {"compass": ["¡El norte está allí! ¡Y allí! ¡Hay que cambiarle la pila a esto!", "¡Expedición a la vuelta de la esquina! ¡Todo listo! ¡Faltan los zapatos!"], "map": ["¡He encontrado un atajo! ¡Tarda el doble!", "¡Aquí pone que aquí no hay nada! ¡Voy a mirar!"], "journal": ["¡Día 1: he corrido! ¡Día 2: no me acuerdo!", "¡Tres páginas! ¡Dos son un dibujo de mi pie!"], "rest": ["Un segundo. Solo un segundo.", "He parado. No se lo digáis a Copo."]},
    "perla": {"embroidery": ["Cada puntada, un suspiro. Llevo cuatrocientos.", "He bordado mi nombre. Hay sitio para el apellido y la ovación."], "sew": ["El traje de reina necesita otra reina dentro. Yo, después de merendar, no quepo.", "Se ha roto la capa en plena escena. El público, o sea, el gato, en pie."], "ribbon": ["¿El rosa o el rosa? Dramático.", "Un lazo es un final feliz que se puede desatar."]},
    "brisa": {"letter": ["Hay una letra que no entiendo. O es una ese o es una nube.", "Esta huele a mandarina. Va para alguien con suerte."], "sort": ["Montón uno: hoy. Montón dos: también hoy. Montón tres: se ha volado.", "He ordenado el correo por colores. Tardará más, pero llegará precioso."], "postcard": ["Me he mandado una postal. A ver quién la trae.", "«Aquí todo bien.» Es lo más bonito que se puede escribir."]},
    "tinta": {"palette": ["Hoy tenía verde. Lo he gastado en una hoja. Una.", "El azul se ha acabado a media tarde. A media tarde del cuadro, digo."], "paint": ["Falta poco. Llevo diciéndolo desde primavera.", "Lo he girado del revés y está mejor. No le deis la vuelta."], "sketch": ["No os mováis. Ya os habéis movido. Da igual, me gustaba más así.", "Boceto de alguien esperando. Creo que me esperaba a mí."]},
    "zafiro": {"compass": ["Señala a casa. No le había dicho dónde era.", "La abro cada mañana. Ya no por ir a ningún sitio."], "gem": ["La encontré lejos. Aquí brilla de otra manera.", "No vale nada. Por eso no la vendo."], "parchment": ["Un mapa sin nombres. Le voy poniendo los de aquí.", "Alguien dibujó este valle antes de que hubiera nadie. Acertó con el puente."]},
    "lira": {"lyre_stand": ["Ha sonado sola. Una nota. La he apuntado por educación.", "Hoy ensayo de pie. La canción también está nerviosa."], "lyre": ["Tengo el principio, el medio y el otro medio.", "He tocado bajito. Ha contestado un grillo, en otro tono."], "score": ["He borrado un compás entero. Ahora se oye mejor el que falta.", "Aquí va un silencio. Es lo que mejor me ha quedado."]},
    "brote": {"water": ["¡Un poquito para ti, un poquito para mí!", "¡He regado una piedra por si acaso!"], "repot": ["¡Casa nueva! No para mí. Para ella. Yo sostengo.", "¡Le he hecho sitio a las raíces! ¡Tenía muchísimas!"], "botany": ["¡Esta sale en el libro! ¡Yo también quiero salir!", "¡He aprendido una palabra! Cotiledón. No sé cuándo usarla."]},
    "ola": {"boat": ["Capacidad: una concha y media.", "Ha navegado hasta la otra punta del barreño. Aplausos."], "shell": ["Se oye el mar. Bueno, el mar está aquí al lado.", "La he escuchado un rato. Cuenta siempre lo mismo y nunca igual."], "float": ["Hoy no pienso tocar el fondo.", "Me he quedado mirando una nube y la nube se ha quedado."]},
    "hojarasca": {"acorn": ["Una bellota con sombrero. Muy formal.", "La guardo para plantarla. O para mirarla. Ya veremos."], "leaves": ["Doscientas y pico. Se me ha posado otra mientras contaba.", "Esta tiene cinco colores. Se ha caído por presumir."], "wreath": ["Ramas, bayas y paciencia. Lo último es lo que cuesta encontrar.", "Corona terminada. Ahora falta una puerta."]},
    "escarcha": {"tea": ["Lo tomo templado. Por solidaridad con mis manos.", "El vaho ha dibujado un pájaro en la taza. No he sido yo."], "parcel": ["Un paquete pequeño, muy bien atado. No diré para quién.", "He envuelto un poco de silencio. Pesa menos de lo que parece."], "read": ["Página ciento dos. Fuera no se oye nada. Qué bien.", "He marcado la página con un copo. Voy a tener que releer."]},
}

CIELO = {
    "moka": {"rain": "Llueve. He puesto más tazas.", "snow": "Nieva sobre las migas. Parece azúcar."}, "coral": {"rain": "La lluvia le sienta bien a la madera vieja. A mi sombrero, no.", "snow": "Todo el mundo tiene hoy el mismo tejado."},
    "trufa": {"rain": "Hoy riega otro. Yo miro.", "snow": "Las he tapado una por una. Se han quedado calladas."}, "nispero": {"rain": "Ni una gotera. Lo comento sin orgullo.", "snow": "Peso en el tejado: aguanta. Lo construí yo."},
    "astra": {"rain": "Nublado. Las estrellas han pedido el día libre.", "snow": "Cada copo es un augurio distinto. Voy por el once."}, "copo": {"rain": "Iba a salir. Ya saldré cuando pare. Este mes.", "snow": "Están cayendo despacio. Por fin alguien que me entiende."},
    "kiwi": {"rain": "¡CHARCOS!", "snow": "¡Huellas! ¡Son mías! ¡Todas!"}, "perla": {"rain": "Llueve en el momento justo. Qué dirección.", "snow": "Nieva y yo, de blanco. Nadie avisa."},
    "brisa": {"rain": "El correo llega hoy un poco sopa.", "snow": "He repartido con las alas llenas de nieve. Las postales de invierno, por fin a tiempo."}, "tinta": {"rain": "La lluvia me ha retocado un cuadro. Firma ella.", "snow": "Todo en blanco. Qué miedo da empezar."},
    "zafiro": {"rain": "En otro sitio llovía hacia un lado. Aquí cae recta. Se agradece.", "snow": "No había visto nevar desde dentro."}, "lira": {"rain": "La lluvia lleva el compás. Yo la sigo como puedo.", "snow": "Escuchad. Eso es la nieve. Exacto: nada."},
    "brote": {"rain": "¡Me estoy regando!", "snow": "¡Todo está tapado! ¡Buenas noches a todos los de abajo!"}, "ola": {"rain": "El cielo se ha apuntado al baño.", "snow": "¿Esto es agua? ¿Quieta? Qué cosas."},
    "hojarasca": {"rain": "Las hojas mojadas ya no crujen. Hoy no salgo.", "snow": "Se ha tapado la alfombra. Era bonita."}, "escarcha": {"rain": "Hoy los cristales los dibuja otra.", "snow": "Esto no lo he hecho yo. No todo."},
}

NOVEDADES = {
    "outing": ["Ha venido {0}. No hemos hecho nada en particular. Muy buen día.", "Visita de {0}. Ha mirado todas las estanterías, una por una.", "Se ha pasado {0} por aquí. Queda una silla movida y me gusta donde está."],
    "guest": ["Vuelvo de casa de {0}. Se está bien allí.", "He estado en casa de {0}. Me han dejado el sitio bueno.", "Tarde en casa de {0}. Volveré con cualquier excusa."],
    "project": ["¿Habéis visto el jardín de {0}? Hay algo nuevo: {1}.", "En el jardín de {0} han acabado una obra. {1}, nada menos."],
    "homeLevel": ["La casa de {0} ha crecido. Ahora caben más visitas. Lo digo por si acaso.", "Obras terminadas en casa de {0}. Ya se puede correr por dentro."],
    "stage": ["Me he cruzado con {0} y casi no le conozco. Cómo crece.", "{0} ya llega al pomo de la puerta. Aviso."],
    "findGroup": ["{0} ha completado una colección entera: {1}. Yo la mitad ni la conocía."],
}


def comprobar(cozy, vecinos):
    fallos = []
    for quien in vecinos:
        for pose in cozy["folk"]["poses"][quien]:
            if not pose.get("asleep") and len(ACTOS.get(quien, {}).get(pose["id"], [])) < 2: fallos.append(f"momentos: {quien}.{pose['id']}")
        fallos += [f"momentos: {quien} con {cielo}" for cielo in cozy["pocket"]["skies"] if cielo not in CIELO.get(quien, {})]
    return fallos + [f"momentos: {x}" for x in cozy["pocket"]["news"] if not NOVEDADES.get(x)]
