"""NIDO original 3D art. Blender 4.3+, procedural meshes and animation clips.
Run from repository root: blender -b --python ArtDirection/src/build_creatures.py -- --all
"""
import bpy, math, json, os, sys, random, struct
from mathutils import Vector, Quaternion
from pathlib import Path
from math import sin, cos, pi, sqrt
from argparse import ArgumentParser

ROOT=Path(__file__).resolve().parents[1]
FORMS=json.loads((ROOT/'src/forms.json').read_text())['forms']
STAGES={'neonatal':0,'infantile':1,'juvenile':2,'adult':3,'special':4}
MOTION={
 'Idle':(4.0,12),'Walk':(1.0,12),'Run':(.64,12),'Happy':(1.9,14),
 'Sad':(3.2,12),'Sleep':(5.0,15),'Eat':(2.4,16),'Drink':(2.4,16),
 'Pet':(2.5,12),'Sick':(2.8,12),'Wave':(2.0,14),'Jump':(1.12,16),
 'Dance':(2.6,20),'Bathe':(2.8,16),'Curious':(2.8,14),'Evolve':(3.0,18),
 'Wake':(2.0,14),'Blink':(.48,8),'Reject':(1.4,12)
}
LOOP={'Idle','Walk','Run','Sleep','Eat','Drink','Sick','Dance','Bathe'}
RNG=random.Random(434)

def clear():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 for d in list(bpy.data.materials):
  if d.users==0: bpy.data.materials.remove(d)
 for a in list(bpy.data.actions):
  if a.users==0: bpy.data.actions.remove(a)

def lin(c):
 c=c/255; return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def rgb(h):
 h=h.lstrip('#');return tuple(lin(int(h[i:i+2],16)) for i in (0,2,4))
def blend(c1,c2,t):return tuple(a*(1-t)+b*t for a,b in zip(c1,c2))
def mat(name,c,rough=.39, metallic=0, emission=0):
 if isinstance(c,str): c=rgb(c)
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1)
 p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metallic
 p.inputs['Specular IOR Level'].default_value=.36
 p.inputs['Coat Weight'].default_value=.12 if rough<.5 else .03
 if emission:
  p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=emission
 return m

def empty(name,loc,parent=None):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.empty_display_size=.07
 o.parent=parent;o.location=loc;return o

def mesh(name,verts,faces,material,parent=None,loc=(0,0,0),sub=0):
 m=bpy.data.meshes.new(name);m.from_pydata(verts,[],faces);m.update()
 o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);o.parent=parent;o.location=loc
 if material:m.materials.append(material)
 for p in m.polygons:p.use_smooth=True
 if sub:
  mod=o.modifiers.new('Smooth sculpt','SUBSURF');mod.levels=sub;mod.render_levels=sub
 return o

def ell(name,loc,scale,material,parent=None,segments=24,rings=16,rotation=None):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,radius=1)
 o=bpy.context.object;o.name=name;o.parent=parent;o.location=loc;o.scale=scale
 if rotation:o.rotation_euler=rotation
 if material:o.data.materials.append(material)
 for p in o.data.polygons:p.use_smooth=True
 return o

def lathe(name,loc,rx,ry,rz,material,parent,shape='round',head=False):
 # A continuously varying silhouette (not intersecting geometric blocks).
 n=32; nr=24; v=[(0,0,-rz)]
 for i in range(1,nr):
  a=-pi/2+pi*i/nr; z=sin(a); w=cos(a)
  profile={'pear':1-.16*z,'drop':1-.22*z,'bean':1+.035*sin(2*a),'tall':1-.045*z}.get(shape,1-.045*z)
  if head: profile=1-.06*z+.065*cos(a)
  for j in range(n):
   b=2*pi*j/n; v.append((rx*w*profile*cos(b),ry*w*(1-.055*z)*sin(b),rz*z))
 top=len(v);v.append((0,0,rz));f=[]
 for j in range(n):f.append((0,1+(j+1)%n,1+j))
 for i in range(nr-2):
  for j in range(n):
   a=1+i*n+j;b=1+i*n+(j+1)%n;f.append((a,b,b+n,a+n))
 k=1+(nr-2)*n
 for j in range(n):f.append((k+j,k+(j+1)%n,top))
 return mesh(name,v,f,material,parent,loc)

def tube(name,points,radii,material,parent,segments=12): 
 # smoothly tapered, volumetric curved appendage, stable parallel frame
 vs=[]; n=len(points)
 for i,p in enumerate(points):
  p=Vector(p); tangent=Vector(points[min(i+1,n-1)])-Vector(points[max(i-1,0)])
  tangent.normalize(); ref=Vector((0,1,0))
  if abs(tangent.dot(ref))>.96:ref=Vector((1,0,0))
  u=tangent.cross(ref).normalized();v=tangent.cross(u).normalized()
  r=radii[i]
  for j in range(segments):
   k=2*pi*j/segments;vs.append(tuple(p+r*(cos(k)*u+sin(k)*v)))
 fs=[]
 for i in range(n-1):
  for j in range(segments):
   a=i*segments+j;b=i*segments+(j+1)%segments;fs.append((a,b,b+segments,a+segments))
 fs.append(tuple(reversed(range(segments))));fs.append(tuple(range((n-1)*segments,n*segments)))
 return mesh(name,vs,fs,material,parent,sub=1)

def leaf(name,parent,start,end,width,depth,material,bend=.0,vein=None):
 # Lens-shaped curved blade, rounded tip and central spine, independent volume.
 s=Vector(start);e=Vector(end);dv=e-s;ax=dv.normalized()
 u=Vector((0,-1,0)).cross(ax).normalized()
 if u.length<.05:u=Vector((1,0,0))
 v=ax.cross(u).normalized()
 n=18; sides=12;verts=[];mids=[]
 for i in range(n+1):
  t=i/n;p=s+dv*t+Vector((0,bend*sin(pi*t),0));mids.append(tuple(p))
  k=max(.018,sin(pi*t)**.62)
  for j in range(sides):
   a=2*pi*j/sides;verts.append(tuple(p+u*(width*k*cos(a))+v*(depth*k*sin(a))))
 faces=[]
 for i in range(n):
  for j in range(sides):
   a=i*sides+j;b=i*sides+(j+1)%sides;faces.append((a,b,b+sides,a+sides))
 faces += [tuple(reversed(range(sides))),tuple(range(n*sides,(n+1)*sides))]
 obj=mesh(name,verts,faces,material,parent)
 if vein:
  pts=[tuple(Vector(mids[i])+Vector((0,-depth*max(.01,sin(pi*i/n)**.62)-.008,0))) for i in range(2,n-1)]
  tube(name+'_vein',pts,[.009+.006*sin(pi*i/len(pts)) for i in range(len(pts))],vein,parent,8)
 return obj

def surface_patch(name,parent,rx,ry,rz,center,radx,radz,matl,offset=.018,shape='round',zcenter=0):
 # organic belly marking conforming to ellipsoidal torso front, with raised softly rounded edge
 vs=[];fs=[];n=40;layers=8
 cx,cz=center
 def p(x,z):
  a=max(-.99,min(.99,z/rz)); w=sqrt(max(.002,1-a*a))
  prof={'pear':1-.16*a,'drop':1-.22*a,'bean':1+.035*sin(2*math.asin(a)),'tall':1-.045*a}.get(shape,1-.045*a)
  y=-ry*w*(1-.055*a)*sqrt(max(.025,1-(x/(rx*w*prof))**2))
  return (x,y-offset,z+zcenter)
 vs.append(p(cx,cz))
 for i in range(1,layers+1):
  for j in range(n):
   a=2*pi*j/n;r=i/layers
   vs.append(p(cx+radx*r*cos(a),cz+radz*r*sin(a)))
 for j in range(n):fs.append((0,1+j,1+(j+1)%n))
 for i in range(layers-1):
  for j in range(n):
   a=1+i*n+j;b=1+i*n+(j+1)%n;fs.append((a,a+n,b+n,b))
 return mesh(name,vs,fs,matl,parent)

def star(name,loc,r,material,parent,depth=.038,angle=0):
 # rounded bevelled solid star, frontal plane XZ
 vs=[];f=[];n=10
 for y in [-depth,depth]:
  for i in range(n):
   a=pi/2+i*pi/5+angle;rr=r if i%2==0 else r*.48
   vs.append((rr*cos(a),y,rr*sin(a)))
 f.append(tuple(range(n)));f.append(tuple(reversed(range(n,2*n))))
 for i in range(n):f.append((i,(i+1)%n,(i+1)%n+n,i+n))
 o=mesh(name,vs,f,material,parent,loc)
 mod=o.modifiers.new('soft edges','BEVEL');mod.width=.027;mod.segments=3
 return o

def face_surface(x,z,rx,ry,rz):
 a=z/rz; w=sqrt(max(.01,1-a*a));prof=1-.06*a+.065*w
 return -ry*w*(1-.055*a)*sqrt(max(.02,1-(x/(rx*w*prof))**2))

def animate(rig,form):
 # Keyframed hierarchies (no rigid skeleton skin required). Every clip uses a
 # consistent set of named transform nodes; original transforms reset between clips.
 root=rig['root'];hip=rig['body'];head=rig['head'];ears=rig['ears'];arms=rig['arms'];feet=rig['feet'];eyes=rig['eyes'];tail=rig['tail'];mouth=rig['mouth'];opened=rig['opened']
 nodes=[root,hip,head,*ears,*arms,*feet,*eyes,tail,mouth,opened]
 rest={o:(o.location.copy(),o.rotation_euler.copy(),o.scale.copy()) for o in nodes}
 stage=STAGES[form['tier']];flap=form['look']['arms']=='wing';fins=form['look']['arms']=='fin'
 clips={}
 for name,(seconds,samples) in MOTION.items():
  F=round(seconds*30);clip={"times":[],"nodes":{o.name:{"translation":[],"rotation":[],"scale":[]} for o in nodes}}
  for i in range(samples+1):
   t=i/samples; frame=1+round(F*t);phase=2*pi*t;wave=sin(phase);env=sin(pi*t)**2
   for o,(l,r,s) in rest.items():o.location=l;o.rotation_euler=r;o.scale=s
   def breathe(amp=.025):
    hip.scale.x*=1+amp*wave;hip.scale.y*=1+amp*wave;hip.scale.z*=1-amp*.55*wave
   # Secondary action: anticipation, counterbalance, delayed fins/ears/tail
   for j,o in enumerate(ears):o.rotation_euler.y+=(1 if j==0 else -1)*.045*sin(phase-.27)
   tail.rotation_euler.z+=.13*sin(phase-.6)
   head.rotation_euler.z+=.035*sin(phase+.3)
   breathe(.018)
   blink=1
   if name=='Idle':
    head.rotation_euler.y+=.045*sin(2*pi*t)
    hip.location.z+=.009*(1-cos(phase))
    blink=1-.92*max(0,1-abs(t-.57)/.075)**2
   elif name in ('Walk','Run'):
    fast=name=='Run';a=.55 if fast else .34
    hip.location.z+=.06*(1-cos(2*phase))*(1.35 if fast else 1)
    hip.rotation_euler.x+=.10 if fast else .04;hip.rotation_euler.y+=.035*wave
    head.rotation_euler.x-=.07 if fast else .03
    for j,o in enumerate(feet):
     w=sin(phase+j*pi);lift=max(0,cos(phase+j*pi))
     o.location.y+=a*.40*w;o.location.z+=lift*(.17 if fast else .105)
     o.rotation_euler.x+=a*w
    for j,o in enumerate(arms):o.rotation_euler.x+=-.44*sin(phase+j*pi)*(1.2 if fast else 1)
    if flap or fins:
     for j,o in enumerate(arms):o.rotation_euler.y+=(1 if j==0 else -1)*(.13+.11*wave)
   elif name=='Happy':
    hip.location.z+=.16*env*(.5+.5*cos(phase*2));head.rotation_euler.y+=.16*wave*env
    for j,o in enumerate(arms):o.rotation_euler.y+=(1 if j==0 else -1)*.95*env
    for j,o in enumerate(feet):o.location.z+=hip.location.z*.75
    opened.scale=(env,env,env);mouth.scale*=1-.999*env;blink=1-.72*env
   elif name=='Sad':
    head.rotation_euler.x+=.22*env;hip.scale.z*=1-.065*env
    for j,o in enumerate(ears):o.rotation_euler.y+=(-1 if j==0 else 1)*.34*env
    blink=1-.55*env;mouth.rotation_euler.y=pi*env
   elif name=='Sleep':
    hip.scale.z*=.86;hip.location.z-=.075;head.rotation_euler.x+=.13;head.rotation_euler.y+=.10
    blink=.045;mouth.scale.x*=.8
    for j,o in enumerate(arms):o.rotation_euler.x+=.22
    tail.rotation_euler.y+=.10*wave;breathe(.035)
   elif name in ('Eat','Drink'):
    # head inclines toward bowl and paws lift toward muzzle; jaw opens rhythmically
    depth=.24 if name=='Eat' else .38
    head.rotation_euler.x+=depth*env
    for j,o in enumerate(arms):
     o.rotation_euler.x-=.95*env if name=='Eat' else .40*env
     o.rotation_euler.y+=(-1 if j==0 else 1)*.20*env
    chewing=env*(.20+.80*abs(sin(phase*3)))
    opened.scale=(chewing,chewing,chewing*.70);mouth.scale*=1-.90*chewing;blink=1-.38*env
   elif name=='Pet':
    head.rotation_euler.y+=.18*env;head.rotation_euler.x-=.08*env
    blink=1-.94*env;tail.rotation_euler.z+=.40*sin(phase*2)*env
    for j,o in enumerate(ears):o.rotation_euler.y+=(1 if j==0 else -1)*.13*env
   elif name=='Sick':
    head.rotation_euler.x+=.16;head.rotation_euler.y+=.035*sin(phase*3);blink=.56
    hip.scale.z*=.93;hip.rotation_euler.y+=.025*sin(phase*4)
   elif name=='Wave':
    arms[1].rotation_euler.y-=1.95*env;arms[1].rotation_euler.x+=.36*env*sin(phase*4);head.rotation_euler.y-=.13*env
    opened.scale=(.65*env,.65*env,.55*env);blink=1-.22*env
   elif name=='Jump':
    # explicit crouch, flight parabola, absorbing landing
    if t<.18: crouch=.15*sin(pi*t/.18);hip.scale.z*=1-crouch;hip.location.z-=crouch*.4
    elif t<.83:
     u=(t-.18)/.65;root.location.z+=.47*4*u*(1-u)
     hip.scale.z*=1+.04*sin(pi*u)
     for j,o in enumerate(arms):o.rotation_euler.y+=(1 if j==0 else -1)*.7*sin(pi*u)
     for o in feet:o.rotation_euler.x+=.16*sin(pi*u)
    else:hip.scale.z*=1-.12*sin(pi*(t-.83)/.17)
   elif name=='Dance':
    hip.rotation_euler.y+=.14*wave;hip.rotation_euler.z+=.22*sin(phase*2);hip.location.z+=.10*abs(sin(phase*2));head.rotation_euler.y-=.12*wave
    for j,o in enumerate(arms):o.rotation_euler.y+=(1 if j==0 else -1)*(.70+.42*sin(phase*2+j*pi))
    for j,o in enumerate(feet):o.location.z+=.16*max(0,sin(phase*2+j*pi))
   elif name=='Bathe':
    head.rotation_euler.x+=.08;blink=.72+.25*cos(phase)
    for j,o in enumerate(arms):o.rotation_euler.x-=.88+.40*sin(phase*2+j*pi);o.rotation_euler.y+=(-1 if j==0 else 1)*.26
    hip.rotation_euler.z+=.06*wave
   elif name=='Curious':
    head.rotation_euler.y+=.25*env;head.rotation_euler.z+=.19*sin(phase)*env;head.rotation_euler.x-=.09*env
    for j,o in enumerate(ears):o.rotation_euler.y+=(-1 if j==0 else 1)*.14*env
   elif name=='Evolve':
    root.rotation_euler.z+=2*pi*t;root.location.z+=.30*env;hip.scale*=1+.075*env
    for j,o in enumerate(arms):o.rotation_euler.y+=(1 if j==0 else -1)*.85*env
    blink=1-.84*env
   elif name=='Wake':
    blink=.06+.94*t;head.rotation_euler.x+=.15*(1-t)-.13*env
    for j,o in enumerate(arms):o.rotation_euler.y+=(1 if j==0 else -1)*1.0*env
    opened.scale=(env,env,env)
   elif name=='Blink':blink=1-.96*env
   elif name=='Reject':
    head.rotation_euler.z+=.38*sin(phase*2)*env;head.rotation_euler.x-=.08*env
    blink=1-.55*env
   for o in eyes:o.scale.z*=max(.04,blink)
   clip['times'].append((frame-1)/30)
   for o in nodes:
    q=o.rotation_euler.to_quaternion();l=o.location;s=o.scale
    rec=clip['nodes'][o.name]
    rec['translation'].append((l.x,l.z,-l.y))
    rec['rotation'].append((q.x,q.z,-q.y,q.w))
    rec['scale'].append((s.x,s.z,s.y))
  for o,(l,r,s) in rest.items():o.location=l;o.rotation_euler=r;o.scale=s
  clips[name]=clip
 return clips

def read_glb(path):
 raw=path.read_bytes(); magic,ver,total=struct.unpack_from('<4sII',raw)
 assert magic==b'glTF' and ver==2 and total==len(raw)
 n,typ=struct.unpack_from('<II',raw,12);doc=json.loads(raw[20:20+n])
 off=20+n
 if off<len(raw):
  b,typ=struct.unpack_from('<II',raw,off); buf=bytearray(raw[off+8:off+8+b])
 else:buf=bytearray()
 return doc,buf
def write_glb(path,doc,buf):
 while len(buf)%4:buf.append(0)
 doc['buffers'][0]['byteLength']=len(buf)
 j=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode()
 j+=b' '*((-len(j))%4)
 total=12+8+len(j)+8+len(buf)
 path.write_bytes(struct.pack('<4sII',b'glTF',2,total)+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+buf)
def append_clips(path,clips):
 doc,buf=read_glb(path)
 names={n.get('name'):i for i,n in enumerate(doc['nodes'])}
 def add_access(values,width):
  while len(buf)%4:buf.append(0)
  offset=len(buf)
  if width==1:flat=values
  else:flat=[c for v in values for c in v]
  packed=struct.pack('<'+'f'*len(flat),*flat);buf.extend(packed)
  view=len(doc['bufferViews']);doc['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':len(packed)})
  a={'bufferView':view,'componentType':5126,'count':len(values),'type':'SCALAR' if width==1 else 'VEC'+str(width)}
  if width==1:a.update(min=[min(values)],max=[max(values)])
  idx=len(doc['accessors']);doc['accessors'].append(a);return idx
 ans=[]
 for name,clip in clips.items():
  samplers=[];channels=[];times=add_access(clip['times'],1)
  for node,tracks in clip['nodes'].items():
   assert node in names,node
   for pathkey,vals in tracks.items():
    # Keep channels which move or intentionally override the static transform.
    default=doc['nodes'][names[node]].get(pathkey,{'translation':[0,0,0],'rotation':[0,0,0,1],'scale':[1,1,1]}[pathkey])
    changed=any(any(abs(x-y)>1e-5 for x,y in zip(v,default)) for v in vals)
    if not changed:continue
    if pathkey=='rotation':
     fix=[]
     for v in vals:
      if fix and sum(a*b for a,b in zip(v,fix[-1]))<0:v=tuple(-x for x in v)
      fix.append(v)
     vals=fix
    acc=add_access(vals,len(vals[0]));k=len(samplers)
    samplers.append({'input':times,'output':acc,'interpolation':'LINEAR'})
    channels.append({'sampler':k,'target':{'node':names[node],'path':pathkey}})
  if channels:ans.append({'name':name,'samplers':samplers,'channels':channels})
 doc['animations']=ans;write_glb(path,doc,buf)
 return len(ans)

def cube(name,loc,scale,material,bevel=.12,parent=None):
 bpy.ops.mesh.primitive_cube_add(size=2);o=bpy.context.object;o.name=name;o.parent=parent;o.location=loc;o.scale=scale
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.data.materials.append(material)
 if bevel:
  mod=o.modifiers.new('Rounded corners','BEVEL');mod.width=bevel;mod.segments=3
  mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o
