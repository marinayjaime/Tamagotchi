// Uso: node guia.js [carpeta de capturas]
// La tarjeta «qué hacer ahora»: cada toque hace lo que dice, nunca propone algo imposible y seguirla hace avanzar la etapa
const L=require('./lib.js');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const dir=process.argv[2],{b,p,errors}=await L.open({quick:true});const st=(f,a)=>p.evaluate(f,a),shot=async n=>{if(dir){await p.waitForTimeout(350);await p.screenshot({path:dir+'/'+n+'.png'})}};
await L.onboard(p,{});await st(()=>nido.travel(400));await p.waitForTimeout(1500);await L.clear(p);await L.noon(p);await L.baby(p);await L.clear(p);
if(await st(()=>nido.state.save.pet.sleep.isAsleep)){ok((await p.textContent('#guide')).includes('durmiendo'),'de noche no propone nada');await p.click('#dock-sleep');await L.clear(p)}
await st(()=>{for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:92});nido.rehearse({activity:'music',minutes:300,well:true,crops:[{crop:'strawberry',grown:1},{crop:'lettuce',grown:.5},{}]})});await L.clear(p);await p.waitForTimeout(1500);await L.clear(p);
// Pasado el primer día, la propuesta espera dentro del menú.
const menu=async on=>{if(await st(()=>document.body.classList.contains('drawer-menu'))!==on){await p.click('#fab-menu');await p.waitForTimeout(120)}},tip=async()=>{await menu(true);const t=(await p.textContent('#menu-step')).trim();await menu(false);return t};
const lived=()=>st(()=>nido.state.guide.lived),start=await lived(),seen=[];await shot('inicio');
for(let i=0;i<14;i++){const step=await st(()=>nido.state.guide.step),text=(await tip());seen.push(step.kind+':'+(step.care??step.chore??step.metric??''));
 const before=await st(()=>JSON.stringify([nido.state.save.goals,nido.state.save.pet.needs,nido.state.save.yard.plots,nido.state.save.home]));
 if(await p.isVisible('#bubble button'))await p.click('#bubble',{position:{x:12,y:10}});await p.click('#menu-step');await p.waitForTimeout(350);
 // En el huerto se baja al bancal: el trabajo con el dedo se comprueba en `faenas.js`; aquí se da por hecho.
 if(await st(()=>!!nido.chores.on)){ok(await p.isVisible('#chore .how'),'baja al bancal: '+text);await st(s=>{nido.chores.stop();nido.command('tend',{plot:s.plot,action:s.chore})},step)}
 if(await p.isVisible('#sheet .panel')){if(step.metric==='meals'||step.metric==='foods'||step.care==='feed')await p.click('#sheet .row[id^=food-]');else await p.click('#sheet-close');}
 else if(!['asleep','waitCrop','waitGrow','free'].includes(step.kind)){for(let k=0;k<20&&await st(b=>JSON.stringify([nido.state.save.goals,nido.state.save.pet.needs,nido.state.save.yard.plots,nido.state.save.home])===b,before);k++)await p.waitForTimeout(200);
  ok(await st(b=>JSON.stringify([nido.state.save.goals,nido.state.save.pet.needs,nido.state.save.yard.plots,nido.state.save.home])!==b,before),`«${text}» hace algo`)}
 await L.clear(p);await st(()=>nido.travel(420));await L.clear(p)}
console.log('  pasos',seen.join(' '));ok(new Set(seen).size>=4,'propone cosas distintas');ok(await lived()>start,'seguirla hace avanzar: '+start.toFixed(2)+' → '+(await lived()).toFixed(2));await shot('final');
await st(()=>nido.command('debugSetNeed',{need:'hydration',value:10}));await p.waitForTimeout(300);ok((await tip()).toLowerCase().includes('agua'),'con sed, lo primero es el agua');
await p.click('#open-path');await p.waitForTimeout(200);ok(await p.locator('.stages li').count()===8&&await p.isVisible('.here'),'Camino dibuja las ocho etapas');await p.click('#sheet-close');
await p.click('#open-home');for(const x of ['garden','works','kitchen']){await p.click('#tile-'+x);await p.waitForTimeout(150);ok(await p.isVisible('#sheet-back'),x+' tiene vuelta');await p.click('#sheet-back');await p.waitForTimeout(150)}ok(await p.isVisible('.hub'),'y vuelve a Casa');await p.click('#sheet-close');
console.log(errors,'FALLOS',bad);await b.close();process.exitCode=bad||errors.length?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
