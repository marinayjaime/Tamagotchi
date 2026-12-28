import test from 'node:test';
import assert from 'node:assert/strict';
import {LINEAGES,FORMS,resolveForm,ACTIONS} from '../src/catalog.js';
import {SCENES} from '../src/scenes.js';
import {polygonContains,clampPolygon,routeInside,dist,fitImage,toScreen,fromScreen,worldToRoom,roomToWorld} from '../src/geometry.js';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
test('exact canonical launch scope and all old mappings',()=>{
 assert.equal(LINEAGES.length,3);assert.equal(Object.keys(FORMS).length,12);for(const l of LINEAGES)assert.equal(l.forms.length,4);
 for(const id of Object.keys(FORMS))assert.equal(resolveForm(id).id,id);
 assert.equal(resolveForm('musguito').id,'hojuelo');assert.equal(resolveForm('aurorel','nacar').id,'nacaro');assert.equal(resolveForm('aurorel'),null);assert.equal(resolveForm('nonsense'),null);
});
test('all scenes: anchors are inside room, route samples stay walkable',()=>{
 for(const scene of Object.values(SCENES)){
  assert(polygonContains(scene.spawn,scene.floor),scene.id+' spawn');
  for(const a of ACTIONS){
   const start=scene.spawn,t=scene.anchors[a.id],route=routeInside(start,t,scene.floor);let p=start;
   assert(dist(clampPolygon(t,scene.floor),t)<.005,scene.id+' '+a.id+' outside art floor');
   for(const node of route){for(let i=0;i<20;i++){let q=[p[0]+(node[0]-p[0])*i/20,p[1]+(node[1]-p[1])*i/20];assert(dist(q,clampPolygon(q,scene.floor))<1e-6)}p=node}
   assert(dist(p,t)<.005)
  }
  const q=[.15,.09],r=clampPolygon(q,scene.floor);assert(dist(q,r)>.01);
 }
});
test('concave navigation routes do not cross nonwalkable cutout',()=>{
 const poly=[[0,0],[1,0],[1,.3],[.3,.3],[.3,1],[0,1]];
 const p=[.1,.9],q=[.9,.1],route=routeInside(p,q,poly);assert(route.length>=2);
 let prev=p;for(const node of route){for(let i=0;i<20;i++){const t=i/20,pt=[prev[0]+(node[0]-prev[0])*t,prev[1]+(node[1]-prev[1])*t];assert(dist(pt,clampPolygon(pt,poly))<1e-7)}prev=node}
});
test('round trip viewport / world projection',()=>{
 for(const s of Object.values(SCENES)){const xy=[.35,.67],t=fitImage(393,655,1122,1402,1.3,[5,8]),p=fromScreen(toScreen(xy,t),t);assert(dist(xy,p)<1e-10);
  const xz=[2.5,-1.7],r=roomToWorld(worldToRoom(...xz,s.calibration),s.calibration);assert(dist(xz,r)<1e-10);
 }
});
test('all assets exist, hashes match, and alpha is known',async()=>{
 const manifest=JSON.parse(await fs.readFile(new URL('../manifest.json',import.meta.url)));assert.equal(Object.keys(manifest.creatures).length,12);assert.equal(Object.keys(manifest.rooms).length,3);
 for(const a of [...Object.values(manifest.rooms),...Object.values(manifest.creatures),...Object.values(manifest.emptyRooms),...Object.values(manifest.furniture)]){
  const b=await fs.readFile(new URL('../'+a.file,import.meta.url));assert.equal(b.length,a.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),a.sha256);assert.equal(b.toString('ascii',8,12),'WEBP');
 }
 assert.equal(Object.keys(manifest.emptyRooms).length,3);assert.equal(Object.keys(manifest.furniture).length,12);
 for(const sprite of [...Object.values(manifest.creatures),...Object.values(manifest.furniture)])assert.equal(sprite.alpha,true)
});
