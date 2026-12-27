// App instalada en iPhone: se finge el fallo de iOS (la página mide 62 puntos menos que la pantalla) y se mira que todo llegue al borde.
// La ventana es la pantalla entera; el alto «corto» se imita encogiendo lo que miden los elementos fijos mediante una sonda más alta.
const L=require('./lib.js'),{chromium}=require('playwright');
const FALTA=62,ALTO=956-FALTA;
(async()=>{let bad=0;const must=(ok,text)=>{console.log(ok?'bien':'FALLA',text);if(!ok)bad++};
 for(const [label,roto] of [['con el fallo',true],['sin el fallo',false]]){
  const {b,p,errors}=await L.open({vp:{width:440,height:roto?ALTO:956},quick:true,init:`Object.defineProperty(navigator,'standalone',{value:true});${roto?`addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=':root{--top:62px!important;--bottom:34px!important}#probe-whole{height:calc(100vh + ${FALTA}px)!important}';document.head.append(s)})`:''}`});
  const at=q=>p.evaluate(q=>{const r=document.querySelector(q).getBoundingClientRect();return {top:Math.round(r.top),bottom:Math.round(r.bottom),width:Math.round(r.width)}},q),end=956;
  must((await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--gap').trim()))===(roto?FALTA:0)+'px',label+': hueco medido');
  must((await at('#overlay')).bottom===end,label+': la portada llega abajo');
  await L.onboard(p);await p.waitForTimeout(600);
  must((await at('#stage')).bottom===end,label+': la escena llega abajo');must((await at('#scene')).bottom===end,label+': y se puede tocar entera');
  must(await p.evaluate(()=>Math.abs(nido.stage.size.height-956)<=1&&Math.abs(nido.stage.camera.aspect-440/956)<.002),label+': la cámara usa la pantalla entera');
  await p.evaluate(()=>nido.travel(400));await p.waitForTimeout(3000);await L.clear(p);
  const dock=await at('#dock');must(end-dock.bottom===(roto?46:12),label+': barra a '+(end-dock.bottom)+' del borde');
  const edge=await at('#edge');must(edge.top===0&&edge.width===440&&edge.bottom>=16,label+': borde superior cubierto para iOS');
  must(await p.evaluate(()=>{const s=getComputedStyle(document.querySelector('#edge'));return s.position==='fixed'&&s.pointerEvents==='none'&&(s.webkitBackgroundClip||s.backgroundClip)==='text'&&!/, ?0(\.\d+)?\)$/.test(s.backgroundColor)}),label+': opaco, sin pintar y sin estorbar');
  await p.click('#open-settings');await p.waitForTimeout(400);must((await at('#sheet')).bottom===end,label+': las hojas llegan abajo');await p.click('#sheet-close');
  must(await p.evaluate(()=>scrollY)===0,label+': sin desplazamiento');must(!errors.length,label+': sin errores');await b.close();}
 // En una pestaña normal no cambia nada.
 const {b,p}=await L.open({quick:true});must(await p.evaluate(()=>!document.documentElement.classList.contains('app')&&!document.querySelector('.probe')),'en Safari normal no se toca nada');await b.close();
 console.log('FALLOS',bad);process.exit(bad?1:0)})();
