"""Cozy V2 environment workshop. 8 original biomes x home, garden, care room.
All scenery is real 3D geometry with packed textures, anchors and ambient motion."""
import sys,math,random,json
from math import sin,cos,pi,sqrt
from mathutils import Vector
from build import *
import bpy
BIOMES={
'mistwood':dict(title='Bosque de la Bruma',style='roots',wall='#815835',wood='#71432A',floor='#A8794D',cloth='#D8C49B',accent='#72854C',extra='#C98255',sky='#B8C6A0',ground='#687F49',leaf='#608348',light='#F7CB73',motif='fern'),
'dewmeadow':dict(title='Pradera del Rocío',style='cottage',wall='#D6C7A1',wood='#9E7750',floor='#C5A576',cloth='#F4DFAC',accent='#9DA84C',extra='#D98E79',sky='#D1D8A5',ground='#86A753',leaf='#779347',light='#FBE2A1',motif='daisy'),
'pearlcove':dict(title='Cala de Nácar',style='shell',wall='#E0D3BB',wood='#AF8863',floor='#D5BA91',cloth='#E7E1C9',accent='#5F9C98',extra='#D9978A',sky='#9CC9D1',ground='#C1AE82',leaf='#56928C',light='#FFE4BB',motif='coral'),
'starlitgrove':dict(title='Valle de las Luciérnagas',style='star',wall='#554C67',wood='#594557',floor='#746279',cloth='#D8CBDD',accent='#7775A2',extra='#BE9A76',sky='#6D789E',ground='#696D8D',leaf='#697C8C',light='#F6CF91',motif='glow'),
'cloudisles':dict(title='Islas de Algodón',style='cloud',wall='#E5D5C9',wood='#B18B79',floor='#D5B6A1',cloth='#F6E5D7',accent='#CE9AAB',extra='#BEAA8C',sky='#DDC8DF',ground='#C3B9C9',leaf='#A29DB8',light='#FCE1B1',motif='cloud'),
'amberwood':dict(title='Arboleda de Ámbar',style='amber',wall='#A46B3C',wood='#794529',floor='#B98652',cloth='#E7CC93',accent='#B96E35',extra='#A88F4F',sky='#DDB478',ground='#AD8745',leaf='#BC8335',light='#FFD186',motif='maple'),
'snowlantern':dict(title='Cumbres de los Faroles',style='cabin',wall='#B9C2BA',wood='#6D6251',floor='#A99A86',cloth='#E6E0D1',accent='#7D9BA7',extra='#C08067',sky='#B7C9D7',ground='#D3DCD6',leaf='#5D7D79',light='#FFD6A0',motif='pine'),
'crystaloasis':dict(title='Oasis de Cristal',style='oasis',wall='#D2AA82',wood='#9C7454',floor='#D8B790',cloth='#F0D8B7',accent='#B57971',extra='#5F9B94',sky='#E2CAB6',ground='#CDAA7E',leaf='#718D65',light='#FFE1A8',motif='crystal'),
}
P={};A=[]

def pal(b):
 global P,A
 P={};A=[]
 for n,c,r,k in [
 ('wall',b['wall'],.87,'bark' if b['style'] in ('roots','amber') else 'stone'),
 ('wood',b['wood'],.81,'wood'),('bark',b['wood'],.94,'bark'),('floor',b['floor'],.82,'wood'),
 ('floor2',blend(rgb(b['floor']),rgb(b['wood']),.18),.84,'wood'),
 ('floor3',blend(rgb(b['floor']),rgb('#E8D0A2'),.22),.8,'wood'),
 ('linen',b['cloth'],.93,'linen'),('knit',b['accent'],.95,'knit'),('quilt',b['extra'],.94,'knit'),
 ('woven','#B89462',.9,'knit'),('cream','#F1DFC0',.85,'linen'),('clay',b['extra'],.61,'stone'),
 ('green',b['leaf'],.88,'leaf'),('green2',blend(rgb(b['leaf']),rgb('#F2DEA0'),.30),.9,'leaf'),
 ('moss',b['ground'],.97,'fur'),('soil','#715643',.96,'stone'),('rock',blend(rgb(b['ground']),rgb('#B9A990'),.45),.87,'stone'),
 ('water','#87B9BC',.24,'water'),('pearl','#E1D8C0',.39,'shell'),('sky',b['sky'],.80,None),
 ('gold','#B99057',.50,None),('ink','#5F4632',.83,None),('light',b['light'],.36,None),
 ('flower','#F2DDAF',.83,'linen'),('petal',b['extra'],.78,'leaf'),('berry','#B76244',.58,None),
 ('snow','#EDF0E6',.88,'stone'),('crystal','#84BAB5',.29,'shell'),('cloud','#E8E2DE',.93,'fur'),
 ('quilt_v','#FFFFFF',.95,'knit')]:
  P[n]=material('world_'+n,c,r,k,emit=1.6 if n=='light' else .18 if n=='crystal' else 0,vertex=(n=='quilt_v'),base_map=(n in ('wood','bark','floor','floor2','floor3','wall','linen','knit','quilt','woven','rock','soil')))
 return P

def B(n,loc,scale,m,parent,b=.045,rot=None):
 o=cube(n,loc,scale,P[m],b,parent);uv(o,'box',2)
 for mod in o.modifiers:
  if mod.type=='BEVEL':mod.segments=2
 if rot:o.rotation_euler=rot
 return o
def E(n,loc,scale,m,parent,rot=None,nseg=16):
 return solid(n,loc,scale,P[m],parent,nseg,10,rot)
def T(n,pts,rs,m,parent,segs=9):
 o=curve(n,pts,rs,P[m],parent,segs);o.modifiers.clear();return o
def L(n,parent,a,b,w,m='green',depth=.025,vein=False):
 a=Vector(a);b=Vector(b);d=b-a;axis=d.normalized();u=Vector((0,-1,0)).cross(axis)
 if u.length<.05:u=Vector((1,0,0))
 else:u.normalize()
 v=axis.cross(u).normalized();vs=[];fs=[];uvs=[];nr=9;ns=7
 for i in range(nr+1):
  t=i/nr;k=max(.018,sin(pi*t)**.65);mid=a+d*t
  for j in range(ns):
   aa=j*2*pi/ns;vs.append(tuple(mid+u*(w*k*cos(aa))+v*(depth*k*sin(aa))));uvs.append((j/ns,t))
 for i in range(nr):
  for j in range(ns):q=i*ns+j;h=i*ns+(j+1)%ns;fs.append((q,h,h+ns,q+ns))
 fs.extend([tuple(reversed(range(ns))),tuple(range(nr*ns,(nr+1)*ns))])
 o=mesh_uv(n,vs,fs,P[m],parent,uvs)
 if vein:T(n+'_vein',[tuple(a.lerp(b,t)-Vector((0,depth*.7*sin(pi*t),0))) for t in (0.12,.30,.55,.75,.93)],[.006,.007,.006,.004,.002],'green2',parent,5)
 return o
def C(n,loc,r,h,m,parent,top=None,segs=24):
 bpy.ops.mesh.primitive_cone_add(vertices=segs,radius1=r,radius2=r if top is None else top,depth=h)
 o=bpy.context.object;o.name=n;o.parent=parent;o.location=loc;o.data.materials.append(P[m])
 for f in o.data.polygons:f.use_smooth=True
 uv(o,'box',2);return o
def ring(n,loc,ra,rb,m,parent,scale=(1,1,1),rot=None):
 bpy.ops.mesh.primitive_torus_add(major_segments=30,minor_segments=6,major_radius=ra,minor_radius=rb)
 o=bpy.context.object;o.name=n;o.parent=parent;o.location=loc;o.scale=scale;o.data.materials.append(P[m])
 if rot:o.rotation_euler=rot
 for f in o.data.polygons:f.use_smooth=True
 uv(o,'box',3);return o
def marks(root,table):
 for k,v in table.items():empty(k,v,root)
def animated(n,loc,root,kind,amp,phase=0):
 o=empty(n,loc,root);A.append((o,kind,amp,phase));return o
def flower(root,loc,r=.10,m='flower'):
 # shallow stars of individual petals with pollen volumes
 for j in range(5):
  a=j*2*pi/5;E('petal',(loc[0]+r*.7*cos(a),loc[1]+r*.7*sin(a),loc[2]),(r*.65,r*.40,r*.20),m,root,rot=(0,.12,a),nseg=12)
 E('pollen',(loc[0],loc[1],loc[2]+.025),(r*.34,r*.34,r*.30),'gold',root,nseg=12)
def fungus(root,loc,r=.20,lit=False):
 x,y,z=loc;C('mushroom_stalk',(x,y,z+r*.74),r*.17,r*1.5,'cream',root,r*.13,12);E('mushroom_round_cap',(x,y,z+r*1.49),(r,r,r*.44),'light' if lit else 'clay',root)
 for j in range(4):
  a=j*2*pi/4+.2;E('mushroom_spot',(x+r*.62*cos(a),y+r*.62*sin(a),z+r*1.73),(r*.11,r*.11,r*.045),'cream',root,nseg=10)
def crystals(root,loc,sc=1):
 x,y,z=loc
 for j in range(5):
  a=j*2*pi/5;r=(.15+.04*(j%3))*sc;h=(.40+.17*(j%3))*sc
  bpy.ops.mesh.primitive_cone_add(vertices=6,radius1=r,radius2=0,depth=h)
  o=bpy.context.object;o.name='faceted_oasis_quartz';o.parent=root;o.location=(x+.17*sc*cos(a),y+.17*sc*sin(a),z+h/2);o.rotation_euler=(.26*sin(a),.28*cos(a),a);o.data.materials.append(P['crystal' if j%2 else 'pearl']);uv(o,'box',2)
def tree(root,loc,scale,style,seed=1):
 R=random.Random(seed);x,y,z=loc;tr=empty('tree_root',loc,root);tr.scale=(scale,)*3
 if style=='pine':
  C('pine_trunk',(0,0,.7),.12,1.4,'bark',tr)
  for j in range(4):
   zz=.60+j*.57;rr=.79-j*.14
   C('pine_umbrella',(0,0,zz+.40),rr,.92,'green',tr,.04,24);C('frosted_needles',(0,0,zz+.54),rr*.86,.64,'snow',tr,.025,24)
 elif style=='coral':
  for j in range(5):
   a=j*2*pi/5;h=1.15+.14*j
   pts=[(0,0,0),(.30*cos(a),.30*sin(a),h*.43),(.50*cos(a),.5*sin(a),h*.85),(.44*cos(a),.46*sin(a),h)]
   T('coral_limb',pts,[.16,.11,.06,.02],'clay' if j%2 else 'pearl',tr,8)
   for k in (-1,1):T('coral_branch',[pts[1],(.42*cos(a+k*.38),.42*sin(a+k*.38),h*.78),(.58*cos(a+k*.4),.58*sin(a+k*.4),h*.94)],[.09,.045,.02],'clay',tr,8)
 elif style=='cloud':
  T('cloud_vine',[(0,0,0),(.12,0,.64),(.10,.05,1.23),(-.10,.08,1.92)],[.15,.10,.08,.04],'wood',tr)
  for j in range(8):
   a=2*pi*j/8;r=.48+R.random()*.24;E('cloud_crown',(r*cos(a)*.75,r*sin(a)*.75,1.88+R.random()*.48),(.58,.47,.36),'cloud',tr)
 elif style=='crystal':
  T('date_palm',[(0,0,0),(.04,0,.68),(.18,.08,1.52),(.35,.07,2.38)],[.17,.145,.12,.08],'bark',tr,10)
  for j in range(10):
   a=2*pi*j/10;L('palm_frond',tr,(.35,.07,2.36),(.35+1.00*cos(a),.07+1.0*sin(a),1.85+R.random()*.27),.22,'green' if j%2 else 'green2',.041,True)
 else:
  T('tree_trunk',[(0,0,0),(-.09,.02,.65),(.08,0,1.28),(-.06,.02,2.08),(.10,0,2.54)],[.26,.21,.17,.13,.06],'bark',tr,11)
  for j in range(4):
   a=j*pi*.5+.2;T('root_flare',[(0,0,.30),(.28*cos(a),.28*sin(a),.15),(.55*cos(a),.55*sin(a),.025)],[.14,.11,.025],'bark',tr,8)
  for j in range(7):
   a=j*2*pi/7;xx=.40*cos(a);yy=.34*sin(a);zz=1.70+.30*R.random()
   T('branch',[(0,0,1.32),(xx*.65,yy*.65,zz),(xx,yy,zz+.27)],[.105,.075,.025],'wood',tr,8)
   E('crown',(xx,yy,zz+.44),(.57+.14*R.random(),.45+.12*R.random(),.53),'green' if j%2 else 'green2',tr,nseg=18)
  E('crown_top',(.05,0,2.59),(.56,.51,.51),'green2',tr)
 return tr
def planter(root,loc,b,seed=1,animate=True):
 R=random.Random(seed);x,y,z=loc
 C('hand_thrown_pot',(x,y,z+.21),.23,.42,'clay',root,.30,24)
 ring('pot_rim',(x,y,z+.42),.27,.035,'pearl',root)
 E('soil_fill',(x,y,z+.39),(.25,.25,.045),'soil',root)
 stalk=animated('plant_sway_'+str(seed), (x,y,z+.41),root,'sway',.055,seed*.21) if animate else empty('plant', (x,y,z+.41),root)
 typ=b['motif']
 if typ=='crystal':crystals(stalk,(0,0,0),.7)
 elif typ=='coral':
  for k in range(5):
   a=k*2*pi/5;T('sea_grass',[(0,0,0),(.16*cos(a),.15*sin(a),.26),(.30*cos(a),.30*sin(a),.55+.10*R.random())],[.033,.026,.008],'green',stalk,6)
 elif typ=='cloud':
  for j in range(4):
   a=j*2*pi/4;T('cotton_stem',[(0,0,0),(.12*cos(a),.13*sin(a),.32),(.19*cos(a),.18*sin(a),.62)],[.02,.015,.008],'green',stalk,6)
   for i in range(3):E('cotton_boll',(.19*cos(a)+.045*cos(i*2*pi/3),.18*sin(a)+.045*sin(i*2*pi/3),.62),(.081,.081,.087),'cloud',stalk,nseg=12)
 else:
  for j in range(5):
   a=j*2*pi/5;h=.42+.24*R.random();ex=.30*cos(a);ey=.30*sin(a)
   T('leaf_stalk',[(0,0,0),(ex*.4,ey*.4,h*.58),(ex,ey,h)],[.024,.016,.006],'green',stalk,6)
   for k in (0,1):
    f=.35+k*.30;L('plant_leaf',stalk,(ex*f,ey*f,h*f),(ex*(f+.65),ey*(f+.65),h*(f+.14)),.10,'green2' if k else 'green',.021)
   if typ in ('daisy','maple','glow'):flower(stalk,(ex,ey,h),.085,'light' if typ=='glow' else 'flower' if typ=='daisy' else 'petal')
 return stalk

def arch_wall(root,b,wall_y=2.62):
 x0=-.88;z0=2.02;rx=1.20;rz=1.43;n=64
 verts=[];faces=[]
 # Hollow arch: four continuous rings, true opening into the 3D landscape.
 for yy in (wall_y-.10,wall_y+.19):
  for outer in (False,True):
   for j in range(n):
    a=2*pi*j/n;dx=rx*cos(a);dz=rz*sin(a)
    if outer:
     tx=(3.55-x0)/dx if dx>1e-8 else (-3.55-x0)/dx if dx<-1e-8 else 1e6
     tz=(3.91-z0)/dz if dz>1e-8 else (.12-z0)/dz if dz<-1e-8 else 1e6
     t=min(tx,tz);dx*=t;dz*=t
    verts.append((x0+dx,yy,z0+dz))
 for j in range(n):
  k=(j+1)%n;faces.extend([(j,k,n+k,n+j),(2*n+j,3*n+j,3*n+k,2*n+k),(j,2*n+j,2*n+k,k),(n+j,n+k,3*n+k,3*n+j)])
 mesh_uv('true_window_wall',verts,faces,P['wall'],root)
 # Rounded solid circular frame, gently irregular like the approved root interior.
 pts=[];rs=[]
 for j in range(n+1):
  a=2*pi*j/n;xx=x0+rx*cos(a)*(1+.018*sin(3*a));zz=z0+rz*sin(a)
  pts.append((xx,wall_y-.19,zz));rs.append(.115+.022*sin(5*a))
 T('hand_carved_window_frame',pts,rs,'wood' if b['style'] not in ('roots','amber') else 'bark',root,10)
 T('window_vertical_mullion',[(x0-.14,wall_y-.20,z0-rz),(x0-.19,wall_y-.22,z0-.4),(x0-.07,wall_y-.21,z0+.35),(x0+.08,wall_y-.20,z0+rz)],[.085,.06,.07,.09],'wood',root)
 T('window_crossbar',[(x0-rx,wall_y-.21,z0-.05),(x0-.42,wall_y-.25,z0+.11),(x0+.24,wall_y-.22,z0+.04),(x0+rx,wall_y-.21,z0-.29)],[.075,.064,.067,.08],'wood',root)
 B('wooden_sill',(x0,wall_y-.40,z0-rz+.05),(1.36,.34,.075),'wood',root,.065)
 # Left side closes the room, right side remains open for player view.
 B('left_wall',(-3.48,.67,1.82),(.16,2.03,1.69),'wall',root,.14)
 # Architectural signature shapes genuinely differ by biome.
 style=b['style']
 if style in ('roots','amber'):
  for k,x in enumerate((-3.25,.78,3.15)):
   pts=[(x,wall_y-.52,.11),(x+.18*sin(k+.9),wall_y-.42,.8),(x-.10,wall_y-.36,1.65),(x+.20,wall_y-.37,2.67),(x-.32,wall_y-.4,3.82)]
   T('living_root_column',pts,[.33,.28,.24,.20,.19],'bark',root,14)
   for j in range(3):
    off=.07*(j-1);T('bark_carved_ridge',[(p[0]+off,p[1]-.14,p[2]) for p in pts],[.035,.035,.025,.02,.015],'wood',root,6)
  T('root_ceiling_arch',[(-3.3,wall_y-.45,3.18),(-1.9,wall_y-.4,3.85),(-.5,wall_y-.38,3.89),(1.1,wall_y-.43,3.64),(3.38,wall_y-.46,3.3)],[.21,.23,.24,.22,.20],'bark',root,12)
 elif style=='shell':
  for j in range(8):
   a=j*pi/8;T('scalloped_shell_rib',[(2.35+.82*cos(a),wall_y-.23,.22),(2.18+.59*cos(a),wall_y-.27,2.2),(1.80+.20*cos(a),wall_y-.34,3.65)],[.055,.074,.025],'pearl',root)
 elif style=='cloud':
  for k in range(5):
   E('cloud_wall_arch',(-2.95+k*1.35,wall_y-.10,3.65),(.77,.24,.34),'cloud',root)
  for k in range(3):ring('window_cloud_bead',(2.55,wall_y-.17,1.3+.64*k),.32,.024,'gold',root,(1,1,1),(pi/2,0,0))
 elif style=='star':
  for k,x in enumerate((-3.0,.8,2.9)):
   T('twisted_starlit_column',[(x,wall_y-.29,.12),(x+.12,wall_y-.25,1.2),(x-.14,wall_y-.28,2.4),(x+.15,wall_y-.32,3.7)],[.16,.13,.13,.18],'wood',root,10)
  for k in range(7):
   o=star('star_inlay',(-3.0+.9*k,wall_y-.28,3.52),.12,P['gold'],root,.017);uv(o)
 elif style=='cabin':
  for x in (-3.20,.72,3.2):B('hewn_timber_column',(x,wall_y-.23,1.8),(.13,.21,1.66),'bark',root,.04)
  for z in (.36,3.47):B('hewn_timber_beam',(0,wall_y-.22,z),(3.48,.19,.12),'wood',root,.04)
 elif style=='oasis':
  for j in range(8):
   x=1.0+j*.29;B('ceramic_relief_tile',(x,wall_y-.19,2.82),(.12,.046,.16),'clay' if j%2 else 'pearl',root,.027,rot=(0,.25,0))
  for x in (-3.1,.78,3.1):
   C('sandstone_column',(x,wall_y-.32,1.44),.17,2.55,'rock',root,.12)
   ring('column_collar',(x,wall_y-.31,2.66),.16,.042,'gold',root)
 else:
  for x in (-3.2,.65,3.2):B('curved_cottage_post',(x,wall_y-.23,1.74),(.115,.16,1.56),'wood',root,.08)
  T('cottage_arch',[(-3.3,wall_y-.20,2.5),(-2.6,wall_y-.20,3.31),(0,wall_y-.20,3.7),(2.5,wall_y-.20,3.25),(3.35,wall_y-.20,2.6)],[.10,.13,.14,.13,.10],'wood',root,9)
 # Actual 3D landscape behind the window, not a flat sky photo.
 E('backdrop_earth',(0,4.4,-.01),(5.4,2.85,.30),'moss',root,nseg=32)
 for j,(x,y,sc) in enumerate([(-2.8,3.95,.90),(-1.5,4.35,.62),(.05,4.00,.85),(1.2,5.08,.72),(2.8,4.15,1.16)]):
  if b['motif']=='daisy':
   for k in range(5):
    xx=x+.16*k;T('meadow_stem',[(xx,y,0),(xx+.06,y,.58)],[.022,.008],'green',root,6);flower(root,(xx+.06,y,.60),.09)
  elif b['motif']=='crystal':crystals(root,(x,y,.12),sc*1.5);tree(root,(x,y,.10),sc,'crystal',j)
  else:tree(root,(x,y,.13),sc,b['motif'],j+8)
 # Background air / cloud volume and distant sun.
 for j in range(4):E('distant_soft_cloud',(-3.2+1.9*j,5.25,3.1+.26*sin(j)),(.94,.24,.23),'cloud',root,nseg=16)
 if b['motif'] in ('glow','fern','maple'):
  for j in range(7):fungus(root,(-2.7+j*.70,3.4+.22*cos(j),.25),.11+.045*(j%3),b['motif']=='glow')

def floor(root,b):
 B('rounded_stage_foundation',(0,0,-.17),(3.62,3.25,.16),'wood',root,.14)
 # Honey old growth planks with narrow natural seams.
 for row in range(13):
  y=-2.98+.49*row
  pieces=[(-2.5,1.0),(0,1.48),(2.48,1.0)] if row%2==0 else [(-1.8,1.72),(1.75,1.74)]
  for i,(x,w) in enumerate(pieces):B('individual_floorboard',(x,y,.016),(w,.239,.045),('floor','floor2','floor3')[(i+row)%3],root,.023)
def rug(root,loc,b,sc=1):
 x,y,z=loc;E('woven_rug_base',loc,(1.27*sc,.97*sc,.055),'linen',root,nseg=32)
 for i in range(8):
  rr=(.14+i*.137)*sc;ring('braided_rug_round',(x,y,z+.037),rr,.052*sc,['woven','knit','linen','quilt','linen','knit','woven','cream'][i],root,(1,.79,1))
 for j in range(32):
  a=2*pi*j/32;E('rug_fringe',(x+1.26*sc*cos(a),y+.99*sc*sin(a),z+.025),(.061*sc,.036*sc,.032*sc),'woven' if j%3 else 'cream',root,rot=(0,0,a),nseg=8)
def lantern(root,loc,name='lantern'):
 x,y,z=loc;g=animated(name,loc,root,'sway',.038,x*.6)
 T('hanging_link',[(0,0,.75),(0,0,.43),(0,0,.34)],[.022,.025,.025],'gold',g,7)
 E('glowing_lantern_lens',(0,0,0),(.18,.18,.27),'light',g,nseg=20)
 E('lantern_cap',(0,0,.23),(.22,.22,.11),'wood',g,nseg=18)
 E('lantern_foot',(0,0,-.23),(.16,.16,.08),'wood',g,nseg=16)
 for j in range(6):
  a=j*2*pi/6;T('lantern_cage',[(.13*cos(a),.13*sin(a),-.25),(.19*cos(a),.19*sin(a),0),(.13*cos(a),.13*sin(a),.25)],[.018,.018,.018],'gold',g,6)

def quilt_surface(root,x,y,z,b):
 # Quilted fabric with draped front skirt and color-block knit texture, not a box.
 nx=28;ny=36;vs=[];cols=[];fs=[];uvs=[]
 colors=[rgb(b['cloth']),rgb(b['accent']),rgb(b['extra']),blend(rgb(b['cloth']),rgb(b['extra']),.25)]
 for i in range(ny+1):
  t=i/ny;yy=y+.70-1.68*t;d=max(0,(t-.73)/.27)
  for j in range(nx+1):
   u=j/nx;xx=x+(u-.5)*1.78;zz=z-.33*d+.022*cos(8*pi*u)+.018*sin(6*pi*t+3*u)
   vs.append((xx,yy,zz));uvs.append((u,t));col=colors[(int(u*5)+int(t*6)*2)%len(colors)]
   cols.append(blend(col,rgb('#E6D7BC'),.10))
 for i in range(ny):
  for j in range(nx):a=i*(nx+1)+j;fs.append((a,a+nx+1,a+nx+2,a+1))
 o=mesh_uv('draped_patchwork_quilt',vs,fs,P['quilt_v'],root,uvs,cols)
 mod=o.modifiers.new('fabric thickness','SOLIDIFY');mod.thickness=.025
 for k in range(7):
  xx=x-.83+k*.275;pts=[(xx,y+.65-1.56*i/20,z+.035-.33*max(0,(i/20-.73)/.27)) for i in range(21)]
  T('quilt_hand_stitch',pts,[.009]*len(pts),'cream',root,6)
 return o
def bed(root,b,x=1.72,y=1.30):
 if b['style']=='shell':
  E('shell_bed_base',(x,y,.27),(.96,1.10,.35),'pearl',root,nseg=30);E('shell_bed_cushion',(x,y,.53),(.87,.98,.18),'linen',root,nseg=28)
  for j in range(9):
   a=-pi*.42+j*pi*.105;T('scallop_headboard',[(x,y+.77,.45),(x+.79*sin(a),y+.95,.91),(x+.94*sin(a),y+1.05,1.30+.13*cos(a))],[.065,.12,.055],'pearl',root,8)
 else:
  for side in (-1,1):
   T('organic_bed_rail',[(x+side*.84,y-.92,.21),(x+side*.90,y,.34),(x+side*.82,y+.93,.34)],[.10,.12,.11],'wood',root,10)
   for yy in (-.81,.81):T('short_bed_leg',[(x+side*.74,y+yy,.10),(x+side*.79,y+yy,.39),(x+side*.82,y+yy,.59)],[.105,.08,.07],'wood',root,8)
  B('mattress',(x,y,.44),(.82,1.00,.17),'linen',root,.17)
  T('arched_headboard',[(x-.84,y+.88,.45),(x-.82,y+.90,1.05),(x-.37,y+.93,1.32),(x+.25,y+.93,1.29),(x+.86,y+.90,.64)],[.10,.095,.085,.09,.11],'wood',root,11)
  for j in range(5):
   xx=x-.62+j*.30;T('headboard_branch',[(xx,y+.91,.50),(xx+.04,y+.92,.91),(xx-.03,y+.90,1.23-.15*abs(j-2))],[.07,.06,.045],'wood',root,8)
 E('pillow',(x-.32,y+.53,.72),(.39,.39,.16),'cream',root,rot=(.16,.12,.10),nseg=28);E('lumbar_pillow',(x+.40,y+.61,.72),(.30,.34,.14),'quilt',root,rot=(.19,-.12,-.12),nseg=24)
 quilt_surface(root,x,y-.08,.68,b)
 # A hand-knitted throw across the bottom and embroidered flower pillow.
 E('throw_fold',(x+.34,y-.61,.73),(.49,.29,.092),'knit',root,rot=(0,.08,-.13),nseg=24)
 for j in range(9):E('throw_fringe',(x-.05+j*.095,y-.90,.65),(.028,.025,.086),'linen',root,nseg=10)
 flower(root,(x-.32,y+.30,.86),.095,'quilt')

def books(root,x,y,z,b):
 for j in range(5):
  h=.27+.08*sin(j*2.7);xx=x+j*.15
  B('cloth_book_cover',(xx,y,z+h*.5),(.068,.13,h*.50),['quilt','knit','wood','clay','linen'][j],root,.017,rot=(0,.04*(j-2),0))
  B('book_page_block',(xx,y-.013,z+h*.5),(.049,.135,h*.42),'cream',root,.007)
  for k in range(2):B('book_spine_stamp',(xx,y-.145,z+.07+k*.08),(.041,.009,.008),'gold',root,.006)
def cup(root,loc):
 x,y,z=loc;C('handmade_cup',(x,y,z+.11),.12,.22,'clay',root,.16,22);ring('cup_rim',(x,y,z+.22),.139,.024,'pearl',root);E('cup_water',(x,y,z+.19),(.13,.13,.021),'water',root)
 ring('cup_handle',(x+.155,y,z+.115),.086,.024,'clay',root,(.74,1,1),(pi/2,0,0))
def bowl(root,loc,food=False):
 x,y,z=loc;E('shallow_ceramic_bowl',(x,y,z+.08),(.26,.26,.115),'clay' if food else 'pearl',root,nseg=24);ring('bowl_rolled_rim',(x,y,z+.15),.232,.026,'cream',root)
 if food:
  for j in range(5):
   a=j*2*pi/5;E('fruit',(x+.105*cos(a),y+.105*sin(a),z+.17),(.073,.073,.064),'berry' if j%2 else 'gold',root,nseg=12)
 else:E('reflective_water',(x,y,z+.138),(.22,.22,.018),'water',root)
def shelf(root,b,loc):
 x,y,z=loc
 B('branch_shelf',(x,y,z),(1.05,.27,.09),'wood',root,.07);books(root,x-.85,y-.07,z+.1,b)
 planter(root,(x+.60,y,z+.14),b,16,False);E('keepsake_jar',(x+.12,y-.04,z+.25),(.13,.13,.18),'pearl',root,nseg=16)
 C('jar_lid',(x+.12,y-.04,z+.43),.12,.07,'wood',root);T('shelf_support',[(x-.7,y+.14,z-.37),(x-.67,y+.07,z-.18),(x-.60,y-.14,z-.08)],[.07,.06,.045],'wood',root,8)
 T('shelf_support',[(x+.7,y+.14,z-.37),(x+.67,y+.07,z-.18),(x+.60,y-.14,z-.08)],[.07,.06,.045],'wood',root,8)
def hanging_vines(root,b):
 for k,x in enumerate((-3.1,1.05,2.86)):
  v=animated('hanging_vine_'+str(k),(x,2.23,3.4),root,'sway',.04,k*.7)
  T('vine_stem',[(.10*sin(i*.94),-.015*i,-.135*i) for i in range(15)],[.021-i*.0008 for i in range(15)],'green',v,7)
  for j in range(11):
   t=j*.135;xx=.10*sin(j*.94);side=(-1)**j;L('vine_leaf',v,(xx,-.015*j,-t),(xx+side*.21,-.055-.015*j,-t-.16),.095,'green' if j%2 else 'green2',.025,True)
def care_furniture(root,b,x=2.45,y=-.8):
 # Floor-level bowls matched to the director's approach anchor. Basin behind.
 bowl(root,(x,y,.08),True);bowl(root,(x+.15,y-.61,.08),False)
 B('small_counter',(x+.55,1.0,.74),(.49,.53,.075),'wood',root,.075)
 for xx in (x+.18,x+.88):
  for yy in (.64,1.37):T('counter_leg',[(xx,yy,.12),(xx+.025,yy,.39),(xx,yy,.67)],[.045,.04,.05],'wood',root,6)
 cup(root,(x+.48,1.0,.82))
def washbasin(root,b,loc):
 x,y,z=loc
 # Hand-thrown bath bowl with open interior generated as a revolved cross section.
 prof=[(.08,0),(.53,.04),(.70,.20),(.75,.42),(.74,.50),(.69,.52),(.64,.45),(.61,.30),(.43,.13),(.08,.095)]
 vs=[];fs=[];n=40
 for r,zz in prof:
  for j in range(n):a=2*pi*j/n;vs.append((x+r*cos(a),y+r*sin(a),z+zz))
 for i in range(len(prof)-1):
  for j in range(n):a=i*n+j;k=i*n+(j+1)%n;fs.append((a,k,k+n,a+n))
 mesh_uv('ceramic_bath_with_open_inside',vs,fs,P['pearl'],root)
 E('bath_water',(x,y,z+.29),(.59,.59,.025),'water',root,nseg=32)
 ring('bath_rolled_rim',(x,y,z+.50),.716,.04,'clay',root)
 for j in range(4):E('soap_bubble',(x+.36*cos(j*2*pi/4),y+.36*sin(j*2*pi/4),z+.34+.036*(j%2)),(.061,.061,.061),'pearl',root,nseg=12)
def toy(root,loc,b):
 x,y,z=loc
 g=animated('toy_turn',loc,root,'rotate',.18,1.1)
 for j,rr in enumerate((.17,.13,.085)):ring('wooden_stacking_toy',(0,0,.07+j*.105),rr,.045,['quilt','knit','gold'][j],g)
 C('toy_post',(0,0,.18),.030,.34,'wood',g,segs=12)
def home(b,care=False):
 root=empty('CARE_ROOT' if care else 'HOME_ROOT',(0,0,0));floor(root,b);arch_wall(root,b)
 if b['style'] in ('roots','amber','star'):hanging_vines(root,b)
 elif b['style'] in ('cottage','cabin','oasis'):
  # textured draped curtains along the carved opening
  for k,x in enumerate((-2.37,.57)):
   g=animated('curtain_'+str(k),(x,2.31,3.43),root,'sway',.023,k*.7)
   for j in range(6):E('linen_curtain_fold',((j-2.5)*.10,0,-1.06),(.081,.09,1.05),'linen',g)
   ring('curtain_tie',(0,0,-1.35),.27,.035,'gold',g,(1,.35,1))
 lantern(root,(-2.60,1.75,2.80),'left_lantern');lantern(root,(2.75,1.80,2.95),'right_lantern')
 if care:
  # Extra room available as an asset, not mapped into GameCore until Claude adds selector.
  washbasin(root,b,(-1.95,1.14,.08));B('kitchen_worktop',(1.66,1.67,.80),(1.10,.43,.09),'wood',root,.08)
  for x in (.72,1.65,2.58):B('kitchen_cupboard',(x,1.69,.44),(.40,.39,.32),'wood',root,.05);E('cupboard_knob',(x,1.25,.45),(.053,.031,.053),'gold',root)
  for i in range(3):cup(root,(.93+i*.39,1.59,.91))
  for j in range(3):B('folded_towel',(-2.62,2.03,.72+j*.14),(.34,.24,.06),'linen' if j%2 else 'knit',root,.055)
  shelf(root,b,(1.74,2.27,2.2));rug(root,(0,-.65,.105),b,.83);care_furniture(root,b,2.17,-.70);toy(root,(-1.48,-1.38,.10),b)
 else:
  bed(root,b);shelf(root,b,(1.89,2.25,2.34));rug(root,(0,-.62,.105),b,1.0)
  care_furniture(root,b,2.48,-.80);toy(root,(-1.65,-1.65,.10),b)
  # Small tub, reading basket and floor-level food without changing the existing game mechanics.
  washbasin(root,b,(-2.64,-.10,.07));C('wicker_basket',(-2.57,1.23,.26),.37,.46,'woven',root,.43);ring('basket_rim',(-2.57,1.23,.51),.40,.035,'woven',root);E('basket_soft_blanket',(-2.58,1.22,.55),(.39,.34,.13),'knit',root)
  E('round_floor_cushion',(-.95,1.01,.22),(.47,.37,.14),'quilt',root,rot=(0,0,.22))
  # small sitting journal and ceramic cup on naturally carved stump
  C('stump_side_table',(2.87,.25,.30),.34,.53,'bark',root,.39);E('stump_top',(2.87,.25,.57),(.39,.39,.048),'floor',root);cup(root,(2.83,.24,.62))
 for j,(x,y) in enumerate([(-2.82,2.16),(.38,2.04),(3.19,-2.14),(-3.05,-2.38)]):planter(root,(x,y,.10),b,j+2)
 # actual collectible display and anchors for existing actor/layout.
 for j in range(4):E('keepsake_on_sill',(-1.72+j*.31,2.15,.67),(.09,.08,.10),'pearl' if j%2 else 'gold',root,nseg=12)
 marks(root,{'anchor_spawn':(0,-.62,.14),'anchor_bed':(1.72,1.30,.76) if not care else (-1.95,1.14,.36),'anchor_food':(2.40,-.92,.14),'anchor_water':(2.50,-1.45,.14),'anchor_play':(-1.10,-1.60,.14),'anchor_petting':(0,-.80,.14),'anchor_exit':(0,-2.93,.14),'anchor_photo':(0,-.38,.14),'anchor_camera':(.18,-4.95,2.32),'anchor_bath':(-2.64,-.10,.40) if not care else (-1.95,1.14,.40),'anchor_kitchen':(2.27,-.55,.14),'anchor_toilet':(-2.82,.81,.14),'anchor_lamp':(-2.6,1.75,2.8)})
 return root

def garden(b):
 R=random.Random(sum(map(ord,b['title'])));root=empty('GARDEN_ROOT',(0,0,0));typ=b['motif']
 E('landscape_soil',(0,0,-.29),(3.85,3.50,.39),'soil',root,nseg=48)
 E('landscape_soft_mound',(0,0,.015),(3.80,3.42,.155),'moss' if typ!='pine' else 'snow',root,nseg=48)
 # Smooth, walkable center path and a hand-built nook corners.
 for j in range(12):
  t=j/11;x=-.25+.60*sin(t*pi);y=-2.86+t*5.25
  E('stepping_stone',(x,y,.14),(.39,.25,.061),'rock' if j%2 else 'floor3',root,rot=(0,0,.18*cos(j)),nseg=16)
 for j,(x,y,sc) in enumerate([(-2.85,1.75,1.12),(2.68,1.9,.94),(-3.08,-1.65,.75),(3.1,-.63,.66)]):
  if typ=='daisy':
   for k in range(8):
    xx=x+R.uniform(-.45,.45);yy=y+R.uniform(-.4,.4);h=R.uniform(.22,.59)
    T('meadow_daisy_stem',[(xx,yy,.12),(xx+.035,yy,h)],[.02,.008],'green',root,6);flower(root,(xx+.035,yy,h),.10)
   E('meadow_grass_mound',(x,y,.15),(.57,.48,.13),'green2',root)
  elif typ=='crystal':tree(root,(x,y,.14),sc,'crystal',j);crystals(root,(x+.40,y-.17,.13),sc)
  else:tree(root,(x,y,.14),sc,typ,j)
 # Biome-specific water feature and seating geometry.
 if typ=='coral':
  E('tidal_pool',(1.65,.80,.16),(1.04,.89,.075),'water',root,nseg=32);ring('shell_pool_edge',(1.65,.80,.19),.93,.11,'pearl',root,(1,.86,1))
  for j in range(8):E('smooth_shell',(1.65+.95*cos(j*pi/4),.80+.83*sin(j*pi/4),.31),(.16,.16,.12),'pearl',root,nseg=12)
 elif typ=='cloud':
  E('floating_cloud_pool',(1.55,.86,.27),(1.08,.80,.26),'cloud',root,nseg=32);E('mirror_of_sky',(1.55,.86,.46),(.76,.59,.035),'water',root,nseg=32)
  for j in range(8):E('cloud_pool_lobe',(1.55+.79*cos(j*pi/4),.86+.62*sin(j*pi/4),.39),(.24,.23,.17),'cloud',root)
 elif typ=='crystal':
  E('oasis_pool',(1.64,.85,.155),(1.04,.89,.065),'water',root,nseg=32);ring('sandstone_pool_edge',(1.64,.85,.20),.97,.10,'rock',root,(1,.84,1));crystals(root,(2.15,1.23,.20),.82)
 else:
  E('stone_birdbath_foot',(1.60,.85,.26),(.31,.28,.21),'rock',root)
  C('fountain_column',(1.60,.85,.38),.18,.52,'rock',root,.25)
  E('fountain_basin',(1.60,.85,.61),(.65,.61,.16),'rock',root,nseg=32);ring('fountain_rim',(1.60,.85,.73),.59,.079,'pearl',root)
  E('fountain_water',(1.60,.85,.71),(.54,.54,.035),'water',root,nseg=32)
  for j in range(4):
   d=animated('water_droplet_'+str(j),(1.60+.14*cos(j*2*pi/4),.85+.14*sin(j*2*pi/4),.96+.12*j),root,'float',.12,j*.3)
   E('water_drop',(0,0,0),(.045,.045,.071),'water',d,nseg=12)
 # Garden bench and three raised beds, with anchors in front rather than inside.
 for x in (-2.47,-1.19):
  T('bench_leg',[(x,1.80,.14),(x,1.80,.39),(x,1.75,.49)],[.087,.08,.07],'wood',root)
 B('bench_seat',(-1.82,1.78,.53),(.80,.31,.095),'wood',root,.065)
 T('bench_back',[(-2.56,2.04,.72),(-1.9,2.09,.95),(-1.13,2.04,.77)],[.075,.085,.075],'wood',root)
 for j,(x,y) in enumerate([(-2.22,-.57),(-2.1,-1.78),(2.36,-1.55)]):
  E('raised_bed_soil',(x,y,.21),(.49,.41,.13),'soil',root,nseg=24);ring('raised_bed_border',(x,y,.22),.46,.06,'wood' if typ!='crystal' else 'rock',root,(1,.85,1))
  for k in range(4):
   a=k*pi/2;xx=x+.23*cos(a);yy=y+.21*sin(a)
   if typ in ('fern','glow','maple'):fungus(root,(xx,yy,.35),.075+.013*k,typ=='glow')
   elif typ=='crystal':crystals(root,(xx,yy,.34),.35)
   else:T('bed_stem',[(xx,yy,.29),(xx+.02,yy,.47)],[.017,.006],'green',root,6);flower(root,(xx+.02,yy,.48),.075,'flower' if typ!='coral' else 'petal')
 # Environment landmarks: roots bridge, meadow wind vane, shell sculpture, lantern constellation,
 # cloud stepping lobes, amber leaf arch, alpine lanterns, desert crystalline obelisk.
 if typ in ('fern','maple'):
  T('old_root_bridge',[(-2.6,2.54,.18),(-1.8,2.58,.65),(-.95,2.62,.70),(-.18,2.57,.20)],[.16,.17,.16,.13],'bark',root,12)
  for j in range(6):fungus(root,(-2.7+.35*j,2.75,.19),.10,False)
 elif typ=='glow':
  for j in range(7):
   g=animated('firefly_'+str(j),(-2.6+.64*j,2.35,1.02+.22*sin(j)),root,'float',.16,j)
   E('firefly_light',(0,0,0),(.038,.038,.038),'light',g,nseg=10)
 elif typ=='pine':
  for x in (-2.5,.1,2.55):
   C('lantern_post',(x,2.54,.63),.07,1.15,'wood',root);lantern(root,(x,2.48,1.45),'alpine_lantern_'+str(x))
 elif typ=='daisy':
  C('wind_vane_pole',(2.45,2.31,.8),.05,1.5,'wood',root);g=animated('windmill',(2.45,2.28,1.6),root,'spin',1,0)
  for j in range(4):
   a=j*pi/2;L('windmill_sail',g,(0,0,0),(.43*cos(a),0,.43*sin(a)),.12,'linen',.026)
 elif typ=='cloud':
  for j in range(5):E('floating_island_cloud',(-2.4+j*1.18,2.7,1.55+.35*sin(j)),(.65,.43,.32),'cloud',root)
 elif typ=='crystal':crystals(root,(-1.05,2.55,.16),1.9)
 else:
  E('pearl_shell_sculpture',(0,2.56,.60),(.50,.32,.54),'pearl',root,nseg=24)
  for j in range(7):
   a=-pi*.43+j*pi*.145;T('shell_scallop',[(0,2.30,.26),(.42*sin(a),2.27,.66),(.39*sin(a),2.29,1.02-.14*abs(sin(a)))],[.04,.045,.026],'gold',root,7)
 # pollen/fireflies, small plants and edge stones, stay outside traversable center.
 for j in range(12):
  a=2*pi*j/12;x=3.16*cos(a);y=2.68*sin(a)
  if typ in ('fern','maple','glow'):fungus(root,(x,y,.12),.11+.035*(j%3),typ=='glow')
  elif typ=='pine':E('snow_rock',(x,y,.18),(.22,.18,.16),'snow',root,nseg=12)
  elif typ=='crystal':crystals(root,(x,y,.11),.38)
  else:flower(root,(x,y,.32),.11,'petal' if typ=='coral' else 'flower')
 if not A:
  for j in range(5):
   g=animated('ambient_glimmer_'+str(j),(-2.2+j*.94,2.1,1.02+.18*sin(j)),root,'float',.12,j*.68)
   E('floating_mote',(0,0,0),(.032,.032,.041),'pearl' if typ=='cloud' else 'light',g,nseg=10)
 marks(root,{'anchor_spawn':(0,-2.55,.18),'anchor_photo':(0,-.55,.18),'anchor_fountain':(1.22,.44,.18),'anchor_bench':(-1.82,1.06,.18),'anchor_garden_bed_1':(-1.63,-.52,.18),'anchor_garden_bed_2':(-1.55,-1.63,.18),'anchor_garden_bed_3':(1.70,-1.44,.18),'anchor_exit':(0,-2.91,.18),'anchor_camera':(.30,-5.0,2.65),'anchor_play':(0,-.25,.18)})
 return root

def ambient():
 # Art-specific, looping transforms. Do not animate static architecture or an anchor.
 c={'times':[],'nodes':{o.name:{'translation':[],'rotation':[],'scale':[]} for o,k,a,p in A}}
 for i in range(49):
  t=i/48;ph=2*pi*t;c['times'].append(round(t*12,6))
  for o,k,a,p in A:
   l=o.location.copy();s=o.scale.copy();r=o.rotation_euler.copy()
   if k=='sway':r.y+=a*sin(ph+p);r.x+=a*.5*sin(ph+p*1.2)
   elif k=='float':l.z+=a*sin(ph+p);l.x+=a*.4*cos(ph+p)
   elif k=='spin':r.y+=ph
   else:r.z+=a*sin(ph+p)
   q=r.to_quaternion();rec=c['nodes'][o.name];rec['translation'].append((l.x,l.z,-l.y));rec['rotation'].append((q.x,q.z,-q.y,q.w));rec['scale'].append((s.x,s.z,s.y))
 return {'AmbientLoop':c}
def merge_static(root):
 # Flatten rigid décor into material batches while preserving animated parents and anchors.
 # Evaluated geometry includes bevel/subdivision and preserves UVs + vertex colors.
 bpy.context.view_layer.update()
 live={o for o,_,_,_ in A};groups={}
 for o in list(bpy.context.scene.objects):
  if o.type!='MESH':continue
  parent=o.parent
  while parent and parent not in live and parent!=root:parent=parent.parent
  parent=parent or root
  if len(o.data.materials)!=1:continue
  m=o.data.materials[0]
  groups.setdefault((parent,m),[]).append(o)
 deps=bpy.context.evaluated_depsgraph_get()
 for (parent,m),objs in groups.items():
  if len(objs)<2:continue
  # Join copies of evaluated meshes; each shares one material and parent transform.
  copies=[]
  inv=parent.matrix_world.inverted()
  for o in objs:
   data=bpy.data.meshes.new_from_object(o.evaluated_get(deps),preserve_all_data_layers=True,depsgraph=deps)
   data.transform(inv@o.matrix_world);co=bpy.data.objects.new('batch_part',data);bpy.context.collection.objects.link(co);co.parent=parent;copies.append(co)
  for o in objs:bpy.data.objects.remove(o,do_unlink=True)
  bpy.ops.object.select_all(action='DESELECT')
  for co in copies:co.select_set(True)
  bpy.context.view_layer.objects.active=copies[0];bpy.ops.object.join();o=bpy.context.object;o.name='batch_'+parent.name+'_'+m.name
  # Prevent redundant material slots (join can create one slot per mesh).
  if len(o.data.materials)>1:
   for p in o.data.polygons:p.material_index=0
   while len(o.data.materials)>1:o.data.materials.pop(index=len(o.data.materials)-1)

def build_all(selection):
 # Selection can be all, a biome id, or comma-separated exact world IDs.
 items=[(place,k) for k in BIOMES for place in ('home','garden','care')]
 if selection!='all':items=[(p,k) for p,k in items if k in selection.split(',') or p+'_'+k in selection.split(',')]
 for place,k in items:
  clean();b=BIOMES[k];pal(b);root=garden(b) if place=='garden' else home(b,place=='care')
  anim=ambient()
  merge_static(root)
  export(ROOT/'world'/f'{place}_{k}.glb',anim)
def build_egg():
 b=BIOMES['mistwood'];pal(b);root=empty('EGG_ROOT',(0,0,0));root.scale=(.63,)*3
 shell=material('egg_shell','#E8D9A9',.86,'stone',vertex=True);inner=material('egg_inner','#F8E9BB',.73,'shell')
 top=empty('egg_upper_shell',(0,0,0),root);bottom=empty('egg_lower_shell',(0,0,0),root);heart=empty('egg_heart',(0,0,.42),root)
 for name,part,upper in [('upper_shell',top,True),('lower_shell',bottom,False)]:
  n=48;nr=18;vs=[];fs=[];cols=[];uvs=[]
  for i in range(nr+1):
   t=i/nr
   for j in range(n+1):
    b=2*pi*j/n;seam=.025*sin(b*9)+.013*sin(b*17);a=(seam+(pi/2-seam)*t) if upper else (-pi/2+(seam+pi/2)*t)
    r=.43*cos(a)*(1-.19*sin(a));z=.57+.55*sin(a);vs.append((r*cos(b),r*sin(b),z));uvs.append((j/n,t))
    c=rgb('#E7D7AE');speck=max(0,sin(b*15+a*28)*cos(a*22-b*17)-.50)*1.6;cols.append(blend(c,rgb('#A7895B'),speck*.56))
  for i in range(nr):
   for j in range(n):a=i*(n+1)+j;fs.append((a,a+1,a+n+2,a+n+1))
  o=mesh_uv(name,vs,fs,shell,part,uvs,cols);mod=o.modifiers.new('shell_thickness','SOLIDIFY');mod.thickness=.022
 E('warm_core',(0,0,0),(.31,.31,.40),'light',heart,nseg=24);heart.scale=(.001,)*3
 # GLTF animation clips for the web birth choreography. Root stays on bed.
 nodes=[root,top,bottom,heart];rest={o:(o.location.copy(),o.rotation_euler.copy(),o.scale.copy()) for o in nodes};out={}
 for name,dur in [('Idle',3),('Warm',1.8),('Wiggle',1.6),('Hatch',3.2)]:
  c={'times':[],'nodes':{o.name:{'translation':[],'rotation':[],'scale':[]} for o in nodes}}
  for i in range(33):
   t=i/32;a=2*pi*t;env=sin(pi*t)**2
   for o,(l,r,s) in rest.items():o.location=l;o.rotation_euler=r;o.scale=s
   if name=='Idle':root.rotation_euler.y=.014*sin(a)
   elif name=='Warm':root.rotation_euler.y=.045*sin(a*2)*env;root.scale*=1+.023*env
   elif name=='Wiggle':root.rotation_euler.y=.24*sin(a*3)*env;root.rotation_euler.x=.09*sin(a*2)*env
   else:
    u=smooth01((t-.35)/.65);root.rotation_euler.y=.12*sin(a*4)*(1-u)*env;top.location.z=.5*u;top.location.x=.36*u;top.rotation_euler.y=.83*u;bottom.location.x=-.19*u;bottom.rotation_euler.y=-.55*u;heart.scale=(.64*u+.001,)*3
   c['times'].append(round(t*dur,6))
   for o in nodes:
    l=o.location;s=o.scale;q=o.rotation_euler.to_quaternion();r=c['nodes'][o.name];r['translation'].append((l.x,l.z,-l.y));r['rotation'].append((q.x,q.z,-q.y,q.w));r['scale'].append((s.x,s.z,s.y))
  out[name]=c
 for o,(l,r,s) in rest.items():o.location=l;o.rotation_euler=r;o.scale=s
 export(ROOT/'props'/'egg.glb',out)
