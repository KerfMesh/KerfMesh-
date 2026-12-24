"""Generate only KerfMesh-owned test geometry. Dimensions are millimetres."""
from pathlib import Path
import sys

def freecad(folder):
    sys.path.insert(0,'/usr/lib/freecad-python3/lib')
    import FreeCAD as App, Part, Import
    doc=App.newDocument("Fixture")
    for name,x in [('Base',0),('Pin',120)]:
        obj=doc.addObject('Part::Feature',name)
        obj.Label=name
        obj.Shape=Part.makeBox(100,30,10) if x==0 else Part.makeCylinder(10,30)
        obj.Placement=App.Placement(App.Vector(x,15,5),App.Rotation(App.Vector(1,0,0),90))
    doc.recompute()
    Import.export(doc.Objects,str(folder/'freecad.step'))
    Part.makeBox(100,30,10).exportIges(str(folder/'plate.igs'))
    Part.makeCylinder(10,30,App.Vector(),App.Vector(0,0,1),180).exportStep(str(folder/'half.step'))
    App.closeDocument(doc.Name)
    # Second implementation from machining dimensions, with a different stop.
    doc=App.newDocument('Rotary')
    link=Part.makeBox(110,16,10,App.Vector(-10,-8,-5))
    link=link.makeFillet(3,[e for e in link.Edges if abs(e.Length-10)<1e-6])
    for x in (0,30,55,90):
        link=link.cut(Part.makeCylinder(4,14,App.Vector(x,0,-7)))
    for name,body in [('Arm',link),('Stop',Part.makeCylinder(6,24,App.Vector(48,68,-12)))]:
        obj=doc.addObject('Part::Feature',name)
        obj.Shape=body
    doc.recompute()
    Import.export(doc.Objects,str(folder/'link48.step'))
    App.closeDocument(doc.Name)

def cqfiles(folder):
    import cadquery as cq
    def tube(seam):
        return cq.Workplane('XY').circle(10).extrude(30).rotate((0,0,0),(0,0,1),seam)
    for filename,angle,seam in [('base',0,0),('moved',90,0),('seam',0,60)]:
        root=cq.Assembly(name='Fixture')
        shape=tube(seam)
        root.add(shape,name='Pin',color=cq.Color(1,0,0),loc=cq.Location((20,5,10),(1,0,0),angle))
        root.add(shape,name='Other',color=cq.Color(0,0,1),loc=cq.Location((80,5,10),(1,0,0),angle))
        root.export(str(folder/(filename+'.step')))
    s=(folder/'base.step').read_text()
    assert "'Other'" in s
    (folder/'repeated.step').write_text(s.replace("'Other'","'Pin'"))
    box=cq.Workplane('XY').box(100,30,10)
    from OCP.Interface import Interface_Static
    from OCP.STEPControl import STEPControl_Writer,STEPControl_AsIs
    w=STEPControl_Writer()
    assert Interface_Static.SetCVal_s('write.step.unit','INCH')
    w=STEPControl_Writer()
    try:
        # This OCCT writer tags output units without converting coordinates.
        w.Transfer(box.val().scale(1/25.4).wrapped,STEPControl_AsIs)
        w.Write(str(folder/'inch.step'))
    finally:
        Interface_Static.SetCVal_s('write.step.unit','MM')
    solids=cq.Compound.makeCompound([box.val(),box.translate((130,0,0)).val()])
    solids.exportBrep(str(folder/'pair.brep'))
    cq.Solid.makeTorus(30,5).exportStep(str(folder/'torus.step'))
    cq.Solid.makeCone(10,0,20).exportStep(str(folder/'cone.step'))

if __name__=='__main__':
    folder=Path(sys.argv[1]).resolve()
    folder.mkdir(parents=True,exist_ok=True)
    if len(sys.argv)>2: freecad(folder)
    else: cqfiles(folder)
