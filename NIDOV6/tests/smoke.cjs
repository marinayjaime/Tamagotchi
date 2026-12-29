const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{createCanvas,Image}=require('@napi-rs/canvas');
const root=path.resolve('NIDOV6');
let imageLoads=0;class BrowserImage extends Image{set src(s){const p=path.resolve(root,s);require('sharp')(p).png().toBuffer().then(bytes=>{super.src=bytes;imageLoads++}).catch(e=>this.onerror?.(e))}get src(){return super.src}}
const canvas=createCanvas(393,852);
const listeners={};canvas.addEventListener=(e,fn)=>listeners[e]=fn;canvas.setPointerCapture=()=>{};canvas.getBoundingClientRect=()=>({left:0,top:0});
class El{constructor(dataset={}){this.dataset=dataset;this.hidden=false;this.disabled=false;this.textContent='';this.innerHTML='';this.scrollTop=0;this.clientWidth=393;this.clientHeight=852;this.events={};this.classList={toggle(){}}}addEventListener(e,fn){this.events[e]=fn}focus(){}}
const els=new Map(), get=s=>s==='#world'?canvas:(els.has(s)?els.get(s):(els.set(s,new El()),els.get(s)));
let opens=['inventory','decorate','phone'].map(x=>new El({open:x})),floors=['ground','loft'].map(x=>new El({floor:x}));els.set('[data-open=decorate]',opens[1]);
global.document={querySelector:get,querySelectorAll:s=>s==='[data-open]'?opens:s==='[data-floor]'?floors:[],createElement:()=>createCanvas(1,1),addEventListener(){},hidden:false};
global.Image=BrowserImage;global.devicePixelRatio=1;global.matchMedia=()=>({matches:false});global.ResizeObserver=class{observe(){}};let store={};global.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v};global.fetch=async p=>({json:async()=>JSON.parse(fs.readFileSync(path.resolve(root,p),'utf8'))});
let raf;global.requestAnimationFrame=fn=>{raf=fn};global.setInterval=()=>0;global.window=global;
const clickData=d=>get('#panel-content').events.click({target:{closest:()=>({dataset:d})}});
const click=(s)=>get(s).onclick();
(async()=>{
 await import(path.resolve('NIDOV6/main.mjs'));assert(window.__nidoDemo,'game load');let demo=window.__nidoDemo;assert(imageLoads>=50);
 // Actual canvas from production prototype module (not browser screenshot).
 click('#light-toggle');click('#light-toggle');raf(1000);fs.writeFileSync('NIDOV6/review/home-night.png',canvas.toBuffer('image/png'));
 click('#light-toggle');click('#light-toggle');raf(1050);fs.writeFileSync('NIDOV6/review/home-day.png',canvas.toBuffer('image/png'));
 // Camera and village travel
 opens[2].onclick();assert(get('#panel-content').innerHTML.includes('Momentos'));clickData({app:'map'});assert(get('#panel-content').innerHTML.includes('data-go="village"'));clickData({go:'village'});assert.equal(demo.state.scene,'village');raf(1100);fs.writeFileSync('NIDOV6/review/village-day.png',canvas.toBuffer('image/png'));
 // Reactions, rewards, mail, state persistence.
 opens[2].onclick();clickData({app:'rewards'});let before=demo.state.coins;clickData({claim:'daily'});assert.equal(demo.state.coins,before+40);clickData({claim:'daily'});assert.equal(demo.state.coins,before+40);
 click('#back');clickData({app:'moments'});let key=demo.state.visits.at(-1)+'-moka';clickData({like:key});assert(demo.state.liked.includes(key));clickData({like:key});assert(!demo.state.liked.includes(key));
 click('#back');clickData({app:'mail'});clickData({claim:'mail'});assert(demo.state.collections.includes('bloom'));click('#back');clickData({app:'map'});clickData({go:'home'});raf(1150);
 // Select dresser via actual hit area; rotate and save (without changing other objects).
 opens[1].onclick();raf(1200);let item=demo.hit.find(h=>h.item?.id==='dresser1');assert(item,'dresser hit');let c=demo.camera;let bx=item.box[0]+item.box[2]/2,by=item.box[1]+item.box[3]/2;
 let x=(bx-c.x)*c.scale+c.vw/2,y=(by-c.y)*c.scale+c.vh/2;
 listeners.pointerdown({pointerId:1,clientX:x,clientY:y});listeners.pointerup({pointerId:1,clientX:x,clientY:y,type:'pointerup'});assert.equal(demo.selected,'dresser1');
 let dir=demo.draft.find(x=>x.id==='dresser1').dir;click('#rotate');assert.equal(demo.draft.find(x=>x.id==='dresser1').dir,(dir+1)%4);click('#save-edit');assert.equal(demo.state.furniture.find(x=>x.id==='dresser1').dir,(dir+1)%4);
 // Verify tree pulses and water ripple in actual scene callbacks, using zoom to pan; tap visible left tree.
 raf(1250);let c2=demo.camera;const worldTap=(wx,wy,id)=>{let x=(wx-c2.x)*c2.scale+c2.vw/2,y=(wy-c2.y)*c2.scale+c2.vh/2;listeners.pointerdown({pointerId:id,clientX:x,clientY:y});listeners.pointerup({pointerId:id,clientX:x,clientY:y,type:'pointerup'})};worldTap(290,95,2);assert(demo.pulses>=1);worldTap(150,1450,3);assert(demo.ripples>=1);
 assert(JSON.parse(Object.values(store)[0]).claimed.length===1);
 console.log('PASS: load '+imageLoads+' images, travel, reward once, likes, mail, decoration rotate+save, tree touch, water ripple, persistence');
 process.exit(0);
})().catch(err=>{console.error(err);process.exit(1)});
