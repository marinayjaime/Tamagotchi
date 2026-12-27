// Uso: node juegos.js [carpeta de capturas]
// Bosque de memoria: se juega mirando las cartas, como una persona, y se comprueba premio, récord y salida a medias
const L=require('./lib.js');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const dir=process.argv[2],{b,p,errors}=await L.open({quick:true});const st=(f,a)=>p.evaluate(f,a),shot=async n=>{if(dir)await p.screenshot({path:dir+'/'+n+'.png'})};
await L.onboard(p,{});await st(()=>nido.travel(400));await p.waitForTimeout(1500);await L.clear(p);
await p.click('#dock-play');ok(await p.isDisabled('#do-game'),'bloqueado al nacer: '+await p.textContent('#do-game small'));await p.click('#dock-play');
await st(()=>nido.travel(30*3600));for(let i=0;i<14&&await st(()=>nido.state.save.pet.sleep.isAsleep);i++)await st(()=>nido.travel(3600));
await st(()=>{for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:90})});await p.waitForTimeout(500);await L.clear(p);
const open=async()=>{await p.click('#dock-play');await p.click('#do-game');await p.waitForTimeout(350)};
await open();await shot('lista');await p.click('#game-bosque_memoria');await p.waitForTimeout(300);ok(await st(()=>!document.querySelector('.card')),'las cartas no se ven antes de empezar');await shot('inicio');
await p.click('#game-main');let level=0,t0=Date.now();
while(Date.now()-t0<90000){
 await p.waitForFunction(()=>document.querySelector('.game #game-main')||(document.querySelectorAll('.card').length&&[...document.querySelectorAll('.card')].every(c=>c.dataset.symbol&&!c.classList.contains('matched'))),null,{timeout:15000});
 if(await p.isVisible('#game-main'))break;level++;
 const cards=await st(()=>[...document.querySelectorAll('.card')].map(c=>c.dataset.symbol));await p.waitForTimeout(350);await shot('nivel'+level);
 ok(cards.length===[8,12,16][level-1],'nivel '+level+': '+cards.length+' cartas');
 await p.waitForFunction(()=>[...document.querySelectorAll('.card')].every(c=>!c.dataset.symbol));
 if(level===1){const other=cards.findIndex(s=>s!==cards[0]);await p.click('.card >> nth=0');await p.waitForTimeout(150);await p.click('.card >> nth='+other);await p.waitForTimeout(300);await shot('fallo');ok((await p.textContent('.game header span')).trim()==='0','fallar no resta');await p.waitForFunction(()=>[...document.querySelectorAll('.card')].every(c=>!c.dataset.symbol));ok(true,'las cartas falladas se tapan')}
 for(const s of new Set(cards)){for(const i of cards.map((x,i)=>x===s?i:-1).filter(i=>i>=0)){await p.click('.card >> nth='+i);await p.waitForTimeout(170)}}
 if(level<3)await shot('completo'+level);
}
ok(level===3,'tres niveles');await p.waitForTimeout(300);await shot('final');console.log('    ',await p.textContent('.game .moment'));
const best=await st(()=>nido.state.save.miniGames.bosque_memoria?.bestScore);ok(best>100,'récord '+best);await p.click('#game-main');await p.waitForTimeout(400);await L.clear(p);
await open();ok((await p.textContent('#game-bosque_memoria')).includes(String(best)),'el récord sale en la lista');
await p.click('#game-bosque_memoria');await p.click('#game-main');await p.waitForTimeout(400);await p.click('#game-close');await p.waitForTimeout(300);
ok(!await p.isVisible('.game')&&await st(()=>nido.state.save.miniGames.bosque_memoria.plays)===1,'salir a medias no cuenta partida');
console.log(errors,'FALLOS',bad);await b.close();process.exitCode=bad?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
