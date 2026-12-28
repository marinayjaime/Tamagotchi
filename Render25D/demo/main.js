import {BIOMES,Render25D} from '../src/index.js';
import {makeDemoArt,makeDemoEntities,renderDemo} from './scene.js';
const $=id=>document.getElementById(id);
const names={mistwood:'Brumal · Bosque',dewmeadow:'Pradera',pearlcove:'Nácar · Costa',starlitgrove:'Lucero · Estrellas',cloudisles:'Islas de nube',amberwood:'Bosque ámbar',snowlantern:'Nieve',crystaloasis:'Oasis'};
for(const id of Object.keys(BIOMES))$('biome').add(new Option(names[id],id));$('biome').value='pearlcove';
const root=new URL('../../ArtDirectionV4/',import.meta.url);
const image=p=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('No se pudo cargar '+p));i.src=new URL(p,root)});
const engines=[new Render25D({strict:true}),new Render25D({strict:true})];
try{
 const response=await fetch(new URL('assets/full/manifest.json',root));if(!response.ok)throw Error('No está disponible el paquete Paperwood V5');
 const assets=await makeDemoArt(await response.json(),image),entities=await makeDemoEntities(assets);
 function draw(){
  const biome=$('biome').value,phase=$('phase').value,weather=$('weather').value;
  ['before','after'].forEach((id,i)=>{const c=$(id),r=c.getBoundingClientRect(),width=Math.round(r.width),height=Math.round(r.height),dpr=Math.min(2,devicePixelRatio||1);c.width=Math.round(width*dpr);c.height=Math.round(height*dpr);renderDemo(c.getContext('2d'),engines[i],entities,{biome,phase,weather,width,height,dpr,enabled:!!i})});
  $('status').textContent='8 sprites reales · misma posición y escala · cambia únicamente el contacto, las sombras y la luz.';
 }
 for(const id of ['biome','phase','weather'])$(id).addEventListener('change',draw);
 new ResizeObserver(draw).observe($('after'));draw();
}catch(e){$('status').textContent='Error: '+e.message;console.error(e)}
