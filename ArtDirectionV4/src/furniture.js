// Original movable objects, independent of fixed full-scene illustration.
// Coordinates are normalized art-plane foot anchors, not GameCore furniture IDs.
export const FURNITURE={
 bed:{name:'Cama de hojas',size:.18,slot:'floor'},
 sideboard:{name:'Aparador de roble',size:.16,slot:'floor'},
 chair:{name:'Butaca de lino',size:.14,slot:'floor'},
 rug:{name:'Alfombra bordada',size:.115,slot:'ground'},
 bookcase:{name:'Librería de sauce',size:.22,slot:'floor'},
 table:{name:'Mesa de raíz',size:.12,slot:'floor'},
 trunk:{name:'Baúl de mimbre',size:.105,slot:'floor'},
 plant:{name:'Helecho en maceta',size:.095,slot:'floor'},
 stove:{name:'Estufa de hierro',size:.17,slot:'floor'},
 basin:{name:'Lavabo de porcelana',size:.15,slot:'floor'},
 lamp:{name:'Farol de bellota',size:.18,slot:'floor'},
 telescope:{name:'Telescopio de nogal',size:.20,slot:'floor'}
};
export const furnitureFile=id=>'assets/furniture/'+id+'.webp';
export const STARTER_FURNITURE={
 mistwood:[
  ['bed',.78,.44],['bookcase',.49,.405],['sideboard',.26,.535],['stove',.19,.60],['chair',.36,.58],['rug',.51,.71],['table',.73,.63],['trunk',.82,.54],['plant',.33,.72],['lamp',.885,.49]
 ],
 pearlcove:[
  ['bed',.44,.45],['sideboard',.66,.40],['basin',.72,.46],['chair',.77,.57],['bookcase',.49,.37],['rug',.52,.71],['table',.69,.61],['trunk',.35,.55],['plant',.32,.68],['lamp',.73,.50]
 ],
 starlitgrove:[
  ['bed',.30,.56],['sideboard',.73,.54],['telescope',.58,.49],['bookcase',.40,.51],['chair',.32,.62],['rug',.49,.72],['table',.70,.65],['trunk',.76,.59],['plant',.34,.73],['lamp',.87,.59]
 ]
};
export function defaultFurniture(biome){return (STARTER_FURNITURE[biome]||[]).map(([type,x,y],i)=>({id:biome+'-'+i,type,pos:[x,y]}))}
