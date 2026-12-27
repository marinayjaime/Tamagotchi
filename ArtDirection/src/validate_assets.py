"""Structural validation of the published GLB assets and generation of integration manifest."""
import hashlib, json, math, struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
forms=json.loads((ROOT/'src/forms.json').read_text())['forms']
expected=set('Idle Walk Run Happy Sad Sleep Eat Drink Pet Sick Wave Jump Dance Bathe Curious Evolve Wake Blink Reject'.split())
loops=set('Idle Walk Run Sleep Eat Drink Sick Dance Bathe AmbientLoop'.split())
def validate(path,clips):
 raw=path.read_bytes();assert raw[:4]==b'glTF';v,n=struct.unpack_from('<II',raw,4);assert v==2 and n==len(raw)
 l,ty=struct.unpack_from('<II',raw,12);assert ty==0x4e4f534a
 d=json.loads(raw[20:20+l]);p=20+l
 bl,bt=struct.unpack_from('<II',raw,p);assert bt==0x004e4942;buf=raw[p+8:p+8+bl];assert len(buf)==bl
 assert d['buffers'][0]['byteLength']<=bl
 views=d['bufferViews'];acc=d['accessors'];nodes=d['nodes']
 names={x.get('name') for x in nodes}
 for b in views:assert b.get('byteOffset',0)+b['byteLength']<=len(buf)
 comp={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};width={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
 for a in acc:
  if 'bufferView' in a:
   b=views[a['bufferView']];step=b.get('byteStride',comp[a['componentType']]*width[a['type']])
   assert a.get('byteOffset',0)+max(0,a['count']-1)*step+comp[a['componentType']]*width[a['type']]<=b['byteLength']
 def floats(idx):
  a=acc[idx];b=views[a['bufferView']];assert a['componentType']==5126
  o=b.get('byteOffset',0)+a.get('byteOffset',0);w=width[a['type']]
  ff=struct.unpack_from('<'+'f'*(a['count']*w),buf,o)
  assert all(math.isfinite(x) for x in ff)
  return [ff[i:i+w] for i in range(0,len(ff),w)]
 triangles=0
 for m in d.get('meshes',[]):
  for prim in m['primitives']:
   assert 'POSITION' in prim['attributes']
   if 'indices' in prim: triangles+=acc[prim['indices']]['count']//3
   else:triangles+=acc[prim['attributes']['POSITION']]['count']//3
 anims=d.get('animations',[]);assert {a['name'] for a in anims}==clips,(path,[a['name'] for a in anims])
 result={};loop_report=[]
 for a in anims:
  seen=set();dur=0;dynamic=0
  for c in a['channels']:
   n=c['target']['node'];pk=c['target']['path'];assert 0<=n<len(nodes);assert (n,pk) not in seen;seen.add((n,pk))
   s=a['samplers'][c['sampler']];t=floats(s['input']);o=floats(s['output'])
   assert len(t)==len(o);assert all(t[i][0]<t[i+1][0] for i in range(len(t)-1))
   assert len(o[0])== (4 if pk=='rotation' else 3)
   if pk=='rotation': assert all(abs(sum(v*v for v in x)-1)<.001 for x in o)
   if any(any(abs(x-y)>1e-4 for x,y in zip(o[0],v)) for v in o[1:]):dynamic+=1
   dur=max(dur,t[-1][0])
   if a['name'] in loops:
    if pk=='rotation':diff=abs(1-abs(sum(x*y for x,y in zip(o[0],o[-1]))))
    else:diff=max(abs(x-y) for x,y in zip(o[0],o[-1]))
    if diff>.002:loop_report.append(f"{a['name']}:{nodes[n].get('name')}:{pk}:{diff:.3f}")
  assert dynamic>0,(path,a['name'])
  result[a['name']]={'durationSeconds':round(dur,3),'channels':len(a['channels']),'movingChannels':dynamic,'loop':a['name'] in loops}
 return {'file':str(path.relative_to(ROOT)),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),
 'vertices':sum(acc[p['attributes']['POSITION']]['count'] for m in d['meshes'] for p in m['primitives']),
 'triangles':triangles,'meshCount':len(d['meshes']),'nodes':len(nodes),'materials':len(d['materials']),
 'attachments':sorted(s for s in names if s.startswith('socket_') or s.startswith('anchor_')),
 'animations':result,'loopEndpointWarnings':loop_report}
manifest={'schemaVersion':1,'generator':'Blender 4.3.2 and glTF 2.0','coordinateSystem':'glTF right-handed +Y up, creature faces +Z; root at feet',
'creatures':[],'worlds':[]}
assert len(forms)==33 and len({f['id'] for f in forms})==33
for f in forms:
 r=validate(ROOT/'models'/f"{f['id']}.glb",expected)
 assert set(r['attachments'])=={'socket_head','socket_face','socket_neck','socket_back','socket_hand_L','socket_hand_R'}
 r.update({'formID':f['id'],'lineage':f['lineage'],'tier':f['tier'],'from':f['from'],'look':f['look']})
 manifest['creatures'].append(r)
for id in ['home','garden']:
 r=validate(ROOT/'world'/f'{id}_diorama.glb',{'AmbientLoop'});r.update({'id':id});manifest['worlds'].append(r)
(ROOT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print(f"Verified {len(manifest['creatures'])} creature meshes, {sum(len(x['animations']) for x in manifest['creatures'])} creature clips, {len(manifest['worlds'])} animated environments.")
print('Triangles per creature:',min(x['triangles'] for x in manifest['creatures']),max(x['triangles'] for x in manifest['creatures']))
print('World triangles:',[(x['id'],x['triangles']) for x in manifest['worlds']])
warn=[(x.get('formID',x.get('id')),x['loopEndpointWarnings']) for x in manifest['creatures']+manifest['worlds'] if x['loopEndpointWarnings']]
print('Endpoint warnings:',warn[:4])
