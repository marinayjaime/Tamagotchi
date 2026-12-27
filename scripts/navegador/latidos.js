// Uso: node latidos.js [carpeta de capturas]
// Latidos de luz: una partida entera tocando a tiempo y otra sin tocar nada; teclado y salida a medias.
const L=require('./lib.js');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const dir=process.argv[2],{b,p,errors}=await L.open({quick:true});const st=(f,a)=>p.evaluate(f,a),shot=async n=>{if(dir)await p.screenshot({path:dir+'/'+n+'.png'})};
await L.onboard(p,{});await st(()=>nido.travel(400));await p.waitForTimeout(1500);await L.clear(p);
const care=()=>st(()=>{for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:90})}),awake=async()=>{for(let i=0;i<14&&await st(()=>nido.state.save.pet.sleep.isAsleep);i++)await st(()=>nido.travel(3600));await care();await p.waitForTimeout(400);await L.clear(p)};
const list=async()=>{await p.click('#dock-play');await p.click('#do-game');await p.waitForTimeout(350)};
await awake();for(let i=0;i<24&&['newborn','baby'].includes(await st(()=>nido.state.save.pet.stage));i++){await st(()=>nido.travel(6*3600));await awake()}
await list();await p.click('#game-latidos_luz');await p.waitForTimeout(300);ok(!await p.isVisible('.lanterns'),'los faroles esperan a empezar');await p.click('#game-main');
// Dedo automático: toca cuando el anillo casi coincide con la luz, mirando solo la pantalla.
await st(()=>{window.hits=0;const done=new WeakSet(),step=()=>{for(const ring of document.querySelectorAll('.ring')){const k=+(ring.style.transform.match(/[\d.]+/)||[9])[0];if(k<1.05&&!done.has(ring)){done.add(ring);const lane=ring.parentNode;lane.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));if(lane.classList.contains('hit'))window.hits++}}if(document.querySelector('.game'))requestAnimationFrame(step)};step()});
await p.waitForFunction(()=>window.hits>3&&document.querySelector('.streak').textContent,null,{timeout:30000}).catch(()=>{});await shot('latidos');ok(await p.locator('.lantern').count()===3,'tres faroles');ok(await st(()=>window.hits)>3,'los toques a tiempo aciertan');ok((await p.textContent('.streak')).length>0,'enseña la racha');
await p.waitForSelector('#game-main',{timeout:90000});await p.waitForTimeout(300);await shot('final');console.log('    ',await p.textContent('.game .moment'));
const best=await st(()=>nido.state.save.miniGames.latidos_luz?.bestScore);ok(best>=50,'récord '+best);await p.click('#game-main');await p.waitForTimeout(400);await L.clear(p);
await awake();await list();ok((await p.textContent('#game-latidos_luz')).includes(String(best)),'el récord sale en la lista');await p.click('#game-latidos_luz');await p.click('#game-main');await p.waitForTimeout(500);
await p.focus('#lane-1');await p.keyboard.press('Enter');await p.waitForTimeout(100);ok(await st(()=>document.getElementById('lane-1').className!=='lantern'),'el teclado también toca');
await p.click('#game-close');await p.waitForTimeout(300);ok(!await p.isVisible('.game')&&await st(()=>nido.state.save.miniGames.latidos_luz.plays)===1,'salir a medias no cuenta partida');
console.log(errors,'FALLOS',bad+errors.length);await b.close();process.exitCode=bad+errors.length?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
