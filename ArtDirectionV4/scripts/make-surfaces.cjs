/** Original hand-inked procedural surface artwork, not edits to scene images. */
const {createCanvas}=require('@napi-rs/canvas'),sharp=require('sharp'),fs=require('fs/promises'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),N=256;
const floors=['planks','checks','tiles','boards','hex','parquet','carpet','stone','petals','cloud'];
const papers=['motif','bath','stripes','plain','gingham','panel','dots','brick','scallop','night'];
const palettes={
 planks:['#bc9268','#cba47b','#966b4a'],checks:['#e8dbc1','#a7b49b','#9e9579'],tiles:['#e9d8b7','#b2c7be','#a99c83'],boards:['#a6815e','#b99065','#795a42'],hex:['#e3ceac','#c3ae8a','#a18f70'],parquet:['#c8a77a','#af895c','#806447'],carpet:['#a9b29a','#b9bea6','#77836b'],stone:['#b8b3a5','#c6bdab','#858377'],petals:['#dbc9b0','#b98d87','#967e85'],cloud:['#d4d7cb','#ede4d3','#a9b5b7'],
 motif:['#d9c4a0','#84976b','#a7916e'],bath:['#dfdbc3','#9ebdb9','#96a59a'],stripes:['#e6d6b7','#bd9e84','#ac987a'],plain:['#e9d5b3','#e5ccaa','#bda786'],gingham:['#ecdcc4','#c29a8c','#ad897a'],panel:['#c4a181','#a68567','#80654f'],dots:['#e6d6b8','#a6b492','#978b73'],brick:['#b88d76','#c79a7f','#8b6959'],scallop:['#c4d2c4','#d8dfcd','#8ca398'],night:['#717d95','#8890a5','#d7c79b']
};
function make(id,seed){
 let v=seed*977+413;const random=()=>{v=(Math.imul(v,1664525)+1013904223)|0;return(v>>>0)/4294967296};
 const c=createCanvas(N,N),g=c.getContext('2d'),[base,b,ink]=palettes[id];
 g.fillStyle=base;g.fillRect(0,0,N,N);g.lineCap='round';g.lineJoin='round';
 const line=(x,y,X,Y,color=ink,w=1.2)=>{g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=color;g.lineWidth=w;g.stroke()};
 const poly=(p,fill,stroke=ink,w=1.2)=>{g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}};
 const ellipse=(x,y,rx,ry,fill,stroke=null)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke()}};
 if(['planks','boards','panel'].includes(id)){
  let s=id==='panel'?64:id==='boards'?64:32;
  for(let x=0;x<N;x+=s){g.fillStyle=(x/s)%2?base:b;g.fillRect(x,0,s,N);line(x,0,x,N,ink,1.8);
   for(let q=0;q<7;q++){const p=x+4+random()*(s-8),y=random()*180;g.strokeStyle=ink+'65';g.lineWidth=.8;g.beginPath();g.moveTo(p,y);g.bezierCurveTo(p+random()*5-2,y+20,p-3,y+50,p+1,y+75);g.stroke();}
  }for(let y=64;y<N;y+=64)for(let x=0;x<N;x+=2*s)line(x+(y/64%2)*s,y,x+(y/64%2)*s+s,y,ink,.9);
  if(id==='panel')for(let x=3;x<N;x+=s)for(let y=3;y<N;y+=128){g.strokeStyle=ink;g.lineWidth=2;g.strokeRect(x,y,s-6,122);}
 }else if(['checks','tiles','bath','gingham'].includes(id)){
  let s=id==='gingham'?32:64;for(let y=0;y<N;y+=s)for(let x=0;x<N;x+=s){if((x/s+y/s)%2){g.fillStyle=b;g.fillRect(x,y,s,s)}if(id!=='gingham'){g.strokeStyle=ink;g.lineWidth=1.2;g.strokeRect(x+.6,y+.6,s-1.2,s-1.2)}}
  if(id==='gingham')for(let j=0;j<N;j+=s*2){g.fillStyle=ink+'27';g.fillRect(j,0,s,N);g.fillRect(0,j,N,s)}
 }else if(id==='hex'){
  for(let y=-26,row=0;y<N+50;y+=48,row++)for(let x=-32+(row%2?32:0);x<N+64;x+=64){poly([[x,y-32],[x+32,y-16],[x+32,y+16],[x,y+32],[x-32,y+16],[x-32,y-16]],random()>.5?base:b)}
 }else if(id==='parquet'){
  for(let y=0;y<N;y+=64)for(let x=0;x<N;x+=64)for(let i=0;i<4;i++){let odd=(x/64+y/64)%2;g.fillStyle=i%2?b:base;let X=odd?x+i*16:x,Y=odd?y:y+i*16,W=odd?16:64,H=odd?64:16;g.fillRect(X,Y,W,H);g.strokeStyle=ink;g.strokeRect(X,Y,W,H)}
 }else if(id==='carpet'){for(let y=0;y<N;y+=4)for(let x=0;x<N;x+=8)line(x+(y%8?4:0),y,x+4+(y%8?4:0),y+3,random()>.5?b:ink+'55',.9);
 }else if(id==='stone'||id==='brick'){let s=id==='brick'?38:64;for(let y=-s;y<=N;y+=s)for(let x=-96+(Math.round(y/s)%2?48:0);x<N+48;x+=96){g.fillStyle=random()>.5?b:base;g.strokeStyle=ink;g.lineWidth=1.8;g.beginPath();g.roundRect(x+2,y+2,91,s-4,5);g.fill();g.stroke()}}
 else if(id==='motif'||id==='petals'){
  for(let y=16;y<N;y+=64)for(let x=16;x<N;x+=64){g.save();g.translate(x+(Math.floor(y/64)%2?16:0),y);
   if(id==='motif'){line(0,14,0,-12,b,1.7);for(let z=-10;z<12;z+=7){g.save();g.translate(0,z);g.rotate(-.64);ellipse(-4,0,7,3,b);g.rotate(1.34);ellipse(4,0,7,3,b);g.restore()}}
   else{for(let a=0;a<6;a++){g.save();g.rotate(a*Math.PI/3);ellipse(0,-10,5,8,b,ink+'55');g.restore()}ellipse(0,0,4,4,ink)}
   g.restore();}
 }else if(id==='cloud'){for(let y=16;y<N;y+=64)for(let x=-12;x<N;x+=96){ellipse(x+25,y+9,26,10,b);ellipse(x+16,y,14,12,b);ellipse(x+34,y-4,17,14,b);}}
 else if(id==='stripes'){for(let x=0;x<N;x+=32){g.fillStyle=b;g.fillRect(x,0,12,N);line(x+13,0,x+13,N,ink+'77',.8)}}
 else if(id==='dots'){for(let y=16;y<N;y+=32)for(let x=16;x<N;x+=32)ellipse(x+(Math.floor(y/32)%2?8:0),y,3.8,3.8,b)}
 else if(id==='scallop'){for(let y=8;y<N+20;y+=32)for(let x=-16+(Math.floor(y/32)%2?16:0);x<N+24;x+=32){g.beginPath();g.arc(x,y,16,0,Math.PI);g.strokeStyle=ink;g.lineWidth=1.3;g.stroke()}}
 else if(id==='night'){for(let y=16;y<N;y+=48)for(let x=16;x<N;x+=48){let X=x+random()*12,Y=y+random()*12;g.strokeStyle=ink+'bb';g.lineWidth=1.1;line(X-4,Y,X+4,Y,ink,1.1);line(X,Y-4,X,Y+4,ink,1.1);ellipse(X+20,Y+14,1.2,1.2,ink)}}
 // Subtle deterministic grain as part of the original painting (no imported textures).
 const im=g.getImageData(0,0,N,N),d=im.data;for(let i=0;i<d.length;i+=4){const noise=(random()-.5)*8;d[i]=Math.max(0,Math.min(255,d[i]+noise));d[i+1]=Math.max(0,Math.min(255,d[i+1]+noise));d[i+2]=Math.max(0,Math.min(255,d[i+2]+noise));}g.putImageData(im,0,0);
 return c;
}
(async()=>{
 const c=createCanvas(N*5,N*4),g=c.getContext('2d'),items={};
 for(const [i,id] of [...floors,...papers].entries()){let x=i%5*N,y=(i/5|0)*N;g.drawImage(make(id,i+7),x,y);items[(i<10?'floor:':'paper:')+id]={rect:[x,y,N,N]}}
 const out=await sharp(c.toBuffer('image/png')).webp({quality:90,effort:5}).toBuffer(),file='assets/full/surfaces/surfaces.webp';await fs.writeFile(path.join(root,file),out);await fs.writeFile(path.join(root,'assets/full/surfaces/surfaces.json'),JSON.stringify({file,width:N*5,height:N*4,bytes:out.length,sha256:crypto.createHash('sha256').update(out).digest('hex'),items},null,2)+'\n');console.log('Painted 20 distinct surfaces');
})().catch(err=>{console.error(err);process.exit(1)});
