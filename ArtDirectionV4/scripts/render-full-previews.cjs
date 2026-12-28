const fs=require('node:fs/promises'),path=require('node:path'),{createCanvas,loadImage}=require('@napi-rs/canvas');
(async()=>{
 const root=path.resolve(__dirname,'..'),out=process.argv[2]||'/tmp/nido-previews';await fs.mkdir(out,{recursive:true});
 const {openArt,drawSprite}=await import('../src/full-art.js');
 const art=await openArt({readJSON:async p=>JSON.parse(await fs.readFile(path.join(root,p),'utf8')),readImage:p=>loadImage(path.join(root,p))});
 const homes=[['mistwood','Brumal · Bosque de bruma'],['pearlcove','Nácar · Cala de nácar'],['starlitgrove','Lucero · Colina estelar']];
 for(const kind of ['complete','garden']){
 const c=createCanvas(1800,850),g=c.getContext('2d');g.fillStyle='#efe9d8';g.fillRect(0,0,1800,850);
 g.fillStyle='#443d32';g.font='34px Georgia';g.fillText(kind==='complete'?'NIDO · Los tres hogares':'NIDO · Los tres jardines',25,48);
 for(let i=0;i<homes.length;i++){const [id,label]=homes[i],s=await art.scene(id+'-'+kind),w=564,h=705,x=18+i*600;g.drawImage(s.img,x,68,w,h);g.font='25px Georgia';g.fillStyle='#443d32';g.fillText(label,x,813);}
 await fs.writeFile(path.join(out,kind==='complete'?'NIDO_V5_Interiores.png':'NIDO_V5_Jardines.png'),c.toBuffer('image/png'));
 }
 const c=createCanvas(1800,1900),g=c.getContext('2d');g.fillStyle='#eee8d8';g.fillRect(0,0,c.width,c.height);g.fillStyle='#443d32';g.font='32px Georgia';g.fillText('NIDO · Catálogo íntegro de 150 objetos',24,42);
 for(let i=0;i<art.ids.length;i++){const id=art.ids[i],s=await art.sprite(id),col=i%15,row=Math.floor(i/15),x=col*120,y=60+row*182,w=Math.min(108,150*s.rect[2]/s.rect[3]),h=w*s.rect[3]/s.rect[2];drawSprite(g,s,{x:x+(120-w)/2,y:y+(150-h)/2,w,h});g.fillStyle='#443d32';g.font='11px sans-serif';g.textAlign='center';g.fillText(id,x+60,y+167,114);}
 await fs.writeFile(path.join(out,'NIDO_V5_Catalogo.png'),c.toBuffer('image/png'));
})().catch(err=>{console.error(err);process.exit(1)});
