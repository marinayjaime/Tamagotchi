#!/usr/bin/env python3
"""La historia de NIDO: cuándo pasa cada cosa y qué se dice.

  python3 scripts/cuentos.py            escribe story.json (condiciones, lo lee el motor) y Web/i18n/cuentos.es.json (textos)
  python3 scripts/cuentos.py comprobar  repasa que no haya huecos

Una escena es una lista de frases (quién, qué). Quién: el identificador de un vecino, `yo` (la criatura, que gesticula
más que habla) o "" (lo que se ve). Una lista de pares dentro de la escena es una elección: (lo que haces, [frases que siguen]).
Una carta es una lista de párrafos. `{n}` es el nombre de la criatura.
"""
import json, sys
from pathlib import Path

from charlas import CHARLAS, PIEZAS, QUIENES, comprobar
from momentos import ACTOS, CIELO, NOVEDADES, comprobar as momentos_bien

ROOT = Path(__file__).resolve().parent.parent
RULES = ROOT / "Packages/GameCore/Sources/GameCore/Resources/story.json"
TEXTS = ROOT / "Web/i18n/cuentos.es.json"
S = []


def escena(id, who, at, frases, **k): S.append((dict(id=id, kind="scene", who=who, at=at, **k), dict(l=frases)))
def carta(id, who, parrafos, firma, **k): S.append((dict(id=id, kind="letter", who=who, **k), dict(p=parrafos, f=firma)))


# --- La llegada ------------------------------------------------------------------------------------------------------
INTRO = {
    "lluvia": ["Llovía desde el puente.", "El farol iba delante. Detrás, alguien muy pequeño con un hatillo muy grande."],
    "etiqueta": ["El hatillo llevaba una etiqueta. La lluvia había borrado casi todo menos el nombre."],
    "luces": ["Al otro lado de la colina había tres luces encendidas.", "En este valle, las casas vacías se dejan con una luz puesta. Por si alguien viene de lejos."],
    "elegir": "¿Cuál será la suya?",
    "casas": {
        "mistwood": ["La del bosque", "Entre árboles viejos. Por la mañana la niebla llega hasta la puerta y se vuelve."],
        "dewmeadow": ["La de la pradera", "Sin una sola valla. El sol entra por la ventana antes que nadie."],
        "pearlcove": ["La de la cala", "Con arena en el escalón. Si pones la oreja en la pared, se oye el mar."],
    },
    "amanece": {
        "mistwood": ["Dejó de llover antes del amanecer.", "El bosque goteaba. Olía a tierra y a pan de alguna parte."],
        "dewmeadow": ["Dejó de llover antes del amanecer.", "La hierba estaba tan mojada que parecía otro cielo."],
        "pearlcove": ["Dejó de llover antes del amanecer.", "La marea había dejado la orilla lisa, sin una huella."],
    },
    "puerta": ["La luz estaba en la ventana. La puerta, sin cerrar."],
    "vacia": ["No había nada.", "Ni una silla. Solo un cuadrado de sol en el suelo, y sitio de sobra."],
    "moka": [
        ("", "Toc, toc. Y un ruido de bandeja."),
        ("moka", "¿Hola? ¡Hay luz y hay pies! Entonces es verdad que ha venido alguien."),
        ("moka", "Soy Moka. Traigo galletas. Están un poco… Bueno. Están quemadas. Es el horno, que tiene carácter."),
        [("Coger una galleta", [("yo", "Crac."), ("moka", "¡La primera persona que se come una entera! Te vas a quedar, ya lo veo.")]),
         ("Olerla primero", [("yo", "Snif… snif."), ("moka", "Haces bien. Yo también las huelo antes. Y después ya no me las como.")])],
        ("moka", "Te cuento cómo va esto. Aquí las casas no se venden. Se prestan a quien las necesita."),
        ("moka", "Solo hay una costumbre: quien se va, la deja un poco mejor de como la encontró."),
        ("yo", "¿…?"),
        ("moka", "¿Quién vivía aquí? Uy. Eso es largo. Otro día."),
        ("moka", "Dejó esto para la siguiente persona. Pesa poco, pero suena bien."),
    ],
    "saquito": ["Un saquito de semillas. Cosido a mano, con una puntada torcida."],
    "huerto": [("moka", "Y ven, que falta lo mejor. Detrás hay cuatro parcelas."), ("moka", "Alguien plantó rábanos antes de irse. Ya están. Tira de uno, no muerden.")],
    "cosecha": [("moka", "Aquí se paga con semillas: plantas, recoges y ya está. Crecen solas, mires o no mires."), ("moka", "Lo que no se recoge espera en la cesta. No se estropea nada. Bastante tengo yo con las galletas."),
                ("moka", "Ahora, un sitio donde sentarse. Coral tiene el desván abierto. Dile que vas de mi parte y te cobrará lo mismo, pero con una sonrisa.")],
    "coral": [("coral", "Pasa, pasa. Todo lo que ves lo ha traído la marea. O una carreta. Según a quién preguntes."),
              ("coral", "Eres quien se ha quedado la casa de la luz. Se te nota en los pies: vienes de mirar un suelo vacío."),
              ("coral", "Elige una cosa. Una casa empieza por una cosa.")],
    "comprada": [("coral", "Buena elección. Esa perteneció a un capitán. O a su tía. Cuídala.")],
    "colocar": ["Llevadla a casa y buscadle su sitio."],
    "final": ["Le dio dos vueltas. Se subió. Se bajó. Se volvió a subir.", "Fuera, alguien apagó la luz de la ventana. Ya no hacía falta: la casa estaba ocupada."],
}

# --- Primeros días ---------------------------------------------------------------------------------------------------
carta("coral_recibo", "coral", ["Recibo.", "Vendido: un mueble. Estado: excelente. Historia: larga.", "Devuelto en el cambio: treinta semillas que se cayeron detrás del mostrador. No sé de quién son, así que son tuyas."], "Coral, El Desván de la Marea", day=0, give=dict(seeds=30))
escena("primera_noche", None, "home", [("", "Fuera ya es de noche. Una rama roza el tejado."), ("yo", "¡…!"), ("", "Ha sido la rama. Se queda mirando el techo un rato, por si acaso."),
       [("Quedarse a su lado", [("yo", "Mmm."), ("", "Se quedan muy juntos, mirando la misma sombra.")]), ("Encender una luz", [("", "La sombra de la rama parece ahora una mano que saluda."), ("yo", "¡Pip!")])]], day=0, phase=["night", "dusk"], free=True)
carta("moka_invita", "moka", ["He puesto una silla más en el café. No te digo que sea para ti, pero es muy bajita.", "Está en la plaza, debajo de la tetera grande. La tetera cojea. No la arregles, que es el nombre del sitio.", "Abro a las ocho. A veces a las ocho y algo."], "Moka", day=1, free=True, give=dict(open=["plaza", "shop.cafe"], biome="amberwood"))
escena("moka_cafe", "moka", "shop.cafe", [("moka", "¡Has venido! Siéntate donde quieras. Menos en esa, que es del gato."), ("yo", "¿…?"), ("moka", "No tenemos gato. Pero si algún día viene, tendrá sitio."),
       ("moka", "Mira la pared de ahí. La gente deja papelitos: que si me falta esto, que si puedes traerme lo otro. Si te apetece, coges uno. Si no, no."), ("moka", "Y si alguna vez no sabes qué hacer, no hagas nada aquí. Se me da muy bien ver a la gente no hacer nada.")], after=["moka_invita"], free=True, give=dict(points=4))
carta("trufa_nota", "trufa", ["perdona que escriba bajito.", "he visto que riegas. o que lo piensas. las plantas lo notan.", "tengo un invernadero en el Bosque de la Bruma. hay regaderas, macetas y silencio. ven cuando quieras, pero no des portazos: Begoña se asusta."], "trufa", day=2, free=True, give=dict(open=["shop.nursery", "forest"], biome="mistwood"))
escena("trufa_invernadero", "trufa", "shop.nursery", [("trufa", "hola. habla bajito, por favor."), ("trufa", "esta es Begoña. es una begonia. no se me dan bien los nombres."), ("yo", "Pip."), ("trufa", "le has caído bien. ha movido una hoja. o ha sido el viento, pero aquí dentro no hay viento."),
       ("trufa", "si tus parcelas se te quedan pequeñas, tengo tierra. y semillas de otras cosas. tardan más, pero también dan más. como casi todo.")], after=["trufa_nota"], free=True, give=dict(meet=["trufa"], points=4))
escena("copo_plaza", "copo", "plaza", [("copo", "Buenos días. O tardes. ¿Qué hora es?"), ("copo", "Vengo a darte la bienvenida. Quería llegar el primero."), ("yo", "¡Pip!"), ("copo", "Ya. Tres días tarde. Es que salí con tiempo, pero había un caracol en el camino e iba en mi misma dirección. No quise adelantarlo."),
       ("copo", "Soy Copo. Vivo en las Cumbres de los Faroles, donde siempre es buen momento para una manta.")], day=3, after=["moka_cafe"], give=dict(meet=["copo"], biome="snowlantern", seeds=25))
carta("nispero_medidas", "nispero", ["Tu casa mide nueve por nueve. La he medido desde fuera.", "Es pequeña. No es una queja, es un dato.", "Hago ventanas, estanterías y casas más grandes. Taller Níspero, en las Cumbres de los Faroles. No abro antes de las diez y no hago descuentos."], "Níspero", day=4, free=True, give=dict(open=["shop.workshop"], biome="snowlantern"))
escena("nispero_taller", "nispero", "shop.workshop", [("nispero", "No."), ("yo", "¿…?"), ("nispero", "Digo que no a todo al principio. Así luego puedo pensármelo."), ("nispero", "¿Quieres una casa más grande? No. Bueno. A ver. ¿Cuánto de grande?"),
       [("Abrir mucho los brazos", [("nispero", "Eso son dos salones y un problema. Empezaremos por un poco.")]), ("Señalar un rinconcito", [("nispero", "Un rincón se puede. Los rincones son lo mejor de las casas. No se lo digas a nadie.")])],
       ("nispero", "También hago cosas para el jardín. Un banco. Un pozo. Un molino, si te pones. Yo no me pondría.")], after=["nispero_medidas"], free=True, give=dict(meet=["nispero"], points=4))
escena("trufa_bosque", "trufa", "forest", [("trufa", "shhh. mira."), ("", "Entre los helechos hay una fila de hormigas. Llevan un pétalo entero, entre todas."), ("trufa", "llevan así desde el martes. mañana llegan."), ("yo", "Ooooh."), ("trufa", "por el bosque hay cosas caídas. bellotas, plumas, piedras. si algo brilla un poco, es que quiere que lo recojas.")], day=5, after=["trufa_invernadero"], give=dict(points=3))
escena("moka_horno", "moka", "shop.cafe", [("", "Sale humo de la cocina. No mucho. Lo de siempre."), ("moka", "¡No pasa nada! Hoy tocaban negras."), ("moka", "¿Sabes que nunca he sacado una bandeja buena? Ni una. Y la gente viene igual."),
       [("Señalar el reloj del horno", [("moka", "¿El qué? ¿Ese número se puede cambiar?"), ("", "Se quedan los dos mirando el horno."), ("moka", "No. No me fío. Así sé a qué atenerme.")]), ("Comerse una", [("yo", "Crac. Crac."), ("moka", "Tú y yo nos vamos a llevar muy bien.")])]], day=6, after=["moka_cafe"], give=dict(points=4, seeds=20))
carta("astra_sobre", "astra", ["No abras esta carta de día.", "¿La has abierto de día? Da igual, funciona igual.", "Cuando el sol se canse, en el Valle de las Luciérnagas hay un toldo azul. Vendo cosas que no hacen falta y que echarás de menos si no las compras.", "Bazar de Media Luna. De cinco de la tarde a una de la madrugada. Después se vuelve un toldo normal."], "Astra", day=7, free=True, give=dict(open=["shop.bazaar"], biome="starlitgrove"))
escena("astra_bazar", "astra", "shop.bazaar", [("astra", "Te esperaba."), ("astra", "Bueno, esperaba a alguien. Esperar a alguien es muy fácil de acertar."), ("astra", "Dame la mano. Veo… veo que has tocado un rábano."), ("yo", "¡!"), ("astra", "El don es un peso."),
       ("astra", "Aquí nada vuelve pronto. Si algo te mira, míralo tú también. Y si no te llega, te lo encargo: tarda más, cuesta un poco más y no hace preguntas.")], after=["astra_sobre"], free=True, give=dict(meet=["astra"], points=4))

# --- Primer mes ------------------------------------------------------------------------------------------------------
escena("kiwi_jardin", "kiwi", "garden", [("", "En medio del jardín hay alguien que mira al suelo y cuenta en voz alta."), ("kiwi", "¡Veintidós pasos! ¡Tu jardín son veintidós pasos! ¡El mío treinta, pero con charco!"), ("kiwi", "Soy Kiwi. ¿Una carrera? ¡Ya has perdido! ¡Otra!"),
       [("Gritar «¡ya!»", [("yo", "¡Pip, pip, pip!"), ("kiwi", "¡Eso ha sido trampa y me ha encantado!")]), ("Sentarse a mirar", [("kiwi", "Vale, tú eres el público. ¡Es el puesto más difícil!"), ("yo", "Pip.")])]], day=8, give=dict(meet=["kiwi"], biome="dewmeadow", points=3))
carta("kiwi_playa", "kiwi", ["¡¡¡LA PLAYA!!!", "Se me ha olvidado contarte que hay playa. He vuelto a casa solo para escribirte esto y ahora vuelvo a la playa.", "Trae un cubo. O las manos."], "KIWI (el rápido)", day=9, after=["kiwi_jardin"], give=dict(open=["beach"], biome="pearlcove"))
escena("coral_verdad", "coral", "shop.general", [("coral", "¿Ves esa butaca? Viajó en un barco pirata."), ("coral", "La semana pasada dije que era de una reina. También es verdad."), ("yo", "¿…?"), ("coral", "Las cosas usadas no traen papeles. Así que les pongo una historia, para que no lleguen a tu casa sin nada que contar."),
       ("coral", "Aunque hay una de la que sí me acuerdo. Una mesa pequeña. Salió de tu casa, hace años. La vendió llorando y riéndose a la vez."), ("coral", "Ay. Mira qué tarde es.")], day=10, give=dict(points=4))
escena("fiesta_farolillos", "moka", "plaza", [("", "Han colgado farolillos de una casa a otra. Uno se ha caído dentro de la fuente y sigue encendido."), ("moka", "¡Es la noche de los faroles! No se celebra nada. Una vez sobraron velas y nos gustó."), ("copo", "¿Llego a tiempo?"), ("moka", "Copo, es la primera vez en tu vida."), ("copo", "Es que salí ayer."),
       [("Encender un farol", [("", "Le tiembla un poco la mano. La llama no se apaga."), ("yo", "Ooooh.")]), ("Mirar los reflejos", [("", "En el agua hay tantos faroles como arriba, pero bailan más.")])], ("moka", "Toma. Es para tu puerta. Aquí cada casa tiene el suyo.")], day=13, after=["copo_plaza"], phase=["dusk", "night"], free=True, give=dict(piece="lights", points=5))
carta("copo_sopa", "copo", ["Te invito a comer sopa el martes.", "Esta carta la escribí el lunes, pero la he echado hoy. ¿Qué es hoy?", "Da lo mismo. En mi casa hay sopa todos los días por si alguien se equivoca de martes."], "Copo", day=14, after=["copo_plaza"], give=dict(points=22, open=["home.copo"]))
escena("perla_cala", "perla", "beach", [("perla", "¡Que nadie se mueva! ¡Que nadie respire!"), ("perla", "He perdido un pendiente. Era de mi abuela. O de mi abuela en el teatro, que para el caso es más."), ("", "Los dos miran la arena. Hay muchísima arena."),
       [("Señalar su oreja", [("perla", "…"), ("perla", "Lo llevaba puesto. No se lo cuentes a nadie. Cuéntaselo a todo el mundo, pero bien contado.")]), ("Buscar a cuatro patas", [("yo", "Snif, snif."), ("", "Encuentra una concha, un botón y otra concha."), ("perla", "Lo tenía en la oreja. Pero qué manera de buscar. Qué entrega.")])],
       ("perla", "Soy Perla. Encantada. Muchísimo.")], day=15, after=["kiwi_playa"], give=dict(meet=["perla"], points=3, seeds=30))
escena("nispero_silla", "nispero", "shop.workshop", [("nispero", "Esa silla tiene una pata dos milímetros más corta."), ("nispero", "No la vendo por eso. La guardo desde hace nueve años."), ("nispero", "La hizo la persona que vivía en tu casa. La primera que le salió. Vino a enseñármela como si fuera un barco."), ("yo", "¿Mmm?"), ("nispero", "No me preguntes el nombre. Prometí no decirlo. Y yo a las promesas también les tomo medidas.")], day=17, hearts=dict(nispero=1), give=dict(points=4))
escena("trufa_trasplante", "trufa", "garden", [("trufa", "he traído a Begoña. quería ver mundo."), ("", "Es la primera vez que la maceta sale del invernadero. Trufa la lleva con las dos manos, muy despacio."), ("trufa", "ya está. ya lo ha visto. ¿podemos entrar? hay mucho cielo."), ("yo", "Pip, pip."), ("trufa", "gracias. dice que tu jardín huele a gente contenta. quédate un esqueje.")], day=19, hearts=dict(trufa=1), give=dict(points=5, piece="plant_bloom"))
carta("astra_horoscopo", "astra", ["Tu horóscopo, sin pedirlo:", "Hoy encontrarás algo que habías perdido. Mañana perderás otra cosa. Se compensa.", "Tu color es el que lleves puesto. Tu número, el siete, pero sin obsesionarse.", "Alguien que se fue está mirando la misma luna. Esto último no me lo he inventado."], "Astra", day=20, after=["astra_bazar"], give=dict(seeds=35))
escena("kiwi_apuesta", "kiwi", "plaza", [("kiwi", "He apostado con Copo a ver quién llega antes a la fuente."), ("kiwi", "Yo he llegado hace dos horas. Estoy esperando para ganar."), ("", "Al fondo de la calle se ve a Copo. Saluda. Se para a oler una flor."), ("kiwi", "¡¡¡VENGA!!!"), ("copo", "¡Ya voy! ¡Qué bonito está todo!"),
       ("kiwi", "¿Sabes qué? Creo que va ganando él.")], day=22, after=["copo_plaza", "kiwi_jardin"], give=dict(points=4))
escena("brisa_correo", "brisa", "home", [("", "¡Pum! Algo ha caído en el tejado. Luego, una carta entra por la ventana. Luego, otras catorce."), ("brisa", "¡Perdón! ¡Perdón! ¡Correo aéreo! Lo de «aéreo» va muy bien. Lo de aterrizar, menos."), ("brisa", "Soy Brisa. Vengo de las Islas de Algodón. Estas son tuyas. Estas no. Esta… pone «para quien viva ahí». Es vieja. Lleva años en el fondo de la saca."),
       [("Coger la carta vieja", [("yo", "¿…?"), ("brisa", "Ábrela cuando te apetezca. Lleva tanto esperando que ya no tiene prisa.")]), ("Recoger las demás", [("brisa", "¡Qué amable! Esa es de Perla. Y esa. Y esas nueve. Perla se escribe a sí misma.")])]], day=25, give=dict(meet=["brisa"], biome="cloudisles", points=3))
carta("carta_vieja", None, ["Hola, quien seas.", "Si lees esto, es que la casa ya no está vacía. Me alegro. Una casa vacía cruje por las noches, y no es la madera: es que se aburre.", "La ventana del fondo se atasca si llueve. La tercera tabla canta. En octubre entra un petirrojo; no lo eches, sale solo.", "Te he dejado los rábanos plantados. No sabía qué más dejar."], "(la tinta está corrida; solo se lee una letra: Z)", day=26, after=["brisa_correo"], free=True, give=dict(seeds=50))
escena("moka_zeta", "moka", "shop.cafe", [("", "Moka mira la carta. Luego mira el horno. Luego sale humo del horno."), ("moka", "¿De dónde has sacado esto?"), ("yo", "¡Pip!"), ("moka", "Es su letra. Sí. Vivió en tu casa. Se sentaba justo ahí y se comía mis galletas mojadas en té, para que no crujieran y yo no me diera cuenta."),
       ("moka", "Un día se fue. Sin enfado, ¿eh? Tenía que ver una cosa muy lejos. Dijo que volvería cuando supiera contarla."), ("moka", "Todos prometimos no hablar de ello. Para que quien viniera después no sintiera que la casa era de otra persona. Es tuya. ¿Lo sabes, verdad?")], day=27, after=["carta_vieja"], hearts=dict(moka=1), give=dict(points=6))

# --- Segundo mes -----------------------------------------------------------------------------------------------------
escena("tinta_plaza", "tinta", "plaza", [("tinta", "Quieto. Quieta. Lo que seas. No te muevas."), ("", "Alguien pinta muy deprisa. Mira, pinta, mira. Se para."), ("tinta", "Ya está. Bueno, no está. Nunca acabo ninguno. Si los acabo, se quedan quietos."),
       [("Mirar el cuadro", [("", "Eres tú. Falta una oreja."), ("tinta", "La oreja la dejo a tu imaginación.")]), ("Seguir sin moverse", [("tinta", "Ya puedes. De verdad. Me estás poniendo de los nervios.")])], ("tinta", "Tinta. Con mayúscula, por el oficio. Llévatelo.")], day=31, give=dict(meet=["tinta"], biome="starlitgrove", piece="frame_face", points=3))
escena("copo_reloj", "copo", "home.copo", [("copo", "Pasa, pasa. La sopa está templada. La hice ayer para que diera tiempo."), ("", "En la pared hay seis relojes. Cada uno marca una hora distinta."), ("copo", "Ese es la hora de aquí. Ese, la de cuando era pequeño. Ese no sé, pero suena bien."), ("yo", "Tic."), ("copo", "Tac. Exacto. Tú lo entiendes.")], day=33, hearts=dict(copo=2), after=["copo_sopa"], give=dict(points=5, chapter=True))
carta("perla_funcion", "perla", ["Estimado público:", "Esta noche represento, en la plaza, la tragedia de una almeja que quiso volar. Dura cuatro horas. He hecho una versión de cinco minutos por si alguien tiene cena.", "Habrá aplausos. Los he traído de casa."], "Perla, primera actriz de la cala", day=34, after=["perla_cala"], give=dict(seeds=20))
escena("perla_almeja", "perla", "plaza", [("", "Perla lleva una concha enorme atada a la espalda."), ("perla", "¡Oh, cielo! ¡Oh, azul! ¡Oh, qué lejos y qué poco pie tengo!"), ("nispero", "Esa concha se va a caer."), ("perla", "¡Níspero, estás en el público!"), ("nispero", "Es un dato."), ("", "La concha se cae. Rueda hasta la fuente. Perla la mira."), ("perla", "…Y así, por fin, voló."),
       [("Aplaudir mucho", [("yo", "¡Pip! ¡Pip! ¡Pip!"), ("perla", "Gracias. Gracias. No, de verdad. Más.")]), ("Traerle la concha", [("perla", "La has rescatado. Tienes papel en la segunda parte.")])]], day=35, after=["perla_funcion", "nispero_taller"], give=dict(points=5))
escena("zafiro_llega", "zafiro", "plaza", [("", "Hay alguien junto a la fuente con una maleta muy gastada. Mira las casas una por una, como si las contara."), ("zafiro", "Hola. ¿Sabes si por aquí hay dónde dormir unos días?"), ("zafiro", "Me llamo Zafiro. Vengo del Oasis de Cristal. Bueno, vengo de muchos sitios. Ese ha sido el último."),
       ("yo", "¿Pip?"), ("zafiro", "¿Tú vives aquí? ¿En cuál?"), [("Señalar la casa", [("zafiro", "Ah."), ("zafiro", "Tiene la luz apagada. Eso es bueno. Quiere decir que hay alguien.")]), ("Ofrecerle un rábano", [("", "Lo coge. Lo mira mucho rato, para ser un rábano."), ("zafiro", "Hacía años que no comía uno de estos.")])]], day=38, after=["moka_zeta"], free=True, give=dict(meet=["zafiro"], biome="crystaloasis", points=4))
escena("nispero_zafiro", "nispero", "shop.workshop", [("nispero", "Ha venido una persona a ver la silla."), ("nispero", "La de la pata corta. Se ha sentado. Se ha reído. Le ha puesto un papelito doblado debajo."), ("nispero", "Nueve años. Y era un papelito."), ("", "Níspero se da la vuelta y se pone a lijar algo que ya estaba lijado.")], day=40, after=["zafiro_llega", "nispero_silla"], give=dict(points=4))
escena("trufa_nombre", "trufa", "shop.nursery", [("trufa", "Begoña ha tenido una hoja nueva."), ("trufa", "le he puesto nombre a la hoja. también Begoña. es un lío, pero contestan las dos."), ("yo", "Pip, pip."), ("trufa", "eso es. una vez cada una.")], day=42, after=["trufa_trasplante"], give=dict(points=4, seeds=30))
carta("brisa_perdida", "brisa", ["He perdido una carta tuya. Te cuento lo que decía, que la leí sin querer:", "Decía que ha nevado, que el gato está bien y que gracias por los calcetines.", "¿Tienes gato? Si no, igual no era para ti. Avísame, que hay alguien en alguna parte sin saber lo de los calcetines."], "Brisa", day=44, after=["brisa_correo"], give=dict(points=3))
escena("lira_cancion", "lira", "beach", [("", "Se oye media canción. Va subiendo, va subiendo… y se para."), ("lira", "No me sale el final. Llevo así desde antes de tener canas. Bueno, no tengo canas, pero las espero."), ("lira", "La empezamos entre dos. Yo ponía la música y otra persona la letra. Se fue antes del último verso."),
       [("Tararear algo", [("yo", "Mm-mmm, mm."), ("lira", "No. Pero casi. ¡Casi! Hacía mucho que nadie decía casi.")]), ("Escuchar otra vez", [("", "La toca entera, hasta el hueco. El mar llena el hueco un rato."), ("lira", "Gracias. Hay quien escucha con las orejas. Tú, con todo.")])], ("lira", "Soy Lira. Vivo en el Oasis, pero vengo a que me dé el aire salado.")], day=46, give=dict(meet=["lira"], biome="crystaloasis", points=4))
escena("astra_error", "astra", "shop.bazaar", [("astra", "Voy a confesarte algo. No veo el futuro."), ("yo", "¡¿…?!"), ("astra", "Miro mucho a la gente. Es casi lo mismo y duele menos la cabeza."), ("astra", "Por ejemplo. Esa persona nueva, la de la maleta. Pasa por delante de tu casa todas las tardes. No entra. Se queda en la valla, cuenta las ventanas y se va."), ("astra", "Yo que tú, un día la invitaba a merendar. Eso tampoco es una predicción. Es un consejo.")], day=48, after=["zafiro_llega", "astra_horoscopo"], hearts=dict(astra=1), give=dict(points=4))
escena("zafiro_merienda", "zafiro", "home", [("zafiro", "¿Puedo? No quería molestar. Pasaba por aquí. Otra vez."), ("", "Tiene un pie en la tercera tabla del suelo. La tabla canta. Zafiro sonríe antes de que cante."), ("zafiro", "Qué bien la tienes. Está todo tan… puesto."), [("Enseñarle la casa", [("", "Rincón por rincón, sin moverse del sitio. Zafiro mira primero la pared y luego el mueble."), ("zafiro", "Aquí daba el sol por la mañana. Da. Da el sol, supongo.")]), ("Ofrecerle el mejor sitio", [("zafiro", "No, no. Ese es tuyo. Se nota: tiene tu forma.")])],
       ("zafiro", "Gracias. De verdad. Me voy, que se me hace tarde para no tener nada que hacer.")], day=51, after=["astra_error"], free=True, give=dict(points=8))
escena("kiwi_despacio", "kiwi", "garden", [("kiwi", "Copo me está enseñando a ir despacio."), ("kiwi", "Hoy he tardado un minuto entero en cruzar tu jardín."), ("kiwi", "¿Sabías que tienes un caracol? ¿Y que hay margaritas pequeñas dentro de las margaritas?"), ("yo", "Pip."), ("kiwi", "Llevo toda la vida pasando por encima de cosas."), ("", "Se queda callado tres segundos. Es su récord."), ("kiwi", "¡¡CARRERA!!")], day=54, after=["kiwi_apuesta"], hearts=dict(kiwi=2), give=dict(points=5, chapter=True))
escena("tinta_oreja", "tinta", "plaza", [("tinta", "He soñado con la oreja que falta."), ("tinta", "Me levanté, cogí el pincel y no la pinté. Fue una noche muy productiva."), ("lira", "¿Y si está acabado así?"), ("tinta", "¿Cómo va a estar acabado algo a lo que le falta un trozo?"), ("", "Lira no contesta. Mira al mar, que desde la plaza no se ve.")], day=57, after=["tinta_plaza", "lira_cancion"], give=dict(points=4))

# --- Tercer mes ------------------------------------------------------------------------------------------------------
carta("zafiro_caja", "zafiro", ["Me voy unos días a ordenar unas cosas al Oasis. Vuelvo. Esta vez lo digo y vuelvo.", "Te dejo una caja. No es un regalo: es que en la maleta ya no cabía y a ti te sobra pared.", "Si alguna vez encuentras una llave pequeña por casa, no la tires."], "Zafiro", day=61, after=["zafiro_merienda"], give=dict(piece="giftbox"))
escena("copo_puntual", "copo", "shop.cafe", [("", "La puerta se abre a las ocho en punto."), ("moka", "¿Copo?"), ("copo", "Buenos días."), ("moka", "¿Estás enfermo?"), ("copo", "No. Es que ayer no me fui."), ("moka", "…"), ("copo", "Se estaba muy bien.")], day=64, after=["copo_reloj"], give=dict(points=4, seeds=40))
escena("llave", None, "home", [("", "Hay algo brillando entre dos tablas. Justo en la que canta."), ("yo", "¡Pip!"), [("Tirar con cuidado", [("", "Sale una llave pequeña, con un hilo azul. Por eso cantaba.")]), ("Dar un saltito", [("", "La tabla canta más fuerte que nunca y escupe una llave pequeña con un hilo azul.")])], ("", "No abre la puerta. No abre nada de la casa. La cuelga donde pueda verla.")], day=68, after=["zafiro_caja"], free=True)
escena("trufa_grito", "trufa", "forest", [("trufa", "¡¡HA FLORECIDO!!"), ("", "Tres pájaros salen volando. Trufa se tapa la boca con las dos manos."), ("trufa", "perdón. ha florecido. Begoña. siete años. yo creía que no era de las que florecen."), ("yo", "¡Pip, pip, pip!"), ("trufa", "ya. ya lo sé. yo también quiero gritar otra vez. ¿lo hacemos bajito?"), ("", "Gritan bajito. Se oye hasta en la plaza.")], day=71, after=["trufa_nombre"], hearts=dict(trufa=2), give=dict(points=6, chapter=True))
escena("zafiro_verdad", "zafiro", "garden", [("", "Zafiro está sentada en el borde de la parcela, con las manos llenas de tierra."), ("zafiro", "Los planté yo. Los rábanos. La noche antes de irme."), ("yo", "…"), ("zafiro", "Viví aquí once años. Me fui porque quería ver un sitio donde la arena suena. Existe. Suena como una copa cuando pasas el dedo."),
       ("zafiro", "Pensaba volver a mi casa. Y al llegar vi la luz apagada, y a ti dentro, y pensé: qué bien. Ya no es mi casa. Es la que dejé mejor."), [("Enseñarle la llave", [("zafiro", "¡La tenías tú! Es de una caja de música. La canción se acaba en la caja: ahí guardé el último verso, para no perderlo."), ("zafiro", "Creo que ya sé a quién dársela.")]), ("Sentarse a su lado", [("", "No dicen nada durante un rato largo. Pasa una nube con forma de nube."), ("zafiro", "Hay una caja de música que abre con una llave pequeña. Dentro está el final de una canción. Me ayudarás a llevarla, ¿verdad?")])]],
       day=76, after=["llave"], free=True, give=dict(points=12, piece="music_box", chapter=True))
escena("lira_final", "lira", "beach", [("", "Zafiro le da la caja a Lira. No dice nada. Lira tampoco."), ("lira", "Has tardado."), ("zafiro", "Copo me ha dicho que eso no es malo."), ("", "La caja se abre. Suenan cuatro notas. Son muy sencillas."), ("lira", "¿Era eso? ¿Todo este tiempo? ¿Cuatro notas?"), ("zafiro", "Me gustaba más con el hueco. Pero ahora somos más para cantarla."), ("yo", "Mm-mmm, mm, mmm."), ("lira", "Eso. Exactamente eso. ¡Lo habías dicho tú, hace un mes!")], day=80, after=["zafiro_verdad", "lira_cancion"], free=True, give=dict(points=8))
escena("perla_critica", "perla", "shop.general", [("perla", "Coral, este espejo miente."), ("coral", "Ese espejo fue de una actriz famosísima."), ("perla", "Entonces dice la verdad. Me lo quedo."), ("", "Coral te guiña un ojo. Perla también. No se han visto.")], day=83, after=["perla_almeja"], give=dict(points=4, seeds=40))
escena("cena", "moka", "plaza", [("", "Han juntado todas las mesas. Ninguna tiene la misma altura; los platos hacen escalera."), ("moka", "¡He hecho galletas! Y antes de que digáis nada: están BIEN."), ("", "Silencio. Copo prueba una. Todos esperan. Copo tarda mucho en masticar."), ("copo", "Están… buenas."), ("moka", "¿Buenas?"), ("nispero", "Demasiado buenas. No me fío."), ("moka", "¡Zafiro me ha enseñado lo del numerito del horno!"),
       ("zafiro", "Las echo de menos quemadas."), ("moka", "Ya. Yo también. Mañana lo dejo como estaba."), [("Pedir otra", [("yo", "¡Pip!"), ("moka", "¡Para ti, la bandeja!")]), ("Mirar a todos", [("", "Hay once sillas. Hace noventa días, en tu casa no había ninguna.")])], ("zafiro", "Me quedo en el Oasis. Está a un paseo. Pero déjame plantar algo de vez en cuando.")],
       day=88, after=["lira_final", "copo_plaza", "nispero_taller", "trufa_invernadero"], phase=["dusk", "night"], free=True, give=dict(points=8, seeds=200))

# --- Lo que descubre la casa -----------------------------------------------------------------------------------------
escena("viga", None, "home", [("", "Al tirar la pared ha salido una viga antigua. Tiene rayas a lápiz, una encima de otra, como cuando se mide a alguien que crece."), ("", "La más alta está a la altura de la rodilla. Al lado, una letra: Z."), ("yo", "¿…?"), ("", "Se pone de espaldas a la viga. Le saca dos rayas.")], level=2, free=True, give=dict(seeds=40))
escena("dibujo", None, "home", [("", "Detrás del papel viejo había otro. Y detrás, un dibujo hecho con carboncillo: la casa, con once ventanas."), ("yo", "Uno, dos…"), ("", "La casa nunca ha tenido once ventanas. Todavía.")], level=3, free=True, give=dict(seeds=60))
escena("botella", None, "home", [("", "Bajo el suelo nuevo ha aparecido una botella con un papel dentro."), ("", "«Lista de la compra: té, hilo azul, un sitio donde quepan todos.»"), ("", "Las dos primeras están tachadas.")], level=4, free=True, give=dict(seeds=80, piece="candle"))
escena("sitio", "moka", "home", [("moka", "¡Pero si aquí cabe todo el valle!"), ("moka", "Copo ya ha elegido rincón. Dice que llegará el jueves."), ("", "En la puerta, alguien ha clavado un papel viejo. Es la lista. La tercera línea está tachada.")], level=5, free=True, give=dict(points=6))
escena("once", "nispero", "home", [("nispero", "He contado las ventanas. Once, si pones las que faltan."), ("nispero", "No hay casa más grande. No sé hacerla. Bueno, sé. No quiero."), ("nispero", "Está bien así. Eso no lo digo nunca.")], level=6, free=True, give=dict(points=8))

# --- Piezas que cuentan algo -----------------------------------------------------------------------------------------
escena("p_bed", None, "home", [("", "Prueba la cama. Primero una esquina. Luego la otra. Luego en diagonal."), ("yo", "Mmmmm."), ("", "Se ha dormido con las patas fuera.")], piece="bed_bear", phase=["dusk", "night"])
escena("p_telescope", "astra", "home", [("astra", "Me han dicho que alguien ha comprado mi telescopio."), ("astra", "Apunta ahí. No, ahí. Esa es la mía. No la compré: la vi primero."), [("Buscar una propia", [("", "Hay una muy pequeña, medio escondida. Parpadea."), ("astra", "Esa no tiene nombre. Ya sabes lo que toca.")]), ("Mirar la de Astra", [("astra", "¿A que sí?")])]], piece="telescope", phase=["night"], give=dict(points=6))
escena("p_piano", "lira", "home", [("lira", "He oído un piano desde la playa. Bueno, he oído un dedo."), ("", "Se sienta. Toca con dos manos y deja un hueco en medio, del tamaño de un dedo."), ("yo", "Plin."), ("lira", "Perfecto. Ahí iba.")], piece="piano", after=["lira_cancion"], give=dict(points=6))
escena("p_stove", "moka", "home", [("moka", "¡Tienes cocina! ¿Puedo?"), ("", "Diez minutos después sale humo."), ("moka", "Pues entonces no era mi horno.")], piece="stove", give=dict(points=5))
escena("p_books", None, "home", [("", "Ha abierto un libro del revés. Lleva así media hora."), ("yo", "Mmm. Mmm, mm."), ("", "Pasa la página. Está en la mejor parte.")], piece="books")
escena("p_easel", "tinta", "home", [("tinta", "¿Un caballete? ¿Tú?"), ("tinta", "Una regla: no lo acabes. Dos reglas: si lo acabas, no me lo digas.")], piece="easel", after=["tinta_plaza"], give=dict(points=4))
escena("p_clock", "copo", "home", [("copo", "Va dos minutos adelantado."), ("copo", "¿Me lo prestas un rato? Quiero saber qué se siente.")], piece="clock_tall", after=["copo_plaza"], give=dict(points=5))
escena("p_fireplace", None, "home", [("", "La primera chispa le ha dado un susto. La segunda, menos."), ("yo", "Ooooh."), ("", "Lleva un rato enseñándole las manos al fuego.")], piece="fireplace")
escena("p_kite", "kiwi", "garden", [("kiwi", "¡¿Eso es una cometa?! ¡Pero si las cometas son de correr!"), ("kiwi", "¡La colgáis en la pared! ¡Pobrecita! ¡La saco un rato!"), ("", "La devuelve al cabo de una hora. Trae hojas y parece más contenta.")], piece="kite", after=["kiwi_jardin"], give=dict(points=5))
escena("p_vanity", "perla", "home", [("perla", "Un tocador. Por fin una casa seria."), ("", "Se mira. Se mira. Se mira."), ("perla", "Continúa con lo tuyo, yo tengo para rato.")], piece="vanity", after=["perla_cala"], give=dict(points=5))
escena("p_tree", "trufa", "home", [("trufa", "has metido un árbol en casa."), ("trufa", "llevo toda la vida metiendo la casa en los árboles. no se me había ocurrido al revés.")], piece="tree_indoor", after=["trufa_invernadero"], give=dict(points=6))
escena("p_lighthouse", "coral", "garden", [("coral", "Ese faro es auténtico. Guió a un barco entero. Pequeño. De papel. En una bañera."), ("yo", "¡Pip!"), ("coral", "¿Ves? A ti no hace falta que te lo cuente dos veces.")], piece="little_lighthouse", give=dict(points=5))
escena("ocho", "coral", "home", [("coral", "Vengo a ver cómo están mis criaturas."), ("", "Saluda a cada mueble por su nombre. Todos tienen nombre."), ("coral", "Ocho cosas. Con ocho ya no es un sitio donde duermes. Es un sitio al que vuelves.")], pieces=8, give=dict(points=5, seeds=25))
escena("treinta", "nispero", "home", [("nispero", "Aquí hay treinta piezas y se puede andar."), ("nispero", "No sabes lo raro que es eso.")], pieces=30, after=["nispero_taller"], give=dict(points=5))

# --- Tiempo y estaciones ---------------------------------------------------------------------------------------------
escena("t_lluvia", None, "home", [("", "Llueve. Ha pegado la nariz al cristal y sigue una gota con el dedo."), ("yo", "…"), ("", "La gota gana.")], day=2, sky=["rain"])
escena("t_nieve", None, "garden", [("", "Ha salido a la nieve. Mira su huella. Al lado hay otra, para que la primera no esté sola.")], day=1, sky=["snow"], give=dict(seeds=20))
escena("t_niebla", "trufa", "garden", [("trufa", "hoy no se ve nada."), ("trufa", "es mi día favorito. nadie te mira."), ("", "Se la oye alejarse. O acercarse.")], day=6, sky=["fog"], after=["trufa_invernadero"], give=dict(points=4))
escena("t_viento", "brisa", "garden", [("brisa", "¡Día de viento! ¡Hoy reparto todo en una hora!"), ("", "Suelta la saca entera. Las cartas salen volando en todas direcciones."), ("brisa", "Hecho.")], sky=["wind"], after=["brisa_correo"], give=dict(points=4))
carta("e_brote", "brote", ["¡Ya he salido!", "Cada primavera me despierto debajo de algo distinto. Este año, debajo de tu buzón.", "Si ves tierra levantada, soy yo o es un topo. Saluda por si acaso."], "Brote", season="spring", day=3, give=dict(meet=["brote"], seeds=30))
carta("e_ola", "ola", ["Verano. Por fin.", "He llegado con la marea de las seis. Si oyes chapoteo de noche, no es nada: es que no sé estar en seco.", "Pásate por la playa. Hay sitio, es grande."], "Ola", season="summer", day=3, give=dict(meet=["ola"], seeds=30))
carta("e_hojarasca", "hojarasca", ["Las hojas ya crujen. Es mi señal.", "Traigo setas, castañas y una manta que pesa como un oso.", "Este año he prometido no rastrillar los jardines de los demás. A ver cuánto aguanto."], "Hojarasca", season="autumn", day=3, give=dict(meet=["hojarasca"], seeds=30))
carta("e_escarcha", "escarcha", ["He dibujado algo en tu ventana esta noche. Míralo antes de que salga el sol, que es cuando lo borran.", "Me quedo hasta que se derrita el último charco."], "Escarcha", season="winter", day=3, give=dict(meet=["escarcha"], seeds=30))
escena("e_invierno", "escarcha", "plaza", [("escarcha", "La fuente se ha helado. No he sido yo."), ("escarcha", "He sido yo."), [("Poner un pie", [("", "El pie se va. El resto se queda donde estaba, por poco."), ("escarcha", "Se llama estilo libre.")]), ("Tocar el hielo", [("yo", "¡Brrr!"), ("escarcha", "Gracias. Es lo más bonito que me han dicho.")])]], season="winter", after=["e_escarcha", "moka_invita"], give=dict(points=6))
escena("e_primavera", "brote", "garden", [("brote", "He plantado una cosa en tu jardín. No sé qué es. Me la dio un pájaro sin explicarme nada."), ("yo", "¿Pip?"), ("brote", "¡Eso mismo le dije yo!")], season="spring", after=["e_brote"], give=dict(points=6, piece="vase"))
escena("e_verano", "ola", "beach", [("ola", "Shhh. Las olas de noche van de siete en siete. Cuéntalas."), ("", "Una, dos, tres… cuatro… cinco…"), ("ola", "¿Lo ves? Nadie llega nunca al siete despierto.")], season="summer", after=["e_ola", "kiwi_playa"], phase=["dusk", "night"], give=dict(points=6))
escena("e_otono", "hojarasca", "forest", [("", "Hay un montón de hojas perfecto. Ni una fuera de sitio."), ("hojarasca", "He tardado cuatro días. Ni se te ocurra."), [("Saltar", [("yo", "¡¡PIIIP!!"), ("hojarasca", "…Apártate, que ahora voy yo.")]), ("No saltar", [("hojarasca", "Eres buena gente."), ("hojarasca", "Qué demonios. ¡SALTA!")])]], season="autumn", after=["e_hojarasca", "trufa_nota"], give=dict(points=6))

# --- Después ---------------------------------------------------------------------------------------------------------
carta("d_zafiro", "zafiro", ["La arena ha vuelto a sonar esta mañana. La he grabado en una caracola, pero solo se oye el mar. Las caracolas van a lo suyo.", "¿Qué tal la tercera tabla? ¿Sigue cantando?"], "Zafiro", day=95, after=["cena"], give=dict(seeds=60))
escena("d_gato", "moka", "shop.cafe", [("", "En la silla que no es de nadie hay un gato."), ("moka", "No digas nada. No te muevas. Lleva ahí desde las ocho."), ("yo", "…"), ("moka", "Le he servido una galleta quemada. Se la ha comido."), ("moka", "Sabía yo que había que guardarle el sitio.")], day=102, after=["cena"], give=dict(points=8))
escena("d_nispero", "nispero", "shop.workshop", [("nispero", "Sí."), ("yo", "¿…?"), ("nispero", "Nada. Quería probar cómo suena.")], day=110, after=["cena"], hearts=dict(nispero=3), give=dict(points=8, chapter=True))
escena("d_tinta", "tinta", "plaza", [("tinta", "He acabado uno."), ("", "Es la plaza, la noche de la cena. Están todos. Están todas las orejas."), ("tinta", "Y no se ha quedado quieto. Míralo bien.")], day=118, after=["cena", "tinta_oreja"], give=dict(points=8, piece="painting"))
carta("d_copo", "copo", ["Feliz aniversario.", "Todavía no toca. Pero como la mando ahora, llegará justo."], "Copo", day=330, after=["copo_reloj"], give=dict(seeds=120))
escena("d_ano", "moka", "plaza", [("", "Hay una vela en la mesa de fuera. Una sola."), ("moka", "¿Sabes qué día es hoy? Hace un año llovía y tú traías un hatillo más grande que tú."), ("copo", "¡Felicidades! ¡He llegado el primero!"), ("moka", "Copo, la fiesta fue ayer. Se nos olvidó a todos. Así que es hoy."), ("yo", "¡Pip!")], day=365, after=["cena"], free=True, give=dict(points=10, seeds=365, piece="cake"))


def main():
    rules = [r for r, _ in S]
    texts = dict(intro=INTRO, stories={r["id"]: t for r, t in S}, pieces=PIEZAS, chats=CHARLAS, moments=dict(acts=ACTOS, sky=CIELO, news=NOVEDADES))
    data = RULES.parent
    fallos = comprobar([x["id"] for x in json.loads((data / "home.json").read_text())["items"]], [x["id"] for x in json.loads((data / "balance.json").read_text())["village"]["neighbours"]])
    fallos += momentos_bien(json.loads((data / "cozy.json").read_text()), [x["id"] for x in json.loads((data / "balance.json").read_text())["village"]["neighbours"]])
    assert not fallos, "; ".join(fallos)
    ids = [r["id"] for r in rules]
    assert len(ids) == len(set(ids)), "identificadores repetidos"
    for r, t in S:
        assert (t.get("l") or t.get("p")), r["id"]
        assert all(a in ids for a in r.get("after", [])), r["id"]
    clean = [{k: v for k, v in r.items() if v is not None} for r in rules]
    out = '{ "stories": [\n' + ",\n".join("  " + json.dumps(r, ensure_ascii=False) for r in clean) + "\n] }\n"
    txt = json.dumps(texts, ensure_ascii=False, indent=1) + "\n"
    if "comprobar" in sys.argv:
        assert RULES.read_text() == out and TEXTS.read_text() == txt, "hay que volver a generar"
    else:
        RULES.write_text(out); TEXTS.write_text(txt)
    print(len(ids), "historias:", sum(r["kind"] == "scene" for r in rules), "escenas y", sum(r["kind"] == "letter" for r in rules), "cartas")


main()
