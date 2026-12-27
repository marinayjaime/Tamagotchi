"""Lossless GLB buffer-view deduplication (no special compression extension)."""
import json,struct,hashlib
from pathlib import Path
import sys
for p in map(Path,sys.argv[1:]):
 raw=p.read_bytes();n=struct.unpack_from('<I',raw,12)[0];doc=json.loads(raw[20:20+n]);off=20+n
 bl=struct.unpack_from('<I',raw,off)[0];buf=raw[off+8:off+8+bl];new=bytearray();views=[];remap={};seen={}
 for i,v in enumerate(doc['bufferViews']):
  assert v['buffer']==0 and 'extensions' not in v
  start=v.get('byteOffset',0);data=buf[start:start+v['byteLength']]
  key=(hashlib.sha256(data).digest(),v.get('byteStride'),v.get('target'),v['byteLength'])
  if key in seen:remap[i]=seen[key];continue
  new.extend(b'\x00'*((-len(new))%4));w=dict(v,byteOffset=len(new));new.extend(data)
  remap[i]=len(views);seen[key]=len(views);views.append(w)
 for a in doc['accessors']:
  if 'bufferView' in a:a['bufferView']=remap[a['bufferView']]
  if 'sparse' in a:
   for k in ['indices','values']:a['sparse'][k]['bufferView']=remap[a['sparse'][k]['bufferView']]
 for im in doc.get('images',[]):
  if 'bufferView' in im:im['bufferView']=remap[im['bufferView']]
 doc['bufferViews']=views;new.extend(b'\x00'*((-len(new))%4));doc['buffers'][0]['byteLength']=len(new)
 j=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode();j+=b' '*((-len(j))%4)
 data=struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(new))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(new),0x004e4942)+new
 p.write_bytes(data);print(p,len(raw),'->',len(data))
