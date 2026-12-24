"""Bounded, data-only feature history. Lengths in mm, angles in degrees."""
from collections import Counter
import json
import re
from exchange import cq,leaf,TopLoc_Location
from measure import num,vec

def length(v):
    return num(v,.001,100000)

def profile(row):
    points=row['profile']
    if not 3<=len(points)<=128:raise ValueError('Profile size')
    coords=[(num(x,-1e5,1e5),num(y,-1e5,1e5)) for x,y in points]
    plane=row.get('plane','XY')
    if plane not in ('XY','YZ','ZX'):raise ValueError('Sketch plane')
    return cq.Workplane(plane).polyline(coords).close()

FIELDS={'box':'x y z','sphere':'radius','cylinder':'radius height',
        'extrude':'profile height plane','revolve':'profile degrees plane',
        'cut':'base tool','union':'base tool','intersect':'base tool',
        'fillet':'base select size','chamfer':'base select size','shell':'base select size',
        'pattern':'base count step'}

def construct(row,shapes):
    op=row['op']
    if op not in FIELDS or set(row)-{'id','op','offset'}-set(FIELDS[op].split()):
        raise ValueError('Unsupported feature or parameters')
    base=cq.Workplane('XY')
    if op=='box':return base.box(*[length(row[d]) for d in 'xyz']).val()
    if op=='sphere':return base.sphere(length(row['radius'])).val()
    if op=='cylinder':return base.circle(length(row['radius'])).extrude(length(row['height'])).val()
    if op=='extrude':return profile(row).extrude(length(row['height'])).val()
    if op=='revolve':return profile(row).revolve(num(row['degrees'],.01,360),(0,0),(0,1)).val()
    a=shapes[row['base']]
    if op in ('cut','intersect','union'):
        b=shapes[row['tool']]
        return getattr(a,{'cut':'cut','intersect':'intersect','union':'fuse'}[op])(b).clean()
    if op=='pattern':
        count=row['count']
        step=vec(row['step'])
        if type(count)!=int or not 2<=count<=32 or step.Length<.001 or count*len(a.Solids())>128:
            raise ValueError('Pattern limit')
        copies=[a.translate(step.multiply(i)) for i in range(count)]
        for b in copies[1:]:
            if a.distance(b)<1e-5:raise ValueError('Touching or overlapping copies')
        return cq.Compound.makeCompound(copies)
    side=row['select']
    if not re.fullmatch(r'[<>|][XYZ]',side):raise ValueError('Selector')
    wp=base.newObject([a])
    size=length(row['size'])
    if op=='shell' and side[0]!='|':return wp.faces(side).shell(-size).val()
    if op in ('fillet','chamfer'):
        edges=wp.edges(side) if side[0]=='|' else wp.faces(side).edges()
        return getattr(edges,op)(size).val()
    raise ValueError('Unsupported operation')

def build(doc):
    if doc.get('version')!=1 or doc.get('units')!='mm' or not 1<=len(doc['features'])<=64:
        raise ValueError('Feature history v1 in mm required')
    shapes,history={},{}
    for row in doc['features']:
        key=row['id']
        if not re.fullmatch(r'[a-zA-Z][a-zA-Z0-9_-]{0,39}',key) or key in shapes:raise ValueError('Invalid or repeated id')
        shape=construct(row,shapes)
        if 'offset' in row:shape=shape.translate(vec(row['offset']))
        solids=shape.Solids()
        if not 1<=len(solids)<=128 or len(shape.Faces())>5000 or not shape.isValid() or any(s.Volume()<=1e-9 for s in solids):
            raise ValueError('Invalid result at '+key)
        shapes[key]=shape
        history[key]=row
    root=doc['result']
    return leaf(shapes[root],TopLoc_Location(),[root],root,root,None)

def lineage(doc):
    by_id={f['id']:f for f in doc['features']}
    pending=[doc['result']]
    result={}
    while pending:
        name=pending.pop()
        if name in result:continue
        f=by_id[name]
        pending.extend(f[k] for k in ('base','tool') if k in f)
        keys=['op','base','tool','select','count','step']
        # Only primitives can move or resize without changing their semantic sides.
        result[name]={k:f[k] for k in keys if k in f} if f['op'] in ('box','sphere','cylinder','pattern') else f
    # A changed cutter or fillet can replace a uniquely oriented face with
    # a different face. Require exact ancestry outside a primitive leaf.
    if len(result)>1:result={name:by_id[name] for name in result}
    return json.dumps([doc['result'],result],sort_keys=True)

def role(face,info):
    kind=info['kind']
    if kind=='plane':
        direction=[round(x,8) or 0 for x in face.normalAt().toTuple()]
    else:direction=info.get('axis')
    return json.dumps([kind,direction,info['loops']],separators=(',',':'))

def references(doc,item,previous):
    info,shape,_=item
    tags=[role(f,row) for f,row in zip(shape.Faces(),info['faces'])]
    counts=Counter(tags)
    current={doc['result']+'/'+tag:i for i,tag in enumerate(tags) if counts[tag]==1}
    prior=previous.get('topology',{}) if previous else {}
    if previous is not None and prior.get('version')!=1:raise ValueError('Expected a v1 topology report')
    signature=lineage(doc)
    kept,invalidated={},{}
    for tag in prior.get('faces',{}):
        if signature!=prior['lineage']:invalidated[tag]='Feature ancestry changed'
        elif tag not in current:invalidated[tag]='Missing, split or ambiguous face'
        else:kept[tag]=current[tag]
    return dict(version=1,lineage=signature,faces=current,retained=kept,invalidated=invalidated,
                ambiguous=[i for i,t in enumerate(tags) if counts[t]>1])
