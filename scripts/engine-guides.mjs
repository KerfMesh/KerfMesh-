import {breadcrumb,preview} from './guide-meta.mjs'
const pages=[
 ['3d-engine','Browser 3D Engine and CAD Platform','How the KerfMesh 3D engine displays STEP models','Explore the browser engine behind KerfMesh, from native CAD surfaces and mesh rendering to motion studies and independent 2D and 3D apps.','gears','Two meshing gears in blue and steel','Open the CAD viewer','/?app=kerfmesh.viewer',[
  ['One part, two representations','A drilled plate has a cylindrical wall. In a STEP model, that wall can carry a radius and an axis. On screen, triangles approximate its curve so you can orbit the plate smoothly. KerfMesh keeps the source of a measurement visible because those two representations answer different questions.'],
  ['Geometry in the browser','The STEP reader uses Open CASCADE compiled to WebAssembly. A worker handles CAD queries separately from the interface. In the viewer, Three.js draws the display mesh. Select a supported face to inspect the underlying geometry, or use the mesh tools for an estimate when CAD data is unavailable.',['step-file-viewer','Measure a bore in the STEP viewer']],
  ['From geometry to motion','Motion Lab looks for joint candidates in an assembly. Check the proposed axes and connections before running the drive. Geometry alone cannot tell you the actual friction in a bearing or the available force from an actuator.',['assembly-motion','Follow the joints in a working rotor example']],
  ['Three apps, different decisions','Motion Lab shows how a driver moves linked parts. Interior Designer relates furniture placement to room dimensions and cost. Duct Planner follows a run from a floor plan to pressure estimates, developed sheet patterns and a quotation.',['duct-fabrication','Review a duct fabrication drawing']],
  ['For developers','The KerfMesh SDK provides a document model, selection, editable inputs and undo. Add-ins declare the tools they need and load on demand. Try the SDK examples to compare a 2D drawing, a 3D scene and a hybrid view.']
 ],['Try SDK examples','/sdk-v1/']],
 ['step-file-viewer','Online STEP File Viewer and CAD Measurement','Measure a STEP model in your browser','Inspect a STEP assembly, isolate individual parts and compare native CAD face measurements with triangle mesh estimates in KerfMesh.','gears','A gear pair with circular bores','Open STEP viewer','/?app=kerfmesh.viewer',[
  ['Start with a cylinder','Open the viewer and choose the STEP example or a local STEP file. Confirm the CAD import when prompted. On a phone, start with the example before loading a large assembly.'],
  ['Find the diameter','Select the curved wall of a hole in CAD face mode. Open CAD properties to inspect its cylinder. A radius of 34 mm means a diameter of 68 mm. Selecting the flat face around the hole gives information about the plane instead.',['3d-engine','Compare a CAD surface with its display mesh']],
  ['Compare two faces','Choose two distinct bounded faces to measure the distance between them. Check the highlighted points. Two infinite planes can intersect well outside the part even when the selected faces are separated.'],
  ['Look inside an assembly','Use Structure to hide nearby components. A section can expose a bore or recess. Switching to a section clears the current CAD picks, so return to CAD face mode for a fresh reading.',['assembly-motion','Test motion between connected STEP parts']],
  ['Check the source','Mesh readings depend on the triangles available in the model. For a tight tolerance, verify the native geometry, units and source drawing before ordering parts.']
 ],['Compare CAD and mesh views','/#engine']],
 ['assembly-motion','3D Assembly Motion Simulation','Assembly motion simulation with three rotor actuators','Run the 64-part Kestrel STEP assembly in Motion Lab. Follow the mast, change three actuator strokes and compare blade pitch at the same shaft angle.','poster','Kestrel rotor with a swashplate and three actuators','Run the Kestrel rotor','/?app=kerfmesh.motion&sample=rotor',[
  ['Follow the power path','The rotating mast carries four blade grips. Three cylinders tilt the stationary side of the swashplate. The rotating side passes that tilt through four pitch links, changing each blade grip as it travels around the shaft.'],
  ['Choose a reference angle','Press Run and Follow driver. Watch the grip relative to the head. Compare readings at 90° of mast rotation so a change in shaft position does not obscure the effect of a stroke adjustment.'],
  ['Change the actuator strokes','Try the preset of +3, −2 and +2 mm. At a 90° mast angle the sample’s first grip changes from about +1.3° to −1.7°. The second changes from +6.1° to +4.7°. Reset the strokes to return to the original 3° plate tilt.'],
  ['Bring your own STEP assembly','Use Open in Motion Lab. Review the inferred joints, pick a driver and check how the connected parts respond. Start with a small movement and verify that the fixed parts stay fixed.',['step-file-viewer','Inspect joint faces in the STEP viewer']],
  ['What the numbers mean','The rotor is a teaching model. Drive settings and load assumptions are illustrative. Validate against physical measurements before drawing conclusions about clearance, performance or safety.']
 ],['Try the stitching mechanism','/?demo=stitching-pen&study=physics']],
 ['duct-fabrication','HVAC Duct Fabrication Drawings and Sheet Layout','Duct fabrication drawings for 26 blanks on six sheets','Follow a three-hood example from duct dimensions and bend allowance to DXF drawings, optimized sheet layouts and a private cost comparison.','duct','Exhaust hood connected to a duct with blue flanges','Open fabrication example','/?app=kerfmesh.duct&site=fabrication',[
  ['Start with the flat pattern','Open Drawings and choose a blank. On a rectangular duct, three folds form four sides. The closing edge needs seam stock. Check the inside bend radius, thickness and K factor against the shop process before releasing a pattern.'],
  ['Compare sheet layouts','Choose Cut sheets. The example uses 1,250 × 2,500 mm stock, a 5 mm trim on every edge and a 2 mm kerf. First fit takes seven sheets. The optimized arrangement uses six, reducing purchased area by 3.125 m².',['duct-area-calculator','Calculate the developed area of a straight section']],
  ['Read the price difference','At the example rates, full-sheet cost falls from ₹16,135 to ₹13,976.25. The difference of ₹2,158.75 is for sheet stock alone. Replace the sample rates and check grain direction before quoting.',['sheet-metal-cost-calculator','Estimate sheet cost by area or weight']],
  ['Take the drawing to the shop','Export the flat drawings as DXF or SVG. Use the cut CSV to match part IDs to sheet positions. The optimizer reserves rectangular space around each shape. Elbow takeouts, junction openings and round transitions require separate detailing. Verify a physical test piece.'],
  ['Keep a priced revision','Open a priced run and issue a revision before editing supplier rates. Compare quantities, effective costs, margin and tax privately. The customer PDF omits the internal cost comparison.']
 ],['Try quote revisions','/?app=kerfmesh.duct&feature=sheet-cost&revisions=1']]
]
export const guidePaths=pages.map(([slug])=>slug+'/')
const safe=s=>s.replaceAll('&','&amp;')
export function guides(emit,base){
 for(const [slug,title,h1,description,asset,alt,cta,link,sections,extra] of pages){
  const url=base+slug+'/',image=base+'showcase/'+asset+'.webp'
  const schema={'@context':'https://schema.org','@type':'WebPage',name:title,description,url,image,
   isPartOf:{'@type':'WebSite',name:'KerfMesh',url:base},
   breadcrumb:breadcrumb([['KerfMesh',base],[title,url]])}
  emit(slug+'/index.html',`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | KerfMesh</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
${preview(image,safe(alt))}
<link rel="stylesheet" href="/engine-guide.css">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<script type="application/ld+json">${JSON.stringify(schema)}</script>
</head><body>
<header><a href="/"><img src="/k3d.webp?v=k3d3" width="40" height="31" alt="">KerfMesh</a><a href="/#guides">More guides ↗</a></header>
<main><section><div><small>KerfMesh / ${slug.replaceAll('-',' ')}</small>
<h1>${h1}</h1><p>${description}</p><a class="cta" href="${safe(link)}">${cta} →</a></div>
<img src="/showcase/${asset}.webp" alt="${alt}"></section>
<article>${sections.map(([heading,copy,related],i)=>`<div><span>0${i+1}</span><h2>${heading}</h2><p>${copy}</p>${related?`<a href="/${related[0]}/">${related[1]} →</a>`:''}</div>`).join('\n')}
<a class="cta" href="${safe(extra[1])}">${extra[0]} →</a></article>
</main>
<footer>${pages.filter(p=>p[0]!==slug).map(p=>'<a href="/'+p[0]+'/">'+p[1]+' ↗</a>').join('\n')}
<a href="/duct-planner/">Duct Planner ↗</a><a href="/interior-designer/">Interior Designer ↗</a></footer>
</body></html>\n`)
 }
}
