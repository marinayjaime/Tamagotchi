// Auditoría de maquetación: solapes, salidas de pantalla, texto cortado y botones pequeños en cada estado y tamaño
const L=require('./lib.js');
const audit=(p)=>p.evaluate(()=>{const out=[],W=innerWidth,H=innerHeight,vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!='hidden'&&s.opacity!='0'&&e.checkVisibility()};
 const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+e.className)+' "'+(e.textContent||'').trim().slice(0,22)+'"';
 const scrolled=e=>e.closest('.body,.scroll,.slides,ul');
 const clip=e=>{const s=scrolled(e);return s?s.getBoundingClientRect():{left:0,top:0,right:W,bottom:H}};
 const controls=[...document.querySelectorAll('button,input,select')].filter(e=>vis(e)&&!e.closest('#sheet')===!document.querySelector('#sheet:not([hidden])')&&!e.closest('[inert]'));
 for(const e of controls){const r=e.getBoundingClientRect(),c=clip(e);if(r.left<-1||r.right>W+1)out.push('fuera X '+name(e)+' '+Math.round(r.left)+'-'+Math.round(r.right));if(!scrolled(e)&&(r.top<-1||r.bottom>H+1))out.push('fuera Y '+name(e));
  const hit=e.type=='checkbox'?e.closest('label').getBoundingClientRect():r;if(hit.width<44||hit.height<43.5)out.push('pequeño '+name(e)+' '+Math.round(hit.width)+'x'+Math.round(hit.height));
  const cx=r.left+r.width/2,cy=r.top+r.height/2;if(cx>c.left&&cx<c.right&&cy>c.top+2&&cy<c.bottom-2&&!e.closest('.tray')?.hidden){const top=document.elementFromPoint(cx,cy);if(top&&!e.contains(top)&&!top.contains(e))out.push('tapado '+name(e)+' por '+name(top))}}
 for(const e of document.querySelectorAll('button,h1,h2,h3,p,span,b,small,div.sign')){if(!vis(e))continue;const s=getComputedStyle(e);if(e.scrollWidth>e.clientWidth+1&&s.display!='inline'&&e.clientWidth)s.textOverflow!='ellipsis'&&out.push('desborda '+name(e)+' '+e.scrollWidth+'>'+e.clientWidth);}
 for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){const a=controls[i],b=controls[j];if(a.contains(b)||b.contains(a)||scrolled(a)!==scrolled(b))continue;const r=a.getBoundingClientRect(),q=b.getBoundingClientRect(),x=Math.min(r.right,q.right)-Math.max(r.left,q.left),y=Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top);if(x>1&&y>1&&!a.closest('.cast'))out.push('solapa '+name(a)+' / '+name(b)+' '+Math.round(x)+'x'+Math.round(y))}
 const box=q=>{const e=document.querySelector(q);return e&&vis(e)?e.getBoundingClientRect():null};const pairs=document.querySelector('.moment')?[]:[['#bubble','#hud .tag'],['#bubble','#hud .group'],['#bubble','#dock'],['.tray','#hud'],['.moment>div','#hud .tag'],['#egg','#hud .tag'],['#hud .tag','#hud .group'],['.sign','.page']];
 for(const [a,b] of pairs){const r=box(a),q=box(b);if(r&&q&&Math.min(r.right,q.right)-Math.max(r.left,q.left)>1&&Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>1)out.push('solapa '+a+' / '+b)}
 const m=box('.moment>div')||box('#bubble');if(m&&(m.top<0||m.bottom>H+1||m.left<0||m.right>W+1))out.push('panel fuera');
 if(document.documentElement.scrollWidth>W)out.push('scroll horizontal');return [...new Set(out)]});
(async()=>{let total=0;const sizes=process.argv[2]?[process.argv[2].split('x').map(Number)]:[[320,568],[375,667],[390,844],[402,874],[440,956],[844,390],[820,1180]];
for(const [w,hh] of sizes){const {b,p,errors}=await L.open({vp:{width:w,height:hh}});const check=async n=>{const r=await audit(p);total+=r.length;for(const x of r)console.log(`${w}x${hh} ${n}: ${x}`);if(process.argv[3])await p.screenshot({path:process.argv[3]+'/'+w+'-'+n+'.png'})};
 await L.onboard(p,{shot:check,name:'Maximiliana Bruma Azul ñ'.slice(0,24)});await p.waitForTimeout(1200);await check('egg');
 await p.evaluate(()=>nido.travel(400));await p.waitForTimeout(3000);await check('hatch');await L.clear(p);await L.noon(p);if(await p.evaluate(()=>nido.state.save.pet.sleep.isAsleep))await p.click('#dock-sleep');await p.waitForTimeout(5000);await check('home');
 for(const x of ['care','play']){await p.click('#dock-'+x);await p.waitForTimeout(350);await check(x);await p.click('#dock-'+x)}
 for(const lang of ['es','en']){await p.evaluate(l=>nido.command('updateSettings',{settings:{...nido.state.save.settings,language:l}}),lang);await check('home-'+lang);await p.click('#dock-care');await check('care-'+lang);await p.click('#dock-care');
  for(const n of ['food','needs','journal','settings']){await p.click(n=='food'?'#dock-food':'#open-'+n);await p.waitForTimeout(400);await check(n+'-'+lang);await p.evaluate(()=>{const b=document.querySelector('#sheet .body');b.scrollTop=b.scrollHeight});await check(n+'-fin-'+lang);await p.click('#sheet-close')}}
 await p.evaluate(()=>nido.speak({text:'He guardado una hoja muy bonita y una piedra redonda que encontré junto al estanque. ¿Quieres que te cuente dónde la encontré o prefieres que juguemos un rato?',mood:'happy',choices:[{id:'story',label:'Que comparta su aventura'},{id:'x',label:'Que explore un poco más'},{id:'quiet',label:'Un rato tranquilo'}],suggestion:'water'}));await p.waitForTimeout(500);await check('bubble');
 await p.click('#go-place');await p.waitForTimeout(4000);await check('garden');
 await p.click('#dock-play');await p.click('#do-game');await p.waitForTimeout(400);await check('game');await p.click('#game-main');await p.waitForTimeout(500);await p.click('#game-close');
 await p.click('#open-settings');await p.evaluate(()=>document.querySelector('#open-gallery').scrollIntoView());await p.click('#open-gallery');await p.waitForTimeout(2500);await check('gallery');
 console.log(`${w}x${hh} listo, errores JS: ${errors.length}`);await b.close()}
console.log('TOTAL',total)})();
