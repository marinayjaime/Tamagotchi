const {chromium,devices}=require('playwright');
module.exports.open=async(opt={})=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const c=await b.newContext({viewport:opt.vp||{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:opt.dpr||1,serviceWorkers:opt.sw?'allow':'block',timezoneId:'Europe/Madrid',locale:'es-ES',reducedMotion:opt.rm?'reduce':'no-preference',userAgent:devices['iPhone 14'].userAgent});
 const p=await c.newPage();const errors=[];
 p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|GL Driver|404/.test(m.text())){errors.push(m.text());console.log(m.type(),m.text().slice(0,300))}});p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.stack.slice(0,500))});
 if(opt.init)await c.addInitScript(opt.init);
 // Pasar mucho tiempo sin que muera por desatención: cada seis horas se le cubre todo.
 await c.addInitScript(()=>{window.vive=seconds=>{for(let left=seconds;left>0;left-=6*3600){nido.travel(Math.min(left,6*3600));for(const need of Object.keys(nido.state.save.pet?.needs||{}))nido.command('debugSetNeed',{need,value:90})}}});
 await p.goto('http://localhost:'+(process.env.PUERTO||8123)+'/Web/'+(opt.q??'?debug=1'));
 await Promise.race([p.waitForSelector('body[data-ready]',{timeout:90000}),p.waitForEvent('console',{timeout:90000,predicate:m=>m.type()==='error'&&/badContent|badRequest/.test(m.text())}).then(m=>{throw new Error('no arranca: '+m.text().slice(0,300))},()=>new Promise(()=>{}))]);
 // Sin dibujar la escena, las comprobaciones de lógica van mucho más deprisa (aquí no hay GPU).
 if(opt.quick){await module.exports.quick(p);const reload=p.reload.bind(p);p.reload=async o=>{await reload(o);await p.waitForSelector('body[data-ready]',{timeout:60000});await module.exports.quick(p)}}
 // Los botones de cuidar y los de sitios viven en dos cajones: quien los pulse abre antes el suyo, como haría una persona.
 const click=p.click.bind(p),open_=n=>p.evaluate(n=>document.body.classList.contains('drawer-'+n),n);p.click=async(q,o)=>{const name=/^#dock-/.test(q)?'care':/^#(open-(path|home|village|out|album|settings|sky|doing)|menu-step)$/.test(q)?'menu':null;
  if(name&&!await open_(name)){await click('#fab-'+name,{timeout:12000});await p.waitForTimeout(60)}
  if(q==='#guide-go'&&(await open_('care')||await open_('menu'))){await p.mouse.click(195,130);await p.waitForTimeout(60)}
  return click(q,{timeout:12000,...o})};
 return {b,c,p,errors};
};
module.exports.quick=p=>p.evaluate(()=>{Object.defineProperty(nido.stage,'covered',{configurable:true,get:()=>true,set(){}})});
module.exports.onboard=async(p,{biome=0,lineage='brumal',name='Miga',shot=null}={})=>{
 // En modo rápido y sin fotos, el relato en 3D no se dibuja: es casi todo lo que tarda.
 const calm=!shot&&await p.evaluate(()=>{const s=window.nido?.stage;if(!s?.covered)return false;s.drawer=s.renderer.render;s.renderer.render=()=>{};return true});shot??=async()=>{};
 await p.waitForTimeout(500);await shot('cover');await p.click('#cover-start');
 for(let i=0;i<3;i++){await p.waitForTimeout(900);await shot('tale'+i);await p.click('#intro-next')}
 await p.waitForSelector('.slides');for(let i=0;i<biome;i++){await p.click('#biome-next');await p.waitForTimeout(700)}await p.waitForTimeout(500);await shot('biome');await p.click('#intro-next');
 await p.waitForSelector('#lineage-'+lineage);await p.click('#lineage-'+lineage);await p.waitForSelector('.cast[data-ready]',{timeout:40000}).catch(()=>console.log('sin crías'));await p.waitForTimeout(1000);await shot('lineage');await p.click('#intro-next');
 await p.fill('#pet-name',name);await p.waitForTimeout(500);await shot('names');await p.click('#intro-next');await p.waitForTimeout(500);await shot('review');await p.click('#intro-next');
 await p.waitForTimeout(900);await shot('creation');await p.click('#intro-next');await p.waitForTimeout(300);await p.click('#intro-next');await p.waitForSelector('#warm');
 if(calm)await p.evaluate(()=>{nido.stage.renderer.render=nido.stage.drawer});
};
// Las tarjetas esperan a que termine la animación: se espera también aquí.
module.exports.clear=async p=>{await p.waitForFunction(()=>!window.nido?.waiting,null,{timeout:45000}).catch(()=>console.log('sigue esperando'));for(let i=0;i<12;i++){await p.waitForTimeout(250);if(!await p.isVisible('#moment-ok'))break;await p.click('#moment-ok')}};
module.exports.noon=async(p,h=13)=>{await p.evaluate(h=>{const n=new Date(nido.state.now+3600e3);const m=n.getUTCHours()*60+n.getUTCMinutes();nido.travel(((h*60-m+1440)%1440)*60);const low=nido.state.save.pet?.needs;if(low&&nido.state.debug)for(const need of Object.keys(low))if(low[need]<60)nido.command('debugSetNeed',{need,value:need==='health'?100:60})},h);await p.waitForTimeout(1500);await module.exports.clear(p)};

// `noon` también la cuida: ahora puede morir y las pruebas viajan muchas horas.
// Las pruebas no deben depender de la hora a la que se lancen: recién nacida no puede jugar.
module.exports.baby=async p=>{for(let i=0;i<8&&await p.evaluate(()=>nido.state.save.pet.stage)==='newborn';i++)await p.evaluate(()=>{nido.travel(3*3600);for(const need of Object.keys(nido.state.save.pet.needs))nido.command('debugSetNeed',{need,value:90})});await module.exports.clear(p)};
/** En modo rápido la escena no se dibuja: avanza `n` pasos de 50 ms y, si se pide, dibuja uno para la foto. */
module.exports.settle=(p,n=30,draw=false)=>p.evaluate(([n,draw])=>{const s=nido.stage,r=s.renderer,o=r.render,hide=v=>Object.defineProperty(s,'covered',{configurable:true,get:()=>v,set(){}});let t=s.last||performance.now();hide(false);r.render=function(a,b){if(a!==s.scene)o.call(r,a,b)};for(let i=0;i<n;i++)s.tick(t+=50);r.render=o;if(draw)s.tick(t+=50);hide(true)},[n,draw]);
