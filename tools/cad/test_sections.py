"""World placement, thin walls and sheet diagnostics on neutral files."""
import math,sys
from pathlib import Path
from tempfile import TemporaryDirectory
from exchange import cq,read
from sections import sections

def slice_at(path,p,n,out):
    data=sections(read(path)[1],[dict(originM=p,normal=n)],out)[0]
    assert data['complete'],data
    for part in data['parts']:
        if 'file' in part:
            edges=cq.Shape.importBrep(str(out/part['file'])).Edges()
            assert len(edges)==len(part['edges'])
    return data['parts']

def test(root,out):
    tube=cq.Workplane('XY').circle(20).circle(19.5).extrude(80).val()
    file=out/'thin.step'
    tube.exportStep(str(file))
    [thin]=slice_at(file,[0,0,.04],[0,0,2],out)
    assert thin['state']=='curves'
    radii=sorted(e['radiusM'] for e in thin['edges'])
    assert len(radii)==2 and math.dist(radii,[.0195,.02])<1e-8
    for e in thin['edges']:
        assert abs(e['lengthM']-2*math.pi*e['radiusM'])<1e-8
    moved=slice_at(root/'moved.step',[0,-.01,0],[0,1,0],out)
    for item,x in zip(moved,[.02,.08],strict=True):
        assert math.dist(item['edges'][0]['centerM'],[x,-.01,.01])<1e-8
    [plate]=slice_at(root/'plate.igs',[0,0,.005],[0,0,1],out)
    assert plate['state']=='sheet curves' and len(plate['edges'])==4
    assert slice_at(file,[0,0,.1],[0,0,1],out)[0]['state']=='no curves'
    try:slice_at(file,[0,0,0],[0,0,0],out)
    except ValueError:return
    raise AssertionError('Accepted zero normal')

if __name__=='__main__':
    with TemporaryDirectory() as out:test(Path(sys.argv[1]),Path(out))
    print('Section BREP, 0.5 mm wall, transformed cylinders, free IGES sheets and missed plane passed')
