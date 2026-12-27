/** Test the production art catalog against the real Web loader and local pack bytes. */
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadArt } from '../../Web/js/art.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const base='http://nido.local/Web/';
globalThis.fetch=async input=>{
 const url=new URL(input,base);
 try { const bytes=await readFile(path.join(root,decodeURIComponent(url.pathname))); return new Response(bytes); }
 catch { return new Response('Not found',{status:404}); }
};
const catalog=await loadArt('data/art.json');
const manifest=JSON.parse(await readFile(path.join(root,'ArtDirectionV2/manifest.json'),'utf8'));
assert.equal(manifest.creatures.length,33);
assert.equal(manifest.worlds.filter(x=>!x.aliasOf).length,24);
assert.equal(manifest.props.length,1);
assert.equal(catalog.packs[0],'cozy-v2');
const biomes=['mistwood','dewmeadow','pearlcove','starlitgrove','cloudisles','amberwood','snowlantern','crystaloasis'];
const verify=async (actual,expected)=>{
 assert.ok(actual,expected.file);
 assert.equal(actual.pack,'cozy-v2');
 assert.equal(actual.sha256,expected.sha256);
 const res=await fetch(actual.url);assert.ok(res.ok,actual.url);
 const bytes=Buffer.from(await res.arrayBuffer());
 assert.equal(bytes.length,expected.bytes);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),expected.sha256);
};
for(const entry of manifest.creatures)await verify(catalog.creature(entry.formID),entry);
for(const biome of biomes){assert.ok(catalog.hasBiome(biome));for(const place of ['home','garden','care'])await verify(catalog.world(place,biome),manifest.worlds.find(x=>x.id===`${place}_${biome}`));}
for(const place of ['home','garden'])await verify(catalog.world(place,'unknown'),manifest.worlds.find(x=>x.id===place));
await verify(catalog.prop('egg'),manifest.props[0]);
console.log(JSON.stringify({status:'pass',creatures:33,worlds:24,aliases:2,props:1,biomes:8,allSelectedPack:'cozy-v2',sha256Verification:true,scope:'Catalog URL and byte resolution; care is not a current StagePlace.'},null,2));
