// Uso: node misiones.js [carpeta de capturas]
// Misiones y medallas: cumplir, avisar, recoger una sola vez, cambio de día, partida antigua y guardado
const L=require('./lib.js');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const dir=process.argv[2],{b,p,errors}=await L.open({quick:true});const st=(f,a)=>p.evaluate(f,a),shot=async n=>{if(dir){await p.waitForTimeout(350);await p.screenshot({path:dir+'/'+n+'.png'})}};
await L.onboard(p,{});ok(await st(()=>nido.state.goals==null),'con el huevo no hay misiones');ok(!await p.isVisible('#open-path')&&!await p.isVisible('#guide'),'ni camino ni guía');await p.click('#open-album');ok(!await p.isVisible('.hub'),'y el álbum solo es diario');await p.click('#sheet-close');
await st(()=>nido.travel(400));await p.waitForTimeout(1500);await L.clear(p);
ok(!await p.isVisible('#open-path.news'),'sin avisos al nacer');
await p.click('#dock-care');await p.click('#do-caress');await p.waitForTimeout(300);ok((await p.textContent('#toast')).includes('Encargo cumplido: Dale una caricia'),'avisa: '+await p.textContent('#toast'));ok(await p.isVisible('#open-path.news'),'marca en Camino');await shot('aviso');
await st(()=>{for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:90})});await p.waitForTimeout(200);ok((await p.textContent('#guide')).includes('Premio'),'la guía ofrece el premio');await p.click('#open-path');await p.waitForTimeout(300);ok(await p.locator('#sheet [id^=growth-].quest').count()<=3,'Camino enseña como mucho tres tareas');await p.click('#more-grow');await p.waitForTimeout(200);ok(await p.locator('#sheet [id^=growth-].quest').count()===7,'y todas si se pide');await shot('misiones');
const seeds=()=>st(()=>nido.state.save.wallet.seeds),s0=await seeds();await p.click('#quest-first-caresses .claim');await p.waitForTimeout(300);
ok(await seeds()===s0+8,'recoge 8 semillas');ok(!await p.isVisible('#quest-first-caresses'),'la misión inicial cobrada desaparece');
ok(!(await st(()=>nido.command('claimQuest',{id:'first.caresses'})))?.ok&&await seeds()===s0+8,'no se cobra dos veces');
await p.click('#sheet-close');await p.click('#open-album');await p.click('#tile-medals');await p.waitForTimeout(200);ok((await p.textContent('#medal-gifts')).includes('secreta'),'la secreta no se desvela');await shot('medallas0');await p.click('#sheet-close');await L.clear(p);
const fill=()=>st(()=>{for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:90})});
const day0=await st(()=>nido.state.save.goals.day);
await st(()=>vive(26*3600));for(let i=0;i<14&&await st(()=>nido.state.save.pet.sleep.isAsleep);i++)await st(()=>nido.travel(3600));await fill();await L.clear(p);
ok(await st(()=>nido.state.save.goals.day)>day0&&await st(()=>nido.state.goals.daily.length)===5,'al día siguiente hay cinco nuevas: '+await st(()=>nido.state.goals.daily.map(q=>q.id).join(' ')));
await st(()=>{for(let i=0;i<6;i++){nido.command('debugSetNeed',{need:'hygiene',value:40});nido.command('bath',{quality:1})}nido.command('playWithToy',{toyID:nido.state.basicToy});nido.command('debugSetNeed',{need:'hydration',value:40});nido.command('giveWater');});await L.clear(p);await p.waitForTimeout(300);
await p.click('#open-album');await p.click('#tile-medals');await p.waitForTimeout(200);ok((await p.textContent('#medal-baths')).includes('1/5'),'medalla de baños: '+await p.textContent('#medal-baths'));ok(!await st(()=>nido.send('cmd',{name:'completeMiniGame',gameID:'bosque_memoria',score:90,durationSeconds:60},{silent:true}).ok),'la página no puede inventarse una puntuación');await shot('medallas');
await st(()=>document.querySelector('#medal-memoryRecord').scrollIntoView());await shot('medallas2');await p.click('#sheet-back');await p.click('#tile-diary');await shot('diario');
ok(await st(()=>[...document.querySelectorAll('#sheet .row')].length)>3,'el diario sigue ahí');await p.click('#sheet-close');
const saved=await st(()=>JSON.stringify(nido.state.save.goals));await p.reload();await p.waitForSelector('body[data-ready]',{timeout:60000});ok(await st(()=>JSON.stringify(nido.state.save.goals))===saved,'recargar no cambia nada');
console.log(errors,'FALLOS',bad);await b.close();process.exitCode=bad?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
