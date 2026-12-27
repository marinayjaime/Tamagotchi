"""Generate nine individually sculpted, high-detail evolution studies from V3 catalog.
The source is NOT a mobile runtime GLB. Stage-specific morphology follows catalog IDs.
Run: blender -b -t 3 --python build_evolution_studies.py -- brumal|nacar|lucero
"""
import bpy, math, sys, json, random
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi,sqrt
exec((Path(__file__).parent/'sculpt_utils.py').read_text())
lineage=sys.argv[-1];assert lineage in ('brumal','nacar','lucero')
forms=[x for x in json.loads((OUT.parent/'Scope/forms.json').read_text())['forms'] if x['lineage']==lineage and x['tier']!='neonatal']
def smooth(t):t=max(0,min(1,t));return t*t*(3-2*t)
def sgnpow(x,p):return math.copysign(abs(x)**p,x)
def sweep(name,points,rads,m,parent):
 p=cat(points,10);rs=[]
 for i in range(len(p)):
  u=i/(len(p)-1)*(len(rads)-1);j=int(u);v=u-j;rs.append(rads[j]*(1-v)+rads[min(j+1,len(rads)-1)]*v)
 return tube(name,p,rs,m,parent,16,.035,1)
def fin(name,origin,tip,width,material,parent,bend=.09):
 o=empty(name,origin,parent);axis=Vector(tip);n=axis.normalized();side=Vector((0,-1,0)).cross(n).normalized()
 if side.length<.05:side=Vector((1,0,0))
 norm=n.cross(side).normalized()
 verts=[];faces=[];N=35;M=18
 for j in range(N+1):
  t=j/N;w=width*max(.001,sin(pi*t))**.67*(.74+.32*t)
  for i in range(M+1):
   a=2*pi*i/M;v=axis*t+side*(w*cos(a))+norm*(.37*w*sin(a)+bend*sin(pi*t));verts.append(tuple(v))
 for j in range(N):
  for i in range(M):k=j*(M+1)+i;faces.append((k,k+1,k+M+2,k+M+1))
 mesh(name+' sculpted soft surface',verts,faces,material,o)
 return o
def star(name,loc,rad,m,parent,rot=pi/2):
 vs=[];faces=[]
 for y in (-.010,.010):
  for i in range(10):
   a=rot+i*pi/5;r=rad*(1 if i%2==0 else .44);vs.append((r*cos(a),y,r*sin(a)))
 faces=[tuple(range(9,-1,-1)),tuple(range(10,20))]+[(i,(i+1)%10,(i+1)%10+10,i+10) for i in range(10)]
 o=mesh(name,vs,faces,m,parent);o.location=loc;b=o.modifiers.new('rounded soft edge','BEVEL');b.width=.006;b.segments=2
 return o
def evolve(f,stage,x):
 l=f['look'];id=f['id'];R=random.Random(310+stage*19+len(id));forest=lineage=='brumal';water=lineage=='nacar';cel=lineage=='lucero'
 # Individual art direction per stage. Every stage changes head-to-body proportions and shoulder/limb silhouette.
 # Palette uses existing catalogue colors, with continuous warm pigment.
 base=srgb(l['base']);belly=srgb(l['belly']);accent=srgb(l['accent']);detail=srgb(l['detail']);base=mix(base,detail,.32 if forest else .21);cream=mix(belly,srgb('#e5cbaa'),.22);dark=mix(base,detail,.63)
 cols=[dark,mix(base,detail,.3),base,mix(base,belly,.34),belly,cream,mix(accent,belly,.4),accent,detail]
 mats=[]
 for i,c in enumerate(cols):
  m=mat(id+' plush pigment '+str(i),c,.87);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Sheen Weight'].default_value=.31;p.inputs['Sheen Roughness'].default_value=.62;mats.append(m)
 coat=mat(id+' continuous painted coat',base,.86);p=coat.node_tree.nodes.get('Principled BSDF');a=coat.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='Pigment';coat.node_tree.links.new(a.outputs['Color'],p.inputs['Base Color']);p.inputs['Sheen Weight'].default_value=.30;p.inputs['Subsurface Weight'].default_value=.05
 root=empty(id+' — editable evolution sculpt',(x,0,.03));root['formID']=id;root['tier']=f['tier'];root['lineage']=lineage;root['sourceCatalogScale']=l['scale'];root['purpose']='High-detail art study, no runtime rig'
 root.rotation_euler.z=[-.19,.18,-.25][stage-1]
 # ratios grow more upright and defined. Relative head dimensions deliberately decrease.
 bodyw=(.60,.67,.73)[stage-1]*(1.02 if forest else .96 if water else .95)
 bodyh=(.61,.71,.86)[stage-1]*(1.06 if water and stage==3 else 1)
 bodyz=(.64,.73,.85)[stage-1]
 headw=(.79,.79,.78)[stage-1];headh=(.72,.70,.68)[stage-1];headdepth=(.59,.57,.56)[stage-1]
 headz=(1.34,1.47,1.66)[stage-1]
 if water: headw*=.97;headh*=1.08
 head=empty('expressive head',(0,-.17,headz),root);head.rotation_euler=(.035,[-.10,.10,-.05][stage-1],-.035)
 def paint(v,part):
  x,y,z=v;front=smooth((-y-.03)/.43)
  if part=='head':
   mask=smooth((1.10-(x/(headw*.98))**2-((z+.23)/(headh*.82))**2)*1.8)*front
   c=mix(dark,base,smooth((z+headh)/(.9*headh)));c=mix(c,cream,mask*.94)
   b=math.exp(-((abs(x)-headw*.57)/.16)**2-((z+.31)/.15)**2)*front
   c=mix(c,mix(accent,cream,.32),b*.75)
   if forest:
    for xx,zz in ((-.19,.43),(.015,.49),(.22,.40)):
     k=math.exp(-((x-xx)/.047)**2-((z-zz)/.11)**2)*front;c=mix(c,cream,k*.85)
   if l['pattern'] in ('spots','freckles'):
    for sign in (-1,1):
     for i in range(4):
      xx=sign*(.39+.060*(i%2));zz=-.31+.077*(i//2);k=math.exp(-((x-xx)/.019)**2-((z-zz)/.020)**2)*front;c=mix(c,detail,k*.7)
   if cel:
    k=math.exp(-((x-.09)/.035)**2-((z-.47)/.095)**2)*front;c=mix(c,cream,k*.95)
  elif part=='body':
   mask=smooth((1.09-(x/(bodyw*.85))**2-((z+.08)/(bodyh*.89))**2)*2)*front;c=mix(base,belly,mask*.92)
   if water and stage==3:
    # iridescent, aligned scales hinted by continuous pigment rather than flat stickers.
    u=(x/bodyw)*12;w=(z/bodyh)*11;k=(cos(u*2*pi+pi*int(w))*.5+.5)*(cos(w*pi)*.5+.5);c=mix(c,mix(accent,belly,.35),k*.21*(1-mask))
   if cel:
    k=math.exp(-((x+.10)/.06)**2-((z-.08)/.20)**2)*front;c=mix(c,mix(cream,accent,.2),k*.60)
  else:c=mix(base,cream,smooth((.07-z)/.20)*smooth((.10-y)/.28)*.95)
  return c
 def sculpt(name,parent,origin,scale,part,nh,fur,pear,seed):
  rng=random.Random(seed);rx,ry,rz=scale;N=64;M=40;verts=[];cs=[];fa=[]
  def coord(a,b):
   t=sin(a);w=cos(a);k=1-pear*t+.025*sin(2*a)
   return Vector((rx*w*cos(b)*k*(1+.012*sin(3*b+4*a)),ry*w*sin(b)*(1-.05*t),rz*t))
  for j in range(M+1):
   for i in range(N+1):
    v=coord(-pi/2+j*pi/M,2*pi*i/N);verts.append(tuple(Vector(origin)+v));cs.append(paint(v,part))
  for j in range(M):
   for i in range(N):a=j*(N+1)+i;fa.append((a,a+1,a+N+2,a+N+1))
  o=mesh(name,verts,fa,coat,parent);v=o.data.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
  for i,c in enumerate(cs):v.data[i].color=(*c,1)
  g={i:[] for i in range(len(cols))}
  for i in range(nh):
   p=coord(math.asin(rng.uniform(-1,1)),2*pi*rng.random())
   if part=='head' and p.y<-.31 and (((abs(p.x)-headw*.46)/(.215-.01*stage))**2+((p.z+.09)/(.224-.01*stage))**2<1.12 or (p.x/.14)**2+((p.z+.34)/.10)**2<1):continue
   n=Vector((p.x/rx**2,p.y/ry**2,p.z/rz**2)).normalized();pos=Vector(origin)+p;c=paint(p,part);idx=min(range(len(cols)),key=lambda k:sum((cols[k][j]-c[j])**2 for j in range(3))+.004*rng.random());lean=Vector((rng.uniform(-.27,.27),rng.uniform(-.25,.25),-.80));lean-=n*lean.dot(n);le=fur*rng.uniform(.65,1.3)*(.73 if part=='head' and p.y<-.43 else 1)
   g[idx].append([pos-n*.003,pos+n*le*.55+lean*le*.17,pos+n*le*.83+lean*le*.54,pos+n*le+lean*le*.83])
  fur_mesh(name+' short coat strands',g,.0018,mats,parent)
  return o
 sculpt('body torso',root,(0,.11,bodyz),(bodyw,.58,bodyh),'body',18500,.029 if not water else .018,.11,30+stage)
 sculpt('head sculpt',head,(0,0,0),(headw,headdepth,headh),'head',30000,.031 if not water else .022,.12 if water else .09,41+stage)
 for sign in (-1,1):
  # adult posture: stronger legs and separated arms, not a rescaled baby.
  sculpt('weighted foot '+str(sign),root,(sign*(.33+.025*stage),-.22,.17+.018*stage),(.24+.015*stage,.30,.18+.015*stage),'foot',3800,.024,.05,60+int(sign)+stage*3)
  for j in range(3):ell('padded toe',(sign*(.33+.025*stage)+(j-1)*.075,-.48,.13),(.057,.065,.044),mats[5],root,seg=18,rings=12)
  if forest:
   a=empty('forelimb '+str(sign),(sign*(bodyw*.81),-.09,bodyz+.16),root);a.rotation_euler.y=sign*.28
   sculpt('soft articulated foreleg',a,(0,0,-.21),(.23,.24,.34+.04*stage),'foot',3200,.028,.08,80+int(sign)+stage*3)
 # natural dark iris eye surface, smaller ratio with maturity
 pupil=srgb('#121017');eyeC=srgb(l['eye']);eyeAmber=mix(eyeC,accent,.28);sclera=srgb('#f1e9d8')
 em=mat(id+' continuous glossy optical eye',eyeC,.14,coat=.45);ca=em.node_tree.nodes.new('ShaderNodeVertexColor');ca.layer_name='Iris';em.node_tree.links.new(ca.outputs['Color'],em.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
 lid=mat(id+' soft lid',mix(eyeC,base,.25),.88);smile=mat(id+' smile',mix(eyeC,srgb('#9a5c55'),.44),.76);tongue=mat(id+' lip','#de9993',.62)
 def fy(x,z):
  t=z/headh;w=sqrt(max(.05,1-t*t));return -headdepth*w*sqrt(max(.03,1-(x/(headw*w*(1-(.12 if water else .09)*t)))**2))
 ex=(.205,.195,.184)[stage-1];ez=(.220,.210,.193)[stage-1]
 if stage==3 and water:ez*=.92
 for sign in (-1,1):
  x=sign*headw*.46;z=-.09;y=fy(x,z);e=empty('eye '+str(sign),(x,y+.022,z),head);norm=Vector((x/headw**2,-.54/headdepth**2,z/headh**2)).normalized();e.rotation_euler=Vector((0,-1,0)).rotation_difference(norm).to_euler()
  ell('recessed lid',(0,.017,0),(ex+.010,.069,ez+.01),lid,e,seg=40,rings=24)
  N=108;M=44;verts=[];faces=[];cs=[]
  for j in range(M+1):
   r=.0001+.9999*j/M
   for i in range(N+1):
    a=2*pi*i/N;xx=r*cos(a);zz=r*sin(a);verts.append((xx*ex,-.018-.106*sqrt(max(0,1-r*r)),zz*ez));u=xx+sign*.095;v=zz-.03;rr=sqrt(u*u+v*v);a=math.atan2(v,u);fib=.4+.2*sin(a*79+rr*20)+.1*sin(a*47-rr*12);c=mix(pupil,mix(eyeC,eyeAmber,max(0,min(1,fib))),smooth((rr-.64)/.08));c=mix(c,eyeC,smooth((rr-.83)/.04)*.7);c=mix(c,sclera,smooth((rr-.92)/.10));cs.append(c)
  for j in range(M):
   for i in range(N):k=j*(N+1)+i;faces.append((k,k+N+1,k+N+2,k+1))
  o=mesh('painted iris surface',verts,faces,em,e);vc=o.data.color_attributes.new(name='Iris',type='FLOAT_COLOR',domain='POINT')
  for i,c in enumerate(cs):vc.data[i].color=(*c,1)
 ell('small nose',(0,fy(0,-.23)-.012,-.23),(.035,.025,.026),smile,head)
 ell('subtle friendly smile',(0,fy(0,-.34)-.017,-.34),(.076,.024,.036 if stage<3 else .026),smile,head)
 ell('little tongue',(0,fy(0,-.355)-.029,-.355),(.036,.012,.014),tongue,head)
 # individualized stage features
 leafmat=noise_mat(id+' leaf / fin material',l['detail'],l['base'],8,(2,2,2),.68,.22,4,.028)
 feature=noise_mat(id+' decorative accent',l['accent'],l['belly'],9,(2,2,2),.74,.19,4,.017)
 vein=mat(id+' fine detail',mix(accent,detail,.35),.67)
 pearl=mat(id+' soft pearl highlight',mix(belly,accent,.29),.57,coat=.17)
 if forest:
  if stage==1:
   # Hojuelo: long drooping leaf ears, not newborn crown. Broad, flexible leaf tail.
   for sign in (-1,1):leaf('long leaf ear',(sign*.57,.04,.35),(sign*1.04,-.03,.82),.24,leafmat,head,vein,.11,(0,-1,.3),.06)
   p=[(0,.01,.58),(-.035,.04,.84),(.16,.05,1.01),(.27,.03,1.03)]
   sweep('short new growing stem',p,[.06,.049,.03,.014],leafmat,head)
   leaf('small sprouting crown',(0,0,.65),(-.39,-.14,.91),.22,feature,head,vein,.08,(0,-.7,1),.05)
   leaf('broad leaf tail',(0,.51,.51),(.24,1.25,1.05),.28,leafmat,root,vein,.11,(0,0,1),.04)
  elif stage==2:
   # Helechín: forest fern plumes and petal collar. Fern fronds are individual lanceolate leaf surfaces.
   for sign in (-1,1):
    for k in range(3):
     a=empty('fern frond plume',(sign*.44,.03,.40),head);a.rotation_euler.y=sign*(-.32+.25*k)
     pts=cat([(0,0,0),(sign*.22,0,.23),(sign*.43,.02,.48),(sign*.57,.02,.67+.07*k)],9);sweep('fern flexible central stem',pts,[.037,.028,.017,.007],leafmat,a)
     for j in range(1,8):
      t=j/9;p=pts[int(t*(len(pts)-1))];length=.27*(1-t)*(.7+.5*sin(t*pi))
      for ss in (-1,1):leaf('individual fern leaflet',p,p+Vector((ss*length,.02, length*.60)),length*.39,leafmat,a,vein,.026,(0,-1,.1),.01,N=9,M=6)
   for i in range(12):
    a=i*2*pi/12;leaf('soft leafy shoulder ruff',(.32*cos(a),.30*sin(a),1.01),(.73*cos(a),.58*sin(a),.86),.17,feature if i%4==0 else leafmat,root,vein,.045,(0,0,1),.07,N=10,M=7)
   for i in range(3):leaf('tail fern plume',(0,.55,.49),((i-1)*.20,1.12,.95+.14*(i%2)),.16,leafmat,root,vein,.08,(0,0,1),.06,N=12,M=7)
  else:
   # Brumel: elder forest guardian, full shaggy botanical mane, long brows, split tuft ears.
   for sign in (-1,1):
    for i in range(3):
     a=empty('rounded fox leaf tuft',(sign*.55,.04,.31),head);a.rotation_euler.y=sign*(-.20+.14*i)
     sculpt('soft elongated ear tuft',a,(sign*.17,0,.28+.06*i),(.20,.15,.37+.045*i),'foot',1800,.035,.28,113+stage*8+i+int(sign))
    sweep('raised soft brow tuft',[(sign*.18,-.46,.21),(sign*.33,-.46,.29),(sign*.49,-.41,.27)],[.034,.046,.017],mats[2],head)
   for i in range(12):
    a=i*2*pi/12;loc=(.53*cos(a),.46*sin(a),1.04-.12*max(0,-sin(a)))
    tuft=empty('mane individual tuft',loc,root);tuft.rotation_euler=(.28*cos(a),-.31*sin(a),a)
    sculpt('shaggy velvet ruff',tuft,(0,0,-.07),(.20,.18,.28),'foot',1500,.048,.11,150+i)
   sculpt('large plush pom tail',root,(.02,.65,.59),(.34,.38,.35),'foot',5100,.060,.04,239)
 if water:
  for sign in (-1,1):
   g=empty('flipper appendage',(sign*.50,-.04,bodyz+.12),root)
   fin('elongate mobile fore flipper',(0,0,0),(sign*(.50+.10*stage),.03,-.33-.04*stage),.17+.025*stage,leafmat,g)
   g=empty('nacre branchial head crest',(sign*.55,.06,.33),head)
   if stage==1:
    for i in range(4):fin('growing coral gill lobe',(0,0,0),(sign*(.42+.04*i),.03,.40-.19*i),.11,feature,g)
   elif stage==2:
    for i in range(6):
     t=i/5;tip=(sign*(.42+.17*sin(t*pi)),.03+.09*t,.55-.76*t)
     fin('pearl fan gill lobe',(0,0,0),tip,.14,feature,g)
     linepts=[(0,-.021,0),(tip[0]*.55,-.037,tip[2]*.55),(tip[0]*.94,-.01,tip[2]*.94)];path('delicate pearl fan rib',linepts,.008,pearl,g)
   else:
    for i in range(7):
     t=i/6;tip=(sign*(.50+.17*sin(t*pi)),.10,.76-.99*t)
     fin('tall layered translucent crest lobe',(0,0,0),tip,.13+.04*sin(t*pi),feature,g)
     path('crest vein',[(0,-.02,0),(tip[0]*.54,-.055,tip[2]*.54),(tip[0]*.94,-.01,tip[2]*.94)],.009,pearl,g)
    # adult tactile whiskers, not human moustache
    for i in range(2):sweep('long tender sensory whisker',[(sign*.44,-.38,-.22),(sign*.69,-.47,-.28+i*.08),(sign*.85,-.44,-.15+i*.13)],[.025,.016,.006],pearl,head)
  if stage==1:
   for sign in (-1,1):sweep('fluid long ribbon tail',[(0,.50,.40),(sign*.15,.83,.57),(sign*.33,1.07,.75),(sign*.23,1.38,.69)],[.13,.14,.08,.019],leafmat,root)
  else:
   for i in range(5 if stage==2 else 7):
    n=5 if stage==2 else 7;j=(i-(n-1)/2)/((n-1)/2);fin('large sculpted tail fan',(0,.53,.42),(j*(.61+.09*stage),.79+.10*stage,.46+.35*(1-abs(j))),.20,feature if i%2 else leafmat,root)
   for i in range(11):
    a=i*2*pi/11;fin('delicate nacre collar frill',(.29*cos(a),.28*sin(a),bodyz+.34),(.41*cos(a),.38*sin(a),-.12),.12,pearl,root,.03)
 if cel:
  stem=mat(id+' soft antenna stem',mix(base,belly,.37),.78);glow=mat(id+' softly luminous antenna tip',l.get('glow','#FFE4AC'),.56,emit=.44)
  for sign in (-1,1):
   p=[(sign*.31,.04,.54),(sign*.41,.02,.80+.08*stage),(sign*.38,.01,1.04+.08*stage),(sign*(.43+.06*stage),-.02,1.16+.11*stage)]
   if stage>1:p.extend([(sign*(.64+.03*stage),-.02,1.11+.10*stage),(sign*.65,-.04,.99+.10*stage)])
   sweep('curled luminous antenna',p,[.055,.046,.036,.021] if stage==1 else [.055,.05,.043,.032,.024,.018],stem,head)
   ell('moon pearl antenna tip',p[-1],(.086,.08,.095),glow,head,seg=30,rings=18)
   g=empty('layered moth wing '+str(sign),(sign*.36,.18,bodyz+.25),root)
   for i in range(4+stage):
    t=i/(3+stage);tip=(sign*(.65+.12*stage*(.8+.2*sin(t*pi))),.12+.15*t,.44+.06*stage-t*(.93+.07*stage))
    fin('individual velvety wing lobe',(0,0,0),tip,.16+.018*stage,leafmat if i%2 else feature,g)
    path('wing delicate gilt vein',[(0,-.018,0),(tip[0]*.56,-.045,tip[2]*.56),(tip[0]*.91,-.017,tip[2]*.91)],.008,pearl,g)
    if i%2==0:ell('wing constellation dot',(tip[0]*.75,-.04,tip[2]*.75),(.040,.024,.041),glow,g,seg=16,rings=10)
  # star dust markings on chest, formed by colored tiny velvet stars and spots instead of floating graphic.
  for i,(xx,zz,rr) in enumerate(((-.22,.13,.06),(.075,.28,.085),(.23,-.09,.04),(-.08,-.19,.035))):
   ry=-.58*sqrt(max(.08,1-(xx/bodyw)**2-(zz/bodyh)**2))+.11
   star('tiny gold star chest mark',(xx,ry-.018,bodyz+zz),rr,pearl,root,rot=.65+i*.23)
  if stage<3:
   # comets progressively grow long plush tail plume with warm tip.
   pts=[(0,.49,.42),(.18,.76,.53),(.47,.99,.73),(.69,1.05,.95+.13*stage)]
   sweep('comet velvet tail plume',pts,[.20,.20,.16,.065],leafmat,root)
   ell('warm comet tail tip',pts[-1],(.12,.12,.17),glow,root,seg=26,rings=18)
  else:
   pts=[(0,.49,.42),(.21,.76,.51),(.64,.88,.69),(.83,.90,1.02),(.69,.86,1.32),(.40,.82,1.25),(.48,.79,1.04)]
   sweep('long curled constellation tail',pts,[.21,.19,.16,.14,.09,.055,.028],leafmat,root)
   ell('soft lantern tail pearl',pts[-1],(.10,.09,.11),glow,root,seg=24,rings=16)
   for i in range(9):
    a=i*2*pi/9;fin('fluffy moon collar',(.34*cos(a),.33*sin(a),bodyz+.39),(.28*cos(a),.28*sin(a),-.15),.13,pearl,root,.04)
 print('sculpted',id,'stage',stage,flush=True)
 return root
for stage,f in enumerate(forms,1):evolve(f,stage,(-3.15,0,3.15)[stage-1])
# portrait-quality studio sheets: real 3D high-poly sculpts only, no faux graphics.
floor=noise_mat('soft studio linen background','#b9ac9c','#d9cdb9',5,(2,2,2),.96,.14,3,.016)
block('seamless studio sweep',(0,0,-.12),(160,160,.24),floor,.09)
def area(n,p,target,power,size,color):
 d=bpy.data.lights.new(n,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color
 o=bpy.data.objects.new(n,d);bpy.context.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
area('large photographic warm softbox',(-5,-6,6),(0,0,1),900,4.5,(1,.88,.72))
area('white fill',(5,-4,4),(0,0,1),340,5,(.82,.88,1))
area('back rim',(0,4,6),(0,0,1),1100,5,(1,.88,.70))
bpy.ops.object.camera_add(location=(0,-12.4,4.0));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,1.40))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=10.4;bpy.context.scene.camera=cam
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=40;scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_threshold=.035;scene.cycles.use_denoising=False;scene.cycles.max_bounces=5;scene.world.color=(.095,.095,.095);scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=-.08
scene.render.resolution_x=1440;scene.render.resolution_y=650;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.filepath=str(OUT/('Evoluciones_'+lineage+'_V3.png'));scene.render.threads_mode='FIXED';scene.render.threads=3
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/('Evoluciones_'+lineage+'_V3.blend')),compress=True)
print('saved 3 evolution sculpts',lineage,flush=True)
bpy.ops.render.render(write_still=True)
