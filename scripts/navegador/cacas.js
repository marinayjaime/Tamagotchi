// Uso: node cacas.js — accidentes en el suelo (caca, pis), limpiarlos con el dedo o con el botón, retrete, y física de los juguetes.
const L=require('./lib.js');(async()=>{const {b,p,errors}=await L.open({vp:{width:390,height:844},quick:true});let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'ok  ':'MAL ',n,x)};
await L.onboard(p,{});await p.evaluate(()=>nido.travel(400));await p.waitForTimeout(2500);await L.clear(p);await L.noon(p);
if(await p.evaluate(()=>nido.state.save.pet.sleep.isAsleep))await p.click('#dock-sleep');await p.waitForTimeout(500);await L.clear(p);
const items=()=>p.evaluate(()=>[...nido.stage.fx.messes.items.values()].filter(i=>!i.busy&&!i.gone).map(i=>({id:i.id,kind:i.kind,x:i.x,y:i.y,z:i.z}))),saved=()=>p.evaluate(()=>(nido.state.save.home.messes||[]).map(m=>({id:m.id,kind:m.kind,x:m.x,z:m.z}))),
 where=m=>p.evaluate(m=>{const s=nido.stage,v=s.camera.position.clone().set(m.x,m.y+.06,m.z).project(s.camera);return{x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight}},m);
// Limpia lo que hubiera de cuando era bebé
await p.evaluate(()=>{for(const m of nido.state.save.home.messes||[])nido.command('cleanMess',{id:m.id})});await p.waitForTimeout(500);
ok('empieza limpio',(await saved()).length===0);
for(let i=0;i<12&&(i<2||await p.evaluate(()=>(nido.state.save.pet.gut?.bowel||0)<45));i++){await p.evaluate(()=>{for(const [need,value] of [['satiety',30],['hydration',60],['energy',85],['health',95]])nido.command('debugSetNeed',{need,value});nido.command('feed',{foodID:'papilla_valle'});nido.travel(1500)});await p.waitForTimeout(500);await L.clear(p)}
await p.evaluate(()=>{for(const m of nido.state.save.home.messes||[])nido.command('cleanMess',{id:m.id});nido.command('debugSetNeed',{need:'bathroom',value:4})});
await p.waitForFunction(()=>nido.stage.fx.messes.items.size>0,null,{timeout:40000}).catch(()=>{});
let list=await items(),save=await saved();ok('hace caca en el suelo y se dibuja',list.some(m=>m.kind==='poop'),JSON.stringify(list));
ok('la partida guarda el sitio exacto',save.length&&save.every(m=>typeof m.x==='number')&&Math.hypot(save[0].x-list[0].x,save[0].z-list[0].z)<.01);
await p.waitForTimeout(6000);
ok('se aparta y no la pisa',await p.evaluate(()=>{const f=nido.stage.engine.frame(0);return[...nido.stage.fx.messes.items.values()].every(m=>Math.hypot(m.x-f[2],m.z-f[4])>.4)}));
await p.reload();await p.waitForFunction(()=>window.nido&&nido.stage&&nido.stage.fx.messes&&nido.stage.fx.messes.items.size>0,null,{timeout:60000}).catch(()=>{});await p.waitForTimeout(1500);await L.clear(p);
const again=await items();ok('sigue ahí al volver a abrir',again.length===list.length&&Math.hypot(again[0].x-list[0].x,again[0].z-list[0].z)<.01);
// Con el dedo
const look=m=>p.evaluate(m=>{const s=nido.stage;Object.defineProperty(s,'careUntil',{configurable:true,get:()=>0,set(){}});s.zoom=5;s.visit(s.placeOf(m.z));s.lookAt(m.x,m.z,90);const f=s.engine.frame(0),old=Object.getOwnPropertyDescriptor(s,'covered');Object.defineProperty(s,'covered',{configurable:true,writable:true,value:false});for(let i=0;i<40;i++)s.frame(.1,f);if(old)Object.defineProperty(s,'covered',old)},m);
let poop=again.find(m=>m.kind==='poop');await look(poop);await p.waitForTimeout(3000);let at=await where(poop);const compost=await p.evaluate(()=>nido.state.save.home.compost||0);
for(let i=0;i<45&&(await p.evaluate(a=>nido.stage.pick(a.x,a.y),at))!=='mess:'+poop.id;i++){await L.clear(p);await look(poop);await p.waitForTimeout(800);at=await where(poop)}
ok('se puede señalar',(await p.evaluate(a=>nido.stage.pick(a.x,a.y),at))==='mess:'+poop.id,JSON.stringify(at));await p.mouse.click(at.x,at.y);await p.waitForTimeout(1500);
ok('un toque la recoge',!(await saved()).some(m=>m.id===poop.id));ok('y sirve de abono',await p.evaluate(()=>nido.state.save.home.compost||0)>compost);
// Pis: hay que frotar
await p.evaluate(()=>{nido.command('debugSetNeed',{need:'hydration',value:80});nido.command('debugSetNeed',{need:'bathroom',value:4})});await p.waitForFunction(()=>[...nido.stage.fx.messes.items.values()].some(i=>i.kind==='puddle'),null,{timeout:40000}).catch(()=>{});await p.waitForTimeout(7000);
const pee=(await items()).find(m=>m.kind==='puddle');ok('hace pis',!!pee);if(pee){await look(pee);await p.waitForTimeout(3000);const reach=async()=>{for(let i=0;i<25;i++){at=await where(pee);if((await p.evaluate(a=>document.elementFromPoint(a.x,a.y)?.id==='scene'&&nido.stage.pick(a.x,a.y),at))==='mess:'+pee.id)return true;await p.evaluate(a=>{if(nido.stage.pick(a.x,a.y)==='pet')nido.travel(150);for(let i=0;i<60;i++)nido.stage.engine.frame(.05)},at);await L.clear(p);await look(pee);await p.waitForTimeout(800)}return false};
 ok('el charco se puede señalar',await reach(),JSON.stringify([pee,at,await p.evaluate(a=>[document.elementFromPoint(a.x,a.y)?.id,nido.stage.pick(a.x,a.y)],at)]));for(let turn=0;turn<4&&(await saved()).some(m=>m.id===pee.id);turn++){if(!await reach())continue;await p.mouse.move(at.x,at.y);await p.mouse.down();for(let i=0;i<70;i++){await p.mouse.move(at.x+18*Math.sin(i*.6),at.y+5*Math.cos(i*.6));await p.waitForTimeout(12)}await p.mouse.up();await p.waitForTimeout(1500)}
 ok('frotando se quita',!(await saved()).some(m=>m.id===pee.id),await p.evaluate(id=>JSON.stringify([nido.stage.fx.messes.items.get(id)?.rub,nido.stage.fx.messes.items.get(id)?.busy]),pee.id))}
// Botón de limpiar
for(let i=0;i<3;i++){await p.evaluate(()=>{for(const [need,value] of [['satiety',30],['hydration',60]])nido.command('debugSetNeed',{need,value});nido.command('feed',{foodID:'papilla_valle'});nido.command('debugSetNeed',{need:'bathroom',value:3});nido.travel(1500)});await p.waitForTimeout(800);await L.clear(p)}
const many=(await saved()).length;await p.waitForTimeout(3000);await L.clear(p);await p.click('#dock-care');await p.waitForTimeout(500);await p.click('#do-clean');for(let i=0;i<30&&(await saved()).length;i++){await L.clear(p);await p.waitForTimeout(1000)}await p.waitForFunction(()=>!(nido.state.save.home.messes||[]).length,null,{timeout:3000}).catch(async()=>console.log('sin limpiar',await p.evaluate(()=>JSON.stringify([nido.state.save.home.messes,[...nido.stage.fx.messes.items.keys()],document.querySelector('.sheet:not([hidden])')?.id,document.querySelector('#overlay')?.hidden,document.querySelector('#moment-ok')?.offsetWidth]))));ok('el botón lo limpia todo',many>0&&(await saved()).length===0,many);
// Juguetes
const toys=await p.evaluate(()=>nido.stage.fx.physics.bodies.map(b=>b.name));ok('juguetes sueltos',['ball','plush','yarn','block_1','block_2'].every(n=>toys.includes(n)),toys);
await p.waitForTimeout(6000);
const throwIt=await p.evaluate(async()=>{const ph=nido.stage.fx.physics,out=[];const free=b=>{const g=ph.grid,c=Math.floor((b.p.x-g.x0)/g.cell),r=Math.floor((b.p.z-g.z0)/g.cell);return g.free[r*g.cols+c]==='1'};
 const far={x:-9,z:-9,y:0,visible:false,girth:.3,height:1};
 for(const body of ph.bodies){let worst=0;for(let k=0;k<6;k++){body.ruled=false;const a=k*1.05;body.v.set(Math.cos(a)*5,3,Math.sin(a)*5);for(let i=0;i<30*9;i++){ph.update(1/30,far,[]);if(!free(body))worst++}
   out.push([body.name,k,worst,+body.v.length().toFixed(2),+(body.p.y-body.rest).toFixed(3)])}}
 let near=9;for(let i=0;i<ph.bodies.length;i++)for(let j=i+1;j<ph.bodies.length;j++)near=Math.min(near,ph.bodies[i].p.distanceTo(ph.bodies[j].p)-ph.bodies[i].kind.r-ph.bodies[j].kind.r);return{out,near}});
ok('nunca acaban dentro de un mueble',throwIt.out.every(o=>o[2]===0),JSON.stringify(throwIt.out.filter(o=>o[2])));ok('se paran solos en el suelo',throwIt.out.every(o=>o[3]<.05&&Math.abs(o[4])<.01),JSON.stringify(throwIt.out.filter(o=>o[3]>=.05||Math.abs(o[4])>=.01)));ok('no se meten unos en otros',throwIt.near>-.02,throwIt.near);
await p.evaluate(()=>{for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:6})});await L.clear(p);await p.waitForFunction(()=>document.querySelectorAll('.gauge').length>=5,null,{timeout:8000}).catch(()=>{});ok('lo que va mal se ve en la cabecera',await p.evaluate(()=>document.querySelectorAll('.gauge').length)>=5,await p.evaluate(()=>document.querySelectorAll('.gauge').length));
console.log(errors.slice(0,4),'FALLOS',bad+errors.length);await b.close();process.exitCode=bad+errors.length?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,700));process.exit(1)});
