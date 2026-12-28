// Image-normalized spatial geometry: walkable regions, projections, and nearest points.
export const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const lerp=(a,b,t)=>a+(b-a)*t;
export const polygonContains=(point,polygon)=>{
 let inside=false;
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const [x,y]=polygon[i],[u,v]=polygon[j];
  if((y>point[1])!==(v>point[1])&&point[0]<(u-x)*(point[1]-y)/(v-y)+x)inside=!inside;
 }
 return inside;
};
export function nearestSegment(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
 return [a[0]+dx*t,a[1]+dy*t];
}
export function clampPolygon(p,poly){
 if(polygonContains(p,poly))return p.slice();
 let best=null,dd=Infinity;
 for(let i=0;i<poly.length;i++){const q=nearestSegment(p,poly[i],poly[(i+1)%poly.length]),d=dist(p,q);if(d<dd){dd=d;best=q;}}
 return best;
}
export function routeInside(from,to,polygon){
 // Visibility graph over polygon vertices; supports concave rooms without stepping through walls.
 const a=clampPolygon(from,polygon),b=clampPolygon(to,polygon);
 const inside=(p)=>polygonContains(p,polygon)||dist(p,clampPolygon(p,polygon))<1e-7;
 const direct=(u,v)=>{for(let k=1;k<24;k++)if(!inside([lerp(u[0],v[0],k/24),lerp(u[1],v[1],k/24)]))return false;return true;};
 if(direct(a,b))return [b];
 const nodes=[a,b,...polygon],cost=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),done=new Set();cost[0]=0;
 for(let k=0;k<nodes.length;k++){
  let i=-1;for(let j=0;j<nodes.length;j++)if(!done.has(j)&&(i<0||cost[j]<cost[i]))i=j;
  if(i<0||!Number.isFinite(cost[i])||i===1)break;done.add(i);
  for(let j=0;j<nodes.length;j++)if(!done.has(j)&&direct(nodes[i],nodes[j])){const c=cost[i]+dist(nodes[i],nodes[j]);if(c<cost[j]){cost[j]=c;prev[j]=i;}}
 }
 if(prev[1]<0)return [a];
 const path=[];for(let i=1;i>0;i=prev[i])path.push(nodes[i]);return path.reverse();
}
export function fitImage(w,h,iw,ih,zoom=1,pan=[0,0]){
 const scale=Math.min(w/iw,h/ih)*zoom;
 const W=iw*scale,H=ih*scale;
 return{x:(w-W)/2+pan[0],y:(h-H)/2+pan[1],w:W,h:H,scale};
}
export function toScreen(p,t){return[t.x+p[0]*t.w,t.y+p[1]*t.h]}
export function fromScreen(p,t){return[(p[0]-t.x)/t.w,(p[1]-t.y)/t.h]}
export function worldToRoom(x,z,cal){
 const dx=x-cal.worldOrigin[0],dz=z-cal.worldOrigin[1];
 return [cal.origin[0]+dx*cal.xAxis[0]+dz*cal.zAxis[0],cal.origin[1]+dx*cal.xAxis[1]+dz*cal.zAxis[1]];
}
export function roomToWorld(p,cal){
 const x=p[0]-cal.origin[0],y=p[1]-cal.origin[1],a=cal.xAxis,b=cal.zAxis,d=a[0]*b[1]-a[1]*b[0];
 if(Math.abs(d)<1e-12)throw new Error('Invalid projection');
 return[(x*b[1]-y*b[0])/d+cal.worldOrigin[0],(a[0]*y-a[1]*x)/d+cal.worldOrigin[1]];
}
