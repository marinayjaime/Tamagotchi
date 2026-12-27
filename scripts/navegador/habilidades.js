// Uso: node habilidades.js [carpeta de capturas]
// Habilidades: se practican cuidando, abren talentos, el talento cambia el juego y todo sobrevive a recargar
const L=require('./lib.js');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const dir=process.argv[2],{b,p,errors}=await L.open({quick:true});const st=(f,a)=>p.evaluate(f,a),shot=async n=>{if(dir){await p.waitForTimeout(350);await p.screenshot({path:dir+'/'+n+'.png'})}};
await L.onboard(p,{});await st(()=>nido.travel(400));await p.waitForTimeout(1500);await L.clear(p);
const skill=id=>st(id=>nido.state.skills.skills.find(s=>s.id===id),id);
await p.click('#open-needs');await p.waitForTimeout(250);ok(await p.isVisible('.dial'),'se abre por Estado');await p.click('#tab-skills');await p.waitForTimeout(200);ok(await p.locator('.tile-card.skill').count()===5,'cinco habilidades');ok(await p.locator('.talent').count()===0,'sin talentos todavía');await shot('vacias');await p.click('#sheet-close');
await st(()=>nido.command('caress'));ok((await skill('sociability')).points===2,'una caricia suma práctica');ok(!await p.isVisible('#open-needs.news'),'sin aviso si no hay nada que elegir');
// Días de cuidados: baño con necesidad real hasta el nivel 4
for(let d=0;d<14&&(await skill('selfCare')).level<4;d++){await st(()=>vive(24*3600));await st(()=>{for(let i=0;i<14&&nido.state.save.pet.sleep.isAsleep;i++)nido.travel(3600);for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:90});if(nido.state.save.pet.status!=='active')nido.command('leaveShelter');for(let i=0;i<8;i++){nido.command('debugSetNeed',{need:'hygiene',value:30});nido.command('bath',{quality:1})}});await L.clear(p)}
ok((await skill('selfCare')).level>=4,'llega al nivel 4 cuidando');ok(await p.isVisible('#open-needs.news'),'avisa de que hay talento');await shot('aviso');
await p.click('#open-needs');await p.waitForTimeout(250);ok(await p.isVisible('#tab-skills.news'),'y señala la pestaña');await p.click('#tab-skills');await p.waitForTimeout(200);ok(await p.isVisible('#talent-owed'),'y lo pone arriba');await p.click('#skill-selfCare');await p.waitForTimeout(200);await shot('elegir');
await p.click('#talent-freshFur');await p.waitForTimeout(300);ok(await p.getAttribute('#talent-freshFur','aria-pressed')==='true','queda elegido');ok(await p.isDisabled('#talent-bubbleFan'),'el otro espera');ok((await p.textContent('.talents')).includes('Se puede cambiar en'),'y dice cuánto');await shot('elegido');
await p.click('#sheet-close');ok(!await p.isVisible('#open-needs.news'),'el aviso se va');
const saved=await st(()=>JSON.stringify(nido.state.save.pet.skills));await p.reload();await p.waitForSelector('body[data-ready]',{timeout:60000});ok(await st(()=>JSON.stringify(nido.state.save.pet.skills))===saved,'recargar no cambia nada');await L.clear(p);
await st(()=>nido.command('updateSettings',{settings:{...nido.state.save.settings,language:'en'}}));await p.click('#open-needs');await p.click('#tab-skills');await p.click('#skill-selfCare');await shot('ingles');ok((await p.textContent('#sheet')).includes('10%'),'inglés con su porcentaje');
console.log(errors,'FALLOS',bad);await b.close();process.exitCode=bad?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
