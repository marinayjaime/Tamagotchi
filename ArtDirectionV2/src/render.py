"""Render actual GLBs, not concepts. Blender Cycles CPU; one image per requested scene."""
import bpy,sys,math
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,loc,at,power,size,color):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;aim(o,at);o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=color
def render(form,world,out):
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 if world!='studio':
  bpy.ops.import_scene.gltf(filepath=str(ROOT/'world'/f'{world}.glb'))
  anchor=bpy.data.objects.get('anchor_spawn');cameraobj=bpy.data.objects.get('anchor_camera')
  spawn=anchor.matrix_world.translation.copy()
  eye=cameraobj.matrix_world.translation.copy()
 else:spawn=Vector((0,0,0));eye=Vector((.65,-4.0,1.55))
 before=set(bpy.data.objects)
 bpy.ops.import_scene.gltf(filepath=str(ROOT/'models'/f'{form}.glb'))
 objs=set(bpy.data.objects)-before
 for o in objs:
  if o.parent is None:o.location+=spawn
  if o.animation_data:o.animation_data_clear()
 if world=='studio':
  bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.015));o=bpy.context.object;m=bpy.data.materials.new('studio floor');m.diffuse_color=(.27,.23,.15,1);o.data.materials.append(m)
 at=spawn+Vector((0,0,.47))
 bpy.ops.object.camera_add(location=eye);c=bpy.context.object;aim(c,at);c.data.lens=27 if world!='studio' else 47;c.data.sensor_fit='VERTICAL';c.data.clip_end=90;bpy.context.scene.camera=c
 light('window',(-3.2,-4.5,6),at,980,4.2,(1,.85,.66));light('soft fill',(3,-3,3),at,390,3.8,(.90,.92,1));light('gold back',(0,3.8,5.5),at,1500,3.2,(1,.78,.50))
 sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.use_denoising=False;sc.cycles.max_bounces=5;sc.world.color=(.55,.59,.48) if world!='studio' else (.27,.25,.20);sc.render.resolution_x=540;sc.render.resolution_y=810;sc.render.resolution_percentage=100;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=93;sc.render.filepath=str(out);bpy.ops.render.render(write_still=True)
if __name__=='__main__':
 a=sys.argv[sys.argv.index('--')+1:];render(a[0],a[1],Path(a[2]))
