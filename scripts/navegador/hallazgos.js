// Uso: node hallazgos.js [carpeta de capturas] [ANCHOxALTO]
// Colección: encuentra cosas, se avisan, se ven en el Álbum; una serie completa da su pieza y cada nivel enseña lo que trae
const L=require('./lib.js'),fs=require('fs');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const dir=process.argv[2],[W,H]=(process.argv[3]||'390x844').split('x').map(Number);if(dir)fs.mkdirSync(dir,{recursive:true});const {b,p,errors}=await L.open({vp:{width:W,height:H},q:'?debug=1&calidad=0'});let n=0;
const st=(f,a)=>p.evaluate(f,a),shot=async x=>{if(dir){await p.waitForTimeout(700);await p.screenshot({path:`${dir}/${String(n++).padStart(2,'0')}-${x}.png`})}},down=y=>st(y=>{document.querySelector('.panel .body').scrollTop=y},y);
const wide=async x=>{const over=await st(()=>{const b=document.querySelector('.panel .body');return b.scrollWidth-b.clientWidth});ok(over<=0,x+': nada se sale por los lados '+over)},find=from=>st(from=>nido.command('debugFind',{from}),from),album=async()=>{await st(()=>nido.openSheet('album'));await p.click('#tile-finds')};
await L.onboard(p,{});await st(()=>nido.travel(400));await p.waitForTimeout(1500);await L.clear(p);
ok(await st(()=>nido.state.finds.total)===48,'cuarenta y ocho por encontrar');const purse=await st(()=>nido.state.save.wallet.seeds);
const one=await find('fish');ok(one.ok&&one.events.some(e=>e.t==='found'&&e.first),'encuentra algo pescando');await p.waitForTimeout(150);ok(await p.locator('#toast.on .pic').count()===1,'se avisa con su dibujo: '+await p.textContent('#toast'));await shot('aviso');
ok(await st(()=>nido.state.save.wallet.seeds)>purse,'y deja unas semillas');await L.clear(p);
await album();ok(await p.locator('.case').count()===48,'el álbum tiene todos los huecos');ok(await p.locator('.case.got').count()===await st(()=>Object.keys(nido.state.save.finds.got).length),'solo se ve lo encontrado');await shot('coleccion');await wide('Colección');
await p.click('.case.got');ok(await p.isVisible('.reveal h2'),'al tocarlo se ve grande: '+await p.textContent('.reveal h2'));await shot('grande');await p.click('#ask-no');await st(()=>document.querySelector('.panel .close')?.click());
// Completar una serie
let tries=0;while(!await st(()=>nido.state.finds.groups.find(g=>g.id==='forest').done)&&tries++<4000)await st(()=>{for(let i=0;i<40&&!nido.state.finds.groups.find(g=>g.id==='forest').done;i++)nido.command('debugFind',{from:'gather'})});
ok(await st(()=>(nido.state.save.home.dwelling?.stock?.tree_indoor??0)>0),'la serie completa da su pieza');
for(let i=0;i<14;i++){if(!await p.isVisible('#moment-ok').catch(()=>false)){await p.waitForTimeout(300);continue}const text=await p.textContent('#overlay');if(/Hallazgo/.test(text)&&!shot.a){shot.a=1;await shot('raro')}if(/Serie/.test(text)&&!shot.b){shot.b=1;await shot('serie')}if(/Nivel/.test(text)&&!shot.c){shot.c=1;ok(await p.locator('#overlay .gifts figure').count()>0,'la subida de nivel enseña lo que trae');await shot('nivel')}await p.click('#moment-ok',{force:true});await p.waitForTimeout(150)}
ok(shot.b===1,'se celebra la serie');await album();await down(await st(()=>document.querySelector('#finds-forest').offsetTop-90));ok(await p.locator('#finds-forest.done').count()===1,'y queda marcada');await shot('completa');await st(()=>nido.openSheet('album'));
// Camino: lo que trae el siguiente nivel
await st(()=>nido.openSheet('path'));ok(await p.locator('.levels .gifts figure').count()>0,'el Camino dice qué trae el siguiente nivel: '+await p.textContent('.levels'));await st(()=>document.querySelector('.levels').scrollIntoView({block:'center'}));await shot('camino');await wide('Camino');
await st(()=>nido.command('updateSettings',{settings:{...nido.state.save.settings,language:'en'}}));await p.waitForTimeout(200);await album().catch(()=>{});await wide('en inglés');ok(!/\b(finds|find|rarity)\.[a-z0-9]/.test(await p.textContent('.panel .body')),'en inglés no falta ningún texto');
console.log(errors,'FALLOS',bad);await b.close();process.exitCode=bad||errors.length?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
