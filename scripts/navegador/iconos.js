// Uso: node iconos.js [juegos] — fotografía en la escena las trece obras del jardín (o, con `juegos`, los peces, la rana y la cazuela) y las deja en ArtStudio/build/obras/. Después, `python3 iconos.py` las junta con el resto. Hace falta el servidor en marcha.
const L=require('./lib.js'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'../..');
(async()=>{const {b,p,errors}=await L.open({vp:{width:500,height:500},q:'?debug=1&calidad=0'});
await L.onboard(p,{lineage:'brumal',biome:0});await p.waitForFunction(()=>nido.stage.yard.kit&&Object.keys(nido.stage.yard.sites).length>10,null,{timeout:60000});
const out=await p.evaluate(async games=>{
 const T=await import('/Web/vendor/three.module.min.js'),{GLTFLoader}=await import('/Web/vendor/GLTFLoader.js').catch(()=>({})),S=nido.stage,Y=S.yard,SIZE=192;
 const jobs=[];
 if(games){const {fetchModel}=await import('/Web/js/models.js'),gltf=await S.loader.parseAsync(await fetchModel(S.art.prop('play')),''),get=n=>gltf.scene.getObjectByName(n).geometry,k=.98;for(const n of gltf.scene.children[0].children)if(n.name.startsWith(games))jobs.push(['ui_'+n.name,[[n.geometry,[0,0,0]]]]);jobs.push(['ui_frog',[[get('frog_2'),[0,0,0]],[get('throat_2'),[0,.17*k*4,.13*k*4]]]],['ui_pot',[[get('pot'),[0,0,0]]]])}
 else for(const [id,site] of Object.entries(Y.sites)){const base=site.phases[3];jobs.push(['project_'+id,[[base.geometry,[0,0,0]],...site.moving.map(m=>[m.node.geometry,m.node.home.clone().sub(base.position).toArray()])]])}
 jobs.sort((a,b)=>a[0]<b[0]?-1:1);
 const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(SIZE*2,SIZE*2,false);r.toneMapping=T.NoToneMapping;
 const {paint}=await import('/Web/js/paint.js');paint.uLight.value.setRGB(1.04,1.02,.98);paint.uShade.value.setRGB(.84,.77,.84);paint.uLampOn.value=0;
 const out={};
 for(const [name,parts] of jobs){
  const scene=new T.Scene(),key=new T.DirectionalLight(0xffffff,2);key.position.set(-3,6,5);scene.add(key);const g=new T.Group();
  for(const [geometry,at] of parts){const m=new T.Mesh(geometry,Y.material);m.scale.setScalar(24);m.position.set(...at);m.frustumCulled=false;const ink=new T.Mesh(geometry,Y.ink);ink.frustumCulled=false;m.add(ink);g.add(m)}
  g.rotation.set(0,name.startsWith('ui_fish')?.3:name.startsWith('ui_')?.35:-.38,0);const hold=new T.Group();hold.add(g);scene.add(hold);
  const pitch=.3,cam=new T.OrthographicCamera(-1,1,1,-1,1,60);cam.position.set(0,Math.sin(pitch)*20,Math.cos(pitch)*20);cam.lookAt(0,0,0);cam.updateMatrixWorld(true);scene.updateMatrixWorld(true);
  const box=new T.Box3(),v=new T.Vector3();for(const m of g.children){const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++)box.expandByPoint(v.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse))}
  const mid=box.getCenter(new T.Vector3()),half=Math.max(box.max.x-box.min.x,box.max.y-box.min.y)/2,k=1/half;hold.scale.setScalar(k);
  Object.assign(cam,{left:mid.x*k-1.1,right:mid.x*k+1.1,bottom:mid.y*k-1.1,top:mid.y*k+1.1});cam.updateProjectionMatrix();r.setClearColor(0,0);r.clear();r.render(scene,cam);
  out[name]=r.domElement.toDataURL('image/png').split(',')[1];
 }
 return out},process.argv[2]==='juegos'?process.argv[3]||'fish_':'');
const dir=root+'/ArtStudio/build/obras';fs.mkdirSync(dir,{recursive:true});for(const [name,data] of Object.entries(out))fs.writeFileSync(`${dir}/${name}.png`,Buffer.from(data,'base64'));
console.log(Object.keys(out).length,'obras',errors.length?'FALLOS '+errors.length:'');await b.close()})().catch(e=>{console.log('ROTO',e.message.slice(0,900));process.exit(1)});
