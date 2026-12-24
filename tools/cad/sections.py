"""Retain the native section BREP. Open sheets can yield unclosed edges."""
from OCP.BRepAlgoAPI import BRepAlgoAPI_Section
from OCP.gp import gp_Pln,gp_Pnt,gp_Dir
from exchange import cq,point
from measure import num,vec

def cut(item,plane):
    meta,shape,loc=item
    world=shape.moved(cq.Location(loc))
    op=BRepAlgoAPI_Section(world.wrapped,plane,False)
    op.Build()
    if not op.IsDone():raise ValueError('Section did not converge')
    edges=cq.Shape.cast(op.Shape()).Edges()
    if len(edges)>2000:raise ValueError('Edge count exceeds section limit')
    return edges

def describe(edge):
    row=dict(kind=edge.geomType().lower(),lengthM=edge.Length()/1000,
             startM=point(edge.startPoint()),endM=point(edge.endPoint()))
    if row['kind']=='circle':
        row.update(radiusM=edge.radius()/1000,centerM=point(edge.arcCenter()))
    return row

def sections(items,requests,out):
    if not isinstance(requests,list) or len(requests)>4:raise ValueError('Use up to four section planes')
    results=[]
    for i,r in enumerate(requests):
        origin=vec(r['originM']).multiply(1000)
        normal=vec(r['normal'])
        if normal.Length<1e-10:raise ValueError('Section normal required')
        plane=gp_Pln(gp_Pnt(*origin.toTuple()),gp_Dir(*normal.toTuple()))
        rows=[]
        count=0
        for j,item in enumerate(items):
            meta=item[0]
            row=dict(id=meta['id'],path=meta['path'],solids=len(meta['solids']))
            rows.append(row)
            try:
                edges=cut(item,plane)
                row.update(edges=[describe(e) for e in edges])
            except (ValueError,RuntimeError) as error:
                row.update(state='failed',reason=str(error)[:160])
                continue
            if not edges:
                row.update(state='no curves')
                continue
            count+=len(edges)
            if count>5000:raise ValueError('Document section edge limit')
            file='section-%d-part-%d.brep'%(i+1,j+1)
            if not cq.Compound.makeCompound(edges).exportBrep(str(out/file)):
                raise ValueError('Could not save native curves')
            row.update(state='curves' if meta['solids'] else 'sheet curves',file=file)
        results.append(dict(originM=r['originM'],normal=list(normal.normalized().toTuple()),parts=rows,
                            complete=all(row['state']!='failed' for row in rows)))
    return results
