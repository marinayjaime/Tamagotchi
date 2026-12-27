/** Run from an integrated clone (Web/ and GameCore resources alongside ArtDirectionV2).
 * Checks actual Swift WASM loader and Three.js loader for each binary. Does not benchmark
 * real Safari GPU or render a frame. */
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
globalThis.location={search:'?debug=1',href:'http://127.0.0.1:8765/Web/index.html'};
globalThis.self=globalThis;
const storage=new Map();globalThis.localStorage={get length(){return storage.size},key(i){return [...storage.keys()][i]},getItem(k){return storage.get(k)??null},setItem(k,v){storage.set(k,v)},removeItem(k){storage.delete(k)}};
globalThis.createImageBitmap=async blob=>{const b=new Uint8Array(await blob.arrayBuffer());if(b[0]===137&&b[1]===80){const v=new DataView(b.buffer);return{width:v.getUint32(16),height:v.getUint32(20),close(){}}}throw new Error('Unsupported encoded image in Node header check')};
const R=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const file=async p=>fs.readFile(path.join(R,p));
const text=async p=>(await file(p)).toString('utf8');
const {loadEngine}=await import('../../Web/js/core.js');
const {GLTFLoader}=await import('../../Web/vendor/GLTFLoader.js');
const nativeFetch=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
 const url=typeof input==='string'?input:input instanceof URL?input.href:input?.url;
 if(url?.startsWith('http://127.0.0.1:8765/')){
  const rel=new URL(url).pathname.replace(/^\//,'');return new Response(await file(rel),{status:200});
 }
 return nativeFetch(input,init);
};
const engine=await loadEngine('http://127.0.0.1:8765/Web/engine/nido.wasm.gz');
const core='Packages/GameCore/Sources/GameCore/Resources/',narrative='DialogueSystem/Sources/NidoDialogue/Resources/';
const biomes=['mistwood','dewmeadow','pearlcove','starlitgrove','cloudisles','amberwood','snowlantern','crystaloasis'];
const reply=engine.call('boot',{balance:await text(core+'balance.json'),catalog:await text(core+'catalog.json'),forms:await text(core+'forms.json'),dialogue:await text(narrative+'catalog.es.json'),worlds:await text(narrative+'worlds.es.json'),saves:{},debug:true,renderedBiomes:biomes,foodNames:{},actions:[]});
if(!reply.ok)throw Error('boot '+JSON.stringify(reply.error));
const manifest=JSON.parse(await text('ArtDirectionV2/manifest.json'));
const report={status:'pass',wasm:[],three:[],limitations:'Node tests use actual WebAssembly and Three.js GLTFLoader, but PNG image header stubs instead of a GPU/browser decoder; Safari visual and FPS test pending.'};
for(const entry of [...manifest.creatures,...manifest.worlds,...manifest.props].filter(x=>!x.aliasOf)){
 const raw=await file('ArtDirectionV2/'+entry.file), bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
 const id=entry.formID||entry.id;
 if(entry.formID||entry.place==='home'||entry.place==='garden'){
  const r=entry.formID?engine.call('creature',{form:entry.formID,immediate:false},bytes):engine.call('world',{place:entry.place},bytes);
  if(!r.ok)throw Error(id+' rejected by GameCore: '+JSON.stringify(r.error));
  report.wasm.push(id);
 }
 const g=await new GLTFLoader().parseAsync(bytes,'');let meshes=0,images=0;
 g.scene.traverse(n=>{if(n.isMesh){meshes++;for(const m of [].concat(n.material))if(m.map||m.normalMap)images++}});
 if(!meshes||!images)throw Error(id+' empty mesh or no textures');
 if(g.animations.length!==Object.keys(entry.animations).length)throw Error(id+' clips mismatch');
 for(const a of entry.attachments){if(!g.scene.getObjectByName(a))throw Error(id+' missing '+a);}
 report.three.push({id,meshes,animations:g.animations.length,texturedMeshes:images});
}
await fs.writeFile(path.join(R,'ArtDirectionV2/web-contract-tests.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS',report.wasm.length,'WASM cases and',report.three.length,'Three.js cases.');
