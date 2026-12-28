import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {Render25D,BIOMES,NATIVE,MATERIALS,profileFor,resolveVisual,lightFor,affineCamera,calibratedCamera,fitArtCamera,houseSpot,buildHouseEntities,actorFromFrame,bakedOccluder,depthOrder} from '../src/index.js';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const camera=affineCamera({origin:[150,100],xAxis:[25,9],zAxis:[-15,15],up:[0,-35],depth:[.3,1]});
const canvas=()=>createCanvas(300,240),pixel=(c,x,y)=>[...c.getContext('2d').getImageData(x,y,1,1).data];
const hash=c=>createHash('sha256').update(c.toBuffer('image/png')).digest('hex');
function sprite(color='#b96043',hole=false){
 const c=createCanvas(90,110),g=c.getContext('2d');g.fillStyle=color;g.fillRect(22,12,46,89);
 if(hole)g.clearRect(36,37,18,24);return{image:c,rect:[0,0,90,110]};
}
const red=sprite(),blue=sprite('#4262aa',true),base={width:300,height:240,biome:'pearlcove',camera,phase:'day',background:g=>{g.fillStyle='#ddc49b';g.fillRect(0,0,300,240)}};
const renderer=opts=>new Render25D({canvasFactory:createCanvas,strict:true,...opts});
const entity=(id,props={})=>({id,kindId:'well',x:0,z:0,sprite:red,visual:{footprint:[1,1],height:1.6},...props});
test('affine calibration, inverse ground hit, viewport fit and rejects inaccurate art registration',()=>{
 const points=[{world:[0,0],screen:[150,100]},{world:[1,0],screen:[175,109]},{world:[0,1],screen:[135,115]},{world:[2,2],screen:[170,148]}];
 const cam=calibratedCamera({points,up:[0,-35]});const p=cam.project(2,.8,-1),q=cam.groundAt(p.x,p.y,.8);assert(Math.abs(q.x-2)<1e-8&&Math.abs(q.z+1)<1e-8);
 assert.throws(()=>calibratedCamera({points:[...points,{world:[3,3],screen:[0,0]}],up:[0,-35]}),/not affine/);
 const fit=fitArtCamera({artWidth:100,artHeight:100,width:200,height:100,origin:[50,50],xAxis:[10,0],zAxis:[0,5],up:[0,-8]});
 assert.deepEqual(fit.box,{x:50,y:0,w:100,h:100});assert.equal(fit.camera.project(0,0,0).x,100);
});
test('all eight exact biomes, four phases, six weather states and 150 unique furniture profiles',()=>{
 assert.equal(Object.keys(BIOMES).length,8);assert.deepEqual(Object.keys(BIOMES).sort(),[...NATIVE.biomes].sort());
 assert.equal(NATIVE.catalog.length,150);assert.equal(new Set(NATIVE.catalog.map(x=>x.id)).size,150);
 for(const id of NATIVE.biomes)for(const p of ['dawn','day','dusk','night'])for(const w of ['sunny','cloudy','rain','fog','wind','snow']){
  const l=lightFor(id,p,w);assert(Math.abs(Math.hypot(...l.direction)-1)<1e-9);assert(l.opacity>0&&l.opacity<1);assert(l.ambient.every(x=>Number.isFinite(x)));
 }
 for(const i of NATIVE.catalog){const v=profileFor(i.id);assert.equal(v.sizeSource,'native-catalog');assert.deepEqual(v.footprint,[i.w*.3,i.d*.3]);assert(v.height>0)}
 for(const id of NATIVE.projects)for(let phase=0;phase<=3;phase++)assert(profileFor('site_'+id+'_'+phase));
 for(const id of NATIVE.crops)for(const stage of ['young','grown','ripe'])assert(profileFor('crop_'+id+'_'+stage));
 for(const id of NATIVE.creatures)assert(profileFor(id));
});
test('unknown assets need measured dimensions in strict mode; visible fallback emits diagnostics',()=>{
 assert.throws(()=>resolveVisual({kindId:'future-new-item'},{strict:true}),/Missing visual metrics/);
 assert.equal(resolveVisual({kindId:'future-new-item',visual:{footprint:[1,1],height:2}},{strict:true}).height,2);
 const log=[];resolveVisual({kindId:'future-new-item'},{onDiagnostic:x=>log.push(x)});assert.equal(log[0].code,'UNMEASURED_ASSET');
});
test('contact shadow changes actual ground pixels; matching land mask prevents water bleed',()=>{
 const r=renderer(),c=canvas(),e=entity('well',{sprite:{image:createCanvas(90,110)}});
 r.render(c.getContext('2d'),{...base,entities:[e],light:{opacity:0},groundMask:g=>g.fillRect(0,0,145,240)});
 const left=pixel(c,141,103),right=pixel(c,158,103);assert.notDeepEqual(left,[221,196,155,255]);assert.deepEqual(right,[221,196,155,255]);
 const before=hash(c);
 r.render(c.getContext('2d'),{...base,entities:[{...e,contact:false,castShadow:false}],groundMask:g=>g.fillRect(0,0,145,240)});assert.notEqual(hash(c),before);
});
test('actual silhouette cast changes with light direction and is softer in fog',()=>{
 const r=renderer(),c=canvas(),e=entity('well',{contact:false});const g=c.getContext('2d');
 r.render(g,{...base,entities:[e],light:{direction:[1,0],length:1.7}});const a=hash(c);
 r.render(g,{...base,entities:[e],light:{direction:[-1,0],length:1.7}});assert.notEqual(hash(c),a);
 assert(lightFor('pearlcove','day','fog').opacity<lightFor('pearlcove','day','sunny').opacity);
});
test('depth order, alpha-aware occluder hit, transparent holes preserve interaction',()=>{
 const r=renderer(),c=canvas(),g=c.getContext('2d');
 const back=entity('back',{x:0,z:0,depth:1,anchor:[.5,.9],pixelSize:[90,110]});
 const front=entity('front',{sprite:blue,x:0,z:0,depth:2,anchor:[.5,.9],pixelSize:[90,110],interactive:false});
 const result=r.render(g,{...base,entities:[back],occluders:[front]});
 assert.deepEqual(result.order,['back','front']);
 assert.equal(r.pick(150,45)?.id,'back'); // front hole
 assert.equal(r.pick(150,25),null); // opaque foreground
 assert.equal(r.pick(100,45),null); // transparent margin
 const order=r.render(g,{...base,entities:[{...back,depth:3}],occluders:[front]}).order;assert.deepEqual(order,['front','back']);
});
test('native table support, rotation and lift preserve plan; stable support order',async()=>{
 const plan={items:[{id:'desk',kind:'desk',x:0,z:0,turn:1,lift:0},{id:'mug',kind:'mug',host:'desk',spot:0,turn:1}]};
 const before=structuredClone(plan),host=houseSpot(plan.items[0],plan),child=houseSpot(plan.items[1],plan);
 assert(child.y>host.y);assert.equal(child.supportId,'desk');assert.equal(child.turn,2);
 const out=await buildHouseEntities(plan,{art:{sprite:async()=>red}});
 assert.equal(out.length,2);assert.equal(out[1].supportId,'desk');assert.deepEqual(plan,before);
 assert.deepEqual(depthOrder([{id:'child',supportId:'host',depth:1},{id:'host',depth:2}],()=>{}).map(e=>e.id),['host','child']);
});
test('flat ground textures, water, wall objects and elevated actors render without fake terrain contact',()=>{
 const r=renderer(),c=canvas(),g=c.getContext('2d');
 const e=entity('rug',{kindId:'rug_round',visual:{kind:'ground',footprint:[2,2],height:.1},groundTexture:true});
 const actor=actorFromFrame([0,1,1,.8,1],{sprite:red,visual:{height:.8,footprint:[.4,.4]}});
 assert.equal(actor.y,.8);assert.equal(actorFromFrame([0,0],{sprite:red}),null);
 const res=r.render(g,{...base,entities:[e,actor,entity('pond',{kindId:'pond',material:'water',x:1,z:2}),entity('painting',{kindId:'painting',y:1,x:-1,z:-1})]});
 assert.equal(res.drawn,4);assert(res.order.indexOf('rug')<res.order.indexOf('creature'));
});
test('1200 catalogue/biome render combinations run with stable output and bounded memory',()=>{
 const r=renderer({quality:'low',cacheBudget:24,cacheBytes:2*1024*1024}),c=canvas(),g=c.getContext('2d');
 for(const biome of NATIVE.biomes)for(let i=0;i<NATIVE.catalog.length;i+=15){
  const entities=NATIVE.catalog.slice(i,i+15).map((obj,j)=>({id:obj.id,kindId:obj.id,x:((j%5)-2)*.75,z:Math.floor(j/5)*.8-1,sprite:red,material:'wood'}));
  const result=r.render(g,{...base,biome,entities});assert.equal(result.drawn,15);
  assert(r.usedBytes<=2*1024*1024);assert(r.lru.size<=24);
 }
 const frame={...base,entities:[entity('well')]};r.render(g,frame);const a=hash(c);r.render(g,frame);assert.equal(hash(c),a);
});
test('no state mutation; duplicate IDs and invalid asset positions reject clearly',()=>{
 const r=renderer(),c=canvas(),e=Object.freeze(entity('well')),frame=Object.freeze({...base,entities:Object.freeze([e])});
 assert.equal(r.render(c.getContext('2d'),frame).drawn,1);
 assert.throws(()=>r.render(c.getContext('2d'),{...base,entities:[e,e]}),/Duplicate/);
 assert.throws(()=>r.render(c.getContext('2d'),{...base,entities:[{...e,x:NaN}]}),/Invalid world position/);
});

test('authored foreground crop retains exact art registration and occludes native picks',()=>{
 const r=renderer(),c=canvas(),g=c.getContext('2d');
 const o=bakedOccluder({id:'tree-canopy',sprite:blue,rect:[50,20,90,110],artWidth:300,artHeight:240,artBox:{x:0,y:0,w:300,h:240},x:0,z:0,depth:5});
 assert.deepEqual(o.screenBox,{x:50,y:20,w:90,h:110});
 const e=entity('behind',{depth:1,screenBox:{x:50,y:20,w:90,h:110}});
 r.render(g,{...base,entities:[e],occluders:[o]});assert.equal(r.pick(95,40),null);assert.equal(r.pick(95,70)?.id,'behind');
});
