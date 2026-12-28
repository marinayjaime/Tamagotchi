import {affineCamera,Render25D} from '../src/index.js';
export const DEMO_ASSETS=['tent','bench','fountain','deck_chair','flower_cart','cactus','blossom_tree','plant_big'];
const colours={mistwood:['#a6ab75','#6c8c65','#d1d1a2'],dewmeadow:['#b8c881','#86a96c','#ecdea6'],pearlcove:['#e2bd91','#48a5a1','#f5d7ab'],starlitgrove:['#9e94ae','#777597','#cec6de'],cloudisles:['#e5ccd9','#a8c0d3','#f4e3df'],amberwood:['#c9a175','#a27e5c','#e7c491'],snowlantern:['#d9e3e1','#8fb2c4','#f0f3e8'],crystaloasis:['#c98e74','#779f9d','#e2b59b']};
const rand=n=>{const f=Math.sin(n*127.1+311.7)*43758.5453;return f-Math.floor(f)};
const land=(g,w,h)=>{g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w,h*.83);g.bezierCurveTo(w*.8,h*.87,w*.66,h*.91,w*.42,h*.87);g.bezierCurveTo(w*.25,h*.83,w*.12,h*.96,0,h*.91);g.closePath()};
export function paintTerrain(g,w,h,biome){
 const [earth,water,highlight]=colours[biome];g.fillStyle=water;g.fillRect(0,0,w,h);
 // Only a calibration test bed, not replacement biome artwork.
 g.save();land(g,w,h);g.clip();g.fillStyle=earth;g.fillRect(0,0,w,h);
 for(let i=0;i<3500;i++){
  const x=rand(i*4)*w,y=rand(i*4+1)*h,r=.4+rand(i*4+2)*2.1;
  g.globalAlpha=.07+rand(i*4+3)*.10;g.fillStyle=i%3===0?highlight:'#775d49';g.beginPath();g.ellipse(x,y,r,r*.44,0,0,Math.PI*2);g.fill();
 }
 g.restore();
 g.save();land(g,w,h);g.strokeStyle=highlight;g.lineWidth=4;g.globalAlpha=.55;g.stroke();g.restore();
}
export async function makeDemoArt(manifest,readImage){
 const src=new Map(),atlas=new Map();
 for(const a of manifest.catalog)for(const [id,d] of Object.entries(a.items))src.set(id,{file:a.file,rect:d.rect});
 return async id=>{const s=src.get(id);if(!s)throw Error('Missing '+id);if(!atlas.has(s.file))atlas.set(s.file,readImage(s.file));return {image:await atlas.get(s.file),rect:s.rect}};
}
export async function makeDemoEntities(getSprite){
 const defs=[
  ['blossom_tree',-3,-2.3],['tent',-.7,-2.2],['fountain',2.6,-2],['bench',3.2,.7],
  ['deck_chair',.9,.35],['flower_cart',-1.3,1.3],['cactus',-3.3,.25],['plant_big',-2.2,2.0]
 ];
 return Promise.all(defs.map(async ([id,x,z],i)=>({id:'demo-'+i,kindId:id,x,z,y:0,sprite:await getSprite(id),interactive:true})));
}
export function renderDemo(g,renderer,entities,{biome='pearlcove',phase='day',weather='sunny',width:w=900,height:h=600,dpr=1,enabled=true}={}){
 const s=Math.min(w/900,h/600),camera=affineCamera({origin:[w*.51,h*.59],xAxis:[86*s,19*s],zAxis:[-28*s,49*s],up:[0,-90*s],depth:[.3,1]});
 const props=enabled?entities:entities.map(e=>({...e,castShadow:false,contact:false,lit:false}));
 return renderer.render(g,{width:w,height:h,dpr,camera,biome,phase,weather,entities:props,
  background:(ctx,w,h)=>paintTerrain(ctx,w,h,biome),groundMask:(ctx,w,h)=>{land(ctx,w,h);ctx.fillStyle='#fff';ctx.fill()}});
}
