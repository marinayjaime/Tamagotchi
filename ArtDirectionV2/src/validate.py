"""Structural and content acceptance gate; creates manifest only if every file passes.
Also records hashes, actual geometry/texture/animation counts and compatibility anchors."""
import hashlib,json,math,struct,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
forms=json.loads((ROOT/'src/forms.json').read_text())['forms']
BIOMES='mistwood dewmeadow pearlcove starlitgrove cloudisles amberwood snowlantern crystaloasis'.split()
NEEDED=set('Idle Walk Run Happy Sad Sleep Eat Drink Pet Sick Wave Jump Dance Bathe Curious Evolve Wake Blink Reject Birth Talk Sit LookAround'.split())
LOOPS=set('Idle Walk Run Sleep Eat Drink Sick Dance Bathe AmbientLoop'.split())
SOCKETS=set('socket_head socket_face socket_neck socket_back socket_hand_L socket_hand_R'.split())
HOME=set('anchor_spawn anchor_bed anchor_food anchor_water anchor_play anchor_petting anchor_exit anchor_photo anchor_camera anchor_bath anchor_kitchen anchor_toilet'.split())
GARDEN=set('anchor_spawn anchor_photo anchor_fountain anchor_bench anchor_garden_bed_1 anchor_garden_bed_2 anchor_garden_bed_3 anchor_exit anchor_camera anchor_play'.split())
COMP={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};WIDTH={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def decode(path):
 raw=path.read_bytes()
 assert raw[:4]==b'glTF' and struct.unpack_from('<II',raw,4)==(2,len(raw)),path
 n,ty=struct.unpack_from('<II',raw,12);assert ty==0x4e4f534a
 d=json.loads(raw[20:20+n]);off=20+n;bl,bt=struct.unpack_from('<II',raw,off);buf=raw[off+8:off+8+bl];assert bt==0x004e4942 and len(buf)==bl
 assert len(d['buffers'])==1 and d['buffers'][0]['byteLength']<=bl
 return raw,d,buf
def validate(path,clips,required,kind):
 raw,d,buf=decode(path);views=d['bufferViews'];acc=d['accessors'];nodes=d['nodes'];materials=d.get('materials',[])
 names={x.get('name') for x in nodes}
 assert required<=names,(path,required-names)
 for v in views:assert v.get('byteOffset',0)+v['byteLength']<=len(buf)
 for a in acc:
  assert a['count']>0
  if 'bufferView' in a:
   v=views[a['bufferView']];step=v.get('byteStride',COMP[a['componentType']]*WIDTH[a['type']])
   assert a.get('byteOffset',0)+(a['count']-1)*step+COMP[a['componentType']]*WIDTH[a['type']]<=v['byteLength'],path
 def floats(idx):
  a=acc[idx];v=views[a['bufferView']];assert a['componentType']==5126
  o=v.get('byteOffset',0)+a.get('byteOffset',0);w=WIDTH[a['type']]
  ff=struct.unpack_from('<'+'f'*(a['count']*w),buf,o);assert all(math.isfinite(x) for x in ff)
  return [ff[i:i+w] for i in range(0,len(ff),w)]
 triangles=vertices=primitives=0
 for mesh in d['meshes']:
  for p in mesh['primitives']:
   assert 'POSITION' in p['attributes'];pos=acc[p['attributes']['POSITION']]
   assert pos['count']>=3
   vertices+=pos['count'];triangles+=acc[p['indices']]['count']//3 if 'indices' in p else pos['count']//3;primitives+=1
   if 'material' in p:
    m=materials[p['material']]
    if m.get('normalTexture') or m.get('pbrMetallicRoughness',{}).get('baseColorTexture'):assert 'TEXCOORD_0' in p['attributes'],(path,mesh.get('name'),'texture without UV')
 assert triangles>1000
 for im in d.get('images',[]):
  v=views[im['bufferView']];off=v.get('byteOffset',0);b=buf[off:off+v['byteLength']]
  assert b.startswith(b'\x89PNG\r\n\x1a\n') or b.startswith(b'\xff\xd8'),(path,im.get('name'))
 assert len(d.get('images',[]))>=1,(path,'missing embedded maps')
 anims=d.get('animations',[]);assert {a['name'] for a in anims}==clips,(path,clips-{a['name'] for a in anims})
 result={};warnings=[]
 for a in anims:
  seen=set();dur=0;dynamic=0
  for c in a['channels']:
   n=c['target']['node'];pk=c['target']['path'];assert 0<=n<len(nodes) and (n,pk) not in seen;seen.add((n,pk))
   s=a['samplers'][c['sampler']];t=floats(s['input']);o=floats(s['output'])
   assert len(t)==len(o);assert all(t[i][0]<t[i+1][0] for i in range(len(t)-1))
   assert len(o[0])==(4 if pk=='rotation' else 3)
   if pk=='rotation':assert all(abs(sum(v*v for v in x)-1)<.001 for x in o)
   if any(any(abs(x-y)>1e-4 for x,y in zip(o[0],v)) for v in o[1:]):dynamic+=1
   dur=max(dur,t[-1][0])
   loop=(a['name'] in LOOPS and not(kind=='egg' and a['name']!='Idle'))
   if loop:
    diff=abs(1-abs(sum(x*y for x,y in zip(o[0],o[-1])))) if pk=='rotation' else max(abs(x-y) for x,y in zip(o[0],o[-1]))
    if diff>.002:warnings.append(f"{a['name']}:{nodes[n].get('name')}:{pk}:{diff:.3f}")
  assert dynamic>0,(path,a['name'])
  result[a['name']]={'durationSeconds':round(dur,3),'channels':len(a['channels']),'movingChannels':dynamic,'loop':a['name'] in LOOPS}
 assert not warnings,(path,warnings[:5])
 return {'file':str(path.relative_to(ROOT)),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'vertices':vertices,'triangles':triangles,'meshCount':len(d['meshes']),'drawPrimitives':primitives,'nodes':len(nodes),'materials':len(materials),'embeddedImages':len(d['images']),'attachments':sorted(s for s in names if s.startswith(('socket_','anchor_'))),'animations':result,'loopEndpointWarnings':warnings}
def main():
 m={'schemaVersion':1,'generator':'Blender 4.3.2, NIDO Cozy V2 workshop','coordinateSystem':'glTF right-handed +Y up, creature faces +Z; root at feet','creatures':[],'worlds':[],'props':[]}
 assert len(forms)==33 and len({f['id'] for f in forms})==33
 for f in forms:
  r=validate(ROOT/'models'/f"{f['id']}.glb",NEEDED,SOCKETS,'creature');r.update({'formID':f['id'],'lineage':f['lineage'],'tier':f['tier'],'from':f['from'],'look':f['look']});m['creatures'].append(r)
 for biome in BIOMES:
  for place in ('home','garden','care'):
   id=place+'_'+biome;r=validate(ROOT/'world'/f'{id}.glb',{'AmbientLoop'},GARDEN if place=='garden' else HOME,'world');r.update({'id':id,'biome':biome,'place':place,'runtimePlace':place if place!='care' else None});m['worlds'].append(r)
 r=validate(ROOT/'props'/'egg.glb',{'Idle','Warm','Wiggle','Hatch'},{'egg_upper_shell','egg_lower_shell','egg_heart'},'egg');r['id']='egg';m['props'].append(r)
 assert len({x['sha256'] for x in m['creatures']+m['worlds']+m['props']})==58
 assert all(x['bytes']<6_000_000 for x in m['worlds'])
 for place in ('home','garden'):
  original=next(x for x in m['worlds'] if x['id']==place+'_mistwood')
  alias=dict(original,id=place,aliasOf=original['id']);m['worlds'].append(alias)
 (ROOT/'manifest.json').write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
 report={'status':'pass','forms':len(m['creatures']),'creatureClips':sum(len(x['animations']) for x in m['creatures']),'biomes':len(BIOMES),'worlds':len([x for x in m['worlds'] if not x.get('aliasOf')]),'props':len(m['props']),'propClips':len(r['animations']),'totalBytes':sum(x['bytes'] for x in m['creatures']+m['worlds']+m['props'] if not x.get('aliasOf')),'modelTriangleRange':[min(x['triangles'] for x in m['creatures']),max(x['triangles'] for x in m['creatures'])],'worldTriangleRange':[min(x['triangles'] for x in m['worlds']),max(x['triangles'] for x in m['worlds'])],'checks':['GLB headers and buffer bounds','exact form IDs','anchors and sockets','embedded PBR images and UVs','23 distinct named motions per creature','nontrivial transform channels and quaternion normalization','continuous loop endpoints','24 biome-specific worlds','egg shell parts','unique file hashes'],'note':'Structural validation, not a measured FPS or visual approval.'}
 (ROOT/'validation.json').write_text(json.dumps(report,indent=2)+'\n')
 print(json.dumps(report,indent=2))
if __name__=='__main__':main()
