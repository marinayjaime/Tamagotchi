"""Optional host workaround: emit self-contained .gltf copies and a manifest
with corrected paths/hashes without modifying the canonical GLB package.
Usage: python3 ArtDirectionV2/src/convert_for_host.py /path/to/ArtDirectionV2-host
"""
import sys,json,struct,hashlib,base64,shutil
from pathlib import Path
src=Path(__file__).resolve().parents[1];dst=Path(sys.argv[1]).resolve()
if dst==src or src in dst.parents:raise SystemExit('Choose a separate output directory')
dst.mkdir(parents=True,exist_ok=True)
m=json.loads((src/'manifest.json').read_text())
seen={}
for entry in m['creatures']+m['worlds']+m['props']:
 p=entry['file']
 if p not in seen:
  raw=(src/p).read_bytes();n=struct.unpack_from('<I',raw,12)[0];g=json.loads(raw[20:20+n]);off=20+n;ln=struct.unpack_from('<I',raw,off)[0];b=raw[off+8:off+8+ln]
  g['buffers'][0]['uri']='data:application/octet-stream;base64,'+base64.b64encode(b).decode()
  out=Path(p).with_suffix('.gltf');data=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode()
  f=dst/out;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(data);seen[p]=(str(out),len(data),hashlib.sha256(data).hexdigest())
 entry['file'],entry['bytes'],entry['sha256']=seen[p]
(dst/'manifest.json').write_text(json.dumps(m,indent=2,ensure_ascii=False)+'\n')
for name in ['ui','previews','Concepts']:
 if (src/name).exists():shutil.copytree(src/name,dst/name,dirs_exist_ok=True)
print('Wrote',len(seen),'self-contained glTF files to',dst)
