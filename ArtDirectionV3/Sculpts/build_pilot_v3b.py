"""NIDO Brumin — art pilot, independently modelled from approved visual design.
Blender 4.3; Cycles hero render. Intentionally isolated from production Cozy V2.
High/detail geometry and curves represent an art target, not a mobile budget yet."""
import bpy, math, random, sys, os
from mathutils import Vector
from math import sin, cos, pi, sqrt
from pathlib import Path
random.seed(719)
R=random.Random(719)
OUT=Path(__file__).parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for d in list(bpy.data.materials):
 if not d.users:bpy.data.materials.remove(d)
def srgb(h):
 h=h.strip('#');a=[int(h[i:i+2],16)/255 for i in (0,2,4)];return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in a)
def col(c):return srgb(c) if isinstance(c,str) else c
def mix(a,b,t):return tuple(x*(1-t)+y*t for x,y in zip(a,b))
def mat(name,c,rough=.7,metal=0,emit=0,trans=0,coat=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*col(c),1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col(c),1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;p.inputs['Coat Weight'].default_value=coat;p.inputs['Transmission Weight'].default_value=trans
 if emit:p.inputs['Emission Color'].default_value=(*col(c),1);p.inputs['Emission Strength'].default_value=emit
 return m
def noise_mat(name,c1,c2,scale=6,stretch=(1,1,1),rough=.8,bump=.08,detail=4,dist=.07):
 m=mat(name,c1,rough);n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF');t=n.new('ShaderNodeTexCoord');v=n.new('ShaderNodeVectorMath');v.operation='MULTIPLY';v.inputs[1].default_value=stretch;l.new(t.outputs['Generated'],v.inputs[0]);f=n.new('ShaderNodeTexNoise');f.inputs['Scale'].default_value=scale;f.inputs['Detail'].default_value=detail;f.inputs['Roughness'].default_value=.73;l.new(v.outputs['Vector'],f.inputs['Vector']);r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.16;r.color_ramp.elements[0].color=(*col(c1),1);r.color_ramp.elements[1].position=.84;r.color_ramp.elements[1].color=(*col(c2),1);l.new(f.outputs['Fac'],r.inputs[0]);l.new(r.outputs['Color'],p.inputs['Base Color']);fine=n.new('ShaderNodeTexNoise');fine.inputs['Scale'].default_value=scale*6;fine.inputs['Detail'].default_value=2;l.new(v.outputs[0],fine.inputs['Vector']);b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=bump;b.inputs['Distance'].default_value=dist;l.new(f.outputs['Fac'],b.inputs['Height']);bb=n.new('ShaderNodeBump');bb.inputs['Strength'].default_value=bump*.7;bb.inputs['Distance'].default_value=dist*.12;l.new(fine.outputs['Fac'],bb.inputs['Height']);l.new(b.outputs['Normal'],bb.inputs['Normal']);l.new(bb.outputs['Normal'],p.inputs['Normal']);return m
def mesh(name,verts,faces,m=None,parent=None):
 d=bpy.data.meshes.new(name);d.from_pydata(verts,[],faces);d.update();o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.parent=parent
 if m:o.data.materials.append(m)
 for p in d.polygons:p.use_smooth=True
 return o
def empty(name,loc=(0,0,0),parent=None):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=loc;return o
SPHERES={}
def ell(name,loc,scale,m,parent=None,rot=None,seg=36,rings=24):
 key=(seg,rings,m.name if m else '')
 if key not in SPHERES:
  v=[(0,0,-1)];f=[]
  for j in range(1,rings):
   a=-pi/2+pi*j/rings
   for i in range(seg):
    b=2*pi*i/seg;v.append((cos(a)*cos(b),cos(a)*sin(b),sin(a)))
  end=len(v);v.append((0,0,1))
  for i in range(seg):f.append((0,1+(i+1)%seg,1+i))
  for j in range(rings-2):
   for i in range(seg):a=1+j*seg+i;b=1+j*seg+(i+1)%seg;f.append((a,b,b+seg,a+seg))
  k=1+(rings-2)*seg
  for i in range(seg):f.append((k+i,k+(i+1)%seg,end))
  d=bpy.data.meshes.new('shared sculpt '+str(key));d.from_pydata(v,[],f);d.update()
  if m:d.materials.append(m)
  for face in d.polygons:face.use_smooth=True
  SPHERES[key]=d
 o=bpy.data.objects.new(name,SPHERES[key]);bpy.context.collection.objects.link(o);o.parent=parent;o.location=loc;o.scale=scale
 if rot:o.rotation_euler=rot
 return o
def block(name,loc,scale,m,b=.09,rot=(0,0,0),parent=None):
 x,y,z=[s*.5 for s in scale];v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
 faces=[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]
 o=mesh(name,v,faces,m,parent);o.location=loc;o.rotation_euler=rot
 if b:q=o.modifiers.new('soft hand-shaped edge','BEVEL');q.width=b;q.segments=4
 q=o.modifiers.new('weighted normals','WEIGHTED_NORMAL');return o
def tube(name,pts,rs,m,parent=None,sides=12,irreg=0,sub=0):
 pts=[Vector(p) for p in pts];vs=[];f=[]
 for i,p in enumerate(pts):
  ta=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized();ref=Vector((0,1,0))
  if abs(ta.dot(ref))>.95:ref=Vector((1,0,0))
  u=ta.cross(ref).normalized();v=ta.cross(u).normalized()
  for j in range(sides):
   a=2*pi*j/sides;k=rs[i]*(1+irreg*(.53*sin(5*a+.6*i)+.28*sin(9*a-.3*i)+.18*cos(3*a+1.1*i)));vs.append(tuple(p+k*(cos(a)*u+sin(a)*v)))
 for i in range(len(pts)-1):
  for j in range(sides):
   a=i*sides+j;b=i*sides+(j+1)%sides;f.append((a,b,b+sides,a+sides))
 f += [tuple(reversed(range(sides))),tuple(range((len(pts)-1)*sides,len(pts)*sides))]
 o=mesh(name,vs,f,m,parent)
 if sub:q=o.modifiers.new('organic sculpt','SUBSURF');q.levels=sub;q.render_levels=sub
 return o
def cat(points,n=8):
 a=[Vector(p) for p in points];out=[]
 for i in range(len(a)-1):
  p0=a[max(0,i-1)];p1=a[i];p2=a[i+1];p3=a[min(len(a)-1,i+2)]
  for j in range(n):
   t=j/n;out.append(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t))
 out.append(a[-1]);return out
def path(name,points,r,m,parent=None,sub=8):
 cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.resolution_u=8;cu.bevel_depth=r;cu.bevel_resolution=2;sp=cu.splines.new('POLY');a=cat(points,sub) if sub else [Vector(p) for p in points];sp.points.add(len(a)-1)
 for i,p in enumerate(a):sp.points[i].co=(*p,1)
 o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);o.parent=parent;cu.materials.append(m);return o
def many_curves(name,groups,r,materials,parent=None,res=0):
 for key,arr in groups.items():
  if not arr:continue
  cu=bpy.data.curves.new(name+'_'+str(key),'CURVE');cu.dimensions='3D';cu.resolution_u=1;cu.bevel_depth=r;cu.bevel_resolution=res
  for points in arr:
   sp=cu.splines.new('POLY');sp.points.add(len(points)-1)
   for i,p in enumerate(points):sp.points[i].co=(*p,1);sp.points[i].radius=1 if i==0 else .60 if i<len(points)-1 else .13
  o=bpy.data.objects.new(cu.name,cu);bpy.context.collection.objects.link(o);o.parent=parent;cu.materials.append(materials[key])
def fur_mesh(name,groups,r,materials,parent=None):
 for key,arr in groups.items():
  if not arr:continue
  v=[];f=[]
  for strand in arr:
   off=len(v)
   for i,p in enumerate(strand):
    t=(Vector(strand[min(i+1,len(strand)-1)])-Vector(strand[max(i-1,0)])).normalized()
    ref=Vector((0,0,1)) if abs(t.z)<.88 else Vector((1,0,0));u=t.cross(ref).normalized();w=t.cross(u).normalized()
    rad=r*(1-.88*i/(len(strand)-1))
    for j in range(3):a=j*2*pi/3;v.append(tuple(Vector(p)+rad*(cos(a)*u+sin(a)*w)))
   for i in range(len(strand)-1):
    for j in range(3):
     a=off+3*i+j;b=off+3*i+(j+1)%3;f.append((a,b,b+3,a+3))
  mesh(name+' pigment '+str(key),v,f,materials[key],parent)
def lathe(name,loc,profile,m,parent=None,N=40):
 v=[];f=[]
 for r,z in profile:
  for i in range(N):a=2*pi*i/N;v.append((loc[0]+r*cos(a),loc[1]+r*sin(a),loc[2]+z))
 for k in range(len(profile)-1):
  for i in range(N):
   a=k*N+i;b=k*N+(i+1)%N;f.append((a,b,b+N,a+N))
 f += [tuple(reversed(range(N))),tuple(range((len(profile)-1)*N,len(profile)*N))]
 return mesh(name,v,f,m,parent)
def leaf(name,start,end,width,m,parent=None,vein=None,bend=.10,normal=(0,-1,0),lobes=.0,N=16,M=10):
 S=Vector(start);E=Vector(end);axis=(E-S).normalized();normal=Vector(normal);side=normal.cross(axis).normalized();normal=axis.cross(side).normalized()
 verts=[];faces=[]
 def point(t,s):
  w=width*(max(.002,sin(pi*t))**1.05)*(1+lobes*sin(5*pi*t))*(1.15-.32*t);center=S.lerp(E,t)+normal*(bend*sin(pi*t));return center+side*(s*w)+normal*(-.18*abs(s)**1.5*w+.06*sin(pi*t)*cos(pi*s))
 for i in range(N+1):
  t=i/N
  for j in range(M+1):verts.append(tuple(point(t,-1+2*j/M)))
 for i in range(N):
  for j in range(M):
   a=i*(M+1)+j;faces.append((a,a+1,a+M+2,a+M+1))
 o=mesh(name,verts,faces,m,parent);q=o.modifiers.new('leaf thickness','SOLIDIFY');q.thickness=.005;q=o.modifiers.new('soft leaf shape','SUBSURF');q.levels=1;q.render_levels=1
 if vein:
  path(name+'_midrib',[tuple(point(t,0)+normal*.01) for t in (.05,.23,.46,.70,.9)],.006 if width>.15 else .002,vein,parent,3)
  for t in (.22,.38,.54,.69):
   for s in (-1,1):path(name+'_lateral_vein',[tuple(point(t,0)+normal*.009),tuple(point(t+.085,s*.45)+normal*.009),tuple(point(min(.96,t+.17),s*.80)+normal*.009)],.002 if width>.15 else .001,vein,parent,2)
 return o
# material palette, not reusable geometric recolours
bark=noise_mat('weathered split oak bark','#2b170d','#815333',5,(5,5,.44),.92,.74,6,.16)
rootwood=noise_mat('warm roots and bed timber','#3c2112','#9a6337',4,(3.4,3.8,.56),.82,.47,5,.12)
endgrain=noise_mat('cut endgrain','#86603a','#c59156',6,(1,1,.25),.8,.38,4,.075)
floor=[noise_mat('aged plank '+str(i),a,b,4,(.55,14,2),.78,.44,5,.095) for i,(a,b) in enumerate([('#57301b','#b47a3f'),('#6b4227','#bd8853'),('#472917','#9b6b43'),('#755032','#c69b69')])]
soil=noise_mat('earth','#37351c','#75684b',9,(2,2,2),.97,.45,4,.06)
moss=noise_mat('moss carpet','#3f491e','#889339',8,(2,2,2),.98,.43,4,.055)
leafm=[noise_mat('leaf '+str(i),a,b,5,(2.3,1.4,2.1),.68,.22,3,.035) for i,(a,b) in enumerate([('#293914','#567532'),('#3e4f20','#7d923a'),('#526326','#9c9b42'),('#354b20','#738741')])]
vein=mat('leaf vein ochre','#b19a4d',.79);ivystem=mat('vine stem','#69622e',.87)
linen=noise_mat('unbleached linen','#a68d65','#e6d4ad',27,(3,3,3),.95,.36,3,.015)
cream=noise_mat('soft quilt cream','#b89e75','#eddbb6',18,(3,3,3),.94,.37,4,.012)
terracotta=noise_mat('burnt apricot wool','#9d4e2d','#d68b55',19,(2,2,2),.97,.47,4,.018)
olivecloth=noise_mat('olive quilt','#4d5529','#9ba264',16,(2,2,2),.96,.5,4,.018)
rose=noise_mat('faded rose textile','#925144','#c69477',18,(2,2,2),.94,.4,4,.012)
yarnm=[mat('rug yarn '+str(i),c,.98) for i,c in enumerate(['#c4ab80','#e5cda0','#a88c62','#6c7643','#87934d','#b46438','#d09556','#d5b082'])]
browns=[mat('basket cane '+str(i),x,.84) for i,x in enumerate(['#9a6232','#b77a43','#c99558','#73502d','#d1a26b'])]
petalm=mat('warm white petals','#f1dfbf',.67);petalblush=mat('pink petals','#e8b99a',.72);gold=mat('ochre flower center','#cf9739',.68)
clay=noise_mat('hand-thrown ecru ceramic','#b28e62','#e6c89a',7,(2,2,2),.63,.18,4,.026)
bronze=mat('aged brass','#8c633a',.47,.65);amber=mat('amber lantern paper','#edaa35',.57,emit=.92);amberdark=mat('acorn brown','#78421f',.68)
dark=mat('facial mouth rim','#4e2b1d',.58);mouth=mat('mouth interior','#54251d',.7);tongue=mat('tiny tongue','#d98a70',.62)
print('# ---- sculpt of Brumin',flush=True)
# ---- sculpt of Brumin: low rounded leaf creature with fur and delicate markings ----
character=empty('BRUMIN — visual-sculpt',(-.10,-.58,.035));character.rotation_euler.z=-.11
head=empty('head gesture',(.18,-.18,.88),character);head.rotation_euler=(.065,-.29,-.06);head.scale=(.90,.90,.90)
base=srgb('#6d8139');darkgreen=srgb('#374b20');creamcoat=srgb('#e5d4a3');peach=srgb('#df9064')
haircolors=[mix(darkgreen,base,.25),mix(darkgreen,base,.70),base,srgb('#89994c'),srgb('#a9aa68'),srgb('#c6b983'),creamcoat,srgb('#f2e3bf'),srgb('#d5a277'),srgb('#e7aa7b')]
hairmat=[]
for i,c in enumerate(haircolors):
 m=mat('fine moss plush strand '+str(i),c,.89);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Sheen Weight'].default_value=.25;p.inputs['Sheen Roughness'].default_value=.65;hairmat.append(m)
coat=mat('Coat painted continuous gradient','#8b9b53',.88);n=coat.node_tree.nodes;l=coat.node_tree.links;p=n.get('Principled BSDF');attr=n.new('ShaderNodeVertexColor');attr.layer_name='Pigment';l.new(attr.outputs['Color'],p.inputs['Base Color']);p.inputs['Sheen Weight'].default_value=.23;p.inputs['Subsurface Weight'].default_value=.07
def smo(t):t=max(0,min(1,t));return t*t*(3-2*t)
def headmap(x,y,z):
 # cream periorbital mask sweeps down into muzzle; three pale tapered forehead markings
 front=smo((-y-.10)/.51);mask=smo((1.17-((x/.94)**2+((z+.27)/.59)**2))*1.85)*front
 c=mix(base,creamcoat,mask*.96)
 cheek=math.exp(-((abs(x)-.50)/.22)**2-((z+.34)/.16)**2)*front
 c=mix(c,peach,min(1,cheek*1.14))
 for j,(xx,zz,ang) in enumerate([(-.16,.41,-.45),(.045,.52,-.14),(.24,.45,.28)]):
  u=(x-xx)*cos(ang)-(z-zz)*sin(ang);v=(x-xx)*sin(ang)+(z-zz)*cos(ang);mark=math.exp(-(u/.068)**2-(v/.145)**2)*front
  c=mix(c,creamcoat,smo(mark*1.35)*.96)
 return c
def simplemap(x,y,z):return mix(base,creamcoat,.88*smo((-.02-z)/.38)*smo((-.02-y)/.40))
def shape(name,parent,origin,scale,cm,numhairs,fur=.028,pear=.11,seed=1):
 rng=random.Random(seed);rx,ry,rz=scale;N=72;M=48;verts=[];colors=[];faces=[]
 def coord(a,b):
  t=sin(a);w=cos(a);k=1-pear*t+.025*sin(2*a);v=Vector((rx*w*cos(b)*k*(1+.012*sin(3*b+4*a)),ry*w*sin(b)*(1-.05*t),rz*t))
  if v.y<0:v.y-=.036*cos(a)**2*(1-min(1,abs(v.x/rx)))
  return v
 for i in range(M+1):
  a=-pi/2+pi*i/M
  for j in range(N+1):
   b=2*pi*j/N;v=coord(a,b);verts.append(tuple(Vector(origin)+v));colors.append(cm(*v))
 for i in range(M):
  for j in range(N):a=i*(N+1)+j;faces.append((a,a+1,a+N+2,a+N+1))
 o=mesh(name,verts,faces,coat,parent)
 vc=o.data.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
 for i,c in enumerate(colors):vc.data[i].color=(*c,1)
 groups={i:[] for i in range(len(haircolors))}
 for i in range(numhairs):
  a=math.asin(rng.uniform(-1,1));b=2*pi*rng.random();v=coord(a,b);normal=Vector((v.x/(rx*rx),v.y/(ry*ry),v.z/(rz*rz))).normalized();originp=Vector(origin)+v
  # Skip under eyelids and mouth geometries; shorter, finer plush on facial mask
  if name=='head sculpt' and v.y<-.32:
   if ((abs(v.x)-.405)/.223)**2+((v.z+.10)/.219)**2<1.04:continue
   if (v.x/.20)**2+((v.z+.41)/.115)**2<1:continue
  c=cm(*v);k=min(range(len(haircolors)),key=lambda j:sum((haircolors[j][d]-c[d])**2 for d in range(3))+.006*rng.random())
  lean=Vector((rng.uniform(-.35,.35),rng.uniform(-.26,.26),-.7));lean-=normal*lean.dot(normal);length=fur*rng.uniform(.68,1.45)*(0.71 if v.y<-.43 and name=='head sculpt' else 1);p0=originp-normal*.002;p1=originp+normal*length*.60+lean*length*.18;p2=originp+normal*length*.85+lean*length*.57;p3=originp+normal*length+lean*length*.88
  groups[k].append([p0,p1,p2,p3])
 fur_mesh(name+' fine fur',groups,.0021,hairmat,parent);return o
shape('body sculpt',character,(-.33,.16,.53),(.84,.65,.60),simplemap,29000,.038,.06,88)
shape('head sculpt',head,(0,0,0),(.92,.66,.80),headmap,46000,.034,.14,93)
def pawmap(x,y,z):return mix(base,creamcoat,.93*smo((.12-z)/.25)*smo((.12-y)/.30))
for i,(pnt,sc) in enumerate([((-.53,-.30,.18),(.22,.29,.19)),((.44,-.50,.22),(.24,.32,.23)),((-.60,.27,.15),(.22,.25,.18)),((.42,.37,.16),(.23,.24,.18))]):
 shape('soft paw '+str(i),character,pnt,sc,pawmap,3900,.022,.03,104+i)
# Eyes: a single gently convex optical surface with painted sclera, iris and pupil.
# This removes the stacked concentric button geometry from the first study.
eyeopt=mat('continuous glossy eye cornea','#17100c',.16,coat=.45)
nds=eyeopt.node_tree.nodes; at=nds.new('ShaderNodeVertexColor');at.layer_name='EyePigment'
eyeopt.node_tree.links.new(at.outputs['Color'],nds.get('Principled BSDF').inputs['Base Color'])
lidmat=mat('soft warm brown eyelid','#57402a',.78)
shine=mat('window glint','#fff6da',.18,emit=.22)
def face_y(x,z):
 t=z/.80;w=sqrt(max(.05,1-t*t));return -.66*w*sqrt(max(.035,1-(x/(.92*w*(1-.14*t)))**2))-.03
for sign in (-1,1):
 x=sign*.408;z=-.105;y=face_y(x,z);e=empty('left eye' if sign<0 else 'right eye',(x,y+.016,z),head);norm=Vector((x/.92**2,-.63/.66**2,z/.8**2)).normalized();e.rotation_euler=Vector((0,-1,0)).rotation_difference(norm).to_euler()
 ell('recessed soft eye rim',(0,.017,0),(.227,.073,.245),lidmat,e,seg=48,rings=32)
 N=144;M=64;verts=[];faces=[];colors=[]
 for i in range(M+1):
  r=.0001+(i/M)*.9999
  for j in range(N+1):
   a=2*pi*j/N
   xx=r*cos(a);zz=r*sin(a);yy=-.018-.118*sqrt(max(0,1-r*r))
   verts.append((.213*xx,yy,.225*zz))
   # Slight off-center iris gives a subtle pale outer crescent.
   ix=xx+sign*.105;iz=zz-.025;rr=sqrt(ix*ix+iz*iz);ang=math.atan2(iz,ix)
   pupilc=srgb('#130e0b');darkamber=srgb('#3c2010');honey=srgb('#a66a30');ivory=srgb('#ead4b5')
   streak=.5+.24*sin(ang*117+rr*9)+.16*sin(ang*63-rr*29)+.10*sin(ang*29+rr*43)
   iris=mix(darkamber,honey,max(0,min(1,streak*.67+.12*sin(rr*24))))
   c=mix(pupilc,iris,smo((rr-.54)/.075))
   c=mix(c,darkamber,smo((rr-.78)/.05)*.75)
   c=mix(c,ivory,smo((rr-.84)/.075))
   colors.append(c)
 for i in range(M):
  for j in range(N):
   k=i*(N+1)+j;faces.append((k,k+N+1,k+N+2,k+1))
 o=mesh('continuous amber eye surface',verts,faces,eyeopt,e)
 vc=o.data.color_attributes.new(name='EyePigment',type='FLOAT_COLOR',domain='POINT')
 for i,c in enumerate(colors):vc.data[i].color=(*c,1)
 ell('window soft large glint',(-.045,-.134,.064),(.023,.007,.018),shine,e,rot=(0,.32,0),seg=20,rings=12)
 ell('tiny catchlight',(.053,-.129,-.058),(.009,.004,.010),shine,e,seg=16,rings=10)
# tiny open smile, soft nose and fingers
ell('tiny nose',(0,face_y(0,-.285)-.016,-.285),(.042,.020,.030),dark,head,seg=28,rings=16)
ell('smile hollow',(0,face_y(0,-.405)-.020,-.405),(.092,.027,.046),mouth,head,rot=(0,-.06,0),seg=32,rings=16)
ell('tongue',(0,face_y(0,-.43)-.047,-.438),(.048,.011,.021),tongue,head,seg=26,rings=12)
path('smile contour',[(-.090,face_y(-.09,-.385)-.028,-.385),(-.050,face_y(-.05,-.417)-.028,-.417),(0,face_y(0,-.438)-.028,-.438),(.046,face_y(.046,-.414)-.028,-.414),(.10,face_y(.10,-.377)-.028,-.377)],.012,dark,head)
# leaf crown, large irregular veined leaves and curling green stem
top=empty('crown leaf sprout',(0,0,.70),head)
stempoints=[(0,0,.02),(.02,.015,.25),(-.04,.02,.43),(.015,.03,.62),(.20,.03,.73),(.32,.02,.65),(.30,.01,.51),(.19,-.015,.48)]
stemcurve=cat(stempoints,7);tube('curling seedling stem',stemcurve,[.074*(1-i/(len(stemcurve)*1.05))+.012 for i in range(len(stemcurve))],leafm[1],top,sides=14,irreg=.18)
for i,(end,w,b,normal) in enumerate([((-.78,-.17,-.09),.28,.19,(0,-.5,1)),((-.39,-.63,-.31),.29,.19,(0,-1,.4)),((.64,-.10,-.04),.22,.19,(0,-.55,1)),((.03,.30,-.04),.23,.11,(0,0,1))]):
 leaf('broad embossed leaf '+str(i),(0,0,.025),end,w,leafm[[1,0,1,0][i]],top,vein,b,normal,.05)
print('# ---- environment:',flush=True)
# ---- environment: a tree hollow, continuous window opening and forest at depth ----
room=empty('MISTWOOD handbuilt hollow')
# wooden floor planks, staggered narrow joints, beveled and asymmetrical
for j in range(16):
 y=-3.3+j*.44
 cuts=[-3.7,-1.7+R.uniform(-.60,.55),.45+R.uniform(-.6,.6),3.7] if j%2==0 else [-3.7,-.64+R.uniform(-.55,.55),1.46+R.uniform(-.4,.4),3.7]
 for k in range(3):
  a,b=cuts[k:k+2];block('aged irregular floor board',((a+b)/2,y,-.075),(b-a-.016,.424,.15),floor[R.randrange(4)],.025,(0,0,R.uniform(-.002,.002)),room)
# window opening defined by asymmetrically distorted outline in actual topology
cx=-1.05;cz=2.61;wy=1.94;N=104
def outline(a):
 r=1+.082*sin(3*a+.7)+.035*sin(5*a)
 return (cx+1.28*cos(a)*r+.09*sin(a),cz+1.48*sin(a)*r)
vs=[];fs=[]
for yy in (wy+.06,wy+.39):
 for outer in (False,True):
  for j in range(N):
   a=j*2*pi/N;x,z=outline(a)
   if outer:
    dx=x-cx;dz=z-cz;s=min((3.5-cx)/dx if dx>1e-8 else (-3.7-cx)/dx if dx<-1e-8 else 99,(6.6-cz)/dz if dz>1e-8 else (.04-cz)/dz if dz< -1e-8 else 99);x=cx+dx*s;z=cz+dz*s
   else: x+=(x-cx)*.04;z+=(z-cz)*.035
   vs.append((x,yy+.065*sin(a*4)+.034*sin(a*9),z))
for j in range(N):
 k=(j+1)%N;fs.extend([(j,k,N+k,N+j),(2*N+j,3*N+j,3*N+k,2*N+k),(j,2*N+j,2*N+k,k),(N+j,N+k,3*N+k,3*N+j)])
w=mesh('tree hollow rear wall cut around live aperture',vs,fs,bark,room)
def root_path(name,points,radii,m=bark,parent=room):
 pts=cat(points,12);rs=[radii[min(len(radii)-1,int(i/(len(pts)-1)*(len(radii)-1)))] for i in range(len(pts))]
 # smooth interpolation in ordered knots
 rs=[]
 for i in range(len(pts)):
  u=i/(len(pts)-1)*(len(radii)-1);j=int(u);t=u-j;rs.append(radii[j]*(1-t)+radii[min(j+1,len(radii)-1)]*t)
 return tube(name,pts,rs,m,parent,26,.24,1)
# oversized living wood roots form distinct vaulted silhouettes
root_path('left twisting living root', [(-3.02,1.42,.0),(-2.87,1.59,1.12),(-2.55,1.66,2.09),(-2.14,1.75,3.12),(-1.30,1.88,4.27),(-.65,2.02,4.73)],[.66,.47,.45,.43,.48,.35])
root_path('right window rooted mullion trunk',[(.22,1.73,.02),(.43,1.72,.88),(.53,1.68,1.73),(.72,1.73,2.79),(1.54,1.92,4.04),(2.21,1.98,4.67)],[.48,.36,.33,.32,.47,.46])
root_path('arched overhead timber root',[(-2.9,1.58,3.78),(-2.0,1.79,4.39),(-.98,1.81,4.45),(.19,1.78,4.08),(1.38,1.73,3.87),(3.10,1.87,4.61)],[.42,.37,.42,.33,.43,.48])
# overhead surface is fully enclosed; lived-in roots descend and intertwine.
root_path('vaulted living arch upper ceiling',[(-3.35,1.45,4.35),(-2.50,1.22,5.08),(-1.32,1.37,5.32),(-.16,1.50,5.08),(.90,1.50,4.76),(2.66,1.55,5.35)],[.56,.60,.55,.49,.43,.59])
root_path('narrow intertwined ceiling root',[(-2.91,1.20,4.73),(-1.89,1.0,4.77),(-.87,1.13,4.56),(.34,1.19,4.20),(1.22,1.23,4.42),(2.47,1.26,4.95)],[.23,.20,.18,.17,.22,.28],rootwood)
# irregular deep opening boundary follows silhouette, not perfect round ring
pts=[(outline(j*2*pi/N)[0],wy-.14+.03*sin(j*.2),outline(j*2*pi/N)[1]) for j in range(N+1)]
tube('weather worn irregular live window jamb',pts,[.145+.035*sin(i*.23)+.018*cos(i*.49) for i in range(N+1)],rootwood,room,18,.21,1)
root_path('arched branch vertical', [(-1.23,1.75,1.08),(-.99,1.73,2.04),(-1.01,1.74,2.87),(-.66,1.77,3.64),(-.32,1.83,4.0)],[.112,.10,.10,.085,.055],rootwood)
root_path('arched branch cross',[(-2.35,1.75,2.82),(-1.61,1.73,2.55),(-.80,1.72,2.44),(-.17,1.77,2.23),(.33,1.79,1.95)],[.108,.097,.097,.084,.085],rootwood)
root_path('thick wooden windowsill',[(-2.62,1.51,1.09),(-1.79,1.42,1.02),(-.87,1.43,1.04),(.13,1.56,1.15)],[.17,.20,.16,.12],rootwood)
print('# forest beyond:',flush=True)
# forest beyond: soft lit trunks, fern undergrowth, leaf clusters on branches, warm haze
exterior=empty('forest beyond actual window geometry')
block('woodland floor',(0,8.5,-.35),(24,17,.50),soil,.05,parent=exterior)
backdrop=mat('light gold mist distance','#b2bba0',.98,emit=.45)
block('forest distant light veil',(0,15,4),(24,.12,12),backdrop,0,parent=exterior)
farbarks=[noise_mat('distant trunk '+str(i),a,b,3,(4,4,.4),.96,.18,3,.04) for i,(a,b) in enumerate([('#817e60','#acaa83'),('#6d6c51','#a09f79'),('#526047','#949d76')])]
for i in range(22):
 x=R.uniform(-7,7);y=R.uniform(3.35,14.4);h=R.uniform(4.5,10);r=R.uniform(.12,.29)
 pts=cat([(x,y,-.1),(x+R.uniform(-.25,.25),y,h*.3),(x+R.uniform(-.3,.3),y+.08,h*.58),(x+R.uniform(-.72,.72),y+.30,h)],5)
 tube('slender forest trunk',pts,[r*(1-.68*k/(len(pts)-1)) for k in range(len(pts))],farbarks[i%3],exterior,12,.19)
 for k in range(3):
  z=h*(.36+.19*k);a=R.random()*2*pi;end=(x+R.uniform(.5,1.65)*cos(a),y+R.uniform(.5,1.5)*sin(a),z+1.1)
  tube('forest branch',[(x,y,z),(x+(end[0]-x)*.6,y+(end[1]-y)*.6,z+.55),end],[r*.54,r*.32,.025],farbarks[i%3],exterior,8,.13)
  # groups of many actual pointed leaf surfaces: economical but natural silhouette
  for m in range(9):
   loc=Vector(end)+Vector((R.uniform(-.55,.55),R.uniform(-.50,.50),R.uniform(-.3,.6)));v=loc+Vector((R.uniform(-.4,.4),R.uniform(-.3,.3),R.uniform(.10,.45)))
   leaf('distant foliage',loc,v,R.uniform(.12,.27),leafm[(i+m)%4],exterior,bend=.04,normal=(0,-.4,1),N=4,M=3)
def fern(loc,scale,seed,parent):
 rng=random.Random(seed);x,y,z=loc
 for j in range(6):
  a=j*pi/3+rng.uniform(-.24,.24);d=Vector((cos(a),sin(a),0));side=Vector((-sin(a),cos(a),0));start=Vector(loc);h=scale*rng.uniform(.60,1.00);l=scale*rng.uniform(.55,.95)
  pts=[start+d*(l*t)+Vector((0,0,h*sin(pi*t*.68))) for t in [i/10 for i in range(11)]]
  tube('fern central curled stalk',pts,[.012*scale*(1-k/12)+.003 for k in range(11)],ivystem,parent,6)
  for k in range(2,10):
   t=k/10;p=pts[k];w=scale*.20*sin(pi*t)**.7
   for s in (-1,1):leaf('fern lanceolate leaflet',p,p+side*s*w*1.85+d*w*.6+Vector((0,0,.025)),w*.28,leafm[(seed+k)%4],parent,bend=.022,normal=(0,0,1),N=5,M=3)
for j in range(10):fern((R.uniform(-3.1,2),R.uniform(2.6,6),-.04),R.uniform(.60,1.12),82+j,exterior)
print('# warm, detailed bed',flush=True)
# Matching reference: visible trunks and layered leaf masses directly through opening.
for i,(x,y,r) in enumerate([(-2.10,3.8,.22),(-1.32,4.2,.25),(-.46,3.8,.16),(-2.64,5.4,.24),(.22,5.1,.19),(-.72,6.1,.26),(-1.82,7.1,.24),(-3.1,7.5,.20)]):
 pts=cat([(x,y,-.15),(x+.10,y,1.9),(x-.08,y+.09,3.6),(x+.22,y+.18,6.1)],9)
 tube('window visible woodland trunk',pts,[r*(1-.38*j/(len(pts)-1)) for j in range(len(pts))],farbarks[i%3],exterior,18,.24)
 for j in range(14):
  angle=R.random()*2*pi;z=R.uniform(2.4,4.9);rad=R.uniform(.22,.61);p=Vector((x+rad*cos(angle),y+rad*sin(angle),z));end=p+Vector((R.uniform(-.27,.27),R.uniform(-.20,.20),R.uniform(.15,.42)))
  leaf('small backlit leaf cluster',p,end,R.uniform(.08,.18),leafm[(i+j)%4],exterior,bend=.05,normal=(0,-.3,1),N=5,M=4)
for i in range(10):
 x=-2.9+i*.35;y=2.85+R.uniform(0,1.4);fern((x,y,.18),R.uniform(1.05,1.65),145+i,exterior)
# warm, detailed bed at right; wooden sculpted branch frame and textiles
bed=empty('root bed with sewn textiles',(1.49,.77,0),room);bed.scale=(1.13,1.07,1.12)
# bed extends to right and toward foreground
for x in (-.68,.68):
 for y in (-.70,.70):root_path('bed leg root',[(x,y,.04),(x+.035,y,.30),(x,y,.63),(x-.04,y,.92)],[.14,.12,.14,.09],rootwood,bed)
for x in (-.68,.68):root_path('curved rustic side rails',[(x,-.76,.49),(x+.06,-.12,.54),(x,.72,.56)],[.15,.12,.16],rootwood,bed)
root_path('organic bed rear arch',[(-.74,.72,.61),(-.70,.77,1.25),(-.34,.77,1.70),(.03,.78,1.86),(.43,.75,1.66),(.77,.71,1.19)],[.12,.13,.11,.115,.11,.14],rootwood,bed)
for x in (-.39,.0,.35):root_path('root headboard staves',[(x,.74,.72),(x+.035,.76,1.21),(x+.10,.76,1.69-abs(x)*.35)],[.072,.061,.045],rootwood,bed)
block('soft upholstered mattress',(0,0,.70),(1.48,1.76,.34),linen,.17,parent=bed)
# fabric mesh across mattress, draping over front and left edge, patchwork colours
def quiltpoint(u,v):
 x=-.77+1.54*u;y=-1.02+1.91*v
 # front skirt dips with rounded turn and hanging gathers
 drop=.40*smo((.18-v)/.18)+.21*smo((.115-u)/.115)+.16*smo((u-.92)/.08)
 z=.96-drop+.025*sin(u*7*pi+v*2)*sin(v*pi)+.024*cos(u*21+v*4)+.017*sin(v*25+u*5)
 return (x,y,z)
verts=[];faces=[];NX=60;NY=64
for j in range(NY+1):
 for i in range(NX+1):verts.append(quiltpoint(i/NX,j/NY))
for j in range(NY):
 for i in range(NX):a=j*(NX+1)+i;faces.append((a,a+1,a+NX+2,a+NX+1))
q=mesh('hand sewn patchwork duvet',verts,faces,None,bed);palette=[cream,olivecloth,terracotta,linen,rose];[q.data.materials.append(m) for m in palette]
for f in q.data.polygons:
 u=(f.index%NX)//12;v=(f.index//NX)//12;f.material_index=[0,1,0,2,0,3,1,3,0,4][(u+v*3)%10]
s=q.modifiers.new('padded thickness','SOLIDIFY');s.thickness=.045;s=q.modifiers.new('soft folds','SUBSURF');s.levels=1;s.render_levels=1
for i in range(6):path('quilt stitched cotton seam',[Vector(quiltpoint(i/5,j/48))+Vector((0,0,.026)) for j in range(49)],.009,linen,bed,0)
for i in range(6):path('quilt stitched cotton seam',[Vector(quiltpoint(j/48,i/5))+Vector((0,0,.026)) for j in range(49)],.009,linen,bed,0)
# contrasting knitted throw draped diagonally over front part, looping wool strands
def throwpoint(u,v):
 x=-.69+.66*u+.20*v;y=-1.11+1.57*v;z=.998-.42*smo((.17-v)/.17)+.022*sin(u*21+v*5)+.021*sin(v*29+u*4);return Vector((x,y,z))
verts=[];faces=[]
for j in range(49):
 for i in range(25):verts.append(tuple(throwpoint(i/24,j/48)))
for j in range(48):
 for i in range(24):a=j*25+i;faces.append((a,a+1,a+26,a+25))
t=mesh('draped rust orange knitted blanket',verts,faces,terracotta,bed);s=t.modifiers.new('wool thickness','SOLIDIFY');s.thickness=.06
groups={0:[],1:[]}
for j in range(67):
 for i in range(24):
  u=(i+.5)/24;v=(j+.5)/67;pt=throwpoint(u,v)+Vector((0,0,.030));groups[(i+j)%2].append([pt+Vector((.014*cos(a),.019*sin(a),.012*(1+sin(a)))) for a in [k*2*pi/7 for k in range(8)]])
many_curves('hand knit wool loops',groups,.009,[yarnm[5],yarnm[6]],bed,1)
for i in range(27):
 p=throwpoint(i/26,0)+Vector((0,-.015,.006));path('cream fringe',[p,p+Vector((.006,-.025,-.035)),p+Vector((R.uniform(-.018,.018),-.045,-.095))],.011,yarnm[1],bed,2)
# pillows: custom bulged textile shells with embroidered floral motifs
def pillow(name,loc,size,m,rot,parent):
 ob=empty(name,loc,parent);ob.rotation_euler=rot;rx,ry,rz=[x/2 for x in size];verts=[];faces=[];N=30;M=20
 for side in (-1,1):
  for j in range(M+1):
   v=-1+2*j/M
   for i in range(N+1):
    u=-1+2*i/N;k=max(.075,(1-abs(u)**3)*(1-abs(v)**3));verts.append((rx*u,side*ry*(.23+.77*k**.5)+.015*cos(8*u)*cos(6*v),rz*v))
 for s in range(2):
  o=s*(N+1)*(M+1)
  for j in range(M):
   for i in range(N):a=o+j*(N+1)+i;faces.append((a,a+1,a+N+2,a+N+1) if s else (a+N+1,a+N+2,a+1,a))
 o=mesh(name+' tailored linen body',verts,faces,m,ob);q=o.modifiers.new('fabric edge smoothing','SUBSURF');q.levels=1;q.render_levels=1
 path('corded stitching',[(-rx,0,-rz),(rx,0,-rz),(rx,0,rz),(-rx,0,rz),(-rx,0,-rz)],.018,linen,ob,4)
 return ob
p=pillow('botanical pillow',(-.18,.40,1.30),(.90,.32,.60),cream,(-.22,.12,-.04),bed)
# embroidery sits on visible textile face
for k in range(3):
 a=(-.20+k*.17,-.177,-.16);b=(a[0]+.10,-.18,.18);path('embroidered stalk',[a,(a[0]+.04,-.18,.025),b],.009,leafm[0],p)
 for j in range(3):
  z=-.10+j*.10;x=a[0]+.03+j*.025
  ell('embroidered leaf',(x+(-1)**j*.055,-.184,z),(.066,.010,.030),leafm[(j+k)%3],p,rot=(0,.47*(-1)**j,0),seg=12,rings=8)
 ell('embroidered flower',(b[0],-.185,b[2]),(.051,.013,.043),terracotta,p,seg=16,rings=10)
pillow('soft muted terracotta cushion',(.43,.53,1.35),(.66,.36,.59),rose,(-.25,-.17,.10),bed)
daisy=empty('daisy shaped accent cushion',(.43,.13,1.19),bed)
for j in range(10):
 a=j*2*pi/10;ell('daisy pillow petal',(.19*cos(a),0,.19*sin(a)),(.14,.11,.092),cream,daisy,rot=(0,-a,0),seg=24,rings=16)
ell('daisy pillow button',(0,-.06,0),(.12,.092,.12),gold,daisy,seg=28,rings=16)
print('# patchwork hand tufted',flush=True)
# patchwork hand tufted oval rug, patterned organic flower shapes, not target rings
rx=1.86;ry=1.43;xc=-.06;yc=-.77
def rugcol(x,y):
 r=sqrt((x/rx)**2+(y/ry)**2);a=math.atan2(y/ry,x/rx)
 if r>.90:return 1 if int((a+pi)*29)%3 else 0
 if r>.78:return 3 if sin(a*10)>.1 else 0
 for X,Y,s in [(-.98,-.40,.38),(.91,.42,.37),(.94,-.69,.34),(-.93,.62,.34),(.02,.96,.29),(.01,-.96,.27)]:
  dx=x-X;dy=y-Y;rr=sqrt(dx*dx+dy*dy);aa=math.atan2(dy,dx)
  if rr<s*(.64+.27*cos(6*aa)):return 6 if rr<s*.25 else 5
 if sin(x*4.1+sin(y*4))+cos(y*4.9-x)>.43:return 3 if R.random()>.3 else 4
 return 0 if R.random()>.30 else 1
# irregular rug body / scalloped outline
vs=[(xc,yc,.041)];fs=[];N=144;NR=27
for j in range(1,NR+1):
 for i in range(N):
  a=i*2*pi/N;r=j/NR;k=1+.018*cos(36*a);vs.append((xc+rx*r*cos(a)*k,yc+ry*r*sin(a)*k,.043+.011*cos(9*a)*r**2))
for i in range(N):fs.append((0,1+i,1+(i+1)%N))
for j in range(NR-1):
 for i in range(N):a=1+j*N+i;b=1+j*N+(i+1)%N;fs.append((a,b,b+N,a+N))
rug=mesh('shaped crochet rug foundation',vs,fs,None,room);[rug.data.materials.append(m) for m in yarnm]
for p in rug.data.polygons:
 c=sum((Vector(vs[i]) for i in p.vertices),Vector())/len(p.vertices);p.material_index=rugcol(c.x-xc,c.y-yc)
s=rug.modifiers.new('woven backing','SOLIDIFY');s.thickness=.035
groups={i:[] for i in range(len(yarnm))}
for j in range(-40,41):
 for i in range(-53,54):
  x=i*.035+R.uniform(-.009,.009);y=j*.035+R.uniform(-.009,.009);rr=sqrt((x/rx)**2+(y/ry)**2)
  if rr>.992:continue
  z=.065+.009*cos(math.atan2(y,x)*10)*rr;angle=R.uniform(0,pi);d=Vector((cos(angle),sin(angle),0));pt=Vector((xc+x,yc+y,z));a=R.uniform(.019,.026)
  groups[rugcol(x,y)].append([pt+d*(a*cos(k*pi/6))+Vector((0,0,.023*sin(k*pi/6))) for k in range(7)])
many_curves('individual crochet pile loops',groups,.011,yarnm,room,1)
for j in range(88):
 a=j*2*pi/88;p=(xc+rx*cos(a),yc+ry*sin(a),.064);ell('scalloped crochet outer tuft',p,(.076,.071,.052),yarnm[1],room,seg=10,rings=7)
print('# ---- hand made props:',flush=True)
# ---- hand made props: flowers, vines, shelves, basket, cup and detailed furniture ----
def flower(loc,s=.1,parent=room,petal=petalm,normal=(0,-.8,.6)):
 ob=empty('individual five petal blossom',loc,parent);ob.rotation_euler=Vector((0,0,1)).rotation_difference(Vector(normal).normalized()).to_euler()
 for j in range(5):
  a=j*2*pi/5;ell('soft flower petal',(.065*s/.1*cos(a),.065*s/.1*sin(a),0),(.07*s/.1,.042*s/.1,.021*s/.1),petal,ob,rot=(0,.18,a),seg=16,rings=10)
 ell('golden pollen',(0,0,.014*s/.1),(.039*s/.1,.039*s/.1,.027*s/.1),gold,ob,seg=18,rings=12)
 return ob
def vine(name,points,parent=room,seed=12,flowers=False):
 rng=random.Random(seed);pts=cat(points,7);tube(name,pts,[.023*(1-i/(len(pts)*1.35))+.006 for i in range(len(pts))],ivystem,parent,8)
 for i in range(2,len(pts)-1,3):
  p=pts[i];si=(-1)**i;end=p+Vector((si*rng.uniform(.13,.25),rng.uniform(-.13,-.04),rng.uniform(-.20,-.06)));leaf('ivy heart shaped leaf',p,end,rng.uniform(.093,.145),leafm[rng.randrange(4)],parent,vein if i%2 else None,.055,(0,-1,.1),.09,N=9,M=6)
  if flowers and i%6==2:flower(tuple(p+Vector((.02,-.07,.03))),.095,parent)
# plants framing the window and overhead vines
vine('window acorn vine',[(-2.70,1.43,4.65),(-2.20,1.35,4.2),(-2.02,1.61,3.83),(-2.35,1.51,3.16),(-2.48,1.4,2.7)],seed=10,flowers=True)
vine('upper hanging wild greenery',[(-1.26,1.38,4.64),(-.70,1.40,4.5),(-.18,1.53,4.35),(.21,1.30,3.9)],seed=13)
vine('shelf trailing ivy',[(.91,1.66,3.56),(.81,1.42,3.15),(.93,1.37,2.79),(.62,1.39,2.15),(.55,1.40,1.75)],seed=33)
vine('sill trailing ivy',[(-1.53,1.20,1.10),(-1.52,1.02,.81),(-1.30,1.04,.55),(-1.15,1.11,.22)],seed=22)
vine('right ceiling fern vine',[(2.42,1.21,4.7),(1.95,1.52,4.35),(1.56,1.52,4.03),(1.36,1.43,3.8)],seed=45)
# Dense cascades of separate layered ivy leaves and wild blossoms frame the upper corners.
for i in range(27):
 rng=random.Random(310+i);x=-2.95+i*.20;z=4.47+.16*sin(i*.7)+rng.uniform(-.14,.20);y=1.06+rng.uniform(-.17,.04)
 p=Vector((x,y,z));end=p+Vector((rng.uniform(-.19,.21),-.06,-rng.uniform(.22,.38)))
 leaf('broad hanging golden ivy leaf',p,end,rng.uniform(.14,.20),leafm[i%4],room,vein if i%2 else None,.058,(0,-1,.1),.10,N=11,M=8)
 if i%5==1:flower(tuple(p+Vector((.025,-.09,-.028))),.094,room,normal=(.16,-.87,.45))
for i in range(7):
 z=3.47-i*.19;x=-2.84+.11*sin(i*.6)
 leaf('left trailing heart ivy',(x,1.32,z),(x+.14*(-1)**i,1.17,z-.25),.125,leafm[i%4],room,vein,.045,(0,-1,.15),.12,N=9,M=7)
# floral vase in the light on sill
vase=empty('ceramic pitcher on windowsill',(-2.05,1.30,1.20),room)
lathe('rounded ceramic jug',(0,0,0),[(.11,0),(.20,.045),(.24,.16),(.22,.35),(.13,.47),(.14,.57),(.173,.59)],clay,vase)
path('pitcher loop handle',[(-.11,0,.48),(-.30,0,.47),(-.36,0,.29),(-.30,0,.17),(-.20,0,.17)],.042,clay,vase)
for j in range(8):
 x=R.uniform(-.46,.46);y=R.uniform(-.15,.12);z=R.uniform(.89,1.22)
 root_path('vase flower branch',[(0,0,.45),(x*.4,y*.4,.65),(x,y,z)],[.018,.011,.006],ivystem,vase)
 flower((x,y,z),R.uniform(.068,.102),vase,normal=(R.uniform(-.45,.45),-.8,.6))
 if j%2:leaf('pitcher green leaf',(x*.4,y*.4,.66),(x*.6+.12,y,.79),.06,leafm[j%4],vase,bend=.025,normal=(0,-1,.4),N=8,M=5)
# lanterns like amber acorns, open seams and engraved leaf cap
def lantern(loc,s=1,parent=room):
 o=empty('acorn seed lantern',loc,parent);o.scale=(s,s,s)
 for i in range(5):
  z=.34+i*.11;ell('linked hanging iron ring',(0,0,z),(.048,.025,.071),bronze,o,rot=(0,0,(i%2)*pi/2),seg=16,rings=10)
 ell('glowing inner seed paper',(0,0,0),(.22,.22,.32),amber,o,seg=40,rings=28)
 for j in range(8):
  a=j*pi/4;pts=[]
  for i in range(13):
   t=i/12;zz=-.29+.59*t;rr=.23*(max(.01,1-(zz/.34)**2))**.52;pts.append((rr*cos(a),rr*sin(a),zz))
  path('bronze lantern curved ribs',pts,.012,bronze,o,0)
  for z0 in (-.17,-.05,.08,.19):
   a1=a+.37;rr=.226*(max(.04,1-(z0/.34)**2))**.5;z1=z0+.08;r1=.226*(max(.04,1-(z1/.34)**2))**.5;path('fine lantern leaf vein',[(rr*cos(a+.05),rr*sin(a+.05),z0),(r1*cos(a1),r1*sin(a1),z1)],.004,bronze,o,2)
  # pointed cap lobes in real geometry
  leaf('acorn cap petal',(0,0,.36),(.24*cos(a),.24*sin(a),.16),.116,amberdark,o,vein=None,bend=.05,normal=(cos(a),sin(a),.5),N=10,M=8)
 lathe('lantern bottom finial',(0,0,0),[(.055,-.42),(.09,-.36),(.15,-.31),(.16,-.28)],bronze,o)
 data=bpy.data.lights.new('soft lantern internal glow','POINT');data.energy=19*s;data.color=(1,.52,.19);data.shadow_soft_size=.24*s;L=bpy.data.objects.new(data.name,data);bpy.context.collection.objects.link(L);L.parent=o;L.location=(0,0,-.02)
lantern((-2.54,1.04,3.69),1.05);lantern((1.97,1.27,4.12),.86)
# shelf from real branching sapwood, old stitched books
root_path('thick organic floating shelf',[(.66,1.58,3.08),(1.31,1.55,3.09),(2.01,1.57,3.07),(2.84,1.59,3.13)],[.13,.14,.125,.11],rootwood)
leatherm=[noise_mat('old book leather '+str(i),a,b,4,(2,2,2),.77,.16,3,.023) for i,(a,b) in enumerate([('#57301d','#9d593c'),('#464d2b','#878651'),('#66402d','#af7250'),('#355046','#608a70')])]
pages=noise_mat('aged page blocks','#947650','#d7bb87',18,(1,1,8),.93,.12,2,.014)
def book(name,loc,s,mi,parent=room,rot=(0,0,0),standing=True):
 o=empty(name,loc,parent);o.rotation_euler=rot;w,d,h=s
 block('book page block',(0,0,0),(w*.81,d*.80,h*.91),pages,.025,parent=o)
 for x in (-w/2,w/2):block('bound cover',(x,0,0),(.035,d,h),leatherm[mi],.016,parent=o)
 block('rounded spine',(0,-d*.46,0),(w+.041,.06,h),leatherm[mi],.029,parent=o)
 for z in (-h*.37,h*.37):block('gilt spine band',(0,-d*.502,z),(w*.85,.012,.02),bronze,.002,parent=o)
 for z in (-.06,.04,.12):path('gold leaf book ornament',[(0,-d*.511,z-.04),(.034,-d*.517,z),(-.009,-d*.517,z+.037)],.006,bronze,o,2)
for i in range(4):book('shelf antique book '+str(i),(.92+i*.19,1.47,3.40+(.06 if i%2 else 0)),(.17,.30,.57+(i%3)*.10),i,rot=(0,.045*(-1)**i,R.uniform(-.03,.03)))
# botanical picture framed in weathered wood; physical botanical applique
picture=empty('pressed botanical picture',(2.18,1.69,3.45),room);picture.rotation_euler=(0,.06,.02)
block('paper backing',(0,0,0),(.48,.045,.57),linen,.015,parent=picture)
for x in (-.25,.25):block('frame side',(x,-.026,0),(.06,.069,.65),rootwood,.018,parent=picture)
for z in (-.31,.31):block('frame bar',(0,-.026,z),(.56,.07,.07),rootwood,.018,parent=picture)
path('pressed stem',[(0,-.035,-.23),(-.04,-.04,-.02),(.06,-.043,.18)],.011,ivystem,picture)
for i in range(5):
 x=.018+(-1)**i*.032;z=-.15+i*.073;leaf('pressed botanical side leaf',(x,-.042,z),(x+(-1)**i*.13,-.045,z+.095),.037,leafm[i%4],picture,bend=.003,normal=(0,-1,0),N=7,M=5)
# cloche / specimen dish and pine cone on shelf
glass=mat('hand blown glass','#f4e3b4',.09,trans=1)
cloche=empty('glass specimen jar',(1.79,1.47,3.22),room)
lathe('wood display pedestal',(0,0,0),[(.18,0),(.22,.025),(.22,.08),(.19,.10)],rootwood,cloche)
lathe('glass bell dome',(0,0,0),[(.171,.09),(.18,.13),(.18,.30),(.165,.40),(.11,.47),(.035,.49),(.003,.50)],glass,cloche)
for k in range(3):
 x=(k-1)*.07;path('tiny preserved botanical',[(0,0,.1),(x,0,.24),(x,.01,.37)],.009,ivystem,cloche,3);flower((x,0,.37),.040,cloche)
def pinecone(loc,s,parent):
 o=empty('pinecone',loc,parent)
 for j in range(7):
  for k in range(7):
   a=k*2*pi/7+j*.41;r=s*.22*(sin(pi*(j+1)/9)**.8)
   ell('pine cone overlapping shingle',(r*cos(a),r*sin(a),s*j*.081),(.15*s,.09*s,.11*s),amberdark,o,rot=(.3*sin(a),.25*cos(a),a),seg=12,rings=8)
pinecone((2.54,1.47,3.20),.62,room)
# shelf jar of acorns
jar=empty('preserved acorns jar',(2.91,1.48,3.25),room)
lathe('glass jar',(0,0,0),[(.13,0),(.17,.025),(.17,.33),(.14,.40),(.12,.41)],glass,jar)
for i in range(9):
 a=i*2.4;r=.07+.02*(i%2);ell('little acorn',(r*cos(a),r*sin(a),.055+i*.030),(.055,.055,.074),amberdark,jar,rot=(.25,.42,a),seg=16,rings=10)
lathe('cloth jar lid',(0,0,.39),[(.147,0),(.16,.02),(.16,.07),(.05,.085)],linen,jar)
# basket on left near floor: over-under winding ribs with rounded rim and yarn
basket=empty('woven wool basket',(-1.91,.16,0),room)
lathe('basket body',(0,0,0),[(.31,.05),(.39,.15),(.45,.44),(.45,.61)],browns[1],basket)
for j in range(18):
 z=.07+j*.030;r=.34+.102*smo(j/18);pts=[]
 for k in range(129):
  a=2*pi*k/128;rr=r+.020*cos(28*a+(j%2)*pi);pts.append((rr*cos(a),rr*sin(a),z+.009*sin(28*a+(j%2)*pi)))
 path('woven reed over under',pts,.025,browns[j%len(browns)],basket,0)
for j in range(28):
 a=j*2*pi/28;pts=[((.34+.1*smo(k/12)+.021*cos(k*pi))*cos(a),(.34+.1*smo(k/12)+.021*cos(k*pi))*sin(a),.06+k*.045) for k in range(13)];path('basket upright reed',pts,.019,browns[j%3],basket,0)
for z in (.62,.65):path('woven basket rolled rim',[(.46*cos(k*2*pi/96),.46*sin(k*2*pi/96),z) for k in range(97)],.047,browns[2],basket,0)
ell('green fleece ball',(-.18,.02,.62),(.26,.26,.23),olivecloth,basket,seg=36,rings=24)
ell('linen rolled fleece',(.17,.02,.63),(.24,.26,.21),cream,basket)
# small looping textile strands on yarn balls
groups={0:[],1:[]}
for j in range(360):
 a=R.random()*2*pi;z=R.uniform(-1,1);r=sqrt(1-z*z);v=Vector((r*cos(a),r*sin(a),z));p=Vector((-.18,.02,.62))+Vector((v.x*.26,v.y*.26,v.z*.23));t=v.cross(Vector((0,0,1))).normalized()
 if t.length==0:continue
 groups[0].append([p+t*(.034*cos(k*pi/5))+v*(.015*sin(k*pi/5)) for k in range(6)])
many_curves('real yarn stranding',groups,.010,[yarnm[3],yarnm[1]],basket,1)
# right foreground stump with real end grain, acorn-capped mug and leaf emblem
def stump(name,loc,r,h,parent=room):
 o=empty(name,loc,parent);tube('truncated bark stump',[(0,0,0),(.015,-.008,h*.38),(0,0,h)],[r*1.10,r,r*.95],bark,o,40,.16,1)
 ell('natural cut wood face',(0,0,h*.975),(r*.94,r*.94,.035),endgrain,o,seg=40,rings=12)
 for j in range(1,7):
  rr=r*j/8;path('cut concentric growth ring',[(rr*cos(k*2*pi/64)*(1+.025*sin(k*.5)),rr*sin(k*2*pi/64),h+.011) for k in range(65)],.004,rootwood,o,0)
 return o
st=stump('tea table stump',(1.39,-1.28,0),.40,.42)
cup=empty('acorn capped ceramic teacup',(0,0,.43),st)
lathe('glazed cream tea cup',(0,0,0),[(.13,0),(.18,.025),(.20,.17),(.195,.31),(.20,.37)],clay,cup)
path('ceramic cup handle',[(.17,0,.29),(.32,0,.31),(.35,0,.19),(.30,0,.095),(.17,0,.10)],.042,clay,cup)
ell('acorn lid',(0,0,.39),(.218,.218,.088),amberdark,cup,seg=36,rings=24)
for j in range(4):
 for k in range(12):
  a=k*2*pi/12+j*.23;r=.19*sin((j+1)*pi/9);ell('raised acorn shingle',(r*cos(a),r*sin(a),.425+.023*(4-j)),(.060,.049,.022),bronze if (j+k)%8==0 else amberdark,cup,rot=(0,.16,a),seg=12,rings=8)
path('lid curly acorn stem',[(0,0,.47),(.01,0,.54),(.065,.01,.59)],.024,amberdark,cup)
leaf('olive leaf cup emblem',(-.075,-.202,.09),(.07,-.202,.27),.052,leafm[0],cup,bend=.008,normal=(0,-1,0),N=7,M=5)
st2=stump('foreground books stump',(-1.88,-1.85,0),.47,.37)
# books stacked horizontally; original volumes rotated onto cover
for i in range(2):book('foreground books',(0,0,.43+i*.16),(.17,.64,.49),[2,3][i],st2,rot=(0,pi/2,.08*(-1)**i))
# scattered petals, curled autumnal leaf, moss and mushroom accents
fall=mat('ochre fallen leaf','#b67a31',.81);fallvein=mat('leaf ochre veins','#785222',.75)
leaf('small autumn gift near Brumin',(.35,-1.23,.10),(.82,-1.60,.12),.17,fall,room,fallvein,.088,(0,0,1),.15)
for j in range(15):
 x=R.uniform(-2.3,2.3);y=R.uniform(-2.75,.65)
 if abs(x)<.90 and -.95<y<-.3:continue
 ell('scattered pale fallen petal',(x,y,.073),(.070,.040,.016),petalblush if j%3 else petalm,room,rot=(.12,.1,R.random()*pi),seg=12,rings=8)
for j in range(25):
 x=R.choice([-1,1])*R.uniform(1.7,2.4);y=R.uniform(-2.2,1.55);ell('fuzzy moss edge',(x,y,.05),(.19,.13,.074),moss,room,seg=12,rings=8)
# foreground botanicals partially framing composition
for j in range(9):
 p=(-2.2+R.uniform(-.26,.14),-2.31+R.uniform(-.19,.17),.10);end=(p[0]+R.uniform(-.15,.25),p[1]+.045,p[2]+R.uniform(.25,.55));leaf('foreground forest foliage',p,end,.12,leafm[j%4],room,vein,bend=.065,normal=(0,-1,.3),N=8,M=5)
for j in range(3):flower((-2.14+j*.13,-2.36,.40+j*.055),.10,room,normal=(.1,-.8,.8))
print('# soft photographic lighting',flush=True)
# soft photographic lighting, actual forest backlight and warm lantern fill
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def area(n,p,target,power,size,color):
 d=bpy.data.lights.new(n,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color;o=bpy.data.objects.new(n,d);bpy.context.collection.objects.link(o);o.location=p;aim(o,target);return o
area('sunlit window broad bounce',(-2.2,3.3,4.1),(-.15,-.72,.75),2100,1.7,(1,.78,.48))
area('golden interior softbox',(-1.8,-3.6,4.0),(.1,-.6,.99),175,3.0,(1,.88,.72))
area('low warm opposite bounced fill',(3.2,-2.6,2.25),(.1,-.6,1),92,2.6,(1,.79,.62))
area('woodland ambient sky',(-1,7,7),(-1,3,0),1550,5.0,(1,.95,.80))
sun=bpy.data.lights.new('sun shafts through woodland','SUN');sun.energy=3.0;sun.angle=.14;sun.color=(1,.83,.62);o=bpy.data.objects.new('sun shafts',sun);bpy.context.collection.objects.link(o);o.rotation_euler=(.38,-.64,-.23)
# mist volume restricted to outdoors, never fogs the foreground character
vol=bpy.data.materials.new('warm air forest haze');vol.use_nodes=True;n=vol.node_tree.nodes;n.clear();p=n.new('ShaderNodeVolumePrincipled');p.inputs['Density'].default_value=.007;p.inputs['Color'].default_value=(.85,.78,.62,1);p.inputs['Anisotropy'].default_value=.35;o=n.new('ShaderNodeOutputMaterial');vol.node_tree.links.new(p.outputs['Volume'],o.inputs['Volume'])
block('forest atmospheric haze',(0,8.4,3.3),(16,11,7),vol,0,parent=exterior)
# camera is a genuine portrait render of the 3D scene
scene=bpy.context.scene
bpy.ops.object.camera_add(location=(.06,-6.45,2.45));camera=bpy.context.object;camera.name='reference composition hero lens';aim(camera,(.0,.05,1.64));camera.data.lens=48;camera.data.sensor_fit='HORIZONTAL';camera.data.dof.use_dof=True;focus=empty('focus on Brumin eyes',(.12,-1.26,.9));camera.data.dof.focus_object=focus;camera.data.dof.aperture_fstop=6.5;scene.camera=camera
scene.render.engine='CYCLES';scene.cycles.samples=96;scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_threshold=.018;scene.cycles.use_denoising=False;scene.cycles.max_bounces=7;scene.cycles.diffuse_bounces=3;scene.cycles.glossy_bounces=3;scene.cycles.transmission_bounces=5;scene.cycles.volume_bounces=1
scene.world.color=(.11,.12,.085);scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=.22
scene.render.resolution_x=900;scene.render.resolution_y=1125;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.filepath=str(OUT/'Brumin_Mistwood_V3B_3D.png')
scene.render.threads_mode='FIXED';scene.render.threads=8
# Named groups remain editable in native Blender source. Cycles-only fur is held for later mobile simplification.
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Brumin_Mistwood_V3B.blend'),compress=True)
print('PILOT saved; objects:',len(bpy.data.objects),flush=True)
bpy.ops.render.render(write_still=True)
