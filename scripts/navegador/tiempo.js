// Uso: node tiempo.js <carpeta de capturas> [ANCHOxALTO]
// Estaciones y tiempo: se ven, riegan el huerto, cierran lo que no es de su época y se eligen en Ajustes. El tiempo no cambia una partida anterior.
const L=require('./lib.js'),fs=require('fs');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const dir=process.argv[2],[W,H]=(process.argv[3]||'390x844').split('x').map(Number);if(dir)fs.mkdirSync(dir,{recursive:true});const {b,p,errors}=await L.open({vp:{width:W,height:H},q:'?debug=1&calidad=0'});let n=0;
const st=(f,a)=>p.evaluate(f,a),shot=async x=>{if(dir){await p.waitForTimeout(700);await p.screenshot({path:`${dir}/${String(n++).padStart(2,'0')}-${x}.png`})}};
const sky=(season,kind,snow=0)=>st(a=>nido.command('debugSky',a),{season,kind,snow,strength:1}),close=()=>st(()=>[...document.querySelectorAll('.panel header .close')].pop()?.click());
const wide=async x=>{const over=await st(()=>{const b=document.querySelector('.panel .body');return b.scrollWidth-b.clientWidth});ok(over<=0,x+': nada se sale por los lados '+over)};
await L.onboard(p,{});await st(()=>nido.travel(400));await p.waitForTimeout(1200);await L.clear(p);
const real=await st(()=>nido.state.sky);ok(real&&['spring','summer','autumn','winter'].includes(real.season)&&Array.isArray(real.next),'hay estación, tiempo y previsión: '+JSON.stringify([real.season,real.kind,real.next.map(x=>x.kind)]));
await p.click('#fab-menu');await p.waitForTimeout(300);ok(await p.isVisible('#open-sky'),'el tiempo se ve en el menú');
const box=await st(()=>{const a=document.querySelector('#open-sky').getBoundingClientRect();return [...document.querySelectorAll('.tag,.side button,.gauges')].filter(e=>{const b=e.getBoundingClientRect();return e.id!=='open-sky'&&b.width&&a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1}).length});ok(box===0,'y no pisa nada '+box);await p.click('#fab-menu');
for(const [season,kind,snow] of [['spring','rain',0],['summer','sunny',0],['autumn','wind',0],['winter','snow',1],['autumn','fog',0],['spring','rainbow',0]]){await sky(season,kind,snow);await p.waitForTimeout(1500);
 ok(await st(()=>nido.state.sky.kind)===kind,'pasa a '+kind);await p.click('#open-sky');await p.waitForSelector('#weather');const text=await p.textContent('#weather');ok(!/\b(sky|season)\./.test(text),'el huerto lo explica: '+text);await wide(kind);await shot(season+'-'+kind);
 const shop=await st(()=>nido.state.life.crops.filter(c=>c.season).map(c=>[c.id,c.season,c.open]));ok(shop.length===4&&shop.every(c=>c[2]===(c[1]===season)),'solo se siembra lo de '+season);await close();await p.waitForTimeout(300)}
// La lluvia riega: tras una hora lloviendo ningún bancal sembrado está seco.
await sky('spring','rain');await st(()=>nido.travel(3600));await p.waitForTimeout(500);await L.clear(p);const beds=await st(()=>nido.state.life.plots.filter(x=>x.crop&&x.stage!=='ripe').map(x=>x.moisture));ok(beds.every(m=>m>0),'la lluvia riega el huerto '+beds.map(m=>Math.round(m)));
// Colección: las cuatro estaciones están, y solo la de ahora se puede encontrar.
await st(()=>nido.openSheet('album'));await p.click('#tile-finds');await p.waitForSelector('#finds-spring',{timeout:4000}).catch(()=>{});
const groups=await st(()=>nido.state.finds.groups.filter(g=>g.season).map(g=>[g.season,g.open]));ok(groups.length===4&&groups.filter(g=>g[1]).length===1&&groups.find(g=>g[1])[0]==='spring','cuatro series de estación, abierta la de ahora');
if(await p.locator('#finds-winter').count()){await st(()=>document.querySelector('#finds-spring').scrollIntoView());await shot('album');await wide('Colección');ok(/invierno/.test(await p.textContent('#finds-winter')),'dice cuándo vuelve la que está cerrada')}else ok(false,'no se ve la serie de invierno en el Álbum');await close();
// Muñeco de nieve
await sky('winter','snow',1);await st(()=>nido.command('debugSnowman',{on:true}));await p.waitForTimeout(1500);ok(await st(()=>nido.state.sky.snowman),'el muñeco de nieve se queda');await shot('muneco');
// Ajustes: hemisferio y una por semana
await st(()=>nido.command('debugSky',{}));const north=await st(()=>nido.state.sky.season);await st(()=>nido.command('updateSettings',{settings:{...nido.state.save.settings,seasons:'south'}}));await p.waitForTimeout(300);const south=await st(()=>nido.state.sky.season),flip={spring:'autumn',autumn:'spring',summer:'winter',winter:'summer'};ok(flip[north]===south,`en el sur es al revés: ${north} / ${south}`);
await st(()=>nido.command('updateSettings',{settings:{...nido.state.save.settings,seasons:'brisk'}}));await p.waitForTimeout(300);ok(await st(()=>nido.state.sky.daysLeft)<=7,'o cambian cada semana');
await st(()=>nido.openSheet('settings'));await p.waitForTimeout(400);ok(/Una por semana/.test(await p.textContent('.panel .body')),'se elige en Ajustes');await wide('Ajustes');await close();
await p.reload();await p.waitForSelector('body[data-ready]');await p.waitForTimeout(800);ok(await st(()=>nido.state.save.settings.seasons)==='brisk','y se guarda');
await st(()=>nido.command('updateSettings',{settings:{...nido.state.save.settings,language:'en'}}));await p.waitForTimeout(300);if(await p.isVisible('#open-sky')){await p.click('#open-sky');await p.waitForSelector('#weather');const en=await p.textContent('.panel .body');ok(!/\b(sky|season|plot|seeds|crop|crops)\.[a-z]/.test(en),'en inglés no falta ningún texto');await wide('en inglés')}
console.log(errors,'FALLOS',bad);await b.close();process.exitCode=bad||errors.length?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
