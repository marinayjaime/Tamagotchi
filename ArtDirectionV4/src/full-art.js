/**
 * NIDO complete original art atlas. Each entry is keyed by the authoritative
 * GameCore home item kind. No alias, generic fallback or state mutation here.
 */
export const ART_BASE=new URL('../',import.meta.url);
const z=n=>String(n).padStart(2,'0');
export async function openArt({readJSON=async p=>{const r=await fetch(new URL(p,ART_BASE));if(!r.ok)throw Error('Missing art: '+p);return r.json()},readImage=p=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Missing image: '+p));i.src=new URL(p,ART_BASE).href;})}={}){
 const rules=await readJSON('assets/full/catalog-rules.json');
 const manifest=await readJSON('assets/full/manifest.json');
 const items=new Map(rules.items.map(x=>[x.id,x]));
 const atlas=new Map(manifest.catalog.map(x=>[x.atlas,x]));
 const promises=new Map();
 const image=p=>{if(!promises.has(p))promises.set(p,Promise.resolve().then(()=>readImage(p)).catch(e=>{promises.delete(p);throw e}));return promises.get(p)};
 const definitions=new Map();
 for(const a of atlas.values())for(const [id,d] of Object.entries(a.items))definitions.set(id,{...d,file:a.file});
 const surface=manifest.surfaces;
 function checked(id){const d=definitions.get(id);if(!d)throw Error('Unillustrated catalog item: '+id);return d;}
 async function sprite(id){const d=checked(id);return {...d,img:await image(d.file),rule:items.get(id)}}
 async function tile(kind,id){const d=surface.items[kind+':'+id];if(!d)throw Error('Unknown surface: '+kind+':'+id);return {...d,img:await image(surface.file)}}
 async function scene(id){const d=manifest.scenes.find(s=>s.id===id);if(!d)throw Error('Unknown illustrated scene: '+id);return {...d,img:await image(d.file)}}
 const allIds=[...items.keys()];
 if(allIds.length!==150||definitions.size!==150||allIds.some(id=>!definitions.has(id)))throw Error('Incomplete artwork catalog');
 return {
  rules,manifest,items,sprite,tile,scene,image,
  get ids(){return [...allIds]},
  list(cat){return rules.items.filter(item=>!cat||item.cat===cat)},
  get(id){return items.get(id)||null},
  async preload(ids=allIds){await Promise.all([...new Set(ids.map(id=>checked(id).file)),surface.file].map(image));},
  /** Returns a synchronous source-rect accessor once preload() has finished. */
  async ready(ids=allIds){
   const mapped=await Promise.all([...new Set(ids)].map(async id=>[id,await sprite(id)]));
   const tiles=await Promise.all(['floor','paper'].flatMap(kind=>rules[kind==='floor'?'floors':'papers'].map(async x=>[kind+':'+x.id,await tile(kind,x.id)])));
   return {sprites:new Map(mapped),tiles:new Map(tiles)};
  }
 };
}
export function drawSprite(g,sprite,box,{flip=false}={}){
 const [sx,sy,sw,sh]=sprite.rect,{x,y,w,h}=box;
 if(flip){g.save();g.translate(x+w,y);g.scale(-1,1);g.drawImage(sprite.img,sx,sy,sw,sh,0,0,w,h);g.restore();}
 else g.drawImage(sprite.img,sx,sy,sw,sh,x,y,w,h);
}
