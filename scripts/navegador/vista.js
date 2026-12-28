// Uso: node vista.js [biomas…] — desde la cámara de juego, qué parte de la criatura queda tapada en cada sitio donde hace algo en casa.
// En modo rápido no se dibuja: primero se deja que la cámara llegue a su sitio de siempre.
// Falla si algo tapa más de la mitad: comer, dormir o bañarse tienen que verse.
const L=require('./lib.js');(async()=>{const {b,p}=await L.open({quick:true});let bad=0;const only=process.argv.slice(2);
const order=['mistwood','dewmeadow','pearlcove','starlitgrove','cloudisles','amberwood','snowlantern','crystaloasis'];
for(const [i,biome] of order.entries()){if(only.length&&!only.includes(biome))continue;
 await p.evaluate(()=>{localStorage.clear();return new Promise(y=>{const r=indexedDB.deleteDatabase('nido');r.onsuccess=r.onblocked=r.onerror=y})}).catch(()=>{});await p.evaluate(()=>caches.delete('nido-partida'));await p.reload();
 await L.onboard(p,{biome:i});for(let k=0;k<4;k++)await p.click('#warm').catch(()=>{});await p.evaluate(()=>nido.travel(400));await p.waitForTimeout(2500);await L.clear(p);
 await p.waitForTimeout(500);const rows=await p.evaluate(()=>{const s=nido.stage;s.dropEgg();s.careUntil=0;for(let i=0;i<240;i++){s.clock+=.05;s.frame(.05,s.engine.frame(0))}const cam=s.camera.clone(),dir=s.camera.position.clone().sub(s.focus).normalize(),ray=s.raycaster;s.scene.updateMatrixWorld(true);const seats=s.house.anchors,out=[];
  const root=[];s.scene.traverse(o=>{if(o.isMesh&&o.visible&&!o.isSkinnedMesh&&o.material&&!o.material.transparent){let q=o,pet=false,seen=true;while(q){if(q===s.petHolder)pet=true;if(!q.visible)seen=false;q=q.parent}if(!pet&&seen)root.push(o)}});
  for(const [name,[x,y,z]] of Object.entries(seats)){let hid=0,n=0;const what={};for(const h of [.15,.35,.55,.75])for(const w of [-.25,0,.25]){const at=cam.position.clone().set(x+w,y+h,z);ray.set(at.clone().addScaledVector(dir,20),dir.clone().negate());ray.far=19.6;const hit=ray.intersectObjects(root,false)[0];n++;if(hit){hid++;const k=hit.object.name||hit.object.parent?.name||'?';what[k]=(what[k]||0)+1}}
   out.push([name,Math.round(100*hid/n),[x,y,z].map(v=>+v.toFixed(2)).join(','),Object.keys(what).join(' ')])}return out});
 const stands=rows.filter(r=>!/_(look|flame|plate|pot|shower)/.test(r[0]));const hidden=stands.filter(r=>r[1]>50);bad+=hidden.length;console.log(biome,rows.length,'sitios');for(const r of stands.filter(r=>r[1]>25))console.log('  ',r[1]+'%',r[0],r[2],r[3]);}
console.log('FALLOS',bad);await b.close();process.exitCode=bad?1:0})();
