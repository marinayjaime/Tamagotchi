/** A single calibrated coordinate space. x,z = native floor, y = elevation.
 * All projections return screen x,y in CSS pixels and depth increasing towards viewer.
 */
export const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export const hypot=(x,y)=>Math.hypot(x,y);
const finite=(...v)=>v.every(Number.isFinite);
export function affineCamera({origin=[0,0],xAxis=[1,0],zAxis=[0,1],up=[0,-1],depth=[0,1]}={}){
 const [a,b]=xAxis,[c,d]=zAxis,det=a*d-b*c;
 if(!finite(...origin,...xAxis,...zAxis,...up,...depth)||Math.abs(det)<1e-8||hypot(...up)<1e-8||hypot(...depth)<1e-8)throw Error('Degenerate projection');
 return {
  project(x,y,z){return{x:origin[0]+a*x+c*z+up[0]*y,y:origin[1]+b*x+d*z+up[1]*y,depth:x*depth[0]+z*depth[1]};},
  groundAt(px,py,y=0){const u=px-origin[0]-up[0]*y,v=py-origin[1]-up[1]*y;return{x:(u*d-v*c)/det,z:(v*a-u*b)/det};}
 };
}
/** Three non-collinear matches, all at the same ground altitude; fourth+ are validation only. */
export function calibratedCamera({points,up,depth,tolerance=3}){
 if(points?.length<3)throw Error('Need three known floor anchors');
 const [p,q,r]=points,ux=q.world[0]-p.world[0],uz=q.world[1]-p.world[1],vx=r.world[0]-p.world[0],vz=r.world[1]-p.world[1],det=ux*vz-uz*vx;
 if(Math.abs(det)<1e-8)throw Error('Collinear world anchors');
 const du=q.screen.map((v,i)=>v-p.screen[i]),dv=r.screen.map((v,i)=>v-p.screen[i]);
 const xa=du.map((v,i)=>(v*vz-dv[i]*uz)/det),za=du.map((v,i)=>(ux*dv[i]-vx*v)/det);
 const origin=p.screen.map((v,i)=>v-xa[i]*p.world[0]-za[i]*p.world[1]);
 const cam=affineCamera({origin,xAxis:xa,zAxis:za,up,depth:depth??[xa[1],za[1]]});
 for(const match of points.slice(3)){const v=cam.project(match.world[0],0,match.world[1]);if(hypot(v.x-match.screen[0],v.y-match.screen[1])>tolerance)throw Error('Artwork is not affine-calibrated; use a different camera or matching background');}
 return cam;
}
export function cameraBasis(cam,x,y,z){
 const p=cam.project(x,y,z),q=cam.project(x+1,y,z),r=cam.project(x,y,z+1),u=cam.project(x,y+1,z);
 const X=[q.x-p.x,q.y-p.y],Z=[r.x-p.x,r.y-p.y],Y=[u.x-p.x,u.y-p.y];
 const scale=hypot(...Y);
 if(!finite(p.x,p.y,p.depth,...X,...Z,...Y)||scale<.00001)throw Error('Invalid camera projection');
 return {p,X,Z,Y,scale};
}
export function footprintCorners(x,z,w,d,yaw=0){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 return [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([u,v])=>[x+u*c+v*s,z-u*s+v*c]);
}
export function footprintDepth(camera,e){
 const {x,z,footprint,yaw}=e;
 return Math.max(...footprintCorners(x,z,footprint[0],footprint[1],yaw).map(([a,b])=>camera.project(a,0,b).depth));
}
