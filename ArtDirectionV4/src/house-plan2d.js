/** A read-only native-plan renderer for Paperwood, exact item IDs and grid units.
 * The engine retains collision, inventory, rotation, wall, host and placement rules.
 * Appearance uses front/mirrored sprite art; no fake backside 3D rendering.
 */
import {drawSprite} from './full-art.js';
export const U=.3,COLS=19,ROWS=17;
const I=Math.cos(Math.PI/6),J=.43;
export const mod4=n=>((n||0)%4+4)%4;
export const spin=(x,z,turn)=>[[x,z],[z,-x],[-x,-z],[-z,x]][mod4(turn)];
export function nativeSpot(item,plan,items,visited=new Set()){
 const info=items.get(item.kind);if(!info)throw Error('Unknown item '+item.kind);
 if(visited.has(item.id))throw Error('Cyclic furniture host '+item.id);
 if(info.slot==='top'){
  const host=plan.items.find(o=>o.id===item.host);if(!host)throw Error('Missing host for '+item.id);
  const t=items.get(host.kind)?.tops?.[item.spot];if(!t)throw Error('Invalid host surface '+item.id);
  const next=new Set(visited);next.add(item.id);const base=nativeSpot(host,plan,items,next),[x,z]=spin(t[0],t[2],host.turn);
  return {x:base.x+x,y:base.y+t[1],z:base.z+z,turn:mod4(base.turn+item.turn),host:host.id};
 }
 const turn=mod4(item.turn),odd=turn%2,w=odd?info.d:info.w,d=odd?info.w:info.d;
 let at={x:(item.x+w/2)*U,y:(item.lift||0)*.1,z:(item.z+d/2)*U,turn,w:w*U,d:d*U};
 if(info.slot==='wall'||info.slot==='window'){const [x,z]=spin(0,-.15,turn);at.x+=x;at.z+=z;}
 return at;
}
export function bounds(plan){
 if(!Number.isInteger(plan.cols)||plan.cols<1||plan.cols>COLS||!Number.isInteger(plan.rows)||plan.rows<1||plan.rows>ROWS)throw Error('Invalid native house dimensions');
 return {left:-plan.cols*U,right:plan.cols*U,back:1.2-plan.rows*.6,front:1.2,first:(COLS-plan.cols)/2,last:(COLS+plan.cols)/2-1};
}
export function makeProjection(plan,w,h,{zoom=1,pan=[0,0]}={}){
 const b=bounds(plan),iso=(x,y,z)=>[(x-z)*I,(x+z)*J-y];
 const pts=[];for(const x of [b.left,b.right])for(const z of [b.back,b.front])for(const y of [0,2.7])pts.push(iso(x,y,z));
 const minX=Math.min(...pts.map(p=>p[0])),maxX=Math.max(...pts.map(p=>p[0])),minY=Math.min(...pts.map(p=>p[1])),maxY=Math.max(...pts.map(p=>p[1]));
 const s=Math.min(w*.90/(maxX-minX),h*.80/(maxY-minY))*zoom;
 const ox=w/2-(maxX+minX)*s/2+pan[0],oy=h*.51-(maxY+minY)*s/2+pan[1];
 const project=(x,y,z)=>{let [a,b]=iso(x,y,z);return[ox+a*s,oy+b*s]};
 const unproject=(x,y,elevation=0)=>{const a=(x-ox)/s/I,b=((y-oy)/s+elevation)/J;return[(a+b)/2,(b-a)/2];};
 return {...b,s,project,unproject};
}
function polygon(g,pts,fill,stroke='#7a5b43',width=1.2){
 g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
}
function line(g,pts,stroke='#7a5b43',w=1.2){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.strokeStyle=stroke;g.lineWidth=w;g.stroke();}
function texture(g,t,a,b,c,d,shade=0){
 if(!t){polygon(g,[a,b,c,d],'#dec5a1');return;}
 const [sx,sy,sw,sh]=t.rect;g.save();
 g.transform(b[0]-a[0],b[1]-a[1],d[0]-a[0],d[1]-a[1],a[0],a[1]);
 g.drawImage(t.img,sx,sy,sw,sh,0,0,1.005,1.005);
 if(shade){g.fillStyle='rgba(87,58,39,'+shade+')';g.fillRect(0,0,1.005,1.005)}
 g.restore();
}
export function readSurface(plan,c,r,kind,rules){
 const v=plan[kind==='floor'?'floor':'paper'];const i=v?.charCodeAt(r*COLS+c)-97;
 return rules[kind==='floor'?'floors':'papers'][Number.isInteger(i)&&i>=0&&i<10?i:0].id;
}
function wall(g,p,textureArt,a,b,height,cap='#a7825a',shade=.04){
 const q=[p(a[0],height,a[1]),p(b[0],height,b[1]),p(b[0],0,b[1]),p(a[0],0,a[1])];
 texture(g,textureArt,...q,shade);
 polygon(g,q,null,'#71543c',1);
 line(g,[q[0],q[1]],cap,3);
}
function wallSection(g,p,art,a,b,kind,height){
 if(kind==='d'){polygon(g,[p(a[0],0,a[1]-.06),p(b[0],0,b[1]-.06),p(b[0],0,b[1]+.06),p(a[0],0,a[1]+.06)],'#ae875d','#7a5b43',.8);return}
 if(kind==='w'){wall(g,p,art,a,b,height);return}
 const tall=kind==='g'?1.02:.66;
 line(g,[p(a[0],tall,a[1]),p(b[0],tall,b[1])],'#79593e',3.5);
 line(g,[p(a[0],.10,a[1]),p(b[0],.10,b[1])],'#98704a',2);
 for(let t=0;t<=1;t+=.25){const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;line(g,[p(x,0,z),p(x,tall,z)],'#8d6849',2);}
 if(kind==='g'){line(g,[p(a[0],.1,a[1]),p(b[0],tall,b[1])],'#b48e65',1.8);line(g,[p(b[0],.1,b[1]),p(a[0],tall,a[1])],'#b48e65',1.8);}
}
const depth=(x,z)=>x+z;
export class HousePlan2D{
 constructor(art,{onMissing=console.warn}={}){this.art=art;this.onMissing=onMissing;this.plan=null;this.data=null;this.selected=null;this.zoom=1;this.pan=[0,0];this.hitBoxes=[];this.request=0;}
 async setPlan(plan){
  bounds(plan);if(!Array.isArray(plan.items))throw Error('Missing native items');
  const ids=[...new Set(plan.items.map(x=>x.kind))],token=++this.request;
  for(const id of ids)if(!this.art.get(id)){this.onMissing(id);throw Error('Unillustrated item '+id);}
  // Deep-copy for rendering only. Never write into a native plan object.
  const snapshot=structuredClone(plan),data=await this.art.ready(ids);
  if(token!==this.request)return false;
  this.plan=snapshot;this.data=data;return true;
 }
 setZoom(f){this.zoom=Math.min(2.2,Math.max(1,this.zoom*f))}
 render(g,w,h,{actor=null,backdrop=null,biome='mistwood'}={}){
  if(!this.plan||!this.data)return false;
  const plan=this.plan,{sprites,tiles}=this.data,pj=this.projection=makeProjection(plan,w,h,{zoom:this.zoom,pan:this.pan}),p=pj.project,{first,last,left,right,back,front,s}=pj;
  const {rules,items}=this.art;
  const palette={mistwood:['#d9dfb1','#c4cfa0'],pearlcove:['#e8dbc4','#c9d9cf'],starlitgrove:['#b8b8cd','#b9becf']}[biome]||['#d9dfb1','#c4cfa0'];
  const gradient=g.createLinearGradient(0,0,0,h);gradient.addColorStop(0,palette[0]);gradient.addColorStop(1,palette[1]);g.fillStyle=gradient;g.fillRect(0,0,w,h);if(backdrop){g.save();g.globalAlpha=.24;g.drawImage(backdrop,0,0,w,h);g.restore();}
  // Platform foundation, then exact native grid surface with wallpaper indexed per cell.
  const corners=[p(left,0,back),p(right,0,back),p(right,0,front),p(left,0,front)],bottom=[p(left,-.28,back),p(right,-.28,back),p(right,-.28,front),p(left,-.28,front)];
  polygon(g,[corners[1],corners[2],bottom[2],bottom[1]],'#9c7959','#745238',1.6);
  polygon(g,[corners[2],corners[3],bottom[3],bottom[2]],'#a6805b','#745238',1.6);
  for(let r=plan.rows-1;r>=0;r--)for(let c=first;c<=last;c++){
   const x=(2*c-19)*U,z=(2-2*r)*U,t=tiles.get('floor:'+readSurface(plan,c,r,'floor',rules));
   texture(g,t,p(x,0,z),p(x+.6,0,z),p(x+.6,0,z+.6),p(x,0,z+.6),0);
  }
  // Opposite rear and left walls: cutaway keeps the open foreground readable.
  for(let c=first;c<=last;c++){const x=(2*c-19)*U;wall(g,p,tiles.get('paper:'+readSurface(plan,c,plan.rows-1,'paper',rules)),[x,back],[x+.6,back],2.5);}
  for(let r=plan.rows-1;r>=0;r--){const z=(2-2*r)*U;const t=2.5-(2.5-.8)*(r===0?1:Math.max(0,1-r/5));wall(g,p,tiles.get('paper:'+readSurface(plan,first,r,'paper',rules)),[left,z],[left,z+.6],t,'#a7825a',.10);}
  line(g,[corners[1],corners[2],corners[3]],'#7b5d43',2.2);
  const entries=[];
  // Every internal divider follows the native across/along strings. The engine is authoritative.
  for(let r=0;r<plan.rows;r++)for(let c=first;c<last;c++){
   const k=plan.across?.[r*(COLS-1)+c];if(!k||k==='.')continue;const x=(2*c-17)*U,z=(2-2*r)*U;
   entries.push({type:'wall',depth:depth(x,z+.3),a:[x,z],b:[x,z+.6],kind:k,h:r===plan.rows-1?1.8:.98,art:tiles.get('paper:'+readSurface(plan,c,r,'paper',rules))});
  }
  for(let r=0;r+1<plan.rows;r++)for(let c=first;c<=last;c++){
   const k=plan.along?.[r*COLS+c];if(!k||k==='.')continue;const x=(2*c-19)*U,z=(2-2*r)*U;
   entries.push({type:'wall',depth:depth(x+.3,z),a:[x,z],b:[x+.6,z],kind:k,h:.98,art:tiles.get('paper:'+readSurface(plan,c,r,'paper',rules))});
  }
  for(const item of plan.items){const src=sprites.get(item.kind);if(!src)continue;
   try{const pos=nativeSpot(item,plan,items),info=items.get(item.kind);let z=depth(pos.x,pos.z);
    if(pos.host){const host=plan.items.find(i=>i.id===pos.host),at=nativeSpot(host,plan,items);z=Math.max(z,depth(at.x,at.z)+.005);}
    entries.push({type:'piece',depth:z,rank:info.slot==='rug'?-1:0,item,pos,info,src});
   }catch(error){this.onMissing(error.message);}
  }
  if(actor?.sprite&&actor.visible!==false)entries.push({type:'actor',depth:depth(actor.x,actor.z),actor});
  entries.sort((a,b)=>(a.rank||0)-(b.rank||0)||a.depth-b.depth);
  this.hitBoxes=[];
  for(const e of entries){
   if(e.type==='wall'){wallSection(g,p,e.art,e.a,e.b,e.kind,e.h);continue;}
   if(e.type==='actor'){let a=e.actor,[x,y]=p(a.x,a.y||0,a.z),ratio=a.sprite.rect[2]/a.sprite.rect[3],height=s*(a.size||.72);drawSprite(g,a.sprite,{x:x-height*ratio/2,y:y-height,w:height*ratio,h:height},{flip:a.flip});continue;}
   const {pos,info,src,item}=e;const [px,py]=p(pos.x,pos.y+(info.slot==='wall'||info.slot==='window'?info.y0||0:0),pos.z),ratio=src.rect[2]/src.rect[3];
   const floor=info.slot==='rug',wallArt=['wall','window'].includes(info.slot),top=info.slot==='top',toy=info.slot==='toy';
   let width=(info.w+info.d)*U*I*s*.9,height=width/ratio;
   if(wallArt){height=Math.max(.2,info.y1-info.y0)*s;width=height*ratio;}
   else if(top||toy){height=Math.max(.22,info.y1)*s;width=height*ratio;}
   else if(!floor){const desired=Math.max((info.y1||.4)*s*.92, height*.72);height=Math.min(height*1.35,desired);width=height*ratio;}
   let box={x:px-width/2,y:py-height,w:width,h:height};
   if(floor){box.h=height*.55;box.y=py-box.h*.50;}
   if(!floor&&!wallArt&&!top){g.save();g.globalAlpha=.16;g.fillStyle='#634c36';g.beginPath();g.ellipse(px,py,width*.34,Math.max(2,width*.085),0,0,Math.PI*2);g.fill();g.restore();}
   drawSprite(g,src,box,{flip:pos.turn===1||pos.turn===2});
   if(item.id===this.selected){g.save();g.strokeStyle='#c19b50';g.setLineDash([4,3]);g.lineWidth=2;g.strokeRect(box.x-3,box.y-3,box.w+6,box.h+6);g.restore();}
   this.hitBoxes.push({...box,id:item.id,kind:item.kind,slot:info.slot,turn:pos.turn});
  }
  return true;
 }
 pick(x,y){return [...this.hitBoxes].reverse().find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)||null;}
 groundAt(x,y){if(!this.projection)return null;return this.projection.unproject(x,y);}
}
