import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root=dirname(fileURLToPath(import.meta.url));
const m=JSON.parse(readFileSync(resolve(root,'localizaciones.json'),'utf8'));
const expectedShops={
 'shop.general':['coral','pearlcove',7],
 'shop.cafe':['moka','amberwood',4],
 'shop.nursery':['trufa','mistwood',5],
 'shop.workshop':['nispero','snowlantern',6],
 'shop.bazaar':['astra','starlitgrove',5],
};
const expectedHomes={
 moka:'amberwood',coral:'pearlcove',trufa:'mistwood',nispero:'mistwood',astra:'starlitgrove',copo:'snowlantern',kiwi:'dewmeadow',perla:'pearlcove',brisa:'cloudisles',tinta:'starlitgrove',zafiro:'crystaloasis',lira:'crystaloasis',brote:'dewmeadow',ola:'pearlcove',hojarasca:'amberwood',escarcha:'snowlantern'
};
const isPoint=p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1);
function inPoly(p,poly){
 let hit=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
 }
 return hit;
}
function webpInfo(buf){
 assert.equal(buf.toString('ascii',0,4),'RIFF');
 assert.equal(buf.toString('ascii',8,12),'WEBP');
 let width,height,alpha=false;
 for(let p=12;p+8<=buf.length;){
  const kind=buf.toString('ascii',p,p+4),size=buf.readUInt32LE(p+4),o=p+8;
  assert.ok(o+size<=buf.length,'truncated WebP');
  if(kind==='VP8X'){
   alpha=!!(buf[o]&0x10);width=1+buf.readUIntLE(o+4,3);height=1+buf.readUIntLE(o+7,3);
  }else if(kind==='VP8 '&&!width){
   assert.deepEqual([...buf.subarray(o+3,o+6)],[0x9d,1,0x2a]);width=buf.readUInt16LE(o+6)&0x3fff;height=buf.readUInt16LE(o+8)&0x3fff;
  }else if(kind==='VP8L'&&!width){
   assert.equal(buf[o],0x2f);const bits=buf.readUInt32LE(o+1);width=(bits&0x3fff)+1;height=((bits>>>14)&0x3fff)+1;alpha=!!(bits&(1<<28));
  }else if(kind==='ALPH')alpha=true;
  p=o+size+(size&1);
 }
 assert.ok(width&&height,'missing dimensions');return {width,height,alpha};
}
assert.equal(m.version,2);
assert.equal(m.actorPolicy.locomotion,'none');
assert.equal(m.actorPolicy.pathfinding,false);
assert.equal(m.actorPolicy.movementInput,false);
assert.equal(Object.keys(m.scenes).length,21);
assert.deepEqual(Object.keys(m.scenes).sort(),[...Object.keys(expectedShops),...Object.keys(expectedHomes).map(k=>'home.'+k)].sort());
let stock=0;
for(const [id,s] of Object.entries(m.scenes)){
 assert.equal(s.id,id);
 assert.equal(s.width,1122);assert.equal(s.height,1402);assert.ok(s.description);
 const shop=expectedShops[id],owner=id.split('.')[1];
 if(shop){assert.equal(s.kind,'shop');assert.equal(s.owner,shop[0]);assert.equal(s.biome,shop[1]);assert.equal(s.stockSlots.length,shop[2]);}
 else{assert.equal(s.kind,'home');assert.equal(s.owner,owner);assert.equal(s.biome,expectedHomes[owner]);assert.equal(s.stockSlots.length,0);}
 assert.equal(s.walkable,undefined);
 assert.ok(s.placementArea.length>=3&&s.placementArea.every(isPoint));
 assert.deepEqual(s.anchors.entry,s.anchors.visitor);
 for(const [name,point] of [...Object.entries(s.anchors),...s.stockSlots.map(o=>[o.id,o.position])]){
  assert.ok(isPoint(point),id+' invalid anchor '+name);assert.ok(inPoly(point,s.placementArea),id+' anchor outside placement area '+name);
 }
 assert.equal(new Set(s.stockSlots.map(x=>x.id)).size,s.stockSlots.length);
 assert.ok(s.actorScale.ownerHeightRelative>0&&s.actorScale.brumelHeightFraction>0);
 const b=readFileSync(resolve(root,s.background));
 assert.equal(b.length,s.bytes);
 assert.equal(createHash('sha256').update(b).digest('hex'),s.sha256);
 assert.deepEqual(webpInfo(b),{width:1122,height:1402,alpha:false});
 stock+=s.stockSlots.length;
 console.log('OK',id);
}
assert.equal(stock,27);
assert.equal(readdirSync(resolve(root,'assets/shops')).filter(n=>n.endsWith('.webp')).length,5);
assert.equal(readdirSync(resolve(root,'assets/homes')).filter(n=>n.endsWith('.webp')).length,16);
console.log('21 escenas, 27 huecos de stock, 21 archivos WebP verificados.');
