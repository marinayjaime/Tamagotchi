/** Cosmetic, local weather. Invoke only from a real game/weather state; no simulation,
 * rewards, history or GameCore writes. Pull count down for slow devices.
 * Requires Three.js instance from the host, so avoiding a second bundled copy. */
export function createCozyWeather(THREE, scene, { reducedMotion=false, maxParticles=120 }={}) {
  const count = reducedMotion ? 0 : Math.max(0, Math.min(160,maxParticles|0));
  const arr = new Float32Array(count*3), vel = new Float32Array(count);
  let seed=547, mode='clear', power=0, home=false;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296};
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(arr,3));
  const material=new THREE.PointsMaterial({color:0xffe6b7,size:.035,transparent:true,opacity:.7,depthWrite:false,blending:THREE.NormalBlending});
  const particles=new THREE.Points(geometry,material);particles.frustumCulled=false;particles.visible=false;scene.add(particles);
  const spawn=(i,randomY=true)=>{arr[i*3]=rand()*8-4;arr[i*3+1]=randomY?rand()*5:5;arr[i*3+2]=rand()*8-4;vel[i]=.6+rand()*1.3};
  for(let i=0;i<count;i++)spawn(i);
  const looks={rain:{color:0xaacdd8,size:.026,opacity:.62,speed:5.8},snow:{color:0xfffaeb,size:.052,opacity:.83,speed:.38},pollen:{color:0xffda86,size:.035,opacity:.66,speed:.12},leaves:{color:0xc9a45b,size:.057,opacity:.77,speed:.48},fireflies:{color:0xffdc68,size:.045,opacity:.95,speed:-.04}};
  return {
    set(next,{indoors=false,intensity=1}={}){mode=looks[next]?next:'clear';home=indoors;power=Math.max(0,Math.min(1,Number(intensity)||0));const l=looks[mode];particles.visible=!!(l&&count&&power&&(!home||['pollen','fireflies'].includes(mode)));if(l){material.color.setHex(l.color);material.size=l.size;material.opacity=l.opacity*power}},
    update(dt){if(!particles.visible)return;const l=looks[mode];dt=Math.max(0,Math.min(.06,dt));for(let i=0;i<count;i++){const j=i*3;arr[j]+=dt*(mode==='rain'?-.32:.07*Math.sin(i+arr[j+1]));arr[j+1]-=l.speed*vel[i]*dt;arr[j+2]+=.04*Math.sin(i*1.7+arr[j+1])*dt;if(arr[j+1]<-.1||arr[j+1]>5.2||Math.abs(arr[j])>4.5)spawn(i,false)}geometry.attributes.position.needsUpdate=true},
    setPaused(v){particles.visible=!v&&mode!=='clear'&&count>0&&power>0&&(!home||['pollen','fireflies'].includes(mode))},
    dispose(){scene.remove(particles);geometry.dispose();material.dispose()}
  };
}
