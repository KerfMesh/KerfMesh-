"""Local-only XDE reader. Keep original local shapes and world transforms separate."""
from pathlib import Path
import math
import cadquery as cq
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.IGESCAFControl import IGESCAFControl_Reader
from OCP.IFSelect import IFSelect_RetDone
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.TColStd import TColStd_SequenceOfAsciiString
from OCP.XCAFDoc import XCAFDoc_DocumentTool,XCAFDoc_ColorTool,XCAFDoc_ColorType as CT
from OCP.TDF import TDF_LabelSequence, TDF_Label
from OCP.TDataStd import TDataStd_Name
from OCP.Quantity import Quantity_ColorRGBA
from OCP.TopLoc import TopLoc_Location
from OCP.BRepAdaptor import BRepAdaptor_Surface
from OCP.BRep import BRep_Tool

def label(item):
    n=TDataStd_Name()
    if item.FindAttribute(TDataStd_Name.GetID_s(),n):
        return n.Get().ToExtString()

def color(tool,labels,shape=None):
    for kind in (CT.XCAFDoc_ColorSurf,CT.XCAFDoc_ColorGen):
        for node in labels:
            rgba=Quantity_ColorRGBA()
            if XCAFDoc_ColorTool.GetColor_s(node,kind,rgba):
                c=rgba.GetRGB()
                return [c.Red(),c.Green(),c.Blue(),rgba.Alpha()]
        if shape is not None:
            rgba=Quantity_ColorRGBA()
            if tool.GetColor(shape.wrapped,kind,rgba):
                c=rgba.GetRGB()
                return [c.Red(),c.Green(),c.Blue(),rgba.Alpha()]
    return None

def matrix(loc):
    t=loc.Transformation()
    return [[t.Value(i,j)/(1000 if j==4 else 1) for j in range(1,5)] for i in range(1,4)]

def point(p):
    return [x/1000 for x in p.toTuple()]

def geometry(face):
    kind=face.geomType()
    a=BRepAdaptor_Surface(face.wrapped)
    g={'kind':kind.lower(),'areaM2':face.Area()/1e6,'localCenterM':point(face.Center()),
       'loops':sorted(len(w.Edges()) for w in face.Wires()),'toleranceM':BRep_Tool.Tolerance_s(face.wrapped)/1000}
    if kind in ('CYLINDER','CONE','TORUS','PLANE','SPHERE'):
        s=getattr(a,kind.title())()
        g.update(originM=point(cq.Vector(s.Location())),axis=list(s.Position().Direction().Coord()))
        if kind=='CONE':
            g.update(apexM=point(cq.Vector(s.Apex())),semiAngleRad=s.SemiAngle(),radiusM=s.RefRadius()/1000)
        if kind=='TORUS':
            g.update(majorRadiusM=s.MajorRadius()/1000,minorRadiusM=s.MinorRadius()/1000)
        if kind in ('CYLINDER','SPHERE'):
            g.update(radiusM=s.Radius()/1000)
        if kind=='CYLINDER':
            g['seam']=list(s.XAxis().Direction().Coord())
    return g

def leaf(shape,loc,path,key,definition,rgba,colors=None):
    if shape.isNull() or not shape.isValid(): raise ValueError('Invalid shape')
    solids=shape.Solids()
    faces=shape.Faces()
    if not faces or len(faces)>10000: raise ValueError('Missing faces or excessive topology')
    rows=[]
    for f in faces:
        specific=color(colors,[],f) if colors else None
        rows.append({**geometry(f),'rgba':specific or rgba})
    info=dict(id=key,path=path,definition=definition,rgba=rgba,matrixSI=matrix(loc),faces=rows,
        vertices=len(shape.Vertices()),edges=len(shape.Edges()),shells=len(shape.Shells()),
        solids=[dict(volumeM3=s.Volume()/1e9,centerM=point(s.moved(cq.Location(loc)).Center())) for s in solids])
    return info,shape,loc

def read(path):
    path=Path(path)
    if not 0<path.stat().st_size<=25*1024*1024: raise ValueError('Expected a file up to 25 MiB')
    ext=path.suffix.lower()
    if ext=='.brep':
        return ['mm (local convention)'],[leaf(cq.Shape.importBrep(str(path)),TopLoc_Location(),[path.stem],'1',path.stem,None)]
    if ext not in ('.step','.stp','.iges','.igs'): raise ValueError('Expected STEP, IGES or BREP')
    step=ext in ('.step','.stp')
    doc=TDocStd_Document(TCollection_ExtendedString('XmlXCAF'))
    r=STEPCAFControl_Reader() if step else IGESCAFControl_Reader()
    r.SetColorMode(True)
    r.SetNameMode(True)
    if r.ReadFile(str(path))!=IFSelect_RetDone: raise ValueError('Exchange parse failed')
    if step:
        lengths,angles,solid=[TColStd_SequenceOfAsciiString() for _ in range(3)]
        r.Reader().FileUnits(lengths,angles,solid)
        units=[lengths.Value(i+1).ToCString() for i in range(lengths.Length())]
    else:
        g=r.IGESModel().GlobalSection()
        units=[g.UnitName().ToCString()]
    if not units or any(s.lower() not in ('mm','millimeter','millimetre','inch','in','metre','meter','m','cm','centimetre','centimeter') for s in units):
        raise ValueError('Verify source units '+str(units))
    if not r.Transfer(doc): raise ValueError('Transfer failed')
    tool=XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
    colors=XCAFDoc_DocumentTool.ColorTool_s(doc.Main())
    out=[]
    def walk(node,prefix,number,parent,inherited):
        if len(prefix)>32 or len(out)>=500: raise ValueError('Excessive assembly')
        target=TDF_Label()
        if not tool.GetReferredShape_s(node,target): target=node
        name=label(node) or label(target) or 'Unnamed '+number
        loc=parent.Multiplied(tool.GetLocation_s(node))
        chain=prefix+[name]
        rgba=color(colors,[node,target]) or inherited
        if tool.IsAssembly_s(target):
            children=TDF_LabelSequence()
            tool.GetComponents_s(target,children)
            if not children.Length(): raise ValueError('Empty assembly')
            for i in range(1,children.Length()+1):
                walk(children.Value(i),chain,number+'.'+str(i),loc,rgba)
        else:
            original=tool.GetShape_s(target)
            if original.IsNull(): raise ValueError('Missing part '+name)
            shape=cq.Shape.cast(original.Located(TopLoc_Location()))
            out.append(leaf(shape,loc,chain,number,label(target),rgba,colors))
    roots=TDF_LabelSequence()
    tool.GetFreeShapes(roots)
    for i in range(1,roots.Length()+1):
        walk(roots.Value(i),[],str(i),TopLoc_Location(),None)
    if not out: raise ValueError('No parts transferred')
    return units,out
