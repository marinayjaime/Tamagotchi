"""Production art for NIDO Cozy V2. Original sculpted meshes, packed PBR maps,
articulated animation and scene geometry. Run from repository root with Blender."""
import sys, math, random, json, os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from meshkit import *
from surface import material
from mathutils import Vector
from math import sin,cos,pi,sqrt
import bpy
ROOT=Path(__file__).resolve().parents[1]
F=json.loads((ROOT/'src/forms.json').read_text())['forms']
STAGES={'neonatal':0,'infantile':1,'juvenile':2,'adult':3,'special':4}

def clean():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 for m in list(bpy.data.meshes):
  if not m.users:bpy.data.meshes.remove(m)
 for m in list(bpy.data.materials):
  if not m.users:bpy.data.materials.remove(m)

def uv(o,kind='box',tile=1):
 if o.type!='MESH':return o
 me=o.data; layer=me.uv_layers.active or me.uv_layers.new(name='SurfaceUV')
 if kind=='sphere':
  for p in me.polygons:
   us=[]
   for li in p.loop_indices:
    v=me.vertices[me.loops[li].vertex_index].co; a=math.atan2(v.y,v.x)/(2*pi)+.5
    b=math.atan2(v.z,max(1e-6,math.hypot(v.x,v.y)))/pi+.5;us.append((a,b))
   seam=max(a for a,b in us)-min(a for a,b in us)>.5
   for li,(a,b) in zip(p.loop_indices,us):layer.data[li].uv=((a+(1 if seam and a<.5 else 0))*tile,b*tile)
 else:
  for p in me.polygons:
   k=max(range(3),key=lambda j:abs(p.normal[j]));a,b=[j for j in range(3) if j!=k]
   for li in p.loop_indices:
    v=me.vertices[me.loops[li].vertex_index].co;layer.data[li].uv=(v[a]*tile,v[b]*tile)
 return o

def solid(name,loc,scale,m,parent=None,n=20,r=12,rot=None):
 o=ell(name,loc,scale,m,parent,segments=n,rings=r,rotation=rot)
 if o.data.uv_layers.active:
  for d in o.data.uv_layers.active.data:d.uv*=2
 return o

def curve(name,pts,rs,m,parent,segs=9):
 return uv(tube(name,pts,rs,m,parent,segs),'box',2)

def blade(name,parent,start,end,width,depth,m,vein=None,bend=0):
 # leaf's actual length/width/volume changes independently per form, centerline geometry.
 o=leaf(name,parent,start,end,width,depth,m,bend=bend,vein=None)
 uv(o,'box',3)
 if vein:
  s=Vector(start);e=Vector(end);vs=[]
  for i in range(10):
   t=.10+.82*i/9;v=s.lerp(e,t);v.y-=depth*.65+bend*sin(pi*t);vs.append(tuple(v))
  curve(name+'_vein',vs,[.009*(1-i/12)+.003 for i in range(10)],vein,parent,6)
 return o

def mesh_uv(name,verts,faces,m,parent,uvs=None,color=None):
 o=mesh(name,verts,faces,m,parent)
 if uvs:
  layer=o.data.uv_layers.new(name='SurfaceUV')
  for p in o.data.polygons:
   us=[uvs[o.data.loops[li].vertex_index] for li in p.loop_indices]
   seam=max(a for a,b in us)-min(a for a,b in us)>.5
   for li,(a,b) in zip(p.loop_indices,us):layer.data[li].uv=((a+(1 if seam and a<.5 else 0))*3,b*3)
 else:uv(o,'box',2)
 if color:
  c=o.data.color_attributes.new(name='CoatColor',type='FLOAT_COLOR',domain='POINT')
  for i,v in enumerate(color):c.data[i].color=(*v,1)
 return o

def smooth(a,b,t):t=max(0,min(1,t));return a+(b-a)*t*t*(3-2*t)
def smooth01(t):return smooth(0,1,t)
def scl(x,a,b):return max(a,min(b,x))
def sculpt(fid,look,stage,head,matl,lineage):
 # Continuous low seed/bean/drop body, not two stacked spheres. Facial markings are
 # integrated into the sculpt with a feathered vertex color gradient.
 br=lineage=='brumal';na=lineage=='nacar'
 width=.69*look['bodyWidth'];height=.67*look['bodyHeight']+.09*stage;depth=.54*sqrt(look['bodyWidth'])
 if fid=='brumin':width=.79;height=.60;depth=.62
 if look['body']=='tall':width*=.86;height*=1.17
 if look['body']=='drop':width*=.92;height*=1.10
 if look['body']=='bean':depth*=1.12;width*=1.04;height*=.84
 if stage==0:height*=.91
 z0=height+.12
 base=rgb(look['base']);belly=rgb(look['belly']);accent=rgb(look['accent']);detail=rgb(look['detail'])
 if fid=='brumin':base=rgb('#7C9250');belly=rgb('#E8D8AC');accent=rgb('#738F3A');detail=rgb('#586E37')
 if br:base=blend(base,detail,.15)
 N=64;R=40;verts=[];faces=[];colors=[];uvs=[]
 def coords(a,b):
  t=sin(a);p=cos(a)
  profile=1-.12*t+.055*sin(pi*t) if look['body']!='drop' else 1-.27*t
  wob=1+.013*sin(5*b+2*a)+.008*cos(11*b+3*a)
  x=width*p*cos(b)*profile*wob;y=depth*p*sin(b)*(1-.04*t)*wob
  z=z0+height*t
  if y<0:y-=.046*max(0,1-((x/width)*1.5)**2)*cos(a)**2
  return x,y,z
 def col(x,y,z,a,b):
  zt=(z-z0)/height;f=max(0,-sin(b));xn=x/width
  face=(xn/.81)**2+((zt+.14)/.86)**2
  mask=smooth01((1.22-face)*1.95)*smooth01((f-.25)*2.8)
  c=blend(base,belly,.91*mask)
  cheek=max(0,1-((abs(xn)-.50)/.29)**2-((zt+.34)/.24)**2)*smooth01((f-.38)*2)
  c=blend(c,rgb('#E49B76'),cheek*.76)
  forehead=max(0,1-((abs(xn)-.13)/.055)**2-((zt-.48)/.12)**2)*f
  if br:c=blend(c,belly,.77*forehead)
  # subtle gradient & distinct organic markings
  if look['pattern'] in ('spots','freckles','scales'):
   wave=max(0,sin(b*9+zt*6)*sin(zt*15+b*2)-.58)*2.0
   c=blend(c,accent,wave*(1-mask)*.5)
  elif look['pattern'] in ('stripes','bands'):
   c=blend(c,accent,.37*smooth01((sin(zt*15+b*2)-.42)*2)*(1-mask))
  n=1+.047*sin(19*b+4*a)*sin(31*a-6*b)+.028*cos(21*a+29*b)
  return tuple(scl(v*n,0,1) for v in c)
 for i in range(R+1):
  a=-pi/2+pi*i/R
  for j in range(N+1):
   b=2*pi*j/N
   x,y,z=coords(a,b);verts.append((x,y,z));colors.append(col(x,y,z,a,b));uvs.append((j/N,i/R))
 for i in range(R):
  for j in range(N):
   a=i*(N+1)+j;faces.append((a,a+1,a+N+2,a+N+1))
 obj=mesh_uv('continuous_seed_sculpt',verts,faces,matl,head,uvs,colors)
 # front surface approximation: actual parametric profile used for face.
 def surface(x,z):
  a=math.asin(scl((z-z0)/height,-.98,.98));p=cos(a);pr=1-.12*sin(a)+.055*sin(pi*sin(a)) if look['body']!='drop' else 1-.27*sin(a)
  b=-math.acos(scl(x/(width*p*pr),-.99,.99));return coords(a,b)[1]
 return width,depth,height,z0,surface,base,belly,accent,detail

def model(form):
 fid=form['id'];look=form['look'];stage=STAGES[form['tier']];lineage=form['lineage'];br=lineage=='brumal';na=lineage=='nacar'
 M={}
 def m(n,c,rough=.7,kind=None,emit=0,vertex=False,base_map=True):
  if n not in M:M[n]=material(fid+'_'+n,c,rough,kind,emit=emit,vertex=vertex,base_map=base_map)
  return M[n]
 root=empty(fid+'_ROOT',(0,0,0));s=look['scale'];root.scale=(s,s,s)
 hip=empty('body',(0,0,0),root);head=empty('head',(0,0,0),hip)
 coat=m('CoatComposite','#FFFFFF',.90 if br else .66,'fur' if br or not na else 'shell',vertex=True)
 w,d,h,z,sf,base,belly,accent,detail=sculpt(fid,look,stage,head,coat,lineage)
 # Named material roles retained for genetics. Composite gradient stays authored; limb accents can be tinted.
 skin=m('CoatPaw',base,.88 if br else .65,'fur' if not na else 'shell',base_map=False)
 soft=m('CoatSoft',blend(base,belly,.43),.86,'fur' if not na else 'shell',base_map=False)
 tipmat=m('CoatToe',belly,.80,'fur' if not na else 'shell',base_map=False)
 leafm=m('Accent',accent,.75,'leaf' if br else 'shell',base_map=False)
 leaflight=m('Inner',blend(accent,belly,.25),.68,'leaf' if br else 'shell',base_map=False)
 dark=m('Detail',detail,.81,'leaf' if br else 'shell',base_map=False)
 eyeedge=m('EyeRim','#3B291D',.53)
 iris=m('Iris',look['eye'] if fid!='brumin' else '#84501D',.28,'shell',base_map=False)
 pupil=m('Pupil','#16110F',.11);glint=m('EyeGlint','#FFF4DF',.24,emit=.07)
 mouthmat=m('Mouth','#3E261F',.62);tongue=m('Tongue','#C87668',.62)
 glow=m('Glow',look.get('glow',look['accent']),.50,emit=.55 if 'glowTips' in look['extras'] else 0)
 eyes=[]
 for side in (-1,1):
  x=side*w*.43;ez=z-h*.04;ey=sf(x,ez)-.012
  o=empty('eye_L' if side<0 else 'eye_R',(x,ey,ez),head);o.rotation_euler.z=side*.38;eyes.append(o)
  a=.135*look['eyeSize']*(1.05 if stage==0 else .92);v=a*(1.04 if look['eyes']=='round' else .86)
  solid('eye_eyelid',(0,.010,0),(a*1.045,.071,v*1.045),eyeedge,o,28,18)
  solid('eye_iris',(0,-.010,0),(a,.094,v),iris,o,28,18)
  solid('eye_pupil',(0,-.069,.006),(a*.80,.045,v*.81),pupil,o,28,18)
  solid('reflection_primary',(-a*.28,-.109,v*.40),(a*.18,.009,v*.15),glint,o,16,10)
  solid('reflection_secondary',(a*.37,-.103,-v*.32),(a*.10,.007,v*.11),glint,o,12,8)
  if stage>0:
   a0=Vector((x-a*.58,sf(x-a*.58,ez+v*1.27)-.014,ez+v*1.27));a1=Vector((x+a*.58,sf(x+a*.58,ez+v*1.30)-.014,ez+v*1.30))
   curve('brow',[tuple(a0.lerp(a1,t)+Vector((0,-.01*sin(pi*t),.025*sin(pi*t)))) for t in (0,.25,.5,.75,1)],[.006,.012,.016,.012,.006],dark,head,6)
 nz=z-h*.215;ny=sf(0,nz)-.02
 solid('tiny_nose',(0,ny,nz),(.045,.024,.024),mouthmat,head,18,12)
 mz=nz-.067;my=sf(0,mz)-.02
 mouth=empty('mouth',(0,my,mz),head)
 curve('smile',[(-.061,0,.023),(-.038,-.012,-.011),(0,-.020,-.022),(.038,-.012,-.011),(.061,0,.023)],[.004,.012,.013,.012,.004],mouthmat,mouth,8)
 opened=empty('mouth_open',(0,my-.009,mz-.004),head);opened.scale=(.001,)*3
 solid('mouth_inner',(0,0,0),(.066,.024,.054),mouthmat,opened,18,12)
 solid('tongue',(0,-.019,-.026),(.034,.009,.019),tongue,opened,14,10)
 # Species-specific silhouette crowns: botanical sprouts, scallop fins, comet antennae,
 # feathered crests and curved tendrils, shaped by the actual catalogue.
 ears=[]
 for side in (-1,1):
  e=empty('ear_L' if side<0 else 'ear_R',(side*w*(.045 if fid=='brumin' else .21),-.02,z+h*.91),head);ears.append(e);typ=look['ears'];sz=look['earSize']
  if br or typ in ('leaf','leafLong','tuft','plume'):
   L=(.44+.09*stage)*sz;W=.17+.04*stage
   if fid=='brumin':L=.58;W=.21
   if typ=='tuft':L*=.72;W*=.72
   if typ=='leafLong':L*=1.28
   count=3 if typ in ('plume','tuft') else 2
   for j in range(count):
    ang=(j-(count-1)/2)*.48;en=(side*L*(.84+.13*j),-.16+.15*j,L*(.23+ang))
    if fid=='brumin':en=(side*L*(.94 if j==0 else .44),-.33+.18*j,-.12-.10*j)
    blade('crown_leaf_'+str(j),e,(0,0,0),en,W*(1-.12*j),.036,leafm if j!=1 else leaflight,dark,bend=-.08)
   if side>0:
    if fid=='brumin':
     pts=[(.03,.01,0),(.11,.01,.16),(.12,0,.30),(.055,-.02,.40),(-.06,-.035,.42),(-.13,-.04,.34),(-.085,-.04,.29)]
    else:pts=[(.02,0,0),(side*.05,0,L*.45),(.02,.015,L*.84)]
    curve('curled_sprout',pts,[.045*(1-i/(len(pts)+1))+.008 for i in range(len(pts))],leafm,e,10)
  elif typ in ('finEar','crest'):
   e.location=(side*w*.70,.04,z+h*.34);L=(.40+.085*stage)*sz
   for j in range(5 if typ=='finEar' else 3):
    a=pi*.17+j*.29;en=(side*L*cos(a),.045+.035*j,L*sin(a))
    blade('shell_fin_ray',e,(0,0,0),en,.10+.012*stage,.035,leaflight if j%2 else leafm,dark,bend=.04)
  else:
   length=(.39+.08*stage)*sz
   pts=[(side*(.10*t+.11*sin(pi*t) if typ=='antennaCurl' else .15*t),.035*sin(pi*t),length*t) for t in [i/13 for i in range(14)]]
   curve('antenna',pts,[.039*(1-i/17)+.008 for i in range(14)],soft,e,9)
   solid('starlit_tip',pts[-1],(.075,.067,.078),glow,e,20,12)
   if stage>=2:blade('feather',e,(0,0,0),(side*.24,.08,length*.68),.105,.039,leaflight,dark)
 # Distinct limbs: grounded paws for forest, shell flippers for sea, folded feather fans for sky.
 arms=[];feet=[]
 for side in (-1,1):
  if br or look['arms']=='paw':
   arm=empty('arm_L' if side<0 else 'arm_R',(side*w*.50,-d*.54,.35*h+.17),root)
   solid('front_paw',(0,-.04,-.125),(.168,.24,.235),skin,arm,24,16,rot=(.10,side*.12,0))
   solid('soft_toes',(0,-.16,-.22),(.139,.102,.105),soft,arm,20,12)
   for j in (-1,0,1):solid('toe_tip',(j*.061,-.225,-.235),(.043,.061,.049),soft,arm,14,9)
  else:
   arm=empty('arm_L' if side<0 else 'arm_R',(side*w*.78,0,z-h*.10),hip)
   if look['arms']=='fin':
    blade('long_flipper',arm,(0,0,0),(side*.36,-.045,-.30),.14,.085,skin,dark,bend=-.07)
    blade('flipper_trim',arm,(side*.025,-.04,-.025),(side*.31,-.06,-.26),.072,.020,leaflight)
   else:
    for j in range(4):blade('flight_feather',arm,(0,.02,0),(side*(.31+.048*j),.045,-.34+.084*j),.105,.038,soft if j%2 else leafm,dark)
  arms.append(arm)
  foot=empty('foot_L' if side<0 else 'foot_R',(side*w*.48,d*.44 if br else -.04,.17),root);feet.append(foot)
  solid('hind_paw',(0,.02,-.04),(.17,.22,.155),skin,foot,24,14)
  solid('sole',(0,-.12,-.07),(.16,.18,.10),tipmat,foot,20,12)
  for j in (-1,0,1):solid('hind_toe',(j*.068,-.21,-.076),(.044,.067,.055),tipmat,foot,14,9)
 tail=empty('tail',(0,d*.77,z-h*.42),hip);typ=look['tail']
 if typ=='puff':
  solid('seed_tail',(0,.24,.08),(.20,.25,.20),soft,tail,24,16)
 elif typ=='leaf':
  curve('tail_stem',[(0,0,0),(.035,.18,.11),(.065,.35,.22)],[.075,.055,.024],skin,tail)
  blade('tail_leaf',tail,(.06,.31,.20),(.29,.64,.41),.17,.052,leafm,dark,.04)
 elif typ=='fan':
  for i in range(-2,3):blade('tail_petals',tail,(0,.12,.02),(i*.14,.38,.28+.06*(2-abs(i))),.12,.04,leaflight if i%2 else leafm,dark)
 elif typ in ('ribbon','curl'):
  for k in (-1,1) if typ=='ribbon' else (1,):
   pts=[(k*.18*sin(pi*1.4*t),.58*t,.24*sin(pi*t)+.18*t) for t in [i/18 for i in range(19)]]
   curve('ribbon_tail',pts,[.09*(1-i/21)+.012 for i in range(19)],leafm,tail,10);solid('tail_lume',pts[-1],(.05,.05,.05),glow,tail)
 else:
  curve('comet_tail',[(0,0,0),(.03,.19,.07),(.12,.38,.21),(.18,.50,.30)],[.08,.06,.04,.02],skin,tail)
  st=star('star_tip',(.18,.52,.33),.14,glow,tail,.035);uv(st)
 # Additional form-specific traits, all actual geometry.
 if 'mane' in look['extras'] or 'collar' in look['extras']:
  for j in range(12):
   a=2*pi*j/12;start=(w*.60*cos(a),d*.58*sin(a),z-h*.34);end=(w*.88*cos(a),d*.82*sin(a),z-h*.57)
   blade('ruff',head,start,end,.098,.058,soft if j%3 else leaflight,None)
 if 'whiskers' in look['extras']:
  for k in (-1,1):
   for j in range(2):curve('feelers',[(k*w*.53,-d*.72,z-h*.15-j*.09),(k*w*.88,-d*.61,z-h*.08-j*.10),(k*w*1.10,-d*.4,z+.012-j*.10)],[.017,.010,.003],leaflight,head,7)
 if 'backFin' in look['extras']:
  for j in range(3):blade('dorsal',hip,(0,d*.63,z+h*.37-j*.22),(.05,d+.16,z+h*.50-j*.27),.11,.046,leafm,dark)
 if 'chestStar' in look['extras'] or look['pattern']=='stars':
  o=star('chest_emblem',(0,-d-.03,z-h*.52),.10,glow,hip,.014);uv(o)
 if 'cheekFluff' in look['extras'] and fid!='brumin':
  for k in (-1,1):
   for j in range(2):blade('side_fluff',head,(k*w*.78,-d*.12,z-h*.10-j*.12),(k*w*1.04,-d*.10,z-h*.19-j*.12),.065,.047,skin)
 for n,p,par in [('socket_head',(0,0,z+h),head),('socket_face',(0,-d-.035,z),head),('socket_neck',(0,-.06,z-h*.41),hip),('socket_back',(0,d+.02,z),hip),('socket_hand_L',(0,-.06,-.18),arms[0]),('socket_hand_R',(0,-.06,-.18),arms[1])]:empty(n,p,par)
 rig={'root':root,'body':hip,'head':head,'eyes':eyes,'mouth':mouth,'opened':opened,'ears':ears,'arms':arms,'feet':feet,'tail':tail}
 return root,rig

def clips(rig,form):
 # 19 currently called by GameCore, plus four original production clips for future choreography.
 # Existing timing contract retained; add custom four and ground-contact adjustments.
 out=animate(rig,form)
 # Correct idle and limb posture for the lower seed silhouette; no full-body rubber stretch.
 # Additional clips use explicit reusable transform channels, not copies of other actions.
 nodes=[rig['root'],rig['body'],rig['head'],*rig['ears'],*rig['arms'],*rig['feet'],*rig['eyes'],rig['tail'],rig['mouth'],rig['opened']]
 rest={o:(o.location.copy(),o.rotation_euler.copy(),o.scale.copy()) for o in nodes}
 for name,seconds in [('Birth',2.8),('Talk',2.1),('Sit',2.0),('LookAround',3.3)]:
  c={'times':[],'nodes':{o.name:{'translation':[],'rotation':[],'scale':[]} for o in nodes}}
  for i in range(25):
   t=i/24;a=2*pi*t;env=sin(pi*t)**2
   for o,(l,r,s) in rest.items():o.location=l;o.rotation_euler=r;o.scale=s
   if name=='Birth':
    rig['head'].rotation_euler.y=.16*sin(a)*env;rig['body'].location.z=.11*env*(.5+.5*sin(a*2))
    for e in rig['eyes']:e.scale.z*=.06+.94*smooth01(t*2.7)
    for j,e in enumerate(rig['ears']):e.rotation_euler.y+=(1 if j==0 else -1)*.52*(1-t)
   elif name=='Talk':
    q=env*(.22+.78*abs(sin(a*3.5)));rig['opened'].scale=(q,q,q*.74);rig['mouth'].scale*=1-.88*q;rig['head'].rotation_euler.x=.055*sin(a*2)*env
   elif name=='Sit':
    rig['body'].location.z-=.105*env;rig['head'].rotation_euler.x=-.11*env
    for o in rig['arms']:o.rotation_euler.x+=.22*env
   else:
    rig['head'].rotation_euler.z=.33*sin(a)*env;rig['head'].rotation_euler.y=.12*sin(a*1.5)*env;rig['tail'].rotation_euler.z=.20*sin(a)
   c['times'].append(round(t*seconds,6))
   for o in nodes:
    l=o.location;s=o.scale;q=o.rotation_euler.to_quaternion();r=c['nodes'][o.name]
    r['translation'].append((l.x,l.z,-l.y));r['rotation'].append((q.x,q.z,-q.y,q.w));r['scale'].append((s.x,s.z,s.y))
  for o,(l,r,s) in rest.items():o.location=l;o.rotation_euler=r;o.scale=s
  out[name]=c
 return out

def export(path,animations=None):
 path.parent.mkdir(parents=True,exist_ok=True)
 bpy.context.view_layer.update()
 bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_apply=True,export_animations=False,export_yup=True,export_cameras=False,export_lights=False,export_extras=True,export_texcoords=True,export_normals=True,export_materials='EXPORT',export_image_format='AUTO')
 if animations:append_clips(path,animations)
 print('NIDO_V2',path.name,path.stat().st_size,flush=True)

def main():
 import argparse
 p=argparse.ArgumentParser();p.add_argument('--forms',default='');p.add_argument('--worlds',default='');p.add_argument('--egg',action='store_true');a=p.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
 if a.forms:
  selected=F if a.forms=='all' else [f for f in F if f['id'] in a.forms.split(',')]
  for form in selected:
   clean();r,rig=model(form);export(ROOT/'models'/f"{form['id']}.glb",clips(rig,form))
 if a.worlds or a.egg:
  sys.modules['build']=sys.modules[__name__]
  from worlds import build_all,build_egg
  if a.worlds:build_all(a.worlds)
  if a.egg:clean();build_egg()
if __name__=='__main__':main()
