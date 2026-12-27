// Las 33 formas recorren casa y jardín con el motor real: ningún fotograma debe quedar dentro de un mueble y cada actividad debe llegar a su sitio.
const L=require('./lib.js');(async()=>{const {b,p,errors}=await L.open({vp:{width:390,height:844}});
await L.onboard(p,{});await p.evaluate(()=>nido.travel(400));await p.waitForTimeout(3000);await L.clear(p);await L.noon(p);if(await p.evaluate(()=>nido.state.save.pet.sleep.isAsleep))await p.click('#dock-sleep');await p.waitForTimeout(3000);
const forms=(await p.evaluate(async()=>(await(await fetch('../ArtDirection/manifest.json')).json()).creatures.map(c=>c.formID)));
const res=await p.evaluate(async forms=>{const s=nido.stage,e=s.engine;s.paused=true;const orig=s.walkable.bind(s);let ground;s.walkable=(g,a)=>ground=orig(g,a);const out=[];
 const THREE=await import('/Web/vendor/three.module.min.js');const measure=g=>{const b=new THREE.Box3().setFromObject(g.scene);return Math.max(b.max.x-b.min.x,b.max.z-b.min.z)*.4};
 for(const place of ['home','garden']){await s.setPlace(place=='home'?'garden':'home');await s.setPlace(place);
  const isFree=(x,z)=>{const c=Math.floor((x-ground.x0)/ground.cell),r=Math.floor((z-ground.z0)/ground.cell);return c>=0&&r>=0&&c<ground.cols&&ground.free[r*ground.cols+c]=='1'};
  for(const form of forms){const buf=await(await fetch('../ArtDirection/models/'+form+'.glb')).arrayBuffer();const g=await s.loader.parseAsync(buf.slice(0),'');const T=s.scene.constructor;let rad=.35;const sz=measure(g);rad=sz;const me=nido.state.save.pet.formID;const own=await(await fetch('../ArtDirection/models/'+me+'.glb')).arrayBuffer();e.call('creature',{form:me,immediate:true,radius:rad},own);
   const run=(label,seconds)=>{let bad=0,worst=null,n=0,last;for(let i=0;i<seconds*30;i++){const f=e.frame(1/30);if(!f[1]){out.push(form+' sin actor');return}last=[f[2],f[3],f[4]];if(f[3]>.35&&place=='home')continue;n++;const q=rad*.7*f[6];if(!isFree(f[2],f[4])||![0,1,2,3,4,5,6,7].every(k=>isFree(f[2]+Math.cos(k*Math.PI/4)*q,f[4]+Math.sin(k*Math.PI/4)*q))){bad++;worst=[f[2].toFixed(2),f[3].toFixed(2),f[4].toFixed(2)]}if(i>30&&!f[13]&&label!='paseo')break}
     const f=e.frame(0);if(bad)out.push([place,form,label,'pisa',bad+'/'+n,worst,'r',rad.toFixed(2)].join(' '));if(label!='paseo'&&f[13])out.push([place,form,label,'no termina'].join(' '))};
   const set=(need,v)=>e.call('cmd',{name:'debugSetNeed',need,value:v});
   for(const n of ['satiety','hydration','hygiene','bathroom','happiness','stimulation'])if(!set(n,40).ok&&form==forms[0])out.push('necesidad desconocida: '+n);
   set('energy',90);for(const [l,c] of [['comer',{name:'feed',foodID:'papilla_valle'}],['beber',{name:'giveWater'}],['jugar',{name:'playWithToy',toyID:nido.state.basicToy}],['baño',{name:'bath'}],['aseo',{name:'useToilet'}]]){const r=e.call('cmd',c);if(!r.ok&&form==forms[0])out.push(l+': '+JSON.stringify(r.error));run(l,25)}
   run('paseo',40)}}
 return out},forms);console.log(res.slice(0,60).join('\n'),errors.slice(0,3),'FALLOS',res.length);await b.close();process.exitCode=res.length?1:0})();
