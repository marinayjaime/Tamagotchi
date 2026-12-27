// Uso: node decorar.js <carpeta> [ANCHOxALTO]
// Decora con el dedo: coloca, compra, mueve, gira, guarda, levanta paredes, cambia suelos, deshace y guarda la casa.
const L=require('./lib.js'),fs=require('fs');
(async()=>{const [,,out,size='390x844']=process.argv,[width,height]=size.split('x').map(Number);fs.mkdirSync(out,{recursive:true});const {b,p,errors}=await L.open({vp:{width,height},q:'?debug=1&calidad=2'});
let n=0,bad=0;const shot=async name=>p.screenshot({path:`${out}/${String(n++).padStart(2,'0')}-${name}.png`}),ok=(text,yes,more='')=>{if(!yes)bad++;console.log(yes?'bien ':'FALLO',text,more)};
await L.onboard(p,{biome:Number(process.env.HOGAR||0)});await p.evaluate(()=>nido.travel(400));await p.waitForTimeout(1500);await L.clear(p);await L.noon(p,13);await L.clear(p);
await p.evaluate(()=>nido.command('debugGrantSeeds',{amount:900}));
const read=f=>p.evaluate(f),wait=ms=>p.waitForTimeout(ms),plan=()=>read(()=>nido.decor.plan),home=()=>read(()=>nido.state.home);
/** Punto de la pantalla de un sitio de la casa. */
const at=(x,y,z)=>p.evaluate(([x,y,z])=>{const s=nido.stage,v=s.camera.position.clone().set(x,y,z).project(s.camera);return[(v.x*.5+.5)*s.size.width,(-v.y*.5+.5)*s.size.height]},[x,y,z]);
const spot=id=>p.evaluate(id=>{const h=nido.stage.house,i=nido.decor.plan.items.find(i=>i.id===id),q=h.spot(i),b=h.piece(i.kind).box;return[q.x,q.y+(b.min.y+b.max.y)/2,q.z]},id);
const drag=async(a,b,steps=10)=>{await p.mouse.move(...a);await p.mouse.down();for(let i=1;i<=steps;i++){await p.mouse.move(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps);await wait(30)}await p.mouse.up();await wait(200)};
await p.click('#open-home');await wait(500);await shot('casa');await p.click('#tile-house');await wait(900);await shot('niveles');await p.evaluate(()=>{const q=document.querySelector('#sheet .body');q.scrollTop=q.scrollHeight});await wait(500);await shot('estancias');
await p.click('#sheet [aria-label="Volver"]').catch(()=>{});await wait(300);await p.click('#decorate');await wait(1800);await shot('entrar');ok('se abre el editor',await read(()=>nido.decor.on));
// Poner lo que hay en el trastero
const before=(await plan()).items.length;await p.click('#thing-plant_bloom');await wait(700);ok('pone una maceta del trastero',(await plan()).items.length===before+1);await shot('maceta');
let id=await read(()=>nido.decor.held),was=(await plan()).items.find(i=>i.id===id),from=await at(...await spot(id));
await drag(from,[from[0]+45,from[1]+40]);let now=(await plan()).items.find(i=>i.id===id);ok('se arrastra',JSON.stringify(now)!==JSON.stringify(was)||await p.textContent('#toast')!=='',JSON.stringify([was.x,was.z,now.x,now.z]));
// Dejarla encima de otra cosa no vale
{const bath=(await plan()).items.find(i=>i.kind==='tub_sunflower');const keep=JSON.stringify((await plan()).items.find(i=>i.id===id));await drag(await at(...await spot(id)),await at(...await spot(bath.id)));ok('encima de la bañera vuelve a su sitio',JSON.stringify((await plan()).items.find(i=>i.id===id))===keep,await p.textContent('#toast'));}
// Comprar en dos toques
await p.click('#cat-living');await wait(900);await shot('salon');const seeds=await read(()=>nido.state.save.wallet.seeds);await p.click('#thing-coffee_table');await wait(300);ok('el primer toque no compra',await read(()=>nido.state.save.wallet.seeds)===seeds);await shot('comprar');await p.click('#thing-coffee_table');await wait(800);
ok('el segundo compra y coloca',await read(()=>nido.state.save.wallet.seeds)===seeds-55&&(await plan()).items.some(i=>i.kind==='coffee_table'),await p.textContent('#toast'));await shot('mesa');
if(await p.isVisible('#decor-turn')){const t=(await plan()).items.find(i=>i.kind==='coffee_table').turn;await p.click('#decor-turn');await wait(400);ok('gira',(await plan()).items.find(i=>i.kind==='coffee_table').turn!==t);await p.click('#decor-store');await wait(300);ok('se guarda en el trastero',!(await plan()).items.some(i=>i.kind==='coffee_table'))}
ok('un mueble de más nivel no se compra',await (async()=>{const s=await read(()=>nido.state.save.wallet.seeds);await p.evaluate(()=>document.querySelector('#thing-aquarium').click());await p.evaluate(()=>document.querySelector('#thing-aquarium').click());return await read(()=>nido.state.save.wallet.seeds)===s})(),await p.textContent('#toast'));
// Paredes
await p.click('#decor-walls');await wait(500);await shot('paredes');const count=()=>read(()=>(nido.decor.plan.across+nido.decor.plan.along).replace(/[.d]/g,'').length),c0=await count();
await drag(await at(-.3,0,-1.2),await at(-.3,0,.6));const c1=await count();ok('levanta una pared con el dedo',c1>c0,`${c0} → ${c1} ${await p.textContent('#toast')}`);await wait(400);await shot('pared');
ok('la obra tiene precio',(await p.textContent('#decor-save')).match(/\d+/)?.[0]===String((c1-c0)*6),await p.textContent('#decor-save'));
await p.click('#tool-door');await p.mouse.click(...await at(-.3,.5,-.3));await wait(300);ok('abre una puerta en la pared',await count()===c1-1,String(await count()));await shot('puerta');
await p.click('#tool-erase');await p.mouse.click(...await at(-.3,.5,.3));await wait(300);ok('quita un tramo',await count()===c1-2,String(await count()));
await p.click('#decor-undo');await wait(200);ok('deshace',await count()===c1-1);await p.click('#decor-redo');await wait(200);ok('rehace',await count()===c1-2);
// Suelos y papel
await p.click('#decor-floor');await wait(900);await shot('suelos');await p.click('#cover-tiles');const f0=(await plan()).floor;await p.mouse.click(...await at(-1.2,0,-4.0));await wait(400);const f1=(await plan()).floor;ok('cambia el suelo de una estancia',f0!==f1&&[...f1].filter((c,i)=>c!==f0[i]).length>8,String([...f1].filter((c,i)=>c!==f0[i]).length));await shot('suelo');
await p.click('#decor-paper');await wait(900);await p.click('#cover-bath');await p.mouse.click(...await at(-2,0,-4.6));await wait(400);await shot('papel');
// Quitar algo imprescindible avisa y no deja guardar
await p.click('#decor-things');await wait(300);const toilet=(await plan()).items.find(i=>i.kind==='toilet');await p.mouse.click(...await at(...await spot(toilet.id)));await wait(500);ok('un toque elige el mueble',await read(()=>nido.decor.held)===toilet.id);await shot('elegido');await p.click('#decor-store');await wait(300);ok('avisa de lo que falta',await p.isVisible('#decor-wrong'),await p.textContent('.dstat'));await p.click('#decor-save');await wait(200);ok('así no se guarda',await read(()=>nido.decor.on));await shot('falta');await p.click('#decor-undo');await wait(200);
const last=JSON.stringify((await plan()).items.length);await p.click('#decor-save');await wait(1800);ok('se guarda',!(await read(()=>nido.decor.on))&&String((await home()).plan.items.length)===last);await L.clear(p);await shot('hecho');
console.log(errors,bad?'FALLOS '+bad:'FALLOS 0');await b.close();process.exit(bad||errors.length?1:0)})().catch(e=>{console.log('ROTO',e.message.slice(0,900));process.exit(1)});
