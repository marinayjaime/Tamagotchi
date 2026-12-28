// Uso: node decorar.js <carpeta> [ANCHOxALTO] [muebles|pintar|paredes]
// Decora con el dedo: pone lo guardado, prueba antes de comprar, arrastra, gira, guarda, vende, pinta por habitaciones, levanta paredes, deshace y guarda la casa.
const L=require('./lib.js'),fs=require('fs');
(async()=>{const [,,out,size='390x844',part='']=process.argv,[width,height]=size.split('x').map(Number);fs.mkdirSync(out,{recursive:true});const {b,p,errors}=await L.open({vp:{width,height},quick:true,q:'?debug=1&calidad=2'});
let n=0,bad=0;const shot=async name=>{await L.settle(p,4,true);await p.screenshot({path:`${out}/${String(n++).padStart(2,'0')}-${name}.png`})},ok=(text,yes,more='')=>{if(!yes)bad++;console.log(yes?'bien ':'FALLO',text,more)};
await L.onboard(p,{biome:Number(process.env.HOGAR||0)});await p.evaluate(()=>nido.travel(400));await p.waitForTimeout(1500);await L.clear(p);await L.noon(p,13);await L.clear(p);
await p.evaluate(()=>nido.command('debugGrantSeeds',{amount:900}));
const read=f=>p.evaluate(f),wait=async ms=>{await p.waitForTimeout(Math.min(ms,120));if(ms>=300)await L.settle(p,ms>=700?34:8)},plan=()=>read(()=>nido.decor.plan),home=()=>read(()=>nido.state.home);
/** Punto de la pantalla de un sitio de la casa. */
const at=(x,y,z)=>p.evaluate(([x,y,z])=>{const s=nido.stage,v=s.camera.position.clone().set(x,y,z).project(s.camera);return[(v.x*.5+.5)*s.size.width,(-v.y*.5+.5)*s.size.height]},[x,y,z]);
const spot=id=>p.evaluate(id=>{const h=nido.stage.house,i=nido.decor.plan.items.find(i=>i.id===id),q=h.spot(i),b=h.piece(i.kind).box;return[q.x,q.y+(b.min.y+b.max.y)/2,q.z]},id);
const drag=async(a,b,steps=10)=>{await p.mouse.move(...a);await p.mouse.down();for(let i=1;i<=steps;i++){await p.mouse.move(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps);await p.waitForTimeout(8)}await p.mouse.up();await wait(200)};
await p.click('#open-home');await wait(500);await shot('casa');await p.click('#tile-house');await wait(900);await shot('niveles');await p.evaluate(()=>{const q=document.querySelector('#sheet .body');q.scrollTop=q.scrollHeight});await wait(500);await shot('estancias');
await p.click('#sheet [aria-label="Volver"]').catch(()=>{});await wait(300);await p.click('#decorate');await wait(1800);await shot('entrar');ok('se abre el editor',await read(()=>nido.decor.on));
const vis=q=>p.isVisible(q),text=q=>p.textContent(q),held=()=>read(()=>nido.decor.held),find=async id=>(await plan()).items.find(i=>i.id===id);
ok('al entrar solo hay tres caminos',await p.locator('#decor .dpanel button').count()===3&&!(await vis('#decor-save')));
{const box=await p.locator('#decor .dpanel').boundingBox();ok('el panel deja libre la casa',height<500||box.height<height*.3,Math.round(box.height)+' de '+height)}
if(!part||part==='muebles'){
// Poner algo de lo guardado
const before=(await plan()).items.length;await p.click('#decor-add');await wait(900);await shot('catalogo');await p.click('#cat-mine');await wait(700);await shot('guardado');await p.click('#thing-plant_bloom');await wait(900);ok('pone gratis una maceta guardada',(await plan()).items.length===before+1&&!(await vis('#decor-buy')));await shot('maceta');
// Vender desde el catálogo pide permiso
const id=await held(),was=await find(id);await p.click('#decor-drop');await wait(700);
// Arrastrar sin tocar antes
await drag(await at(...await spot(id)),(q=>[q[0]+40,q[1]+34])(await at(...await spot(id))));ok('se arrastra sin elegirla antes',JSON.stringify(await find(id))!==JSON.stringify(was)&&await held()===id);await shot('arrastrada');
// Encima de otra cosa: se queda en el hueco de al lado, nunca dentro
{const bath=(await plan()).items.find(i=>i.kind==='tub_sunflower');await drag(await at(...await spot(id)),await at(...await spot(bath.id)));ok('encima de la bañera no se queda',await read(()=>!nido.decor.report.problems.some(q=>['overlap','wall','outside'].includes(q.code))))}
// Soltarla en el panel la guarda
{const a=await at(...await spot(id));await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(a[0]+12,a[1]+12);await wait(150);const q=await p.locator('#decor .dpanel').boundingBox();ok('al llevarla aparece dónde guardarla',await vis('.dbin'));for(let i=1;i<=6;i++){await p.mouse.move(a[0]+(q.x+q.width/2-a[0])*i/6,a[1]+(q.y+q.height/2-a[1])*i/6);await wait(40)}await shot('guardar');await p.mouse.up();await wait(500);ok('se guarda soltándola abajo',!(await find(id))&&await read(()=>nido.decor.mode)==='home')}
await p.click('#decor-undo');await wait(300);ok('deshacer la devuelve',!!(await find(id)));
// Probar antes de comprar
await p.click('#decor-add');await p.click('#cat-living');await wait(900);await shot('salon');const seeds=await read(()=>nido.state.save.wallet.seeds),money=()=>read(()=>nido.state.save.wallet.seeds),tables=async()=>(await plan()).items.filter(i=>i.kind==='coffee_table').length;
await p.click('#thing-coffee_table');await wait(900);ok('se prueba en casa sin pagar',await money()===seeds&&await tables()===1&&await vis('#decor-buy'));await shot('probar');
{const from=await at(...await spot(await held()));await drag(from,[from[0]-30,from[1]+30]);ok('a prueba también se mueve',await tables()===1&&await vis('#decor-buy'))}
await p.click('#decor-no');await wait(400);ok('si no gusta, vuelve al catálogo y no queda nada',await money()===seeds&&await tables()===0&&await vis('#cat-back'));
await p.click('#thing-coffee_table');await wait(500);await p.click('#decor-buy');await wait(500);ok('comprarla cuesta lo que dice',await money()===seeds-55&&await tables()===1&&!(await vis('#decor-buy')));
{const t=(await find(await held())).turn;await p.click('#decor-turn');await wait(400);ok('gira',(await find(await held())).turn!==t)}
await p.click('#decor-store');await wait(400);ok('se guarda con el botón',await tables()===0);
await p.click('#decor-add');await p.click('#cat-mine');await wait(300);
if(await vis('#decor-selling')){await p.click('#decor-selling');await p.click('#sell-coffee_table');await wait(300);ok('vender pide permiso',await vis('#ask-yes'));await p.click('#ask-yes');await wait(400);ok('y paga',await money()>seeds-55);await p.click('#decor-selling').catch(()=>{})}else ok('se puede vender',false);
await p.click('#cat-back');await p.click('#cat-play');await wait(300);if(await vis('#decor-later')){await p.click('#decor-later');await wait(500);const s=await money();await p.locator('.dcard.locked').first().click();ok('lo de más nivel solo se mira',await money()===s&&await vis('#cat-back'),await text('#toast'))}
await p.click('#shop-close');await wait(300);
}
if(!part||part==='pintar'){
// Suelos y papel
await p.click('#decor-paint');await wait(900);await p.mouse.click(...await at(-1.2,0,-3.4));await wait(900);await shot('habitacion');const f0=(await plan()).floor;await p.click('#cover-tiles');await wait(500);const f1=(await plan()).floor;ok('cambia el suelo de la habitación tocada',f0!==f1&&[...f1].filter((c,i)=>c!==f0[i]).length>8);await shot('suelo');
await p.click('#decor-paper');await wait(700);const q0=(await plan()).paper;await p.click('#cover-bath');await wait(500);ok('cambia el papel',(await plan()).paper!==q0);await shot('papel');
await p.click('#decor-floor');await p.click('#brush-tile');await p.click('#cover-checks');const f2=(await plan()).floor;await p.mouse.click(...await at(-1.2,0,-3.4));await wait(300);ok('también baldosa a baldosa',[...(await plan()).floor].filter((c,i)=>c!==f2[i]).length===1);await p.click('#decor-done');await wait(900);
}
if(!part||part==='paredes'){
// Paredes
await p.click('#decor-walls');await wait(1500);await shot('paredes');const walls=()=>read(()=>(nido.decor.plan.across+nido.decor.plan.along).replace(/[.d]/g,'').length),doors=()=>read(()=>(nido.decor.plan.across+nido.decor.plan.along).replace(/[^d]/g,'').length),c0=await walls(),d0=await doors();
await drag(await at(-.9,0,1.1),await at(.9,0,-1.2));const c1=await walls();ok('de esquina a esquina sale una habitación con puerta',c1>c0+2&&await doors()===d0+1,`${c0} → ${c1}`);await wait(400);await shot('cuarto');ok('dice lo que cuesta',Number(await text('#wall-cost'))===(c1-c0)*6,await text('#wall-cost'));
await p.click('#decor-undo');await wait(300);ok('deshace',await walls()===c0);await p.click('#decor-redo');await wait(300);ok('rehace',await walls()===c1);await p.click('#decor-undo');await wait(300);
await p.click('#tool-wall');await drag(await at(-.3,0,-1.2),await at(-.3,0,.6));const c2=await walls();ok('levanta una pared',c2>c0,`${c0} → ${c2}`);await p.click('#tool-door');await p.mouse.click(...await at(-.3,0,-.3));await wait(300);ok('abre una puerta',await walls()===c2-1);await p.click('#tool-erase');await p.mouse.click(...await at(-.3,0,.3));await wait(300);ok('quita un tramo',await walls()===c2-2);await shot('pared');
await p.click('#decor-done');await wait(1500);
}
if(!part||part==='pintar'){
// Quitar algo imprescindible avisa, ofrece arreglarlo y no deja guardar
const toilet=(await plan()).items.find(i=>i.kind==='toilet');await p.mouse.click(...await at(...await spot(toilet.id)));await wait(900);ok('un toque elige el mueble',await held()===toilet.id);await shot('elegido');await p.click('#decor-store');await wait(700);ok('avisa de lo que falta',await vis('#decor-wrong'),await text('.dstat'));await shot('falta');await p.click('#decor-save');await wait(200);ok('así no se guarda',await read(()=>nido.decor.on));
await p.click('#decor-fix');await wait(500);ok('lleva a donde está lo que falta',await vis('#thing-toilet'));await p.click('#thing-toilet');await wait(500);ok('vuelve sin pagar y sin avisos',!(await vis('#decor-buy'))&&!(await read(()=>nido.decor.report.problems.some(q=>q.code==='missing'))));if(await vis('#decor-drop'))await p.click('#decor-drop');await wait(700);if(await vis('#decor-wrong')){console.log('aviso',await text('.dstat'));await p.click('#decor-undo');await wait(300);await p.click('#decor-undo');await wait(300)}
}
const last=JSON.stringify((await plan()).items.length);await p.click('#decor-save');await wait(1800);ok('se guarda',!(await read(()=>nido.decor.on))&&String((await home()).plan.items.length)===last);await L.clear(p);await shot('hecho');
console.log(errors,bad?'FALLOS '+bad:'FALLOS 0');await b.close();process.exit(bad||errors.length?1:0)})().catch(e=>{console.log('ROTO',e.message.slice(0,900));process.exit(1)});
