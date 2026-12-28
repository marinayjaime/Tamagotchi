#!/usr/bin/env python3
"""Quiénes son los vecinos y las reglas de la amistad. Escribe la clave `village` de `balance.json`."""
import json
import pathlib; p=str(pathlib.Path(__file__).resolve().parent.parent)+'/Packages/GameCore/Sources/GameCore/Resources/balance.json'; raw=open(p).read(); d=json.loads(raw)
0 and print('formato igual:', raw.strip()==json.dumps(d,indent=2,ensure_ascii=False).strip())
C=dict(radish='huerto_rabano',lettuce='huerto_lechuga',carrot='huerto_zanahoria',strawberry='huerto_fresa',pea='huerto_guisante',tomato='huerto_tomate',sunflower='huerto_girasol',corn='huerto_maiz',blueberry='huerto_arandano',pumpkin='huerto_calabaza',melon='huerto_melon',starfruit='huerto_estrella')
# id, nombre, dibujo (el suyo: `ArtDirectionVecinos/`), hogar, días, gustos, manías, muebles, suelos, papeles, material, cultivo, sueño (4 piezas), capítulos
def ch(*rows): return [dict(kind=k,what=w,amount=n) for k,w,n in rows]
N=[
 ('moka','Moka','moka','amberwood',0,['galletas_hojarasca','casero_pan_girasol','huerto_calabaza'],['rollito_alga_dulce'],['kitchen','living'],['boards','parquet'],['gingham','stripes'],'wood','carrot',['tea_cart','shelf_spice','oven_clay','table_long'],
   ch(('crop','carrot',4),('dish','casero_mermelada_fresa',2),('crop','sunflower',6),('dish','casero_guiso_calabaza',3))),
 ('trufa','Trufa','trufa','mistwood',1,['sopa_nube','casero_crema_zanahoria','compota_brumosa'],['casero_palomitas'],['sleep','plants'],['planks','carpet'],['motif','plain'],'wood','lettuce',['plant_topiary','plant_stand','hanging_plant','tree_indoor'],
   ch(('material','wood',10),('crop','lettuce',8),('dish','casero_sopa_guisantes',3),('room','greenhouse',3))),
 ('coral','Coral','coral','pearlcove',3,['rollito_alga_dulce','casero_sorbete_melon','huerto_fresa'],['casero_guiso_calabaza'],['bath','living'],['tiles','hex'],['bath','dots'],'clay','strawberry',['tub_barrel','shelf_bath','aquarium','window_big'],
   ch(('material','clay',10),('crop','strawberry',6),('room','bathroom',3),('crop','melon',4))),
 ('copo','Copo','copo','snowlantern',5,['crema_calabaza','infusion_petalo','casero_guiso_calabaza'],['casero_sorbete_melon'],['living','sleep'],['carpet','boards'],['panel','plain'],'stone','pea',['rocker','rug_bear','clock_tall','lamp_moon'],
   ch(('material','fibre',12),('crop','pea',8),('art','moon',1),('dish','casero_guiso_calabaza',3))),
 ('kiwi','Kiwi','kiwi','dewmeadow',8,['ensalada_trebol','casero_ensalada_huerta','huerto_zanahoria'],['pudin_niebla'],['play','plants'],['checks','planks'],['stripes','dots'],'fibre','radish',['toy_box','kite','trampoline','train'],
   ch(('crop','radish',8),('material','wood',14),('craft','garden',4),('room','playroom',4))),
 ('nispero','Níspero','nispero','mistwood',11,['tostada_semilla_dorada','casero_pisto_jardin','huerto_tomate'],['nectar_flor_papel'],['study','kitchen'],['stone','boards'],['brick','plain'],'stone','tomato',['desk','workbench','potter','loom'],
   ch(('material','stone',12),('crop','tomato',8),('craft','build',4),('material','clay',24))),
 ('perla','Perla','perla','pearlcove',15,['perlas_rocio','casero_tarta_fresa','casero_bizcocho_arandano'],['brochetas_bosque'],['sleep','small'],['petals','tiles'],['scallop','bath'],'clay','strawberry',['vanity','mirror_tall','music_box','bed_canopy'],
   ch(('art','flower',1),('dish','casero_tarta_fresa',3),('room','bedroom',4),('dish','casero_bizcocho_arandano',4))),
 ('astra','Astra','astra','starlitgrove',20,['bayas_lunares','huerto_estrella','casero_banquete_estrella'],['casero_ensalada_huerta'],['study','small'],['carpet','parquet'],['night','dots'],'stone','starfruit',['globe','map','telescope','crystal_ball'],
   ch(('art','star',1),('craft','nature',4),('room','study',4),('crop','starfruit',6))),
 ('brisa','Brisa','brisa','cloudisles',25,['nectar_flor_papel','casero_palomitas','bayas_silvestres'],['arroz_lenteja_nube'],['play','living'],['cloud','checks'],['stripes','motif'],'fibre','corn',['hammock','cloud_lamp','egg_chair','drums'],
   ch(('material','fibre',18),('dish','casero_palomitas',4),('room','living',4),('crop','corn',12))),
 ('tinta','Tinta','tinta','starlitgrove',31,['pudin_niebla','casero_bizcocho_arandano','huerto_arandano'],['tostada_semilla_dorada'],['study','wall'],['hex','planks'],['panel','night'],'clay','blueberry',['easel','painting','frames_trio','tapestry'],
   ch(('art','rainbow',1),('craft','art',5),('art','friend',2),('crop','blueberry',12))),
 ('zafiro','Zafiro','zafiro','crystaloasis',38,['brochetas_bosque','huerto_melon','casero_sorbete_melon'],['galletas_hojarasca'],['living','small'],['stone','hex'],['brick','scallop'],'stone','melon',['lamp_crystal','cactus','terrarium','statue_snail'],
   ch(('material','stone',24),('crop','melon',5),('room','greenhouse',4),('dish','casero_sorbete_melon',4))),
 ('lira','Lira','lira','crystaloasis',46,['casero_banquete_estrella','casero_mermelada_fresa','infusion_petalo'],['crema_calabaza'],['living','wall'],['parquet','petals'],['scallop','motif'],'fibre','sunflower',['guitar','gramophone','bunting','piano'],
   ch(('craft','music',5),('dish','casero_mermelada_fresa',6),('art','heart',2),('dish','casero_banquete_estrella',3))),
]
foods={f['id'] for f in json.load(open(p.replace('balance','catalog')))['foods']}; home=json.load(open(p.replace('balance','home'))); kinds={i['id'] for i in home['items']}; forms={f['id']:f for f in json.load(open(p.replace('balance','forms')))['forms']}
crafts=set(); 
for a in d['life']['activities']: crafts.add(a['craft'])
0 and print(crafts, {n[0]:forms[n[2]]['tier'] for n in N})
rooms={r['id'] for r in d['home']['rooms']}
out=[]
for i,(id,name,form,biome,day,loves,hates,cats,fl,pa,mat,crop,dream,chapters) in enumerate(N):
    assert set(loves+hates)<=foods,(id,set(loves+hates)-foods); assert set(dream)<=kinds,(id,set(dream)-kinds); assert form==id or form in forms
    for c in chapters: assert {'crop':C,'dish':foods,'material':d['life']['materials'],'art':d['life']['subjects'],'room':rooms,'craft':crafts}[c['kind']].__contains__(c['what']),(id,c)
    out.append(dict(id=id,name=name,form=form,biome=biome,day=day,seed=1000+i*37,loves=loves,hates=hates,cats=cats,floors=fl,papers=pa,material=mat,crop=crop,dream=dream,chapters=chapters))
d['village']=dict(firstHours=0.7,gapMinHours=6,gapMaxHours=14,soonHours=5,visitMinutes=35,openHour=9,closeHour=21,parcelChance=0.7,parcelsMax=9,
 hearts=[0,8,22,45,80,125,180,250,330,420,520],dailyPoints=9,
 points=dict(greet=1,loved=4,liked=2,fine=1,play=2,gift=2,help=2,found=3,visit=1,errand=6,chapter=20),
 tripHeart=2,tripMinutes=12,tripEnergy=20,searches=7,
 errands=3,errandMinHours=5,errandMaxHours=14,errandShare=1.6,chapterHearts=[3,4,6,8],chapterSeeds=[40,80,150,300],
 needs=dict(happiness=5,stimulation=6,comfort=2),levelDays=4,levelMax=14,neighbours=out)
# Encargos, medallas y tareas de crecer que salen de la vecindad y de la casa. Se rehacen enteros en cada pasada.
NEW={'friendActs','errands','trips','finds','friends','hearts','chapters','homeLevel','homeStars'}; g=d['goals']
for key in ('quests','medals'): g[key]=[x for x in g[key] if x['metric'] not in NEW]
g['quests']+=[dict(id=f'{pre}.{m}'+('' if first else f'.{n}'),kind=kind,metric=m,target=n,minStage=stage) for pre,kind,m,n,stage,first in [
 ('day','daily','friendActs',2,'baby',1),('day','daily','friendActs',3,'baby',0),
 ('week','weekly','friendActs',12,'baby',1),('week','weekly','errands',3,'baby',1),('week','weekly','errands',6,'child',0),('week','weekly','trips',2,'child',1),('week','weekly','trips',4,'juvenile',0),('week','weekly','finds',2,'child',1)]]
at=next(i for i,x in enumerate(g['medals']) if x.get('secret')) if any(x.get('secret') for x in g['medals']) else len(g['medals'])
g['medals'][at:at]=[dict(id=m,metric=m,tiers=t,secret=False) for m,t in dict(friendActs=[15,100,400,1200],friends=[2,5,8,12],hearts=[5,20,50,90,120],errands=[5,30,120,400],chapters=[1,8,24,48],trips=[3,20,80,250],finds=[2,12,50,150],homeLevel=[3,6,10,14],homeStars=[3,12,22,32]).items()]
GROW=dict(baby=(1,dict(friendActs=2)),child=(4,dict(friendActs=10,friends=2,errands=2,homeLevel=2,homeStars=2)),juvenile=(5,dict(friendActs=25,hearts=5,errands=6,trips=3,homeLevel=3,homeStars=5)),teen=(6,dict(friendActs=45,hearts=12,errands=14,trips=8,finds=4,chapters=2,homeLevel=5,homeStars=9)),
 youngAdult=(7,dict(friendActs=85,friends=7,hearts=24,errands=28,trips=18,finds=9,chapters=6,homeLevel=7,homeStars=14)),adult=(9,dict(friendActs=350,friends=12,hearts=80,errands=110,trips=80,finds=40,chapters=24,homeLevel=11,homeStars=26)))
BASE=dict(newborn=5,baby=11,child=14,juvenile=16,teen=17,youngAdult=18,adult=20)
for step in g['growth']:
    if step['stage'] in GROW: extra,tasks=GROW[step['stage']]; step['tasks']={**{k:v for k,v in step['tasks'].items() if k not in NEW},**tasks}; step['need']=BASE[step['stage']]+extra
open(p,'w').write(json.dumps(d,indent=2,ensure_ascii=False)+('\n' if raw.endswith('\n') else ''))
