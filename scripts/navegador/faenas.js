// Uso: node faenas.js <carpeta> [WxH]
// El huerto con el dedo: cavar, sembrar, regar, desherbar, abonar y cosechar arrastrando de verdad, con fotogramas de cada paso.
// Comprueba además lo que cuesta: sin material no se cava, sin sobre no se siembra, y dejarlo a medias no gasta nada.
const L=require('./lib.js');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const [,,dir,size='390x844']=process.argv,[w,h]=size.split('x').map(Number);require('fs').mkdirSync(dir,{recursive:true});
const {b,p,errors}=await L.open({vp:{width:w,height:h},q:'?debug=1&calidad=0'}),st=(f,a)=>p.evaluate(f,a);
await st(()=>{const s=nido.stage,draw=s.renderer.render.bind(s.renderer);s.renderer.render=(a,c)=>{if(!s.mute||c!==s.camera)draw(a,c)};s.mute=true});
await L.onboard(p,{});await st(()=>nido.travel(400));await p.waitForTimeout(2500);await L.clear(p);await L.noon(p);if(await st(()=>nido.state.save.pet.sleep.isAsleep)){await p.click('#dock-sleep');await p.waitForTimeout(500)}await L.clear(p);
await st(()=>{const s=nido.stage;s.renderer.setAnimationLoop(null);s.clockT=performance.now();window.roll=sec=>{const n=Math.max(1,Math.round(sec*30));for(let i=0;i<n;i++){s.mute=true;s.clockT+=1000/30;s.last=s.clockT-1000/30;s.tick(s.clockT)}s.mute=false;s.clockT+=1;s.last=s.clockT-1;s.tick(s.clockT);s.mute=true}});
let n=0;const shot=async tag=>{await st(()=>roll(.03));const file=String(n++).padStart(2,'0')+'-'+tag+'.png';await p.screenshot({path:dir+'/'+file})},roll=s=>st(s=>roll(s),s);
const life=()=>st(()=>nido.state.life),cells=()=>st(()=>{const c=nido.chores.on;if(!c)return null;const s=nido.stage,V=s.focus.constructor,r=s.canvas.getBoundingClientRect();return c.cells.filter(q=>!q.done).map(q=>{const v=nido.chores.spot(q.x,q.z).clone().project(s.camera);return[r.left+(v.x*.5+.5)*r.width,r.top+(-v.y*.5+.5)*r.height]})});
const calm=async()=>{await roll(2);await p.waitForFunction(()=>!nido.waiting,null,{timeout:20000}).catch(()=>{});await L.clear(p);await st(()=>{document.getElementById('bubble').hidden=true})};
// Hasta cuatro intentos: algunas faenas tienen más huecos que recorridos.
const work=async(tag,how)=>{await roll(1.6);await shot(tag+'-empieza');const total=await st(()=>nido.chores.on?.total);let i=0;for(let turn=0;turn<5;turn++){const list=await cells();if(!list?.length)break;for(const at of list){if(!await st(()=>nido.chores.on&&!nido.chores.on.closing))break;await how(at);i++;if(i===3||i===Math.ceil(total*.7))await shot(tag+'-'+i)}}
await roll(.5);ok(await st(()=>nido.chores.on?.done===nido.chores.on?.total),`${tag}: ${total} huecos con el dedo`);await p.waitForTimeout(650);await roll(.35);await shot(tag+'-fin');await p.waitForFunction(()=>!nido.chores.on,null,{timeout:9000});await roll(1.2);await calm()};
const scrape=async([x,y])=>{await p.mouse.move(x-16,y);await p.mouse.down();for(const dx of[-4,12,-8,14]){await p.mouse.move(x+dx,y+dx/4,{steps:3});await roll(.05)}await p.mouse.up();await roll(.07)};
const press=async([x,y])=>{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.up();await roll(.2)};
const hold=async([x,y])=>{await p.mouse.move(x,y);await p.mouse.down();await roll(.5);await p.mouse.up();await roll(.05)};
const pull=async([x,y])=>{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+3,y-30,{steps:3});await roll(.12);if(n%2)await shot('tirando');await p.mouse.move(x+6,y-110,{steps:4});await p.mouse.up();await roll(.18)};
const open=async(i,action)=>{await st(()=>nido.stage.look('garden'));await roll(3);const mark=p.locator('.mark').nth(i);await p.waitForTimeout(700);await mark.click({timeout:8000}).catch(async e=>{console.log(await st(i=>JSON.stringify([nido.stage.place,!!nido.stage.shown,nido.stage.overBed(i),nido.stage.looking,document.querySelector('#marks').hidden,document.querySelector('#bubble').hidden,!!nido.waiting,nido.state.life.plots[i].chore,nido.state.life.doing,nido.stage.span]),i));throw e});await p.waitForTimeout(250)};
await roll(9);await calm();let l=await life();ok(l.plots.filter(q=>q.stage!=='bare').length>=0&&l.plots.every(q=>['bare','tilled'].includes(q.stage)||q.crop),'huerto de estreno: '+l.plots.map(q=>q.stage).join());
await st(()=>nido.stage.look('garden'));await roll(3);await p.waitForTimeout(700);await shot('huerto');const before=l.materials,cost=l.tillCost,bare=l.plots.findIndex(q=>q.stage==='bare');
ok(l.plots[bare].chore==='till','hay material para cavar una vez: '+JSON.stringify(before));
await open(bare,'till');ok(await st(()=>!!nido.chores.on),'tocar la señal baja la cámara al bancal');await roll(1);let c=await cells();await scrape(c[0]);await p.click('#chore-close');l=await life();ok(l.plots[bare].stage==='bare'&&JSON.stringify(l.materials)===JSON.stringify(before),'dejarlo a medias no gasta');
await roll(1);await calm();await open(bare,'till');await work('cavar',scrape);l=await life();ok(l.plots[bare].stage==='tilled'&&Object.keys(cost).every(k=>(l.materials[k]??0)===(before[k]??0)-cost[k]),'cavar gasta '+JSON.stringify(cost));
const next=l.plots.findIndex(q=>q.stage==='bare');if(next>=0){ok(!l.plots[next].chore,'sin material no se ofrece cavar');ok(!await st(i=>nido.command('tend',{plot:i,action:'till'}).ok,next),'y el motor lo rechaza')}
ok(!await st(i=>nido.command('sowPlot',{plot:i,crop:'starfruit'}).ok,bare),'sin sobre no se siembra');
await calm();await open(bare,'sow');await p.waitForSelector('#sow-'+bare+'-radish');await p.waitForTimeout(400);await shot('sobres');const stock=l.crops.find(q=>q.id==='radish').stock;await p.click('#sow-'+bare+'-radish');await p.waitForTimeout(200);await work('sembrar',press);l=await life();ok(l.plots[bare].crop==='radish'&&l.crops.find(q=>q.id==='radish').stock===stock-1,'sembrar gasta un sobre');
await p.click('.side button >> nth=1').catch(()=>{});await p.waitForTimeout(500);if(!await p.isVisible('#tile-garden').catch(()=>false))console.log('     sin casilla de huerto a la vista');
await st(()=>document.querySelector('#sheet-close')?.click());
// Otras faenas, con cultivos ya crecidos.
const set=async(crops,hours)=>{await st(c=>nido.rehearse({crops:c.map(([crop,grown])=>({crop,grown})),well:true}),crops);if(hours)await st(h=>{nido.travel(h*3600);for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:90})},hours);await calm();await calm()};
await set([['tomato',.7],['strawberry',1],['pumpkin',1]]);l=await life();console.log('     ',l.plots.map(q=>[q.crop,q.stage,q.chore,q.stars,q.yieldMin+'-'+q.yieldMax].join(' ')).join(' | '));await shot('crecido');
const direct=async(i,a)=>{const go=await st(([i,a])=>nido.chores.start(i,a),[i,a]);if(!go)console.log('      no hay '+a+' en '+i);await p.waitForTimeout(100);return go};
await direct(0,'water');await work('regar',hold);
if(await direct(1,'harvest')){await work('cosechar',pull);l=await life();ok(l.plots[1].stage!=='ripe','cosecha recogida')}ok(!await st(()=>nido.chores.start(1,'harvest')),'lo que no está maduro no se cosecha');
if(await direct(2,'harvest')){await roll(1);await p.click('#pick-seed');await work('simiente',pull)}
if(await st(()=>nido.chores.start(0,'weed')&&nido.chores.on.total>0)){await work('desherbar',pull)}else{await st(()=>nido.chores.stop());console.log('      sin malas hierbas que quitar')}
await p.waitForTimeout(300);await st(()=>document.querySelector('.side button:nth-child(2)')?.click());await p.waitForTimeout(500);
console.log(errors.slice(0,5),'FALLOS',bad+errors.length);await b.close();process.exitCode=bad||errors.length?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,900));process.exit(1)});
