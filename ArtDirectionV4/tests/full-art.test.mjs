import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {openArt,drawSprite,ART_BASE} from '../src/full-art.js';
import {HousePlan2D,nativeSpot,makeProjection,readSurface} from '../src/house-plan2d.js';
import {HOMES,makeSamplePlan} from '../src/sample-plans.js';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const file=p=>new URL(p,ART_BASE),json=async p=>JSON.parse(await readFile(file(p),'utf8'));
const getArt=()=>openArt({readJSON:json,readImage:p=>loadImage(fileURLToPath(file(p)))});
test('all 150 canonical unique IDs, 20 surface patterns, six scenes, verified byte sizes and SHA256',async()=>{
 const art=await getArt();
 assert.equal(art.ids.length,150);assert.equal(new Set(art.ids).size,150);assert.equal(art.manifest.catalog.length,10);
 assert.equal(Object.keys(art.manifest.surfaces.items).length,20);assert.equal(art.manifest.scenes.length,6);
 for(const a of [...art.manifest.catalog,art.manifest.surfaces,...art.manifest.scenes]){
  const buf=await readFile(file(a.file));assert.equal(buf.length,a.bytes);assert.equal(createHash('sha256').update(buf).digest('hex'),a.sha256);
  const im=await art.image(a.file);assert.equal(im.width,a.width);assert.equal(im.height,a.height);
  for(const [id,d] of Object.entries(a.items||{})){const [x,y,w,h]=d.rect;assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=a.width&&y+h<=a.height,id);}
 }
});
test('renders each catalogue object to real pixels, not blank or generic placeholders',async()=>{
 const art=await getArt();const c=createCanvas(180,160),g=c.getContext('2d');const hashes=new Set();
 for(const id of art.ids){const s=await art.sprite(id),r=s.rect[2]/s.rect[3],w=Math.min(168,148*r),h=w/r;g.clearRect(0,0,180,160);drawSprite(g,s,{x:(180-w)/2,y:(160-h)/2,w,h});const pixels=g.getImageData(0,0,180,160).data;let n=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>80)n++;assert(n>300,id);const hash=createHash('sha256').update(pixels).digest('hex');assert(!hashes.has(hash),id+' duplicates another object');hashes.add(hash);}
 await assert.rejects(art.sprite('not_a_catalogue_item'),/Unillustrated/);
});
test('native rotation, table anchors, plan projection and surface indexing',async()=>{
 const art=await getArt(),plan=makeSamplePlan('mistwood'),host=plan.items.find(x=>x.id==='counter'),child=plan.items.find(x=>x.id==='tea');
 const base=nativeSpot(host,plan,art.items),t=art.get(host.kind).tops[0],at=nativeSpot(child,plan,art.items);
 assert(Math.abs(at.x-base.x-t[0])<1e-10);assert(Math.abs(at.y-base.y-t[1])<1e-10);assert(Math.abs(at.z-base.z-t[2])<1e-10);
 host.turn=1;const turned=nativeSpot(host,plan,art.items),pos=nativeSpot(child,plan,art.items);assert(Math.abs(pos.x-turned.x-t[2])<1e-10);assert(Math.abs(pos.z-turned.z+t[0])<1e-10);
 assert.equal(readSurface(plan,0,0,'floor',art.rules),'tiles');assert.equal(readSurface(plan,13,10,'floor',art.rules),'checks');
 const p=makeProjection(plan,1000,800);const q=p.unproject(...p.project(2.4,0,-3.3));assert(Math.abs(q[0]-2.4)<1e-10&&Math.abs(q[1]+3.3)<1e-10);
});
test('all three editable layouts render with their actual sprites and preserve supplied snapshots',async()=>{
 const art=await getArt();
 for(const b of Object.keys(HOMES)){
  const plan=makeSamplePlan(b),copy=structuredClone(plan),warnings=[],house=new HousePlan2D(art,{onMissing:e=>warnings.push(e)}),c=createCanvas(1160,860);
  await house.setPlan(plan);assert(house.render(c.getContext('2d'),c.width,c.height,{biome:b}));assert.deepEqual(plan,copy);assert.equal(house.hitBoxes.length,plan.items.length);assert.equal(warnings.length,0);assert(c.toBuffer('image/png').length>25000);
  const last=house.hitBoxes.at(-1),hit=house.pick(last.x+last.w/2,last.y+last.h/2);assert.equal(hit.id,last.id);
  if(process.env.NIDO_PREVIEWS){await mkdir(process.env.NIDO_PREVIEWS,{recursive:true});await writeFile(process.env.NIDO_PREVIEWS+'/'+b+'-plan.png',c.toBuffer('image/png'));}
 }
});
