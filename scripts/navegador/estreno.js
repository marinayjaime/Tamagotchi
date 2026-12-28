// Uso: node estreno.js — la partida anterior a esta versión se retira una sola vez, con todas sus copias; la nueva se queda.
const L=require('./lib.js');(async()=>{const {b,p,errors}=await L.open({q:'',sw:true});let bad=0;const ok=(yes,what)=>{if(!yes){bad++;console.log('FALLO',what)}else console.log('bien ',what)};
const load=async()=>{await p.reload();await p.waitForSelector('body[data-ready]',{timeout:60000});await p.waitForTimeout(1500)};
const stores=()=>p.evaluate(async()=>{const near=Object.keys(localStorage).filter(k=>k.startsWith('nido:p:')&&/"pet"\s*:\s*\{/.test(localStorage.getItem(k))).length;
 const db=await new Promise((y,n)=>{const r=indexedDB.open('nido',1);r.onsuccess=()=>y(r.result);r.onerror=n});const all=await new Promise(y=>{const r=db.transaction('partidas').objectStore('partidas').getAll();r.onsuccess=()=>y(r.result)});db.close();
 const deep=all.filter(r=>JSON.stringify(r.slots||{}).includes('\\"pet\\":{')).length;const hit=await (await caches.open('nido-partida')).match(new URL('partida-p.json',location.href).href);return {near,deep,third:!!hit}});
await L.onboard(p,{name:'Vieja'});await p.waitForTimeout(2500);const before=await stores();ok(before.near&&before.deep&&before.third,'la partida vieja está en las tres copias '+JSON.stringify(before));
await load();ok(await p.isVisible('#warm'),'con la marca puesta, recargar no borra nada');
// Con la app cerrada se la hace de ayer en las tres copias, como la que hay en el móvil.
const origin='http://localhost:'+(process.env.PUERTO||8123);await p.goto(origin+'/Web/data/biomes.json');
await p.evaluate(async()=>{const day=Date.UTC(2026,11,27)/1000,age=text=>text.replace(/"createdAt":[\d.]+/g,'"createdAt":'+day),old=r=>({...r,slots:Object.fromEntries(Object.entries(r.slots).map(([k,v])=>[k,age(v)]))});
 for(const k of Object.keys(localStorage))if(k.startsWith('nido:p:'))localStorage.setItem(k,age(localStorage.getItem(k)));
 const db=await new Promise(y=>{const r=indexedDB.open('nido',1);r.onsuccess=()=>y(r.result)}),t=db.transaction('partidas','readwrite'),table=t.objectStore('partidas'),r=table.openCursor();r.onsuccess=()=>{const c=r.result;if(c){c.update(old(c.value));c.continue()}};await new Promise(y=>t.oncomplete=y);db.close();
 const box=await caches.open('nido-partida'),key=new URL('/Web/partida-p.json',location.href).href,hit=await box.match(key);await box.put(key,new Response(JSON.stringify(old(await hit.json()))));localStorage.removeItem('nido:estreno-p')});
await p.goto(origin+'/Web/');await p.waitForSelector('body[data-ready]',{timeout:60000});await p.waitForTimeout(1500);
ok(await p.isVisible('#cover-start'),'sin la marca (como en el móvil de Jaime) empieza de cero');const after=await stores();ok(!after.near&&!after.deep&&!after.third,'no queda ninguna copia '+JSON.stringify(after));
ok(await p.evaluate(()=>!!localStorage.getItem('nido:estreno-p')),'queda la marca');
await L.onboard(p,{name:'Nueva'});await p.waitForTimeout(2500);await load();ok(await p.isVisible('#warm'),'la partida nueva se conserva');await load();ok(await p.isVisible('#warm'),'y sigue ahí otra vez');
// Aunque se pierda la marca, una partida posterior al estreno no se toca.
await p.evaluate(()=>{localStorage.removeItem('nido:estreno-p')});
const safe=await p.evaluate(async()=>{const old=Object.keys(localStorage).filter(k=>k.startsWith('nido:p:partida'));for(const k of old)localStorage.setItem(k,localStorage.getItem(k).replace(/"createdAt":[\d.]+/g,'"createdAt":'+(Date.UTC(2026,11,28,3,20)/1000+60)));
 const db=await new Promise(y=>{const r=indexedDB.open('nido',1);r.onsuccess=()=>y(r.result)});await new Promise(y=>{const t=db.transaction('partidas','readwrite');t.objectStore('partidas').clear();t.oncomplete=y});db.close();await caches.delete('nido-partida');
 const vault=await import('/Web/js/vault.js');const gone=await vault.premiere();return !gone&&Object.keys(localStorage).some(k=>k.startsWith('nido:p:partida'))});ok(safe,'una partida posterior no se borra nunca');
console.log(errors.slice(0,3),'FALLOS',bad+errors.length);await b.close();process.exitCode=bad+errors.length?1:0})();
