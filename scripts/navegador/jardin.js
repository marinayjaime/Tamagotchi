// Uso: node jardin.js [carpeta de capturas]
// Jardín de colores: se juega arrastrando, como con el dedo, y también solo con teclado
const L=require('./lib.js');let bad=0;const ok=(c,m)=>{console.log((c?'  bien  ':'  FALLA ')+m);if(!c)bad++};
(async()=>{const dir=process.argv[2],{b,p,errors}=await L.open({quick:true});const st=(f,a)=>p.evaluate(f,a),shot=async n=>{if(dir)await p.screenshot({path:dir+'/'+n+'.png'})};
await L.onboard(p,{});await st(()=>nido.travel(400));await p.waitForTimeout(1500);await L.clear(p);
const care=()=>st(()=>{for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:90})}),awake=async()=>{for(let i=0;i<14&&await st(()=>nido.state.save.pet.sleep.isAsleep);i++)await st(()=>nido.travel(3600));await care();await p.waitForTimeout(400);await L.clear(p)};
const list=async()=>{await p.click('#dock-play');await p.click('#do-game');await p.waitForTimeout(350)};
await st(()=>nido.travel(8*3600));await awake();
if(await st(()=>nido.state.save.pet.stage)==='baby'){await list();ok(await p.isDisabled('#game-jardin_colores'),'bloqueado de bebé: '+await p.textContent('#game-jardin_colores small'));await p.click('#sheet-close')}
for(let i=0;i<20&&['newborn','baby'].includes(await st(()=>nido.state.save.pet.stage));i++){await st(()=>nido.travel(6*3600));await awake()}
await list();await shot('lista');await p.click('#game-jardin_colores');await p.waitForTimeout(300);ok(!await p.isVisible('.plants'),'el tablero no asoma antes de empezar');await shot('inicio');await p.click('#game-main');await p.waitForTimeout(500);
const view=()=>st(()=>({plants:[...document.querySelectorAll('.plant:not(.gone)')].sort((a,b)=>a.dataset.cell-b.dataset.cell).map(n=>n.dataset.plant),picked:document.querySelectorAll('.plant[aria-pressed=true]').length,moves:+document.querySelector('.game header').textContent.match(/Movimientos: (\d+)/)[1],orders:[...document.querySelectorAll('.order')].map(n=>n.getAttribute('aria-label'))}));
const C=6,R=7,near=i=>{const o=[];for(let y=-1;y<2;y++)for(let x=-1;x<2;x++){const c=i%C+x,r=(i/C|0)+y;if((x||y)&&c>=0&&c<C&&r>=0&&r<R)o.push(r*C+c)}return o};
const find=(g,max)=>{let best=[];for(let s=0;s<C*R;s++){if(g[s]==='seed')continue;const w=[s];for(;;){const n=near(w[w.length-1]).find(j=>!w.includes(j)&&(g[j]===g[s]||g[j]==='seed'));if(n===undefined||w.length>=max)break;w.push(n)}if(w.length>best.length)best=w}return best};
const at=async i=>{const g=await p.locator('.plants').boundingBox(),s=g.width/C;return[g.x+(i%C+.5)*s,g.y+((i/C|0)+.5)*s]};
const drag=async(w,up=true)=>{await p.mouse.move(...await at(w[0]));await p.mouse.down();for(const i of w.slice(1))await p.mouse.move(...await at(i),{steps:4});if(up){await p.mouse.up();await p.waitForTimeout(480)}};
let v=await view();ok(v.plants.length===42&&v.moves===18&&v.orders.length===3,'tablero, 18 movimientos y encargos: '+v.orders.join(' · '));await shot('tablero');
let w=find(v.plants,4);await drag(w,false);await shot('cadena');ok((await view()).picked===w.length,'arrastrar encadena '+w.length);
await p.mouse.move(...await at(w[w.length-2]),{steps:4});ok((await view()).picked===w.length-1,'volver atrás deshace el último');
for(let i=w.length-3;i>=0;i--)await p.mouse.move(...await at(w[i]),{steps:4});await p.mouse.up();await p.waitForTimeout(200);v=await view();ok(v.moves===18&&v.picked===0,'una sola planta no gasta movimiento');
await drag(find(v.plants,5));v=await view();ok(v.moves===17&&v.plants.length===42,'recoger gasta uno y el tablero se rellena');
w=find(v.plants,3);for(const i of [...w,w[2]]){await p.focus(`.plant[data-cell="${i}"]:not(.gone)`);await p.keyboard.press('Enter')}await p.waitForTimeout(480);v=await view();ok(v.moves===16,'con teclado también se recoge');
let seeds=0;for(let i=0;i<18&&!await p.isVisible('#game-main');i++){v=await view();if(v.plants.includes('seed')&&!seeds++)await shot('semilla');await drag(find(v.plants,9))}
ok(seeds>0,'una cadena larga deja semilla');await p.waitForSelector('#game-main',{timeout:5000});await p.waitForTimeout(300);await shot('final');console.log('    ',await p.textContent('.game .moment'));
const best=await st(()=>nido.state.save.miniGames.jardin_colores?.bestScore);ok(best>50,'récord '+best);await p.click('#game-main');await p.waitForTimeout(400);await L.clear(p);
await list();ok((await p.textContent('#game-jardin_colores')).includes(String(best)),'el récord sale en la lista');await p.click('#game-jardin_colores');await p.click('#game-main');await p.waitForTimeout(300);await p.click('#game-close');await p.waitForTimeout(300);
ok(!await p.isVisible('.game')&&await st(()=>nido.state.save.miniGames.jardin_colores.plays)===1,'salir a medias no cuenta partida');
console.log(errors,'FALLOS',bad);await b.close();process.exitCode=bad?1:0})().catch(e=>{console.log('ROTO',e.message.slice(0,500));process.exit(1)});
