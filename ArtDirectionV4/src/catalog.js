// Canonical NIDO launch scope. No mutation of GameCore saves.
export const LINEAGES = [
 {id:'brumal', label:'Bosque', biome:'mistwood', color:'#80985c', forms:[
  {id:'brumin',name:'Brumin',size:.105},{id:'hojuelo',name:'Hojuelo',size:.115},{id:'helechin',name:'Helechín',size:.128},{id:'brumel',name:'Brumel',size:.143}]},
 {id:'nacar',label:'Agua',biome:'pearlcove',color:'#689c9f',forms:[
  {id:'nacarin',name:'Nacarín',size:.105},{id:'burbujel',name:'Burbujel',size:.115},{id:'espumela',name:'Espumela',size:.128},{id:'nacaro',name:'Nácaro',size:.143}]},
 {id:'lucero',label:'Estelar',biome:'starlitgrove',color:'#8d83ae',forms:[
  {id:'lucin',name:'Lucín',size:.105},{id:'chispin',name:'Chispín',size:.115},{id:'cometin',name:'Cometín',size:.128},{id:'luminza',name:'Luminza',size:.143}]}
];
export const STAGES=['Recién nacido','Infantil','Juvenil','Adulto'];
export const FORMS=Object.fromEntries(LINEAGES.flatMap((l,row)=>l.forms.map((f,col)=>[f.id,{...f,lineage:l.id,row,col,stage:STAGES[col]}])));
const OLD={musguito:'hojuelo',zarzal:'helechin',cortezo:'helechin',raizel:'brumel',topazu:'brumel',orelia:'brumel',perlina:'burbujel',marejin:'espumela',lagunel:'espumela',ondel:'nacaro',lluviaz:'nacaro',coralin:'nacaro',velin:'chispin',brisel:'cometin',nocturel:'cometin',nubel:'luminza',alisca:'luminza',sidera:'luminza'};
export function resolveForm(id,lineage){
 if(FORMS[id])return FORMS[id];
 if(OLD[id])return FORMS[OLD[id]];
 if(['aurorel','umbrio','floran'].includes(id)){const l=LINEAGES.find(x=>x.id===lineage);return l?FORMS[l.forms[3].id]:null;}
 return null; // unknown is explicit rather than silently showing another creature.
}
export const ACTIONS=[
 {id:'feed',label:'Comer',meter:'food',clip:'Eat',line:'¡Qué rico!',duration:3000},
 {id:'water',label:'Beber',meter:'water',clip:'Drink',line:'Glup…',duration:2200},
 {id:'play',label:'Jugar',meter:'joy',clip:'Happy',line:'¡Otra vez!',duration:3600},
 {id:'care',label:'Cuidar',meter:'care',clip:'Pet',line:'Mmm…',duration:2500},
 {id:'sleep',label:'Dormir',meter:'energy',clip:'Sleep',line:'Zzz…',duration:5200}
];
