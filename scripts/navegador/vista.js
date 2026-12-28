// Uso: node vista.js [biomas…] — desde la cámara de juego, qué parte de la criatura queda tapada en cada sitio donde hace algo en casa.
// En modo rápido no se dibuja: primero se deja que la cámara llegue a su sitio de siempre.
// Falla si algo tapa más de la mitad: comer, dormir o bañarse tienen que verse.
const L=require('./lib.js');(async()=>{const {b,p}=await L.open({quick:true,vp:{width:760,height:844}});let bad=0;const only=process.argv.slice(2);
const order=['mistwood','dewmeadow','pearlcove','starlitgrove','cloudisles','amberwood','snowlantern','crystaloasis'];
for(const [i,biome] of order.entries()){if(only.length&&!only.includes(biome))continue;
 await p.evaluate(()=>{localStorage.clear();return new Promise(y=>{const r=indexedDB.deleteDatabase('nido');r.onsuccess=r.onblocked=r.onerror=y})}).catch(()=>{});await p.evaluate(()=>caches.delete('nido-partida'));await p.reload();
 await L.onboard(p,{biome:i});for(let k=0;k<4;k++)await p.click('#warm').catch(()=>{});await p.evaluate(()=>nido.travel(400));await p.waitForTimeout(2500);await L.clear(p);
 // Se pone un cartel magenta del tamaño de la criatura en cada sitio y se cuentan los píxeles que quedan a la vista con todo dibujado.
 await p.waitForTimeout(500);const rows=await p.evaluate(async()=>{const T=await import('/Web/vendor/three.module.min.js'),s=nido.stage,r=s.renderer,gl=r.getContext(),out=[];s.dropEgg();s.careUntil=0;s.near=0;s.zoom=s.far=16;for(let i=0;i<240;i++){s.clock+=.05;s.frame(.05,s.engine.frame(0))}
  s.camera.clearViewOffset();s.camera.fov*=1.9;s.camera.updateProjectionMatrix();s.petHolder.visible=false;const quad=new T.Mesh(new T.PlaneGeometry(.55,.75),new T.MeshBasicMaterial({color:0xff00ff,toneMapped:false}));quad.quaternion.copy(s.camera.quaternion);s.scene.add(quad);const [w,h]=[gl.drawingBufferWidth,gl.drawingBufferHeight],px=new Uint8Array(w*h*4);
  const count=()=>{r.render(s.scene,s.camera);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);let n=0;for(let i=0;i<px.length;i+=4)if(px[i]>150&&px[i+1]<110&&px[i+2]>150)n++;return n};
  for(const [name,[x,y,z]] of Object.entries(s.house.anchors)){quad.position.set(x,y+.38,z);quad.material.depthTest=true;quad.renderOrder=0;const seen=count();quad.material.depthTest=false;quad.renderOrder=999;const all=count();out.push([name,all?Math.round(100*(1-seen/all)):0,[x,y,z].map(v=>+v.toFixed(2)).join(','),all])}
  s.scene.remove(quad);s.petHolder.visible=true;return out});
 const stands=rows.filter(r=>!/_(look|flame|plate|pot|shower)/.test(r[0]));const hidden=stands.filter(r=>r[1]>50);bad+=hidden.length;console.log(biome,rows.length,'sitios');for(const r of stands.filter(r=>!r[3]))console.log('   fuera de la vista',r[0]);for(const r of stands.filter(r=>r[1]>25))console.log('  ',r[1]+'%',r[0],r[2],r[3]);}
console.log('FALLOS',bad);await b.close();process.exitCode=bad?1:0})();
