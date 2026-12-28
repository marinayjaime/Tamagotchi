// Uso: node costumbres.js [carpeta de capturas]
// Costumbres: practicar, aprender, hacerlo sola; escena al volver; guardado
const L=require('./lib.js');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const dir=process.argv[2],{b,p,errors}=await L.open({quick:!dir});const st=(f,a)=>p.evaluate(f,a),shot=async n=>{if(dir){await p.waitForTimeout(900);await p.screenshot({path:dir+'/'+n+'.png'})}};
await L.onboard(p,{});await st(()=>nido.travel(400));await p.waitForTimeout(1500);await L.clear(p);
const fill=()=>st(()=>{for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:90})});
const awake=async()=>{for(let i=0;i<14&&await st(()=>nido.state.save.pet.sleep.isAsleep);i++)await st(()=>nido.travel(3600));await fill()};
const drop=()=>st(()=>{for(const m of [...nido.state.save.pendingMoments])nido.command('acknowledgeMoment',{id:m.id});nido.command('dismissAwayReport')});
for(let i=0;i<5;i++){await st(()=>nido.travel(6*3600));await fill()}await awake();
for(let i=0;i<14;i++){await st(()=>nido.command('caress'));await st(()=>nido.travel(1800));}await awake();
let learned=false;for(let i=0;i<16&&!learned;i++){await awake();await st(()=>{for(let i=0;i<5;i++)nido.command('caress');nido.command('debugSetNeed',{need:'hydration',value:50});nido.command('giveWater')});learned=await st(()=>nido.state.habits.find(h=>h.id==='drink').learned);if(!learned){await drop();await st(()=>nido.travel(3.1*3600))}}
ok(learned,'aprende a beber: '+JSON.stringify(await st(()=>nido.state.habits.find(h=>h.id==='drink'))));
for(let i=0;i<80;i++){if(await p.isVisible('#moment-ok')&&(await p.textContent('#overlay')).includes('Costumbre'))break;if(await p.isVisible('#moment-ok'))await p.click('#moment-ok');await p.waitForTimeout(250)}
ok((await p.textContent('#overlay')).includes('Costumbre aprendida: Beber'),'lo celebra');await shot('aprendida');await drop();await L.clear(p);
await p.click('#open-needs');await p.click('#tab-skills');await p.waitForTimeout(300);ok((await p.textContent('#habit-drink')).includes('por su cuenta'),'se ve en Aprende');await st(()=>document.querySelector('#habit-drink').scrollIntoView());await shot('costumbres');await p.click('#sheet-close');
await awake();await drop();await st(()=>nido.command('debugSetNeed',{need:'hydration',value:36}));await st(()=>nido.travel(1500));ok(await st(()=>nido.state.save.pet.needs.hydration)>55,'bebe sola');
await awake();await drop();await L.clear(p);await st(()=>nido.travel(2*3600));await awake();await drop();
const r=await st(()=>nido.send('resume',{},{silent:true}).events.map(e=>e.t+':'+(e.id||'')));ok(r.some(e=>e.startsWith('scene:')),'al volver ocurre una escena: '+r);
await L.clear(p);await p.waitForTimeout(300);console.log('    aviso:',await p.textContent('#toast'));await shot('escena');
const before=await st(()=>JSON.stringify(nido.state.save.pet.routine.habits));await p.reload();await p.waitForSelector('body[data-ready]',{timeout:60000});ok(await st(()=>JSON.stringify(nido.state.save.pet.routine.habits))===before,'recargar conserva las costumbres');
console.log(errors,'FALLOS',bad);await b.close();process.exitCode=bad?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
