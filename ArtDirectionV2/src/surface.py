"""Cozy V2: original UV-based, packed, tileable PBR maps. Blender 4.3."""
import bpy, math, numpy as np
from meshkit import rgb
CACHE={}
def height(kind,size):
 rng=np.random.default_rng(413+sum(map(ord,kind)))
 y,x=np.mgrid[0:size,0:size]/size; t=2*np.pi; n=rng.random((size,size))-.5
 if kind=='fur':h=.18*np.sin(t*(33*x+2*np.sin(t*2*y)+.8*np.sin(t*5*y)))+.11*np.sin(t*(49*x+7*y))+.31*n+.12*np.sin(t*(17*x+12*y))*np.sin(t*(23*x+8*y))
 elif kind=='linen':h=.28*np.sin(t*36*x)+.28*np.sin(t*36*y)+.15*np.sin(t*(36*x+36*y))+.15*n
 elif kind=='knit':h=.42*np.cos(t*(12*x+.23*np.sin(t*12*y)))+.28*np.cos(t*18*y)*np.sin(t*12*x)**2+.08*n
 elif kind=='wood':h=.43*np.sin(t*(12*x+.7*np.sin(t*y)+.12*np.sin(t*4*y)))+.18*np.sin(t*(31*x+.5*np.sin(t*2*y)))+.10*n
 elif kind=='bark':h=.53*np.cos(t*(7*x+.4*np.sin(t*2*y)))+.22*np.cos(t*(19*x+.55*np.sin(t*y)))+.15*n
 elif kind=='shell':h=.4*np.sin(t*(14*x+.65*np.sin(t*2*y)))+.13*np.sin(t*(31*x+3*y))+.06*n
 elif kind=='leaf':h=.33*np.cos(t*(12*y+5*x))+.18*np.sin(t*(9*y-5*x))+.12*n
 elif kind=='water':h=.34*np.cos(t*(5*x+3*y))+.21*np.sin(t*(4*x-7*y))+.13*np.cos(t*(11*x+2*y))
 else:h=.27*np.sin(t*(5*x+3*y))+.18*np.cos(t*(8*x-5*y))+.35*n
 return h
def image(name,arr,noncolor=False):
 if name in CACHE:return CACHE[name]
 if name in bpy.data.images:
  im=bpy.data.images[name];CACHE[name]=im;return im
 n=arr.shape[0];im=bpy.data.images.new(name,n,n,alpha=False)
 if noncolor:im.colorspace_settings.name='Non-Color'
 im.pixels.foreach_set(np.concatenate((arr,np.ones((n,n,1))),-1).astype('float32').ravel());im.pack();CACHE[name]=im;return im
def normal(kind):
 n=128;h=height(kind,n);s={'fur':.40,'bark':.72,'wood':.48,'knit':.56,'water':.25}.get(kind,.36)
 dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s
 a=np.stack((-dx,-dy,np.ones_like(h)),-1);a/=np.linalg.norm(a,axis=-1,keepdims=True)
 return image('V2_n_'+kind,a*.5+.5,True)
def albedo(kind,c):
 # Blender image pixel values are scene-linear; preserve color with moderate tactile variation.
 key='V2_c_'+kind+'_'+'_'.join(str(round(v*1000)) for v in c)
 h=height(kind,128);amp={'wood':.23,'bark':.38,'knit':.18,'linen':.13,'fur':.12}.get(kind,.16)
 arr=np.clip(np.array(c)[None,None,:]*(1+amp*h[:,:,None]),0,1)
 return image(key,arr)
def material(name,color,rough=.72,kind=None,metal=0,emit=0,vertex=False,base_map=True):
 c=rgb(color) if isinstance(color,str) else color
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
 ns=m.node_tree.nodes;lk=m.node_tree.links;p=ns.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 p.inputs['Specular IOR Level'].default_value=.22 if rough>.5 else .46
 if vertex:
  v=ns.new('ShaderNodeVertexColor');v.layer_name='CoatColor';lk.new(v.outputs['Color'],p.inputs['Base Color'])
 elif kind and base_map:
  tx=ns.new('ShaderNodeTexImage');tx.image=albedo(kind,c);tx.extension='REPEAT';lk.new(tx.outputs['Color'],p.inputs['Base Color'])
 if kind:
  tx=ns.new('ShaderNodeTexImage');tx.image=normal(kind);tx.extension='REPEAT';nr=ns.new('ShaderNodeNormalMap');nr.inputs['Strength'].default_value=1.0;lk.new(tx.outputs['Color'],nr.inputs['Color']);lk.new(nr.outputs['Normal'],p.inputs['Normal'])
 if emit:
  p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=emit
 return m
