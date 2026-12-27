"""Escritor de GLB mínimo: mallas con atributos cuantizados, pieles, nodos y animaciones."""
import json, struct, hashlib
import numpy as np

CT = {np.dtype('float32'): 5126, np.dtype('uint16'): 5123, np.dtype('uint32'): 5125, np.dtype('uint8'): 5121, np.dtype('int8'): 5120, np.dtype('int16'): 5122}
KIND = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}

class GLB:
    def __init__(self):
        self.j = {'asset': {'version': '2.0', 'generator': 'NIDO ArtStudio'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [],
                  'materials': [], 'accessors': [], 'bufferViews': [], 'animations': [], 'skins': []}
        self.bin = bytearray(); self.mats = {}

    def view(self, data, target=None):
        while len(self.bin) % 4: self.bin.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)}
        if target: v['target'] = target
        self.bin += data; self.j['bufferViews'].append(v)
        return len(self.j['bufferViews']) - 1

    def accessor(self, a, target=None, norm=False, bounds=False):
        a = np.ascontiguousarray(a); n = 1 if a.ndim == 1 else a.shape[1]
        size = a.dtype.itemsize * n; raw = a.tobytes()
        stride = None
        if target == 34962 and size % 4:   # los atributos van alineados a 4 bytes
            stride = (size + 3) & ~3
            pad = np.zeros((len(a), stride), np.uint8); pad[:, :size] = np.frombuffer(raw, np.uint8).reshape(len(a), size); raw = pad.tobytes()
        v = self.view(raw, target)
        if stride: self.j['bufferViews'][v]['byteStride'] = stride
        acc = {'bufferView': v, 'componentType': CT[a.dtype], 'count': len(a), 'type': KIND[n]}
        if norm: acc['normalized'] = True
        if bounds:
            acc['min'] = np.atleast_1d(a.min(0)).tolist(); acc['max'] = np.atleast_1d(a.max(0)).tolist()
        self.j['accessors'].append(acc)
        return len(self.j['accessors']) - 1

    def material(self, name):
        if name not in self.mats:
            self.mats[name] = len(self.j['materials'])
            self.j['materials'].append({'name': name, 'doubleSided': name in ('Leaf',), 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 1}})
        return self.mats[name]

    def mesh(self, name, material, pos, nrm, idx, color=None, uv=None, detail=None, joints=None, weights=None, span=0):
        if span:      # posiciones en 16 bits: el nodo lleva la escala
            at = {'POSITION': self.accessor(np.clip(np.round(pos/span*32767), -32767, 32767).astype('i2'), 34962, True, True)}; self.j['extensionsUsed'] = self.j['extensionsRequired'] = ['KHR_mesh_quantization']
        else: at = {'POSITION': self.accessor(pos.astype('f4'), 34962, bounds=True)}
        n = np.clip(np.round(nrm * 127), -127, 127).astype('i1'); at['NORMAL'] = self.accessor(n, 34962, True)
        u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype('u1')
        if color is not None: at['COLOR_0'] = self.accessor(u8(color), 34962, True)
        if uv is not None: at['TEXCOORD_0'] = self.accessor(uv.astype('f4'), 34962)
        if detail is not None: at['_DETAIL'] = self.accessor(u8(detail), 34962, True)
        if joints is not None:
            at['JOINTS_0'] = self.accessor(joints.astype('u1'), 34962)
            w = u8(weights).astype(int); w[:, 0] += 255 - w.sum(1); at['WEIGHTS_0'] = self.accessor(w.astype('u1'), 34962, True)
        i = idx.reshape(-1); i = self.accessor(i.astype('u2' if len(pos) < 65535 else 'u4'), 34963)
        self.j['meshes'].append({'name': name, 'primitives': [{'attributes': at, 'indices': i, 'material': self.material(material)}]})
        return len(self.j['meshes']) - 1

    def node(self, name, parent=None, t=None, r=None, s=None, mesh=None, skin=None, extras=None):
        n = {'name': name}
        if t is not None: n['translation'] = [float(x) for x in t]
        if r is not None: n['rotation'] = [float(x) for x in r]
        if s is not None: n['scale'] = [float(x) for x in s]
        if mesh is not None: n['mesh'] = mesh
        if skin is not None: n['skin'] = skin
        if extras is not None: n['extras'] = extras
        self.j['nodes'].append(n); i = len(self.j['nodes']) - 1
        if parent is None: self.j['scenes'][0]['nodes'].append(i)
        else: self.j['nodes'][parent].setdefault('children', []).append(i)
        return i

    def skin(self, joints, inverse):
        self.j['skins'].append({'joints': joints, 'inverseBindMatrices': self.accessor(inverse.astype('f4').reshape(len(joints), 16))})
        return len(self.j['skins']) - 1

    def animation(self, name, times, channels):
        """channels: lista de (nodo, ruta, valores[len(times)])"""
        t = self.accessor(np.asarray(times, 'f4'), bounds=True); samplers, chans = [], []
        for node, path, values in channels:
            chans.append({'sampler': len(samplers), 'target': {'node': node, 'path': path}})
            samplers.append({'input': t, 'output': self.accessor(np.asarray(values, 'f4')), 'interpolation': 'LINEAR'})
        self.j['animations'].append({'name': name, 'samplers': samplers, 'channels': chans})

    def save(self, path):
        j = {k: v for k, v in self.j.items() if v != []}
        while len(self.bin) % 4: self.bin.append(0)
        j['buffers'] = [{'byteLength': len(self.bin)}]
        head = json.dumps(j, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
        data = struct.pack('<III', 0x46546C67, 2, 28 + len(head) + len(self.bin)) + struct.pack('<II', len(head), 0x4E4F534A) + head + struct.pack('<II', len(self.bin), 0x004E4942) + bytes(self.bin)
        if path.endswith('.gz'): import gzip; data = gzip.compress(data, 9, mtime=0)
        open(path, 'wb').write(data)
        return {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}

def srgb(hexa):
    h = hexa.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def linear(c): c = np.asarray(c, float); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def mix(a, b, t): return np.asarray(a) * (1 - t) + np.asarray(b) * t
def quat(rx=0, ry=0, rz=0):
    """Euler XYZ (z·y·x) a cuaternión [x,y,z,w]."""
    cx, sx, cy, sy, cz, sz = np.cos(rx/2), np.sin(rx/2), np.cos(ry/2), np.sin(ry/2), np.cos(rz/2), np.sin(rz/2)
    return np.array([sx*cy*cz - cx*sy*sz, cx*sy*cz + sx*cy*sz, cx*cy*sz - sx*sy*cz, cx*cy*cz + sx*sy*sz])
