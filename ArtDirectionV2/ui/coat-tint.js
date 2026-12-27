/** Respect the authored V2 face gradient and add a subtle heritable drift to coat
 * materials. Call instead of the legacy absolute color assignment for Coat* roles.
 * No game data is changed. Reference and individual input are sRGB triples. */
export function tintCoat(THREE, material, individual, reference) {
  if(!material?.color || !material.name.includes('_Coat') || !individual || !reference)return false;
  const role=material.name.slice(material.name.indexOf('_')+1);
  const strength=role==='CoatComposite'?.20:role==='CoatToe'?.12:.35;
  const base=material.userData.nidoAuthoredColor??(material.userData.nidoAuthoredColor=material.color.clone());
  const a=new THREE.Color().setRGB(...individual,THREE.SRGBColorSpace),b=new THREE.Color().setRGB(...reference,THREE.SRGBColorSpace);
  const f=(x,y)=>Math.max(.82,Math.min(1.18,1+strength*(x/Math.max(.025,y)-1)));
  material.color.setRGB(base.r*f(a.r,b.r),base.g*f(a.g,b.g),base.b*f(a.b,b.b));
  return true;
}
