"""NIDO V3 sculpt and room studies; standalone Blender Cycles scenes.
Usage: blender -b -t 4 --python build_lineage_pilot.py -- water|star
All models, fabric and decorations are editable geometry and procedural materials.
"""
import bpy, math, sys, random, os
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi,sqrt
exec((Path(__file__).parent/'sculpt_utils.py').read_text())
K=sys.argv[-1]; assert K in ('water','star')
water=K=='water'; key='Nacarin_Pearlcove' if water else 'Lucin_Starlitgrove'
R=random.Random(826 if water else 921)
def smooth(t):t=max(0,min(1,t));return t*t*(3-2*t)
def panel(name,loc,dimensions,material,bevel=.10,parent=None,rot=(0,0,0)):
 return block(name,loc,dimensions,material,bevel,rot,parent)
def sweep(name,points,radii,m,parent=None,sides=20,irreg=.04):
 p=cat(points,10);rs=[]
 for i in range(len(p)):
  u=i/(len(p)-1)*(len(radii)-1);j=int(u);v=u-j;rs.append(radii[j]*(1-v)+radii[min(j+1,len(radii)-1)]*v)
 return tube(name,p,rs,m,parent,sides,irreg,1)
def line(name,points,r,m,parent=None):return path(name,points,r,m,parent,3)
def circle(name,loc,rx,ry,r,m,parent=None,vertical=False,wave=0):
 pts=[]
 for i in range(129):
  a=i*2*pi/128;d=1+wave*cos(6*a)
  pts.append((loc[0]+rx*cos(a)*d,loc[1]+(0 if vertical else ry*sin(a)*d),loc[2]+(ry*sin(a)*d if vertical else 0)))
 return path(name,pts,r,m,parent,0)
def pointlight(name,loc,power,col,rad=.25):
 d=bpy.data.lights.new(name,'POINT');d.energy=power;d.color=col;d.shadow_soft_size=rad
 o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=loc
 return o
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def area(n,p,target,power,size,color):
 d=bpy.data.lights.new(n,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color
 o=bpy.data.objects.new(n,d);bpy.context.collection.objects.link(o);o.location=p;aim(o,target);return o
def star5(name,loc,rad,m,parent=None,inner=.44,rot=pi/2,depth=.038):
 vs=[];faces=[]
 for y in (-depth,depth):
  for i in range(10):
   a=rot+i*pi/5;r=rad*(1 if i%2==0 else inner);vs.append((r*cos(a),y,r*sin(a)))
 faces=[tuple(range(9,-1,-1)),tuple(range(10,20))]+[(i,(i+1)%10,(i+1)%10+10,i+10) for i in range(10)]
 o=mesh(name,vs,faces,m,parent);o.location=loc;b=o.modifiers.new('soft polished edges','BEVEL');b.width=min(.025,rad*.10);b.segments=3;return o
# Character: sculpted tapered forms, continuous hand-painted vertex pigment, dense fine pile.
palette= ['#7baeb0','#a4d5d5','#d0e9e4','#faf0d7','#f4bdab','#78b9c5','#6a9da7','#e7e9d8','#fff5e3'] if water else ['#7477b0','#989dd4','#b9bfe5','#e7e4f2','#f4cba9','#8f8fc9','#5a639d','#d5d2ec','#fff1dc']
colors=[srgb(c) for c in palette]
hair=[]
for i,c in enumerate(colors):
 m=mat('short soft pile '+str(i),c,.87);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Sheen Weight'].default_value=.29;p.inputs['Sheen Roughness'].default_value=.64;hair.append(m)
coat=mat('sculpt hand painted pigment',palette[1],.86);p=coat.node_tree.nodes.get('Principled BSDF');a=coat.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='Pigment';coat.node_tree.links.new(a.outputs['Color'],p.inputs['Base Color']);p.inputs['Sheen Weight'].default_value=.27;p.inputs['Subsurface Weight'].default_value=.06
def paint(x,y,z,head=False):
 front=smooth((-y-.02)/.50);mask=smooth((1.1-(x/.77)**2-((z+.23)/.68)**2)*1.8)*front
 c=mix(colors[0],colors[1],smooth((z+.4)/1.2))
 if head:
  c=mix(c,colors[3],mask*.92)
  blush=math.exp(-((abs(x)-.46)/.20)**2-((z+.35)/.15)**2)*front
  c=mix(c,colors[4],blush*.90)
  if water:
   for u,v in ((-.23,.48),(-.08,.56),(.11,.52)):
    k=math.exp(-((x-u)/.043)**2-((z-v)/.065)**2)*front
    c=mix(c,colors[8],.85*k)
  else:
   k=math.exp(-((x-.10)/.06)**2-((z-.53)/.15)**2)*front
   c=mix(c,colors[8],.85*k)
 else:c=mix(c,colors[3],smooth((-.1-y)/.38)*smooth((.04-z)/.30))
 return c
def sculpt(name,parent,origin,scale,head=False,topfactor=.0,nh=12000,fur=.028,seed=1):
 rng=random.Random(seed);rx,ry,rz=scale;N=72;M=48;verts=[];cs=[];faces=[]
 def coord(a,b):
  t=sin(a);w=cos(a);k=1-topfactor*t+.04*cos(3*a)
  return Vector((rx*w*cos(b)*k*(1+.012*sin(3*b+4*a)),ry*w*sin(b)*(1-.09*t),rz*t))
 for i in range(M+1):
  a=-pi/2+pi*i/M
  for j in range(N+1):
   v=coord(a,2*pi*j/N);verts.append(tuple(Vector(origin)+v));cs.append(paint(*v,head))
 for i in range(M):
  for j in range(N):a=i*(N+1)+j;faces.append((a,a+1,a+N+2,a+N+1))
 o=mesh(name,verts,faces,coat,parent)
 vc=o.data.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
 for i,c in enumerate(cs):vc.data[i].color=(*c,1)
 groups={i:[] for i in range(len(colors))}
 for i in range(nh):
  v=coord(math.asin(rng.uniform(-1,1)),2*pi*rng.random())
  if head and v.y<-.31 and (((abs(v.x)-.36)/.235)**2+((v.z+.09)/.235)**2<1.10 or (v.x/.15)**2+((v.z+.35)/.105)**2<1): continue
  n=Vector((v.x/rx**2,v.y/ry**2,v.z/rz**2)).normalized();pos=Vector(origin)+v;c=paint(*v,head)
  j=min(range(len(colors)),key=lambda k:sum((colors[k][d]-c[d])**2 for d in range(3))+.004*rng.random());lean=Vector((rng.uniform(-.3,.3),rng.uniform(-.3,.3),-.85));lean-=n*lean.dot(n)
  length=fur*rng.uniform(.65,1.3)*(0.72 if head and v.y<-.43 else 1)
  groups[j].append([pos-n*.003,pos+n*length*.58+lean*length*.16,pos+n*length*.83+lean*length*.53,pos+n*length+lean*length*.82])
 fur_mesh(name+' soft coat',groups,.0018,hair,parent);return o
char=empty(key+' living character',(-.08,-.78,.045));char.rotation_euler.z=-.09 if water else .07
head=empty('expressive head',(.03,-.12,.91),char);head.rotation_euler=(.035,-.10 if water else .15,-.06)
sx=.78 if water else .83;sy=.62 if water else .60;sz=.85 if water else .76;tf=.25 if water else .03
sculpt('main sculpt',head,(0,0,0),(sx,sy,sz),True,tf,47000,.023 if water else .032,6)
sculpt('small rounded belly',char,(0,.24,.46),(.57,.56,.48),False,.03,16000,.025,7)
# feet and morphology distinguish the two lineages.
for i,sign in enumerate((-1,1)):
 sculpt('small velvet foot '+str(i),char,(sign*.37,-.31,.155),(.245,.28,.16),False,.03,4100,.021,10+i)
 for j in range(3):
  ell('tiny rounded toe',(sign*.37+(j-1)*.07,-.535,.125),(.057,.061,.047),hair[3],char,seg=20,rings=12)
# Wet dark eyes in rounded shape, one smooth coloured surface.
eyeM=mat('wet polished cornea','#161727',.13,coat=.45);ca=eyeM.node_tree.nodes.new('ShaderNodeVertexColor');ca.layer_name='Iris';eyeM.node_tree.links.new(ca.outputs['Color'],eyeM.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
rim=mat('velvet eyelid edge','#5e626a' if water else '#5f5275',.89)
ivory=srgb('#ddd6c9');pupil=srgb('#0c1421');darkiris=srgb('#21475c' if water else '#353053');iris=srgb('#74b6b9' if water else '#9493da')
def face_y(x,z):
 t=z/sz;w=sqrt(max(.05,1-t*t));k=1-tf*t+.04*cos(3*math.asin(t));return -sy*w*sqrt(max(.03,1-(x/(sx*w*k))**2))*(1-.09*t)
for sign in (-1,1):
 x=sign*.36;z=-.09;y=face_y(x,z);e=empty('eye socket '+str(sign),(x,y+.025,z),head);norm=Vector((x/sx**2,-.55/sy**2,z/sz**2)).normalized();e.rotation_euler=Vector((0,-1,0)).rotation_difference(norm).to_euler()
 ell('recessed lid',(0,.017,0),(.216,.07,.234),rim,e,seg=48,rings=24)
 N=128;M=56;verts=[];faces=[];cs=[]
 for i in range(M+1):
  r=.0001+i/M*.9999
  for j in range(N+1):
   a=2*pi*j/N;xx=r*cos(a);zz=r*sin(a);yy=-.025-.10*sqrt(max(0,1-r*r));verts.append((.207*xx,yy,.221*zz))
   ix=xx+sign*.08;iz=zz-.035;rr=sqrt(ix**2+iz**2);ang=math.atan2(iz,ix)
   fibres=.45+.21*sin(ang*97+rr*21)+.16*sin(ang*49-rr*22)+.12*sin(ang*23+rr*46)
   c=mix(pupil,mix(darkiris,iris,max(0,min(1,fibres))),smooth((rr-.62)/.08));c=mix(c,darkiris,smooth((rr-.81)/.05)*.75);c=mix(c,ivory,smooth((rr-.94)/.08));cs.append(c)
 for i in range(M):
  for j in range(N):a=i*(N+1)+j;faces.append((a,a+N+1,a+N+2,a+1))
 o=mesh('painted optical eye',verts,faces,eyeM,e);vc=o.data.color_attributes.new(name='Iris',type='FLOAT_COLOR',domain='POINT')
 for j,c in enumerate(cs):vc.data[j].color=(*c,1)
# use natural catchlight from area sources plus very small specular point.
mouth=mat('soft smile shadow','#744a54' if water else '#54354f',.78);tongue=mat('smile pink','#d7979c',.66)
ell('small nose',(0,face_y(0,-.249)-.01,-.249),(.034,.024,.026),mouth,head)
ell('small open smile',(0,face_y(0,-.350)-.014,-.350),(.077,.023,.035),mouth,head,rot=(0,-.07,0))
ell('little smile tongue',(0,face_y(0,-.369)-.032,-.369),(.044,.014,.016),tongue,head)
def fin(name,origin,tip,width,material,parent,fan=0):
 # ribbed flipper, elliptical transverse cross-section with organic longitudinal curvature.
 o=empty(name,origin,parent);axis=Vector(tip);n=axis.normalized();side=Vector((0,-1,0)).cross(n).normalized();normal=n.cross(side).normalized()
 verts=[];faces=[];N=38;M=20
 for j in range(N+1):
  t=j/N;w=width*max(.001,sin(pi*t))**.61*(.74+.32*t)
  for i in range(M+1):
   a=2*pi*i/M;v=axis*t+side*(w*cos(a))+normal*(.36*w*sin(a)+.11*sin(pi*t));verts.append(tuple(v))
 for j in range(N):
  for i in range(M):k=j*(M+1)+i;faces.append((k,k+1,k+M+2,k+M+1))
 m=mesh(name+' soft flipper sculpt',verts,faces,material,o)
 return o
if water:
 fins= noise_mat('silky pastel coral fins','#b87d82','#f4c2b0',9,(2,2,2),.62,.12,3,.016)
 rib=mat('pearly fin ridges','#f9d6bb',.51,coat=.20)
 aqua=noise_mat('fuzzy flipper teal','#87bec3','#c1dcda',13,(3,3,3),.87,.29,3,.014)
 for sign in (-1,1):
  fin('fore flipper',(sign*.53,-.01,.57),(sign*.60,-.04,-.24),.22,aqua,char)
  # small axolotl-inspired shell fans, asymmetrical, ridged coral tips
  g=empty('coral fin fan '+str(sign),(sign*.57,.04,.45),head);g.rotation_euler.y=sign*.16
  for i in range(5):
   t=i/4;tip=(sign*(.39-.16*t),.04+.12*t,.46-.50*t)
   f=fin('soft branchial petal',(0,0,0),tip,.105,fins,g)
   line('fine nacre rib',[(0,-.025,0),(tip[0]*.52,-.063,tip[2]*.50),(tip[0]*.92,-.027,tip[2]*.94)],.009,rib,g)
  for j in range(4):ell('pearl gill bead',(sign*(.60+.028*j),-.035,.40-.09*j),(.045,.037,.053),rib,head,seg=20,rings=12)
 # fan-shaped broad swimming tail with three real sculpt lobes.
 tail=empty('swimming tail',(.01,.58,.36),char)
 for j in range(3):fin('tail fan lobe '+str(j),(0,0,0),((j-1)*.24,.70,.23+.08*(1-abs(j-1))),.17,aqua,tail)
else:
 lilac=noise_mat('silky dusk moth wing','#7b80b8','#d7d4ee',12,(2,2,2),.86,.19,3,.012)
 pearl=mat('warm moon gold','#f6d5a5',.48,coat=.14)
 stem=mat('soft velvety antenna','#b8b2df',.8)
 lamp=mat('antenna moon pearl','#ffecc7',.49,emit=.35)
 for sign in (-1,1):
  # slender arms, fluffy wing fans with layered, individually shaped lobes
  fin('little moth forepaw',(sign*.52,-.13,.53),(sign*.35,-.06,-.25),.15,hair[1],char)
  g=empty('little layered moth wing '+str(sign),(sign*.39,.30,.68),char)
  for j in range(5):
   t=j/4;tip=(sign*(.68-.24*t),.18+.16*t,.40-.95*t)
   fin('moth feather lobe',(.00,0,.0),tip,.19,lilac,g)
   line('fine pale vein',[(0,-.02,0),(tip[0]*.55,-.03,tip[2]*.55),(tip[0]*.92,-.01,tip[2]*.93)],.008,pearl,g)
   ell('moon wing bead',(tip[0]*.74,-.045,tip[2]*.74),(.038,.018,.036),pearl,g,seg=16,rings=10)
  p=[(sign*.31,.04,.57),(sign*.37,.02,.78),(sign*.32,.02,.99),(sign*.43,-.01,1.12)]
  sweep('curved celestial antenna',p,[.063,.052,.04,.027],stem,head,16,.035)
  ell('velvet moon tip',p[-1],(.10,.091,.11),lamp,head,seg=32,rings=20)
 tail=empty('small moon tuft',(0,.67,.40),char)
 sculpt('velvet cloud tail',tail,(0,.07,0),(.22,.31,.24),False,.0,3000,.038,66)
print('character sculpt ready',flush=True)
# ---- unique room material palettes and architectural structures ----
room=empty('PEARLCOVE shell grotto' if water else 'STARLITGROVE lantern observatory')
if water:
 wall=noise_mat('warm limestone grotto','#b5a28d','#e7d4b8',5,(2.3,1.2,2.1),.87,.57,5,.075)
 frame=noise_mat('weathered coral stone','#a48b7f','#e3c5ad',6,(2,2,3),.87,.44,5,.054)
 timber=noise_mat('bleached driftwood grain','#8f674b','#c9a477',5,(.6,6,.45),.86,.45,4,.065)
 linen=noise_mat('oatmilk linen','#beb299','#f5e8ce',25,(3,3,3),.93,.35,3,.015)
 fabric=[linen,noise_mat('sea glass quilt','#4d9699','#a4d1cb',20,(3,3,3),.94,.37,4,.015),noise_mat('coral quilt','#b77e71','#e8b3a0',20,(3,3,3),.94,.37,3,.012),noise_mat('warm pearl cotton','#c0b49a','#efddbe',18,(3,3,3),.94,.37,3,.014)]
 floorM=[noise_mat('soft carved limestone tile '+str(i),a,b,4,(3,3,2),.79,.36,4,.04) for i,(a,b) in enumerate([('#a48a6f','#d9c2a3'),('#b5a08a','#e1ceb0'),('#a48b7c','#d6b7a0'),('#b09579','#dccaad')])]
 yarnCols=['#e9d9ba','#bba78d','#7eafa9','#4f9299','#d59a87','#e9c2ac']
else:
 wall=noise_mat('dark blue limewash plaster','#23314e','#53627b',4,(2,2,2),.91,.37,4,.05)
 frame=noise_mat('aged blue-black carved oak','#231e2a','#664c45',5,(4,4,.65),.84,.5,5,.095)
 timber=noise_mat('walnut carved warm wood','#49302c','#a07855',4,(.55,9,.62),.82,.48,5,.10)
 linen=noise_mat('creamy moon linen','#b4a491','#e9dbbd',23,(3,3,3),.94,.4,4,.015)
 fabric=[linen,noise_mat('dusky periwinkle quilt','#616a9a','#a7add2',20,(3,3,3),.94,.4,4,.018),noise_mat('heather cotton quilt','#746782','#b8a2bf',19,(3,3,3),.94,.37,3,.018),noise_mat('ochre moon pillow','#b79655','#edd5a1',21,(3,3,3),.94,.36,3,.02)]
 floorM=[noise_mat('smoked wooden plank '+str(i),a,b,5,(.55,12,2),.86,.45,5,.07) for i,(a,b) in enumerate([('#39282c','#94674a'),('#51403d','#a07757'),('#473542','#886652'),('#51414c','#a38366')])]
 yarnCols=['#e4d1ad','#ae9a83','#8d8eb7','#55658e','#d2aa68','#c1abc9']
yarn=[mat('hand knit yarn '+str(i),c,.97) for i,c in enumerate(yarnCols)]
bronze=mat('aged brushed brass','#a77f46',.52,.62)
warmglow=mat('translucent amber paper','#ffe0a2',.53,emit=1.6)
clay=noise_mat('hand thrown stoneware','#bba38a','#eee1c5',9,(2,2,2),.67,.24,4,.022)
glass=mat('faint blue bottle glass','#b4d2d3',.13,trans=.92,coat=.25)
# Floor with staggered joints. Water uses rounded limestone flags; celestial uses irregular dark planks.
for j in range(15):
 y=-3.3+j*.44
 cuts=[-3.75,-1.62+R.uniform(-.38,.38),.53+R.uniform(-.48,.48),3.75] if j%2==0 else [-3.75,-.78+R.uniform(-.36,.40),1.75+R.uniform(-.40,.38),3.75]
 if water:cuts=[-3.75,-2.36+(.45 if j%2 else 0),-.85+(.45 if j%2 else 0),.66+(.45 if j%2 else 0),2.16+(.45 if j%2 else 0),3.75]
 for i,(a,b) in enumerate(zip(cuts,cuts[1:])):
  panel('hand laid floor tile' if water else 'wood plank',((a+b)/2,y,-.092),(b-a-.016,.422,.184),floorM[R.randrange(4)],.035,room,(0,0,R.uniform(-.004,.004)))
# A real opening in a solid curved wall. Each world gets a distinctive window profile.
cx=-.94 if water else -.85;cz=2.74 if water else 2.92;wy=1.99;N=144
def outline(a):
 if water:return (cx+1.43*cos(a)*(1+.055*sin(3*a+.4)),cz+1.50*sin(a)*(1+.05*cos(3*a))+.07*cos(a))
 # pointed gothic/observatory arch; oval below, peaked above.
 return(cx+1.29*cos(a)*(1-.20*max(0,sin(a))),cz+1.61*sin(a)+.22*max(0,sin(a))**7)
vs=[];faces=[]
for y0 in (wy+.02,wy+.48):
 for outer in (False,True):
  for j in range(N):
   a=j*2*pi/N;x,z=outline(a)
   if outer:
    dx=x-cx;dz=z-cz;s=min((3.75-cx)/dx if dx>1e-8 else (-3.75-cx)/dx if dx<-1e-8 else 99,(6.4-cz)/dz if dz>1e-8 else (.04-cz)/dz if dz<-1e-8 else 99);x=cx+dx*s;z=cz+dz*s
   else:x+=(x-cx)*.03;z+=(z-cz)*.03
   vs.append((x,y0+.025*cos(a*8),z))
for j in range(N):
 k=(j+1)%N;faces.extend([(j,k,N+k,N+j),(2*N+j,3*N+j,3*N+k,2*N+k),(j,2*N+j,2*N+k,k),(N+j,N+k,3*N+k,3*N+j)])
mesh('solid wall with open real window',vs,faces,wall,room)
pts=[(*outline(j*2*pi/N),) for j in range(N+1)]
pts=[(x,wy-.13,z) for x,z in pts];tube('organic sculpted window moulding',pts,[.155+.028*sin(3*i*2*pi/N) for i in range(N+1)],frame,room,24,.13,1)
# Secondary fine moulding around window follows entire curved silhouette.
p2=[(cx+(x-cx)*1.13,wy-.20,cz+(z-cz)*1.13) for x,z in [outline(j*2*pi/N) for j in range(N+1)]]
path('delicate inset frame contour',p2,.038,timber,room,0)
# deep sill, low wainscot.
sweep('rounded deep sill',[(cx-1.42,1.72,1.22),(cx-.75,1.62,1.20),(cx+.10,1.57,1.21),(cx+.86,1.65,1.23),(cx+1.42,1.75,1.30)],[.15,.18,.19,.16,.12],frame,room)
if water:
 # sculpted undulating limestone walls to left/right and upper arch. No tree roots.
 sweep('grotto left shoulder',[(-3.2,1.45,.0),(-2.87,1.62,1.42),(-2.66,1.72,2.8),(-2.43,1.69,3.8),(-1.85,1.73,4.7)],[.63,.40,.30,.38,.48],wall,room)
 sweep('grotto ceiling flow',[(-3.2,1.63,4.71),(-2.05,1.71,4.94),(-.65,1.68,5.08),(.86,1.58,4.78),(2.17,1.64,4.88),(3.4,1.58,4.42)],[.45,.44,.47,.45,.53,.55],wall,room)
 # soft blue ocean and sky visible through cove, distant islands and ripples.
 exterior=empty('sea view outside',parent=room)
 sky=mat('soft aqua distant atmosphere','#acd4dc',.98,emit=.72)
 panel('soft blue horizon',(0,13,4.5),(24,.15,11),sky,.04,exterior)
 sea=noise_mat('ocean rolling satin','#3b9caa','#98d5d5',5,(1.2,8,2),.37,.35,3,.024)
 panel('sea water',(0,8.2,1.14),(16,14,.12),sea,.02,exterior)
 # shoreline pebbles, wave bands on water, cliffs beyond.
 foam=mat('sea foam','#dceee2',.76,emit=.18)
 for j in range(24):
  y=3.0+j*.42;z=1.22+.013*sin(j);pts=[(x*.22-7,y+.11*sin(x*.31+j),z+.009*cos(x*.5)) for x in range(65)];path('wide rolling foamy wave',pts,.012+R.random()*.013,foam,exterior,0)
 for j in range(15):
  x=R.uniform(-7,8);y=R.uniform(4.5,12);z=1.2;sc=(R.uniform(.45,1.3),R.uniform(.4,1.1),R.uniform(.22,1.14))
  if j%4==0:ell('far weathered island',(x,y,z),sc,frame,exterior,seg=28,rings=20)
 cloud=mat('high soft ivory cloud','#fff2dd',.98,emit=.46)
 for j in range(11):
  x=-6+j*1.1;y=11.6;z=4.2+.22*sin(j);ell('soft distant cloud',(x,y,z),(R.uniform(.45,.9),.21,R.uniform(.15,.35)),cloud,exterior,seg=24,rings=16)
 # curved shell-like decorative mullions, less obstructed sea view.
 sweep('driftwood curved window lower rail',[(cx-1.31,1.90,2.39),(cx-.59,1.85,2.18),(cx+.10,1.84,2.13),(cx+.89,1.91,2.37),(cx+1.34,1.95,2.62)],[.075,.069,.061,.06,.065],timber,room)
else:
 # Observatory timber panels and gothic ribs, not a reskinned tree hollow.
 for j in range(11):
  x=-3.65+j*.68
  panel('walnut carved wainscot panel',(x,1.86,.50),(.64,.13,.98),timber,.055,room)
  panel('inset panel',(x,1.77,.50),(.49,.045,.78),frame,.048,room)
  if j%2==0:star5('hand carved panel star',(x,1.74,.50),.069,bronze,room,depth=.009)
 for x in (-2.82,.78,3.0):
  sweep('observatory upright timber rib',[(x,1.69,.06),(x,1.69,2.5),(x*.95,1.63,3.7),(x*.68,1.55,4.74),(x*.32,1.55,5.5)],[.15,.14,.18,.20,.21],frame,room)
 sweep('curved ceiling cross beam',[(-3.6,1.52,4.55),(-2.4,1.48,4.83),(-.85,1.49,5.20),(.85,1.49,4.94),(2.3,1.48,4.72),(3.5,1.50,4.65)],[.24,.23,.25,.24,.26,.24],frame,room)
 # star window actual brass tracery with open night beyond.
 sweep('central brass arch mullion',[(cx,1.84,1.21),(cx,1.83,2.48),(cx+.03,1.83,3.54),(cx,1.84,4.66)],[.043,.044,.042,.037],bronze,room)
 for sign in (-1,1):
  sweep('gothic branching tracery',[(cx+sign*1.24,1.84,2.74),(cx+sign*.60,1.84,2.91),(cx+sign*.29,1.84,3.42),(cx,1.84,3.95)],[.040,.038,.032,.029],bronze,room)
 exterior=empty('open high night sky',parent=room)
 sky=mat('midnight lavender atmosphere','#25294a',.98,emit=.65)
 panel('depth of night sky',(0,18,5.2),(32,.16,14),sky,.02,exterior)
 starMat=mat('tiny stars', '#f7e6bf',.60,emit=4.3)
 for i in range(165):
  x=R.uniform(-12,12);z=R.uniform(.8,11);y=R.uniform(12.1,17.4);rr=R.uniform(.009,.027)*(1.4 if i%13==0 else 1)
  ell('far star',(x,y,z),(rr,rr,rr),starMat,exterior,seg=10,rings=6)
 moon=mat('gold ivory moon','#fff0d4',.66,emit=1.5)
 ell('pearl full moon',(-3.0,12.0,5.23),(1.2,.12,1.2),moon,exterior,seg=64,rings=48)
 # cloud banks in low window, soft but fully 3D.
 cloud=noise_mat('soft twilight cloud','#57617e','#9d9cb4',4,(3,3,3),.95,.11,3,.03)
 for i in range(23):
  x=-8+i*.72;y=R.uniform(9.5,14);z=R.uniform(.6,1.8);ell('soft night cloud',(x,y,z),(R.uniform(.55,1.4),.45,R.uniform(.22,.44)),cloud,exterior,seg=24,rings=16)
# room furnishings, separate designs: seashell cradle versus velvet observatory daybed.
def pillow(name,loc,scale,m,parent,rot=(0,0,0)):
 o=empty(name,loc,parent);o.rotation_euler=rot;rx,ry,rz=scale
 # stuffed cushion shape via superellipsoid geometry
 verts=[];faces=[];N=44;M=28
 for j in range(M+1):
  a=-pi/2+j*pi/M
  for i in range(N+1):
   b=i*2*pi/N
   f=lambda u,p:math.copysign(abs(u)**p,u)
   verts.append((rx*f(cos(a),.58)*f(cos(b),.58),ry*f(cos(a),.58)*f(sin(b),.58),rz*f(sin(a),.66)))
 for j in range(M):
  for i in range(N):k=j*(N+1)+i;faces.append((k,k+1,k+N+2,k+N+1))
 mesh('padded sewn cushion',verts,faces,m,o)
 # seam follows edge of cushion
 pts=[]
 for i in range(97):
  b=i*2*pi/96;f=lambda u: math.copysign(abs(u)**.58,u);pts.append((rx*f(cos(b)),ry*f(sin(b)),0))
 path('rolled piping seam',pts,.018,linen,o,0)
 return o
bed=empty('scallop shell cradle' if water else 'carved observatory daybed',(1.49,.79,.0),room);bed.rotation_euler.z=-.13 if water else .09
if water:
 shell=noise_mat('pearl shell ivory pink','#cab3a1','#f5e5cf',8,(2,1.5,3),.67,.20,4,.027)
 shellEdge=mat('shell lip warm blush','#c59381',.64,coat=.11)
 # true ribbed scallop fan oriented behind bed; surface radiates from base into scalloped top.
 def shellfan(name,loc,radx,radz,depth,parent):
  o=empty(name,loc,parent);N=112;M=44;verts=[];faces=[]
  for j in range(M+1):
   r=.005+.995*j/M
   for i in range(N+1):
    a=-1.24+2.48*i/N;sc=1+.040*cos(a*31);x=radx*r*sin(a)*sc;z=radz*r*cos(a)*sc
    y=depth*(.65*(1-r*r)+.11*cos(a*31)*r);verts.append((x,y,z))
  for j in range(M):
   for i in range(N):k=j*(N+1)+i;faces.append((k,k+1,k+N+2,k+N+1))
  q=mesh('scallop shell ribbed surface',verts,faces,shell,o);s=q.modifiers.new('solid shell thickness','SOLIDIFY');s.thickness=.06
  for i in range(15):
   a=-1.24+2.48*i/14;pts=[]
   for j in range(24):
    r=.12+.88*j/23;sc=1+.040*cos(a*31);pts.append((radx*r*sin(a)*sc,depth*(.65*(1-r*r)+.11*cos(a*31)*r)-.018,radz*r*cos(a)*sc))
   path('fine scallop raised ribs',pts,.012,shellEdge,o,0)
  return o
 ell('rounded shell cradle base',(0,0,.28),(.88,.97,.31),shell,bed,seg=56,rings=36)
 shellfan('wide open scallop headboard',(0,.64,.48),1.03,1.73,.27,bed)
 # side shell rim, open front.
 for sign in (-1,1):
  sweep('curved shell side rim',[(sign*.83,-.63,.33),(sign*.90,-.23,.46),(sign*.87,.25,.57),(sign*.72,.68,.78)],[.095,.12,.12,.14],shell,bed)
 ell('cream ring mattress',(0,-.03,.54),(.77,.87,.25),linen,bed,seg=56,rings=32)
 pillow('sea foam cushion',(0,.41,.92),(.5,.31,.23),fabric[1],bed,(.68,.04,.05))
 p=pillow('coral round cushion',(.43,.36,.91),(.27,.18,.25),fabric[2],bed,(.38,0,.15))
 # mini shell cushion with radial embroidery.
 for i in range(7):
  a=-1.0+i/6*2.0;line('embroidered scallop line',[(0,-.18,.0),(.10*sin(a),-.19,.10*cos(a)),(.22*sin(a),-.10,.22*cos(a))],.012,linen,p)
else:
 for x in (-.72,.72):
  for y in (-.65,.65):sweep('turned wooden bed leg',[(x,y,0),(x,y,.18),(x,y,.40),(x,y,.59)],[.082,.13,.09,.13],timber,bed)
 panel('walnut daybed frame',(0,0,.49),(1.56,1.62,.23),timber,.12,bed)
 # broad curved carved headboard and curved rails with star motif
 sweep('carved crescent curved bed frame',[(-.78,.69,.52),(-.78,.71,1.08),(-.48,.73,1.45),(0,.74,1.7),(.50,.73,1.45),(.78,.71,1.08),(.78,.69,.52)],[.11,.105,.12,.12,.12,.10,.11],timber,bed)
 for i,x in enumerate((-.52,-.26,0,.26,.52)):
  h=1.54-.37*abs(x);sweep('carved brass bed stave',[(x,.73,.60),(x,.73,1.0),(x,.73,h)],[.030,.037,.029],bronze,bed)
 star5('bed carved little star',(0,.655,1.44),.13,bronze,bed,depth=.023)
 panel('padded thick linen mattress',(0,0,.68),(1.47,1.65,.36),linen,.17,bed)
 pillow('padded cloud pillow',(-.27,.39,1.02),(.42,.29,.26),fabric[1],bed,(.60,-.10,.05))
 p=pillow('embroidered night pillow',(.40,.39,.99),(.32,.23,.24),fabric[2],bed,(.62,.10,-.04))
 star5('stitched golden pillow star',(0,-.225,.025),.11,fabric[3],p,depth=.017)
# Draped padded patchwork quilt, fold geometry and stitches over bed.
def quiltpoint(u,v):
 x=-.77+1.54*u;y=-1.02+1.79*v
 z=(.80 if water else .95)-.37*smooth((.18-v)/.18)-.15*smooth((.09-u)/.09)-.12*smooth((u-.92)/.08)
 z+=.018*sin(u*24+v*5)+.018*cos(v*22+u*5)
 # curved mattress on water
 if water:z-=.08*(abs(2*u-1)**2)
 return (x,y,z)
NX=64;NY=64;verts=[quiltpoint(i/NX,j/NY) for j in range(NY+1) for i in range(NX+1)]
faces=[]
for j in range(NY):
 for i in range(NX):a=j*(NX+1)+i;faces.append((a,a+1,a+NX+2,a+NX+1))
q=mesh('real draped patchwork quilt',verts,faces,None,bed)
for m in fabric:q.data.materials.append(m)
for f in q.data.polygons:
 u=(f.index%NX)//16;v=(f.index//NX)//16;f.material_index=(u+v*2+(1 if (u+v)%2 else 0))%4
s=q.modifiers.new('padded duvet thickness','SOLIDIFY');s.thickness=.045;s=q.modifiers.new('textile rounded seams','SUBSURF');s.levels=1;s.render_levels=1
for i in range(5):
 path('hand sewn vertical seam',[Vector(quiltpoint(i/4,j/48))+Vector((0,0,.026)) for j in range(49)],.009,linen,bed,0)
 path('hand sewn horizontal seam',[Vector(quiltpoint(j/48,i/4))+Vector((0,0,.026)) for j in range(49)],.009,linen,bed,0)
# chunky knitted blanket in contrasting color: yarn loops are actual geometry.
def throw(u,v):
 x=-.66+.56*u+.08*v;y=-1.07+1.45*v;z=(.86 if water else 1.01)-.39*smooth((.18-v)/.18)+.02*sin(u*17+v*7)+.018*cos(v*27+u*4);return Vector((x,y,z))
vv=[tuple(throw(i/20,j/44)) for j in range(45) for i in range(21)]
ff=[]
for j in range(44):
 for i in range(20):a=j*21+i;ff.append((a,a+1,a+22,a+21))
m=mesh('soft knitted blanket base',vv,ff,fabric[2 if water else 1],bed);q=m.modifiers.new('heavy knit fabric','SOLIDIFY');q.thickness=.022
g={0:[]}
for j in range(53):
 for i in range(20):
  u=(i+.5)/20;v=(j+.5)/53;p=throw(u,v)+Vector((0,0,.026));g[0].append([p+Vector((.017*cos(a*pi/5),.016*sin(a*pi/5),.008*sin(a*pi/3))) for a in range(11)])
many_curves('individually looped blanket wool',g,.010,[yarn[4 if water else 2]],bed,1)
for i in range(28):
 p=throw(i/27,0);line('soft hanging tassel',[p,p+Vector((.009,-.026,-.09)),p+Vector((-.006,-.035,-.14))],.009,linen,bed)
# A different large hand-knotted rug pattern in each home: scallop motif vs lunar celestial medallion.
rx=1.95;ry=1.48;center=(0,-.67);rugbase=mat('rug heavy woven backing',yarnCols[0],.99)
ell('thick soft oval rug backing',(center[0],center[1],.045),(rx,ry,.047),rugbase,room,seg=100,rings=20)
g={i:[] for i in range(len(yarn))}
# dense individual wool loop stitches placed in polar rows; colors chosen by motif
for j in range(1,38):
 r=j/38;n=max(14,int(2*pi*r*rx/.059))
 for k in range(n):
  a=k*2*pi/n;xx=r*rx*cos(a);yy=r*ry*sin(a)
  if r>.86:idx=0 if r>.95 else (2 if water else 3)
  elif r>.77:idx=1
  elif water:
   # radiating scallop shell motifs, washed coral and aqua with natural ivory negative space.
   val=sin(7*a+.8*sin(r*7));idx=2 if r>.28 and val>.48 else 4 if r>.48 and val<-.72 else (3 if r<.25 else 0)
  else:
   # alternating stitched stars around central moon medallion.
   v=abs((a+pi/8)%(pi/4)-pi/8);idx=4 if (.39<r<.70 and v<.13+.055*cos(r*24)) else 2 if r>.28 else 0
  if R.random()<.033:idx=5
  p=Vector((center[0]+xx,center[1]+yy,.10+R.uniform(-.006,.009)))
  tangent=Vector((-sin(a),cos(a),0));rad=Vector((cos(a),sin(a),0))
  g[idx].append([p+tangent*(.028*cos(t*pi/4))+rad*(.021*sin(t*pi/4))+Vector((0,0,.012+.011*cos(t*pi/2))) for t in range(9)])
many_curves('real looped rug wool stitches',g,.012,yarn,room,1)
for j in range(112):
 a=j*2*pi/112;loc=(center[0]+rx*cos(a),center[1]+ry*sin(a),.09)
 ell('hand tied rug fringe knot',loc,(.055,.046,.039),yarn[0 if j%3 else 1],room,seg=12,rings=8)
print('room core ready',flush=True)
# Accessories / props. Real lanterns, books, glassware, unique motifs.
def hanging_lamp(loc,scale=1):
 o=empty('shell pendant lamp' if water else 'star lantern pendant',loc,room);o.scale=(scale,scale,scale)
 line('suspension wire',[(0,0,.35),(0,0,.71),(0,0,1.21)],.015,bronze,o)
 for i in range(4):circle('small linked brass chain',(0,0,.45+i*.14),.036,.075,.009,bronze,o,True)
 if water:
  ell('glowing pearl diffuser',(0,0,0),(.23,.23,.28),warmglow,o,seg=42,rings=28)
  for j in range(11):
   a=j*2*pi/11;pts=[]
   for i in range(21):
    t=i/20;z=-.26+.54*t;rr=.25*sqrt(max(.02,1-(z/.29)**2));pts.append((rr*cos(a),rr*sin(a),z))
   line('scalloped shell lamp rib',pts,.015,bronze,o)
  lathe('pendant brass cap',(0,0,0),[(.12,.23),(.09,.30),(.05,.35)],bronze,o)
 else:
  # three-dimensional cage with a luminous star on both faces
  star5('inner soft paper starlight',(0,0,0),.30,warmglow,o,inner=.55,depth=.09)
  for s in (-1,1):
   pts=[]
   for i in range(11):
    a=pi/2+i*pi/5;r=.32*(1 if i%2==0 else .55);pts.append((r*cos(a),s*.12,r*sin(a)))
   path('metal star lantern edge',pts,.016,bronze,o,0)
   for i in range(5):
    a=pi/2+i*2*pi/5;line('gold star point crossbar',[(.32*cos(a),-.12,.32*sin(a)),(.32*cos(a),.12,.32*sin(a))],.011,bronze,o)
 pointlight('soft warm lamp fill',loc,40*scale,(1,.57,.27),.25*scale)
hanging_lamp((-2.64,1.04,3.72),1.08);hanging_lamp((2.12,1.36,4.1),.86)
# built-in shelf and book bindings
sweep('carved wall shelf',[(.61,1.62,3.02),(1.38,1.57,3.05),(2.14,1.60,3.04),(3.02,1.61,3.06)],[.105,.13,.12,.10],timber,room)
bookcloth=[noise_mat('book cover '+str(i),a,b,5,(3,3,3),.82,.20,3,.023) for i,(a,b) in enumerate([('#728b88','#b1c2b1'),('#875653','#c9958b'),('#46536e','#8493ad'),('#8c6942','#c6ab72')])]
pages=noise_mat('paper pages','#ac9875','#e4d2af',12,(1,1,7),.97,.25,3,.013)
def book(loc,i,parent,rot=(0,0,0),height=.52):
 o=empty('stitched journal',loc,parent);o.rotation_euler=rot;w=.18;d=.35;h=height
 panel('paper pages',(0,0,0),(w*.81,d*.80,h*.90),pages,.025,o)
 for x in (-w/2,w/2):panel('soft bound cover',(x,0,0),(.035,d,h),bookcloth[i%4],.014,o)
 panel('rounded bound spine',(0,-d*.46,0),(w+.035,.056,h),bookcloth[i%4],.026,o)
 for z in (-h*.36,h*.34):panel('gilt journal bands',(0,-d*.505,z),(w*.78,.013,.018),bronze,.002,o)
 if not water:star5('gold spine star',(0,-d*.516,.018),.046,bronze,o,depth=.006)
 else:
  for k in range(3):line('gilt scallop ornament',[(0,-d*.516,-.05),((k-1)*.039,-d*.519,.033),((k-1)*.044,-d*.519,.09)],.005,bronze,o)
 return o
for i in range(4):book((.89+i*.20,1.53,3.15+.52/2),i,room,(0,.055*(-1)**i,.02*(i%2)),height=.52)
# table with curved legs and oval top, tiny cup for interactive care.
table=empty('low bedside tea table',(1.64,-1.22,0),room)
for k in range(3):
 a=k*2*pi/3;sweep('hand carved little leg',[(.33*cos(a),.33*sin(a),0),(.27*cos(a),.27*sin(a),.20),(.20*cos(a),.20*sin(a),.38)],[.065,.047,.061],timber,table)
ell('wood oval tea tabletop',(0,0,.40),(.43,.36,.075),timber,table,seg=48,rings=20)
cup=empty('ceramic water vessel',(0,0,.47),table)
lathe('rounded hollow cup body',(0,0,0),[(.10,0),(.15,.02),(.18,.15),(.175,.28),(.17,.30),(.15,.30),(.15,.28),(.14,.07),(.02,.07)],clay,cup)
line('cup handle',[(.17,0,.22),(.29,0,.23),(.33,0,.15),(.28,0,.07),(.17,0,.10)],.036,clay,cup)
fluid=mat('clear drinking water' if water else 'warm herbal infusion','#7eb8c2' if water else '#a47542',.15,coat=.40)
ell('drink surface',(0,0,.245),(.149,.149,.007),fluid,cup)
if water: 
 shell= noise_mat('smoothed scallop pearl','#d2b5a7','#faf0d8',7,(3,3,3),.67,.25,4,.017)
 coral=noise_mat('sea coral branch','#b9746d','#eec3ab',8,(3,3,3),.86,.35,3,.023)
 sponge=mat('small warm coral polyps','#f1c1ad',.76)
 kelp=noise_mat('dried seaglass green leaves','#508c84','#a7c7ab',7,(3,2,3),.81,.20,3,.026)
 def seashell(name,loc,s,parent,rot=(0,0,0)):
  o=empty(name,loc,parent);o.rotation_euler=rot
  # fan shell curves with scalloped grooves and fine ridges, 3D not decals.
  N=58;M=27;verts=[];faces=[]
  for j in range(M+1):
   r=.005+.995*j/M
   for i in range(N+1):
    a=-1.3+2.6*i/N;c=1+.07*cos(a*21);verts.append((s*r*sin(a)*c,-s*.13*cos(a*21)*r-s*.40*(1-r*r),s*r*cos(a)*c))
  for j in range(M):
   for i in range(N):k=j*(N+1)+i;faces.append((k,k+1,k+N+2,k+N+1))
  m=mesh('fluted scallop',(verts),faces,shell,o);m.modifiers.new('scallop thickness','SOLIDIFY').thickness=s*.10
  return o
 # shell collections on shelf; a tall ceramic vase with branching sea coral by window.
 for j in range(4):seashell('little shelf scallop',(1.82+j*.20,1.42,3.16),.23+.055*(j%2),room,(.15,0,-.24+j*.16))
 vase=empty('ceramic coral arrangement',(-1.84,1.23,1.27),room)
 lathe('vase ceramic body',(0,0,0),[(.1,0),(.21,.045),(.26,.26),(.17,.39),(.13,.5),(.17,.54)],clay,vase)
 for j in range(6):
  a=j*2*pi/6;end=(.43*cos(a),.22*sin(a),1.19+.23*sin(j*3));p=[(0,0,.41),(end[0]*.35,end[1]*.35,.72),end]
  sweep('organic coral branch',p,[.045,.032,.018],coral,vase,12,.14)
  for k in range(3):
   root=Vector(p[-1])*.70+Vector(p[1])*.30+Vector((0,0,-k*.085));tip=root+Vector((.16*cos(a+.8*(k-1)),.07*sin(a+.7*k),.16))
   sweep('short coral twig',[root,root.lerp(tip,.5),tip],[.024,.019,.012],coral,vase,10,.12)
   ell('soft coral polyp',tip,(.032,.029,.035),sponge,vase,seg=16,rings=10)
 # pearl bowl with shells in foreground
 bowl=empty('hand thrown pearl bowl',(-1.72,-.25,.04),room)
 lathe('wide ceramic shell basin',(0,0,0),[(.15,0),(.28,.03),(.42,.23),(.41,.28),(.38,.28),(.36,.24),(.22,.06)],clay,bowl)
 for j in range(12):
  a=j*2.4;r=.17*sqrt(j/12);ell('luminous polished little pearl',(r*cos(a),r*sin(a),.12+.05*(j%2)),(.065,.065,.067),shell,bowl,seg=22,rings=14)
 for j in range(3):seashell('bowl shell',(.15*(j-1),.01,.13),.18,bowl,(.7,.1,j*.5))
 # tiny woven sea grass nest near floor
 for j in range(8):
  loc=(-2.03+R.uniform(-.17,.18),-.58+R.uniform(-.20,.12),.04)
  leaf('small sea grass leafy accent',loc,(loc[0]+R.uniform(-.20,.22),loc[1]+.06,loc[2]+R.uniform(.24,.50)),.071,kelp,room,None,.03,(0,-1,.3),.04,N=10,M=7)
 for j in range(7):
  loc=(R.uniform(-1.8,1.5),R.uniform(-2.15,-1.8),.05);seashell('small beach treasure',loc,R.uniform(.075,.14),room,(1.2,0,R.uniform(-pi,pi)))
else:
 # observatory telescope, artisan desk and tiny constellation specimen on shelf.
 telescope=empty('working antique telescope',(-1.86,.44,.03),room)
 for j in range(3):
  a=j*2*pi/3;sweep('telescope wooden tripod leg',[(.40*cos(a),.37*sin(a),0),(.23*cos(a),.22*sin(a),.49),(0,0,.97)],[.052,.049,.043],timber,telescope)
 ell('central tripod hinge',(0,0,1.0),(.10,.10,.10),bronze,telescope)
 scope=empty('telescope barrel',(0,0,1.04),telescope);scope.rotation_euler=(pi*.28,0,-.53)
 lathe('long polished brass telescope tube',(0,0,0),[(.085,-.37),(.105,-.30),(.105,.18),(.139,.21),(.13,.46),(.106,.48)],bronze,scope)
 dark=mat('telescope brown leather','#654d51',.85)
 lathe('leather telescope grip',(0,0,0),[(.113,-.27),(.115,-.25),(.115,.12),(.111,.14)],dark,scope)
 lens=mat('blue tinted optical lens','#3a627c',.13,coat=.64,trans=.35)
 ell('telescope lens',(0,0,.48),(.103,.103,.015),lens,scope,seg=36,rings=24)
 # small moon phase mobile: actual brass chain and sculpted pendants.
 for i in range(5):
  x=.86+i*.40;z=2.55+.10*cos(i)
  line('small moon mobile wire',[(x,1.48,2.98),(x,1.46,z+.12)],.009,bronze,room)
  if i%2:star5('brass hanging constellation star',(x,1.44,z),.10,bronze,room,inner=.55,depth=.018)
  else:ell('warm round moon pendant',(x,1.43,z),(.11,.04,.11),bronze,room,seg=24,rings=16)
 # armillary sphere on shelf: polished orrery rings and small planets.
 arm=empty('handmade tiny armillary',(2.18,1.48,3.12),room)
 lathe('base turned brass base',(0,0,0),[(.10,0),(.16,.02),(.16,.06),(.07,.08),(.04,.18)],bronze,arm)
 ell('small pearl planet',(0,0,.39),(.11,.11,.11),fabric[3],arm)
 for i in range(3):
  o=empty('armillary inclined ring',(0,0,.39),arm);o.rotation_euler=(.42*i,pi/3*i,.28*i);circle('brass orbit',(0,0,0),.26,.26,.013,bronze,o,True)
  ell('small orbiting moon',(.25*cos(i*2),0,.25*sin(i*2)),(.035,.035,.035),warmglow,o,seg=16,rings=10)
 # star book on left foreground, small embroidered cushion near telescope.
 pillow('floor star cushion',(-1.56,-.52,.15),(.29,.23,.14),fabric[2],room,(0,0,.32))
 for i in range(2):
  b=book((-1.66,-1.92,.17+i*.17),3-i,room,(0,pi/2,.08*(i-1)),height=.52)
 # a tiny lantern/star on left foreground table.
 moon=mat('small porcelain lunar lamp','#f8e6c6',.72,emit=.44)
 ell('rounded moon floor nightlight',(-2.23,-.83,.21),(.18,.16,.20),moon,room,seg=40,rings=28)
 for j in range(7):
  a=R.uniform(-.9,.9);r=R.uniform(.022,.04);ell('moon surface relief',(-2.23+.15*sin(a),-.975+.04*cos(a),.20+R.uniform(-.10,.10)),(r,.011,r),fabric[3],room,seg=16,rings=10)
print('accessories ready',flush=True)
# Camera and light. Warm lived-in room, contrasting exterior; portrait consistent with forest pilot.
if water:
 area('sea window sunlit broad bounce',(-2.8,3.4,4.7),(0,-.7,.75),1800,2.5,(.79,.94,1))
 area('warm diffuse interior fill',(-2.5,-4.2,3.8),(0,-.5,.9),340,4.0,(1,.87,.73))
 area('soft warm room rim',(3.7,-1.6,3.3),(0,-.5,.9),190,2.8,(1,.80,.62))
 area('sea sky',(-1,7,7),(-1,4,0),1200,5,(.82,.94,1))
 sun=bpy.data.lights.new('daylight through coast opening','SUN');sun.energy=1.7;sun.angle=.18;sun.color=(1,.94,.8);o=bpy.data.objects.new('coast sun',sun);bpy.context.collection.objects.link(o);o.rotation_euler=(.36,-.62,-.26)
else:
 area('cool moonlight through window',(-2.1,3.8,4.8),(0,-.7,.9),800,2.6,(.54,.69,1))
 area('soft golden front fill',(-2.0,-3.6,3.4),(0,-.65,.9),300,3.7,(1,.76,.53))
 area('warm right fireplace bounce',(3.0,-1.8,2.8),(0,-.65,.9),150,2.4,(1,.66,.42))
 area('deep night ambient outside',(-1,6,6),(-1,4,0),440,5,(.53,.66,1))
scene=bpy.context.scene
bpy.ops.object.camera_add(location=(.02,-6.48,2.50));cam=bpy.context.object;cam.name='portrait hero camera';aim(cam,(0,.03,1.67));cam.data.lens=48;cam.data.sensor_fit='HORIZONTAL';cam.data.dof.use_dof=True
f=empty('eye focus',(0,-1.19,.88));cam.data.dof.focus_object=f;cam.data.dof.aperture_fstop=6.4;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=88;scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_threshold=.027;scene.cycles.use_denoising=False;scene.cycles.max_bounces=6;scene.cycles.diffuse_bounces=3;scene.cycles.glossy_bounces=3;scene.cycles.transmission_bounces=4
scene.world.color=(.15,.17,.16) if water else (.065,.07,.11);scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=.30 if water else .50
scene.render.resolution_x=900;scene.render.resolution_y=1125;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.filepath=str(OUT/(key+'_V3_3D.png'));scene.render.threads_mode='FIXED';scene.render.threads=4
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(key+'_V3.blend')),compress=True)
print('scene saved',key,'objects',len(bpy.data.objects),flush=True)
bpy.ops.render.render(write_still=True)
