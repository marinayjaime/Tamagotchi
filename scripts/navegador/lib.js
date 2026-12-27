const {chromium,devices}=require('playwright');
module.exports.open=async(opt={})=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const c=await b.newContext({viewport:opt.vp||{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:opt.sw?'allow':'block',timezoneId:'Europe/Madrid',locale:'es-ES',reducedMotion:opt.rm?'reduce':'no-preference',userAgent:devices['iPhone 14'].userAgent});
 const p=await c.newPage();const errors=[];
 p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|GL Driver|404/.test(m.text())){errors.push(m.text());console.log(m.type(),m.text().slice(0,300))}});p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.stack.slice(0,500))});
 if(opt.init)await c.addInitScript(opt.init);
 await p.goto('http://localhost:8123/Web/'+(opt.q??'?debug=1'));
 await p.waitForSelector('body[data-ready]',{timeout:90000});
 // Sin dibujar la escena, las comprobaciones de lógica van mucho más deprisa (aquí no hay GPU).
 if(opt.quick)await p.evaluate(()=>Object.defineProperty(nido.stage,'covered',{get:()=>true,set(){}}));
 return {b,c,p,errors};
};
module.exports.onboard=async(p,{biome=0,lineage='brumal',name='Miga',shot=async()=>{}}={})=>{
 await p.waitForTimeout(500);await shot('cover');await p.click('#cover-start');
 for(let i=0;i<3;i++){await p.waitForTimeout(900);await shot('tale'+i);await p.click('#intro-next')}
 await p.waitForSelector('.slides');for(let i=0;i<biome;i++){await p.click('#biome-next');await p.waitForTimeout(700)}await p.waitForTimeout(500);await shot('biome');await p.click('#intro-next');
 await p.waitForSelector('#lineage-'+lineage);await p.click('#lineage-'+lineage);await p.waitForSelector('.cast img[src]:not([hidden])',{timeout:20000}).catch(()=>console.log('sin retratos'));await p.waitForTimeout(1000);await shot('lineage');await p.click('#intro-next');
 await p.fill('#pet-name',name);await p.waitForTimeout(500);await shot('names');await p.click('#intro-next');await p.waitForTimeout(500);await shot('review');await p.click('#intro-next');
 await p.waitForTimeout(900);await shot('creation');await p.click('#intro-next');await p.waitForTimeout(300);await p.click('#intro-next');await p.waitForSelector('#warm');
};
module.exports.clear=async p=>{for(let i=0;i<12;i++){await p.waitForTimeout(250);if(!await p.isVisible('#moment-ok'))break;await p.click('#moment-ok')}};
module.exports.noon=async(p,h=13)=>{await p.evaluate(h=>{const n=new Date(nido.state.now+3600e3);const m=n.getUTCHours()*60+n.getUTCMinutes();nido.travel(((h*60-m+1440)%1440)*60)},h);await p.waitForTimeout(1500);await module.exports.clear(p)};
