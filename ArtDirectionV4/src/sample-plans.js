/** Example native-layout snapshots for the three original houses. Not saved games. */
import {COLS,ROWS} from './house-plan2d.js';
export const HOMES={
 mistwood:{name:'Brumal',place:'Bosque de bruma',bed:'bed_bear',tub:'tub_barrel',rug:'rug_round',lamp:'lamp_mushroom',floor:0,wall:0},
 pearlcove:{name:'Nácar',place:'Cala de nácar',bed:'bed_nest',tub:'tub_sunflower',rug:'rug_flower',lamp:'lamp_crystal',floor:3,wall:8},
 starlitgrove:{name:'Lucero',place:'Colina estelar',bed:'bed_cloud',tub:'tub_sunflower',rug:'rug_star',lamp:'lamp_moon',floor:5,wall:9}
};
export function makeSamplePlan(biome){
 const theme=HOMES[biome];if(!theme)throw Error('Unknown house');
 const rows=13,floor=[],paper=[],across=Array((COLS-1)*ROWS).fill('.'),along=Array(COLS*ROWS).fill('.'),items=[];
 for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
  const bath=c<6&&r<7,kitchen=c>=11&&r>=8,bed=c<9&&r>=8;
  floor.push(String.fromCharCode(97+(bath?2:kitchen?1:bed?theme.floor:theme.floor)));
  paper.push(String.fromCharCode(97+(bath?1:kitchen?4:theme.wall)));
 }
 for(let r=0;r<7;r++)across[r*(COLS-1)+5]=(r===4?'d':'w');
 for(let c=0;c<6;c++)along[6*COLS+c]=(c===4?'d':'w');
 for(let r=8;r<rows;r++)across[r*(COLS-1)+9]=(r===9?'d':'r');
 const add=(id,kind,x,z,turn=0,lift=0)=>items.push({id,kind,x,z,turn,lift});
 const top=(id,kind,host,spot=0)=>items.push({id,kind,host,spot,turn:0});
 // Bedroom at back left.
 add('bed',theme.bed,-18,-21);add('side','nightstand',-10,-21);top('lamp','lamp_table','side');
 add('ward','wardrobe',-7,-21);add('bedrug','rug_small',-17,-14);
 // Kitchen at back right.
 add('sink','sink',2,-21);add('stove','stove',6,-21);add('fridge','fridge',10,-21);add('counter','counter',14,-21);
 top('tea','teapot','counter',0);top('fruit','fruit','counter',1);
 add('table','table_round',9,-13);add('seat1','stool',7,-11);add('seat2','chair',13,-12);
 // Washroom at front left.
 add('tub',theme.tub,-18,-8);add('loo','toilet',-12,-8);add('basin','basin',-18,0);add('mat','bath_mat',-13,-1);
 // Living & play in the open foreground.
 add('rug',theme.rug,-4,-7);add('sofa','sofa_cloud',-3,-11);add('coffee','coffee_table',-2,-5);top('cup','mug','coffee');
 add('bookcase','bookcase_low',15,-8);add('floorlamp',theme.lamp,15,-3);
 add('plant','plant_bloom',-6,0);add('toy','toy_ball',5,0);
 return {cols:COLS,rows,floor:floor.join(''),paper:paper.join(''),across:across.join(''),along:along.join(''),items};
}
