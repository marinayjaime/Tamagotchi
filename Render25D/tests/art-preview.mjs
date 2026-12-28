import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Render25D,BIOMES} from '../src/index.js';
import {makeDemoArt,makeDemoEntities,renderDemo} from '../demo/scene.js';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const root=new URL('../../ArtDirectionV4/',import.meta.url),manifest=JSON.parse(await readFile(new URL('assets/full/manifest.json',root),'utf8'));
const get=await makeDemoArt(manifest,async p=>{
 const d=manifest.catalog.find(x=>x.file===p),f=new URL(p,root),bytes=await readFile(f);
 if(createHash('sha256').update(bytes).digest('hex')!==d.sha256)throw Error('Wrong source atlas '+p);
 return loadImage(fileURLToPath(f))
});
const entities=await makeDemoEntities(get),r=new Render25D({canvasFactory:createCanvas,strict:true});
const out=process.argv[2]??'/tmp/nido-25d-previews';await mkdir(out,{recursive:true});
for(const biome of Object.keys(BIOMES)){
 const before=createCanvas(900,600),after=createCanvas(900,600);
 renderDemo(before.getContext('2d'),r,entities,{biome,enabled:false});
 const result=renderDemo(after.getContext('2d'),r,entities,{biome,enabled:true});
 if(result.drawn!==8||result.missing)throw Error('Missing items '+biome);
 const a=before.toBuffer('image/png'),b=after.toBuffer('image/png');if(a.equals(b))throw Error('No integration difference '+biome);
 const sheet=createCanvas(1800,600),g=sheet.getContext('2d');g.drawImage(before,0,0);g.drawImage(after,900,0);
 await writeFile(out+'/'+biome+'.png',sheet.toBuffer('image/png'));
}
console.log('PASS 8 biome comparisons with original Paperwood art, source SHA256 validated');
