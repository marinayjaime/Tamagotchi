/** Pack the original empty architecture drawings and original furniture atlas. */
const sharp=require('sharp'),fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
async function inspect(file){const bytes=await fs.readFile(file),i=await sharp(bytes).metadata();return{file:path.relative(root,file),width:i.width,height:i.height,bytes:bytes.length,alpha:i.hasAlpha,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};}
(async()=>{
 const [forest,sea,stars,atlas]=process.argv.slice(2);assert(atlas,'Four source artwork files required');
 const m=JSON.parse(await fs.readFile(path.join(root,'manifest.json'),'utf8'));m.emptyRooms={};m.furniture={};
 for(const [id,p] of [['mistwood',forest],['pearlcove',sea],['starlitgrove',stars]]){const dest=path.join(root,'assets',id+'-empty.webp');await sharp(p).resize({width:1122,withoutEnlargement:true}).webp({quality:85,effort:6}).toFile(dest);m.emptyRooms[id]=await inspect(dest);}
 const {data,info}=await sharp(atlas).ensureAlpha().raw().toBuffer({resolveWithObject:true}),{width:w,height:h}=info;
 const seen=new Int32Array(w*h),queue=new Int32Array(w*h),components=[];let id=0;
 for(let k=0;k<w*h;k++){if(seen[k]||data[k*4+3]<75)continue;const label=++id;let head=0,tail=0;queue[tail++]=k;seen[k]=label;let minx=w,miny=h,maxx=0,maxy=0;
 while(head<tail){const p=queue[head++],x=p%w,y=(p/w)|0;minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y);for(const [n,ok] of [[p-1,x>0],[p+1,x<w-1],[p-w,y>0],[p+w,y<h-1]])if(ok&&!seen[n]&&data[n*4+3]>=75){seen[n]=label;queue[tail++]=n;}}
 if(tail>2500)components.push({label,area:tail,rect:[minx,miny,maxx-minx+1,maxy-miny+1],cy:(maxy+miny)/2,cx:(maxx+minx)/2});
 }
 // Main silhouette for each of the 12 illustrated objects.
 const main=components.sort((a,b)=>b.area-a.area).slice(0,12).sort((a,b)=>a.cy-b.cy);assert.equal(main.length,12);const types=['bed','sideboard','chair','rug','bookcase','table','trunk','plant','stove','basin','lamp','telescope'];
 await fs.mkdir(path.join(root,'assets','furniture'),{recursive:true});
 for(let r=0;r<3;r++)for(const [c,p] of main.slice(r*4,r*4+4).sort((a,b)=>a.cx-b.cx).entries()){
 const type=types[r*4+c],[x,y,ww,hh]=p.rect,l=Math.max(0,x-3),t=Math.max(0,y-3),W=Math.min(w,x+ww+3)-l,H=Math.min(h,y+hh+3)-t,buf=Buffer.alloc(W*H*4);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const k=(t+j)*w+l+i,off=k*4,d=(j*W+i)*4;let keep=seen[k]===p.label;if(!keep&&data[off+3]>=5)for(let dy=-2;dy<=2&&!keep;dy++)for(let dx=-2;dx<=2;dx++){const sx=l+i+dx,sy=t+j+dy;if(sx>=0&&sx<w&&sy>=0&&sy<h&&seen[sy*w+sx]===p.label){keep=true;break;}}if(keep)data.copy(buf,d,off,off+4);}
 const dest=path.join(root,'assets','furniture',type+'.webp');await sharp(buf,{raw:{width:W,height:H,channels:4}}).webp({quality:88,alphaQuality:100,effort:6}).toFile(dest);m.furniture[type]={...(await inspect(dest)),atlasRect:[l,t,W,H]};console.log(type,p.rect,p.area);
 }
 await fs.writeFile(path.join(root,'manifest.json'),JSON.stringify(m,null,2)+'\n');
})().catch(err=>{console.error(err);process.exit(1)});
