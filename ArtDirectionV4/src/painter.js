import {resolveForm,FORMS} from './catalog.js';
import {SCENES} from './scenes.js';
import {FURNITURE,furnitureFile,defaultFurniture} from './furniture.js';
import {clamp,dist,lerp,clampPolygon,routeInside,fitImage,toScreen,fromScreen,worldToRoom,roomToWorld} from './geometry.js';
const BASE=new URL('../',import.meta.url);
const assets=new Map();
const TAU=Math.PI*2;
const imageCache=(file)=>{
 if(!assets.has(file))assets.set(file,new Promise((resolve,reject)=>{
  const img=new Image();img.decoding='async';img.onload=()=>resolve(img);img.onerror=()=>{assets.delete(file);reject(new Error('No se pudo cargar '+file))};img.src=new URL(file,BASE).href;
 }));
 return assets.get(file);
};
const path=(g,d,fill,outline,sw=1.5)=>{const p=new Path2D(d);if(fill){g.fillStyle=fill;g.fill(p)}if(outline){g.strokeStyle=outline;g.lineWidth=sw;g.stroke(p)}};
export function paintObject(g,type,x,y,scale=1,t=0,phase='day'){
 g.save();g.translate(x,y);g.scale(scale,scale);g.lineCap='round';g.lineJoin='round';
 const ink='#654a3b',cream='#e9dcba',wood='#c7a375',sage='#80915d',aqua='#8eb9b6';
 g.fillStyle='#58402c24';g.beginPath();g.ellipse(0,0,15,5,0,0,TAU);g.fill();
 if(type==='bowl'||type==='water'){
  path(g,'M-19 -9 Q-17 1 0 2 Q17 1 19 -9 Z',type==='water'?aqua:wood,ink);path(g,'M-19 -9 Q0 -17 19 -9 Q0 0 -19 -9 Z',cream,ink);
  path(g,'M-14 -9 Q0 -14 14 -9 Q0 -4 -14 -9 Z',type==='water'?'#75a7ad':'#bd845a',ink,1);
  if(type==='bowl')for(let i=0;i<5;i++){g.beginPath();g.ellipse(-10+i*5,-9-Math.sin(i*1.7)*1.3,2.4,1.8,0,0,TAU);g.fillStyle=i%2?'#da9a68':'#c8795e';g.fill();g.strokeStyle=ink;g.lineWidth=.85;g.stroke();}
  if(type==='water')path(g,'M-9 -10 Q-3 -12 3 -10',null,'#e1ead5',1.2);
 } else if(type==='ball'){
  const by=-7-Math.abs(Math.sin(t*5))*9;g.translate(0,by);g.rotate(t*2.7);g.beginPath();g.arc(0,0,11,0,TAU);g.fillStyle='#c9856e';g.fill();g.strokeStyle=ink;g.lineWidth=1.8;g.stroke();path(g,'M-10 -3 Q-3 -4 5 10 L9 6 Q1 -6 -6 -9 Z',cream,ink,1);
 } else if(type==='plant'){
  path(g,'M-10 -13 L-7 0 Q0 3 7 0 L10 -13 Z','#bd8766',ink);path(g,'M-11 -13 Q0 -17 11 -13 Q0 -8 -11 -13 Z','#a77c58',ink);
  path(g,'M0 -13 Q-1 -24 2 -31',null,ink,1.3);path(g,'M0 -19 Q-16 -21 -13 -30 Q-2 -31 0 -19 Z',sage,ink);path(g,'M1 -22 Q17 -35 17 -24 Q11 -18 1 -22 Z','#95aa70',ink);
 }
 g.restore();
}
export function spriteFile(id){return 'assets/creatures/'+id+'.webp';}
export const FOOT_Y={chispin:.88,cometin:.88,luminza:.86};
export class PainterStage {
 constructor(canvas,{onIntent=()=>{},onFrame=()=>{},onError=()=>{},preview=true,manual=false}={}){
  if(!canvas)throw new Error('Canvas required');
  this.canvas=canvas;this.g=canvas.getContext('2d',{alpha:false,desynchronized:true});this.onIntent=onIntent;this.onFrame=onFrame;this.onError=onError;this.preview=preview;
  this.scene=null;this.background=null;this.sprite=null;this.form=null;this.actualForm=null;this.pos=[.5,.55];this.path=[];this.phase='day';this.zoom=1;this.pan=[0,0];this.flip=1;this.clip='Idle';this.clipTime=0;this.effects=[];this.props=[];this.furniture=[];this.furnitureImages=new Map();this.editable=false;this.editing=false;this.selected=null;this.action=null;this.frameState=null;this.visible=true;this.disposed=false;this.paused=false;
  this.motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;this.last=null;this.clock=0;
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);this.resize();
  this.bind();if(!manual)this.raf=requestAnimationFrame(t=>this.tick(t));
 }
 resize(){
  const r=this.canvas.getBoundingClientRect();const dpr=Math.min(devicePixelRatio||1,2);
  this.width=r.width;this.height=r.height;this.dpr=dpr;const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}
  this.updateTransform();
 }
 updateTransform(){
  if(!this.background)return;
  const base=fitImage(this.width,this.height,this.background.naturalWidth,this.background.naturalHeight,this.zoom,this.pan);
  const maxX=Math.max(0,(base.w-this.width)/2),maxY=Math.max(0,(base.h-this.height)/2);
  this.pan=[clamp(this.pan[0],-maxX,maxX),clamp(this.pan[1],-maxY,maxY)];
  this.transform=fitImage(this.width,this.height,this.background.naturalWidth,this.background.naturalHeight,this.zoom,this.pan);
 }
 async setScene(id,{editable=this.editable,furniture=null}={}){
  const scene=SCENES[id];if(!scene)throw new Error('Bioma sin arte 2D: '+id);
  const token=this.sceneRequest=Symbol(id),image=await imageCache(editable?scene.empty:scene.image);
  const items=editable?(furniture||defaultFurniture(id)).filter(item=>FURNITURE[item.type]&&Array.isArray(item.pos)):[];
  const furnitureImages=new Map(await Promise.all([...new Set(items.map(item=>item.type))].filter(type=>FURNITURE[type]).map(async type=>[type,await imageCache(furnitureFile(type))])));
  if(token!==this.sceneRequest||this.disposed)return false;
  this.scene=scene;this.background=image;this.editable=editable;this.furnitureImages=furnitureImages;this.furniture=items.map(item=>({...item,pos:clampPolygon(item.pos,scene.floor)}));this.selected=null;this.pos=scene.spawn.slice();this.path=[];this.action=null;this.zoom=1;this.pan=[0,0];this.updateTransform();return true;
 }
 async setForm(id,lineage){
  const form=resolveForm(id,lineage);
  if(!form)throw new Error('Forma sin arte 2D: '+id);
  const token=this.formRequest=Symbol(id),sprite=await imageCache(spriteFile(form.id));
  if(token!==this.formRequest||this.disposed)return false;
  this.actualForm=id;this.form=form;this.sprite=sprite;return true;
 }
 setPhase(phase){this.phase=['day','dusk','night'].includes(phase)?phase:'day'}
 setPaused(on){this.paused=!!on}
 setVisible(on){this.visible=!!on}
 setEditing(on){this.editing=!!on;if(on){this.cancelAction();this.clip='Idle';}else this.selected=null;}
 async addFurniture(type,point,id='piece-'+Date.now()){if(!this.editable||!FURNITURE[type])return null;if(!this.furnitureImages.has(type))this.furnitureImages.set(type,await imageCache(furnitureFile(type)));const item={id,type,pos:clampPolygon(point,this.scene.floor)};this.furniture.push(item);return item;}
 moveFurniture(id,point){const item=this.furniture.find(x=>x.id===id);if(!item)return false;item.pos=clampPolygon(point,this.scene.floor);return true;}
 removeFurniture(id){const n=this.furniture.length;this.furniture=this.furniture.filter(x=>x.id!==id);if(this.selected===id)this.selected=null;return this.furniture.length!==n;}
 furnitureBox(item){const image=this.furnitureImages.get(item.type),f=FURNITURE[item.type];if(!image||!f||!this.transform)return null;const [x,y]=toScreen(item.pos,this.transform),h=this.transform.h*f.size,w=h*image.naturalWidth/image.naturalHeight;return{x,y,w,h,foot:.985,image,slot:f.slot};}
 drawFurniture(g,item){const b=this.furnitureBox(item);if(!b)return;g.drawImage(b.image,b.x-b.w/2,b.y-b.h*b.foot,b.w,b.h);if(this.editing&&item.id===this.selected){g.save();g.strokeStyle='#e7c56a';g.lineWidth=2;g.setLineDash([5,4]);g.strokeRect(b.x-b.w/2-3,b.y-b.h*b.foot-3,b.w+6,b.h+6);g.restore();}}
 setProps(props){if(!this.scene)return;this.props=(props||[]).filter(p=>p&&p.id&&['plant','bowl','water','ball'].includes(p.type)&&Array.isArray(p.pos)).map(p=>({...p,pos:clampPolygon(p.pos,this.scene.floor)}))}
 async load({biome,form,lineage,phase='day'}){await Promise.all([this.setScene(biome),this.setForm(form,lineage)]);this.setPhase(phase);}
 setZoom(factor){this.zoom=clamp(this.zoom*factor,1,1.9);this.updateTransform()}
 resetView(){this.zoom=1;this.pan=[0,0];this.updateTransform()}
 move(point){
  if(!this.scene||this.action?.started||!this.preview||this.editing)return false;
  this.path=routeInside(this.pos,point,this.scene.floor);return true;
 }
 doAction(action){
  if(!this.scene||!this.form||!this.preview)return false;
  this.action=null;this.path=[];
  const point=clampPolygon(this.scene.anchors[action.id]||this.pos,this.scene.floor);
  this.path=routeInside(this.pos,point,this.scene.floor);
  this.action={...action,started:false,until:0};
  return true;
 }
 cancelAction(){this.action=null;this.path=[];this.clip='Idle';}
 emote(kind){this.effects.push({kind,start:this.clock,pos:this.pos.slice()})}
 // Engine adapter: owner supplies authoritative snapshot/frame. No second call to engine.frame.
 applyEngineFrame(frame,clipNames){
  if(this.preview||!this.scene||!frame||frame.length<16)return;
  this.visible=frame[1]>0;this.pos=clampPolygon(worldToRoom(frame[2],frame[4],this.scene.calibration),this.scene.floor);
  this.jump=Number.isFinite(frame[3])?frame[3]:0;
  this.flip=Math.sin(frame[5])<-.05?1:-1;this.clip=clipNames[frame[7]]||'Idle';this.clipTime=frame[8]||0;this.frameScale=clamp(frame[6]||1,.7,1.3);
 }
 projection(x,z){if(!this.transform)return null;return toScreen(worldToRoom(x,z,this.scene.calibration),this.transform)}
 unproject(clientX,clientY){if(!this.transform)return null;const r=this.canvas.getBoundingClientRect(),p=fromScreen([clientX-r.left,clientY-r.top],this.transform);return roomToWorld(clampPolygon(p,this.scene.floor),this.scene.calibration)}
 tick(time){
  if(this.disposed)return;const dt=Math.min(.05,Math.max(0,(time-(this.last??time))/1000));this.last=time;
  if(!this.paused){this.clock+=dt;if(this.preview)this.update(dt);}
  this.draw();this.raf=requestAnimationFrame(t=>this.tick(t));
 }
 update(dt){
  if(this.path.length){
   const goal=this.path[0],dx=goal[0]-this.pos[0],dy=goal[1]-this.pos[1],d=Math.hypot(dx,dy),step=.155*dt;
   if(d<=step+.00005){this.pos=goal.slice();this.path.shift()}else{this.pos=[this.pos[0]+dx/d*step,this.pos[1]+dy/d*step];if(Math.abs(dx)>.001)this.flip=dx>0?-1:1;}
   this.clip='Walk';this.clipTime+=dt;
  }else if(this.action){
   if(!this.action.started){this.action.started=true;this.action.until=this.clock+this.action.duration/1000;this.clipTime=0;this.clip=this.action.clip;this.onIntent({type:'actionStart',action:this.action.id});if(this.action.id==='care'||this.action.id==='play')this.emote(this.action.id==='care'?'heart':'spark')}
   if(this.clock>=this.action.until){const id=this.action.id;this.action=null;this.clip='Idle';this.onIntent({type:'actionComplete',action:id});}else this.clipTime+=dt;
  }else{this.clip='Idle';this.clipTime+=dt;}
  this.effects=this.effects.filter(e=>this.clock-e.start<1.6);
 }
 actorBox(){
  if(!this.sprite||!this.transform||!this.form||!this.visible)return null;
  let [x,y]=toScreen(this.pos,this.transform);
  const h=this.transform.h*this.form.size*(this.frameScale||1),w=h*this.sprite.naturalWidth/this.sprite.naturalHeight;
  const foot=FOOT_Y[this.form.id]||.985;
  let bob=0,angle=0,sx=1,sy=1,cl=this.clip.toLowerCase(),t=this.clipTime;
  if(this.motion&&!this.paused){
   if(cl==='walk'||cl==='run'){bob=-Math.abs(Math.sin(t*12))*h*.055;angle=Math.sin(t*9)*.026;}
   else if(['happy','jump','dance','evolve','birth'].includes(cl)){bob=-Math.abs(Math.sin(t*7))*h*.13;angle=Math.sin(t*7)*.07;}
   else if(['eat','drink','water','chew'].includes(cl)){angle=-.12*this.flip;sy=1-.045*Math.abs(Math.sin(t*6));}
   else if(cl==='sleep'){angle=.12;sy=.84;sx=1.06;bob=Math.sin(t*2)*h*.014;}
   else if(['pet','happy','caress'].includes(cl)){sy=1+Math.sin(t*5)*.045;}
   else{sy=1+Math.sin(this.clock*2.3)*.016;sx=1-Math.sin(this.clock*2.3)*.007;}
  }
  if(!this.preview&&this.jump>0)bob-=this.jump*this.transform.h*.04;
  return{x,y,w,h,foot,bob,angle,sx,sy};
 }
 drawActor(g){
  const b=this.actorBox();if(!b)return;
  const{x,y,w,h,foot,bob,angle,sx,sy}=b;
  g.save();g.fillStyle='#46362a32';g.beginPath();g.ellipse(x,y+2,w*.36,h*.075,0,0,TAU);g.fill();g.translate(x,y+bob);g.rotate(angle);g.scale(sx*this.flip,sy);
  g.drawImage(this.sprite,-w/2,-h*foot,w,h);g.restore();
  if(this.clip==='Sleep'){
   g.save();g.font='600 '+Math.max(12,h*.21)+'px Georgia';g.fillStyle=this.phase==='night'?'#f8e6ab':'#786687';g.globalAlpha=.72+.25*Math.sin(this.clock*2);g.fillText('z',x+w*.31,y-h*.85);g.font='600 '+Math.max(10,h*.15)+'px Georgia';g.fillText('z',x+w*.56,y-h);g.restore();
  }
 }
 drawLighting(g){
  if(this.phase==='day')return;
  const t=this.transform;
  g.save();g.globalCompositeOperation='multiply';g.fillStyle=this.phase==='night'?'rgba(75,93,136,.46)':'rgba(187,121,91,.16)';g.fillRect(t.x,t.y,t.w,t.h);g.restore();
  g.save();g.globalCompositeOperation='screen';
  for(const [x,y,r] of this.scene.lamps||[]){const c=toScreen([x,y],t),rad=t.w*r,light=g.createRadialGradient(c[0],c[1],0,c[0],c[1],rad);light.addColorStop(0,this.phase==='night'?'rgba(246,180,83,.26)':'rgba(249,202,130,.13)');light.addColorStop(1,'rgba(249,180,100,0)');g.fillStyle=light;g.fillRect(c[0]-rad,c[1]-rad,rad*2,rad*2);}
  g.restore();
 }
 draw(){
  const g=this.g,d=this.dpr||1,w=this.width,h=this.height;
  g.setTransform(d,0,0,d,0,0);g.fillStyle=this.phase==='night'?'#405362':this.scene?.ambient||'#dce4ba';g.fillRect(0,0,w,h);
  if(!this.background||!this.transform)return;
  const t=this.transform;
  g.drawImage(this.background,t.x,t.y,t.w,t.h);
  // Mobile-scale movable objects are rendered as independent layers; scenery furniture is composited in the illustration.
  const things=this.props.map(p=>({type:p.type,pos:p.pos,kind:'prop'}));
  if(this.action?.started){const a=this.action.id;if(a==='feed'||a==='water'||a==='play'){
   const at=[this.pos[0]+(this.flip>0?-.065:.065),this.pos[1]+.005];things.push({type:a==='feed'?'bowl':a==='water'?'water':'ball',pos:at,kind:'action'});}}
  if(!this.preview&&this.visible){const type={Eat:'bowl',Drink:'water',Play:'ball'}[this.clip];if(type)things.push({type,pos:[this.pos[0]+(this.flip>0?-.065:.065),this.pos[1]+.005],kind:'action'});}
  const entries=[...this.furniture.map(item=>({...item,kind:'furniture'})),...things,{kind:'pet',pos:this.pos}].sort((a,b)=>Number(b.kind==='furniture'&&FURNITURE[b.type].slot==='ground')-Number(a.kind==='furniture'&&FURNITURE[a.type].slot==='ground')||a.pos[1]-b.pos[1]);
  for(const entry of entries){if(entry.kind==='pet'){this.drawActor(g)}else if(entry.kind==='furniture'){this.drawFurniture(g,entry)}else{const p=toScreen(entry.pos,t);paintObject(g,entry.type,p[0],p[1],t.w/410,this.motion?this.clock:0,this.phase);}}
  this.drawLighting(g);
  for(const effect of this.effects){let p=toScreen(effect.pos,t),age=this.clock-effect.start;g.save();g.globalAlpha=Math.max(0,1-age/1.6);g.translate(p[0]+Math.sin(age*3)*12,p[1]-t.h*(.10+age*.045));
   if(effect.kind==='heart')path(g,'M0 5 C-9 -3 -12 -9 -6 -11 Q-2 -12 0 -7 Q3 -12 8 -10 C14 -6 8 1 0 5 Z','#d38b77','#785244',1.2);
   else path(g,'M0 -11 L3 -3 L10 0 L3 3 L0 11 L-3 3 L-10 0 L-3 -3 Z','#e7c779','#99763c',1);
   g.restore();
  }
  this.onFrame({anchor:this.bubbleAnchor(),zoom:this.zoom,clip:this.clip});
 }
 bubbleAnchor(){const b=this.actorBox();if(!b)return null;return{x:b.x,y:b.y-b.h*b.foot+b.bob-7};}
 hit(clientX,clientY){
  if(!this.transform)return null;const r=this.canvas.getBoundingClientRect(),x=clientX-r.left,y=clientY-r.top,b=this.actorBox();
  if(this.editing){for(const item of [...this.furniture].sort((a,b)=>b.pos[1]-a.pos[1])){const f=this.furnitureBox(item);if(f&&x>=f.x-f.w/2&&x<=f.x+f.w/2&&y>=f.y-f.h*f.foot&&y<=f.y+4)return {type:'furniture',id:item.id};}}
  if(b&&!this.editing&&x>=b.x-b.w*.48&&x<=b.x+b.w*.48&&y>=b.y-b.h*b.foot+b.bob&&y<=b.y+b.h*(1-b.foot)+4)return {type:'pet'};
  for(const p of [...this.props].reverse()){const [px,py]=toScreen(p.pos,this.transform);if(Math.hypot(x-px,y-py)<20)return{type:'prop',id:p.id}}
  return {type:'ground',point:clampPolygon(fromScreen([x,y],this.transform),this.scene.floor)};
 }
 bind(){
  this.abort=new AbortController();const events={signal:this.abort.signal},pointers=new Map();let start=null,pinch=0;
  this.canvas.addEventListener('pointerdown',e=>{this.canvas.setPointerCapture?.(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===1)start={x:e.clientX,y:e.clientY,moved:false};else{start=null;const [a,b]=[...pointers.values()];pinch=dist(a,b);}},events);
  this.canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
   if(pointers.size===2){const [a,b]=[...pointers.values()],len=dist(a,b);if(pinch>0)this.setZoom(len/pinch);pinch=len;}
   else if(start){if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>10)start.moved=true;if(start.moved&&this.zoom>1){this.pan[0]+=e.clientX-old[0];this.pan[1]+=e.clientY-old[1];this.updateTransform();}}
  },events);
  const release=(e,cancel=false)=>{const tap=!cancel&&start&&!start.moved&&pointers.size===1;pointers.delete(e.pointerId);if(tap&&this.scene){const hit=this.hit(e.clientX,e.clientY);if(hit){if(hit.type==='ground'&&this.preview&&!this.editing)this.move(hit.point);this.onIntent({...hit,world:hit.point?roomToWorld(hit.point,this.scene.calibration):undefined});}}if(pointers.size<2){start=null;pinch=0;}};
  this.canvas.addEventListener('pointerup',e=>release(e),events);this.canvas.addEventListener('pointercancel',e=>release(e,true),events);
  this.canvas.addEventListener('wheel',e=>{e.preventDefault();this.setZoom(Math.exp(-e.deltaY*.0012));},{...events,passive:false});
  this.canvas.addEventListener('keydown',e=>{const delta={ArrowLeft:[-.03,0],ArrowRight:[.03,0],ArrowUp:[0,-.03],ArrowDown:[0,.03]}[e.key];if(delta&&this.scene){e.preventDefault();const p=[this.pos[0]+delta[0],this.pos[1]+delta[1]];this.move(p);this.onIntent({type:'ground',point:p,world:roomToWorld(p,this.scene.calibration)});}else if(e.key==='Enter'||e.key===' '){e.preventDefault();this.onIntent({type:'pet'})}},events);
 }
 destroy(){this.disposed=true;cancelAnimationFrame(this.raf);this.resizeObserver.disconnect();this.abort.abort();}
}
export async function makePortrait(id,size=96){
 const form=FORMS[id];if(!form)throw new Error('Unknown portrait '+id);const img=await imageCache(spriteFile(id));
 const c=document.createElement('canvas');c.width=size;c.height=size;const g=c.getContext('2d');const r=Math.min(size/img.naturalWidth,size/img.naturalHeight)*.91;const w=img.naturalWidth*r,h=img.naturalHeight*r;g.drawImage(img,(size-w)/2,(size-h)/2,w,h);c.setAttribute('aria-hidden','true');return c;
}
export {imageCache};
