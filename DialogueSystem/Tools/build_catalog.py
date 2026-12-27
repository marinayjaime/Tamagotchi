#!/usr/bin/env python3
"""Build a compact runtime catalogue and a reproducible offline text corpus."""
from pathlib import Path
from collections import Counter
import gzip, hashlib, json, random, re, unicodedata
from content_es import TOPICS, T

ROOT=Path(__file__).resolve().parents[1]
STAGES="egg newborn baby child juvenile teen youngAdult adult veteran".split()
ARCHETYPES="curious calm joker protector artist adventurer dreamer active methodical sociable shy explorer tender tenacious".split()
EVENTS="hatch egg_warm ate_liked ate_favorite ate_disliked ate_neutral food_discovered refused_full refused_bored drank refused_water caressed played played_alone bathed toilet_done accident room_cleaned sleep_started woke_up lamp_off lamp_on moved_room minigame_done minigame_record level_up bond_up stage_changed evolved item_bought need_recovered caretaker_helped shelter_return pause_return return_short return_long".split()
def split(s): return s.split("|")
OPENERS={
"child":split("¡Oye!|Mira, mira.|¿Sabes qué?|¡Tengo algo que decir!|¡Eh, escucha!|Una cosita.|¡Mira qué idea!|¿Sabes una cosa?|¡Un momento!|¡Atención!|¡Hola otra vez!|¡Mira lo que pienso!"),
"juvenile":split("A ver, una idea.|Te cuento una cosa.|Me ha venido una idea.|Hay algo que quería compartir.|Por cierto, una cosita.|Me he fijado en algo.|¿Qué te parece esto?|Una pequeña observación.|Me apetece decirte algo.|He pensado una cosa.|Tengo una ocurrencia.|Mira qué curioso."),
"teen":split("Ey, una cosa.|Vale, escucha.|Se me acaba de ocurrir algo.|Tengo una teoría.|Por cierto.|Esto es curioso.|Tengo una pequeña idea.|Ahora que lo pienso.|Me ha dado por pensar.|A ver qué opinas.|Tengo algo en mente.|Te digo una cosa."),
"youngAdult":split("He estado pensando un momento.|Se me ocurre algo sencillo.|Tengo algo que comentar.|Una idea para este rato.|Quería compartir una impresión.|Me gustaría contarte algo.|Me parece interesante esto.|Me ha llamado la atención una cosa.|Tengo un pequeño pensamiento.|Por cierto, tengo una idea.|Me apetece compartir algo.|Quizá te interese esto."),
"adult":split("Una pequeña reflexión.|Hay algo que me apetece compartir.|Quería decirte una cosa.|He pensado en algo.|Si te apetece escuchar un momento.|Me gustaría compartir esta idea.|Me quedo pensando en algo.|Me llama la atención esta sensación.|Una cosa sencilla que quería decir.|Me apetece hablar de algo.|A veces me paro a pensar.|Tengo una pequeña observación."),
"veteran":split("Con los años, me gusta observar.|Tengo algo que contar con calma.|Hoy me ha venido un pensamiento.|Hay una cosa que quiero compartir.|Una reflexión sin prisa.|Te cuento algo a mi ritmo.|Me quedo un momento pensando.|Los pequeños detalles me llaman la atención.|Tengo una impresión que compartir.|Me gusta detenerme a pensar.|Hoy quiero decir algo sencillo.|He reservado un momento para charlar.")
}
CLOSERS={
"need":split("Vamos poco a poco.|Eso me ayudaría bastante.|Sin complicarnos.|Con algo sencillo me basta.|Podemos atenderlo primero.|Me vendría bien.|Lo importante es estar a gusto.|No hace falta que sea nada especial.|Con una pequeña pausa basta.|A nuestro ritmo.|Podemos hacerlo con calma.|Me apetece algo sencillo."),
"quiet":split("No hay prisa.|Me gusta este ritmo.|Podemos ir despacito.|Un detalle pequeño es suficiente.|Me apetece tomarlo con calma.|Podemos hacer una pausa.|Qué bien poder elegir el ritmo.|Dejemos espacio para el silencio.|Así podemos disfrutar sin correr.|Un momento suave también cuenta.|A nuestro ritmo.|No tiene que ser nada complicado."),
"warm":split("Me gusta compartirlo contigo.|Podemos disfrutar de este ratito.|Te mando un saludo suave.|A veces lo sencillo es lo mejor.|No necesitamos hacer grandes planes.|Me apetecía decírtelo.|Un pequeño momento es suficiente.|Podemos ir a nuestro ritmo.|Qué bien tener un rato para hablar.|Me gusta cuando podemos elegir qué hacer.|Sin prisa, ¿vale?|Podemos disfrutar de las pequeñas cosas."),
"play":split("Sin convertirlo en una competición.|A ver qué se nos ocurre.|Lo divertido es probar.|Podemos reírnos un poco.|No hace falta hacerlo perfecto.|¡Que sea divertido!|Podemos hacerlo a nuestro ritmo.|Me gusta la idea de pasarlo bien.|Una ocurrencia más para la colección.|¡Hasta una pequeña sorpresa cuenta!|Lo importante es disfrutar.|Podemos decidirlo juntos."),
"celebrate":split("Me apetece saborear el momento.|¡Un pequeño salto de alegría!|Qué bonito tener algo que celebrar.|No hace falta una gran fiesta.|Me quedo con esa sensación agradable.|Una sonrisa ya es una celebración.|Podemos disfrutarlo sin prisa.|Esto merece una pequeña pausa alegre.|¡Viva este momento!|Me gusta celebrar las cosas sencillas.|Podemos guardar este instante en el recuerdo.|Un momento bonito para disfrutar."),
"curiosity":split("¿Qué te parece?|Me da curiosidad pensarlo.|Podemos fijarnos en los detalles.|Hay mucho que imaginar.|Me apetece descubrir algo más.|No hace falta encontrar una respuesta ya.|Podríamos darle otra vuelta.|Me gusta hacerme preguntas.|Hasta las cosas pequeñas sorprenden.|Podemos explorarlo con calma.|¿Se te ocurre algo distinto?|Una pregunta puede abrir muchas ideas."),
"memory":split("Los pequeños recuerdos también importan.|Me gusta detenerme en esas cosas.|Podemos recordar sin prisa.|Cada recuerdo tiene su detalle.|Qué curioso volver a pensar en ello.|Me gusta que nuestra historia tenga momentos distintos.|No hace falta que todo sea extraordinario.|Una cosa pequeña puede quedarse en la memoria.|Me apetecía compartir ese recuerdo.|Me gusta observar cómo pasa el tiempo.|Podemos guardar esos ratitos con cariño.|Recordar también puede ser una actividad tranquila."),
"story":split("Todo esto es parte de mi imaginación.|¿Te imaginas algo parecido?|Podemos inventar otro detalle.|El cuento podría seguir de muchas maneras.|Me divierte imaginar estas cosas.|¿Y si cambiamos un poquito la historia?|No tiene que parecerse al mundo real.|Podemos elegir un final inesperado.|Me gusta inventar pequeños mundos.|Quizá haya otra historia escondida ahí.|Podemos seguir imaginando si te apetece.|Los cuentos pueden tomar caminos curiosos.")
}
# The smallest stages use short lexicon only. Extra stage-specific voices are data, not replacements.
# No prefix/suffix on direct needs, riddles, event-only egg/hatch or event reactions that require precision.
UNFRAMED={"egg_warm","hatch","riddle","joke","sleep_started","accident","refused_full","refused_bored","refused_water","ate_disliked"}
STORIES=[
("La semilla viajera","En un cuento, una semilla encontró un mapa dibujado en una hoja.","La semilla siguió el dibujo hasta una maceta vacía que parecía esperar algo.","La plantó allí y, en nuestro cuento, el jardín recibió una flor inesperada.","Decidió regalar el mapa a otra semilla. Así cada una inventó su propio camino."),
("El farol de bolsillo","Imagina un farol diminuto que cabía en un bolsillo.","Una luciérnaga de papel quiso aprender a compartir aquella luz.","Pusieron el farol junto a una puerta imaginaria y encontraron un rincón cálido.","Guardaron la luz para leer un cuento juntos."),
("El calcetín navegante","En una historia inventada, un calcetín decidió navegar en una taza.","La taza llegó hasta una isla hecha de botones de colores.","El calcetín hizo una bandera con un botón azul y volvió al cajón.","Construyó un puente de hilo para que otros calcetines pudieran visitar la isla."),
("La estrella torpe","He inventado una estrella que olvidaba dónde estaba su rincón del cielo.","Pidió a una nube ficticia que le dibujara un pequeño mapa.","La estrella encontró su rincón y dejó el mapa a otra estrella.","La estrella eligió un rincón nuevo y la nube dibujó una constelación imaginaria."),
("La biblioteca de hojas","Imagina una biblioteca cuyos libros fueran hojas con cuentos.","Una hoja vacía quería encontrar una historia que mereciera escribir.","La hoja escribió sobre una tarde tranquila en el nido de un cuento.","La hoja pidió a las demás una palabra y todas inventaron una historia nueva."),
("El reloj dormilón","En mi cuento, un reloj se quedó dormido durante una siesta.","Al despertar, creyó que se había perdido su minuto favorito.","Decidió inventar otro minuto favorito y lo llamó momento de calma.","Los demás relojes le enseñaron a disfrutar de su siesta sin mirar la hora."),
("Un té para la lluvia","En un cuento imaginario, una taza quería invitar a la lluvia a merendar.","Preparó una servilleta diminuta junto a la ventana.","La lluvia dibujó un corazón de gotas y la taza guardó el dibujo en su cuento.","La taza decidió invitar también a una nube de papel."),
("El puente de algodón","Imagina dos nubes de algodón separadas por un pequeño espacio.","Una pluma propuso tejer un puente suave entre ellas.","Las nubes cruzaron el puente y miraron juntas un cielo inventado.","La pluma se quedó como señal de bienvenida para otras nubes."),
("La cometa con mapa","En mi imaginación, una cometa encontró un mapa al abrir sus alas de papel.","El mapa señalaba un jardín al que solo se llegaba siguiendo el viento suave.","La cometa voló hasta el jardín y aprendió a bailar con las hojas.","La cometa dejó el mapa junto a un banco para que otra viajera lo encontrara."),
("La luna de papel","He inventado una luna de papel que quería decorar una habitación.","Se asomó a una ventana ficticia buscando el mejor rincón.","La luna eligió la estantería y se quedó iluminando los cuentos.","La luna se convirtió en una guirnalda de papel junto a otras estrellas."),
("El charco espejo","En un cuento, un charco de agua coleccionaba reflejos.","Una hoja curiosa se acercó para ver cómo cambiaba su propio dibujo.","El charco guardó el reflejo hasta que el sol lo convirtió en vapor.","La hoja navegó por el charco y descubrió que el reflejo cambiaba con cada movimiento."),
("El jardín de botones","Imagino un jardín donde cada botón era una flor de tela.","Los botones querían compartir sus colores sin perder sus formas.","Dibujaron juntos una alfombra de flores y dejaron hueco para nuevas ideas.","Cada botón regaló un hilo de su color y todos inventaron una cometa.")
]
# Fix a contextual reference and preserve token placeholders.
for t in TOPICS:
    for key in ("baby","child","mature","teen","veteran"):
        t[key]=[x.replace("Tenerte aquí alegra mi tarde, {caretaker}.","Tenerte aquí me alegra, {caretaker}.").replace("rellenos mi vaso","rellenemos el vaso").replace("Mira que forma","Mira qué forma") for x in t[key]]
catalog=dict(version=1,locale="es-ES",stages=STAGES,archetypes=ARCHETYPES,events=EVENTS,openers=OPENERS,closers=CLOSERS,unframed=sorted(UNFRAMED),topics=TOPICS,stories=[dict(id=f"story{i+1:02d}",title=a,begin=b,middle=c,endA=d,endB=e) for i,(a,b,c,d,e) in enumerate(STORIES)],riddleAnswers=["Un libro.","Un reloj.","Una nube.","Un diario o álbum de recuerdos.","Una ventana.","Una lámpara.","Una idea.","Un arcoíris."])
def cores(t,stage):
    if stage in ("egg","newborn","baby"):return t["baby"]
    if stage=="child":return t["child"]
    return t["mature"]+t.get(stage,[])
def frames(t,stage):
    if t["id"].startswith("need_") or t["id"] in UNFRAMED or stage not in OPENERS:return [""] , [""]
    return [""]+OPENERS[stage],[""]+CLOSERS[t["family"]]
def render(s):
    return s.replace("{caretaker}","Nico").replace("{food}","baya de rocío")
def validate():
    ids=set();count=0
    assert len(STORIES)==12
    for t in TOPICS:
        assert t["id"] not in ids;ids.add(t["id"])
        assert t["minStage"] in STAGES and t["family"] in CLOSERS
        for key in ("baby","child","mature","teen","veteran"):
            count+=len(t[key])
            for s in t[key]:
                assert "\n" not in s and set(re.findall(r"\{(\w+)\}",s)).issubset(t["tokens"]), (t["id"],s)
        assert any(cores(t,stage) for stage in STAGES[STAGES.index(t["minStage"]):])
    return count
def main():
    coreCount=validate()
    out=ROOT/"Sources/NidoDialogue/Resources/catalog.es.json"
    out.write_text(json.dumps(catalog,ensure_ascii=False,separators=(",",":"))+"\n")
    # Explicit, reproducible corpus: sample all intents equally from their compatible combinations,
    # retaining a global normalized-text set. Runtime uses compact schema, never decompresses it.
    rng=random.Random(27412)
    populations=[]
    for t in TOPICS:
        for stage in STAGES[STAGES.index(t["minStage"]):]:
            if (t["id"] in ("hatch","egg_warm")) and stage!=t["minStage"]:continue
            if stage=="newborn" and t["id"]!="hatch":continue
            a,b=frames(t,stage)
            lines=[render(" ".join(filter(None,(prefix,core,suffix)))) for core in cores(t,stage) for prefix in a for suffix in b]
            rng.shuffle(lines)
            if lines:populations.append((t["id"],stage,iter(lines)))
    count=0;limit=360000;seen=set();bucket=[];shards=[];ages=Counter();intents=Counter()
    for f in (ROOT/"Corpus").glob("es-*.txt.gz"): f.unlink()
    def flush():
        f=ROOT/"Corpus"/f"es-{len(shards)+1:02d}.txt.gz"
        data=("\n".join(sorted(bucket))+"\n").encode()
        f.write_bytes(gzip.compress(data,compresslevel=9,mtime=0))
        shards.append(dict(file=f.name,lines=len(bucket),bytes=f.stat().st_size,sha256=hashlib.sha256(f.read_bytes()).hexdigest()))
        bucket.clear()
    while populations and count<limit:
        nxt=[]
        for intent,stage,pop in populations:
            for line in pop:
                norm=unicodedata.normalize("NFC",line).casefold()
                if norm in seen:continue
                assert not re.search(r"\{\w+\}",line)
                seen.add(norm);bucket.append(line);count+=1;ages[stage]+=1;intents[intent]+=1
                nxt.append((intent,stage,pop))
                if len(bucket)==60000:flush()
                break
            if count>=limit:break
        populations=nxt
    if bucket:flush()
    assert count==limit,(count,limit)
    stats=dict(locale="es-ES",uniqueConcreteLines=count,authoredCoreLines=coreCount,topics=len(TOPICS),stages=len(STAGES),archetypes=len(ARCHETYPES),storyArcs=len(STORIES),rareDiscoveries=sum(t["rare"] for t in TOPICS),byStage=ages,byIntent=intents,shards=shards,method="Authored semantic cores combined with compatible stage-specific openings and family closings; normalized text deduplicated. Corpus uses fictitious sample names.")
    (ROOT/"Corpus/stats.json").write_text(json.dumps(stats,ensure_ascii=False,indent=2)+"\n")
    print(json.dumps({k:v for k,v in stats.items() if k not in ("byIntent",)},ensure_ascii=False,indent=2))
if __name__=="__main__":main()
