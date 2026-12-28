import {NATIVE} from './native-data.js';
import {clamp} from './camera.js';
const terrain=(shadow,soil,edge,detail)=>({shadow,soil,edge,detail});
// No gameplay values here. These are colour and surface responses, independent of weather/season simulation.
export const MATERIALS=Object.freeze({
 grass:terrain('#344332','#78694d','#6d8350','grass'),
 moss:terrain('#293f37','#675b49','#82966a','grass'),
 sand:terrain('#67513e','#b68e64','#f0d7a0','sand'),
 clay:terrain('#674038','#ad735c','#dca58a','sand'),
 leaf:terrain('#4f392e','#946743','#c39a55','leaf'),
 snow:terrain('#496879','#a4bac4','#f3f5e9','snow'),
 crystal:terrain('#5c536b','#ad876d','#c3aec9','sand'),
 cloud:terrain('#736779','#c3afbd','#f2dce2','none'),
 wood:terrain('#493b31','#96734d','#b99b71','none'),
 tile:terrain('#444c53','#a7aa9e','#dedbd1','none'),
 water:terrain('#315b65','#41868b','#c4e7de','none')
});
export const BIOMES=Object.freeze({
 mistwood:{material:'moss',ambient:[.98,1,.93]},
 dewmeadow:{material:'grass',ambient:[1,1,.94]},
 pearlcove:{material:'sand',ambient:[.95,1,1.04]},
 starlitgrove:{material:'moss',ambient:[.96,.94,1.06]},
 cloudisles:{material:'cloud',ambient:[1.03,.98,1.02]},
 amberwood:{material:'leaf',ambient:[1.06,.97,.86]},
 snowlantern:{material:'snow',ambient:[.96,.99,1.06]},
 crystaloasis:{material:'clay',ambient:[1.05,.98,.93]}
});
const PHASE={
 dawn:{ambient:[1.04,.94,.89],direction:[-.75,.65],length:1.55,opacity:.23,softness:1.4},
 day:{ambient:[1.0,.99,.96],direction:[.67,-.52],length:.63,opacity:.26,softness:1},
 dusk:{ambient:[1.05,.91,.80],direction:[.92,.52],length:1.65,opacity:.25,softness:1.5},
 night:{ambient:[.75,.83,1.02],direction:[-.45,-.58],length:.80,opacity:.15,softness:1.7}
};
export function lightFor(biome,phase='day',weather='sunny',override={}){
 const b=BIOMES[biome];if(!b)throw Error('Unknown biome '+biome);
 const a=PHASE[phase]??PHASE.day;
 const diffuse={cloudy:.53,rain:.45,fog:.25,snow:.55,wind:.88,sunny:1}[weather]??1;
 const dir=override.direction??a.direction,l=Math.hypot(...dir);
 if(!Number.isFinite(l)||l<.0001)throw Error('Invalid light direction');
 const rgb=override.ambient??a.ambient.map((v,i)=>clamp(v*b.ambient[i],.5,1.15));
 return {direction:dir.map(v=>v/l),length:Math.max(0,override.length??a.length),opacity:clamp(override.opacity??a.opacity*diffuse,0,.7),softness:clamp(override.softness??a.softness*(2-diffuse),.4,4),ambient:rgb.map(v=>clamp(v,.5,1.15))};
}
const feet=[[-.34,-.34,.27,.25],[.34,-.34,.27,.25],[-.34,.34,.27,.25],[.34,.34,.27,.25]];
const twoPosts=[[-.40,0,.24,.70],[.40,0,.24,.70]];
const contactsFor=id=>/^(chair|bench|deck_chair|rocker|stool|table_|coffee_table|nightstand|desk|workbench)/.test(id)?feet:/^(arch|lanterns)$/.test(id)?twoPosts:undefined;
const catalog=new Map(NATIVE.catalog.map(x=>[x.id,x]));
const garden={
 scarecrow:[.58,.42,1.30,'post'],birdhouse:[.4,.4,1.75,'post'],mushrooms:[.9,.85,.66,'plant'],ducks:[1.6,1.1,.60,'water'],
 statue:[.7,.67,1.35,'stone'],lanterns:[3.0,.38,1.55,'post'],beehive:[.75,.68,1.2,'solid'],gallery:[1.65,.50,1.6,'solid'],arch:[1.85,.58,2.1,'post'],
 well:[1.4,1.27,1.85,'stone'],deck:[2.2,1.4,.3,'ground'],windmill:[1.32,1.25,2.65,'solid'],greenhouse:[2.4,1.6,2.1,'solid'],
 bench:[1.6,.64,1.0,'solid'],bridge:[1.6,1.5,.6,'ground'],chest:[.85,.6,.65,'solid'],cottage:[4.5,4,4.4,'solid'],
 fountain:[1.9,1.9,1.25,'stone'],garden_bed:[1.4,.93,.12,'ground'],pond:[2.8,2,.08,'water'],tree:[1.05,1.05,3.8,'plant'],
 palm:[.7,.65,4.0,'plant'],cactus:[.85,.75,2.7,'plant'],bush:[.95,.9,.77,'plant'],rock:[.9,.65,.6,'stone'],flowers:[.45,.42,.42,'plant'],
 surfboard:[.45,.30,1.9,'post'],boat:[2.2,.9,.65,'water'],cart:[1.45,.85,1.12,'solid'],chair:[.72,.8,1.10,'solid']
};
const projectID=id=>id.replace(/^site_/,'').replace(/_(?:[0-3]|spin_\d+|bees_\d+|swim_\d+)$/,'');
/** Only visual metrics; actual authored world dimensions passed by the caller always win. */
export function profileFor(id){
 const c=catalog.get(id);
 if(c){
  const kind=c.slot==='rug'?'ground':c.slot==='wall'||c.slot==='window'?'wall':c.slot==='top'?'surface':c.cat==='plants'?'plant':'solid';
  return {id,kind,footprint:[c.w*.3,c.d*.3],height:Math.max(.035,c.y1-c.y0),base:c.y0,anchor:[.5,kind==='ground'?.5:.96],sizeSource:'native-catalog',contacts:contactsFor(id)};
 }
 const key=projectID(id);
 if(garden[key]){const [w,d,height,kind]=garden[key];return {id,kind,footprint:[w,d],height,anchor:[.5,kind==='ground'||kind==='water'?.5:.96],sizeSource:'art-estimate',contacts:contactsFor(key)};}
 if(/^crop_/.test(id)||NATIVE.crops.includes(id)||/^bit_(sprout|weed)/.test(id)){
  const stage=id.endsWith('_young')?.45:id.endsWith('_grown')?.75:1;
  return {id,kind:'plant',footprint:[.24,.24],height:.45*stage,anchor:[.5,.95],sizeSource:'art-estimate'};
 }
 if(NATIVE.creatures.includes(id)||id==='creature'||id==='pet')return {id,kind:'actor',footprint:[.43,.37],height:.73,anchor:[.5,.96],sizeSource:'art-estimate'};
 if(/^tool_/.test(id)||/^held_/.test(id))return {id,kind:'surface',footprint:[.15,.12],height:.30,anchor:[.5,.95],sizeSource:'art-estimate'};
 return null;
}
export function resolveVisual(entity,{strict=false,onDiagnostic=()=>{}}={}){
 const id=entity.kindId??entity.kind??entity.id,known=profileFor(id);
 const custom=entity.visual??{};
 const base=known??{kind:'solid',footprint:[.5,.5],height:.65,anchor:[.5,.96],sizeSource:'fallback-estimate'};
 if(!known&&(!custom.footprint||!Number.isFinite(custom.height))){
  onDiagnostic({code:'UNMEASURED_ASSET',id});
  if(strict)throw Error('Missing visual metrics: '+id);
 }
 const out={...base,...custom};
 for(const [name,v] of [['height',[out.height]],['footprint',out.footprint]])if(!Array.isArray(v)||v.some(n=>!Number.isFinite(n)||n<=0))throw Error('Invalid '+name+' for '+id);
 if(out.footprint.length!==2||!Array.isArray(out.anchor)||out.anchor.length!==2||out.anchor.some(n=>!Number.isFinite(n)||n<0||n>1))throw Error('Invalid anchor/footprint '+id);
 if(out.contacts&&(!Array.isArray(out.contacts)||out.contacts.some(a=>!Array.isArray(a)||a.length<2||a.length>4||a.some(n=>!Number.isFinite(n))||Math.abs(a[0])>.8||Math.abs(a[1])>.8||a.slice(2).some(n=>n<=0||n>2))))throw Error('Invalid contact points '+id);
 if(!['solid','actor','plant','post','stone','wall','surface','ground','water'].includes(out.kind))throw Error('Invalid visual kind '+out.kind);
 return out;
}
