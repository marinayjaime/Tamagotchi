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

def creature(form,with_anim=True,tag='',layout=(0,0,0)):
 look=form['look'];fid=form['id'];stage=STAGES[form['tier']];prefix=tag or fid
 materials={}
 def M(n,color,rough=.38,em=0):
  if n not in materials:materials[n]=mat(prefix+'_'+n,color,rough,emission=em)
  return materials[n]
 base=rgb(look['base']); belly=rgb(look['belly']);accent=rgb(look['accent']);detail=rgb(look['detail'])
 skin=M('Skin',base,.43);soft=M('Soft',blend(base,belly,.4),.46);inner=M('Inner',blend(accent,belly,.36),.46)
 highlight=M('Marking',belly,.47);dark=M('Detail',detail,.42);color=M('Accent',accent,.38)
 iris=M('Iris',look['eye'],.17);pupil=M('Pupil','#151723',.12);light=M('Eye_glint','#FFFFFF',.18)
 blush=M('Blush',blend(base,rgb('#FF997D'),.56),.52)
 mouthmat=M('Mouth',blend(detail,rgb('#20151C'),.55),.55)
 glow=M('Glow',look.get('glow',look['accent']),.32, .20 if 'glow' in look else 0)
 s=look['scale'];root=empty(prefix+'_ROOT',layout);root.scale=(s,s,s)
 # body mass and proportions, distinct newborn/adult silhouette
 bodyH=.58*look['bodyHeight'];bodyW=.47*look['bodyWidth'];bodyD=.39*(look['bodyWidth']**.5)
 headW=.48*look['headSize'];headD=.42*look['headSize'];headH=.43*look['headSize']
 footH=.125 if stage>0 else .10
 bodyZ=footH+bodyH*.78
 # make foot base exactly on ground; shoulder+head overlap naturally
 hip=empty('body',(0,0,0),root)
 torso=lathe('torso',(0,0,bodyZ),bodyW,bodyD,bodyH,skin,hip,look['body'])
 surface_patch('belly_marking',hip,bodyW,bodyD,bodyH,(0,-.045),bodyW*.71,bodyH*.63,highlight,shape=look['body'],zcenter=bodyZ)
 headZ=bodyZ+bodyH*.77+headH*.55; head=empty('head',(0,0,headZ),hip)
 lathe('head_sculpt',(0,0,0),headW,headD,headH,skin,head,head=True)
 # gently bulging cheek volumes blend into silhouette
 for side in (-1,1):
  ell('cheek_volume', (side*headW*.60,-headD*.47,-headH*.27),(headW*.40,headD*.45,headH*.34),skin,head,20,12)
  x=side*headW*.47;z=-headH*.25;y=face_surface(x,z,headW,headD,headH)
  ell('blush',(x,y-.012,z),(.078*look['headSize'],.017,.041),blush,head,20,12,rotation=(0,0,side*.37))
 # eyes articulated independently; rounded glossy lens and two glints
 eye_nodes=[]
 for side in (-1,1):
  x=side*headW*.49;z=headH*(.065 if look['eyes']!='sleepy' else .035)
  y=face_surface(x,z,headW,headD,headH)-.012
  eye=empty('eye_L' if side<0 else 'eye_R',(x,y,z),head);eye.rotation_euler.z=side*.43
  es=look['eyeSize'];eh=.134*es*(1.06 if stage==0 else 1);ew=.113*es
  if look['eyes']=='almond':eh*=.84;ew*=1.08
  if look['eyes']=='sleepy':eh*=.77;ew*=1.06
  ell('eye_lens',(0,-.014,0),(ew,.073,eh),iris,eye)
  ell('pupil',(0,-.070,.006),(ew*.75,.025,eh*.76),pupil,eye,20,14)
  ell('glint_big',(-ew*.29,-.093,eh*.37),(ew*.28,.012,eh*.24),light,eye,16,10)
  ell('glint_small',(ew*.37,-.089,-eh*.36),(ew*.12,.008,eh*.11),light,eye,12,8)
  if look['eyes']=='sparkle':star('spark',(-ew*.35,-.091,-eh*.42),.023,light,eye,.004)
  # brow optional, small tapered expressive arc, parent head
  if stage>0 or 'browTufts' in look['extras']:
   bz=z+eh+.052;by=face_surface(x,bz,headW,headD,headH)-.018
   tube('brow',[(x-.065,by,bz-.01),(x-.025,by-.008,bz+.012),(x+.028,by-.007,bz+.008),(x+.062,by,bz-.012)],[.006,.014,.013,.005],dark,head,8)
  eye_nodes.append(eye)
 # nose and mouth on face
 noseZ=-headH*.25;ny=face_surface(0,noseZ,headW,headD,headH)-.016
 ell('nose',(0,ny,noseZ),(.042,.029,.026),dark,head,20,12)
 mouthZ=noseZ-.083;my=face_surface(0,mouthZ,headW,headD,headH)-.025
 mouth=empty('mouth',(0,my,mouthZ),head)
 tube('smile',[(-.079,0,.026),(-.046,-.008,-.019),(0,-.017,-.033),(.046,-.008,-.019),(.079,0,.026)],[.007,.014,.015,.014,.007],mouthmat,mouth,10)
 # separate articulated open mouth overlay, scales to zero except expressive clips
 opened=empty('mouth_open',(0,my-.012,mouthZ-.006),head);opened.scale=(.001,.001,.001)
 ell('mouth_cavity',(0,0,0),(.07,.025,.052),mouthmat,opened,20,14)
 ell('tongue',(0,-.022,-.025),(.041,.009,.021),inner,opened,16,10)
 # ear pivots, volumetric organic leaves/fins/crests/antennae, per form
 ears=[]
 for side in (-1,1):
  ear=empty('ear_L' if side<0 else 'ear_R',(side*headW*.58,.018,headH*.69),head);ears.append(ear)
  typ=look['ears'];h=.34*look['earSize'];w=.10+.025*stage
  if typ in ('leaf','leafLong','plume'):
   length=h*(1.18 if typ=='leafLong' else 1)
   leaf('primary_ear',ear,(0,0,0),(side*(.13+.045*stage),.02,length),w,.052,skin,bend=.035,vein=dark)
   leaf('inner_ear',ear,(side*.021,-.046,length*.12),(side*(.10+.035*stage),-.035,length*.86),w*.54,.014,soft,bend=-.016)
   if typ=='plume':
    leaf('ear_plume',ear,(side*.05,.03,.04),(side*.24,.06,h*.79),w*.8,.045,color,bend=.03)
    leaf('ear_tip',ear,(side*.03,.062,.025),(side*.12,.09,h*1.12),w*.52,.032,soft)
  elif typ=='tuft':
   for j in range(3):
    leaf('tuft_%d'%j,ear,(side*.035*j,0,0),(side*(.06+.075*j),.025*(j-1),h*(1.04-.16*j)),w*.75,.055,skin if j!=2 else soft,bend=.02)
  elif typ in ('finEar','crest'):
   if typ=='finEar':
    for j in range(4):
     end=(side*(.20+.075*j)*look['earSize'],.035,.16+.08*(3-j)*look['earSize'])
     leaf('fin_ray_%d'%j,ear,(0,0,0),end,w*.78,.031,color if j in (0,3) else soft,bend=.025,vein=dark if stage>1 else None)
   else:
    for j in range(3):
     leaf('crown_fin_%d'%j,ear,(side*.045*j,.025*j,0),(side*(.06+.09*j),.06+j*.028,h*(1.18-.19*j)),w*.86,.036,soft if j==1 else color,bend=.025)
  else:
   length=h*1.32
   if typ=='antennaCurl':
    pts=[(side*(.07*t+.10*sin(pi*t)),.018+.035*sin(pi*t),length*t) for t in [i/14 for i in range(15)]]
   else:pts=[(side*.13*t,.045*sin(pi*t),length*t) for t in [i/12 for i in range(13)]]
   tube('antenna',pts,[.048*(1-i/(len(pts)+5))+.007 for i in range(len(pts))],skin,ear,12)
   ell('antenna_glow',pts[-1],(.072,.062,.076),glow,ear,20,14)
   ell('antenna_highlight',(pts[-1][0]-.02,pts[-1][1]-.045,pts[-1][2]+.025),(.025,.013,.024),highlight,ear,12,8)
 # soft neck collar/mane volumes
 if 'mane' in look['extras'] or 'collar' in look['extras']:
  for k in range(9):
   a=2*pi*k/9
   c=(bodyW*.64*cos(a),bodyD*.68*sin(a),headZ-headH*.68-.025)
   ell('neck_ruff',c,(.14,.13,.115 if 'mane' in look['extras'] else .068),soft if 'mane' in look['extras'] else inner,hip,20,12,rotation=(0,.2*sin(a),a))
 if 'cheekFluff' in look['extras']:
  for side in (-1,1):
   for j in range(2):
    leaf('cheek_tuft',head,(side*headW*.66,-.13,-headH*.16-j*.07),(side*(headW*.99+.04),-.07,-headH*.14-j*.115),.067,.052,skin,bend=-.02)
 if 'whiskers' in look['extras']:
  for side in (-1,1):
   for j in range(2):
    tube('feelers',[(side*headW*.65,-headD*.49,-.1-j*.07),(side*headW*.93,-headD*.45,-.08-j*.1),(side*(headW+.14),-.13,-.04-j*.13)],[.018,.012,.003],color,head,10)
 # legs and shoulders with deliberately hidden joints
 arms=[];feet=[]
 for side in (-1,1):
  arm=empty('arm_L' if side<0 else 'arm_R',(side*bodyW*.80,0,bodyZ+bodyH*.28),hip);arms.append(arm)
  style=look['arms']
  if style=='paw':
   ell('upper_paw',(side*.075,-.014,-.15),(.137,.151,.239),skin,arm,24,16,rotation=(0,-side*.19,0))
   ell('paw_tip',(side*.106,-.05,-.29),(.128,.139,.106),soft,arm,20,12)
   for idx in [-1,0,1]:
    ell('paw_pad',(side*.105+.044*idx,-.169,-.272),(.029,.012,.026),inner,arm,12,8)
  elif style=='fin':
   leaf('arm_fin',arm,(0,0,.015),(side*.30,-.015,-.27),.15,.077,skin,bend=.038)
   leaf('fin_edge',arm,(side*.04,-.045,-.02),(side*.28,-.04,-.245),.087,.025,color,bend=-.025)
   for j in range(2):leaf('fin_lobe',arm,(side*.07,.04,-.06),(side*(.21+.05*j),.045,-.29+.05*j),.081,.04,soft)
  else:
   for j in range(4):
    leaf('wing_feather_%d'%j,arm,(0,.02,0),(side*(.30+.055*j),.06,-.25+.064*j),.12,.055,skin if j<2 else soft,bend=.035)
   leaf('wing_upper',arm,(0,-.025,0),(side*.37,-.026,-.07),.13,.052,color,bend=-.035)
  foot=empty('foot_L' if side<0 else 'foot_R',(side*bodyW*.48,-.02,.16),root);feet.append(foot)
  ell('heel',(0,.025,-.03),(.13,.135,.17),skin,foot,20,14)
  ell('sole',(side*.014,-.12,-.054),(.15,.239,.116),skin,foot,24,16)
  ell('toe_pad',(side*.015,-.235,-.075),(.095,.076,.054),soft,foot,20,12)
  for j in [-1,0,1]:
   ell('toe',(side*.012+.075*j,-.267,-.056),(.05,.074,.05),skin,foot,16,10)
 # tail root and morphology, visible in three-quarter and rear views
 tail=empty('tail',(0,bodyD*.82,bodyZ-.15),hip)
 typ=look['tail']
 if typ=='puff':
  tube('tail_stem',[(0,0,0),(0,.14,.01),(0,.26,.12)],[.1,.12,.105],skin,tail)
  for j,(x,y,z) in enumerate([(0,.34,.15),(.09,.36,.15),(-.09,.36,.15),(0,.38,.22),(0,.44,.12)]):
   ell('tail_puff',(x,y,z),(.126,.127,.123),soft if j>1 else skin,tail,18,12)
 elif typ=='leaf':
  tube('tail_stem',[(0,0,0),(.08,.14,.1),(.12,.25,.19)],[.105,.075,.025],skin,tail)
  leaf('tail_leaf',tail,(.11,.20,.14),(.29,.50,.48),.17,.071,color,bend=.06,vein=dark)
  leaf('tail_leaf_small',tail,(.11,.20,.14),(-.12,.48,.35),.11,.05,soft,bend=.04)
 elif typ=='fan':
  tube('tail_stem',[(0,0,0),(0,.18,.05),(0,.29,.12)],[.11,.09,.07],skin,tail)
  for k in range(-2,3):
   leaf('fan_ray',tail,(0,.22,.07),(k*.13,.43+.025*(2-abs(k)),.38-.05*abs(k)),.12,.048,color if abs(k)==2 else soft,bend=.045,vein=dark if stage>1 else None)
 elif typ=='ribbon':
  for k in (-1,1):
   pts=[(k*(.05+.14*t+.09*sin(pi*t)),.50*t,.07+.29*t+.12*sin(2*pi*t+k*.4)) for t in [i/15 for i in range(16)]]
   tube('ribbon_tail',pts,[.078*(1-i/16)+.012 for i in range(16)],color if k<0 else soft,tail)
   ell('ribbon_end',pts[-1],(.043,.043,.053),glow,tail,16,10)
 elif typ=='curl':
  pts=[(.22*sin(pi*1.55*t),.46*t,.34*t+.12*sin(pi*t)) for t in [i/20 for i in range(21)]]
  tube('curl_tail',pts,[.13*(1-i/22)+.014 for i in range(21)],skin,tail,14)
  ell('curl_tip',pts[-1],(.07,.074,.075),glow,tail,18,12)
 else:
  tube('comet_stem',[(0,0,0),(0,.16,.07),(.09,.28,.18),(.17,.39,.30)],[.10,.09,.064,.03],skin,tail)
  star('comet_star',(.17,.42,.33),.15,glow,tail,.045,.18)
  leaf('comet_trail',tail,(0,.14,.05),(-.18,.40,.21),.074,.042,color,bend=.03)
 if 'backFin' in look['extras']:
  for j in range(3):
   leaf('dorsal_fin',hip,(0,bodyD*.77,bodyZ+.08-j*.16),(0.06,bodyD+.15,bodyZ+.30-j*.21),.11,.046,color,bend=.03)
 # patterns attached to surface, relief kept subtle
 pattern=look['pattern']
 if pattern in ('freckles','spots'):
  for side in (-1,1):
   for j in range(3):
    x=side*bodyW*(.55+j*.085);z=.12-j*.13
    # position near side surface
    a=z/bodyH;w=sqrt(max(.02,1-a*a));pf=1-.12*a
    y=-bodyD*w*sqrt(max(.03,1-(x/(bodyW*w*pf))**2))
    ell('body_spot',(x,y-.011,bodyZ+z),(.034 if pattern=='freckles' else .055,.019,.032 if pattern=='freckles' else .051),color,hip,16,10,rotation=(0,0,side*.50))
 elif pattern in ('stripes','bands'):
  for side in (-1,1):
   for j in range(3):
    z=.20-j*.17
    p=[]
    for k in range(8):
     x=side*bodyW*(.65+.25*k/7);a=z/bodyH;w=sqrt(max(.02,1-a*a))
     y=-bodyD*w*sqrt(max(.025,1-(x/(bodyW*w*1.06))**2))
     p.append((x,y-.012,bodyZ+z+.025*sin(pi*k/7)))
    tube('side_band',p,[.013+.018*sin(pi*k/7) for k in range(8)],color,hip,8)
 elif pattern=='scales':
  for row in range(2):
   for j in range(3):
    sideX=(j-1)*.14;z=-.13+row*.16;y=-bodyD*sqrt(max(.02,1-(sideX/bodyW)**2-(z/bodyH)**2))-.013
    ell('pearl_scale',(sideX,y,bodyZ+z),(.044,.014,.026),soft,hip,16,10)
 if pattern=='stars' or 'chestStar' in look['extras']:
  star('chest_star',(0,-bodyD-.025,bodyZ+.07),.118 if 'chestStar' in look['extras'] else .078,glow,hip,.022)
 # Attachment socket names are stable, visible to runtime as empties.
 empty('socket_head',(0,0,headH*.93),head)
 empty('socket_face',(0,-headD-.05,0),head)
 empty('socket_neck',(0,-.11,headZ-headH*.76),hip)
 empty('socket_back',(0,bodyD+.025,bodyZ+.09),hip)
 empty('socket_hand_L',(0,-.06,-.25),arms[0]);empty('socket_hand_R',(0,-.06,-.25),arms[1])
 rig={'root':root,'body':hip,'head':head,'eyes':eye_nodes,'mouth':mouth,'opened':opened,'ears':ears,'arms':arms,'feet':feet,'tail':tail}
 if with_anim:rig["clips"]=animate(rig,form)
 return root,rig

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

def export_glb(path,animations=True):
 bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_apply=True,
  export_animations=animations,export_animation_mode='NLA_TRACKS',export_force_sampling=False,
  export_nla_strips=True,export_yup=True,export_cameras=False,export_lights=False,
  export_extras=True,export_texcoords=False,export_normals=True,export_materials='EXPORT',
  export_image_format='AUTO',export_optimize_animation_size=True,
  export_optimize_animation_keep_anim_armature=False,export_optimize_animation_keep_anim_object=False)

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

def setup_render(resx,resy,transparent=False,samples=20):
 sc=bpy.context.scene
 sc.render.engine='CYCLES';sc.cycles.samples=samples;sc.cycles.use_denoising=False
 sc.cycles.max_bounces=5;sc.cycles.diffuse_bounces=3;sc.cycles.glossy_bounces=3
 sc.render.resolution_x=resx;sc.render.resolution_y=resy;sc.render.resolution_percentage=100
 sc.render.film_transparent=transparent;sc.world.color=(.20,.20,.20)
 sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
 sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA' if transparent else 'RGB'
 sc.render.fps=30

def aim(o,pt):o.rotation_euler=(Vector(pt)-o.location).to_track_quat('-Z','Y').to_euler()
def camera(loc,at,ortho):
 bpy.ops.object.camera_add(location=loc);o=bpy.context.object;aim(o,at);o.data.type='ORTHO';o.data.ortho_scale=ortho;bpy.context.scene.camera=o;return o
def light(name,loc,at,energy,size,color):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;aim(o,at);o.data.energy=energy;o.data.shape='DISK';o.data.size=size;o.data.color=color
 return o
def cube(name,loc,scale,material,bevel=.12,parent=None):
 bpy.ops.mesh.primitive_cube_add(size=2);o=bpy.context.object;o.name=name;o.parent=parent;o.location=loc;o.scale=scale
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.data.materials.append(material)
 if bevel:
  mod=o.modifiers.new('Rounded corners','BEVEL');mod.width=bevel;mod.segments=3
  mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o
def text3d(name,body,loc,size,material,rotation=(0,0,0),align='CENTER'):
 d=bpy.data.curves.new(name,'FONT');d.body=body;d.size=size;d.align_x=align;d.extrude=.0005
 o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=rotation;o.data.materials.append(material);return o

def studio(ids,out,stage_sheet=False):
 clear();forms=[next(f for f in FORMS if f['id']==id) for id in ids]
 n=len(forms);cols=3 if n<=3 else 4;rows=math.ceil(n/cols);dx=2.24;dz=2.53
 plinths=[mat('Forest platform','#CEDBC2',.58),mat('Water platform','#D5E8ED',.58),mat('Sky platform','#E2D9EF',.58),mat('Rare platform','#F1D9CB',.58)]
 backdrop=mat('Warm studio','#EFE9DD',.82);ink=mat('Typography','#38483F',.64)
 # A single large vertical studio backdrop; cells are three-dimensional podiums
 # arranged on shelves, viewed almost head-on so faces and silhouettes are legible.
 cube('backdrop',(0,1.3,0),(cols*dx/2+3,.15,rows*dz/2+3),backdrop,.04)
 for i,f in enumerate(forms):
  x=(i%cols-(cols-1)/2)*dx;z=((rows-1)/2-i//cols)*dz-1.08
  p=plinths[{'brumal':0,'nacar':1,'lucero':2}.get(f['lineage'],3)]
  cube('plinth',(x,.05,z-.08),(1.00,.68,.085),p,.14)
  root,_=creature(f,False,tag=f['id'],layout=(x,-.10,z+.02))
  # Portrait sheets show each form at similar visual scale, while the actual
  # models preserve biological relative size.
  k=.86 if f['tier'] in ('adult','special') else 1.02 if f['tier']=='juvenile' else 1.09
  root.scale=(k,k,k);root.rotation_euler.z=-.13
  text3d('name',f['id'].upper(),(x,-.70,z-.12),.162,ink,rotation=(pi/2,0,0))
 center=(0,0,0);camera((0,-20,2.1),center,max(cols*dx+.35,(rows*dz+.14)*cols*dx/max(cols*dx,rows*dz)))
 rx=1600 if n>3 else 1500;ry=int(rx*(rows*dz+.45)/(cols*dx+.5))
 setup_render(rx,ry,samples=42)
 # Use muted ambient light and broad neutral softboxes rather than washing out the palette.
 bpy.context.scene.world.color=(.10,.10,.10)
 light('Large warm key',(-4.5,-6,5),center,1000,7,(1,.91,.81))
 light('Soft fill',(4,-4,1),center,410,6,(.79,.88,1))
 light('Soft rim',(1,.35,6.7),center,750,5,(1,.92,.79))
 for row in range(rows):
  z=((rows-1)/2-row)*dz
  light('Shelf fill '+str(row),(-.8,-4,z+1),(0,0,z),170,4,(1,.96,.90))
 bpy.context.scene.render.filepath=str(out);bpy.ops.render.render(write_still=True)

def main():
 ap=ArgumentParser();ap.add_argument('--all',action='store_true');ap.add_argument('--id');ap.add_argument('--preview');ap.add_argument('--sheet',action='store_true');ap.add_argument('--test',action='store_true')
 a=ap.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
 (ROOT/'models').mkdir(exist_ok=True);(ROOT/'previews').mkdir(exist_ok=True)
 if a.preview:
  ids=a.preview.split(',');studio(ids,ROOT/'previews'/'sample.png');return
 if a.sheet:
  for line in ['brumal','nacar','lucero','any']:
   ids=[f['id'] for f in FORMS if f['lineage']==line]
   studio(ids,ROOT/'previews'/f'{line}_family.png')
  return
 for f in FORMS:
  if a.id and f['id']!=a.id:continue
  if not a.all and not a.id:continue
  clear();bpy.context.scene.frame_start=1;bpy.context.scene.frame_end=151;bpy.context.scene.render.fps=30
  root,rig=creature(f,True);bpy.context.view_layer.update()
  out=ROOT/'models'/f"{f['id']}.glb";export_glb(out,False);append_clips(out,rig['clips'])
  print('NIDO_EXPORT',f['id'],out.stat().st_size,flush=True)
if __name__=='__main__':main()
