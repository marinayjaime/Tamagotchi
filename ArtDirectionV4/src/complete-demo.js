import {openArt,drawSprite,ART_BASE} from './full-art.js';
import {HousePlan2D,U,mod4} from './house-plan2d.js';
import {HOMES,makeSamplePlan} from './sample-plans.js';
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],status=s=>{$('status').textContent=s};
const labels={complete:'Dormitorio, cocina, baño y salón',plan:'Mobiliario independiente · plano de demostración',garden:'Exterior de cultivo y descanso',catalog:'150 objetos con su identificador de NIDO'};
const catNames={sleep:'Dormitorio',living:'Salón',decor:'Decoración',study:'Estudio',small:'Objetos y juguetes',kitchen:'Cocina',bath:'Baño',play:'Juego',plants:'Plantas',rugs:'Alfombras',wall:'Pared',top:'Objetos',toy:'Juguetes'};
let art,house,biome='mistwood',view='complete',selected=null,placing=null,moving=false,seq=0,renderSeq=0,gallerySeq=0;
const plans=new Map(Object.keys(HOMES).map(b=>[b,makeSamplePlan(b)])),plan=()=>plans.get(biome);
const canvas=$('canvas'),g=canvas.getContext('2d');
async function render(){if(!house||view!=='plan')return;const t=++renderSeq;await house.setPlan(plan());if(t!==renderSeq||view!=='plan')return;
 const d=Math.min(devicePixelRatio||1,2),w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);g.setTransform(d,0,0,d,0,0);house.selected=selected;house.render(g,w,h,{biome});updateTools();}
function updateTools(){for(const id of ['rotate','move','remove'])$(id).disabled=!selected;}
function option(select,text,value){const o=new Option(text,value);select.add(o);}
async function setView(v){view=v;all('[data-view]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.view===view)));$('title').textContent=HOMES[biome].place;$('subtitle').textContent=labels[v];$('scene').hidden=v==='catalog';$('illustration').hidden=v==='plan';canvas.hidden=v!=='plan';$('tools').hidden=v!=='plan';$('catalog').hidden=v!=='catalog';
 if(v==='plan'){await render();status(placing?'Elige la posición de '+art.get(placing).name+'.':'Toca un mueble para moverlo, girarlo o quitarlo.');}
 else if(v==='catalog'){status('Selecciona un objeto para colocarlo en el plano.');await gallery();}
 else{const key=biome+'-'+v,src=art.manifest.scenes.find(x=>x.id===key);$('illustration').src=new URL(src.file,ART_BASE).href;$('illustration').alt=HOMES[biome].place+' · '+labels[v];status('');}}
async function gallery(){const run=++gallerySeq,query=$('search').value.toLocaleLowerCase().trim(),cat=$('category').value,grid=$('grid');grid.replaceChildren();let matches=art.list(cat||null).filter(x=>(x.name+' '+x.id).toLowerCase().includes(query));
 const entries=matches.map(item=>{const b=document.createElement('button');b.className='item';const c=document.createElement('canvas');c.width=180;c.height=120;const label=document.createElement('span');label.textContent=item.name;const id=document.createElement('small');id.textContent=item.id;b.append(c,label,id);b.onclick=()=>{placing=item.id;moving=false;selected=null;setView('plan').catch(fail)};grid.append(b);return [item,c]});
 await Promise.all(entries.map(async ([item,c])=>{const s=await art.sprite(item.id);if(run!==gallerySeq)return;const ratio=s.rect[2]/s.rect[3],w=Math.min(170,110*ratio),h=w/ratio;drawSprite(c.getContext('2d'),s,{x:(180-w)/2,y:(120-h)/2,w,h});}));if(run===gallerySeq)status(matches.length+' objetos · selecciona uno para colocarlo.');
}
function fail(e){console.error(e);status('Error: '+e.message)}
function current(){return plan().items.find(i=>i.id===selected)}
function clickPlan(e){const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,hit=house.pick(x,y);
 if(placing||moving){const item=moving?current():null,kind=item?.kind||placing,rule=art.get(kind),at=house.groundAt(x,y);if(!at)return;
  const p=plan(),o=item||{id:'demo-'+(++seq),kind,turn:0,lift:0};
  if(rule.slot==='top'){const host=p.items.find(i=>i.id===hit?.id&&i.id!==o.id),tops=host&&art.get(host.kind).tops;if(!tops?.length){status('Selecciona una mesa, encimera u otro mueble con superficie.');return}const spot=tops.findIndex((_,j)=>!p.items.some(i=>i.id!==o.id&&i.host===host.id&&i.spot===j));if(spot<0){status('Esta superficie está ocupada.');return}Object.assign(o,{host:host.id,spot});}
  else {let ix=Math.round(at[0]/U),iz=Math.round(at[1]/U),turn=mod4(o.turn),w=turn%2?rule.d:rule.w,d=turn%2?rule.w:rule.d;if(['wall','window'].includes(rule.slot)){if(at[1]<(1.2-p.rows*.6)+1.2){turn=0;iz=4-2*p.rows;}else{turn=1;ix=-p.cols;}w=turn%2?rule.d:rule.w;d=turn%2?rule.w:rule.d;}Object.assign(o,{x:Math.min(p.cols-w,Math.max(-p.cols,ix-Math.floor(w/2))),z:Math.min(4-d,Math.max(4-2*p.rows,iz-Math.floor(d/2))),turn});}
  if(!item)p.items.push(o);selected=o.id;placing=null;moving=false;render().catch(fail);status('Objeto colocado en el plano de prueba.');return;
 }
 selected=hit?.id||null;render().catch(fail);status(selected?art.get(current().kind).name:'Selecciona un objeto del plano.');
}
canvas.addEventListener('pointerup',clickPlan);new ResizeObserver(()=>render().catch(fail)).observe(canvas);
async function boot(){art=await openArt();house=new HousePlan2D(art);for(const [id,t] of Object.entries(HOMES)){const b=document.createElement('button');b.textContent=t.name;const s=document.createElement('small');s.textContent=t.place;b.append(s);b.dataset.home=id;b.setAttribute('aria-pressed',String(id===biome));b.onclick=()=>{biome=id;selected=null;placing=null;moving=false;all('[data-home]').forEach(i=>i.setAttribute('aria-pressed',String(i.dataset.home===id)));setView(view).catch(fail)};$('homes').append(b)}
 all('[data-view]').forEach(b=>b.onclick=()=>{placing=null;moving=false;setView(b.dataset.view).catch(fail)});
 option($('category'),'Todas','');for(const cat of [...new Set(art.rules.items.map(x=>x.cat))])option($('category'),catNames[cat]||cat,cat);
 for(const key of ['floor','paper']){const select=$(key);for(const s of art.rules[key==='floor'?'floors':'papers'])option(select,s.name,s.index);select.onchange=()=>{plan()[key]=String.fromCharCode(97+Number(select.value)).repeat(19*17);render().catch(fail)}}
 $('search').oninput=()=>gallery().catch(fail);$('category').onchange=()=>gallery().catch(fail);$('add').onclick=()=>setView('catalog').catch(fail);
 $('rotate').onclick=()=>{const o=current();if(o){o.turn=mod4(o.turn+1);render().catch(fail)}};
 $('move').onclick=()=>{if(current()){moving=true;status('Toca una nueva posición para el mueble.')}};
 $('remove').onclick=()=>{const p=plan();p.items=p.items.filter(o=>o.id!==selected&&o.host!==selected);selected=null;moving=false;render().catch(fail)};
 $('reset').onclick=()=>{plans.set(biome,makeSamplePlan(biome));selected=null;placing=null;moving=false;render().catch(fail)};
 await setView('complete');}
boot().catch(fail);
