"""Emit an ordinary GLB for Viewer, and aligned face indices for reference tests."""
import json
import struct
import math
from exchange import cq,point

def sample(item,deflection=.05,angle=.16):
    meta,shape,loc=item
    positions=[]
    indices=[]
    groups={}
    for i,f in enumerate(shape.Faces()):
        vertices,triangles=f.tessellate(deflection,angle)
        if not triangles: raise ValueError('Incomplete face mesh')
        pts=[point(v.transform(cq.Matrix(loc.Transformation()))) for v in vertices]
        tint=meta['faces'][i]['rgba']
        key=tuple(tint) if tint else None
        triangles_out=groups.setdefault(key,[])
        for tri in triangles:
            coords=[v for j in tri for v in pts[j]]
            triangles_out.extend(coords)
            positions.extend(coords)
            indices.append(i)
        if len(indices)>100000: raise ValueError('Per part display limit')
    return positions,indices,groups

def glb(items):
    doc={'asset':{'version':'2.0','generator':'KerfMesh local CAD 1'},'scenes':[{'nodes':[]}],'scene':0,
         'nodes':[],'meshes':[],'materials':[],'accessors':[],'bufferViews':[]}
    buf=bytearray()
    for item in items:
        meta=item[0]
        name=' / '.join(meta['path'])
        primitives=[]
        for rgba,coords in sample(item)[2].items():
            i=len(doc['accessors'])
            if i>=500 or len(buf)+len(coords)*4>23000000:raise ValueError('Display limit exceeded')
            raw=struct.pack('<%sf'%len(coords),*coords)
            vals=struct.unpack('<%sf'%len(coords),raw)
            if not all(map(math.isfinite,vals)):raise ValueError('Non-finite display')
            doc['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(raw),target=34962))
            buf.extend(raw)
            doc['accessors'].append(dict(bufferView=i,componentType=5126,count=len(coords)//3,type='VEC3',
                min=[min(vals[j::3]) for j in range(3)],max=[max(vals[j::3]) for j in range(3)]))
            doc['materials'].append(dict(name=name,doubleSided=True,pbrMetallicRoughness=dict(
                baseColorFactor=rgba or [.55,.6,.62,1],metallicFactor=0,roughnessFactor=.7)))
            primitives.append(dict(attributes={'POSITION':i},mode=4,material=i))
        doc['scenes'][0]['nodes'].append(len(doc['nodes']))
        doc['nodes'].append(dict(name=name,mesh=len(doc['meshes'])))
        doc['meshes'].append(dict(name=name,primitives=primitives))
    doc['buffers']=[{'byteLength':len(buf)}]
    data=json.dumps(doc,allow_nan=False).encode()
    data+=b' '*(-len(data)%4)
    if 28+len(data)+len(buf)>25*1024**2:raise ValueError('GLB size limit')
    return struct.pack('<4sIII4s',b'glTF',2,28+len(data)+len(buf),len(data),b'JSON')+data+struct.pack('<I4s',len(buf),b'BIN\0')+buf
