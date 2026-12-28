// Uso: node vecinos.js <carpeta> [ANCHOxALTO]
// Una visita de principio a fin, su paquete, los favores, la hoja de vecinos, ir a su casa, encontrar lo escondido y volver.
const L=require('./lib.js'),fs=require('fs');
(async()=>{const [,,out,size='390x844']=process.argv,[width,height]=size.split('x').map(Number);fs.mkdirSync(out,{recursive:true});const {b,p,errors}=await L.open({vp:{width,height},q:'?debug=1&calidad='+(process.env.CALIDAD||2)});
let n=0,bad=0;const read=(f,a)=>p.evaluate(f,a),wait=ms=>p.waitForTimeout(ms),shot=async name=>{await wait(350);await p.screenshot({path:`${out}/${String(n++).padStart(2,'0')}-${name}.png`})},ok=(text,yes,more='')=>{if(!yes)bad++;console.log(yes?'bien ':'FALLO',text,more)};
/** Espera a que algo sea verdad en la página. */
const until=async(f,ms=15000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await read(f))return true;await wait(200)}return false};
/** Adelanta la escena sin dibujarla: aquí no hay tarjeta gráfica y andar hasta la verja se haría eterno. */
const skip=seconds=>read(n=>{for(let i=0;i<n;i++)nido.stage.engine.frame(.05)},seconds*20);
const tap=point=>p.mouse.click(...point),guestAt=()=>read(()=>{const s=nido.stage,g=s.fx.guest,v=s.camera.position.clone().set(g.x,g.y+g.height*.5,g.z).project(s.camera);return[(v.x*.5+.5)*s.size.width,(-v.y*.5+.5)*s.size.height]});
const wide=async x=>{const over=await read(()=>{const b=document.querySelector('.panel .body');return b.scrollWidth-b.clientWidth});ok(x+': nada se sale por los lados',over<=0,over)};
await L.onboard(p,{biome:Number(process.env.HOGAR||0)});await read(()=>nido.travel(2000));await wait(1500);await L.clear(p);await L.noon(p,13);await L.clear(p);
const well=()=>read(()=>{for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:85})});await well();await read(()=>nido.command('debugGrantSeeds',{amount:900}));
// Llega alguien
await read(()=>{if(nido.state.village.here)nido.travel(3600)});await L.clear(p);await read(()=>nido.command('debugGuest',{who:'moka'}));ok('la visita se ve',await until(()=>nido.stage.fx.guest.visible));await wait(1500);await shot('llega');await L.clear(p);
ok('y pide algo con un dibujo',await until(()=>!document.querySelector('#wish-guest').hidden,6000));await shot('dibujo');
await p.click('#wish-guest',{force:true});await wait(2500);await shot('cerca');ok('tocarlo abre lo que se puede hacer',await p.isVisible('#visit-greet'));await shot('barra');
await p.click('#visit-greet');await wait(700);ok('saludar suma cariño',await read(()=>nido.state.village.friends.find(f=>f.id==='moka').part>0||nido.state.village.friends.find(f=>f.id==='moka').hearts>0));ok('y no se repite',await p.isDisabled('#visit-greet'));await shot('saludo');
await p.click('#visit-snack');await wait(300);await shot('despensa');await p.click('[id^=offer-]');await wait(500);ok('merienda',await p.isDisabled('#visit-snack'),await p.textContent('#toast'));await shot('merienda');
await p.click('#visit-play');await wait(900);ok('juegan',await p.isDisabled('#visit-play'));await shot('juego');
await p.click('#visit-gift');await wait(300);await shot('regalos');const piece=p.locator('[id^=offer-]').first();if(await piece.count()){const was=await read(()=>Object.values(nido.state.home.stock).reduce((a,b)=>a+b,0));await piece.click();await wait(500);ok('regala una pieza guardada',await read(()=>Object.values(nido.state.home.stock).reduce((a,b)=>a+b,0))===was-1,await p.textContent('#toast'))}else ok('hay piezas para regalar',false);
await shot('regalo');await p.click('#visit-close');await wait(300);await L.clear(p);ok('la barra se cierra y vuelven los botones',await until(()=>document.querySelector('#visit').hidden&&!!document.querySelector('#fab-care')?.checkVisibility(),9000));
// Se va y deja el paquete
await read(()=>nido.travel(3600));await L.clear(p);await well();await skip(20);ok('se ha ido andando',await until(()=>!nido.stage.fx.guest.visible&&!nido.state.village.here,60000));
for(let i=0;i<6&&!(await read(()=>nido.state.village.parcels.length));i++){await read(()=>{nido.command('debugGuest',{who:'trufa'});nido.travel(3600)});await L.clear(p)}
ok('hay un paquete',await read(()=>nido.state.village.parcels.length>0));for(let i=0;i<30&&!(await read(()=>nido.state.village.jobs.some(j=>!j.chapter)));i++){await read(()=>nido.travel(3600));await well();await L.clear(p)}await L.noon(p,13);await L.clear(p);
await read(()=>nido.command('debugFriend',{who:'moka',points:50}));await wait(400);await L.clear(p);
await p.click('#open-village');await wait(600);ok('la hoja de vecinos',await p.isVisible('.folk'));await shot('hoja');await wide('Vecinos');await read(()=>{const q=document.querySelector('#sheet .body');q.scrollTop=q.scrollHeight});await shot('hoja_b');await read(()=>{document.querySelector('#sheet .body').scrollTop=0});
const parcels=await read(()=>nido.state.village.parcels.length);await p.click('[id^=parcel-] button');await wait(600);ok('se abre',await p.isVisible('.reveal')&&await read(()=>nido.state.village.parcels.length)===parcels-1,await p.textContent('.reveal'));await shot('paquete');await p.click('#ask-no');
ok('alguien pide un favor',await read(()=>nido.state.village.jobs.some(j=>!j.chapter)),await read(()=>JSON.stringify(nido.state.village.jobs)));
await p.click('#friend-moka');await wait(500);await shot('amiga');await wide('Moka');await read(()=>{const q=document.querySelector('#sheet .body');q.scrollTop=q.scrollHeight});await shot('amiga_b');
// A su casa
await read(()=>{document.querySelector('#sheet .body').scrollTop=0});await p.click('#go-visit');ok('se va de visita',await until(()=>nido.state.village.here?.away));ok('se carga su parcela',await until(()=>!document.querySelector('#stage').classList.contains('away')&&nido.stage.worldKey==='lot_amberwood'&&nido.stage.fx.guest.visible,40000));await wait(2500);await shot('su_casa');
const mine=await read(()=>JSON.stringify(nido.state.home.plan.items.map(i=>i.kind).sort())),theirs=await read(()=>JSON.stringify(nido.stage.house.plan.items.map(i=>i.kind).sort()));ok('y no es la mía',mine!==theirs);
ok('no hay botones de casa',!await p.isVisible('#fab-care')&&await p.isVisible('#visit-home'));await wait(5000);await shot('juntos');
// Lo escondido: se busca por calor, y para eso hay que haber entrado en la casa
ok('entran en la casa',await until(()=>nido.stage.place==='home'&&!nido.stage.page.busy,60000));
let seen=0;for(let i=0;i<7&&!(await read(()=>nido.state.village.here.found));i++){const item=await read(()=>{const s=nido.stage,ids=s.house.plan.items.filter(o=>{const at=s.overItem(o.id);if(!at)return false;const v=at.clone();v.y=Math.max(.2,v.y*.55);v.project(s.camera);const x=(v.x*.5+.5)*s.size.width,y=(-v.y*.5+.5)*s.size.height;return x>10&&x<s.size.width-10&&y>70&&y<s.size.height-230&&s.furniture(x,y)===o.id&&!(window.tried??=[]).includes(o.id)});const o=ids[Math.floor(ids.length/2)];if(!o)return null;tried.push(o.id);const v=s.overItem(o.id).clone();v.y=Math.max(.2,v.y*.55);v.project(s.camera);return[(v.x*.5+.5)*s.size.width,(-v.y*.5+.5)*s.size.height]});if(!item)break;const was=await read(()=>nido.state.village.here.tries);await tap(item);await wait(500);if(await read(()=>nido.state.village.here.tries)!==was)seen++;if(i===0)await shot('buscar')}
ok('quien recibe está en su casa',await until(()=>nido.stage.engine.frame(0)[20]>0&&nido.stage.guest.record?.form==='orelia',9000));ok('tocar muebles busca',seen>0,seen+' intentos');await shot('busqueda');
await p.click('#visit-greet').catch(()=>{});await wait(500);if(await p.isEnabled('#visit-help')){await p.click('#visit-help');await wait(500);ok('echa una mano',await p.isDisabled('#visit-help'))}await shot('ayuda');
const leave=Date.now();await p.click('#visit-home');ok('vuelve a casa',await until(()=>!nido.state.village.here?.away&&!document.querySelector('#stage').classList.contains('away'),40000),((Date.now()-leave)/1000).toFixed(1)+' s, escenario '+await read(()=>Math.round(nido.stage.stats.loadMs))+' ms');await L.clear(p);ok('y vuelven los botones',await until(()=>!document.querySelector('#dock').hidden));await wait(1500);await shot('vuelta');
ok('con su casa intacta',await read(()=>JSON.stringify(nido.stage.house.plan.items.map(i=>i.kind).sort())===JSON.stringify(nido.state.home.plan.items.map(i=>i.kind).sort())));
await p.click('#open-village');await p.click('#friend-moka');ok('hoy ya no se repite',await p.isDisabled('#go-visit'));
await read(()=>nido.command('updateSettings',{settings:{...nido.state.save.settings,language:'en'}}));await wait(300);ok('en inglés no falta nada',!/\bvillage\.[a-z]/i.test(await p.textContent('#sheet')));await shot('ingles');
console.log(errors,bad?'FALLOS '+bad:'FALLOS 0');await b.close();process.exit(bad||errors.length?1:0)})().catch(e=>{console.log('ROTO',e.message.slice(0,900));process.exit(1)});
