// Uso: node activos.js <estanque|coro_estanque|a_la_cazuela> [bioma] [WxH] [carpeta] [linaje] — juega una partida entera con el dedo y el reloj parado.
// Con carpeta, saca un fotograma de cada momento. Comprueba el premio, el récord, lo que queda guardado y que al salir vuelva a casa.
const L=require('./lib.js');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const [,,id='estanque',biome='mistwood',size='390x844',dir,lineage='brumal']=process.argv,[w,h]=size.split('x').map(Number);if(dir)require('fs').mkdirSync(dir,{recursive:true});
const all=['mistwood','dewmeadow','pearlcove','starlitgrove','cloudisles','amberwood','snowlantern','crystaloasis'];
const {b,p,errors}=await L.open({vp:{width:w,height:h},quick:true,q:'?debug=1&calidad=0'}),st=(f,a)=>p.evaluate(f,a);
await L.onboard(p,{lineage,biome:all.indexOf(biome)});await st(()=>nido.travel(400));await p.waitForTimeout(1200);await L.clear(p);
for(let i=0;i<14&&!['child','teen','adult'].includes(await st(()=>nido.state.save.pet.stage));i++){await st(()=>vive(24*3600));await p.waitForTimeout(300);await L.clear(p)}
await L.noon(p);for(let i=0;i<14&&await st(()=>nido.state.save.pet.sleep.isAsleep);i++)await st(()=>nido.travel(3600));await st(()=>{for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:90})});await p.waitForTimeout(600);await L.clear(p);
if(process.env.CIELO)await st(v=>nido.command('debugSky',JSON.parse(v)),process.env.CIELO);
await p.waitForFunction(()=>nido.stage.shown,null,{timeout:60000});
// Reloj parado: el tiempo pasa solo cuando lo pide la prueba.
await st(()=>{const s=nido.stage,a=nido.active,draw=s.renderer.render.bind(s.renderer);s.renderer.setAnimationLoop(null);s.mute=true;s.renderer.render=(x,c)=>{if(!s.mute)draw(x,c)};s.clockT=performance.now();const step=a.step.bind(a);a.step=()=>{};
 window.robot={};window.roll=(sec,mind)=>{for(let i=0,n=Math.max(1,Math.round(sec*30));i<n;i++){if(mind&&mind(a.game)===false)break;s.clockT+=1000/30;s.last=s.clockT-1000/30;step(1/30);s.tick(s.clockT)}};window.draw=()=>{s.mute=false;s.renderer.shadowMap.needsUpdate=true;s.last=s.clockT;s.tick(s.clockT);s.mute=true}});
let n=0;const shot=async tag=>{if(!dir)return;await st(()=>draw());const f=`${dir}/${String(n++).padStart(2,'0')}-${tag}.png`;await p.screenshot({path:f})};
await st(id=>nido.startGame(id),id);await p.waitForFunction(()=>nido.active.game?.card,null,{timeout:60000});await st(()=>roll(1.2));await shot('portada');ok(await st(()=>nido.meter.app.where())===(id==='a_la_cazuela'?'kitchen':'pond'),'el medidor sabe dónde está');
const before=await st(()=>({seeds:nido.state.save.wallet.seeds,inv:{...nido.state.save.inventory}}));
if(id==='a_la_cazuela'&&await p.$('.recipe:not([disabled])'))await p.click('.recipe:not([disabled])');else await p.click('#game-main');
ok(await st(()=>nido.active.game.started),'empieza');await st(()=>roll(.6));await shot('empieza');
const view=()=>st(()=>{const {fish,...v}=nido.active.game.view;return v}),at=(x,y,z)=>st(([x,y,z])=>{const s=nido.active.game.set,v=s.stand.clone().set(x,y,z),q=s.screen(v);return q},[x,y,z]);
if(id==='estanque'){let casts=0,seen={};for(let k=0;k<30;k++){const v=await view();if(v.finished)break;if(process.env.VER)console.log(k,v.phase,v.remaining.toFixed(1),v.count,JSON.stringify(v.events.map(e=>e.t)));
  if(v.phase==='ready'){await st(()=>roll(.7));const spot=await st(()=>{const f=nido.active.game.view.fish.filter(f=>f[4]>.25&&f[4]<.85&&Math.abs(f[3])<.7&&f[6]!=='fleeing')[0]||nido.active.game.view.fish[0];return [Math.max(-.8,Math.min(.8,f[3]+Math.cos(f[5])*.3)),Math.max(.25,Math.min(.85,f[4]+.02))]});const q=await at(spot[0]*1.85,-.06,-1.95+spot[1]*4.75);await p.mouse.move(q.x,q.y);await p.mouse.down();await p.mouse.up();casts++;if(casts===1){await st(()=>roll(.25));await shot('lanza')}}
  await st(()=>roll(14,g=>g.view.phase==='waiting'));if(casts===1&&!seen.w){seen.w=1;await shot('espera')}
  if((await view()).phase==='bite'){if(!seen.b){seen.b=1;await shot('pica')}await p.mouse.down();await p.mouse.up();
   // Recoge y suelta según la tensión, como haría una persona.
   await st(()=>roll(4,g=>{g.down=g.view.phase==='fight'&&g.view.tension<.55&&!g.view.pulling;return g.view.phase==='fight'}));if(!seen.f){seen.f=1;await shot('tira')}
   await st(()=>roll(25,g=>{g.down=g.view.phase==='fight'&&g.view.tension<.55&&!g.view.pulling;return g.view.phase==='fight'}));await st(()=>{nido.active.game.down=false});
   if((await view()).phase==='landed'&&(seen.l??0)<2){seen.l=(seen.l??0)+1;await st(()=>roll(.35));await shot('salta');await st(()=>roll(.8));await shot('captura')}}
  await st(()=>roll(4,g=>g.view.phase==='landed'||g.view.phase==='bite'));}
 await st(()=>roll(110,g=>!g.view.finished));const v=await view();ok(v.count>=2,'pesca '+v.count+' con '+casts+' lanzamientos, '+v.score+' puntos');await st(()=>roll(1));}
if(id==='coro_estanque'){let heard=[],seen={};await st(()=>{const set=nido.active.game.set,event=set.event.bind(set);window.sung=[];set.event=e=>{if(e.t==='sing')sung.push(e.frog);event(e)}});
 for(let k=0;k<400;k++){const v=await view();if(v.finished)break;
  if(v.phase==='listen'){if(v.done===0&&!seen.reset){await st(()=>sung.length=0);seen.reset=1}await st(()=>roll(.2));if((await st(()=>sung.length))===2&&!seen.l){seen.l=1;await st(()=>roll(.1));await shot('escucha')}}
  else if(v.phase==='answer'){seen.reset=0;const list=await st(()=>[...sung]);if(!seen.a){seen.a=1;await st(()=>roll(.3));await shot('turno')}const f=list[v.done]??0,box=await p.locator('#frog-'+f).boundingBox();await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.up();await st(()=>roll(.35));if(v.round===1&&!seen.c){seen.c=1;await shot('acierta')}}
  else if(v.phase==='together'){if(!seen.t&&v.coming.length>1){seen.t=1;await shot('juntas')}const next=v.coming[0];if(next&&next[1]<.05){await st(f=>document.querySelector('#frog-'+f).dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true})),next[0]);await st(()=>roll(1/30))}else await st(()=>roll(1/30))}
  else await st(()=>roll(.1));}
 for(let k=0;k<900&&!(await view()).finished;k++)await st(()=>{const v=nido.active.game.view,n=v.coming?.[0];if(n&&n[1]<.05)nido.active.act({kind:'frog',frog:n[0]});roll(1/30)});
 const v=await view();ok(v.stars===3,'tres estrellas con '+v.score+' puntos');ok(await st(()=>nido.state.active.songs.length)===1,'canción guardada');}
if(id==='a_la_cazuela'){const seen={};for(let k=0;k<30;k++){const v=await view();if(v.phase!=='chop')break;const marks=v.marks[v.item],cuts=v.cuts[v.item],i=cuts.findIndex(c=>c===null);if(i<0||!marks){await st(()=>roll(.3));continue}
   const half=await st(()=>nido.active.game.set.item?.half??.45),from=await at(-1-half,.22,.14),to=await at(-1+marks[i]*half,.22,.14);await p.mouse.move(from.x,from.y);await p.mouse.down();for(let j=1;j<5;j++)await p.mouse.move(from.x+(to.x-from.x)*j/4,from.y+(to.y-from.y)*j/4);await st(()=>roll(.35));if(!seen.k){seen.k=1;await shot('apunta')}await p.mouse.up();await st(()=>roll(.1));if(!seen.c){seen.c=1;await shot('corta')}await st(()=>roll(.35));if(k===1)await shot('trozos')}
 await st(()=>roll(.4));await shot('a-la-cazuela');await st(()=>roll(1));
 if((await view()).phase==='stir'){await st(()=>{const a=nido.active,v=a.game.view;let k=0;a.game.down=true;window.stirs=roll(2,g=>{if(g.view.phase!=='stir')return false;k+=(g.view.band[0]+g.view.band[1])/2*Math.PI*2/30;g.angle=k;g.set.angle=k})});await shot('remueve');await st(()=>{let k=nido.active.game.angle;roll(20,g=>{if(g.view.phase!=='stir')return false;k+=(g.view.band[0]+g.view.band[1])/2*Math.PI*2/30;g.angle=k;g.set.angle=k});nido.active.game.down=false;nido.active.game.angle=null})}
 if((await view()).phase==='heat'){const mind=`g=>{if(g.view.phase!=='heat')return false;g.down=g.view.heat<g.view.zone}`;await st(m=>roll(2.5,eval(m)),mind);await shot('fuego');await st(m=>roll(30,eval(m)),mind);await st(()=>{nido.active.game.down=false})}
 for(let k=0;k<12&&(await view()).phase==='season';k++){await st(()=>roll(6,g=>g.view.phase==='season'&&!(Math.abs(g.view.swing)<.12)));await p.mouse.move(w/2,h/2);await p.mouse.down();await p.mouse.up();await st(()=>roll(.12));if(!k)await shot('sazona');await st(()=>roll(.7))}
 const v=await view();ok(v.finished&&v.score>60,'plato con '+v.score+' puntos y '+v.stars+' estrellas');}
await st(()=>roll(.4));await p.waitForTimeout(1800);await st(()=>roll(.6));await shot('final');
ok(await p.isVisible('.moment.play #game-main'),'tarjeta final: '+((await p.textContent('.moment.play').catch(()=>''))||'').slice(0,110));
ok(await st(id=>nido.state.save.miniGames[id]?.bestScore>0,id),'récord guardado');ok(await st(()=>nido.state.save.wallet.seeds)>before.seeds,'da semillas');
await p.click('.moment.play #game-main');await p.waitForFunction(()=>!nido.stage.play&&nido.stage.petHolder.parent===nido.stage.scene&&!document.querySelector('.game'),null,{timeout:6000}).catch(()=>{});const out=await st(()=>[!nido.stage.play,nido.stage.petHolder.parent===nido.stage.scene,!document.querySelector('.game')].join());ok(out==='true,true,true','vuelve a casa '+out);
await st(id=>nido.startGame(id),id);await p.waitForFunction(()=>nido.active.game?.card,null,{timeout:60000});await st(()=>roll(.6));await shot('otra-vez');await p.click('#game-close');await p.waitForTimeout(300);ok(await st(()=>!nido.active.on&&!nido.stage.play),'salir a medias no rompe nada');
console.log(errors.slice(0,4),'FALLOS',bad+errors.length);await b.close();process.exitCode=bad+errors.length?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,700));process.exit(1)});
