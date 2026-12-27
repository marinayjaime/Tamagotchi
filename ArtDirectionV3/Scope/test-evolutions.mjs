/** Run: node ArtDirectionV3/Scope/test-evolutions.mjs
 * Uses the project's actual Swift WebAssembly motor, no mocked progression.
 * Tests a fresh save per lineage; does not implement legacy save migration.
 */
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..');
const engineFile=process.env.NIDO_ENGINE||path.join(root,'Web/engine/nido.wasm.gz');
globalThis.location={search:'?debug=1',href:'http://127.0.0.1:8765/Web/index.html'};
globalThis.self=globalThis;
const storage=new Map();
globalThis.localStorage={get length(){return storage.size},key(i){return [...storage.keys()][i]},getItem(k){return storage.get(k)??null},setItem(k,v){storage.set(k,v)},removeItem(k){storage.delete(k)}};
const nativeFetch=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
 const url=typeof input==='string'?input:input instanceof URL?input.href:input?.url;
 if(url?.startsWith('http://127.0.0.1:8765/')){
  const rel=new URL(url).pathname.replace(/^\//,'');
  return new Response(await fs.readFile(rel==='Web/engine/nido.wasm.gz'?engineFile:path.join(root,rel)),{status:200});
 }
 return nativeFetch(input,init);
};
const {loadEngine}=await import('../../Web/js/core.js');
const read=p=>fs.readFile(path.join(root,p),'utf8');
const core='Packages/GameCore/Sources/GameCore/Resources/',narrative='DialogueSystem/Sources/NidoDialogue/Resources/';
const migration=JSON.parse(await fs.readFile(path.join(here,'migration-map.json'),'utf8'));
const forms=await fs.readFile(path.join(here,'forms.json'),'utf8');
const options={balance:process.env.NIDO_BALANCE?await fs.readFile(process.env.NIDO_BALANCE,'utf8'):await read(core+'balance.json'),catalog:await read(core+'catalog.json'),forms,dialogue:await read(narrative+'catalog.es.json'),worlds:await read(narrative+'worlds.es.json'),saves:{},debug:true,renderedBiomes:['mistwood','dewmeadow','pearlcove','starlitgrove','cloudisles','amberwood','snowlantern','crystaloasis'],foodNames:{},actions:[]};
const results=[];
for(const [lineage,expected] of Object.entries(migration.paths)){
 storage.clear();
 const e=await loadEngine('http://127.0.0.1:8765/Web/engine/nido.wasm.gz');
 const call=(cmd,args={})=>{const r=e.call(cmd,args);assert(r.ok,cmd+': '+JSON.stringify(r.error));return r};
 call('boot',options);call('cmd',{name:'createEgg',lineage,petName:'Prueba',careMode:'serene'});
 let r=call('timeTravel',{seconds:400});
 // Wake if sleeping; the motor may auto-wake after hatching.
 const wake=e.call('cmd',{name:'wake'}); assert(wake.ok||wake.error?.code==='notAsleep',JSON.stringify(wake.error));
 const seen=[];
 const observe=()=>{
  const pet=call('state').state.save.pet;
  if(pet.formID&&seen.at(-1)!==pet.formID)seen.push(pet.formID);
  return pet;
 };
 observe();
 for(let i=0;i<130&&seen.length<4;i++){r=call('timeTravel',{seconds:21600});observe();}
 const pet=observe();
 assert.deepEqual(seen,expected,lineage+' forms');
 assert.equal(pet.evolutionHistory.length,4,lineage+' history');
 results.push({lineage,actual:seen,historyLength:pet.evolutionHistory.length,finalStage:pet.stage});
 console.log('PASS',lineage,seen.join(' → '));
}
const engine=await fs.readFile(engineFile);
const sha=createHash('sha1').update('blob '+engine.length+'\0').update(engine).digest('hex');
const report={status:'pass',engineGitBlob:sha,results,limitations:'Fresh save progression checked in Node using actual Swift WASM. Legacy imports, Safari rendering and mobile performance are not tested.'};
await fs.writeFile(path.join(here,'evolution-test-results.json'),JSON.stringify(report,null,2)+'\n');
