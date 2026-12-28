import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {Render25D,NATIVE,BIOMES,affineCamera} from '../src/index.js';
import {makeDemoArt} from '../demo/scene.js';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const root=new URL('../../ArtDirectionV4/',import.meta.url),manifest=JSON.parse(await readFile(new URL('assets/full/manifest.json',root),'utf8'));
const get=await makeDemoArt(manifest,async p=>{
 const d=manifest.catalog.find(x=>x.file===p),f=new URL(p,root),bytes=await readFile(f);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),d.sha256);
 return loadImage(fileURLToPath(f))
});
const art=await Promise.all(NATIVE.catalog.map(async obj=>[obj.id,await get(obj.id)]));
const camera=affineCamera({origin:[500,300],xAxis:[64,18],zAxis:[-30,47],up:[0,-72]});
const renderer=new Render25D({canvasFactory:createCanvas,strict:true,quality:'high'});
const c=createCanvas(1000,700),g=c.getContext('2d');const hashes=new Set();let renders=0;
for(const biome of Object.keys(BIOMES)){
 for(let i=0;i<art.length;i+=15){
  const entities=art.slice(i,i+15).map(([id,sprite],j)=>({id,kindId:id,sprite,x:((j%5)-2)*2.1,z:(Math.floor(j/5)-1)*1.8,y:0}));
  const r=renderer.render(g,{width:c.width,height:c.height,camera,biome,entities,background:ctx=>{ctx.fillStyle='#dbc3a0';ctx.fillRect(0,0,c.width,c.height)}});
  assert.equal(r.drawn,entities.length);assert.equal(r.missing,0);assert(renderer.usedBytes<=renderer.cacheBytes);
  const buffer=c.toBuffer('image/png');assert(buffer.length>15000);
  hashes.add(createHash('sha256').update(buffer).digest('hex'));renders+=r.drawn;
 }
}
assert.equal(renders,1200);assert(hashes.size>=60,'unexpectedly identical art frames');
console.log('PASS 1,200 real Paperwood sprite/biome combinations (150 × 8), 80 rendered frames, all 10 atlas SHA256 verified; cache capped at 24 MiB.');
