/**
 * Technical atlas packing of original generated images. One ID = one authored
 * object, never tinted substitutes. 5 columns x 3 rows. Preserves RGB and
 * alpha edges of significant connected silhouettes, dropping stray specks.
 * Usage: node scripts/pack-catalog.cjs 1 <atlas.png>
 */
const sharp=require('sharp'),fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'assets','full','catalog');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
async function connected(data,w,h){
 const index=new Int32Array(w*h),queue=new Int32Array(w*h),components=[];let label=0;
 for(let k=0;k<w*h;k++){
  if(index[k]||data[k*4+3]<45)continue;const id=++label;let head=0,tail=0;queue[tail++]=k;index[k]=id;
  let l=w,t=h,r=0,b=0,sumX=0,sumY=0;
  while(head<tail){
   const p=queue[head++],x=p%w,y=Math.floor(p/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);sumX+=x;sumY+=y;
   for(const [n,ok] of [[p-1,x>0],[p+1,x<w-1],[p-w,y>0],[p+w,y<h-1]])if(ok&&!index[n]&&data[n*4+3]>=45){index[n]=id;queue[tail++]=n;}
  }
  if(tail>=20)components.push({id,l,t,r,b,area:tail,cx:sumX/tail,cy:sumY/tail});
 }
 return {index,components};
}
(async()=>{
 const n=Number(process.argv[2]),source=process.argv[3];assert(n>=1&&n<=10&&source);
 const rules=JSON.parse(await fs.readFile(path.join(root,'assets','full','catalog-rules.json'),'utf8'));
 const items=rules.items.filter(v=>v.atlas===n);assert.equal(items.length,15);
 const {data,info}=await sharp(source).ensureAlpha().raw().toBuffer({resolveWithObject:true}),{width:w,height:h}=info;
 const {index,components}=await connected(data,w,h);
 // Use centroid to retain components that extend slightly across a guide line.
 const by=Array.from({length:15},()=>[]);
 for(const c of components){const cell=Math.min(2,Math.floor(c.cy*3/h))*5+Math.min(4,Math.floor(c.cx*5/w));by[cell].push(c);}
 const W=1650,H=1080,CW=W/5,CH=H/3,pieces=[],metadata={atlas:n,file:'assets/full/catalog/atlas-'+String(n).padStart(2,'0')+'.webp',width:W,height:H,items:{}};
 for(let i=0;i<15;i++){
  const group=by[i].sort((a,b)=>b.area-a.area);assert(group.length&&group[0].area>500,'Missing object '+items[i].id+' at cell '+i);
  const major=group.filter(c=>c.area>=Math.max(28,group[0].area*.005));
  const l=Math.max(0,Math.min(...major.map(c=>c.l))-3),t=Math.max(0,Math.min(...major.map(c=>c.t))-3);
  const r=Math.min(w,Math.max(...major.map(c=>c.r))+4),b=Math.min(h,Math.max(...major.map(c=>c.b))+4);
  const sw=r-l,sh=b-t,labels=new Set(major.map(c=>c.id)),buf=Buffer.alloc(sw*sh*4);
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
   const k=(y+t)*w+x+l,off=k*4;let keep=labels.has(index[k]);
   if(!keep&&data[off+3]>=5)for(let dy=-2;dy<=2&&!keep;dy++)for(let dx=-2;dx<=2;dx++){
    const qx=x+l+dx,qy=y+t+dy;if(qx>=0&&qx<w&&qy>=0&&qy<h&&labels.has(index[qy*w+qx])){keep=true;break;}
   }
   if(keep)data.copy(buf,(y*sw+x)*4,off,off+4);
  }
  const {data:png,info:out}=await sharp(buf,{raw:{width:sw,height:sh,channels:4}}).resize({width:CW-12,height:CH-12,fit:'inside',withoutEnlargement:true}).png().toBuffer({resolveWithObject:true});
  const left=(i%5)*CW+Math.floor((CW-out.width)/2),top=Math.floor(i/5)*CH+Math.floor((CH-out.height)/2);
  pieces.push({input:png,left,top});metadata.items[items[i].id]={rect:[left,top,out.width,out.height],sourceRect:[l,t,sw,sh],area:major.reduce((total,c)=>total+c.area,0)};
  console.log(items[i].id,sw+'x'+sh,major.length);
 }
 await fs.mkdir(dir,{recursive:true});
 const png=await sharp({create:{width:W,height:H,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(pieces).png().toBuffer();
 const out=await sharp(png).webp({quality:90,alphaQuality:100,effort:5}).toBuffer();metadata.bytes=out.length;metadata.sha256=sha(out);
 await fs.writeFile(path.join(root,metadata.file),out);await fs.writeFile(path.join(dir,'atlas-'+String(n).padStart(2,'0')+'.json'),JSON.stringify(metadata,null,2)+'\n');
})().catch(err=>{console.error(err);process.exit(1)});
