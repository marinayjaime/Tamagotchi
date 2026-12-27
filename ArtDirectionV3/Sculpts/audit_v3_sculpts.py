import bpy, json
from pathlib import Path
out=Path(__file__).parent
files={
 'Brumin_Mistwood_V3B.blend':['brumin'],
 'Nacarin_Pearlcove_V3.blend':['nacarin'],
 'Lucin_Starlitgrove_V3.blend':['lucin'],
 'Evoluciones_brumal_V3.blend':['hojuelo','helechin','brumel'],
 'Evoluciones_nacar_V3.blend':['burbujel','espumela','nacaro'],
 'Evoluciones_lucero_V3.blend':['chispin','cometin','luminza']
}
roots={'brumin':'BRUMIN — visual-sculpt','nacarin':'Nacarin_Pearlcove living character','lucin':'Lucin_Starlitgrove living character'}
results=[]
for name,ids in files.items():
 bpy.ops.wm.open_mainfile(filepath=str(out/name))
 scene=bpy.context.scene
 assert scene.camera,name+' no camera'
 for id in ids:
  root=next((x for x in scene.objects if x.get('formID')==id or x.name==roots.get(id)),None)
  assert root is not None,id
  descendants=list(root.children_recursive)
  objects=[x for x in descendants if x.type=='MESH']
  assert len(objects)>=10,id
  materials={m.name for x in objects for m in x.data.materials if m}
  assert len(materials)>=3,id
  n=sum(len(x.data.polygons) for x in objects)
  nverts=sum(len(x.data.vertices) for x in objects)
  results.append({'id':id,'source':name,'meshObjects':len(objects),'vertices':nverts,'polygons':n,'materials':len(materials),'root':root.name})
  print('PASS',id,len(objects),'meshes',n,'polygons',flush=True)
assert len(results)==12 and len(set(f['id'] for f in results))==12
(out/'sculpt-validation.json').write_text(json.dumps({'status':'pass','forms':results,'limitations':'Native Blender source only; glTF runtime geometry, clips, interactions and Safari not tested.'},indent=2)+'\n')
