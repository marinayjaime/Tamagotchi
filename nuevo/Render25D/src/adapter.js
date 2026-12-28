import {NATIVE} from './native-data.js';
import {profileFor} from './profiles.js';
import {affineCamera} from './camera.js';
const native=new Map(NATIVE.catalog.map(x=>[x.id,x]));
const turn4=n=>((n??0)%4+4)%4;
const spin=(x,z,t)=>[[x,z],[z,-x],[-x,-z],[-z,x]][turn4(t)];
/** Matches House.spot in the public NIDO source (native grid units=.3).
 * The native engine remains the sole authority on whether a position is legal.
 */
export function houseSpot(item,plan,rules=native,visited=new Set()){
 const info=rules.get(item.kind);if(!info)throw Error('Unknown native home item '+item.kind);
 if(visited.has(item.id))throw Error('Cycle in native host hierarchy');
 const t=turn4(item.turn);
 if(info.slot==='top'){
  const host=plan.items.find(x=>x.id===item.host),at=host&&rules.get(host.kind)?.tops?.[item.spot];
  if(!host||!at)throw Error('Missing native surface '+item.id);
  const base=houseSpot(host,plan,rules,new Set([...visited,item.id])),[x,z]=spin(at[0],at[2],host.turn);
  return{x:base.x+x,y:base.y+at[1],z:base.z+z,turn:turn4(base.turn+t),supportId:host.id};
 }
 const w=t%2?info.d:info.w,d=t%2?info.w:info.d;
 let x=(item.x+w/2)*.3,z=(item.z+d/2)*.3,y=(item.lift??0)*.1;
 if(info.slot==='wall'||info.slot==='window'){const [dx,dz]=spin(0,-.15,t);x+=dx;z+=dz;y+=info.y0??0}
 return{x,y,z,turn:t};
}
/** A cache/source interface for current Claude artwork. A directional sprite may have
 * {image,rect,anchor,visual}; do NOT replace missing variants with invented pictures.
 */
export async function buildHouseEntities(plan,{art,materialAt=()=> 'wood',rules=native,onMissing=()=>{},strict=true}){
 if(!art?.sprite||!Array.isArray(plan?.items))throw Error('Native plan + art source required');
 const out=await Promise.all(plan.items.map(async item=>{
  try{
   const pos=houseSpot(item,plan,rules),info=rules.get(item.kind),s=await art.sprite(item.kind,pos.turn);
   if(!s)throw Error('Missing sprite '+item.kind);
   const v=profileFor(item.kind);
   return{id:item.id,kindId:item.kind,x:pos.x,y:pos.y,z:pos.z,yaw:pos.turn*Math.PI/2,
    supportId:pos.supportId,groundY:0,material:materialAt(pos.x,pos.z,item),sprite:s,
    anchor:s.anchor,visual:{...v,...s.visual},flip:s.flip??(pos.turn===1||pos.turn===2),castShadow:!['wall','window','rug','top'].includes(info.slot)};
  }catch(e){onMissing({id:item.id,kind:item.kind,error:e.message});if(strict)throw e;return null}
 }));
 return out.filter(Boolean);
}
/** ArtDirectionV4's V5 atlas loader is compatible directly. It yields image rects, no gameplay data. */
export function paperwoodArt(openArtInstance){
 return {sprite:async(id,turn)=>{const s=await openArtInstance.sprite(id);return {...s,flip:turn===1||turn===2}}};
}
/** Align an already painted backdrop with contain/cover and its calibrated art camera.
 * Recompute on viewport change. Don't move a world camera without moving matching artwork.
 */
export function fitArtCamera({artWidth,artHeight,width,height,origin,xAxis,zAxis,up,depth,fit='contain'}){
 const s=fit==='cover'?Math.max(width/artWidth,height/artHeight):Math.min(width/artWidth,height/artHeight);
 if(!Number.isFinite(s)||s<=0)throw Error('Invalid art viewport');
 const x=(width-artWidth*s)/2,y=(height-artHeight*s)/2,scale=v=>v.map(n=>n*s);
 return {camera:affineCamera({origin:[x+origin[0]*s,y+origin[1]*s],xAxis:scale(xAxis),zAxis:scale(zAxis),up:scale(up),depth}),box:{x,y,w:artWidth*s,h:artHeight*s},scale:s};
}
/** Convenience conversion for exact native Stage.frame data. No interpolation or extra tick.
 * Supply clip-specific art from the caller; return null when native frame has no actor.
 */
export function actorFromFrame(frame,{id='creature',kindId='creature',sprite,visual,groundY=0,material,scale=1,flip=false,anchor}={}){
 if(!frame||frame[1]<=0)return null;
 if(![frame[2],frame[3],frame[4]].every(Number.isFinite))throw Error('Invalid Stage.frame position');
 if(!sprite)throw Error('No current creature sprite');
 return{id,kindId,sprite,visual:{kind:'actor',...visual},x:frame[2],y:frame[3],z:frame[4],groundY,material,scale,flip,anchor};
}

/** Exact crop of an authored transparent foreground layer from the same artwork.
 * rect is in original art pixel coordinates; artBox is fitArtCamera(...).box.
 * Every foreground element has a native floor position used ONLY to sort it.
 * Do not pass an inseparable opaque full backdrop as an occluder.
 */
export function bakedOccluder({id,sprite,rect,artWidth,artHeight,artBox,x,z,depth,sortBias=0}){
 if(!rect||rect.length!==4||!artBox||!artWidth||!artHeight)throw Error('Missing authored occlusion crop');
 const [rx,ry,rw,rh]=rect,sx=artBox.w/artWidth,sy=artBox.h/artHeight;
 return{id,kindId:id,sprite,x,z,y:0,depth,sortBias,screenBox:{x:artBox.x+rx*sx,y:artBox.y+ry*sy,w:rw*sx,h:rh*sy},
  visual:{kind:'plant',footprint:[.1,.1],height:1},contact:false,castShadow:false,lit:false,interactive:false,occludesPick:true};
}
