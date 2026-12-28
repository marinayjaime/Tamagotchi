// Original hand-inked small UI glyphs, drawn with Canvas (no external icon fonts).
const INK='#69503b',CREAM='#faedcf',GOLD='#d8a85f',GREEN='#80975b',RED='#cf866c',BLUE='#78a9ad',PURPLE='#9690bd';
export function glyph(name,{size=64,active=false}={}){
 const c=document.createElement('canvas');c.width=size;c.height=size;
 const g=c.getContext('2d');g.scale(size/40,size/40);drawGlyph(g,name,active);c.setAttribute('aria-hidden','true');return c;
}
export function drawGlyph(g,name,active=false){
 g.save();g.lineWidth=1.6;g.strokeStyle=INK;g.lineJoin='round';g.lineCap='round';
 const shape=(d,fill,stroke=true)=>{const p=new Path2D(d);if(fill){g.fillStyle=fill;g.fill(p)}if(stroke)g.stroke(p);};
 const el=(x,y,a,b,fill)=>{g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fillStyle=fill;g.fill();g.stroke()};
 const line=d=>shape(d,null);
 switch(name){
 case 'feed':case 'food':
  shape('M7 19 Q8 32 19 34 Q31 34 33 19 Z',GOLD);el(20,19,13,4,CREAM);el(16,17,5,3,RED);el(24,16,5.5,4,RED);shape('M20 13 Q13 3 19 5 Q26 6 22 13 Z',GREEN);line('M20 14 Q23 8 26 8');line('M12 27 Q20 31 28 26');break;
 case 'water':
  shape('M20 5 C18 10 8 18 9 25 C10 35 29 36 31 25 C32 18 23 10 20 5 Z',BLUE);shape('M17 15 Q10 23 16 28 Q12 21 18 16 Z','#c3e1d7',false);break;
 case 'play':case 'joy':
  el(20,20,13,13,RED);shape('M9 13 Q18 18 27 31 Q29 29 30 26 Q21 12 13 9 Z',CREAM);line('M9 19 Q17 22 23 32');break;
 case 'care':
  shape('M20 33 C17 30 5 23 6 15 C7 7 15 7 20 13 C24 6 34 8 34 16 C33 24 24 30 20 33 Z',RED);shape('M19 11 L21 11 L21 16 L26 16 L26 18 L21 18 L21 23 L19 23 L19 18 L14 18 L14 16 L19 16 Z',CREAM,false);break;
 case 'sleep':case 'energy':case 'night':
  shape('M27 6 C17 5 9 12 9 23 C9 34 23 38 32 27 C20 31 13 17 27 6 Z',PURPLE);shape('M30 7 L31 10 L34 11 L31 12 L30 15 L29 12 L26 11 L29 10 Z',GOLD);break;
 case 'day':
  el(20,20,9,9,GOLD);for(let i=0;i<8;i++){const a=i*Math.PI/4;line('M'+(20+13*Math.cos(a))+' '+(20+13*Math.sin(a))+' L'+(20+16*Math.cos(a))+' '+(20+16*Math.sin(a)));}break;
 case 'dusk':
  el(20,21,10,9,GOLD);shape('M4 23 Q20 20 36 23 L36 32 L4 32 Z',PURPLE);line('M7 30 L33 30');break;
 case 'house':
  shape('M7 18 L7 33 L33 33 L33 18 L20 7 Z',CREAM);shape('M3 19 L20 5 L37 19 L31 22 L20 13 L9 22 Z',GREEN);shape('M16 33 L16 23 Q20 19 24 23 L24 33 Z','#b88956');line('M11 25 L13 25');break;
 case 'sound':
  shape('M6 16 L12 16 L20 9 L20 31 L12 24 L6 24 Z',GOLD);
  if(active){line('M24 13 Q33 20 24 27');line('M29 9 Q40 20 29 31');}else line('M25 14 L34 27 M34 14 L25 27');break;
 case 'pet':
  el(20,25,11,8,GREEN);el(9,14,4,5,GREEN);el(17,10,4,5,GREEN);el(25,11,4,5,GREEN);el(32,16,4,5,GREEN);break;
 default:el(20,20,10,10,GREEN);
 }
 g.restore();
}
export function setGlyph(element,name,options){element.replaceChildren(glyph(name,options));}
