import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..');
const paths={
  brumal:['brumin','hojuelo','helechin','brumel'],
  nacar:['nacarin','burbujel','espumela','nacaro'],
  lucero:['lucin','chispin','cometin','luminza']
};
const tiers=['neonatal','infantile','juvenile','adult'];
const source=JSON.parse(await fs.readFile(process.argv[2]||path.join(root,'Packages/GameCore/Sources/GameCore/Resources/forms.json'),'utf8'));
assert.equal(source.forms.length,33,'Generate from the original 33-form catalog, not an already reduced catalog.');
const index=new Map(source.forms.map(f=>[f.id,f]));
const forms=Object.entries(paths).flatMap(([lineage,ids])=>ids.map((id,i)=>{
  const f=index.get(id);
  assert(f&&f.lineage===lineage&&f.tier===tiers[i],id);
  assert(!f.requires,id+' is conditional');
  if(i)assert(f.from.includes(ids[i-1]),id+' missing original parent');
  return {...f,from:i?[ids[i-1]]:[]};
}));
const ids=new Set(forms.map(f=>f.id));
const legacyMap={};
for(const f of source.forms){
  if(ids.has(f.id)) legacyMap[f.id]={to:f.id};
  else if(f.lineage==='any'&&f.tier==='special')legacyMap[f.id]={byLineage:Object.fromEntries(Object.entries(paths).map(([k,v])=>[k,v[3]]))};
  else {
    assert(paths[f.lineage]&&tiers.includes(f.tier),f.id);
    legacyMap[f.id]={to:paths[f.lineage][tiers.indexOf(f.tier)]};
  }
}
assert.equal(ids.size,12);
assert.equal(Object.keys(legacyMap).length,33);
assert.equal(Object.entries(legacyMap).filter(([id,m])=>m.to!==id).length,21);
for(const [id,m] of Object.entries(legacyMap)){
 for(const target of m.to?[m.to]:Object.values(m.byLineage))assert(ids.has(target),id);
}
const write=async(name,value)=>fs.writeFile(path.join(here,name),JSON.stringify(value,null,2)+'\n');
await write('forms.json',{...source,forms});
await write('migration-map.json',{catalogRevision:'three-lineages-v3',originalFormCount:33,playableFormCount:12,paths,legacyMap});
console.log('PASS: 3 lineages, 12 forms, 9 linear evolution links, 21 retired forms, 33/33 migrations covered.');
