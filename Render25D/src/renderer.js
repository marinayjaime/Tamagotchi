import {cameraBasis,clamp,footprintDepth,footprintCorners} from './camera.js';
import {BIOMES,MATERIALS,lightFor,resolveVisual} from './profiles.js';
const TAU=Math.PI*2;
const bounded=(n,l,h)=>clamp(Number.isFinite(n)?n:l,l,h);
const defaultCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const stableId=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const random=(seed,n)=>{let x=(seed+Math.imul(n+1,0x9e3779b9))|0;x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);return ((x^(x>>>15))>>>0)/4294967296};
function sizeOf(im){return[im.naturalWidth||im.videoWidth||im.width,im.naturalHeight||im.videoHeight||im.height]}
function spriteOf(s){
 if(!s?.image&&!s?.img)throw Error('Missing sprite image');
 const image=s.image??s.img,dim=sizeOf(image),rect=s.rect??[0,0,...dim];
 if(rect.length!==4||rect.some(n=>!Number.isFinite(n))||rect[0]<0||rect[1]<0||rect[2]<=0||rect[3]<=0||rect[0]+rect[2]>dim[0]+.01||rect[1]+rect[3]>dim[1]+.01)throw Error('Invalid sprite source rectangle');
 return {image,rect,revision:s.revision??0,dynamic:!!s.dynamic};
}
function ordered(entries,onDiagnostic){
 // Stable far to near; explicit parent must precede child. No mutation of snapshot.
 const pending=[...entries].sort((a,b)=>a.depth-b.depth||(a.sortBias??0)-(b.sortBias??0)||String(a.id).localeCompare(String(b.id)));
 const ids=new Set(pending.map(e=>e.id)),done=new Set(),out=[];
 while(pending.length){
  let i=pending.findIndex(e=>!e.supportId||done.has(e.supportId)||!ids.has(e.supportId));
  if(i<0){onDiagnostic({code:'SUPPORT_CYCLE',ids:pending.map(e=>e.id)});i=0}
  const [e]=pending.splice(i,1);out.push(e);done.add(e.id);
 }
 return out;
}
export {ordered as depthOrder};
function ellipse(g,camera,x,y,z,w,d,yaw,fn){
 const {p,X,Z}=cameraBasis(camera,x,y,z),c=Math.cos(yaw),s=Math.sin(yaw);
 const A=[(X[0]*c-Z[0]*s)*w/2,(X[1]*c-Z[1]*s)*w/2],B=[(X[0]*s+Z[0]*c)*d/2,(X[1]*s+Z[1]*c)*d/2];
 g.save();g.transform(A[0],A[1],B[0],B[1],p.x,p.y);fn(g);g.restore();
}
function radial(g,color,alpha,inner=.35){
 const r=g.createRadialGradient(0,0,0,0,0,1);r.addColorStop(0,color);r.addColorStop(inner,color);r.addColorStop(1,color+'00');
 g.globalAlpha=alpha;g.fillStyle=r;g.beginPath();g.arc(0,0,1,0,TAU);g.fill();
}
function drawImageBox(g,s,box,flip=false,alpha=1){
 const [sx,sy,sw,sh]=s.rect;
 g.save();g.globalAlpha*=alpha;
 if(flip){g.translate(box.x+box.w,box.y);g.scale(-1,1);g.drawImage(s.image,sx,sy,sw,sh,0,0,box.w,box.h)}
 else g.drawImage(s.image,sx,sy,sw,sh,box.x,box.y,box.w,box.h);
 g.restore();
}
function clipMask(g,mask,w,h,maskCanvas,dpr){
 if(!mask)return;
 if(typeof mask==='function'){
  const c=maskCanvas,m=c.getContext('2d');m.setTransform(1,0,0,1,0,0);m.clearRect(0,0,c.width,c.height);
  m.setTransform(dpr,0,0,dpr,0,0);mask(m,w,h);g.globalCompositeOperation='destination-in';
  g.drawImage(c,0,0,c.width,c.height,0,0,w,h);g.globalCompositeOperation='source-over';return;
 }
 const s=spriteOf(mask.sprite??mask),box=mask.box??{x:0,y:0,w,h};
 g.globalCompositeOperation='destination-in';drawImageBox(g,s,box);g.globalCompositeOperation='source-over';
}
/** Canvas2D 2.5D compositing pipeline. The engine is read-only and has no tick, game state, or input listeners.
 * All entities carry native world positions, actual bitmaps and optional art measurements.
 * Unknown IDs are either explicit calibrated assets or diagnostically marked estimates / strict rejection.
 */
export class Render25D{
 constructor({canvasFactory=defaultCanvas,strict=false,onDiagnostic=()=>{},cacheBudget=256,cacheBytes=24*1024*1024,quality='high'}={}){
  this.canvasFactory=canvasFactory;this.strict=strict;this.report=onDiagnostic;this.cacheBudget=Math.max(1,cacheBudget);this.cacheBytes=Math.max(1024,cacheBytes);this.quality=quality;
  this.cache=new WeakMap();this.lru=new Map();this.usedBytes=0;this.layer=null;this.maskLayer=null;this.hit=[];this.diagnostics=new Set();
 }
 diagnostic(d){const key=d.code+':'+(d.id??d.ids?.join(',')??'');if(this.diagnostics.has(key))return;this.diagnostics.add(key);this.report(d)}
 clearCache(){this.cache=new WeakMap();this.lru.clear();this.usedBytes=0}
 dispose(){this.clearCache();this.layer=null;this.maskLayer=null;this.hit=[];}
 /** Cache only prepared paint/alpha crops, never full atlas copies; image key weakly held. */
 _prepare(sprite,kind,color){
  const key=sprite.rect.join(',')+':'+kind+':'+color+':'+sprite.revision;
  let m=this.cache.get(sprite.image);if(!sprite.dynamic&&m?.has(key)){const hit=m.get(key);this.lru.delete(hit);this.lru.set(hit,{map:m,key});return hit;}
  if(!m){m=new Map();this.cache.set(sprite.image,m)}
  const [sx,sy,sw,sh]=sprite.rect,limit=kind==='alpha'?192:320,r=Math.min(1,limit/Math.max(sw,sh)),w=Math.max(1,Math.ceil(sw*r)),h=Math.max(1,Math.ceil(sh*r));
  const canvas=this.canvasFactory(w,h);canvas.width=w;canvas.height=h;
  const g=canvas.getContext('2d',{willReadFrequently:kind==='alpha'});g.drawImage(sprite.image,sx,sy,sw,sh,0,0,w,h);
  if(kind==='silhouette'){g.globalCompositeOperation='source-in';g.fillStyle=color;g.fillRect(0,0,w,h)}
  if(kind==='tint'){
   // Multiply/screen the colour, then restore ORIGINAL alpha: no opaque rectangles.
   const rgb=color.split(',').map(Number);
   g.globalCompositeOperation='multiply';g.fillStyle='rgb('+rgb.map(v=>Math.round(Math.min(1,v)*255)).join(',')+')';g.fillRect(0,0,w,h);
   const boost=rgb.map(v=>Math.round(Math.max(0,v-1)*255));if(boost.some(Boolean)){g.globalCompositeOperation='screen';g.fillStyle='rgb('+boost.join(',')+')';g.fillRect(0,0,w,h)}
   g.globalCompositeOperation='destination-in';g.drawImage(sprite.image,sx,sy,sw,sh,0,0,w,h);
  }
  g.globalCompositeOperation='source-over';
  const s={image:canvas,rect:[0,0,w,h]};
  if(kind==='alpha'){try{s.alpha=g.getImageData(0,0,w,h).data}catch{this.diagnostic({code:'ALPHA_READ_UNAVAILABLE'});s.alpha=null}}
  const bytes=w*h*(kind==='alpha'?8:4);
  while(!sprite.dynamic&&this.lru.size&&(this.lru.size>=this.cacheBudget||this.usedBytes+bytes>this.cacheBytes)){
   const [old,entry]=this.lru.entries().next().value;entry.map.delete(entry.key);this.lru.delete(old);this.usedBytes-=old.bytes;
  }
  if(!sprite.dynamic&&bytes<=this.cacheBytes){s.bytes=bytes;m.set(key,s);this.lru.set(s,{map:m,key});this.usedBytes+=bytes}return s;
 }
 _project(entity,frame){
  if(entity.visible===false)return null;
  const {camera}=frame,raw=resolveVisual(entity,{strict:this.strict,onDiagnostic:d=>this.diagnostic(d)}),x=entity.x,z=entity.z,y=entity.y??0;
  if(![x,y,z].every(Number.isFinite))throw Error('Invalid world position '+entity.id);
  if(!entity.id)throw Error('Stable entity id required');
  const yaw=entity.yaw??0;if(!Number.isFinite(yaw))throw Error('Invalid yaw '+entity.id);
  const sprite=spriteOf(entity.sprite),ratio=sprite.rect[2]/sprite.rect[3],basis=cameraBasis(camera,x,y,z);
  const footprint=raw.footprint,kind=raw.kind,anchor=entity.anchor??raw.anchor;
  if(!anchor||anchor.length!==2||anchor.some(v=>!Number.isFinite(v)||v<0||v>1))throw Error('Invalid anchor '+entity.id);
  const scale=entity.scale??1;if(!Number.isFinite(scale)||scale<=0)throw Error('Invalid scale');
  const fp=footprint.map(v=>v*scale);
  const worldCorners=footprintCorners(x,z,fp[0],fp[1],yaw).map(([a,b])=>camera.project(a,y,b));
  const minY=Math.min(...worldCorners.map(p=>p.y)),maxY=Math.max(...worldCorners.map(p=>p.y));
  // An angled illustration shows both height and a part of its footprint, not merely
  // its upright Y dimension. Preserve aspect ratio; allow measured overrides.
  const projectedDepth=Math.max(0,maxY-minY),projectedWidth=Math.max(...worldCorners.map(p=>p.x))-Math.min(...worldCorners.map(p=>p.x));
  let h=raw.height*scale*basis.scale+(['solid','plant','post','stone'].includes(kind)?projectedDepth*.50:0),w=h*ratio;
  // Flat painted sprites already have their perspective baked in. For native top-down ground art
  // use the explicit groundTexture branch: no double flattening of the V5 angled rugs.
  if(kind==='ground'||kind==='water'){
   const corners=footprintCorners(x,z,fp[0],fp[1],yaw).map(([a,b])=>camera.project(a,y,b));
   const span=Math.max(...corners.map(p=>p.x))-Math.min(...corners.map(p=>p.x));
   w=span;h=w/ratio;
  }
  // The footprint is the scale contract. Prevent a tall/near-frontal illustration
  // from stretching three times wider than its allotted native grid tiles.
  if(['solid','post','stone','plant'].includes(kind)&&!raw.preserveArtSize){
   const cap=projectedWidth*(raw.overhang??(kind==='plant'?1.65:1.18));
   const min=projectedWidth*(kind==='solid'?.70:kind==='stone'?.62:0);
   if(cap>0){w=clamp(w,Math.min(min,cap),cap);h=w/ratio}
  }
  if(Number.isFinite(raw.width)){w=raw.width*basis.scale*scale;h=w/ratio}
  if(entity.pixelSize){[w,h]=entity.pixelSize;if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)throw Error('Invalid pixelSize')}
  // The bottom edge of an angled floor sprite describes the front of its base,
  // not its world centre. Explicit art anchors are measured centre anchors.
  const footOffset=(!entity.anchor&&!raw.measuredAnchor&&['solid','plant','post','stone'].includes(kind))?
   Math.max(0,maxY-basis.p.y)*.65:0;
  let box={x:basis.p.x-w*(entity.flip?1-anchor[0]:anchor[0]),y:basis.p.y+footOffset-h*anchor[1],w,h};
  if(entity.screenBox){
   const b=entity.screenBox;
   if(![b.x,b.y,b.w,b.h].every(Number.isFinite)||b.w<=0||b.h<=0)throw Error('Invalid authored screen box');
   box={...b};
  }
  const groundY=entity.groundY??0;if(!Number.isFinite(groundY))throw Error('Invalid terrain elevation');
  const front=footprintDepth(camera,{x,z,footprint:fp,yaw});
  const depth=entity.depth??(kind==='actor'?basis.p.depth:front);
  if(!Number.isFinite(depth))throw Error('Invalid depth');
  const material=entity.material??frame.materialAt?.(x,z)??BIOMES[frame.biome].material;
  if(!MATERIALS[material])throw Error('Unknown material '+material);
  if(entity.groundTexture&&kind!=='ground')throw Error('A ground texture needs ground kind');
  return {...entity,x,y,z,yaw,visual:raw,kind,fp,scale,basis,box,sprite,anchor,footOffset,depth,groundY,material,alpha:bounded(entity.alpha??1,0,1)};
 }
 _groundTexture(g,e,frame,sprite){
  const corners=footprintCorners(e.x,e.z,e.fp[0],e.fp[1],e.yaw).map(([a,b])=>frame.camera.project(a,e.y,b)),a=corners[0],b=corners[1],d=corners[3];
  g.save();g.globalAlpha*=e.alpha;g.transform(b.x-a.x,b.y-a.y,d.x-a.x,d.y-a.y,a.x,a.y);
  g.drawImage(sprite.image,...sprite.rect,0,0,1,1);g.restore();
 }
 _contact(g,e,frame,light){
  if(e.kind==='ground'||e.kind==='water'||e.kind==='wall'||e.kind==='surface'||e.material==='water'||e.contact===false)return;
  const mat=MATERIALS[e.material],delta=Math.max(0,e.y-e.groundY),strength=Math.exp(-delta*2.7),[w,d]=e.fp;
  if(delta>.50)return;
  // Soil compression is deliberately smaller than the footprint; no uniform halo.
  if(!['none','snow'].includes(mat.detail)&&e.kind!=='actor'){
   ellipse(g,frame.camera,e.x,e.groundY,e.z,w*1.10,d*1.10,e.yaw,q=>radial(q,mat.soil,.12*strength*e.alpha));
  }
  ellipse(g,frame.camera,e.x,e.groundY,e.z,w*1.10,d*1.14,e.yaw,q=>radial(q,mat.shadow,.19*strength*e.alpha));
  ellipse(g,frame.camera,e.x,e.groundY,e.z,w*.76,d*.78,e.yaw,q=>radial(q,mat.shadow,.30*strength*e.alpha,.25));
  // Discrete footing for multi-legged furniture and two-pole structures; authored
  // contact points can override these visual estimates, not collision footprints.
  for(const [u,v,rx=.22,rz=.22] of e.visual.contacts??[]){
   const c=Math.cos(e.yaw),s=Math.sin(e.yaw),a=u*w,b=v*d;
   ellipse(g,frame.camera,e.x+a*c+b*s,e.groundY,e.z-a*s+b*c,w*rx,d*rz,e.yaw,q=>radial(q,mat.shadow,.44*strength*e.alpha,.22));
  }
  if(e.kind==='actor'||e.detail===false||mat.detail==='none'||this.quality==='low')return;
  // Stable tiny material-specific ground marks: concentric patch, never detached stickers.
  const seed=stableId(e.id),count=Math.min(20,Math.max(4,Math.round((w+d)*4)));
  g.save();
  for(let i=0;i<count;i++){
   const angle=random(seed,i*4)*TAU,k=.46+random(seed,i*4+1)*.14;
   const a=Math.cos(angle)*w*k,b=Math.sin(angle)*d*k,c=Math.cos(e.yaw),s=Math.sin(e.yaw);
   const x=e.x+a*c+b*s,z=e.z-a*s+b*c,p=frame.camera.project(x,e.groundY,z);
   const r=clamp(e.basis.scale*(.012+random(seed,i*4+2)*.018),.45,2);
   g.globalAlpha=(.15+random(seed,i*4+3)*.10)*strength*e.alpha;g.fillStyle=i%3===0?mat.edge:mat.soil;
   g.beginPath();g.ellipse(p.x,p.y,r,Math.max(.4,r*.47),angle,0,TAU);g.fill();
  }
  g.restore();
 }
 _shadow(g,e,frame,light){
  if(['ground','water','wall','surface'].includes(e.kind)||e.material==='water'||e.castShadow===false||!light.opacity||e.box.w<1)return;
  const {camera}=frame,shade=MATERIALS[e.material].shadow,im=this._prepare(e.sprite,'silhouette',shade),[,,sw,sh]=im.rect;
  const loft=Math.max(0,e.y-e.groundY),direction=light.direction,
   start=camera.project(e.x+direction[0]*light.length*loft,e.groundY,e.z+direction[1]*light.length*loft),
   top=camera.project(e.x+direction[0]*light.length*(loft+e.visual.height*e.scale),e.groundY,e.z+direction[1]*light.length*(loft+e.visual.height*e.scale));
  let vx=top.x-start.x,vy=top.y-start.y;
  // Prevent a long or nearly edge-on cast from flattening into a single dark line.
  const span=Math.hypot(vx,vy),max=Math.max(e.box.w,e.box.h)*1.75;if(span>max){vx*=max/span;vy*=max/span}
  if(Math.abs(vy)<e.box.h*.05)vy=(vy<0?-1:1)*e.box.h*.05;
  const width=e.box.w,ax=e.flip?1-e.anchor[0]:e.anchor[0],ay=e.anchor[1];
  // The object's foot pixel remains at the projected light offset; top pixels travel farther on the ground.
  const passes=this.quality==='low'?[[0,0,1]]:[[0,0,.60],[-1,-.5,.20],[1,.5,.20]];
  for(const [dx,dy,a] of passes){
   g.save();g.globalAlpha=light.opacity*a*e.alpha;const blur=clamp(e.basis.scale*.025*light.softness,.6,3.8);
   g.translate(start.x+dx*blur,start.y+e.footOffset+dy*blur);g.transform(width,0,-vx,-vy,0,0);g.translate(-ax,-ay);
   if(e.flip){g.translate(1,0);g.scale(-1,1)}
   g.drawImage(im.image,0,0,sw,sh,0,0,1,1);g.restore();
  }
 }
 _paint(g,e,frame,light){
  let sprite=e.sprite;
  if(e.lit!==false){
   const rgb=light.ambient.map(v=>Math.round(v*20)/20);
   if(rgb.some(v=>Math.abs(v-1)>.02))sprite=this._prepare(sprite,'tint',rgb.join(','));
  }
  if(e.groundTexture)this._groundTexture(g,e,frame,sprite);else drawImageBox(g,sprite,e.box,e.flip,e.alpha);
 }
 _surfaceShadow(g,e,frame){
  if(e.kind!=='surface'||!e.supportId||e.contact===false)return;
  // Support contact lives at the host surface elevation, not on the terrain.
  const [w,d]=e.fp;ellipse(g,frame.camera,e.x,e.y,e.z,w*1.05,d*1.12,e.yaw,q=>radial(q,MATERIALS[e.material].shadow,.19*e.alpha));
 }
 /** Render from an immutable snapshot. Draw background at matching camera/viewport, then ground,
  * terrain shadows clipped to land, then sprites/occluders in depth order. Foreground may be baked
  * only into a separate alpha layer, never the inseparable original background.
  */
 render(ctx,frame){
  const {width:w,height:h,camera,biome}=frame,dpr=bounded(frame.dpr??1,.5,3);
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1||!camera?.project||!BIOMES[biome])throw Error('Invalid render frame');
  const light=lightFor(biome,frame.phase,frame.weather,frame.light),entities=[...(frame.entities??[]),...(frame.occluders??[]).map(e=>({...e,occluder:true}))],ids=new Set();
  const projected=[];
  for(const e of entities){
   if(ids.has(e.id))throw Error('Duplicate entity id '+e.id);ids.add(e.id);
   try{const p=this._project(e,frame);if(p)projected.push(p)}catch(err){this.diagnostic({code:'INVALID_ASSET',id:e.id,error:err.message});if(this.strict)throw err}
  }
  const visible=projected.filter(e=>e.box.x+e.box.w>=-w*.1&&e.box.x<=w*1.1&&e.box.y+e.box.h>=-h*.1&&e.box.y<=h*1.1);
  const grounds=ordered(visible.filter(e=>e.kind==='ground'||e.kind==='water'),d=>this.diagnostic(d));
  const solid=ordered(visible.filter(e=>e.kind!=='ground'&&e.kind!=='water'),d=>this.diagnostic(d));
  ctx.save();try{ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  if(typeof frame.background==='function')frame.background(ctx,w,h,frame);
  else if(frame.background){const s=spriteOf(frame.background.sprite??frame.background);drawImageBox(ctx,s,frame.background.box??{x:0,y:0,w,h});}
  // Floor coverings, ponds and other low flat parts lie below cast shadows.
  for(const e of grounds)this._paint(ctx,e,frame,light);
  if(!this.layer)this.layer=this.canvasFactory(Math.ceil(w*dpr),Math.ceil(h*dpr));
  if(this.layer.width!==Math.ceil(w*dpr)||this.layer.height!==Math.ceil(h*dpr)){this.layer.width=Math.ceil(w*dpr);this.layer.height=Math.ceil(h*dpr)}
  const g=this.layer.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  // All casts are drawn before contacts, never shadowing a front sprite as a 2D screen overlay.
  for(const e of solid)this._shadow(g,e,frame,light);
  for(const e of solid)this._contact(g,e,frame,light);
  if(typeof frame.groundMask==='function'){
   if(!this.maskLayer)this.maskLayer=this.canvasFactory(this.layer.width,this.layer.height);
   if(this.maskLayer.width!==this.layer.width||this.maskLayer.height!==this.layer.height){this.maskLayer.width=this.layer.width;this.maskLayer.height=this.layer.height;}
  }
  clipMask(g,frame.groundMask,w,h,this.maskLayer,dpr);ctx.drawImage(this.layer,0,0,this.layer.width,this.layer.height,0,0,w,h);
  for(const e of solid){this._surfaceShadow(ctx,e,frame);this._paint(ctx,e,frame,light)}
  if(frame.foreground){if(typeof frame.foreground==='function')frame.foreground(ctx,w,h,frame);else drawImageBox(ctx,spriteOf(frame.foreground.sprite??frame.foreground),frame.foreground.box??{x:0,y:0,w,h})}
  }finally{ctx.restore()}this.hit=[...grounds,...solid];
  return {drawn:this.hit.length,order:this.hit.map(e=>e.id),light,missing:this.diagnostics.size};
 }
 /** Alpha-aware picking, frontmost first. Foreground art that is not interactive can still occlude. */
 pick(x,y,{alphaThreshold=35}={}){
  for(const e of [...this.hit].reverse()){
   if(e.alpha<=.08)continue;const b=e.box;
   if(e.groundTexture)continue; // actual native ground/placement hit tests remain authoritative
   if(x<b.x||x>b.x+b.w||y<b.y||y>b.y+b.h)continue;
   const sample=this._prepare(e.sprite,'alpha',''),[,,w,h]=sample.rect;
   let u=(x-b.x)/b.w;if(e.flip)u=1-u;
   const xx=clamp(Math.floor(u*w),0,w-1),yy=clamp(Math.floor((y-b.y)/b.h*h),0,h-1);
   if(sample.alpha&&sample.alpha[(yy*w+xx)*4+3]<alphaThreshold)continue;
   if((e.occluder||e.occludesPick)&&e.interactive!==true)return null;
   if(e.interactive!==false)return {id:e.id,kindId:e.kindId??e.id,x:e.x,z:e.z};
  }
  return null;
 }
}
