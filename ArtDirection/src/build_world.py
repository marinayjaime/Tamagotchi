"""Original NIDO animated dioramas. Uses the same palette and unit system as the 33 companions."""
import sys, math, random, json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from build_creatures import *
from math import sin,cos,pi
from mathutils import Vector
import bpy

P={}
def pal():
 global P
 for n,c,r in [
 ('cream','#FFF1D8',.66),('wood','#BD8F63',.54),('woodDark','#805D48',.6),('woodLight','#D9B58A',.60),
 ('sage','#A0BA91',.65),('sageDark','#668B68',.62),('grass','#91B68E',.82),('grass2','#A5C69A',.8),
 ('moss','#63896B',.72),('leaf','#7CA780',.64),('leafLight','#BCD6A1',.58),('clay','#D69D7F',.64),
 ('coral','#F2A18F',.55),('blush','#F5C1B5',.62),('lavender','#C8BAE3',.64),('night','#727DAF',.62),
 ('blue','#9EC7D8',.51),('water','#72B9C9',.23),('waterLight','#C6E8E9',.30),('stone','#AEB8AE',.75),
 ('sand','#D7C6A7',.77),('linen','#EFE5D0',.79),('gold','#EAC782',.44),('soil','#786756',.84),
 ('berry','#D47E91',.52),('white','#FDF9EF',.66),('ink','#5F675D',.58),('glass','#AED7DE',.19)]:
  P[n]=mat(n,c,r)
 P['light']=mat('Warm glass','#FFE6A5',.29,emission=1.1);P['spark']=mat('Pollen','#FFF2B0',.38,emission=.15)
def box(n,x,y,z,sx,sy,sz,m,b=.07,p=None):return cube(n,(x,y,z),(sx,sy,sz),P[m],b,p)
def ball(n,loc,scale,m,p=None,segments=20,rings=12):return ell(n,loc,scale,P[m],p,segments,rings)
def cylinder(n,loc,r,h,m,p=None,r2=None,verts=32):
 bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r,radius2=r if r2 is None else r2,depth=h)
 o=bpy.context.object;o.name=n;o.parent=p;o.location=loc;o.data.materials.append(P[m])
 for f in o.data.polygons:f.use_smooth=True
 mod=o.modifiers.new('Round','BEVEL');mod.width=.035;mod.segments=3
 return o
def torus(n,loc,major,minor,m,p=None,rot=None):
 bpy.ops.mesh.primitive_torus_add(major_segments=40,minor_segments=10,major_radius=major,minor_radius=minor)
 o=bpy.context.object;o.name=n;o.parent=p;o.location=loc
 if rot:o.rotation_euler=rot
 o.data.materials.append(P[m]);return o
def anchors(root,table):
 for k,xyz in table.items():empty(k,xyz,root)
def planter(parent,loc,style=0):
 pot=empty('planter',loc,parent);cylinder('ceramic_pot',(0,0,.24),.27,.48,'clay' if style==0 else 'cream',pot,.34)
 cylinder('soil',(0,0,.465),.285,.035,'soil',pot)
 stalk=empty('plant_sway',(0,0,.46),pot)
 for j in range(5):
  a=j*2*pi/5+style*.33;h=.55+.19*sin(j*2.7);x=.28*cos(a);y=.28*sin(a)
  tube('plant_stem',[(0,0,0),(x*.4,y*.4,h*.58),(x,y,h)],[.018,.016,.009],P['sageDark'],stalk,10)
  leaf('plant_leaf',stalk,(x*.32,y*.32,h*.30),(x*1.35,y*1.35,h*.82),.12,.025,P['leafLight' if j%2 else 'leaf'],bend=.03)
  leaf('plant_leaf',stalk,(x*.55,y*.55,h*.48),(-x*.3,-y*.3,h*.95),.11,.025,P['leaf'],bend=-.02)
  if style==1:
   flower(stalk,(x,y,h),'coral' if j%2 else 'lavender',.075)
 return stalk
def flower(parent,loc,m='coral',r=.085):
 bulb=empty('flower',loc,parent)
 for j in range(5):
  a=2*pi*j/5;ball('petal',(r*.9*cos(a),r*.9*sin(a),.018),(r*.72,r*.70,r*.37),m,bulb,16,10)
 ball('pollen',(0,0,.037),(r*.50,r*.50,r*.32),'gold',bulb,16,10)
 return bulb
def room():
 root=empty('HOME_ROOT',(0,0,0));box('rounded_foundation',0,0,-.17,4.0,3.55,.18,'cream',.20,root)
 # Wood flooring individual planks with alternating tones.
 for i in range(14):
  y=-3.28+i*.50
  for j in range(4):
   x=-3.0+j*2.0
   box('wood_plank',x,y,.015,.995,.242,.045,'woodLight' if (i+j)%3 else 'wood',.025,root)
 # Back wall with inbuilt tall blurred blue panes; side wall leaves front open.
 box('back_wall',0,3.26,1.66,3.82,.13,1.65,'cream',.12,root)
 box('side_wall',-3.85,.25,1.66,.13,3.02,1.65,'sage',.12,root)
 box('wall_baseboard',0,3.08,.16,3.79,.07,.15,'wood',.05,root)
 box('wall_baseboard_side',-3.68,.22,.16,.07,2.98,.15,'wood',.05,root)
 # broad circular-arch window scene with sun and clouds; opaque panes retain mobile simplicity
 box('window_outline',1.53,3.05,2.04,1.26,.11,1.07,'wood',.22,root)
 box('window_sky',1.53,2.91,2.04,1.17,.045,.98,'blue',.18,root)
 sun=ball('window_sun',(2.07,2.84,2.60),(.22,.035,.22),'light',root)
 clouds=[]
 for k,(x,z) in enumerate([(1.0,2.45),(1.90,1.96)]):
  c=empty('cloud_drift_%d'%k,(x,2.84,z),root);clouds.append(c)
  for j in range(3):ball('cloud_lobe',(j*.16-.16,0,.02+sin(j)*.04),(.16,.035,.085),'white',c)
 box('window_bar_v',1.53,2.78,2.05,.033,.055,1.005,'woodLight',.015,root)
 box('window_bar_h',1.53,2.78,2.04,1.17,.055,.033,'woodLight',.015,root)
 curtains=[]
 for side in (-1,1):
  c=empty('curtain_L' if side<0 else 'curtain_R',(1.53+side*1.26,2.69,2.98),root)
  curtains.append(c)
  for j in range(5):
   box('curtain_fold',side*(.06+j*.068),-.018-.018*cos(j),-.72,.054,.044,.74-j*.02,'linen',.04,c)
  box('curtain_tie',side*.17,-.075,-.88,.21,.03,.05,'gold',.025,c)
 box('curtain_rod',1.53,2.65,3.00,1.53,.042,.04,'wood',.03,root)
 # Bed with upholstered arched looking board, rounded mattress, pillow, blanket and seam.
 bx=-2.24;by=1.69
 for x in (-.68,.68):
  for y in (-.74,.74):cylinder('bed_leg',(bx+x,by+y,.19),.075,.31,'woodDark',root)
 box('bed_frame',bx,by,.40,.91,1.13,.14,'wood',.13,root)
 box('bed_mattress',bx,by,.61,.85,1.05,.21,'cream',.18,root)
 box('bed_headboard',bx,2.69,.99,.96,.13,.61,'sageDark',.24,root)
 box('bed_headboard_insert',bx,2.53,1.06,.81,.07,.47,'sage',.23,root)
 box('pillow',bx,2.33,.87,.61,.39,.17,'white',.15,root)
 blanket=empty('blanket_breathe',(bx,1.45,.79),root)
 box('blanket',0,0,0,.86,.75,.13,'lavender',.14,blanket)
 for j in range(5):
  box('quilt_seam',-.60+j*.30,0,.126,.012,.63,.009,'night',.006,blanket)
 box('quilt_hem',0,-.68,.065,.84,.05,.058,'blush',.04,blanket)
 # Nightstand and little animated lamp; visible surface anchors.
 box('side_table',-.91,2.26,.48,.42,.49,.43,'wood',.09,root)
 box('drawer',-.91,1.744,.57,.37,.036,.16,'cream',.06,root)
 ball('drawer_knob',(-.91,1.68,.57),(.063,.045,.055),'gold',root)
 cylinder('lamp_foot',(-.92,2.26,.96),.17,.055,'gold',root)
 cylinder('lamp_stem',(-.92,2.26,1.14),.036,.35,'woodDark',root)
 cylinder('lamp_shade',(-.92,2.26,1.39),.25,.36,'linen',root,.16)
 glow=ball('lamp_glow',(-.92,2.26,1.29),(.112,.112,.12),'light',root)
 # carpet and star medallion
 ball('rug',(0,-.57,.087),(1.45,1.14,.045),'sage',root,40,16)
 ring=torus('rug_border',(0,-.57,.125),1.0,.021,'cream',root);ring.scale=(1.34,1.02,1)
 for j in range(8):
  a=2*pi*j/8
  ball('rug_stitch',(1.19*cos(a),-.57+.86*sin(a),.134),(.071,.061,.008),'linen',root,12,8)
 # reading shelf and books
 box('shelf_case',2.92,2.72,.97,.55,.31,.89,'wood',.09,root)
 for z in (.37,.91,1.43):box('shelf',2.92,2.37,z,.51,.28,.045,'woodLight',.03,root)
 for k in range(5):
  x=2.57+k*.17;h=.25+.065*sin(k*2)
  b=box('book',x,2.34,.97+h/2,.065,.17,h/2,['coral','sage','blue','gold','lavender'][k],.018,root);b.rotation_euler.y=.05*(k-2)
 for k in range(3):box('stacked_journal',2.82,2.34,.43+k*.068,.23-.025*k,.15,.028,['sage','coral','cream'][k],.018,root)
 # kitchen table, water bowl, berries and cup
 tx=2.78;ty=-.48
 for x in (-.55,.55):
  for y in (-.4,.4):cylinder('dining_leg',(tx+x,ty+y,.36),.075,.70,'woodDark',root)
 box('table_top',tx,ty,.75,.72,.56,.11,'woodLight',.16,root)
 cylinder('dish',(tx-.20,ty-.03,.89),.25,.07,'white',root,.29);torus('dish_rim',(tx-.2,ty-.03,.94),.23,.035,'blue',root)
 for k in range(4):
  a=k*pi/2
  ball('fruit',(tx-.2+.10*cos(a),ty+.10*sin(a),.97),(.079,.079,.075),'berry' if k%2 else 'gold',root)
 cylinder('water_cup',(tx+.36,ty+.08,1.00),.13,.25,'blue',root,.15);torus('cup_rim',(tx+.36,ty+.08,1.13),.128,.021,'white',root)
 water=ball('cup_water',(tx+.36,ty+.08,1.103),(.11,.11,.015),'water',root)
 # toys (handcrafted cloth cushions and stacking toy)
 toy=empty('toy_spinner',(-1.6,-1.80,.13),root)
 for j,r in enumerate([.19,.15,.11]):torus('stacking_ring',(0,0,.07+j*.16),r,.075,['coral','blue','gold'][j],toy)
 cylinder('toy_post',(0,0,.24),.034,.43,'wood',toy)
 ball('cushion',(-2.97,-1.15,.27),(.51,.43,.20),'blush',root)
 for x,y,z in [(2.8,-2.61,.12),(-3.23,2.45,.12)]:pass
 plants=[planter(root,(2.98,-2.54,.12),1),planter(root,(-3.23,2.46,.12),0)]
 anchors(root,{'anchor_spawn':(0,-.57,.13),'anchor_bed':(-2.2,1.45,.96),'anchor_food':(2.15,-.84,.12),'anchor_water':(2.65,-1.08,.12),'anchor_play':(-1.18,-1.80,.12),'anchor_petting':(0,-.95,.12),'anchor_exit':(0,-3.22,.12),'anchor_photo':(0,-.45,.12)})
 return root,{'curtains':curtains,'clouds':clouds,'plants':plants,'glow':glow,'water':water,'toy':toy,'blanket':blanket}

def garden():
 R=random.Random(44);root=empty('GARDEN_ROOT',(0,0,0))
 box('garden_base',0,0,-.24,4.1,3.7,.28,'soil',.28,root)
 box('grass_mound',0,0,.065,4.00,3.60,.14,'grass',.26,root)
 # path curving from entry to fountain
 for i in range(11):
  t=i/10;x=-.25+.70*sin(t*pi);y=-3.15+t*5.7
  b=ball('path_stone',(x,y,.22),(.47,.27,.055),'sand' if i%2 else 'stone',root,24,12);b.rotation_euler.z=.22*sin(i)
 # layered picket fence
 for x in [-3.6+i*.55 for i in range(14)]:
  box('fence_picket',x,3.23,.67,.085,.075,.49,'woodLight',.07,root)
 for z in [.48,.91]:box('fence_rail',0,3.20,z,3.78,.07,.06,'wood',.04,root)
 # two majestic rounded original trees with organic trunks and airy foliage
 trees=[]
 for x,y,sc in [(-2.8,2.28,1.0),(3.1,2.28,.88)]:
  tr=empty('tree_root',(x,y,.18),root);tr.scale=(sc,sc,sc)
  tube('tree_trunk',[(0,0,0),(.04,.04,.65),(-.08,.02,1.30),(.05,0,1.82)],[.35,.27,.20,.10],P['wood'],tr,16)
  for k in range(3):
   a=k*2*pi/3
   tube('tree_branch',[(0,0,.9),(.33*cos(a),.33*sin(a),1.32),(.68*cos(a),.68*sin(a),1.69)],[.13,.10,.045],P['wood'],tr,12)
  crown=empty('crown_sway',(0,0,1.7),tr);trees.append(crown)
  for j in range(8):
   a=j*2*pi/8;ball('canopy_lobe',(.56*cos(a),.49*sin(a),.26+.18*sin(j*2)),(.62,.54,.60),'sage' if j%2 else 'leaf',crown,24,16)
  ball('crown_top',(0,0,.67),(.73,.65,.63),'leafLight',crown,28,18)
  for k in range(8):
   a=k*2*pi/8;ball('tree_berry',(.80*cos(a),.68*sin(a),.23+.18*sin(k)),(.10,.095,.105),'berry' if k%2 else 'gold',crown,16,10)
 # fountain of smooth stone; water disk, ripple rings and individual drops
 fx=1.70;fy=1.08
 cylinder('fountain_base',(fx,fy,.28),.82,.14,'stone',root,.88)
 cylinder('fountain_basin',(fx,fy,.46),.72,.32,'cream',root,.84)
 water=ball('fountain_water',(fx,fy,.65),(.73,.73,.027),'water',root,40,14)
 torus('fountain_rim',(fx,fy,.66),.77,.075,'stone',root)
 cylinder('fountain_column',(fx,fy,.89),.11,.48,'stone',root,.19)
 ball('fountain_bud',(fx,fy,1.18),(.22,.22,.17),'blue',root)
 rings=[]
 for i in range(3):
  o=torus('ripple_%d'%i,(fx,fy,.69+i*.004),.23,.012,'waterLight',root);rings.append(o)
 drops=[]
 for k in range(12):
  droplet=ball('water_drop_%02d'%k,(fx,fy,1.30),(.028,.028,.052),'waterLight',root,12,8);drops.append(droplet)
 # raised soil beds, shoots, flowers, berries and labels.
 flowers=[]
 for bx,by in [(-2.7,-.15),(-2.7,-1.74),(2.58,-1.67)]:
  box('garden_bed',bx,by,.30,.71,.60,.14,'woodDark',.12,root)
  box('garden_soil',bx,by,.45,.60,.49,.045,'soil',.09,root)
  for j in range(6):
   x=bx+(j%3-1)*.34;y=by+(j//3-.5)*.49
   stem=empty('flower_sway',(x,y,.48),root);flowers.append(stem)
   h=.33+R.random()*.15
   tube('flower_stem',[(0,0,0),(.03,.02,h*.55),(0,0,h)],[.017,.014,.009],P['sageDark'],stem,8)
   leaf('small_leaf',stem,(0,0,h*.30),(.15,.03,h*.66),.055,.019,P['leafLight'])
   leaf('small_leaf',stem,(0,0,h*.36),(-.14,-.02,h*.72),.055,.019,P['leaf'])
   flower(stem,(0,0,h),['coral','lavender','gold','white'][j%4],.097)
 # seating and miniature arch
 bx=-1.52;by=1.18
 box('bench_seat',bx,by,.56,.67,.26,.08,'woodLight',.10,root)
 for s in (-1,1):
  box('bench_leg',bx+s*.50,by,.33,.09,.19,.23,'woodDark',.05,root)
 box('bench_back',bx,by+.23,.91,.67,.075,.24,'wood',.12,root)
 for x,y in [(-3.45,-2.95),(3.33,-2.92),(-1.25,2.54),(3.3,.15)]:
  cylinder('lantern_post',(x,y,.61),.065,.84,'woodDark',root)
  box('lantern_glass',x,y,1.09,.15,.15,.20,'light',.06,root)
  box('lantern_top',x,y,1.32,.19,.19,.055,'sageDark',.04,root)
 # grass patches and scattered tiny daisies
 for i in range(32):
  x=R.uniform(-3.67,3.67);y=R.uniform(-3.0,3.02)
  if abs(x)<.90 or (x-1.7)**2+(y-1.08)**2<1.10:continue
  ball('grass_tuft',(x,y,.22),(.13,.11,.05),'grass2',root,12,8)
  if i%4==0:flower(root,(x,y,.27),'white',.05)
 # butterflies with two wing pivots, rhythmic flapping and actual flight trajectories.
 butterflies=[]
 for k,m in enumerate(['coral','lavender','gold']):
  b=empty('butterfly_%d'%k,(-1.2+k*1.2,-1.4+k*.45,1.07+k*.25),root)
  ball('butterfly_body',(0,0,0),(.038,.081,.037),'ink',b,16,10)
  w=[]
  for sv in (-1,1):
   p=empty('butterfly_wing', (sv*.02,0,0),b);w.append(p)
   leaf('butterfly_upper',p,(0,0,0),(sv*.20,-.11,.015),.095,.023,P[m])
   leaf('butterfly_lower',p,(0,0,0),(sv*.16,.10,.015),.075,.022,P['blush'])
  butterflies.append((b,w))
 pollen=[]
 for k in range(8):pollen.append(ball('floating_pollen',(-3+k*.8,-1.6+(k%4)*1.0,.8+(k%3)*.52),(.028,.028,.028),'spark',root,12,8))
 anchors(root,{'anchor_spawn':(0,-2.5,.28),'anchor_fountain':(.57,.60,.28),'anchor_bench':(-1.52,.68,.28),'anchor_garden_bed_1':(-1.85,-.15,.28),'anchor_garden_bed_2':(-1.85,-1.74,.28),'anchor_garden_bed_3':(1.70,-1.67,.28),'anchor_exit':(0,-3.32,.28),'anchor_photo':(.0,-1.3,.28)})
 return root,{'trees':trees,'flowers':flowers,'butterflies':butterflies,'drops':drops,'rings':rings,'pollen':pollen,'water':water}

def world_anim(name,rig,seconds=12):
 nodes=[]
 if name=='home':
  nodes=rig['curtains']+rig['plants']+rig['clouds']+[rig['glow'],rig['water'],rig['toy'],rig['blanket']]
 else:
  nodes=rig['trees']+rig['flowers']+rig['drops']+rig['rings']+rig['pollen']+[rig['water']]+[o for b,ws in rig['butterflies'] for o in [b,*ws]]
 rest={o:(o.location.copy(),o.rotation_euler.copy(),o.scale.copy()) for o in nodes}
 clip={'times':[],'nodes':{o.name:{'translation':[],'rotation':[],'scale':[]} for o in nodes}}
 samples=144 if name=='garden' else 72
 for i in range(samples+1):
  t=i/samples;p=2*pi*t
  for o,(l,r,s) in rest.items():o.location=l;o.rotation_euler=r;o.scale=s
  if name=='home':
   for j,o in enumerate(rig['curtains']):o.rotation_euler.x=.055*sin(p+j*.35);o.rotation_euler.y=.026*sin(2*p+j*.6)
   for j,o in enumerate(rig['plants']):o.rotation_euler.y=.065*sin(p+j*.7);o.rotation_euler.x=.035*cos(2*p+j*.5)
   for j,o in enumerate(rig['clouds']):o.location.x+=.12*sin(p+j*1.8)
   rig['glow'].scale*=1+.04*sin(p);rig['water'].scale.z*=1+.12*sin(2*p);rig['toy'].rotation_euler.z=.12*sin(p)
   rig['blanket'].scale.z*=1+.026*sin(2*p)
  else:
   for j,o in enumerate(rig['trees']):o.rotation_euler.y=.025*sin(p+j*.9);o.rotation_euler.x=.018*cos(2*p+j)
   for j,o in enumerate(rig['flowers']):o.rotation_euler.y=.075*sin(2*p+j*.52);o.rotation_euler.x=.042*sin(p+j*.21)
   for j,(b,ws) in enumerate(rig['butterflies']):
    q=p+j*2;rad=.58+j*.15;b.location.x+=rad*sin(q);b.location.y+=rad*.78*cos(q);b.location.z+=.21*sin(2*q)
    b.rotation_euler.z=.56*sin(q+.6)
    for k,w in enumerate(ws):w.rotation_euler.y=(1 if k==0 else -1)*.84*sin(18*p+j)
   for j,o in enumerate(rig['drops']):
    # fountain droplets cycle each two seconds with parabolic rise and fall
    u=(t*6+j/12)%1;angle=2*pi*j/12;r=.10+.48*u
    o.location.x=1.70+r*cos(angle);o.location.y=1.08+r*sin(angle);o.location.z=1.24+.44*4*u*(1-u)-.60*u
    scale=max(.04,min(1,u*12,(1-u)*12));o.scale*=scale
   for j,o in enumerate(rig['rings']):
    u=(t*3+j/3)%1;o.scale*=max(.10,.36+2.55*u);o.scale.z*=.65
   for j,o in enumerate(rig['pollen']):o.location.x+=.13*sin(2*p+j);o.location.y+=.10*cos(p+j);o.location.z+=.19*sin(p+j*1.4)
   rig['water'].scale.z*=1+.1*sin(p*2)
  clip['times'].append(seconds*t)
  for o in nodes:
   q=o.rotation_euler.to_quaternion();l=o.location;s=o.scale;n=clip['nodes'][o.name]
   n['translation'].append((l.x,l.z,-l.y));n['rotation'].append((q.x,q.z,-q.y,q.w));n['scale'].append((s.x,s.z,s.y))
 for o,(l,r,s) in rest.items():o.location=l;o.rotation_euler=r;o.scale=s
 return {'AmbientLoop':clip}

def preview(name,rig):
 f=FORMS[0];pet,_=creature(f,False,tag='preview_brumin',layout=(0,-.88,.15 if name=='home' else .28));pet.rotation_euler.z=.35
 if name=='garden':
  f=next(f for f in FORMS if f['id']=='lucin');pet2,_=creature(f,False,tag='preview_lucin',layout=(-1.15,-.2,.28));pet2.rotation_euler.z=-.42
 # background stage not included in exported assets
 studio=mat('preview background','#DBE2D6' if name=='garden' else '#E9DFD2',.80)
 cube('preview_ground',(0,0,-.66),(14,14,.18),studio,.2)
 camera((10,-13,10),(0,.2,1.0),11.8);setup_render(1280,1024,samples=18)
 light('warm key',(-4,-6,9),(0,0,1),1900,6,(1,.84,.67))
 light('soft fill',(6,-1,7),(0,0,1),980,7,(.75,.87,1))
 light('rim sky',(0,7,9),(0,0,1),1600,7,(1,.95,.79))
 bpy.context.scene.render.filepath=str(ROOT/'previews'/f'{name}_diorama.png');bpy.ops.render.render(write_still=True)

def main():
 for mode,fn in [('home',room),('garden',garden)]:
  clear();pal();root,rig=fn();bpy.context.view_layer.update()
  out=ROOT/'world'/f'{mode}_diorama.glb';export_glb(out,False);append_clips(out,world_anim(mode,rig))
  print('WORLD_EXPORT',out,out.stat().st_size,flush=True)
  preview(mode,rig)
if __name__=='__main__':main()
