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
