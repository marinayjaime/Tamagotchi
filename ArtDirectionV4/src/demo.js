import {LINEAGES,FORMS,STAGES,ACTIONS} from './catalog.js';
import {SCENES,SCENE_ORDER} from './scenes.js';
import {PainterStage,makePortrait} from './painter.js';
import {glyph,setGlyph} from './icons.js';
import {FURNITURE,furnitureFile} from './furniture.js';
const layouts=new Map();let pieceID=0;
const $=id=>document.getElementById(id);
const state={lineage:'brumal',form:'brumin',biome:'mistwood',phase:'day',meters:{food:68,water:82,joy:73,energy:85,care:70},sound:false,busy:null,ready:false,editable:false,editing:false,selected:null,placing:null};
const game=document.querySelector('.game'),bubble=$('bubble'),panel=$('panel');
let bubbleUntil=0,selection=0,focusBefore=null;
let audio=null;
function clickSound(){
 if(!state.sound)return;
 try {
  audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();
  const oscillator=audio.createOscillator(),gain=audio.createGain();oscillator.type='sine';oscillator.frequency.setValueAtTime(330,audio.currentTime);oscillator.frequency.exponentialRampToValueAtTime(210,audio.currentTime+.065);
  gain.gain.setValueAtTime(.035,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.0008,audio.currentTime+.09);oscillator.connect(gain);gain.connect(audio.destination);oscillator.start();oscillator.stop(audio.currentTime+.095);
 }catch{}
}
const stage=new PainterStage($('scene'),{onIntent:intent=>{
 if(state.editing){editIntent(intent);return;}
 if(intent.type==='pet'){
  if(state.ready&&!state.busy){stage.emote('heart');say('¡Qué gustito!');state.meters.care=Math.min(100,state.meters.care+3);renderMeters();clickSound();$('tip').classList.add('dismissed');}
 }else if(intent.type==='ground'){$('tip').classList.add('dismissed');bubble.hidden=true;clickSound();}
 else if(intent.type==='actionStart'){const a=ACTIONS.find(x=>x.id===intent.action);if(a)say(a.line,a.duration);}
 else if(intent.type==='actionComplete'){const a=ACTIONS.find(x=>x.id===intent.action);if(a){state.meters[a.meter]=Math.min(100,state.meters[a.meter]+18);if(a.id==='play')state.meters.energy=Math.max(15,state.meters.energy-5);renderMeters();}state.busy=null;renderDock();renderIdentity();}
},onFrame:({anchor,zoom})=>{
 if(!bubble.hidden){if(!anchor||performance.now()>bubbleUntil){bubble.hidden=true}else{const x=Math.max(92,Math.min($('viewport').clientWidth-92,anchor.x)),y=Math.max(55,anchor.y);bubble.style.left=x+'px';bubble.style.top=y+'px';}}
 $('zoom-reset').hidden=zoom<1.01;
},onError:e=>console.error(e)});
window.nidoPreview=Object.freeze({get state(){return structuredClone(state)},stage,forms:FORMS,scenes:SCENES}); // inspection and smoke tests; no production state.
function say(text,ms=2000){bubble.textContent=text;bubble.hidden=false;bubbleUntil=performance.now()+ms;}
function renderMeters(){
 const labels={food:'Hambre',water:'Sed',joy:'Diversión',energy:'Energía'},color={food:'#8ba661',water:'#74a8b0',joy:'#d29b66',energy:'#a096bd'};
 $('meters').replaceChildren(...Object.entries(labels).map(([k,name])=>{const el=document.createElement('div');el.className='meter';el.title=name+' '+state.meters[k]+'%';el.setAttribute('aria-label',el.title);el.setAttribute('role','meter');el.setAttribute('aria-valuemin','0');el.setAttribute('aria-valuemax','100');el.setAttribute('aria-valuenow',state.meters[k]);const track=document.createElement('div');track.className='track';const fill=document.createElement('i');fill.style.width=state.meters[k]+'%';fill.style.setProperty('--value-color',color[k]);track.append(fill);el.append(glyph(k,{size:40}),track);return el;}));
}
function renderDock(){
 $('dock').hidden=state.editing;$('meters').hidden=state.editing;$('editor').hidden=!state.editing;
 $('dock').replaceChildren(...ACTIONS.map(action=>{
  const btn=document.createElement('button');btn.dataset.action=action.id;btn.type='button';btn.classList.toggle('active',state.busy===action.id);btn.disabled=!state.ready||!!state.busy;btn.setAttribute('aria-label',action.label);btn.append(glyph(action.id),document.createTextNode(action.label));btn.addEventListener('click',()=>act(action));return btn;
 }));
}
function act(action){
 if(!state.ready||state.busy)return;clickSound();$('tip').classList.add('dismissed');bubble.hidden=true;
 if(stage.doAction(action)){state.busy=action.id;renderDock();renderIdentity();}
}
function renderIdentity(){const f=FORMS[state.form];$('pet-name').textContent=f.name;$('mood-text').textContent=state.busy==='sleep'?'Descansando':state.busy?'Contento':'Tranquilo';$('place-name').textContent=SCENES[state.biome].name;game.dataset.biome=state.biome;game.dataset.phase=state.phase;}
async function portrait(el,id,sz=96){
 const token=el.dataset.portrait=Symbol(id).description+'-'+Math.random();try{const c=await makePortrait(id,sz);if(el.dataset.portrait===token)el.replaceChildren(c);}catch(e){console.error(e);}
}
function renderPhase(){game.dataset.phase=state.phase;setGlyph($('sun-icon'),state.phase);$('day-toggle').setAttribute('aria-label','Iluminación: '+({day:'día',dusk:'atardecer',night:'noche'}[state.phase]));document.querySelectorAll('[data-phase]').forEach(el=>{if(el.tagName==='BUTTON')el.setAttribute('aria-pressed',el.dataset.phase===state.phase?'true':'false')});}
function phase(p){if(!['day','dusk','night'].includes(p))return;state.phase=p;stage.setPhase(p);renderPhase();clickSound();}
function sound(){state.sound=!state.sound;$('sound-toggle').setAttribute('aria-label',state.sound?'Desactivar sonido':'Activar sonido');$('sound-toggle').setAttribute('aria-pressed',String(state.sound));setGlyph($('sound-icon'),'sound',{active:state.sound});clickSound();}
function choiceButton(cls,label,pressed,onclick){const b=document.createElement('button');b.type='button';b.className=cls;b.setAttribute('aria-pressed',String(pressed));b.addEventListener('click',onclick);if(label)b.setAttribute('aria-label',label);return b;}
function fillLineages(container){
 container.replaceChildren(...LINEAGES.map(l=>{const b=choiceButton('lineage-choice',l.label,l.id===state.lineage,()=>selectLineage(l.id,true));const pic=document.createElement('span');portrait(pic,l.forms[0].id);b.append(pic,document.createTextNode(l.label));return b;}));
}
function fillStages(container){
 const l=LINEAGES.find(l=>l.id===state.lineage);
 container.replaceChildren(...l.forms.map((f,i)=>{const b=choiceButton('stage-choice',f.name+' – '+STAGES[i],f.id===state.form,()=>selectForm(f.id));const pic=document.createElement('span');const name=document.createElement('span');name.textContent=f.name;const age=document.createElement('small');age.textContent=['Bebé','Infantil','Juvenil','Adulto'][i];portrait(pic,f.id);b.append(pic,name,age);return b;}));
}
function fillRooms(container){
 container.replaceChildren(...SCENE_ORDER.map(id=>{
  const r=SCENES[id],b=choiceButton('room-choice',r.name,id===state.biome,()=>{selectRoom(id);closePanel()});
  const img=document.createElement('img');img.src=r.image;img.alt='';img.loading='lazy';const copy=document.createElement('span'),title=document.createElement('strong'),sub=document.createElement('small');title.textContent=r.name;sub.textContent=r.description;copy.append(title,sub);b.append(img,copy);return b;
 }));
}
function updatePickers(){
 fillLineages($('lineage-desktop'));fillStages($('stage-desktop'));
 if(!panel.hidden&&panel.dataset.kind==='pet'){fillLineages($('lineages-panel'));fillStages($('stages-panel'))}
 if(!panel.hidden&&panel.dataset.kind==='rooms')fillRooms($('rooms-panel'));
}
async function setBusyLoad(promise){
 const token=++selection;state.ready=false;state.busy=null;stage.cancelAction();renderDock();$('loading').hidden=false;
 try{await promise;if(token!==selection)return false;state.ready=true;$('loading').hidden=true;renderDock();return true;}
 catch(e){if(token!==selection)return false;console.error(e);$('loading').innerHTML='No se ha podido cargar el arte. <button id="retry">Reintentar</button>';$('retry').onclick=()=>location.reload();return false;}
}
async function selectLineage(id,changeRoom=true){
 const l=LINEAGES.find(l=>l.id===id);if(!l)return;clickSound();state.lineage=id;state.form=l.forms[0].id;if(changeRoom)state.biome=l.biome;
 const wanted=state.form;rememberLayout();finishEdit();const ok=await setBusyLoad(Promise.all([stage.setForm(wanted,id),loadRoom(state.biome)]));
 if(ok){renderIdentity();portrait($('portrait'),state.form);updatePickers();stage.emote('spark');}
}
async function selectForm(id){
 const f=FORMS[id];if(!f)return;clickSound();state.form=id;state.lineage=f.lineage;const ok=await setBusyLoad(stage.setForm(id,f.lineage));
 if(ok){renderIdentity();portrait($('portrait'),id);updatePickers();stage.emote('spark');say(f.name+' · '+f.stage,2200);}
}
async function selectRoom(id){
 if(!SCENES[id])return;clickSound();rememberLayout();finishEdit();state.biome=id;const ok=await setBusyLoad(loadRoom(id));if(ok){renderIdentity();updatePickers();}
}
function openPanel(kind){
 focusBefore=document.activeElement;panel.dataset.kind=kind;const host=$('panel-body');host.replaceChildren();
 if(kind==='pet'){
  $('panel-title').textContent='Tu criatura';const l=document.createElement('div');l.id='lineages-panel';l.className='lineage-options';const title=document.createElement('p');title.textContent='Explora sus formas evolutivas.';const s=document.createElement('div');s.id='stages-panel';s.className='stage-options';host.append(l,title,s);fillLineages(l);fillStages(s);
 }else if(kind==='furniture'){
  $('panel-title').textContent='Añadir un mueble';const grid=document.createElement('div');grid.className='furniture-choices';for(const [id,f] of Object.entries(FURNITURE)){const b=choiceButton('furniture-choice',f.name,false,()=>{state.placing=id;state.selected=null;stage.selected=null;closePanel();renderEditor();});const img=document.createElement('img');img.src=furnitureFile(id);img.alt='';b.append(img,document.createTextNode(f.name));grid.append(b);}host.append(grid);
 }else{
  $('panel-title').textContent='Elige un refugio';const rooms=document.createElement('div');rooms.className='room-options';rooms.id='rooms-panel';host.append(rooms);fillRooms(rooms);const edit=document.createElement('button');edit.className='editor-launch';edit.textContent='Editar hogar';edit.onclick=()=>{closePanel();startEdit();};host.append(edit);if(state.editable){const full=document.createElement('button');full.className='editor-launch';full.textContent='Ver ilustración completa';full.onclick=async()=>{closePanel();rememberLayout();finishEdit();state.editable=false;await setBusyLoad(loadRoom(state.biome));};host.append(full);}
 }
 panel.hidden=false;$('close-panel').focus();clickSound();
}
function rememberLayout(){if(stage.editable&&stage.scene)layouts.set(stage.scene.id,structuredClone(stage.furniture));}
function loadRoom(id){return stage.setScene(id,{editable:state.editable,furniture:layouts.get(id)});}
function renderEditor(){renderDock();$('edit-remove').disabled=!state.selected;$('edit-hint').textContent=state.placing?'Toca el suelo para colocar '+FURNITURE[state.placing].name.toLowerCase()+'.':state.selected?'Toca el suelo para mover el mueble seleccionado.':'Toca un mueble para moverlo.';}
async function startEdit(){if(!state.ready)return;state.busy=null;state.editable=true;if(!stage.editable&&!(await setBusyLoad(loadRoom(state.biome)))){state.editable=false;return;}state.editing=true;stage.setEditing(true);bubble.hidden=true;renderEditor();}
function finishEdit(){if(!state.editing)return;rememberLayout();state.editing=false;state.selected=null;state.placing=null;stage.setEditing(false);renderDock();}
async function editIntent(intent){if(!state.ready)return;if(intent.type==='furniture'){if(state.placing)return;state.selected=intent.id;stage.selected=intent.id;renderEditor();return;}if(intent.type!=='ground')return;if(state.placing){const type=state.placing;state.placing=null;const item=await stage.addFurniture(type,intent.point,'added-'+(++pieceID));if(item&&state.editing){state.selected=item.id;stage.selected=item.id;}}else if(state.selected){stage.moveFurniture(state.selected,intent.point);}rememberLayout();renderEditor();}
$('edit-add').onclick=()=>openPanel('furniture');
$('edit-remove').onclick=()=>{if(state.selected)stage.removeFurniture(state.selected);state.selected=null;rememberLayout();renderEditor();};
$('edit-done').onclick=finishEdit;
function closePanel(){panel.hidden=true;focusBefore?.focus?.();focusBefore=null;clickSound();}
$('pet-info').onclick=()=>openPanel('pet');$('rooms-toggle').onclick=()=>openPanel('rooms');$('day-toggle').onclick=()=>phase(({day:'dusk',dusk:'night',night:'day'})[state.phase]);$('sound-toggle').onclick=sound;$('close-panel').onclick=closePanel;$('zoom-reset').onclick=()=>stage.resetView();
panel.addEventListener('pointerdown',e=>{if(e.target===panel)closePanel()});
panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closePanel()}if(e.key==='Tab'){const items=[...panel.querySelectorAll('button:not([disabled])')];let i=items.indexOf(document.activeElement);if(e.shiftKey&&i===0){e.preventDefault();items.at(-1)?.focus()}else if(!e.shiftKey&&i===items.length-1){e.preventDefault();items[0]?.focus()}}});
$('time-desktop').addEventListener('click',e=>{const b=e.target.closest('button[data-phase]');if(b)phase(b.dataset.phase)});
setGlyph($('house-icon'),'house');setGlyph($('sound-icon'),'sound');renderPhase();renderMeters();renderDock();renderIdentity();updatePickers();
(async()=>{if(await setBusyLoad(stage.load({form:state.form,lineage:state.lineage,biome:state.biome,phase:state.phase}))){portrait($('portrait'),state.form);renderIdentity();updatePickers();}})();
