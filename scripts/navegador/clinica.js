// Uso: node clinica.js [prevencion|malestar|todo] [carpeta de capturas]
// Clínica: causa, aviso, revisión, cuidado equivocado, cuidado acertado, recuperación, prevención y guardado
const L=require('./lib.js');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const part=process.argv[2]||'todo',{b,p,errors}=await L.open({quick:!process.argv[3]});const st=f=>p.evaluate(f),dir=process.argv[3],shot=async n=>{if(dir){await p.waitForTimeout(900);await p.screenshot({path:dir+'/'+n+'.png'})}};const tap=async s=>{if(await p.isVisible('#moment-ok'))await L.clear(p);await p.click(s,{timeout:8000});await p.waitForTimeout(300)};
await L.onboard(p,{});await st(()=>nido.travel(400));await p.waitForTimeout(2000);await L.clear(p);
await tap('#open-needs');await tap('#sheet-close');
await st(()=>nido.travel(3*3600));await L.clear(p);await L.noon(p);if(await st(()=>nido.state.save.pet.sleep.isAsleep))await tap('#dock-sleep');await L.clear(p);
const open=async()=>{if(await p.isVisible('#sheet'))return;await tap('#dock-care');await tap('#do-clinic')};
if(part!=='malestar'){await open();ok(await st(()=>nido.state.clinic.status)==='healthy','empieza sana');await shot('sana');
for(const x of ['stethoscope','magnifier','thermometer'])await tap('#tool-'+x);ok(await st(()=>nido.state.clinic.checkedToday),'revisión preventiva');await shot('revisada');
await tap('#brush');if(await p.isVisible('#groom-leave')){await tap('#groom-leave');await open()}ok(await p.isDisabled('#brush'),'cepillado hecho');await tap('#sheet-close');}
if(part!=='prevencion'){
await st(()=>nido.command('debugSetNeed',{need:'stimulation',value:20}));for(let i=0;i<8;i++)await st(()=>nido.command('playWithToy',{toyID:nido.state.basicToy}));
await st(()=>nido.command('debugSetNeed',{need:'energy',value:90}));await open();ok(await st(()=>nido.state.clinic.watch.includes('overwhelm')||nido.state.clinic.status==='unwell'),'avisa de la causa antes');await shot('aviso');await tap('#sheet-close');
for(let i=0;i<9&&await st(()=>nido.state.clinic.status)==='healthy';i++){await st(()=>nido.command('debugSetNeed',{need:'energy',value:90}));await st(()=>nido.command('playWithToy',{toyID:nido.state.basicToy}))}
ok(await st(()=>nido.state.clinic.status)==='unwell','aparece el malestar');ok(await st(()=>nido.state.clinic.ailment)===undefined||await st(()=>nido.state.clinic.ailment)===null,'no adelanta el nombre');
await p.waitForTimeout(1500);await L.clear(p);ok(await p.getAttribute('#dock-care','class')==='wish','el banco señala Cuidar');await st(()=>{for(let i=0;i<2400&&(i<60||nido.stage.engine.call('poll').stage.busy);i++)nido.stage.engine.frame(1/30)});ok(await st(()=>nido.stage.engine.call('poll').stage.clip)==='Sick','la criatura muestra el malestar');await shot('malestar');
await tap('#open-needs');await tap('#needs-clinic');ok(await p.isVisible('#tools'),'se llega desde Estado');
await tap('#tool-stethoscope');ok((await p.textContent('#tool-stethoscope')).includes('Latido rápido'),'el estetoscopio da una pista');
await tap('#tool-magnifier');await tap('#tool-thermometer');ok(await p.isVisible('#remedies'),'diagnóstico y cuidados');await shot('diagnostico');
await tap('#remedy-warmth');ok(await p.isDisabled('#remedy-warmth'),'el equivocado queda marcado');
await p.reload();await p.waitForSelector('body[data-ready]',{timeout:60000});await p.waitForTimeout(1500);await L.clear(p);ok(await st(()=>nido.state.clinic.status)==='diagnosed','recargar conserva el diagnóstico');
await open();await tap('#remedy-calm');ok(await st(()=>nido.state.clinic.status)==='recovering','el acertado inicia la recuperación');await shot('recuperando');await tap('#sheet-close');
await st(()=>nido.travel(2*3600));await L.clear(p);ok(await st(()=>nido.state.clinic.status)==='healthy','se recupera');
if(await st(()=>nido.state.save.pet.sleep.isAsleep))await tap('#dock-sleep');await open();ok((await p.textContent('#sheet .body')).includes('Demasiado estímulo'),'queda en el historial');await p.evaluate(()=>{const n=document.querySelector('#sheet .body');n.scrollTop=9999});await shot('historial');await tap('#sheet-close');
await tap('#open-album');await tap('#tile-diary');ok((await p.textContent('#sheet .body')).includes('Se ha recuperado'),'queda en el diario');
}
console.log(errors,'FALLOS',bad);await b.close();process.exitCode=bad?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
