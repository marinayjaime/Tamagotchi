const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),json=async p=>JSON.parse(await fs.readFile(path.join(root,p),'utf8'));
(async()=>{
 const rules=await json('assets/full/catalog-rules.json'),catalog=await Promise.all(Array.from({length:10},(_,i)=>json('assets/full/catalog/atlas-'+String(i+1).padStart(2,'0')+'.json'))),surfaces=await json('assets/full/surfaces/surfaces.json'),scenes=await Promise.all(['mistwood','pearlcove','starlitgrove'].flatMap(b=>['complete','garden'].map(s=>json('assets/full/scenes/'+b+'-'+s+'.json'))));
 const ids=catalog.flatMap(a=>Object.keys(a.items));assert.equal(ids.length,150);assert.equal(new Set(ids).size,150);assert.deepEqual([...ids].sort(),rules.items.map(x=>x.id).sort());
 for(const e of [...catalog,surfaces,...scenes]){const data=await fs.readFile(path.join(root,e.file));assert.equal(data.length,e.bytes);assert.equal(crypto.createHash('sha256').update(data).digest('hex'),e.sha256);}
 const manifest={version:5,sourceCommit:rules.sourceCommit,catalog,surfaces,scenes};
 await fs.writeFile(path.join(root,'assets/full/manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 console.log('Manifest: 150 sprites, 20 surfaces, 6 scenes, '+[...catalog,surfaces,...scenes].reduce((s,a)=>s+a.bytes,0)+' bytes');
})().catch(err=>{console.error(err);process.exit(1)});
