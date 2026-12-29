/** Regenerate the exact layer maps from editable geometry.json. Requires Node + sharp. */
const fs=require('fs'),path=require('path'),sharp=require('sharp');
const root=__dirname,book=JSON.parse(fs.readFileSync(path.join(root,'geometry.json'))),[W,H]=book.canvas,N=W*H;
const abs=p=>path.join(root,p);
async function raster(poly){const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'"><polygon fill="white" points="'+poly.map(p=>p.join(',')).join(' ')+'"/></svg>');return sharp(svg).ensureAlpha().raw().toBuffer().then(b=>{let m=new Uint8Array(N);for(let i=0;i<N;i++)m[i]=b[i*4+3]>=128?255:0;return m;});}
function footAt(points,x){let s=points.slice().sort((a,b)=>a[0]-b[0]);if(x<=s[0][0])return s[0][1];for(let j=1;j<s.length;j++)if(x<=s[j][0])return s[j-1][1]+(s[j][1]-s[j-1][1])*(x-s[j-1][0])/(s[j][0]-s[j-1][0]);return s.at(-1)[1];}
function code(v){return Math.max(1,Math.min(254,Math.round(v/H/book.depthReach*253)+1));}
function rgb(m){let out=Buffer.alloc(N*3);for(let i=0;i<N;i++)out[i*3]=out[i*3+1]=out[i*3+2]=m[i];return out;}
async function save(m,p,webp=false){const im=sharp(rgb(m),{raw:{width:W,height:H,channels:3}});await (webp?im.webp({lossless:true,effort:4}):im.png({compressionLevel:9})).toFile(abs(p));}
(async()=>{let report={};for(const [id,d] of Object.entries(book.homes)){const src=await sharp(abs(d.plateFile)).ensureAlpha().raw().toBuffer({resolveWithObject:true});if(src.info.width!==W||src.info.height!==H)throw Error('wrong plate size '+id);const dep=new Uint8Array(N);for(let i=0;i<N;i++)dep[i]=src.data[i*4+3]>=10?255:0;const overlays=new Uint8Array(N);for(const shape of d.foreground){const mask=await raster(shape.polygon),codes=Array.from({length:W},(_,x)=>code(footAt(shape.foot,x)));for(let i=0;i<N;i++)if(mask[i]&&src.data[i*4+3]>=32){dep[i]=codes[i%W];overlays[i]=255;}}
const plan=await raster(d.projectedFloor),floor=await raster(d.paintedFloor),wall=new Uint8Array(N);for(const p of Object.values(d.projectedWalls)){const m=await raster(p);for(let i=0;i<N;i++)if(m[i])wall[i]=255;}let total=0,painted=0,blocked=0,transparent=0;for(let i=0;i<N;i++){if(floor[i]&&(overlays[i]||src.data[i*4+3]<32))floor[i]=0;if(plan[i]){total++;if(floor[i])painted++;if(overlays[i])blocked++;if(src.data[i*4+3]<32)transparent++;}}
 await save(dep,d.depthMask,true);await save(plan,d.planMask);await save(floor,d.paintedFloorMask);await save(wall,'masks/walls_'+id+'.png');
 const pct=n=>Math.round(n/total*10000)/100;
 report[id]={planPixels:total,insidePaintedFloorPercent:pct(painted),foregroundOverlapPercent:pct(blocked),transparentPercent:pct(transparent),doorOnPaintedFloor:!!floor[d.plate.door[1]*W+d.plate.door[0]],wallMask:'masks/walls_'+id+'.png'};
 console.log(id,report[id]);}
 fs.writeFileSync(abs('VALIDATION.json'),JSON.stringify(report,null,2)+'\n');
})().catch(err=>{console.error(err);process.exit(1)});
