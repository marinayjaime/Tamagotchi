// Uso: node medida.js <carpeta> [ANCHOxALTO]
// «Cómo va en este móvil»: mide cada sitio, marca sonidos, sobrevive a recargar, y la calidad baja, sube y reconoce el límite de 30 del ahorro de batería.
const L=require('./lib.js'),fs=require('fs');
(async()=>{const [,,out='medida',size='390x844']=process.argv,[width,height]=size.split('x').map(Number);fs.mkdirSync(out,{recursive:true});const {b,p,errors}=await L.open({vp:{width,height},quick:true,q:'?debug=1'});let bad=0;const ok=(yes,text)=>{if(!yes)bad++;console.log(yes?'bien ':'FALLA',text)},st=(f,a)=>p.evaluate(f,a);
await L.onboard(p);await L.clear(p);
/** Simula `n` segundos a tantas imágenes por segundo sin dibujar nada. */
const run=(n,fps)=>st(([n,fps])=>{const s=nido.stage;s.locked=false;let t=(s.drawn||performance.now());for(let i=0;i<n*fps;i++)s.measure(t+=1000/fps*(fps===34?(i%2?1.45:.55):1));return s.quality},[n,fps]);
await st(()=>{const s=nido.stage;s.setQuality(0);s.slow=0});ok(await run(6,60)===0,'a 60 no baja la calidad');ok(await run(9,34)>0,'si va lento, baja');ok(await run(5,34)===2,'y llega a la más ligera');ok(await run(75,60)<2,'si sobra, vuelve a subir');
await st(()=>{const s=nido.stage;s.setQuality(0);s.slow=0;s.capped=false;s.patience=30;s.raised=null});ok(await run(16,30)===0&&await st(()=>nido.stage.capped),'con el límite de 30 del ahorro de batería recupera la nitidez');ok(await run(12,30)===0,'y ya no la baja');
await st(()=>{const s=nido.stage;s.locked=true});
await p.click('#open-settings').catch(async()=>{await st(()=>nido.openSheet('settings'))});await p.waitForTimeout(400);await p.click('#open-meter');await p.waitForTimeout(500);ok(await p.isVisible('#meter-home .verdict'),'enseña cómo va la casa: '+await p.textContent('#meter-home'));ok(!(await p.isVisible('#meter-beach .verdict')),'lo no visitado sale sin probar');
await p.screenshot({path:out+'/informe.png'});await p.click('#ear-dig');await p.click('#ear-bad-dig');await p.waitForTimeout(200);ok(await p.getAttribute('#ear-bad-dig','aria-pressed')==='true','marca un sonido');await p.screenshot({path:out+'/sonidos.png'});
const text=await st(()=>nido.meter.text);ok(/home: \d+ fps/.test(text)&&/suenan mal: dig/.test(text),'informe\n'+text);
await st(()=>nido.meter.store());await p.reload({waitUntil:'load'});await p.waitForTimeout(800);ok(/suenan mal: dig/.test(await st(()=>nido.meter.text)),'sobrevive a recargar');ok(!(await st(()=>Object.keys(localStorage).some(k=>k.startsWith('nido:')&&k.includes('medida')))),'no entra en la copia de la partida');
console.log(errors,'FALLOS '+bad);await b.close();process.exit(bad||errors.length?1:0)})().catch(e=>{console.log('ROTO',e.message.slice(0,600));process.exit(1)});
