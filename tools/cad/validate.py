"""Run against the generated fixture directory. Regenerate before each run."""
from pathlib import Path
import math,json,sys
from exchange import read,cq,TopLoc_Location,leaf
from measure import report,directed
from display import glb,sample
from history import build,references

root=Path(sys.argv[1])
here=Path(__file__).parent
def near(a,b,tol=1e-9):
    assert abs(a-b)<=tol,(a,b)

def mesh(item):
    info=item[0]
    m=info['matrixSI']
    positions,indices,_=sample(item,.05,.22)
    return dict(id='step/'+info['id'],name=info['path'][-1],groups=[dict(name=s) for s in info['path'][:-1]],
        placement=dict(originM=[r[3] for r in m],axes=[[r[k] for r in m] for k in range(3)]),
        faceIds=['face-'+str(i) for i in range(len(info['faces']))],positions=positions,triangleFaces=indices,
        boundaries=[f['loops'] for f in info['faces']],supports=[f['kind'] for f in info['faces']])

def check_exchange():
    files={k:read(root/(k+'.step'))[1] for k in ('base','freecad','moved','seam','repeated','half')}
    (root/'local.json').write_text(json.dumps({k:list(map(mesh,rows)) for k,rows in files.items()}))
    base=files['base']
    (root/'assembly.glb').write_bytes(glb(base))
    assert [x[0]['path'] for x in base]==[['Fixture','Pin'],['Fixture','Other']]
    assert [x[0]['rgba'] for x in base]==[[1,0,0,1],[0,0,1,1]]
    assert [x[0]['path'] for x in files['freecad']]==[['Fixture','Base'],['Fixture','Pin']]
    for k,i,center in [('base',0,[.02,.005,.025]),('freecad',1,[.12,0,.005]),('moved',0,[.02,-.01,.01])]:
        m=files[k][i][0]
        assert math.dist(m['solids'][0]['centerM'],center)<1e-7
        near(m['solids'][0]['volumeM3'],math.pi*3e-6,1e-12)
        assert m['edges']==3 and len(m['faces'])==3
    near(files['moved'][0][0]['matrixSI'][1][2],-1)
    near(files['seam'][0][0]['faces'][0]['seam'][0],.5)
    units,inch=read(root/'inch.step')
    assert units==['INCH']
    near(inch[0][0]['solids'][0]['volumeM3'],.00003,1e-12)
    units,plate=read(root/'plate.igs')
    assert units==['MM'] and len(plate[0][0]['faces'])==6 and not plate[0][0]['solids']
    for entries in [inch,plate,files['freecad']]:
        dims=entries[0][1].BoundingBox()
        for a,b in zip(sorted([dims.xlen,dims.ylen,dims.zlen]),[10,30,100]):near(a,b,.001)
    return base

def check_measure(base):
    def ref(item,kind='face',index=0):return dict(id=item[0]['id'],kind=kind,index=index)
    def test(items,a,b,expected):
        req={'a':a,'b':b,'inputErrorM':.00001}
        r=report(items,{'queries':[req]})['measurements'][0]['result']
        near(r['distanceM'],expected,1e-7)
        near(math.hypot(*r['deltaM']),expected,1e-7)
        near(math.dist(*r['witnessesM']),expected,1e-7)
        assert r['intervalM'][0]<expected<r['intervalM'][1]
    test(base,ref(base[0]),ref(base[1]),.04)
    # Bottom circle centre x=20 mm, radius 10 mm. Second seam starts at x=90 mm.
    test(base,ref(base[0],'edge'),ref(base[1],'vertex'),.06)
    for kind,p,d in [('torus',[.04,0,0],.005),('cone',[.01,0,.02],.01/math.sqrt(1.25))]:
        items=read(root/(kind+'.step'))[1]
        assert items[0][0]['faces'][0]['kind']==kind
        test(items,ref(items[0]),{'pointM':p},d)
    near(directed([1,0,2],[0,1,3],[0,0,-1]),-math.pi/2)
    card=dict(name='Plate',revision='test-1',source='Synthetic',densityKgM3=8000,densityErrorKgM3=100)
    parts=read(root/'pair.brep')[1]
    data=report(parts,{'material':card})['mass']
    near(data['totalKg'],.48)
    near(data['intervalKg'][1],.486)
    near(data['centerM'][0],.065)
    near(data['contributions'][1]['intervalKg'][0],.237)
    for entries,c in [(parts,{**card,'source':''}),(read(root/'plate.igs')[1],card)]:
        try:report(entries,{'material':c})
        except ValueError:continue
        raise AssertionError('Should withhold mass')

def check_history():
    def recipe(*rows):return dict(version=1,units='mm',features=list(rows),result=rows[-1]['id'])
    box=dict(id='block',op='box',x=40,y=30,z=10)
    doc=recipe(box)
    prev={'topology':references(doc,build(doc),None)}
    for f in [{**box,'x':50},dict(id='block',op='sphere',radius=10)]:
        new=recipe(f)
        result=references(new,build(new),prev)
        assert len(result['retained' if f['op']=='box' else 'invalidated'])==6
    b={**box,'id':'other','offset':[20,0,0]}
    for op,v in [('union',18000),('cut',6000),('intersect',6000)]:
        near(build(recipe(box,b,dict(id='end',op=op,base='block',tool='other')))[1].Volume(),v)
    near(build(recipe(box,dict(id='cup',op='shell',base='block',select='>Z',size=1)))[1].Volume(),12000-38*28*9)
    turned=dict(id='tube',op='revolve',degrees=360,profile=[[3,0],[6,0],[6,10],[3,10]])
    near(build(recipe(turned))[1].Volume(),270*math.pi)
    bracket=json.loads((here/'bracket.json').read_text())
    item=build(bracket)
    assert len(item[0]['solids'])==1 and len(references(bracket,item,None)['ambiguous'])>1
    for bad in [recipe(box,box),recipe({**box,'x':0}),recipe(box,dict(id='array',op='pattern',base='block',count=2,step=[1,0,0]))]:
        try:build(bad)
        except ValueError:continue
        raise AssertionError('Expected rejection')

def rotary():
    # Machined pivot arm with a through bore and bolt pattern. Stop extends beyond both faces.
    arm=cq.Workplane('XY').box(110,16,10).translate((45,0,0)).edges('|Z').fillet(3)
    arm=arm.faces('>Z').workplane().pushPoints([(0,0),(30,0),(55,0),(90,0)]).hole(8).val()
    def coords(s,angle):
        vertices,triangles=s.copy().tessellate(.15,angle)
        return [round(x/1000,10) for tri in triangles for i in tri for x in vertices[i].toTuple()]
    rows=[]
    for x,y,r in [(60,60,8),(48,68,6)]:
        stop=cq.Solid.makeCylinder(r,24,(x,y,-12))
        fixture=cq.Assembly(name='Indexing_link')
        fixture.add(arm,name='Arm')
        fixture.add(stop,name='Stop')
        path=root/('link'+str(x)+'.step')
        if x==60:fixture.export(str(path))  # link48 comes from FreeCAD
        items=read(path)[1]
        assert [p[0]['path'][-1] for p in items]==['Arm','Stop']
        for item,s in zip(items,[arm,stop]):
            near(item[1].Volume(),s.Volume(),1e-4)
        (root/('link'+str(x)+'.glb')).write_bytes(glb(items))
        mid=math.atan2(y,x)
        answers=[]
        for start in (0,math.pi/2):
            a,b=start,mid
            for _ in range(24):
                m=(a+b)/2
                if arm.rotate((0,0,0),(0,0,1),math.degrees(m)).distance(stop)>1e-7:a=m
                else:b=m
            near(b,mid+(-1 if start==0 else 1)*math.asin((8+r)/math.hypot(x,y)),1e-6)
            answers.append(b)
        for step in [.58,.24,.075]:
            rows.append(dict(step=step,reference=answers,arm=coords(items[0][1].moved(cq.Location(items[0][2])),step),stop=coords(items[1][1].moved(cq.Location(items[1][2])),step)))
    (root/'rotary.json').write_text(json.dumps(dict(rows=rows,probe=coords(cq.Workplane('XY').box(2,2,2).val(),.5))))

if __name__=='__main__':
    check_measure(check_exchange())
    check_history()
    rotary()
    print('Exchange, measurement, history, native and analytic contact passed')
