// Uso: node caminos.js [bioma,bioma…] — todos los tamaños de las 33 formas recorren casa, baño y jardín de cada hogar con el motor real:
// ningún fotograma debe quedar dentro de un mueble, cada actividad debe terminar y el baño debe hacerse dentro de la bañera.
const L=require('./lib.js');(async()=>{const biomes=(process.argv[2]||'mistwood,dewmeadow,pearlcove,starlitgrove,cloudisles,amberwood,snowlantern,crystaloasis').split(',');
const {b,p,errors}=await L.open({vp:{width:390,height:844},quick:true});
await L.onboard(p,{});await p.evaluate(()=>nido.travel(400));await p.waitForTimeout(3000);await L.clear(p);await L.noon(p);await L.baby(p);await L.noon(p);if(await p.evaluate(()=>nido.state.save.pet.sleep.isAsleep))await p.click('#dock-sleep');await p.waitForTimeout(1500);
const res=await p.evaluate(async biomes=>{const s=nido.stage,e=s.engine,art=s.art;s.paused=true;const orig=s.walkable.bind(s);let ground;s.walkable=(g,a)=>ground=orig(g,a);const out=[];
 const THREE=await import('/Web/vendor/three.module.min.js'),radii=new Map();
 // Solo importa el tamaño: las formas con la misma huella comparten recorrido.
 for(const form of art.forms){const g=await s.loader.parseAsync(await(await fetch(art.creature(form).url)).arrayBuffer(),'');const b=new THREE.Box3().setFromObject(g.scene),r=(Math.max(b.max.x-b.min.x,b.max.z-b.min.z)*.4).toFixed(2);radii.set(r,[...(radii.get(r)||[]),form])}
 if([...radii.values()].flat().length!==33)out.push('faltan formas');
 const me=nido.state.save.pet.formID,own=await(await fetch(art.creature(me).url)).arrayBuffer();let trips=0;
 for(const biome of biomes)for(const place of ['garden','care','home']){await s.setPlace(place,biome);
  const tub=s.world.root.getObjectByName('anchor_bath')?.getWorldPosition(new THREE.Vector3()),floor=s.world.root.getObjectByName('anchor_spawn').getWorldPosition(new THREE.Vector3()).y;
  const isFree=(x,z)=>{const c=Math.floor((x-ground.x0)/ground.cell),r=Math.floor((z-ground.z0)/ground.cell);return c>=0&&r>=0&&c<ground.cols&&ground.free[r*ground.cols+c]=='1'};
  for(const [size,forms] of radii){const rad=Number(size),name=[biome,place,size,forms[0]].join(' ');e.call('creature',{form:me,immediate:true,radius:rad},own.slice(0));
   const run=(label,seconds)=>{trips++;let bad=0,worst=null,n=0,near=9;for(let i=0;i<seconds*30;i++){const f=e.frame(1/30);if(!f[1]){out.push(name+' sin actor');return}if(tub)near=Math.min(near,Math.hypot(f[2]-tub.x,f[3]-tub.y,f[4]-tub.z));
     if(f[3]<=floor+.04){n++;const q=rad*.7*f[6];if(!isFree(f[2],f[4])||![0,1,2,3,4,5,6,7].every(k=>isFree(f[2]+Math.cos(k*Math.PI/4)*q,f[4]+Math.sin(k*Math.PI/4)*q))){bad++;worst=[f[2].toFixed(2),f[3].toFixed(2),f[4].toFixed(2)]}}
     if(i>30&&!f[13]&&label!='paseo')break}
     const f=e.frame(0);if(bad)out.push([name,label,'pisa',bad+'/'+n,worst].join(' '));if(label!='paseo'&&f[13])out.push([name,label,'no termina'].join(' '));if(label=='baño'&&tub&&near>.05)out.push(name+' no entra en la bañera '+near.toFixed(2))};
   for(const need of ['satiety','hydration','hygiene','bathroom','happiness','stimulation'])if(!e.call('cmd',{name:'debugSetNeed',need,value:40}).ok)out.push('necesidad desconocida: '+need);
   e.call('cmd',{name:'debugSetNeed',need:'energy',value:90});for(const [l,c] of [['comer',{name:'feed',foodID:'papilla_valle'}],['beber',{name:'giveWater'}],['jugar',{name:'playWithToy',toyID:nido.state.basicToy}],['baño',{name:'bath'}],['aseo',{name:'useToilet'}]]){const r=e.call('cmd',c);if(!r.ok)out.push(name+' '+l+': '+JSON.stringify(r.error));run(l,30)}
   run('paseo',40)}}
 return {out,trips,sizes:radii.size}},biomes);console.log(res.sizes,'tamaños',res.trips,'recorridos\n'+res.out.slice(0,40).join('\n'),errors.slice(0,3),'FALLOS',res.out.length);await b.close();process.exitCode=res.out.length||errors.length?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
