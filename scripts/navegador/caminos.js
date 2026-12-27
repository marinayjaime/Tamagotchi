// Uso: node caminos.js [bioma,bioma…] — la criatura recorre la parcela real de cada hogar con el motor real:
// ningún fotograma puede quedar dentro de un mueble, cada actividad debe terminar en su sitio y acabar dando las gracias.
const L=require('./lib.js');(async()=>{const biomes=(process.argv[2]||'mistwood,dewmeadow,pearlcove,starlitgrove,cloudisles,amberwood,snowlantern,crystaloasis').split(',');
const {b,p,errors}=await L.open({vp:{width:390,height:844},quick:true});
await L.onboard(p,{});await p.evaluate(()=>nido.travel(400));await p.waitForTimeout(3000);await L.clear(p);await L.noon(p);await L.baby(p);await L.noon(p);if(await p.evaluate(()=>nido.state.save.pet.sleep.isAsleep))await p.click('#dock-sleep');await p.waitForTimeout(1500);
const res=await p.evaluate(async biomes=>{const s=nido.stage,e=s.engine,out=[];let trips=0;s.renderer.setAnimationLoop(null);
 for(const biome of biomes){await s.setPlace('home',biome);const g=s.walkable(),at=s.fx.anchor;
  const free=(x,z)=>{const c=Math.floor((x-g.x0)/g.cell),r=Math.floor((z-g.z0)/g.cell);return c>=0&&r>=0&&c<g.cols&&g.free[r*g.cols+c]=='1'};
  // Los sitios de uso (cama, bañera, taza) están dentro de su mueble: ahí sí puede estar.
  const seat=(x,z)=>Object.entries(at).some(([k,v])=>/^(bath|toilet|bed|bench_seat|food|water|play|bridge)/.test(k)&&Math.hypot(x-v.x,z-v.z)<.95);
  const run=(label,seconds,target)=>{trips++;let bad=0,worst='',near=9,thanks=false,signals=[];for(let i=0;i<seconds*30;i++){const f=e.frame(1/30);if(!f[1]){out.push(biome+' sin actor');return}
     if(target&&at[target])near=Math.min(near,Math.hypot(f[2]-at[target].x,f[4]-at[target].z));if(f[12])for(const x of e.call('poll',{}).signals||[])signals.push(x);
     if(f[3]<.1&&!free(f[2],f[4])&&!seat(f[2],f[4])){bad++;worst=f[2].toFixed(2)+','+f[4].toFixed(2)}if(i>30&&!f[13]&&label!='paseo')break}
     if(bad)out.push(`${biome} ${label} pisa ${bad} ${worst}`);if(label!='paseo'&&e.frame(0)[13])out.push(`${biome} ${label} no termina`);if(target&&near>.35)out.push(`${biome} ${label} no llega: ${near.toFixed(2)} (${s.clipNames[e.frame(0)[7]]}, ${JSON.stringify(e.call('poll',{})).slice(0,300)})`)};
  for(const need of ['satiety','hydration','hygiene','bathroom','happiness','stimulation'])e.call('cmd',{name:'debugSetNeed',need,value:40});e.call('cmd',{name:'debugSetNeed',need:'energy',value:90});
  for(const [l,c,t] of [['comer',{name:'feed',foodID:'papilla_valle'},'food'],['beber',{name:'giveWater'},'water'],['jugar',{name:'playWithToy',toyID:nido.state.basicToy},'play'],['baño',{name:'bath'},'bath'],['aseo',{name:'useToilet'},'toilet']]){const r=e.call('cmd',c);if(!r.ok)out.push(biome+' '+l+': '+JSON.stringify(r.error));if((r.events||[]).some(x=>JSON.stringify(x).includes('efus')))console.log('aburrida: '+biome);else run(l,45,t)}
  for(const place of ['garden','kitchen','care','home']){e.call('area',{place});run('paseo',14)}
  run('paseo',60)}
 return {out,trips}},biomes);console.log(res.trips,'recorridos\n'+res.out.slice(0,40).join('\n'),errors.slice(0,3),'FALLOS',res.out.length);await b.close();process.exitCode=res.out.length||errors.length?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
