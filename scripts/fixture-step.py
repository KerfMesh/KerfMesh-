"""Optional development check. Only reads the repository's own fixture.
Run from the repo root. Writes neutral data into a private temporary directory.
"""
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import cadquery as cq
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.IFSelect import IFSelect_RetDone
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.TColStd import TColStd_SequenceOfAsciiString
from OCP.XCAFDoc import XCAFDoc_DocumentTool
from OCP.TDF import TDF_LabelSequence, TDF_Label
from OCP.TDataStd import TDataStd_Name

directory = Path('examples/assembly-v1')
parts = Path('src/addins/assembly/parts')
native = json.loads((directory/'fixture.kmassembly').read_text())
v = native['values']
assert native['application'] == 'kerfmesh.assembly' and native['version'] == 1
assert v['right'] == 'Linked' and v['turn'] in ('90°','0°')

def resolve(folder):
    found, missing = {}, []
    for ref in (v['rail'],v['part']):
        name, version = ref.split('@')
        assert name in ('guide','standard','compact')
        path = folder/(name+'.json')
        if not path.exists():
            missing.append(ref)
            continue
        p = json.loads(path.read_text())
        if p['part'] != name or str(p['revision']) != version:
            missing.append(ref)
            continue
        found[ref] = p['sizeMm']
    return found, missing

def build(path):
    files, missing = resolve(parts)
    assert not missing, missing
    guide = files[v['rail']]
    _, depth, height = files[v['part']]
    root = cq.Assembly(name=native['id'])
    root.add(cq.Workplane("XY").box(*guide),name="rail",
             loc=cq.Location((guide[0]/2,0,guide[2]/2)))
    moving = cq.Assembly(name='slides')
    block = cq.Workplane('XY').box(v['width'],depth,height)
    for name, x, angle in [('left',v['leftX'],0),('right',v['rightX'],int(v['turn'][:-1]))]:
        moving.add(block, name=name, loc=cq.Location((x-guide[0]/2,0,height/2),(0,0,1),angle))
    root.add(moving,loc=cq.Location((guide[0]/2,0,guide[2])))
    root.export(str(path))

def label(item):
    n = TDataStd_Name()
    if not item.FindAttribute(TDataStd_Name.GetID_s(),n):
        raise ValueError('Missing name')
    return n.Get().ToExtString()

def inspect(path):
    doc = TDocStd_Document(TCollection_ExtendedString('XmlXCAF'))
    reader = STEPCAFControl_Reader()
    assert reader.ReadFile(str(path)) == IFSelect_RetDone
    units, angle, solid = [TColStd_SequenceOfAsciiString() for _ in range(3)]
    reader.Reader().FileUnits(units,angle,solid)
    names = [units.Value(i+1).ToCString() for i in range(units.Length())]
    assert reader.Transfer(doc)
    tool = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
    occurrences = []
    def descend(node, prefix, parent):
        children = TDF_LabelSequence()
        tool.GetComponents_s(node,children)
        for i in range(1,children.Length()+1):
            item = children.Value(i)
            target = TDF_Label()
            assert tool.GetReferredShape_s(item,target)
            location = tool.GetLocation_s(item)
            if parent is not None:
                location = parent.Multiplied(location)
            full = prefix+'/'+label(item)
            if tool.IsAssembly_s(target):
                descend(target,full,location)
                continue
            t = location.Transformation()
            shape = cq.Shape.cast(tool.GetShape_s(target))
            assert shape.isValid() and len(shape.Solids()) == 1
            box = shape.BoundingBox()
            occurrences.append(dict(path=full,definition=label(target),
                matrix=[[round(t.Value(i,j),10) for j in range(1,5)] for i in range(1,4)],
                sizeMm=[round(v,8) for v in (box.xlen,box.ylen,box.zlen)],volumeMm3=round(shape.Volume(),6)))
    roots = TDF_LabelSequence()
    tool.GetFreeShapes(roots)
    assert roots.Length()==1
    root=roots.Value(1)
    descend(root,label(root),None)
    return dict(units=names,occurrences=occurrences)

with TemporaryDirectory() as temp:
    folder=Path(temp)
    (folder/'guide.json').write_bytes((parts/'guide.json').read_bytes())
    _,missing=resolve(folder)
    assert missing==['standard@1']
    path=folder/'fixture.step'
    build(path)
    actual=inspect(path)
    actual['missingInPartialCopy']=missing
    print(json.dumps(actual,indent=2,ensure_ascii=False))
