/** Technical asset packer (Node + sharp). Drawings are original generated illustrations;
 * preserve RGB and antialiasing while packing, remove tiny disconnected alpha specks,
 * make WebP runtime derivatives, and record the precise 12 sprite bounds.
 * Usage: node scripts/pack-assets.cjs <forest.png> <sea.png> <stars.png> <atlas.png>
 */
const sharp=require('sharp');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
async function componentLabels(data,w,h,threshold=64){
 const seen=new Int32Array(w*h),queue=new Int32Array(w*h),components=[];let label=0;
 for(let k=0;k<w*h;k++){
  if(seen[k]||data[k*4+3]<threshold)continue;
  const id=++label;let head=0,tail=0;queue[tail++]=k;seen[k]=id;let minx=w,miny=h,maxx=0,maxy=0;
  while(head<tail){
   const p=queue[head++],x=p%w,y=(p/w)|0;minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y);
   for(const [n,ok] of [[p-1,x>0],[p+1,x<w-1],[p-w,y>0],[p+w,y<h-1]])if(ok&&!seen[n]&&data[n*4+3]>=threshold){seen[n]=id;queue[tail++]=n;}
  }
  if(tail>2500)components.push({id,area:tail,rect:[minx,miny,maxx-minx+1,maxy-miny+1],cy:(miny+maxy)/2,cx:(minx+maxx)/2});
 }
 return {seen,components}
}
async function inspect(file){const bytes=await fs.readFile(file),i=await sharp(bytes).metadata();return{file:path.relative(root,file),width:i.width,height:i.height,bytes:bytes.length,alpha:i.hasAlpha,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};}
(async()=>{
 const [forest,sea,stars,atlas]=process.argv.slice(2);assert(atlas,'Four source artwork files required');
 const output={version:4,kind:'paperwood2d',rooms:{},creatures:{},source:'Original generated 2D artwork; technical atlas extraction/encoding only. No assets from the reference game.'};
 for(const [id,p] of [['mistwood',forest],['pearlcove',sea],['starlitgrove',stars]]){
  const destination=path.join(root,'assets',id+'.webp');await sharp(p).resize({width:1122,withoutEnlargement:true}).webp({quality:86,effort:6}).toFile(destination);output.rooms[id]=await inspect(destination);
 }
 const {data,info}=await sharp(atlas).ensureAlpha().raw().toBuffer({resolveWithObject:true}),{width:w,height:h}=info;
 let {seen,components}=await componentLabels(data,w,h);
 assert.equal(components.length,12,'Expected exactly 12 separate opaque figures');
 const rows=[[],[],[]];
 // Center of any figure is in the corresponding third; order by horizontal center.
 components.forEach(p=>rows[Math.min(2,Math.floor(p.cy/h*3))].push(p));
 for(const row of rows){assert.equal(row.length,4);row.sort((a,b)=>a.cx-b.cx);}
 const ids=[['brumin','hojuelo','helechin','brumel'],['nacarin','burbujel','espumela','nacaro'],['lucin','chispin','cometin','luminza']];
 for(let r=0;r<3;r++)for(let c=0;c<4;c++){
  const p=rows[r][c],id=ids[r][c],[x,y,ww,hh]=p.rect,pad=3,l=Math.max(0,x-pad),t=Math.max(0,y-pad),R=Math.min(w,x+ww+pad),B=Math.min(h,y+hh+pad);
  const W=R-l,H=B-t,buf=Buffer.alloc(W*H*4);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const k=(t+j)*w+l+i,off=k*4,d=(j*W+i)*4;let keep=seen[k]===p.id;
   // Retain original sub-threshold anti-aliased edges within a two-pixel dilation of the silhouette.
   if(!keep&&data[off+3]>=5)for(let dy=-2;dy<=2&&!keep;dy++)for(let dx=-2;dx<=2;dx++){
    const sx=l+i+dx,sy=t+j+dy;if(sx>=0&&sx<w&&sy>=0&&sy<h&&seen[sy*w+sx]===p.id){keep=true;break;}
   }
   if(keep)data.copy(buf,d,off,off+4);
  }
  const dest=path.join(root,'assets','creatures',id+'.webp');await sharp(buf,{raw:{width:W,height:H,channels:4}}).webp({quality:90,alphaQuality:100,effort:6}).toFile(dest);
  output.creatures[id]={...(await inspect(dest)),atlasRect:[l,t,W,H],lineage:['brumal','nacar','lucero'][r],stage:c};
 }
 await fs.writeFile(path.join(root,'manifest.json'),JSON.stringify(output,null,2)+'\n');
 console.log('Packed',Object.keys(output.rooms).length,'original rooms and',Object.keys(output.creatures).length,'transparent original sprites.');
})().catch(err=>{console.error(err);process.exit(1)});
