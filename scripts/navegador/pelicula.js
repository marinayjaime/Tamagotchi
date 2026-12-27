// Uso: node pelicula.js <carpeta> [bioma] [WxH] [guion] — rueda escenas con el reloj parado y saca fotogramas exactos aunque aquí no haya GPU.
// Guion: pasos separados por «;». `seg` avanza y captura · `!orden` manda un comando · `@zona` mira una zona (`@yo` vuelve con ella y quita el bocadillo) · `z8` zoom · `>seg` avanza sin capturar · `#Clip` avanza hasta ese clip · `%{"activity":"water","plot":0}` ensaya una actividad, cultivos u obras · `lnight` luz.
const L=require('./lib.js');(async()=>{const [,,dir,biome='mistwood',size='390x844',script='0.1;z17;1.5;z8.4;1.5']=process.argv,[w,h]=size.split('x').map(Number);require('fs').mkdirSync(dir,{recursive:true});
const all=['mistwood','dewmeadow','pearlcove','starlitgrove','cloudisles','amberwood','snowlantern','crystaloasis'];
const {b,p,errors}=await L.open({vp:{width:w,height:h},q:'?debug=1&calidad=0'});
await p.evaluate(()=>{const s=nido.stage,draw=s.renderer.render.bind(s.renderer);s.renderer.render=(a,c)=>{if(!s.mute)draw(a,c)};s.mute=true;s.renderer.shadowMap.enabled=false});
await L.onboard(p,{lineage:process.env.LINAJE||'brumal',biome:all.indexOf(biome)});
await p.evaluate(()=>nido.travel(400));await p.waitForTimeout(2500);await L.clear(p);if(!process.env.HORA)await L.noon(p);if(process.env.EDAD)for(let i=0;i<+process.env.EDAD;i++){await p.evaluate(()=>{vive(12*3600);for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:90})});await p.waitForTimeout(700);await L.clear(p)}
if(process.env.EDAD)await L.noon(p);if(await p.evaluate(()=>nido.state.save.pet.sleep.isAsleep)){await p.click('#dock-sleep');await p.waitForTimeout(500)}await L.clear(p);
await p.evaluate(()=>{const s=nido.stage;for(const need of ['satiety','hydration','hygiene','bathroom','happiness','stimulation'])nido.command('debugSetNeed',{need,value:45});nido.command('debugSetNeed',{need:'energy',value:90});s.renderer.setAnimationLoop(null);s.renderer.shadowMap.enabled=true;s.clockT=performance.now();
 window.roll=(sec,until)=>{const n=Math.max(1,Math.round(sec*30));for(let i=0;i<n;i++){s.mute=true;s.clockT+=1000/30;s.last=s.clockT-1000/30;s.tick(s.clockT);if(until&&s.clipNames[s.engine.frame(0)[7]]===until)break}s.mute=false;s.renderer.shadowMap.needsUpdate=true;s.last=s.clockT;s.tick(s.clockT);s.mute=true;return [s.clipNames[s.engine.frame(0)[7]],[2,3,4].map(i=>s.engine.frame(0)[i].toFixed(2)).join(),s.renderer.info.render.calls,s.renderer.info.render.triangles]}});
let n=0;const shot=async(tag)=>{const file=`${dir}/${String(n++).padStart(2,'0')}.png`;await p.screenshot({path:file});console.log(file.split('/').pop(),tag)};
await p.evaluate(()=>roll(12));
for(const step of script.split(';')){const v=step.slice(1);
 if(step[0]==='z')await p.evaluate(v=>{nido.stage.zoom=+v},v);else if(step[0]==='@')await p.evaluate(v=>{v==='yo'?(nido.stage.looking=null,document.getElementById('bubble').style.display='none'):nido.stage.look(v)},v);
 else if(step[0]==='!'){const r=await p.evaluate(v=>nido.command(...JSON.parse(v)).ok,v[0]==='['?v:JSON.stringify([v]));if(!r)console.log('rechazado',v)}
 else if(step[0]==='%'){await p.evaluate(v=>nido.rehearse(JSON.parse(v)),v)}
 else if(step[0]==='>')await p.evaluate(v=>roll(+v),v);else if(step[0]==='#')console.log(step,await p.evaluate(v=>roll(40,v),v));
 else if(step[0]==='l')await p.evaluate(v=>{const s=nido.stage;s.setLighting(v,true);Object.defineProperty(s,'lighting',{get:()=>({phase:v,lampOn:true}),set(){},configurable:true});s.applyLighting(true);s.applyMotes()},v);
 else{const r=await p.evaluate(v=>roll(+v),step);await shot(r.join(' '))}}
console.log(errors.slice(0,5),'FALLOS',errors.length);await b.close()})().catch(e=>{console.log('ROTO',e.message.slice(0,700));process.exit(1)});
