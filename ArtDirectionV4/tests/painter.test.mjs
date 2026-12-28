import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {PainterStage} from '../src/painter.js';
import {ACTIONS,LINEAGES} from '../src/catalog.js';
import {SCENES} from '../src/scenes.js';
import {FURNITURE} from '../src/furniture.js';
import {dist} from '../src/geometry.js';
const require=createRequire(import.meta.url);
const {createCanvas,Path2D,loadImage}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
globalThis.Image=class{
 set src(value){loadImage(fileURLToPath(value)).then(img=>{const callback=this.onload;Object.defineProperty(img,'naturalWidth',{value:img.width});Object.defineProperty(img,'naturalHeight',{value:img.height});this.image=img;callback?.()}).catch(()=>this.onerror?.())}
 get naturalWidth(){return this.image.width}
 get naturalHeight(){return this.image.height}
};
globalThis.ResizeObserver=class{observe(){}disconnect(){}};
globalThis.matchMedia=()=>({matches:false});
globalThis.devicePixelRatio=1;globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
function setup(onIntent){
 const canvas=createCanvas(560,700),context=canvas.getContext('2d'),drawImage=context.drawImage.bind(context);
 context.drawImage=(img,...args)=>drawImage(img.image??img,...args);
 canvas.getBoundingClientRect=()=>({width:560,height:700,left:0,top:0});canvas.addEventListener=()=>{};
 return {canvas,stage:new PainterStage(canvas,{onIntent})};
}
test('real Canvas rendering: every home, all twelve creatures, care, lighting and editor',async()=>{
 const events=[],{canvas,stage}=setup(it=>events.push(it));
 try{
 for(const l of LINEAGES){
  await stage.load({biome:l.biome,form:l.forms[0].id,lineage:l.id});
  for(const f of l.forms){await stage.setForm(f.id,l.id);stage.draw();assert(stage.actorBox().h>0);const b=stage.actorBox();assert.equal(stage.hit(b.x,b.y-b.h*.45).type,'pet');assert(canvas.toBuffer('image/png').length>10000);}
  await stage.setForm(l.forms[0].id,l.id);stage.draw();
  if(process.env.NIDO_PREVIEWS){await mkdir(process.env.NIDO_PREVIEWS,{recursive:true});await writeFile(process.env.NIDO_PREVIEWS+'/'+l.biome+'.png',canvas.toBuffer('image/png'));}
  for(const a of ACTIONS){assert(stage.doAction(a));for(let i=0;i<320&&stage.action;i++){stage.clock+=.05;stage.update(.05);}assert(!stage.action,a.id);assert(events.some(e=>e.type==='actionComplete'&&e.action===a.id));stage.draw();}
  stage.setPhase('night');stage.draw();stage.setPhase('day');
  await stage.setScene(l.biome,{editable:true});stage.setEditing(true);assert(stage.furniture.length>0);stage.draw();
  const added=await stage.addFurniture('plant',SCENES[l.biome].spawn,'test');assert(added);assert(stage.moveFurniture('test',[.50,.65]));assert(dist(added.pos,[.50,.65])<.001);assert(stage.removeFurniture('test'));stage.draw();
  if(process.env.NIDO_PREVIEWS&&l.biome==='mistwood')await writeFile(process.env.NIDO_PREVIEWS+'/mistwood-edit.png',canvas.toBuffer('image/png'));
  stage.setEditing(false);await stage.setScene(l.biome,{editable:false});
 }
 }finally{stage.destroy()}
});
