// Recorrido funcional completo con toques reales
const L=require('./lib.js'),fs=require('fs');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const {b,ctx,p,errors}=await L.open({vp:{width:390,height:844},quick:true});const st=f=>p.evaluate(f);const tap=async s=>{await p.click(s,{timeout:8000});await p.waitForTimeout(250)};
await L.onboard(p,{biome:'coralcove',lineage:'nacar',name:'Ñandú'});
ok(await st(()=>nido.state.save.pet.stage)==='egg','huevo creado');ok(await st(()=>nido.state.save.pet.name)==='Ñandú','nombre con ñ y tilde');
await tap('#warm');await p.reload();await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await p.waitForTimeout(800);
ok(await st(()=>nido.state.save.pet.stage)==='egg'&&!await p.isVisible('.story'),'recargar conserva el huevo');
await st(()=>nido.travel(400));await p.waitForTimeout(2500);ok(await p.isVisible('#moment-ok'),'aviso de nacimiento');await L.clear(p);
await L.noon(p);if(await st(()=>nido.state.save.pet.sleep.isAsleep)){await tap('#dock-sleep')}ok(!await st(()=>nido.state.save.pet.sleep.isAsleep),'despertar');await L.clear(p);
const need=(n,v)=>p.evaluate(([need,value])=>nido.command('debugSetNeed',{need,value}),[n,v]),val=n=>p.evaluate(n=>nido.state.save.pet.needs[n],n);
await need('hydration',30);await tap('#dock-water');ok(await val('hydration')>35,'beber sube la hidratación');await L.clear(p);
await need('satiety',30);await tap('#dock-food');await tap('#sheet .body button.row');ok(await val('satiety')>35,'comer sube la saciedad');ok(!await p.isVisible('#sheet'),'la despensa se cierra al dar de comer');await L.clear(p);
await st(()=>nido.command('debugGrantSeeds',{amount:100}));await tap('#dock-food');const s0=await st(()=>nido.state.save.wallet.seeds);await tap('[id^=buy-]');ok(await st(()=>nido.state.save.wallet.seeds)<s0,'comprar gasta semillas');ok(await p.isVisible('#sheet'),'la despensa sigue abierta tras comprar');await tap('#sheet-close');
for(const [id,n] of [['bath','hygiene']]){await need(n,20);await tap('#dock-care');await tap('#do-'+id);await p.waitForTimeout(3000);ok(await val(n)>30,'baño');ok(await st(()=>nido.stage.place)==='home','bañarse no cambia de pantalla');await L.clear(p)}
await tap('#dock-care');await tap('#do-caress');await L.clear(p);await tap('#dock-care');const l0=await st(()=>nido.state.save.home.lampOn);await tap('#do-lamp');ok(await st(()=>nido.state.save.home.lampOn)!==l0,'lámpara');
await tap('#dock-play');await tap('#do-toy');ok(true,'juguete');await L.clear(p);
for(const x of ['garden','kitchen','care','home']){await tap('#go-place');await tap('#go-'+x);await p.waitForTimeout(3000);ok(await st(()=>nido.stage.place)===x,'ir a '+x);await L.clear(p)}
for(const x of ['needs','journal','settings']){await tap('#open-'+x);ok(await p.isVisible('#sheet .panel'),'abre '+x);await p.waitForTimeout(4000);await tap('#sheet-close');ok(!await p.isVisible('#sheet'),'cierra '+x+' tras dos refrescos')}
// Fondo inerte
await tap('#open-settings');ok(await st(()=>document.getElementById('dock').inert),'el fondo queda inerte');
await p.fill('#sheet input[type=text]','Luna');await tap('#sheet .row .price');ok(await st(()=>nido.state.save.pet.name)==='Luna','cambiar nombre');
await p.fill('#sheet input[type=text]','   ');await tap('#sheet .row .price');ok(await st(()=>nido.state.save.pet.name)==='Luna','nombre vacío rechazado');
await p.selectOption('#sheet select >> nth=0','en');await p.waitForTimeout(300);ok((await p.textContent('#sheet h2'))==='Settings','inglés');await p.selectOption('#sheet select >> nth=0','es');await p.waitForTimeout(300);
await p.selectOption('#sheet select >> nth=1','standard');await p.waitForTimeout(300);ok(await st(()=>nido.state.save.settings.careMode)==='standard','modo de cuidado');
const pause=p.locator('#sheet label.row',{hasText:'Pausa'}).locator('input');await pause.click();await p.waitForTimeout(300);ok(await st(()=>!!nido.state.save.pause),'pausa activa');const h0=await val('hydration');await st(()=>nido.travel(6*3600));await p.waitForTimeout(300);ok(Math.abs(await val('hydration')-h0)<.5,'en pausa no baja nada');await L.clear(p);await pause.click();await p.waitForTimeout(300);ok(!await st(()=>nido.state.save.pause),'pausa desactivada');
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#export')]);const file=require('os').tmpdir()+'/nido-copia.json';await dl.saveAs(file);ok(fs.statSync(file).size>1000,'exportar copia');
await tap('#start-over');ok(await p.isVisible('#ask'),'pregunta antes de empezar de nuevo');await p.screenshot({path:require('os').tmpdir()+'/nido-ask.png'});await tap('#ask-no');ok(await st(()=>!!nido.state.save.pet),'cancelar no borra');
await tap('#start-over');await tap('#ask-yes');await p.waitForTimeout(1500);ok(await p.isVisible('.story')&&await st(()=>!nido.state.save.pet),'empezar de nuevo lleva al prólogo');
const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.locator('.cover .quiet, .story .quiet').first().click()]);await fc.setFiles(file);await p.waitForTimeout(3500);ok(await st(()=>nido.state.save.pet?.name)==='Luna','importar recupera la partida');ok(!await p.isVisible('.story'),'tras importar se ve la casa');await L.clear(p);
fs.writeFileSync(require('os').tmpdir()+'/nido-mala.json','{"nada":1}');await tap('#open-settings');const [f2]=await Promise.all([p.waitForEvent('filechooser'),p.locator('#sheet button.row',{hasText:'Importar'}).click()]);await f2.setFiles(require('os').tmpdir()+'/nido-mala.json');await p.waitForTimeout(600);ok(await st(()=>nido.state.save.pet?.name)==='Luna','copia inválida no toca la partida');await tap('#sheet-close');
// Minijuego completo
await L.noon(p);if(await st(()=>nido.state.save.pet.sleep.isAsleep))await tap('#dock-sleep');await st(()=>nido.travel(26*3600));await L.clear(p);await L.noon(p);if(await p.isVisible('#leave-shelter')){ok(!await p.isVisible('#dock'),'en el refugio solo se puede volver');await tap('#leave-shelter');ok(await st(()=>nido.state.save.pet.status)==='active','vuelve del refugio');await L.clear(p)}if(await st(()=>nido.state.save.pet.sleep.isAsleep))await tap('#dock-sleep');await L.clear(p);for(const n of ['energy','satiety','hydration'])await need(n,90);
await tap('#dock-play');if(await p.isEnabled('#do-game')){await tap('#do-game');await tap('#game-rocio_veloz');await tap('#game-main');for(let i=0;i<140;i++){await p.mouse.move(60+Math.random()*270,600);await p.waitForTimeout(350);if(await p.isVisible('#game-main'))break}ok(await p.isVisible('#game-main'),'el minijuego termina');console.log('   ',await p.textContent('.game .moment'));await p.screenshot({path:require('os').tmpdir()+'/nido-gameend.png'});await tap('#game-main');ok(!await p.isVisible('.game'),'sale del minijuego');await L.clear(p)}else ok(false,'minijuego bloqueado en '+await st(()=>nido.state.save.pet.stage));
// Diálogo
await p.waitForTimeout(500);await p.mouse.click(195,400);await p.waitForTimeout(900);console.log('    dice:',await p.isVisible('#bubble')&&await p.textContent('#bubble p'));
// Gestos: arrastrar mueve la vista y la rueda acerca
// Tocarla puede subir de nivel: la tarjeta tapa la escena hasta cerrarla
await L.clear(p);await p.waitForTimeout(400);const v0=await st(()=>JSON.stringify(nido.stage.pan));await p.mouse.move(60,650);await p.mouse.down();await p.mouse.move(220,560,{steps:6});await p.mouse.up();ok(await st(()=>JSON.stringify(nido.stage.pan))!==v0,'arrastrar mueve la vista');const z0=await st(()=>nido.stage.zoom);await p.mouse.wheel(0,-300);await p.waitForTimeout(200);ok(await st(()=>nido.stage.zoom)<z0,'la rueda acerca');
console.log('errores de consola:',errors);console.log('FALLOS',bad);await b.close()})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
