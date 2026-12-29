export const directions=['Frente','Derecha','Detrás','Izquierda'];
export const catalog={
  dresser:{name:'Cómoda de roble',width:1.55,depth:.85,height:104,turn:true,group:'Muebles'},
  bed:{name:'Cama de musgo',width:1.45,depth:2.15,height:108,turn:true,group:'Muebles',sideSwap:true},
  sofa:{name:'Sofá de lino',width:2.25,depth:1.15,height:102,turn:true,group:'Muebles',sideSwap:true},
  bookcase:{name:'Biblioteca',width:1.45,depth:.55,height:155,turn:true,group:'Muebles'},
  'tea-table':{name:'Mesa de té',width:1.9,depth:1.15,height:115,turn:true,group:'Muebles'},
  chest:{name:'Baúl de cedro',width:1.55,depth:.8,height:80,turn:true,group:'Muebles'},
  bench:{name:'Banco de jardín',width:1.8,depth:.85,height:100,turn:true,group:'Muebles',sideSwap:true},
  rug:{name:'Alfombra tejida',width:2.6,depth:1.6,height:0,turn:true,flat:true,group:'Muebles'},
  lamp:{name:'Lámpara de lino',width:.55,depth:.55,height:132,group:'Muebles'},
  plant:{name:'Planta de interior',width:.65,depth:.65,height:82,group:'Plantas'},
  'flower-pot':{name:'Maceta de pradera',width:.65,depth:.65,height:70,group:'Plantas'},
  'watering-can':{name:'Regadera',width:.6,depth:.55,height:48,group:'Objetos'},
  'wood-charm':{name:'Amuleto de madera',width:.5,depth:.4,height:49,group:'Colecciones'}
};
export const floors={
  ground:{name:'Planta baja',origin:[444,647],u:[-49,19],v:[61,20],size:[6.25,7.15],blocks:[{u:0,v:2.6,w:1.18,d:3.0}]},
  loft:{name:'Altillo',origin:[443,391],u:[-49,18],v:[61,19],size:[5.05,1.85],blocks:[]}
};
export const defaultFurniture=[
  {id:'bed1',type:'bed',floor:'loft',u:3.52,v:.83,dir:0},
  {id:'lamp1',type:'lamp',floor:'loft',u:1.3,v:.45,dir:0},
  {id:'shelf1',type:'bookcase',floor:'ground',u:.33,v:1.25,dir:0},
  {id:'sofa1',type:'sofa',floor:'ground',u:4.7,v:.65,dir:1},
  {id:'rug1',type:'rug',floor:'ground',u:3.55,v:3.5,dir:0},
  {id:'table1',type:'tea-table',floor:'ground',u:3.5,v:3.4,dir:0},
  {id:'chest1',type:'chest',floor:'ground',u:.53,v:6.36,dir:0},
  {id:'plant1',type:'plant',floor:'ground',u:1.9,v:2.0,dir:0},
  {id:'dresser1',type:'dresser',floor:'ground',u:2.05,v:.45,dir:1}
];
export const project=(f,u,v)=>[f.origin[0]+u*f.u[0]+v*f.v[0],f.origin[1]+u*f.u[1]+v*f.v[1]];
export function unproject(f,x,y){const a=x-f.origin[0],b=y-f.origin[1],det=f.u[0]*f.v[1]-f.u[1]*f.v[0];return {u:(a*f.v[1]-b*f.v[0])/det,v:(f.u[0]*b-f.u[1]*a)/det}}
export function dimensions(type,dir){const c=catalog[type];return dir%2?[c.width,c.depth]:[c.depth,c.width]}
export function bounds(o){const [w,d]=dimensions(o.type,o.dir);return {u:o.u-w/2,v:o.v-d/2,w,d}}
export function footprint(o){const f=floors[o.floor],b=bounds(o);return [[b.u,b.v],[b.u+b.w,b.v],[b.u+b.w,b.v+b.d],[b.u,b.v+b.d]].map(([u,v])=>project(f,u,v))}
const overlap=(a,b)=>a.u<b.u+b.w-.035&&a.u+a.w>b.u+.035&&a.v<b.v+b.d-.035&&a.v+a.d>b.v+.035;
export function isValid(o,items){const f=floors[o.floor],b=bounds(o);if(b.u<-.001||b.v<-.001||b.u+b.w>f.size[0]+.001||b.v+b.d>f.size[1]+.001)return false;
 if(f.blocks.some(x=>overlap(b,x)))return false;
 return !items.some(x=>x.id!==o.id&&x.floor===o.floor&&!catalog[x.type].flat&&!catalog[o.type].flat&&overlap(b,bounds(x)));
}
export function place(o,u,v,{snap=true}={}){
 const f=floors[o.floor],c=catalog[o.type];let dir=o.dir||0;
 // La pared v=0 da hacia la derecha; las dos paredes son perpendiculares.
 if(snap&&c.turn&&!c.flat){const [w,d]=dimensions(o.type,dir),du=u-w/2,dv=v-d/2;
   if(dv<.35&&dv<=du){dir=1;v=c.depth/2+.025}
   else if(du<.35){dir=0;u=c.depth/2+.025}
 }
 const [w,d]=dimensions(o.type,dir);u=Math.max(w/2,Math.min(f.size[0]-w/2,u));v=Math.max(d/2,Math.min(f.size[1]-d/2,v));
 return {...o,u:Math.round(u*1000)/1000,v:Math.round(v*1000)/1000,dir};
}
export function spriteId(o){const c=catalog[o.type];if(!c.turn)return o.type;let ix=o.dir; if(c.sideSwap&&ix%2)ix=4-ix;return o.type+'-'+ix}
