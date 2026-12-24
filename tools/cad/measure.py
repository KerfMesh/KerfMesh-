"""B-rep queries against actual bounded subshapes, using local XDE geometry."""
from OCP.BRepExtrema import BRepExtrema_DistShapeShape
from OCP.BRep import BRep_Tool
import math
from exchange import point,cq

def num(v,lo=0,hi=1e9):
    if type(v) not in (float,int) or not math.isfinite(v) or not lo<=v<=hi:raise ValueError('Numeric range')
    return v

def vec(values):
    if len(values)!=3:raise ValueError('Three coordinates required')
    return cq.Vector(*[num(v,-1e5,1e5) for v in values])

def material(card):
    for k in ('revision','source','name'):
        if not isinstance(card.get(k),str) or not 0<len(card[k].strip())<=200:raise ValueError('Material provenance required')
    density=num(card['densityKgM3'],1e-9,1e6)
    err=num(card['densityErrorKgM3'],0,density)
    return density,err

def masses(parts,card):
    rho,u=material(card)
    values=[]
    for p in parts:
        volumes=[s['volumeM3'] for s in p['solids']]
        if not volumes or any(v<=0 for v in volumes):raise ValueError('Positive closed solids required for mass')
        for i,(s,v) in enumerate(zip(p['solids'],volumes)):
            values.append(dict(id=p['id'],solid=i,kg=rho*v,intervalKg=[(rho-u)*v,(rho+u)*v],centerM=s['centerM']))
    total=sum(x['kg'] for x in values)
    center=[sum(x['kg']*x['centerM'][i] for x in values)/total for i in range(3)]
    interval=[sum(x['intervalKg'][i] for x in values) for i in (0,1)]
    return {'card':card,'contributions':values,'totalKg':total,'intervalKg':interval,'centerM':center,
            'basis':'Sum of constituent solids, no overlap correction. Range reflects declared density uncertainty alone.'}

def feature(items,ref):
    if 'pointM' in ref:
        p=vec(ref['pointM']).multiply(1000)
        return cq.Vertex.makeVertex(*p.toTuple()),0
    meta,shape,loc=items[ref['id']]
    kind=ref['kind']
    features={'face':shape.Faces,'edge':shape.Edges,'vertex':shape.Vertices,'solid':shape.Solids}
    i=ref['index']
    if type(i)!=int or i<0:raise ValueError('Invalid local index')
    sub=features[kind]()[i]
    tol=max([BRep_Tool.Tolerance_s(t.wrapped) for t in sub.Faces()+sub.Edges()+sub.Vertices()]+[0])/1000
    return sub.moved(cq.Location(loc)),tol

def directed(a,b,normal):
    n=vec(normal)
    if n.Length<1e-12:raise ValueError('Missing normal')
    n=n.normalized()
    def project(x):
        v=x.sub(n.multiply(n.dot(x)))
        if v.Length<1e-12:raise ValueError('No in-plane component')
        return v.normalized()
    u,v=project(vec(a)),project(vec(b))
    return math.atan2(n.dot(u.cross(v)),u.dot(v))

def distance(items,request):
    if request.get('kind')=='angle':
        return {'kind':'oriented projection','radians':directed(request['a'],request['b'],request['axis'])}
    if request.get('kind','distance')!='distance':raise ValueError('Unsupported measurement')
    a,ta=feature(items,request['a'])
    b,tb=feature(items,request['b'])
    solver=BRepExtrema_DistShapeShape(a.wrapped,b.wrapped)
    if not solver.IsDone() or not solver.NbSolution(): raise ValueError('Unresolved distance')
    d=solver.Value()/1000
    margin=num(request['inputErrorM'],0,10)+ta+tb
    delta=[(b-a)/1000 for a,b in zip(solver.PointOnShape1(1).Coord(),solver.PointOnShape2(1).Coord())]
    return dict(source='brep',deltaM=delta,distanceM=d,declaredAllowanceM=margin,intervalM=[max(0,d-margin),d+margin],
                solutions=solver.NbSolution(),witnessesM=[list(c/1000 for c in x.Coord()) for x in
                (solver.PointOnShape1(1),solver.PointOnShape2(1))],basis='Trimmed distance. Input allowance plus model tolerances, not a certified error bound.')

def report(entries,requests):
    table={row[0]['id']:row for row in entries}
    parts=[p for p,s,l in entries]
    queries=requests.get('queries',[])
    if len(queries)>128:raise ValueError('Query limit')
    return dict(version=1,source='brep',units='SI',parts=parts,
                mass=masses(parts,requests['material']) if 'material' in requests else None,
                measurements=[dict(request=r,result=distance(table,r)) for r in queries])
