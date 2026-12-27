#!/usr/bin/env python3
"""Genera y comprueba los textos de interfaz (es / en).

  python3 scripts/textos.py generar     escribe Web/i18n/*.json a partir de la tabla
  python3 scripts/textos.py comprobar   falla si el código usa una clave que no existe

Solo hay etiquetas funcionales de interfaz. Los diálogos y textos narrativos no se escriben aquí.
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
T = {
    # Comunes
    "common.ok": ("Aceptar", "OK"), "common.cancel": ("Cancelar", "Cancel"), "common.close": ("Cerrar", "Close"), "common.back": ("Volver", "Back"),
    # La ficha
    "profile.tab.state": ("Cómo está", "How it is"), "profile.tab.skills": ("Qué sabe", "What it knows"), "profile.tab.self": ("Cómo es", "Who it is"),
    "profile.day": ("día %@", "day %@"), "profile.fine": ("Está a gusto", "Feeling fine"), "profile.fine.none": ("No le hace falta nada", "Needs nothing right now"),
    "profile.next": ("Lo próximo: %1$@, dentro de %2$@", "Next: %1$@, in %2$@"), "profile.minutes": ("%@ min", "%@ min"), "profile.hours": ("%@ h", "%@ h"),
    "profile.verb.satiety": ("comer", "food"), "profile.verb.hydration": ("beber", "water"), "profile.verb.energy": ("dormir", "sleep"), "profile.verb.bathroom": ("ir al baño", "the toilet"), "profile.verb.hygiene": ("un baño", "a bath"), "profile.verb.health": ("cuidar su salud", "health care"),
    "profile.verb.happiness": ("mimos", "petting"), "profile.verb.social": ("compañía", "company"), "profile.verb.stimulation": ("jugar", "play"), "profile.verb.comfort": ("ordenar la casa", "tidying"),
    "profile.in": ("Aguanta %@", "Good for %@"), "profile.calm": ("Bien", "Fine"), "profile.rising": ("Subiendo", "Going up"),
    "profile.now.critical": ("Urgente", "Urgent"), "profile.now.low": ("Le hace falta ya", "Needed now"), "profile.now.attention": ("Le vendría bien", "Would be nice"),
    "profile.group.body": ("Cuerpo", "Body"), "profile.group.mind": ("Ánimo", "Mood"),
    "profile.need.satiety": ("Tiene hambre", "Hungry"), "profile.need.hydration": ("Tiene sed", "Thirsty"), "profile.need.energy": ("Tiene sueño", "Sleepy"), "profile.need.bathroom": ("Quiere ir al baño", "Needs the toilet"),
    "profile.need.hygiene": ("Necesita un baño", "Needs a bath"), "profile.need.health": ("Le falta salud", "Health is low"), "profile.need.happiness": ("Necesita alegría", "Needs cheering up"), "profile.need.social": ("Quiere compañía", "Wants company"),
    "profile.need.stimulation": ("Quiere jugar", "Wants to play"), "profile.need.comfort": ("Quiere una casa limpia", "Wants a clean home"),
    "profile.do.feed": ("Dar de comer", "Feed"), "profile.do.water": ("Dar agua", "Give water"), "profile.do.sleep": ("A dormir", "To bed"), "profile.do.toilet": ("Al baño", "To the toilet"), "profile.do.bath": ("Bañar", "Bathe"),
    "profile.do.caress": ("Mimar", "Pet"), "profile.do.play": ("Jugar", "Play"), "profile.do.clean": ("Limpiar", "Clean"), "profile.do.clinic": ("Ver la clínica", "See the clinic"),
    "profile.how.satiety": ("Sube al comer. Con hambre se cansa antes y pierde alegría.", "Eating raises it. When hungry it tires sooner and loses joy."),
    "profile.how.hydration": ("Sube al beber. Con sed se cansa antes.", "Drinking raises it. When thirsty it tires sooner."),
    "profile.how.energy": ("Sube al dormir. De noche descansa durante horas; de día le basta una siesta.", "Sleeping raises it. At night it rests for hours; by day a nap is enough."),
    "profile.how.bathroom": ("Baja al comer y beber. Si nadie le lleva a tiempo, acaba en el suelo.", "Eating and drinking lower it. Left too long, it ends up on the floor."),
    "profile.how.hygiene": ("Sube con un baño. Con el pelo sucio está peor en todas partes.", "A bath raises it. A dirty coat makes everywhere less comfortable."),
    "profile.how.health": ("Se recupera sola cuando come, bebe, duerme y va limpia. Si varias cosas llegan al límite, cae.", "It recovers on its own with food, water, sleep and washing. It falls when several needs hit the limit."),
    "profile.how.happiness": ("Sube con mimos y juegos. Baja antes si algo del cuerpo va mal.", "Petting and play raise it. It drops sooner when the body is not well."),
    "profile.how.social": ("Sube con mimos y jugando contigo.", "Petting and playing with you raise it."),
    "profile.how.stimulation": ("Sube con juguetes y minijuegos. Si se aburre, también pierde alegría.", "Toys and minigames raise it. Boredom also costs joy."),
    "profile.how.comfort": ("Sube al dormir, con un baño y con la casa limpia.", "Sleep, baths and a clean home raise it."),
    "profile.talent": ("Hay un talento por elegir", "There is a talent to choose"), "profile.pick": ("Elegir", "Choose"), "profile.enough": ("Por hoy basta", "Enough for today"),
    "profile.skills.how": ("Mejoran con lo que hacéis. Toca una para ver cómo.", "They grow with what you do. Tap one to see how."), "profile.crafts.how": ("Los aprende por su cuenta, trabajando.", "It learns these on its own, by working."),
    "profile.points": ("%1$@ de %2$@", "%1$@ of %2$@"), "profile.toNext": ("Faltan %1$@ puntos para el nivel %2$@", "%1$@ points to level %2$@"), "profile.practice": ("Mejora con", "Improves with"), "profile.gain": ("+%@ puntos", "+%@ points"),
    "profile.today": ("Práctica de hoy", "Today's practice"), "profile.path": ("Camino de talentos", "Talent path"), "profile.path.how": ("En cada parada se elige uno de los dos.", "At each stop you choose one of the two."),
    "profile.path.done": ("Talento elegido", "Talent chosen"), "profile.path.locked": ("Se abre en el nivel %@", "Opens at level %@"),
    "practice.play": ("Juguetes", "Toys"), "practice.rainGame": ("Rocío veloz", "Quick dew"), "practice.rhythm": ("Latidos de luz", "Light beats"), "practice.puzzle": ("Memoria y colores", "Memory and colours"), "practice.caress": ("Mimos", "Petting"),
    "practice.bath": ("Baño", "Bath"), "practice.brush": ("Dientes", "Teeth"), "practice.checkup": ("Revisión", "Check-up"), "practice.treatment": ("Curas", "Treatment"), "practice.clean": ("Limpiar", "Cleaning"), "practice.toilet": ("Ir al baño", "Toilet"), "practice.bedtime": ("Dormir a su hora", "Bed on time"),
    "profile.soul.how": ("Su carácter cambia despacio, según lo que vivís.", "Its character changes slowly with what you live together."), "profile.traits": ("Su carácter", "Its character"), "profile.traits.all": ("Ver los %@ rasgos", "See all %@ traits"),
    "profile.trait.strong": ("Destaca", "Stands out"), "profile.trait.mid": ("Normal", "Average"), "profile.trait.weak": ("Poco", "A little"),
    "profile.foods": ("Comidas que ha probado", "Foods it has tried"), "profile.foods.none": ("Aún no se sabe qué le gusta. Prueba platos distintos.", "Its tastes are still unknown. Try different dishes."), "profile.foods.try": ("Ir a la despensa", "Go to the pantry"),
    "profile.story": ("Lo que habéis hecho", "What you have done"), "story.meals": ("comidas", "meals"), "story.caresses": ("mimos", "pettings"), "story.plays": ("ratos de juego", "play times"), "story.baths": ("baños", "baths"), "story.games": ("minijuegos", "minigames"), "story.harvests": ("cosechas", "harvests"),
    "soul.curious": ("Alma curiosa", "Curious soul"), "soul.calm": ("Alma tranquila", "Calm soul"), "soul.joker": ("Alma bromista", "Playful soul"), "soul.protector": ("Alma protectora", "Protective soul"), "soul.artist": ("Alma de artista", "Artist soul"),
    "soul.adventurer": ("Alma aventurera", "Adventurous soul"), "soul.dreamer": ("Alma soñadora", "Dreamy soul"), "soul.active": ("Alma inquieta", "Restless soul"), "soul.methodical": ("Alma ordenada", "Tidy soul"), "soul.sociable": ("Alma sociable", "Sociable soul"),
    "soul.shy": ("Alma tímida", "Shy soul"), "soul.explorer": ("Alma exploradora", "Explorer soul"), "soul.tender": ("Alma tierna", "Tender soul"), "soul.tenacious": ("Alma tenaz", "Tenacious soul"),
    "trait.how.sociability": ("Crece con mimos y tomando el té.", "Grows with petting and tea time."), "trait.how.curiosity": ("Crece al probar comidas, leer y en los minijuegos.", "Grows by trying foods, reading and minigames."), "trait.how.vigor": ("Crece con juguetes, ejercicio y trabajo en el huerto.", "Grows with toys, exercise and garden work."),
    "trait.how.creativity": ("Crece al pintar, tocar música, cocinar y construir con bloques.", "Grows by painting, music, cooking and building blocks."), "trait.how.patience": ("Crece al pescar, tejer, leer y regar.", "Grows by fishing, knitting, reading and watering."), "trait.how.courage": ("Crece con los malabares.", "Grows with juggling."),
    "trait.how.independence": ("Crece al aprender costumbres y pasar ratos a solas.", "Grows by learning habits and spending time alone."), "trait.how.order": ("Crece con la limpieza, los baños y al barrer.", "Grows with cleaning, baths and sweeping."), "trait.how.sensitivity": ("Crece al pintar, escribir, tejer y cuidar flores.", "Grows by painting, writing, knitting and tending flowers."),
    "trait.how.perseverance": ("Crece con las obras, el ejercicio y los minijuegos.", "Grows with projects, exercise and minigames."), "trait.how.empathy": ("Crece con mimos, escribiendo y mirando pájaros.", "Grows with petting, writing and watching birds."), "trait.how.humor": ("Crece con juguetes, música y pompas.", "Grows with toys, music and bubbles."),
    "trait.how.exploration": ("Crece en los paseos, tras las mariposas y mirando estrellas.", "Grows on walks, chasing butterflies and watching stars."), "trait.how.nature": ("Crece en el huerto, pescando y mirando pájaros.", "Grows in the garden, fishing and watching birds."),
    # Menús
    "hud.menu": ("Menú", "Menu"), "menu.path": ("Camino", "Path"), "menu.home": ("Casa", "Home"), "menu.album": ("Álbum", "Album"), "menu.settings": ("Ajustes", "Settings"),
    "guide.do": ("Hacer", "Do it"), "guide.see": ("Ver", "See"), "guide.urgent": ("Lo necesita ya", "Needs it now"), "guide.need": ("Le vendría bien", "Would be nice"), "guide.prize": ("Premio ganado", "Prize earned"),
    "guide.grow": ("Para crecer", "To grow"), "guide.today": ("Encargo de hoy", "Today's errand"), "guide.calm": ("Todo al día", "All caught up"),
    "guide.need.feed": ("Dale de comer", "Feed it"), "guide.need.water": ("Dale agua", "Give it water"), "guide.need.caress": ("Hazle mimos", "Pet it"), "guide.need.play": ("Jugad un rato", "Play together"),
    "guide.need.bath": ("Dale un baño", "Give it a bath"), "guide.need.toilet": ("Llévalo al baño", "Take it to the toilet"), "guide.need.sleep": ("Tiene sueño: a dormir", "Sleepy: time for bed"), "guide.need.rest": ("Que descanse", "Let it rest"),
    "guide.need.clean": ("Recoge la casa", "Clean up the house"), "guide.need.clinic": ("No se encuentra bien", "It feels unwell"),
    "guide.plot.harvest": ("Cosecha lista: %@", "Ready to harvest: %@"), "guide.plot.water": ("Le falta agua: %@", "Needs water: %@"), "guide.plot.weed": ("Quita las malas hierbas", "Pull the weeds"),
    "guide.plot.till": ("Prepara la tierra de un bancal", "Prepare a garden bed"), "guide.plot.sow": ("Siembra un bancal vacío", "Sow an empty bed"),
    "guide.crop": ("Próxima cosecha: %1$@, en %2$@", "Next harvest: %1$@, in %2$@"), "guide.grows": ("Crece en %@", "Grows in %@"), "guide.asleep": ("Está durmiendo", "It is asleep"), "guide.free": ("No necesita nada ahora", "Nothing needed right now"),
    "path.title": ("Camino", "Path"), "path.stages": ("Etapa: %1$@, %2$@ de %3$@", "Stage: %1$@, %2$@ of %3$@"), "path.lived": ("Vivir cosas", "Live things"), "path.lived.count": ("%1$@ de %2$@", "%1$@ of %2$@"),
    "path.time": ("Cumplir la edad", "Reach the age"), "path.time.left": ("faltan %@", "%@ left"), "path.full": ("Completo", "Complete"), "path.how": ("Crece cuando se llenan las dos barras.", "It grows when both bars are full."),
    "path.now": ("Puedes hacerlo ahora", "You can do this now"), "path.now.none": ("Nada pendiente ahora mismo. Más tarde habrá más.", "Nothing to do right now. More later."), "path.enough": ("Ya ha vivido lo suficiente en esta etapa. Solo falta tiempo.", "It has lived enough in this stage. Only time is left."),
    "path.all": ("Ver las %@ tareas de esta etapa", "See all %@ tasks of this stage"), "path.less": ("Ver menos", "Show less"), "path.today": ("Encargos de hoy", "Today's errands"), "path.today.new": ("nuevos en %@", "new in %@"),
    "path.today.how": ("Opcionales. Dan semillas doradas para comprar.", "Optional. They give golden seeds to spend."), "path.week": ("Ver los %@ de la semana", "See this week's %@"),
    "when.meals": ("Cuando tenga hambre", "When it is hungry"), "when.drinks": ("Cuando tenga sed", "When it is thirsty"), "when.caresses": ("En unos minutos", "In a few minutes"), "when.plays": ("Dentro de un rato", "In a while"),
    "when.baths": ("Cuando se ensucie", "When it gets dirty"), "when.tidies": ("Cuando haya algo que recoger", "When there is something to clean"), "when.sleeps": ("Cerca de su hora de dormir", "Near its bedtime"), "when.games": ("Cuando tenga energía", "When it has energy"),
    "when.checkups": ("Mañana", "Tomorrow"), "when.brushings": ("Más tarde", "Later"), "when.foods": ("Cuando tenga hambre y haya algo nuevo", "When it is hungry and there is something new"), "when.purchases": ("Te faltan semillas doradas", "You need more golden seeds"),
    "when.quests": ("Con los encargos de abajo", "With the errands below"), "when.tending": ("Cuando el huerto pida algo", "When the garden needs something"), "when.harvests": ("Cuando madure algo", "When something ripens"), "when.crops": ("Cuando madure algo nuevo", "When something new ripens"),
    "when.dishes": ("Cocina por su cuenta si hay verduras", "Cooks on its own if there are vegetables"), "when.recipes": ("Prueba platos por su cuenta", "Tries dishes on its own"), "when.artworks": ("Pinta por su cuenta", "Paints on its own"),
    "when.projects": ("Construye por su cuenta con materiales", "Builds on its own with materials"), "when.craft": ("Aprende haciendo cosas", "Learns by doing"), "when.mastery": ("Aprende haciendo cosas", "Learns by doing"), "when.habits": ("Se aprenden repitiendo", "Learned by repeating"),
    "when.later": ("Llega con el tiempo", "Comes with time"),
    "home.title": ("Casa", "Home"), "home.look": ("Ir a mirar", "Go and look"), "home.ripe": ("%@ para cosechar", "%@ to harvest"), "home.waiting": ("%@ por atender", "%@ need care"), "home.next": ("%1$@ en %2$@", "%1$@ in %2$@"), "home.empty": ("Nada sembrado", "Nothing sown"),
    "home.works.all": ("Todo construido", "Everything built"), "home.works.now": ("%1$@ · %2$@ de %3$@", "%1$@ · %2$@ of %3$@"), "home.works.want": ("Siguiente: %@", "Next: %@"), "home.dishes": ("%1$@ de %2$@ platos", "%1$@ of %2$@ dishes"),
    "home.pantry": ("Despensa", "Pantry"), "home.pantry.detail": ("%@ alimentos", "%@ foods"), "garden.how": ("Cavar gasta fibra y arcilla, y plantar gasta un sobre. Sin sed ni malas hierbas, la cosecha es mayor.", "Digging uses fibre and clay, and planting uses a packet. No thirst and no weeds means a bigger harvest."), "garden.all": ("Ver todo el huerto", "See the whole garden"),
    "later.more": ("Y %@ más por descubrir", "And %@ more to discover"),
    "album.title": ("Álbum", "Album"), "album.how": ("Lo que habéis conseguido y lo que ha hecho.", "What you achieved and what it made."), "album.medals": ("%1$@ de %2$@", "%1$@ of %2$@"), "album.art": ("Pintados: %@", "Painted: %@"), "album.diary": ("Entradas: %@", "Entries: %@"),
    # Alta
    "onboarding.name": ("Nombre", "Name"), "onboarding.name.placeholder": ("Nombre de la criatura", "Creature name"),
    "onboarding.lineage": ("Linaje", "Lineage"), "onboarding.mode": ("Modo de cuidado", "Care mode"),
    "onboarding.start": ("Empezar", "Start"),
    "lineage.brumal": ("Brumal", "Brumal"), "lineage.nacar": ("Nácar", "Nacar"), "lineage.lucero": ("Lucero", "Lucero"),
    "mode.serene": ("Sereno", "Serene"), "mode.standard": ("Estándar", "Standard"), "mode.challenge": ("Reto", "Challenge"),
    "mode.serene.detail": ("Las necesidades bajan despacio. No enferma de gravedad ni muere.",
                             "Needs drop slowly. It never falls gravely ill or dies."),
    "mode.standard.detail": ("Ritmo normal. Puede morir si pasa mucho tiempo sin cuidados.",
                             "Normal pace. It can die if it goes without care for a long time."),
    "mode.challenge.detail": ("Todo baja más rápido y hay menos margen para salvarla.",
                             "Everything drops faster and there is less time to save it."),
    # Escena
    "scene.egg": ("Casa. El huevo se incuba en la cama.", "Home. The egg is incubating in the bed."),
    "scene.pet": ("%1$@, %2$@.", "%1$@, %2$@."),
    "scene.missing": ("Faltan los recursos 3D en la app.", "3D assets are missing from the app."),
    "place.home": ("Dormitorio", "Bedroom"), "place.kitchen": ("Cocina", "Kitchen"), "place.garden": ("Jardín", "Garden"), "place.care": ("Baño", "Bathroom"),
    "room.den": ("Dormitorio", "Bedroom"), "room.washKitchen": ("Cocina y baño", "Kitchen and bath"),
    # Cabecera
    "hud.level": ("Nivel %@", "Level %@"), "hud.seeds": ("%@ semillas doradas", "%@ golden seeds"),
    # Huevo
    "egg.title": ("Huevo", "Egg"), "egg.remaining": ("Nace en %@", "Hatches in %@"), "egg.warm": ("Dar calor", "Warm"),
    # Acciones
    "action.feed": ("Comer", "Feed"), "action.water": ("Agua", "Water"), "action.caress": ("Mimar", "Pet"),
    "action.play": ("Jugar", "Play"), "action.bath": ("Baño", "Bath"), "action.toilet": ("Aseo", "Toilet"),
    "action.sleep": ("Dormir", "Sleep"), "action.wake": ("Despertar", "Wake"), "action.lamp": ("Luz", "Lamp"),
    "action.clean": ("Limpiar", "Clean"),
    # Baño y limpieza
    "toilet.title": ("En el baño", "Toilet"), "toilet.training": ("Aprender a ir solo", "Toilet training"),
    "toilet.how": ("Llévalo cuando tenga ganas y acarícialo al terminar.", "Take it when it needs to go and pet it afterwards."),
    "toilet.learned": ("Ya va solo", "Goes on its own"), "toilet.urge": ("%@ tiene ganas de ir al baño", "%@ needs the toilet"),
    "toilet.praised": ("La caricia le ayuda a aprender", "The praise helps it learn"),
    "toilet.pee": ("Pis", "Pee"), "toilet.firm": ("Caca normal", "Normal poop"), "toilet.soft": ("Caca blanda: demasiado dulce", "Soft poop: too many sweets"),
    "toilet.hard": ("Caca dura: le falta agua", "Hard poop: needs more water"), "toilet.in": ("en el baño", "in the toilet"), "toilet.out": ("en el suelo", "on the floor"),
    "action.game": ("Minijuego", "Minigame"),
    # Necesidades
    "needs.title": ("Estado", "Status"), "needs.level": ("Nivel", "Level"), "needs.bond": ("Vínculo", "Bond"),
    "needs.stage": ("Etapa", "Stage"), "needs.nextStage": ("Siguiente etapa", "Next stage"), "needs.mode": ("Modo", "Mode"),
    "need.satiety": ("Saciedad", "Satiety"), "need.hydration": ("Hidratación", "Hydration"), "need.energy": ("Energía", "Energy"),
    "need.happiness": ("Felicidad", "Happiness"), "need.hygiene": ("Higiene", "Hygiene"), "need.comfort": ("Comodidad", "Comfort"),
    "need.social": ("Compañía", "Company"), "need.health": ("Salud", "Health"), "need.stimulation": ("Estímulo", "Stimulation"),
    "need.bathroom": ("Aseo", "Toilet"),
    "band.critical": ("Crítico", "Critical"), "band.low": ("Bajo", "Low"), "band.attention": ("Atención", "Attention"),
    "band.good": ("Bien", "Good"), "band.great": ("Muy bien", "Great"),
    "mood.asleep": ("Durmiendo", "Asleep"), "mood.sick": ("Malestar", "Unwell"), "mood.hungry": ("Hambre", "Hungry"),
    "mood.thirsty": ("Sed", "Thirsty"), "mood.exhausted": ("Cansancio", "Tired"), "mood.dirty": ("Necesita baño", "Needs a bath"),
    "mood.needsToilet": ("Necesita aseo", "Needs the toilet"), "mood.sad": ("Tristeza", "Sad"), "mood.lonely": ("Soledad", "Lonely"),
    "mood.bored": ("Aburrimiento", "Bored"), "mood.uncomfortable": ("Incomodidad", "Uncomfortable"),
    "mood.content": ("Tranquilidad", "Content"), "mood.happy": ("Alegría", "Happy"), "mood.radiant": ("Radiante", "Radiant"),
    "stage.egg": ("Huevo", "Egg"), "stage.newborn": ("Recién nacido", "Newborn"), "stage.baby": ("Bebé", "Baby"),
    "stage.child": ("Infancia", "Child"), "stage.juvenile": ("Juvenil", "Juvenile"), "stage.teen": ("Adolescente", "Teen"),
    "stage.youngAdult": ("Adulto joven", "Young adult"), "stage.adult": ("Adulto", "Adult"), "stage.veteran": ("Veterano", "Veteran"),
    "bond.strangers": ("Desconocidos", "Strangers"), "bond.firstTrust": ("Primera confianza", "First trust"),
    "bond.companions": ("Compañeros", "Companions"), "bond.greatFriends": ("Grandes amigos", "Great friends"),
    "bond.deepBond": ("Vínculo profundo", "Deep bond"),
    "trait.sociability": ("Sociabilidad", "Sociability"), "trait.curiosity": ("Curiosidad", "Curiosity"), "trait.vigor": ("Vigor", "Vigor"),
    "trait.creativity": ("Creatividad", "Creativity"), "trait.patience": ("Paciencia", "Patience"), "trait.courage": ("Valentía", "Courage"),
    "trait.independence": ("Independencia", "Independence"), "trait.order": ("Orden", "Order"),
    "trait.sensitivity": ("Sensibilidad", "Sensitivity"), "trait.perseverance": ("Perseverancia", "Perseverance"),
    "trait.empathy": ("Empatía", "Empathy"), "trait.humor": ("Humor", "Humor"), "trait.exploration": ("Exploración", "Exploration"),
    "trait.nature": ("Naturaleza", "Nature"),
    # Comida
    "food.title": ("Despensa", "Pantry"), "food.market": ("Mercado", "Market"), "food.free": ("Gratis", "Free"),
    "food.owned": ("Tienes %@", "You have %@"), "food.buy": ("Comprar %1$@ por %2$@ semillas doradas", "Buy %1$@ for %2$@ golden seeds"),
    "food.category.basic": ("Básico", "Basic"), "food.category.fruit": ("Fruta", "Fruit"),
    "food.category.vegetable": ("Verdura", "Vegetable"), "food.category.cooked": ("Cocinado", "Cooked"),
    "food.category.soup": ("Sopa", "Soup"), "food.category.dessert": ("Postre", "Dessert"),
    "food.category.snack": ("Tentempié", "Snack"), "food.category.drink": ("Bebida", "Drink"),
    "food.papilla_valle": ("Papilla del valle", "Valley porridge"), "food.bayas_silvestres": ("Bayas silvestres", "Wild berries"),
    "food.sopa_nube": ("Sopa de nube", "Cloud soup"), "food.tostada_semilla_dorada": ("Tostada de semilla dorada", "Golden seed toast"),
    "food.perlas_rocio": ("Perlas de rocío", "Dew pearls"), "food.crema_calabaza": ("Crema de calabaza", "Pumpkin cream"),
    "food.bayas_lunares": ("Bayas lunares", "Moon berries"), "food.galletas_hojarasca": ("Galletas de hojarasca", "Leaf-litter cookies"),
    "food.infusion_petalo": ("Infusión de pétalo", "Petal infusion"), "food.brochetas_bosque": ("Brochetas del bosque", "Forest skewers"),
    "food.compota_brumosa": ("Compota brumosa", "Misty compote"), "food.ensalada_trebol": ("Ensalada de trébol", "Clover salad"),
    "food.pudin_niebla": ("Pudin de niebla", "Fog pudding"), "food.arroz_lenteja_nube": ("Arroz con lenteja de nube", "Cloud lentil rice"),
    "food.nectar_flor_papel": ("Néctar de flor de papel", "Paper flower nectar"),
    "food.rollito_alga_dulce": ("Rollito de alga dulce", "Sweet seaweed roll"),
    # Minijuego
    "game.rain.title": ("Rocío veloz", "Quick dew"),
    "game.rain.how": ("Arrastra para mover el cuenco. Azul +1, dorada +5, barro −2.",
                      "Drag to move the bowl. Blue +1, golden +5, mud −2."),
    "game.prize": ("Ahora los premios están al %@ %%. Se recuperan solos en unas horas.", "Prizes are at %@%% now. They recover on their own in a few hours."),
    "game.list": ("Minijuegos", "Minigames"), "game.best": ("Récord: %@", "Best: %@"), "game.level": ("Nivel %1$@ de %2$@", "Level %1$@ of %2$@"),
    "game.memory.title": ("Bosque de memoria", "Memory woods"),
    "game.memory.how": ("Mira las cartas y encuentra las parejas. Si las encadenas, suman más.", "Look at the cards and find the pairs. Chaining them scores more."),
    "game.memory.card": ("Carta %1$@: %2$@", "Card %1$@: %2$@"), "game.memory.hidden": ("tapada", "face down"),
    "game.garden.title": ("Jardín de colores", "Colour garden"),
    "game.garden.how": ("Une tres o más plantas iguales y completa los tres encargos. Con seis o más, sale una semilla comodín.",
                        "Link three or more matching plants and fill the three orders. Six or more leave a wild seed."),
    "game.garden.cell": ("%1$@, fila %2$@, columna %3$@", "%1$@, row %2$@, column %3$@"), "game.moves": ("Movimientos: %@", "Moves: %@"), "game.garden.won": ("¡Encargos completos!", "All orders filled!"),
    "game.pulse.title": ("Latidos de luz", "Light beats"),
    "game.pulse.how": ("Toca cada farol cuando el anillo llegue a su luz. Se juega igual sin sonido.", "Tap each lantern when the ring reaches its light. It plays just as well without sound."),
    "game.pulse.lane": ("Farol %@", "Lantern %@"), "game.pulse.perfect": ("Perfecto", "Perfect"), "game.pulse.good": ("Bien", "Good"), "game.pulse.combo": ("%@ seguidos", "%@ in a row"),
    "symbol.seed": ("semilla dorada", "golden seed"), "symbol.leaf": ("hoja", "leaf"), "symbol.mushroom": ("seta", "mushroom"), "symbol.acorn": ("bellota", "acorn"), "symbol.flower": ("flor", "flower"),
    "symbol.berry": ("bayas", "berries"), "symbol.shell": ("concha", "shell"), "symbol.moon": ("luna", "moon"), "symbol.drop": ("gota", "drop"),
    "game.start": ("Jugar", "Play"), "game.score": ("%@ puntos", "%@ points"),
    "game.reward": ("+%1$@ semillas doradas · +%2$@ XP", "+%1$@ golden seeds · +%2$@ XP"), "game.record": ("Nuevo récord", "New record"),
    "game.noReward": ("Sin recompensa esta vez.", "No reward this time."),
    # Web
    "app.loading": ("Cargando", "Loading"), "app.failed": ("No se pudo cargar NIDO", "NIDO could not load"),
    "app.retry": ("Reintentar", "Retry"), "app.saveFailed": ("No se pudo guardar en este navegador", "Could not save in this browser"),
    "app.modelFailed": ("No se pudo cargar un modelo 3D", "A 3D model could not be loaded"),
    "app.crashed": ("NIDO se ha detenido", "NIDO stopped"), "app.crashed.detail": ("La partida está guardada hasta la última acción.", "The game is saved up to the last action."),
    "app.elsewhere": ("NIDO está abierto en otra pestaña", "NIDO is open in another tab"), "app.useHere": ("Usar aquí", "Use here"),
    "settings.offline": ("Guardar todo para jugar sin conexión", "Save everything to play offline"), "settings.offline.size": ("%@ MB", "%@ MB"),
    "settings.offline.progress": ("Guardando %1$@ de %2$@", "Saving %1$@ of %2$@"), "settings.offline.done": ("Todo guardado", "Everything saved"),
    "settings.offline.failed": ("Se ha cortado la descarga. Lo guardado se conserva.", "The download stopped. What was saved is kept."),
    "settings.offline.space": ("No hay espacio suficiente en este dispositivo", "Not enough space on this device"),
    "app.offline": ("Sin conexión", "Offline"),
    "intro.start": ("Empezar", "Start"), "intro.previous": ("Hogar anterior", "Previous home"), "intro.following": ("Hogar siguiente", "Next home"),
    "intro.features": ("Allí encontrará", "There it will find"),
    "intro.next": ("Seguir", "Next"), "intro.back": ("Atrás", "Back"), "intro.biome": ("Elige su hogar", "Choose its home"),
    "intro.biome.choose": ("Vivir aquí", "Live here"), "intro.climate": ("Clima", "Climate"), "intro.ambience": ("Sonidos", "Sounds"),
    "intro.biome.pending": ("Escenario propio en preparación. Hasta entonces vive en la casa común, con la luz y el sonido de este lugar.",
                            "Its own scenery is in the works. Until then it lives in the shared home, with this place's light and sound."),
    "intro.lineage": ("Elige su linaje", "Choose its lineage"), "intro.names": ("Ponle nombre", "Give it a name"),
    "intro.review": ("Antes de empezar", "Before starting"), "intro.home": ("Hogar", "Home"),
    "intro.bedtime": ("Hora de dormir", "Bedtime"), "intro.wake": ("Hora de despertar", "Wake time"), "intro.import": ("Ya tengo una copia", "I have a backup"),
    "dock.food": ("Comer", "Eat"), "dock.water": ("Beber", "Drink"), "dock.play": ("Jugar", "Play"), "dock.care": ("Cuidar", "Care"),
    "dock.toy": ("Ovillo de musgo", "Moss yarn"), "dock.places": ("Mirar la casa", "Look around"),
    "dock.game.locked": ("Desde la etapa: %@", "From stage: %@"),
    "say.do": ("Hacerlo", "Do it"), "say.close": ("Cerrar mensaje", "Dismiss message"),
    "settings.volume.ambience": ("Ambiente", "Ambience"), "settings.volume.effects": ("Efectos", "Effects"), "settings.volume.voice": ("Voz", "Voice"),
    "settings.stats": ("Mostrar rendimiento", "Show performance"), "settings.dialogue.es": ("Los diálogos solo están en español.", "Dialogue is only available in Spanish."),
    "settings.storage": ("La partida se guarda en este navegador. La app de la pantalla de inicio y Safari guardan partidas distintas: usa «Exportar copia» para pasarla de una a otra.",
                         "The game is saved in this browser. The Home Screen app and Safari keep separate saves: use “Export backup” to move it."),
    "needs.biome": ("Hogar", "Home"),
    # Momentos
    "moment.hatched": ("Ha nacido %@", "%@ has hatched"), "moment.evolved": ("Nueva forma: %@", "New form: %@"),
    "moment.stageGrew": ("Nueva etapa: %@", "New stage: %@"), "moment.levelUp": ("Nivel %@", "Level %@"),
    "moment.habit": ("Costumbre aprendida: %@", "Habit learned: %@"),
    "moment.bondTier": ("Vínculo: %@", "Bond: %@"),
    # Ausencia
    "away.title": ("Mientras no estabas (%@)", "While you were away (%@)"), "away.toiletAuto": ("Usó el aseo", "Used the toilet"),
    "away.accident": ("Accidente en casa", "Accident at home"), "away.caretaker": ("Cuidado automático", "Automatic care"),
    "away.grave": ("Está grave", "Gravely ill"), "away.survived": ("Superó el estado grave", "Pulled through"), "away.died": ("Ha muerto", "Has died"),
    "away.needs": ("Cómo está ahora", "How it is now"), "away.stable": ("Todo sigue bien", "Everything is still fine"),
    "vital.title": ("Está grave", "Gravely ill"), "vital.left": ("Quedan %@", "%@ left"), "vital.stable": ("Se mantiene estable", "Stable for now"),
    "vital.detail": ("Lleva demasiado tiempo sin %@. Necesita comida, agua y tratamiento hasta recuperar la salud.",
                     "It has gone too long without %@. It needs food, water and treatment until its health returns."),
    "vital.detail.plain": ("Necesita comida, agua y tratamiento hasta recuperar la salud.", "It needs food, water and treatment until its health returns."),
    "vital.dose": ("Dar tratamiento", "Give treatment"), "vital.dose.wait": ("Siguiente dosis en %@", "Next dose in %@"),
    "vital.dose.first": ("Antes necesita: %@", "First it needs: %@"), "vital.doses": ("Dosis: %@", "Doses: %@"),
    "farewell.title": ("%@ ha muerto", "%@ has died"), "farewell.cause": ("Pasó demasiado tiempo sin %@.", "It went too long without %@."),
    "farewell.lived": ("Vivió %@", "Lived %@"), "farewell.keep": ("La casa, las semillas doradas y las medallas se quedan. El huevo que venga heredará parte de lo que mejor sabía hacer.",
                      "The home, golden seeds and medals stay. The next egg will inherit part of what it did best."),
    "farewell.go": ("Despedirse", "Say goodbye"),
    "lack.satiety": ("comer", "food"), "lack.hydration": ("beber", "water"), "lack.energy": ("descansar", "rest"), "lack.hygiene": ("asearse", "washing"),
    "memorial.title": ("Quienes vivieron aquí", "Those who lived here"), "memorial.line": ("%@ · nivel %@ · %@", "%@ · level %@ · %@"),
    "intro.more": ("Ritmo y horario", "Pace and schedule"), "hud.needs": ("Necesidades", "Needs"),
    "away.sheltered": ("Entrada en el refugio", "Went to the shelter"), "away.sleptNight": ("Durmió por la noche", "Slept at night"),
    "away.napped": ("Siesta", "Nap"), "away.selfPlay": ("Jugó por su cuenta", "Played alone"),
    "away.critical": ("Necesidad crítica: %2$@", "Critical need: %2$@"), "away.hatched": ("Nacimiento", "Hatched"),
    "away.evolved": ("Nueva forma: %2$@", "New form: %2$@"), "away.stage": ("Nueva etapa: %2$@", "New stage: %2$@"),
    "away.unwell": ("No se encuentra bien", "Feeling unwell"), "away.recovered": ("Se ha recuperado", "Has recovered"),
    "away.habit.drink": ("Bebió por su cuenta", "Drank on its own"), "away.habit.eat": ("Comió por su cuenta", "Ate on its own"),
    "away.habit.tidy": ("Ordenó la casa", "Tidied the home"), "away.habit.brush": ("Se cepilló los dientes", "Brushed its teeth"),
    # Costumbres y escenas espontáneas
    # Habilidades y talentos. {0} es el valor que calcula el motor.
    "skills.tab.state": ("Estado", "Status"), "skills.tab": ("Aprende", "Learns"), "skills.title": ("Habilidades", "Skills"), "skills.pending": ("Hay un talento por elegir", "There is a talent to choose"),
    "skills.detail": ("Mejoran con lo que hacéis cada día. En los niveles %1$@ y %2$@ se elige un talento.", "They grow with what you do each day. Levels %1$@ and %2$@ let you choose a talent."),
    "skills.level": ("Nivel %1$@ de %2$@", "Level %1$@ of %2$@"), "skills.favorite": ("La que más le gusta", "Its favorite"),
    "skills.tired": ("Hoy ya ha practicado mucho. Mañana rinde más.", "Enough practice for today. Tomorrow counts for more."),
    "skills.up": ("%1$@: nivel %2$@", "%1$@: level %2$@"),
    "talent.pick": ("Elige un talento", "Choose a talent"), 
    "talent.wait": ("Se puede cambiar en %@", "Can be changed in %@"),
    "skill.athletics": ("Agilidad", "Agility"), "skill.athletics.how": ("Juguetes, Rocío veloz y Latidos de luz", "Toys, Quick dew and Light beats"),
    "skill.logic": ("Lógica", "Logic"), "skill.logic.how": ("Bosque de memoria y Jardín de colores", "Memory woods and Colour garden"),
    "skill.sociability": ("Compañía", "Company"), "skill.sociability.how": ("Caricias", "Petting"),
    "skill.selfCare": ("Cuidado propio", "Self-care"), "skill.selfCare.how": ("Baño, dientes y clínica", "Baths, teeth and clinic"),
    "skill.order": ("Orden", "Order"), "skill.order.how": ("Limpieza, aseo y acostarse a su hora", "Cleaning, toilet and bedtime"),
    "talent.runner": ("Buen fondo", "Stamina"), "effect.playEnergy": ("Jugar cansa un %@ %% menos", "Playing tires %@%% less"),
    "talent.joker": ("Juego alegre", "Merry play"), "effect.playHappiness": ("Los juguetes alegran un %@ %% más", "Toys cheer %@%% more"),
    "talent.deepSleeper": ("Sueño profundo", "Deep sleep"), "effect.sleepEnergy": ("Dormir da un %@ %% más de energía", "Sleep gives %@%% more energy"),
    "talent.bigBowl": ("Cuenco ancho", "Wide bowl"), "effect.rainBowl": ("Cuenco un %@ %% más ancho en Rocío veloz", "Bowl %@%% wider in Quick dew"),
    "talent.goodEye": ("Buen ojo", "Keen eye"), "effect.memoryPreview": ("Las cartas se ven un %@ %% más de tiempo", "Cards stay visible %@%% longer"),
    "talent.planner": ("Paso a paso", "Step by step"), "effect.gardenMoves": ("%@ movimientos más en Jardín de colores", "%@ more moves in Colour garden"),
    "talent.calmMind": ("Mente serena", "Calm mind"), "effect.gameEnergy": ("Los minijuegos cansan un %@ %% menos", "Minigames tire %@%% less"),
    "talent.playfulMind": ("Mente juguetona", "Playful mind"), "effect.gameHappiness": ("Los minijuegos alegran un %@ %% más", "Minigames cheer %@%% more"),
    "talent.cuddler": ("Mimos", "Cuddles"), "effect.caressSocial": ("Las caricias acompañan un %@ %% más", "Petting gives %@%% more company"),
    "talent.openHeart": ("Corazón abierto", "Open heart"), "effect.caressRest": ("Tarda un %@ %% más en cansarse de las caricias", "Takes %@%% longer to have enough petting"),
    "talent.innerPeace": ("A gusto a solas", "Fine alone"), "effect.socialDecay": ("Echa en falta compañía un %@ %% más despacio", "Misses company %@%% more slowly"),
    "talent.goodCompany": ("Buena compañía", "Good company"), "effect.playSocial": ("Jugar acompaña un %@ %% más", "Playing gives %@%% more company"),
    "talent.freshFur": ("Siempre fresco", "Always fresh"), "effect.hygieneDecay": ("Se ensucia un %@ %% más despacio", "Gets dirty %@%% more slowly"),
    "talent.bubbleFan": ("Baño de burbujas", "Bubble bath"), "effect.bathComfort": ("El baño relaja un %@ %% más", "Baths relax %@%% more"),
    "talent.quickHealer": ("Pronta mejoría", "Quick recovery"), "effect.recoveryTime": ("Se recupera un %@ %% antes", "Recovers %@%% sooner"),
    "talent.brightSmile": ("Sonrisa brillante", "Bright smile"), "effect.brushHygiene": ("El cepillado limpia un %@ %% más", "Brushing cleans %@%% more"),
    "talent.cozyCorner": ("Rincón propio", "Cozy corner"), "effect.comfortDecay": ("El confort baja un %@ %% más despacio", "Comfort drops %@%% more slowly"),
    "talent.ownRhythm": ("Buen ritmo", "Steady rhythm"), "effect.bathroomDecay": ("Necesita el aseo un %@ %% más tarde", "Needs the toilet %@%% later"),
    "talent.helper": ("Iniciativa", "Initiative"), "effect.habitRest": ("Repite sus costumbres un %@ %% antes", "Repeats its habits %@%% sooner"),
    "talent.softBed": ("Cama mullida", "Soft bed"), "effect.sleepComfort": ("Dormir da un %@ %% más de confort", "Sleep gives %@%% more comfort"),
    "journal.skill": ("%1$@: nivel %2$@", "%1$@: level %2$@"),
    "habit.title": ("Costumbres", "Habits"), "habit.detail": ("Las aprende repitiéndolas contigo en momentos distintos.", "Learned by doing them with you at different times."),
    "habit.drink": ("Beber", "Drinking"), "habit.eat": ("Comer", "Eating"), "habit.tidy": ("Ordenar", "Tidying"), "habit.brush": ("Cepillarse los dientes", "Brushing teeth"),
    "habit.toilet": ("Ir al aseo", "Using the toilet"), "habit.learned": ("Ya lo hace por su cuenta", "Now does it on its own"),
    "habit.steps": ("%1$@ de %2$@", "%1$@ of %2$@"), "habit.needsStage": ("Le falta crecer: %@", "Needs to grow: %@"), "habit.needsBond": ("Necesita más vínculo: %@", "Needs a closer bond: %@"),
    "habit.did.drink": ("Bebe por su cuenta", "Drinks on its own"), "habit.did.eat": ("Come por su cuenta", "Eats on its own"),
    "habit.did.tidy": ("Ordena la casa", "Tidies the home"), "habit.did.brush": ("Se cepilla los dientes", "Brushes its teeth"),
    "scene.did.gift": ("Te trae %@ semillas doradas", "Brings you %@ golden seeds"), "scene.did.dance": ("Se pone a bailar", "Starts dancing"), "scene.did.explore": ("Sale a curiosear", "Goes exploring"),
    "scene.did.greet": ("Viene a saludarte", "Comes to say hello"), "scene.did.practice": ("Practica saltos", "Practises jumping"),
    # Misiones y medallas
    "goals.book": ("Cuaderno", "Notebook"), "goals.tab": ("Misiones", "Missions"), "goals.medals": ("Medallas", "Medals"), "goals.starter": ("Primeros pasos", "First steps"), "goals.daily": ("Hoy", "Today"), "goals.weekly": ("Esta semana", "This week"),
    "goals.daily.detail": ("Son opcionales. Cambian en %@.", "They are optional. New ones in %@."), "goals.claim": ("Recoger", "Collect"), "goals.claimed": ("Recogida", "Collected"), "goals.reward": ("%1$@ semillas doradas · %2$@ XP", "%1$@ golden seeds · %2$@ XP"),
    "goals.done": ("Encargo cumplido: %@", "Errand done: %@"), "goals.pending": ("Hay premios por recoger", "Prizes to collect"), "medal.earned": ("Medalla: %@", "Medal: %@"), "medal.hidden": ("Medalla secreta", "Secret medal"), "medal.hidden.detail": ("Alguien la traerá", "Someone will bring it"),
    "medal.full": ("Completada", "Complete"), "medal.count": ("%1$@ de %2$@", "%1$@ of %2$@"),
    "goal.meals.one": ("Dale una comida", "Give it a meal"), "goal.meals": ("Dale %@ comidas", "Give it %@ meals"),
    "goal.drinks.one": ("Dale agua", "Give it water"), "goal.drinks": ("Dale agua %@ veces", "Give it water %@ times"),
    "goal.caresses.one": ("Dale una caricia", "Give it a pat"), "goal.caresses": ("Dale %@ caricias", "Give it %@ pats"),
    "goal.plays.one": ("Juega con un juguete", "Play with a toy"), "goal.plays": ("Juega %@ veces con un juguete", "Play with a toy %@ times"),
    "goal.baths.one": ("Dale un baño", "Give it a bath"), "goal.baths": ("Dale %@ baños", "Give it %@ baths"),
    "goal.sleeps.one": ("Ayúdale a dormirse", "Put it to bed"), "goal.sleeps": ("Ayúdale a dormirse %@ veces", "Put it to bed %@ times"),
    "goal.games.one": ("Juega un minijuego", "Play a minigame"), "goal.games": ("Juega %@ minijuegos", "Play %@ minigames"),
    "goal.evolutions.one": ("Vive una evolución", "See an evolution"), "goal.evolutions": ("Vive %@ evoluciones", "See %@ evolutions"),
    "goal.checkups.one": ("Haz una revisión en la clínica", "Do a check-up at the clinic"), "goal.checkups": ("Haz %@ revisiones en la clínica", "Do %@ check-ups at the clinic"),
    "goal.brushings.one": ("Cepilla sus dientes", "Brush its teeth"), "goal.brushings": ("Cepilla sus dientes %@ veces", "Brush its teeth %@ times"),
    "goal.foods.one": ("Prueba un alimento nuevo", "Try a new food"), "goal.foods": ("Prueba %@ alimentos nuevos", "Try %@ new foods"),
    "goal.tidies.one": ("Limpia la casa", "Clean the home"), "goal.tidies": ("Limpia la casa %@ veces", "Clean the home %@ times"),
    "goal.gifts.one": ("Recibe un regalo", "Receive a gift"), "goal.gifts": ("Recibe %@ regalos", "Receive %@ gifts"),
    "goal.purchases.one": ("Compra en el mercado", "Buy at the market"), "goal.purchases": ("Compra %@ veces en el mercado", "Buy at the market %@ times"),
    "goal.quests.one": ("Recoge un encargo", "Collect an errand"), "goal.quests": ("Recoge %@ encargos", "Collect %@ errands"),
    "goal.habits.one": ("Enséñale una costumbre", "Teach it a habit"), "goal.habits": ("Enséñale %@ costumbres", "Teach it %@ habits"),
    "goal.level": ("Llega al nivel %@", "Reach level %@"),
    "goal.bond": ("Vínculo: %@", "Bond: %@"),
    "goal.stage": ("Etapa: %@", "Stage: %@"),
    "goal.days": ("Cumple %@ días de vida", "Reach %@ days of age"),
    "goal.rainRecord": ("Consigue %@ puntos en Rocío veloz", "Score %@ in Quick dew"),
    "goal.skill": ("Lleva una habilidad al nivel %@", "Take a skill to level %@"),
    "goal.pulseRecord": ("Consigue %@ puntos en Latidos de luz", "Score %@ in Light beats"),
    "goal.gardenRecord": ("Consigue %@ puntos en Jardín de colores", "Score %@ in Colour garden"),
    "goal.memoryRecord": ("Consigue %@ puntos en Bosque de memoria", "Score %@ in Memory woods"),
    "medal.meals": ("Buena mesa", "Good table"),
    "medal.drinks": ("Agua clara", "Clear water"),
    "medal.caresses": ("Manos suaves", "Gentle hands"),
    "medal.plays": ("Hora de jugar", "Playtime"),
    "medal.baths": ("Burbujas", "Bubbles"),
    "medal.tidies": ("Casa en orden", "Tidy home"),
    "medal.sleeps": ("Dulces sueños", "Sweet dreams"),
    "medal.foods": ("Paladar curioso", "Curious palate"),
    "medal.games": ("Tarde de juegos", "Game afternoon"),
    "medal.rainRecord": ("Lluvia de rocío", "Dew shower"),
    "medal.pulseRecord": ("Buen compás", "Good rhythm"),
    "medal.gardenRecord": ("Mano verde", "Green thumb"),
    "medal.memoryRecord": ("Memoria de bosque", "Woodland memory"),
    "medal.level": ("Paso a paso", "Step by step"),
    "medal.bond": ("Siempre cerca", "Always close"),
    "medal.stage": ("Cómo has crecido", "How you have grown"),
    "medal.evolutions": ("Nueva forma", "New form"),
    "medal.skill": ("Pura práctica", "Pure practice"),
    "medal.habits": ("Buenas costumbres", "Good habits"),
    "medal.checkups": ("Salud al día", "Health in check"),
    "medal.brushings": ("Sonrisa limpia", "Clean smile"),
    "medal.gifts": ("Pequeños tesoros", "Little treasures"),
    "medal.purchases": ("Día de mercado", "Market day"),
    "medal.quests": ("Con un propósito", "With a purpose"),
    "medal.days": ("Nuestro tiempo", "Our time"),
    # Vida propia: huerto, obras, cocina, arte y oficios
    "life.title": ("Su vida", "Its life"), "life.open": ("Su vida: huerto, obras y oficios", "Its life: garden, projects and crafts"),
    "life.tab.garden": ("Huerto", "Garden"), "life.tab.works": ("Obras", "Projects"), "life.tab.kitchen": ("Cocina", "Kitchen"), "life.tab.art": ("Arte", "Art"), "life.tab.crafts": ("Oficios", "Crafts"),
    "life.now": ("Ahora", "Now"), "life.idle": ("Descansa entre una cosa y otra", "Resting between one thing and the next"), "life.left": ("Le quedan %@", "%@ left"),
    "life.likes": ("Lo que más le gusta", "What it likes most"), "life.materials": ("Materiales", "Materials"),
    "plot.title": ("Bancal %@", "Bed %@"), "plot.bare": ("Tierra dura: hay que cavarla", "Hard soil: it needs digging"), "plot.tilled": ("Lista para sembrar", "Ready to sow"),
    "plot.sprout": ("Ha brotado", "Sprouted"), "plot.young": ("Creciendo", "Growing"), "plot.grown": ("Casi lista", "Almost ready"), "plot.ripe": ("Lista para cosechar", "Ready to harvest"),
    "plot.left": ("%1$@ · lista en %2$@", "%1$@ · ready in %2$@"), "plot.dry": ("Tiene sed", "Thirsty"), "plot.wet": ("Con agua", "Watered"), "plot.weeds": ("Malas hierbas", "Weeds"), "plot.fed": ("Con abono", "Fertilized"),
    "tend.till": ("Cavar", "Dig"), "tend.water": ("Regar", "Water"), "tend.weed": ("Desherbar", "Weed"), "tend.compost": ("Abonar", "Fertilize"), "tend.harvest": ("Cosechar", "Harvest"), "tend.sow": ("Sembrar", "Sow"),
    "tend.done.till": ("Tierra cavada", "Soil dug"), "tend.done.water": ("Huerto regado", "Garden watered"), "tend.done.weed": ("Sin malas hierbas", "Weeds cleared"), "tend.done.compost": ("Tierra abonada", "Soil fertilized"),
    "seeds.title": ("Sobres para plantar", "Seed packets"), "seeds.none": ("No te queda ningún sobre", "You have no packets left"), "seeds.stock": ("Tienes %1$@ · crece en %2$@", "You have %1$@ · grows in %2$@"),
    "seeds.locked": ("Oficio Huerto, nivel %@", "Gardening level %@"), "seeds.buy": ("Comprar 1 sobre de %1$@ por %2$@ semillas doradas", "Buy 1 %1$@ packet for %2$@ golden seeds"), "seeds.sown": ("Sembrado: %@", "Sown: %@"),
    "seeds.shop": ("Comprar sobres", "Buy packets"), "seeds.found": ("Sobre nuevo: %1$@ ×%2$@", "New packet: %1$@ ×%2$@"), "packet.of": ("un sobre de %@", "a packet of %@"), "packets.any": ("sobres", "packets"),
    "plot.care": ("Cuidado: %@ de 3", "Care: %@ out of 3"), "plot.yield": ("Dará %@", "Will give %@"), "plot.cost": ("Cavar cuesta", "Digging costs"),
    "tend.seed": ("Guardar simiente", "Save seed"), "tend.done.seed": ("Simiente guardada", "Seed saved"),
    "ask.title": ("Encárgale que busque", "Ask it to look for"), "ask.how": ("Lo busca cuando sale a pasear. Tarda: solo trae lo que encuentra.", "It looks for it on its walks. It takes time: it only brings what it finds."),
    "ask.seed": ("Sobres", "Packets"), "ask.one": ("Que busque: %@", "Ask for: %@"), "ask.done": ("Buscará: %@", "It will look for: %@"), "ask.free": ("Buscará lo que quiera", "It will look for anything"), "ask.asked": ("Encargado: %@", "Requested: %@"),
    "chore.till": ("Rasca la tierra con el dedo", "Scrape the soil with your finger"), "chore.sow": ("Toca cada hoyo", "Tap each hole"), "chore.sow.title": ("Sembrar: %@", "Sow: %@"), "chore.water": ("Deja el dedo puesto y pasea la regadera", "Keep your finger down and move the can"),
    "chore.weed": ("Tira de cada hierba hasta que salte", "Pull each weed until it pops"), "chore.harvest": ("Tira de cada planta hasta que salte", "Pull each plant until it pops"), "chore.seed": ("Tira de cada planta hasta que salte", "Pull each plant until it pops"), "chore.compost": ("Deja el dedo puesto y esparce", "Keep your finger down and spread it"),
    "chore.leave": ("Dejarlo", "Leave it"), "chore.eat": ("Cosechar", "Harvest"), "chore.keep": ("Simiente", "Save seed"), "chore.packet": ("1 sobre", "1 packet"), "chore.packets": ("%@ sobres", "%@ packets"),
    "harvest.got": ("Cosecha: %1$@ ×%2$@", "Harvest: %1$@ ×%2$@"), "harvest.alone": ("Ha cosechado: %1$@ ×%2$@", "It harvested: %1$@ ×%2$@"),
    "crop.radish": ("Rábano", "Radish"), "crop.lettuce": ("Lechuga", "Lettuce"), "crop.carrot": ("Zanahoria", "Carrot"), "crop.strawberry": ("Fresa", "Strawberry"), "crop.pea": ("Guisante", "Pea"), "crop.tomato": ("Tomate", "Tomato"),
    "crop.sunflower": ("Girasol", "Sunflower"), "crop.corn": ("Maíz", "Corn"), "crop.blueberry": ("Arándano", "Blueberry"), "crop.pumpkin": ("Calabaza", "Pumpkin"), "crop.melon": ("Melón de agua", "Watermelon"), "crop.starfruit": ("Fruta estrella", "Star fruit"),
    "crops.radish": ("los rábanos", "the radishes"), "crops.lettuce": ("las lechugas", "the lettuces"), "crops.carrot": ("las zanahorias", "the carrots"), "crops.strawberry": ("las fresas", "the strawberries"), "crops.pea": ("los guisantes", "the peas"), "crops.tomato": ("los tomates", "the tomatoes"),
    "crops.sunflower": ("los girasoles", "the sunflowers"), "crops.corn": ("el maíz", "the corn"), "crops.blueberry": ("los arándanos", "the blueberries"), "crops.pumpkin": ("las calabazas", "the pumpkins"), "crops.melon": ("los melones", "the melons"), "crops.starfruit": ("las frutas estrella", "the star fruits"),
    "crops.any": ("el huerto", "the garden"),
    "food.huerto_rabano": ("Rábano", "Radish"), "food.huerto_lechuga": ("Lechuga", "Lettuce"), "food.huerto_zanahoria": ("Zanahoria", "Carrot"), "food.huerto_fresa": ("Fresas", "Strawberries"), "food.huerto_guisante": ("Guisantes", "Peas"), "food.huerto_tomate": ("Tomate", "Tomato"),
    "food.huerto_girasol": ("Pipas de girasol", "Sunflower seeds"), "food.huerto_maiz": ("Maíz", "Corn"), "food.huerto_arandano": ("Arándanos", "Blueberries"), "food.huerto_calabaza": ("Calabaza", "Pumpkin"), "food.huerto_melon": ("Melón de agua", "Watermelon"), "food.huerto_estrella": ("Fruta estrella", "Star fruit"),
    "food.casero_ensalada_huerta": ("Ensalada de la huerta", "Garden salad"), "food.casero_crema_zanahoria": ("Crema de zanahoria", "Carrot cream"), "food.casero_mermelada_fresa": ("Mermelada de fresa", "Strawberry jam"), "food.casero_sopa_guisantes": ("Sopa de guisantes", "Pea soup"),
    "food.casero_tarta_fresa": ("Tarta de fresa", "Strawberry cake"), "food.casero_pisto_jardin": ("Pisto del jardín", "Garden ratatouille"), "food.casero_pan_girasol": ("Pan de girasol", "Sunflower bread"), "food.casero_palomitas": ("Palomitas", "Popcorn"),
    "food.casero_bizcocho_arandano": ("Bizcocho de arándanos", "Blueberry muffin"), "food.casero_guiso_calabaza": ("Guiso en calabaza", "Pumpkin stew"), "food.casero_sorbete_melon": ("Sorbete de melón", "Melon sorbet"), "food.casero_banquete_estrella": ("Banquete estrella", "Star banquet"),
    "food.homemade": ("De casa", "Homemade"),
    "material.wood": ("Madera", "Wood"), "material.stone": ("Piedra", "Stone"), "material.fibre": ("Fibra", "Fibre"), "material.clay": ("Arcilla", "Clay"), "material.compost": ("Abono", "Compost"),
    "materials.how": ("Los recoge en sus paseos. Caben %@ de cada uno.", "It gathers them on its walks. Room for %@ of each."), "compost.how": ("Sale de las cacas que recoges.", "It comes from the poops you scoop."),
    "works.detail": ("Las levanta con sus manos, a ratos. Elige cuál quieres que haga antes.", "It builds them by hand, bit by bit. Choose which one comes first."),
    "works.count": ("%1$@ de %2$@ terminadas", "%1$@ of %2$@ finished"), "works.ask": ("Pedírsela", "Ask for it"), "works.asked": ("Pedida", "Requested"), "works.next": ("La siguiente", "Next up"), "works.done": ("Terminada", "Finished"),
    "works.progress": ("%1$@ de %2$@ ratos de trabajo", "%1$@ of %2$@ work sessions"), "works.locked": ("Oficio Construcción, nivel %@", "Building level %@"), "works.wanted": ("Se lo has pedido: %@", "You asked for: %@"), "works.finished": ("Obra terminada: %@", "Project finished: %@"),
    "project.scarecrow": ("Espantapájaros", "Scarecrow"), "project.birdhouse": ("Casita de pájaros", "Birdhouse"), "project.mushrooms": ("Corro de setas", "Mushroom ring"), "project.ducks": ("Familia de patos", "Duck family"), "project.statue": ("Estatua de la suerte", "Lucky statue"),
    "project.lanterns": ("Guirnalda de luces", "String lights"), "project.beehive": ("Colmena", "Beehive"), "project.gallery": ("Galería al aire libre", "Open-air gallery"), "project.arch": ("Arco de flores", "Flower arch"), "project.well": ("Pozo", "Well"),
    "project.deck": ("Tarima de verano", "Summer deck"), "project.windmill": ("Molino de viento", "Windmill"), "project.greenhouse": ("Invernadero", "Greenhouse"),
    "kitchen.detail": ("Cocina con lo que da el huerto y lo deja en la despensa.", "It cooks with what the garden gives and stores it in the pantry."), "kitchen.count": ("%1$@ de %2$@ recetas", "%1$@ of %2$@ recipes"),
    "kitchen.times": ("Hecho %@ veces", "Made %@ times"), "kitchen.once": ("Hecho 1 vez", "Made once"), "kitchen.never": ("Aún no lo ha hecho", "Not made yet"), "kitchen.locked": ("Oficio Cocina, nivel %@", "Cooking level %@"), "kitchen.cooked": ("Ha cocinado: %@", "It cooked: %@"),
    "art.detail": ("Lo que pinta en su caballete. Cuanto más practica, mejor le sale.", "What it paints at its easel. Practice makes the pictures better."), "art.empty": ("Todavía no ha pintado nada. Empieza cuando es bebé.", "It has not painted anything yet. It starts as a baby."),
    "art.count": ("%@ cuadros", "%@ paintings"), "art.count.one": ("1 cuadro", "1 painting"), "art.painted": ("Cuadro nuevo: %@", "New painting: %@"),
    "subject.self": ("Autorretrato", "Self-portrait"), "subject.home": ("La casa", "The home"), "subject.garden": ("El huerto", "The garden"), "subject.heart": ("Corazón", "Heart"), "subject.moon": ("La luna", "The moon"), "subject.flower": ("Flores", "Flowers"),
    "subject.fish": ("Un pez", "A fish"), "subject.star": ("Estrellas", "Stars"), "subject.food": ("La merienda", "Snack time"), "subject.rainbow": ("Arcoíris", "Rainbow"), "subject.friend": ("Compañía", "Company"), "subject.tree": ("Un árbol", "A tree"),
    "craft.garden": ("Huerto", "Gardening"), "craft.build": ("Obras", "Building"), "craft.cook": ("Cocina", "Cooking"), "craft.art": ("Pintura", "Painting"), "craft.music": ("Música", "Music"), "craft.letters": ("Letras", "Letters"), "craft.nature": ("Naturaleza", "Nature"), "craft.home": ("Casa", "Home"),
    "craft.garden.how": ("Nuevos cultivos y cosechas mayores", "New crops and bigger harvests"), "craft.build.how": ("Obras más grandes para el jardín", "Bigger projects for the garden"), "craft.cook.how": ("Más recetas; raciones dobles desde el nivel 6", "More recipes; double portions from level 6"),
    "craft.art.how": ("Cuadros con más detalle", "More detailed paintings"), "craft.music.how": ("Laúd y malabares", "Lute and juggling"), "craft.letters.how": ("Leer y escribir", "Reading and writing"), "craft.nature.how": ("Trae más materiales de cada paseo", "Brings more materials from each walk"), "craft.home.how": ("Barrer, tejer y cuidar la casa", "Sweeping, knitting and looking after the home"),
    "crafts.detail": ("Aprende haciendo. Cada nivel cuesta más que el anterior.", "It learns by doing. Each level takes longer than the last."), "craft.up": ("Oficio %1$@: nivel %2$@", "%1$@ craft: level %2$@"),
    # Qué está haciendo ({0}: con qué). Etiquetas, no diálogo.
    "doing.water": ("Riega %@", "Watering %@"), "doing.till": ("Prepara la tierra", "Preparing the soil"), "doing.sow": ("Siembra %@", "Sowing %@"), "doing.weed": ("Quita malas hierbas", "Pulling weeds"), "doing.harvest": ("Recoge %@", "Harvesting %@"), "doing.compost": ("Abona el huerto", "Fertilizing the garden"),
    "doing.gather": ("Busca: %@", "Looking for: %@"), "doing.build": ("Construye: %@", "Building: %@"), "doing.cook": ("Cocina: %@", "Cooking: %@"), "doing.paint": ("Pinta: %@", "Painting: %@"), "doing.sweep": ("Barre el suelo", "Sweeping the floor"), "doing.read": ("Lee un libro", "Reading a book"),
    "doing.music": ("Toca el laúd", "Playing the lute"), "doing.fish": ("Pesca y suelta", "Catch and release fishing"), "doing.knit": ("Teje", "Knitting"), "doing.write": ("Escribe en su cuaderno", "Writing in its notebook"), "doing.blocks": ("Juega con bloques", "Playing with blocks"), "doing.bubbles": ("Hace pompas", "Blowing bubbles"),
    "doing.butterflies": ("Sigue mariposas", "Following butterflies"), "doing.tea": ("Se toma un té", "Having tea"), "doing.stars": ("Mira las estrellas", "Stargazing"), "doing.flowers": ("Arregla las flores", "Arranging flowers"), "doing.dust": ("Quita el polvo", "Dusting"), "doing.birds": ("Da de comer a los pájaros", "Feeding the birds"),
    "doing.gym": ("Hace ejercicio", "Exercising"), "doing.juggle": ("Hace malabares", "Juggling"),
    # Lo que hizo durante una ausencia ({0}: con qué; {1}: cuánto)
    "did.water": ("Regó %@", "Watered %@"), "did.till": ("Preparó la tierra", "Prepared the soil"), "did.sow": ("Sembró %@", "Sowed %@"), "did.weed": ("Quitó malas hierbas", "Pulled weeds"), "did.harvest": ("Recogió %1$@: %2$@", "Harvested %1$@: %2$@"), "did.compost": ("Abonó el huerto", "Fertilized the garden"),
    "did.gather": ("Trajo %1$@: %2$@", "Brought %1$@: %2$@"), "did.build": ("Trabajó en la obra: %@", "Worked on: %@"), "did.cook": ("Cocinó: %@", "Cooked: %@"), "did.paint": ("Pintó: %@", "Painted: %@"), "did.sweep": ("Barrió el suelo", "Swept the floor"), "did.read": ("Leyó un libro", "Read a book"),
    "did.music": ("Tocó el laúd", "Played the lute"), "did.fish": ("Pescó y soltó", "Went fishing"), "did.knit": ("Tejió", "Knitted"), "did.write": ("Escribió en su cuaderno", "Wrote in its notebook"), "did.blocks": ("Jugó con bloques", "Played with blocks"), "did.bubbles": ("Hizo pompas", "Blew bubbles"),
    "did.butterflies": ("Siguió mariposas", "Followed butterflies"), "did.tea": ("Se tomó un té", "Had tea"), "did.stars": ("Miró las estrellas", "Went stargazing"), "did.flowers": ("Arregló las flores", "Arranged the flowers"), "did.dust": ("Quitó el polvo", "Dusted"), "did.birds": ("Dio de comer a los pájaros", "Fed the birds"),
    "did.gym": ("Hizo ejercicio", "Exercised"), "did.juggle": ("Hizo malabares", "Juggled"), "did.times": ("%1$@ (%2$@ veces)", "%1$@ (%2$@ times)"), "did.oneMore": ("Y otra cosa más", "And one more thing"), "did.more": ("Y otras %@ cosas", "And %@ other things"),
    # Tareas de cada etapa
    "growth.tab": ("Etapa", "Stage"), "growth.title": ("Siguiente etapa: %@", "Next stage: %@"), "growth.count": ("%1$@ de %2$@ tareas", "%1$@ of %2$@ tasks"), "growth.enough": ("Tareas cumplidas", "Tasks complete"),
    "growth.time": ("Y le falta tiempo: %@", "It also needs time: %@"), "growth.ready": ("Edad cumplida", "Old enough"), "growth.detail": ("Crece cuando cumple la edad y, al menos, %@ de estas tareas. Lo que hagas de más también cuenta.", "It grows once it is old enough and at least %@ of these tasks are done. Extra ones count too."),
    "growth.missing": ("Edad cumplida · tareas para crecer: %@", "Old enough · tasks to grow: %@"),
    "growth.last": ("Ha llegado a su última etapa. Desde aquí, la casa y los oficios siguen creciendo.", "It has reached its final stage. The home and crafts keep growing from here."), "growth.task": ("Tarea de etapa: %1$@ (%2$@ de %3$@)", "Stage task: %1$@ (%2$@ of %3$@)"),
    "goal.tending.one": ("Trabaja en el huerto", "Work in the garden"), "goal.tending": ("Trabaja %@ veces en el huerto", "Work in the garden %@ times"), "goal.harvests.one": ("Cosecha algo del huerto", "Harvest something"), "goal.harvests": ("Cosecha %@ piezas del huerto", "Harvest %@ items"),
    "goal.crops.one": ("Cosecha un cultivo", "Harvest one kind of crop"), "goal.crops": ("Cosecha %@ cultivos distintos", "Harvest %@ kinds of crop"), "goal.dishes.one": ("Que cocine un plato", "Have it cook a dish"), "goal.dishes": ("Que cocine %@ platos", "Have it cook %@ dishes"),
    "goal.recipes.one": ("Que aprenda una receta", "Have it learn a recipe"), "goal.recipes": ("Que haga %@ recetas distintas", "Have it make %@ different recipes"), "goal.artworks.one": ("Que pinte un cuadro", "Have it paint a picture"), "goal.artworks": ("Que pinte %@ cuadros", "Have it paint %@ pictures"),
    "goal.projects.one": ("Terminad una obra", "Finish a project together"), "goal.projects": ("Terminad %@ obras", "Finish %@ projects together"), "goal.craft.one": ("Que suba un oficio", "Have it level up a craft"), "goal.craft": ("Que lleve un oficio al nivel %@", "Have it take a craft to level %@"),
    "goal.mastery.one": ("Suma 1 nivel de oficio", "Reach 1 craft level in total"), "goal.mastery": ("Suma %@ niveles entre todos los oficios", "Reach %@ craft levels in total"),
    "medal.tending": ("Tierra en las manos", "Soil on your hands"), "medal.harvests": ("Buena cosecha", "Good harvest"), "medal.crops": ("De todo un poco", "A bit of everything"), "medal.dishes": ("Olla al fuego", "Pot on the stove"), "medal.recipes": ("Recetario", "Recipe book"),
    "medal.artworks": ("Pincel suelto", "Loose brush"), "medal.projects": ("Obra a obra", "Project by project"), "medal.craft": ("Con oficio", "Skilled hands"), "medal.mastery": ("Manos para todo", "Jack of all trades"),
    "journal.firstHarvest": ("Primera cosecha: %@", "First harvest: %@"), "journal.project": ("Obra terminada: %@", "Project finished: %@"), "journal.firstDish": ("Plato nuevo: %@", "New dish: %@"), "journal.craft": ("Oficio %1$@: nivel %2$@", "%1$@ craft: level %2$@"),
    "error.unknownItem": ("Todavía no puede", "Not available yet"), "error.notInInventory.compost": ("No queda abono", "No compost left"),
    "error.notInInventory.wood": ("Falta madera", "Not enough wood"), "error.notInInventory.stone": ("Falta piedra", "Not enough stone"), "error.notInInventory.fibre": ("Falta fibra", "Not enough fibre"), "error.notInInventory.clay": ("Falta arcilla", "Not enough clay"),
    # Clínica ficticia: malestares inventados, sin relación con diagnósticos ni medicinas reales
    "clinic.title": ("Clínica", "Clinic"),
    "clinic.tooYoung": ("Las revisiones empiezan en la etapa: %@", "Checkups start at stage: %@"),
    "clinic.healthy": ("Está bien", "All well"), "clinic.healthy.detail": ("Los tres instrumentos sirven también para una revisión.", "You can use the three tools for a checkup too."),
    "clinic.checked": ("Revisión de hoy hecha", "Today's checkup is done"),
    "clinic.unwell": ("Tiene un malestar", "Something is off"), "clinic.unwell.detail": ("Usa los tres instrumentos para averiguar cuál es.", "Use the three tools to find out what it is."),
    "clinic.diagnosed.detail": ("Elige un cuidado. Si no es el suyo, no pasa nada.", "Choose a treatment. A wrong guess does no harm."),
    "clinic.recovering": ("Recuperándose", "Recovering"), "clinic.recovering.detail": ("%1$@. Estará bien en %2$@.", "%1$@. Will be fine in %2$@."),
    "clinic.tools": ("Instrumentos", "Tools"), "clinic.remedies": ("Cuidados", "Treatments"), "clinic.tried": ("No era este", "Not this one"),
    "clinic.watch": ("Conviene vigilar", "Worth watching"), "clinic.prevention": ("Prevención", "Prevention"),
    "clinic.brush": ("Cepillar los dientes", "Brush teeth"), "clinic.brush.done": ("Dientes limpios", "Teeth are clean"),
    "clinic.care": ("Cuidado de la clínica", "Clinic care"), "clinic.care.detail": ("Gratis. Sube la salud.", "Free. Raises health."),
    "clinic.history": ("Historial", "History"), "clinic.history.treated": ("Con cuidados", "Treated"), "clinic.history.alone": ("Se pasó con el tiempo", "Passed with time"),
    "tool.stethoscope": ("Estetoscopio", "Stethoscope"), "tool.magnifier": ("Lupa", "Magnifier"), "tool.thermometer": ("Termómetro", "Thermometer"),
    "remedy.rest": ("Descanso", "Rest"), "remedy.warmth": ("Manta tibia", "Warm blanket"), "remedy.drink": ("Infusión templada", "Warm infusion"),
    "remedy.brush": ("Cepillado suave", "Gentle brushing"), "remedy.calm": ("Rato en silencio", "Quiet time"), "remedy.air": ("Aire fresco", "Fresh air"),
    "ailment.tired": ("Cansancio", "Tiredness"), "ailment.tired.cause": ("Lleva horas con poca energía.", "Low on energy for hours."),
    "ailment.mistCold": ("Resfriado de bruma", "Mist cold"), "ailment.mistCold.cause": ("Lleva mucho tiempo sin un baño.", "No bath for a long while."),
    "ailment.tummy": ("Barriga revuelta", "Upset tummy"), "ailment.tummy.cause": ("Muchos dulces en pocas horas.", "Many sweets in a few hours."),
    "ailment.teeth": ("Molestia en los dientes", "Tooth discomfort"), "ailment.teeth.cause": ("Varios dulces sin cepillado.", "Several sweets without brushing."),
    "ailment.overwhelm": ("Demasiado estímulo", "Overstimulation"), "ailment.overwhelm.cause": ("Mucho juego seguido, sin pausas.", "A lot of play without breaks."),
    "ailment.dust": ("Picor de polvo", "Dust itch"), "ailment.dust.cause": ("La casa lleva horas sin limpiar.", "The home has gone hours without cleaning."),
    "clue.healthy": ("Todo normal", "All normal"), "clue.slow": ("Latido lento", "Slow heartbeat"), "clue.heavyEyes": ("Párpados pesados", "Heavy eyelids"),
    "clue.sneeze": ("Estornudos", "Sneezes"), "clue.mistNose": ("Nariz con bruma", "Misty nose"), "clue.cool": ("Un poco de frío", "A little cool"),
    "clue.gurgle": ("La barriga suena", "Rumbling tummy"), "clue.roundBelly": ("Barriga redonda", "Round tummy"), "clue.sugarSpot": ("Azúcar en un diente", "Sugar on a tooth"),
    "clue.fast": ("Latido rápido", "Fast heartbeat"), "clue.wideEyes": ("Ojos muy abiertos", "Wide-open eyes"), "clue.warm": ("Algo de calor", "A little warm"),
    "clue.tickle": ("Cosquillas al respirar", "Tickly breathing"), "clue.dustSpecks": ("Motas de polvo", "Specks of dust"),
    # Diario
    "journal.title": ("Diario", "Journal"), "journal.empty": ("Sin entradas", "No entries"), "journal.favorite": ("Favorito", "Favorite"),
    "journal.born": ("Nacimiento: %1$@ (%2$@)", "Hatched: %1$@ (%2$@)"), "journal.evolved": ("Nueva forma: %@", "New form: %@"),
    "journal.stage": ("Nueva etapa: %@", "New stage: %@"), "journal.level": ("Nivel %@", "Level %@"),
    "journal.bondTier": ("Vínculo: %@", "Bond: %@"), "journal.favoriteFood": ("Comida favorita: %@", "Favorite food: %@"),
    "journal.habit": ("Costumbre aprendida: %@", "Habit learned: %@"), "journal.gift": ("Regalo: %@ semillas doradas", "Gift: %@ golden seeds"),
    "journal.grave": ("Estuvo grave", "Was gravely ill"), "journal.survived": ("Superó el estado grave", "Pulled through"), "journal.died": ("Murió", "Died"),
    "journal.recovered": ("Se ha recuperado: %@", "Recovered: %@"),
    "journal.renamed": ("Cambio de nombre: %1$@ → %2$@", "Renamed: %1$@ → %2$@"),
    "journal.firstBath": ("Primer baño", "First bath"), "journal.firstCaress": ("Primera caricia", "First caress"),
    "journal.firstGame": ("Primer minijuego", "First minigame"), "journal.firstMeal": ("Primera comida", "First meal"),
    "journal.firstPlay": ("Primer juego", "First play"), "journal.firstSleep": ("Primer sueño", "First sleep"),
    "journal.firstWater": ("Primer trago de agua", "First drink"), "journal.caretaker": ("Cuidado automático", "Automatic care"),
    "journal.shelterIn": ("Entrada en el refugio", "Went to the shelter"), "journal.shelterOut": ("Salida del refugio", "Left the shelter"),
    # Ajustes
    "settings.title": ("Ajustes", "Settings"), "settings.game": ("Partida", "Game"), "settings.language": ("Idioma", "Language"),
    "settings.bedtime": ("Hora de dormir: %@", "Bedtime: %@"), "settings.wake": ("Hora de despertar: %@", "Wake time: %@"),
    "settings.pause": ("Pausa", "Pause"), "settings.leaveShelter": ("Volver a casa", "Back home"),
    "shelter.title": ("En el refugio", "In the shelter"),
    "shelter.body": ("Allí tiene comida, agua y cama. No se ha perdido nada.", "Food, water and a bed are taken care of there. Nothing has been lost."),
    "settings.rename": ("Cambiar nombre", "Rename"), "settings.sound": ("Sonido y movimiento", "Sound and motion"),
    "settings.soundEnabled": ("Sonido", "Sound"), "settings.haptics": ("Vibración", "Haptics"),
    "settings.reduceMotion": ("Reducir movimiento", "Reduce motion"), "settings.data": ("Datos", "Data"),
    "settings.export": ("Exportar copia", "Export backup"), "settings.import": ("Importar copia", "Import backup"),
    "settings.export.done": ("Copia exportada", "Backup exported"), "settings.import.done": ("Copia importada", "Backup imported"),
    "settings.import.failed": ("No se pudo importar la copia", "The backup could not be imported"),
    "settings.export.copied": ("Copia guardada en el portapapeles", "Backup copied to the clipboard"),
    "settings.reset": ("Empezar de nuevo", "Start over"),
    "settings.reset.confirm": ("Se archivará la partida actual y empezará una nueva.",
                               "The current game will be archived and a new one will start."),
    "settings.about": ("NIDO 0.1.0 · Sin cuentas, anuncios ni compras. Los datos se guardan solo en este dispositivo.",
                       "NIDO 0.1.0 · No accounts, ads or purchases. Data stays on this device."),
    # Recuperación
    "recovery.title": ("No se puede leer la partida", "The saved game cannot be read"),
    "recovery.body": ("Ninguna de las copias de este dispositivo se deja leer ahora. No se ha borrado nada: puedes reintentarlo.",
                      "None of the copies on this device can be read right now. Nothing has been deleted: you can try again."),
    "recovery.earlier": ("Recuperar una partida anterior", "Restore an earlier game"),
    "recovery.none": ("En este dispositivo no hay ninguna partida anterior.", "There are no earlier games on this device."),
    "recovery.startOver": ("Empezar de nuevo", "Start over"),
    # Errores
    "error.generic": ("No se pudo completar la acción", "The action could not be completed"),
    "error.asleep": ("Está durmiendo", "It is asleep"), "error.paused": ("La partida está en pausa", "The game is paused"),
    "error.dead": ("Ha muerto", "It has died"), "error.tooWeak": ("Está demasiado débil", "Too weak"), "error.needsFirst": ("Antes necesita otra cosa", "It needs something else first"),
    "error.sheltered": ("Está en el refugio", "It is in the shelter"), "error.tooTired": ("Demasiado cansancio", "Too tired"),
    "error.notSleepy": ("No tiene sueño", "Not sleepy"), "error.notNeeded": ("Ahora no hace falta", "Not needed right now"),
    "error.notDiagnosed": ("Primero hay que terminar la revisión", "Finish the checkup first"),
    "error.notAsleep": ("No está durmiendo", "It is not asleep"), "error.invalidName": ("Nombre no válido", "Invalid name"),
    "error.invalidSchedule": ("Horario no válido", "Invalid schedule"),
    "error.stageTooYoung": ("Disponible desde la etapa: %@", "Available from stage: %@"),
    "error.notInInventory": ("No queda en la despensa", "None left in the pantry"),
    "error.insufficientSeeds": ("Faltan semillas doradas: %1$@ de %2$@", "Not enough golden seeds: %2$@ of %1$@ needed"),
    # Duraciones
    "duration.days": ("%1$@ d %2$@ h", "%1$@ d %2$@ h"), "duration.hours": ("%1$@ h %2$@ min", "%1$@ h %2$@ min"),
    "duration.minutes": ("%@ min", "%@ min"), "duration.seconds": ("%@ s", "%@ s"),
}

def write():
    for index, code in enumerate(("es", "en")):
        (ROOT / "Web/i18n").mkdir(parents=True, exist_ok=True)
        (ROOT / "Web/i18n" / f"{code}.json").write_text(web_json(index), encoding="utf-8")

def web_text(value):
    """De %@ y %1$@ a {0}, {1}…"""
    value = re.sub(r"%(\d)\$@", lambda m: "{%d}" % (int(m.group(1)) - 1), value)
    count = [0]
    def positional(_):
        count[0] += 1
        return "{%d}" % (count[0] - 1)
    return re.sub(r"%@", positional, value).replace(" %%", "\u00a0%").replace("%%", "%")

def web_json(index):
    import json
    return json.dumps({k: web_text(T[k][index]) for k in sorted(T)}, ensure_ascii=False, indent=1) + "\n"

def check():
    problems = []
    for index, code in enumerate(("es", "en")):
        path = ROOT / "Web/i18n" / f"{code}.json"
        if not path.exists() or path.read_text(encoding="utf-8") != web_json(index): problems.append(f"Web/i18n/{code}.json desactualizado")
    for path in (ROOT / "Web/js").glob("*.js"):
        source = path.read_text(encoding="utf-8")
        for key in re.findall(r"\bt\('([A-Za-z0-9_.]+)'", source):
            if not key.endswith('.') and key not in T: problems.append(f"{path.name}: clave sin texto: {key}")
        for family in re.findall(r"\bt\('([a-zA-Z.]+\.)' \+", source):
            if not any(k.startswith(family) for k in T): problems.append(f"{path.name}: familia sin textos: {family}")
    for key, (es, en) in T.items():
        if sorted(re.findall(r"%(?:\d\$)?@", es)) != sorted(re.findall(r"%(?:\d\$)?@", en)):
            problems.append(f"parámetros distintos entre idiomas: {key}")
    # Las familias dinámicas deben cubrir todos los valores del motor.
    core = ROOT / "Packages/GameCore/Sources/GameCore"
    basics = (core / "Model/Basics.swift").read_text(encoding="utf-8")
    def cases(enum):
        body = re.search(rf"enum {enum}\b[^{{]*{{(.*?)\n}}", basics, re.S)
        names = []
        for line in re.findall(r"^\s*case ([A-Za-z, ]+)$", body.group(1) if body else "", re.M):
            names += [n.strip() for n in line.split(",")]
        return names
    for enum, prefix in (("NeedKind", "need."), ("NeedBand", "band."), ("LifeStage", "stage."), ("CareMode", "mode."),
                         ("BondTier", "bond."), ("TraitKind", "trait."), ("Lineage", "lineage."), ("RoomID", "room.")):
        for name in cases(enum):
            if prefix + name not in T: problems.append(f"falta {prefix}{name}")
    import json
    catalog = json.loads((core / "Resources/catalog.json").read_text(encoding="utf-8"))
    for food in catalog["foods"]:
        if "food." + food["id"] not in T: problems.append(f"falta food.{food['id']}")
        if "food.category." + food["category"] not in T: problems.append(f"falta food.category.{food['category']}")
    clinic = json.loads((core / "Resources/balance.json").read_text(encoding="utf-8"))["clinic"]
    wanted = ["tool." + x for x in clinic["tools"]] + ["remedy." + x for x in clinic["remedies"]]
    for item in clinic["ailments"]:
        wanted += [f"ailment.{item['id']}", f"ailment.{item['id']}.cause"] + ["clue." + x for x in item["clues"].values()]
    routine = json.loads((core / "Resources/balance.json").read_text(encoding="utf-8"))["routine"]
    for item in routine["habits"]: wanted += [f"habit.{item['id']}", f"habit.did.{item['id']}", f"away.habit.{item['id']}"]
    wanted += [f"scene.did.{item['id']}" for item in routine["scenes"]]
    memory = (core / "MiniGames/MemoryGame.swift").read_text(encoding="utf-8")
    wanted += ["symbol." + name.strip() for name in re.search(r"enum Symbol[^{]*\{ case ([^}]*)\}", memory).group(1).split(",")]
    goals = json.loads((core / "Resources/balance.json").read_text(encoding="utf-8"))["goals"]
    wanted += [f"goal.{item['metric']}" + (".one" if item["target"] == 1 else "") for item in goals["quests"]]
    for item in goals["medals"]:
        wanted += [f"medal.{item['id']}"] + [f"goal.{item['metric']}" + (".one" if tier == 1 and item["metric"] not in ("bond", "stage", "level", "days") else "") for tier in item["tiers"]]
    for step in goals["growth"]: wanted += [f"goal.{metric}" + (".one" if target == 1 else "") for metric, target in step["tasks"].items()]
    life = json.loads((core / "Resources/balance.json").read_text(encoding="utf-8"))["life"]
    for item in life["crops"]: wanted += [f"crop.{item['id']}", f"crops.{item['id']}"]
    wanted += [f"project.{item['id']}" for item in life["projects"]] + [f"subject.{x}" for x in life["subjects"]]
    for item in life["activities"]: wanted += [f"doing.{item['id']}", f"did.{item['id']}", f"craft.{item['craft']}", f"craft.{item['craft']}.how"]
    garden = (core / "MiniGames/GardenGame.swift").read_text(encoding="utf-8")
    wanted += ["symbol." + name.strip() for name in re.search(r"enum Plant[^{]*\{ case ([^}]*)\}", garden).group(1).split(",")]
    skills = json.loads((core / "Resources/balance.json").read_text(encoding="utf-8"))["skills"]
    for item in skills["talents"]: wanted += [f"talent.{item['id']}", f"effect.{item['effect']}", f"skill.{item['skill']}", f"skill.{item['skill']}.how"]
    problems += [f"falta {key}" for key in sorted(set(wanted)) if key not in T]
    for problem in problems: print("ERROR:", problem)
    print(f"{len(T)} claves, {len(problems)} problemas")
    return 1 if problems else 0

if __name__ == "__main__":
    command = sys.argv[1] if len(sys.argv) > 1 else "comprobar"
    if command == "generar":
        write()
        sys.exit(check())
    sys.exit(check())
