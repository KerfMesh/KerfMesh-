type Workspace={
 id:'motion'|'interior'|'duct'
 title:string
 url:string
 image:string
 alt:string
 intro:string
 prompt:string
 features:[label:string,description:string,route?:string][]
}
export const workspaces:Workspace[]=[
 {id:'motion',title:'Motion Lab',url:'/?app=kerfmesh.motion&sample=rotor',image:'gears',alt:'A pair of machined blue and silver gears',
  intro:'Explore STEP assemblies, linked motion and the forces acting on moving parts.',prompt:'Increase damping by 10%',
  features:[
   ['Kestrel rotor','Run the 64-part example. Adjust three actuators and inspect changes in blade pitch.'],
   ['Stitching mechanism','Follow cloth movement, thread tension and contact in a guided study.','/?demo=stitching-pen&study=physics'],
   ['Assembly motion','Open a STEP file, review inferred joints and inspect a supported mechanism.','/?app=kerfmesh.motion'],
   ['Forces and contact','Test drive, gravity, friction and contact. Explore hydraulic limits and axial blade loads on the sample. Use measured inputs for validation.'],
   ['3D inspection','Measure, section and review a model in the CAD viewer.','/?app=kerfmesh.viewer'],
   ['2D drawing','Inspect dimensions on the example plate.','/?app=kerfmesh.drawing']
  ]},
 {id:'interior',title:'Interior Designer',url:'/?app=kerfmesh.interior',image:'room',alt:'Isometric furnished living room with a sectional sofa and oak flooring',
  intro:'Plan a room, arrange furniture in 3D and track your design against a budget.',prompt:'Room 6 by 5 m with a budget of ₹1,80,000',
  features:[
   ['3D room design','Set room dimensions, doors, windows, finishes and lighting.','room-3d'],
   ['2D floor plan','Review clearances and placement from above.','plan-2d'],
   ['Furniture placement','Move, rotate and preview furniture in the room.','place'],
   ['Kitchen layout','Start from a kitchen design and adjust cabinet placement.','kitchen'],
   ['Wardrobe design','Edit storage dimensions and finishes.','wardrobe'],
   ['Room budget','Review material quantities, labour, waste and estimated cost.','budget'],
   ['Camera and measurements','Use camera tools on supported devices or enter measured sizes manually.']
  ]},
 {id:'duct',title:'Duct Planner',url:'/?app=kerfmesh.duct',image:'duct',alt:'Metal exhaust hood connected to a round duct with blue flanges',
  intro:'Route ducts, size exhaust hoods and estimate sheet metal, fittings and costs.',prompt:'Length 8 m with diameter 315 mm',
  features:[
   ['Duct routing','Lay out pipe runs, elbows and supports. Inspect the 3D route and review the cutting list.'],
   ['Site drawing','Start an empty drawing and add pipe runs and bends.','/?app=kerfmesh.duct&site=start'],
   ['Shop example','Inspect a worked route with a column, hood and grill table.','/?app=kerfmesh.duct&site=shop'],
   ['Kitchen exhaust airflow','Calculate demand from hood length and a specified rate.','/kitchen-exhaust-airflow-calculator/'],
   ['Blower selection','Compare three published curves at your design pressure.','/blower-selection-calculator/'],
   ['Airflow and sizing','Compare air speed and losses across duct profiles.','sizing'],
   ['Airflow balance','Review branch losses, velocity and blower curves.','/?app=kerfmesh.duct&site=balance'],
   ['Shop drawings','Compare sheet layouts and export DXF patterns.','/?app=kerfmesh.duct&site=fabrication'],
   ['Trace a PDF plan','Calibrate a floor plan against two known lengths.','/?app=kerfmesh.duct&site=pdf'],
   ['Quote revisions','Compare costs and prepare a job for offline editing.','/?app=kerfmesh.duct&feature=sheet-cost&revisions=1'],
   ['Sheet area','Enter a length and section to calculate sheet area.','area'],
   ['Hood drawings','Size canopy panels and check the sheet sketches.','hood'],
   ['Sheet metal costing','Set waste and rates for a measured length.','sheet-cost'],
   ['Transitions and estimates','Check transitions, hood costs, fittings, labour and the project total.','estimate']
  ]}
]
