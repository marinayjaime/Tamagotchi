// Uso: node muerte.js <carpeta de capturas> — dos horas fuera, estado grave, muerte, despedida y relevo.
const L=require('./lib.js');const dir=process.argv[2];require('fs').mkdirSync(dir,{recursive:true});let n=0,bad=0;
const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const {b,p,errors}=await L.open({q:'?debug=1&calidad=0'});const st=f=>p.evaluate(f),shot=async k=>p.screenshot({path:`${dir}/${n++}${k}.png`});
await L.onboard(p,{shot:async k=>{if(k==='review')await shot('repaso')}});await st(()=>nido.travel(400));await p.waitForTimeout(2500);await L.clear(p);await L.noon(p);
await L.quick(p);await L.baby(p);await L.noon(p,11);await st(()=>{for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:95})});await st(()=>nido.command('caress'));
await L.quick(p);await st(()=>nido.travel(2*3600));await p.waitForTimeout(1900);ok(await p.isVisible('.homecoming .change'),'2 horas: se ve cuánto ha bajado');await shot('dos-horas');await L.clear(p);await p.waitForTimeout(400);await shot('medidores');
await st(()=>{nido.command('debugSetNeed',{need:'hydration',value:5});nido.command('debugSetNeed',{need:'health',value:22});nido.travel(5)});await L.clear(p);ok(await p.isVisible('#open-grave'),'aviso de grave');await shot('grave');
if(await st(()=>nido.state.save.pet.sleep.isAsleep))await p.click('#dock-sleep');await p.click('#open-grave');await p.waitForTimeout(500);ok(await p.isDisabled('#grave-dose'),'sin agua no se puede tratar');await shot('urgencia');
await st(()=>nido.command('debugSetNeed',{need:'hydration',value:90}));await st(()=>nido.command('debugSetNeed',{need:'satiety',value:90}));await p.waitForTimeout(300);await p.click('#grave-dose');await p.waitForTimeout(400);ok(await p.isDisabled('#grave-dose'),'entre dosis hay que esperar');await p.click('#sheet-close');
await st(()=>nido.travel(5*86400));await p.waitForTimeout(3000);ok(await p.isVisible('#farewell-go'),'muere y se despide');await shot('despedida');ok(!await p.isVisible('#dock'),'sin acciones');
await p.reload();await p.waitForSelector('body[data-ready]');await p.waitForTimeout(2500);ok(await p.isVisible('#farewell-go'),'al recargar sigue ahí');
await p.click('#farewell-go');await p.waitForTimeout(800);ok(await st(()=>!nido.state.save.pet&&nido.state.save.memorials.length===1),'queda su recuerdo');await shot('portada');
await L.onboard(p,{name:'Nube',lineage:'nacar'});await st(()=>nido.travel(400));await p.waitForTimeout(2500);await L.clear(p);ok(await st(()=>nido.state.save.pet.name==='Nube'),'nace otra');await p.click('#open-journal');await p.waitForTimeout(300);await p.click('#tab-diary');await p.waitForTimeout(2500);ok((await p.textContent('#sheet')).includes('Miga'),'y el cuaderno la recuerda');await shot('recuerdo');
console.log(errors.slice(0,4),'FALLOS',bad+errors.length);await b.close()})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
