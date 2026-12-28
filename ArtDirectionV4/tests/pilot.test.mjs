import test from 'node:test';
import assert from 'node:assert/strict';
import {canPresentPaperwood,attachPaperwood} from '../../Web/js/paperwood.js';
const frame=()=>{const f=new Float64Array(20);f[1]=1;f[6]=1;return f;};
test('pilot gate: explicit supported biome, form, clip, frame and floor',()=>{
  const base={biome:'mistwood',formID:'brumin',frame:frame(),clip:'Idle'};
  assert(canPresentPaperwood(base));
  assert(!canPresentPaperwood({...base,biome:'cloudisles'}));
  assert(!canPresentPaperwood({...base,formID:'unknown'}));
  assert(!canPresentPaperwood({...base,clip:'Bathe'}));
  assert(!canPresentPaperwood({...base,blocked:true}));
  assert(!canPresentPaperwood({...base,enabled:false}));
  let f=frame();f[4]=100;assert(!canPresentPaperwood({...base,frame:f}));
  f=frame();f[1]=0;assert(!canPresentPaperwood({...base,frame:f}));
  assert(!canPresentPaperwood({...base,frame:null}));
});
test('pilot forwards the original frame and keeps all native methods on fallback',async()=>{
  let original=0,applies=0,draws=0,received=[],removed=false,state={biome:'mistwood',formID:'brumin',phase:'day'};
  const canvas={style:{},setAttribute(){},remove(){removed=true}};
  globalThis.document={createElement:()=>canvas,documentElement:{classList:{toggle(){}}}};
  const native={canvas:{style:{visibility:''},after(){}},fx:{pet:{}},pick(){original++;return 'toy:original'},bubbleAnchor(){return {x:0,y:0}},drag(){},setZoom(){},setOrbit(){},attend(){}};
  const painter={resetView(){},hit:()=>({type:'pet'}),bubbleAnchor:()=>({x:1,y:2}),pan:[0,0],updateTransform(){},setZoom(){},clock:0,effects:[],draw(){draws++}};
  const pilot=attachPaperwood(native,{clipNames:['Idle'],snapshot:()=>state,adapterFactory:(_,options)=>{
    assert(options.manual);
    return {stage:painter,apply:async()=>{applies++;return {ok:true}},setPhase(){},frame:f=>received.push(f),destroy(){}};
  }});
  const f=frame();
  assert.equal(pilot.present(f,.016),false);assert.equal(native.pick(0,0),'toy:original');
  await Promise.resolve();await Promise.resolve();
  assert.equal(pilot.present(f,.016),true);assert.equal(pilot.active,true);assert.equal(applies,1);assert.equal(draws,1);assert.equal(received[0],f);assert.equal(native.pick(0,0),'pet');assert.equal(native.canvas.style.visibility,'hidden');
  state={...state,blocked:true};assert.equal(pilot.present(f,.016),false);assert.equal(native.pick(0,0),'toy:original');assert.equal(native.canvas.style.visibility,'');
  state={...state,blocked:false};assert.equal(pilot.present(f,.016),true);assert.equal(applies,1);
  pilot.close();assert(removed);assert.equal(native.pick(0,0),'toy:original');assert.equal(original,3);
});
