import test from 'node:test'
import assert from 'node:assert/strict'
import {sheetSVG,sheetDXF} from '../src/sdk/drawing-output'
import {spec,type V} from '../src/addins/duct/model'
import {fabricate,type Blank} from '../src/addins/duct/fabrication'
import {shopDrawing} from '../src/addins/duct/fabrication-drawing'
import {transition} from '../src/addins/duct/transition'
import {canopy} from '../src/addins/duct/hood'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {drawing} from '../src/addins/duct/site-plan'

const near=(n:number,m:number)=>assert.ok(Math.abs(n-m)<1e-6,n+' vs '+m)
const straight={...spec.defaults,task:'By length',profile:'Rectangular sheet',ductWidth:300,ductHeight:200,
 straightLength:2,gauge:1,shopK:.4,shopRadius:2,seam:25} as V
const hood={...straight,task:'Hood sheets',hoodStyle:'Box',hoodLength:900,hoodDepth:600,hoodRise:400,hoodGauge:1,
 shopTab:12,holeMode:'Round',holeDia:160,holeOffset:40,holeFront:-10,hoodMaterial:'A & B'}
const turn=Math.PI/2*(2+.4),deduct=6-turn
function bounds(parts:Blank[]){
 assert.equal(new Set(parts.map(p=>p.id)).size,parts.length)
 for(const p of parts){
  assert.ok(p.areaMm2>0&&p.areaMm2<=p.widthMm*p.heightMm+1e-6)
  for(const [x,y] of [...p.outline,...p.folds.flatMap(f=>[f.a,f.b])]){
   assert.ok(x>=0&&x<=p.widthMm&&y>=0&&y<=p.heightMm,p.id)
  }
 }
 const s=shopDrawing(parts)
 assert.ok(s.lines.every(([,x,y,a,b])=>Math.min(x,y,a,b)>=0&&Math.max(x,a)<s.width!&&Math.max(y,b)<s.height!))
 assert.ok(s.labels.every(([x,y])=>x>=0&&x<s.width!&&y>=0&&y<s.height!))
}

test('rectangular wrap deducts three bends and leaves the combined seam at the right edge',()=>{
 const parts=fabricate(straight).parts,p=parts[0]
 bounds(parts)
 near(p.widthMm,1025-3*deduct)
 near(p.heightMm,2000)
 near(p.rate,863.5)
 assert.equal(p.folds.length,3)
 for(const [i,x] of [300,500,800].entries()){
  near(p.folds[i].a[0],x-(i+.5)*deduct)
  near(p.folds[i].b[1],2000)
 }
 const s=shopDrawing(parts),dxf=sheetDXF(s)
 near(s.lines.find(([l])=>l==='SEAM')![1]-s.lines[0][1],p.widthMm-25)
 assert.equal(s.lines.filter(([l])=>l==='BEND_UP').length,3)
 assert.match(dxf,/\$INSUNITS\r\n70\r\n4/)
 assert.match(dxf,/BEND_UP/)
 assert.match(dxf,/Allowance 3.77/)
 const down=fabricate({...straight,shopJoint:'Down',seam:0}).parts
 near(down[0].widthMm,p.widthMm-25)
 const file=sheetDXF(shopDrawing(down))
 assert.match(file,/BEND_DOWN/)
 assert.doesNotMatch(file,/SEAM|BEND_UP/)
})

test('round sheet uses nominal circumference while purchased pipe produces no blank',()=>{
 const p=fabricate({...straight,profile:'Round sheet',diameter:300}).parts[0]
 near(p.widthMm,300*Math.PI+25)
 near(p.areaMm2,p.widthMm*2000)
 assert.deepEqual(p.folds,[])
 const pipe=fabricate({...straight,profile:'Round pipe'})
 assert.deepEqual(pipe.parts,[])
 assert.match(pipe.notes.join(' '),/Purchased pipe/)
 assert.throws(()=>shopDrawing([]),/no sheet blanks/)
})

test('hood reliefs and cap aperture reconcile with net area and millimetre drawings',()=>{
 const {parts}=fabricate(hood),front=parts[0],top=parts[4]
 bounds(parts)
 near(front.heightMm,412-deduct)
 near(front.folds[0].a[1],12-deduct/2)
 assert.match(front.folds[0].label,/X 13 to 887/)
 near(front.areaMm2,(400-3)*900+(12-3+turn)*(900-26))
 assert.deepEqual(top.hole,{type:'Round',x:410,y:210,w:160,d:160})
 near(top.areaMm2,540000-Math.PI*80**2)
 const s=shopDrawing(parts),svg=sheetSVG(s)
 assert.match(svg,/A &amp; B/)
 assert.match(svg,/r="80"/)
 assert.match(svg,/centre X 490 Y 290/)
 assert.match(sheetDXF(s),/CIRCLE\r\n8\r\nCUT/)
 const cap=fabricate({...hood,holeMode:'Rectangle',holeWidth:220,holeDepth:110}).parts[4]
 near(cap.areaMm2,540000-220*110)
 const drawing=shopDrawing([cap])
 assert.equal(drawing.lines.filter(([l])=>l==='CUT').length,8)
 assert.match(sheetSVG(drawing),/top left X 380 Y 235/)
})

test('zero flanges reproduce existing offset panels, including outward offsets and apertures',()=>{
 const wall={...hood,hoodStyle:'Wall',shopTab:0}
 const fit={...wall,task:'Transition',lockX:'Free',lockZ:'Free',offsetX:-700,offsetZ:350,outDepth:450}
 for(const [v,g] of [[wall,canopy(wall)],[fit,transition(fit)]] as const){
  const {parts}=fabricate(v)
  bounds(parts)
  for(const [i,p] of parts.entries()){
   assert.equal(p.folds.length,0)
   near(p.areaMm2,g.panels[i].net*1e6)
   near(p.heightMm,g.panels[i].height)
  }
 }
})

test('two terminal flanges on a 45 degree taper account for complementary bend angles',()=>{
 const v={...hood,task:'Transition',inWidth:800,inDepth:500,outWidth:600,outDepth:300,axial:100,shopJoint:'Down'}
 const {parts}=fabricate(v)
 bounds(parts)
 assert.equal(parts.length,4)
 for(const p of parts){
  assert.match(p.folds[0].label,/Top .*Down 135°/)
  assert.match(p.folds[1].label,/Base .*Down 45°/)
  near(p.heightMm,Math.hypot(100,100)+24-6*(Math.tan(Math.PI/8)+Math.tan(3*Math.PI/8))+Math.PI*2.4)
 }
})

test('site reducer replaces the leading 300 mm of its span and takes the local sheet stock',()=>{
 const doc=launchDuct('?site=network'),round=drawing(doc),job=fabricate(round.v,round)
 assert.deepEqual(job.parts.map(p=>[p.id,p.heightMm]),[['S1',2000],['S2',1700],['B1',1300],['B2',1500]])
 assert.match(job.notes.join(' '),/S2 round transition/)
 assert.match(job.notes.join(' '),/T\/Y/)
 Object.assign(doc.values,{profile:'Rectangular sheet',gauge:.9,ductWidth:250,ductHeight:200,metal:150,hoodGauge:1.3,hoodKg:500})
 const site=drawing(doc),{parts}=fabricate(site.v,site)
 bounds(parts)
 assert.equal(parts.length,8)
 assert.equal(parts.filter(p=>p.id.startsWith('S2-T-')).length,4)
 assert.equal(parts[1].heightMm,1700)
 assert.ok(parts.every(p=>p.gauge===.9&&p.rate===1059.75))
 assert.throws(()=>fabricate(site.v,{...site,issues:['Clash']}),/Clash/)
})

test('site includes all hood drops, caps, and outdoor spans without changing the study',()=>{
 const doc=launchDuct('?site=balance'),before=structuredClone(doc),s=drawing(doc)
 const {parts,notes}=fabricate(s.v,s)
 bounds(parts)
 assert.equal(parts.length,25)
 assert.equal(parts.filter(p=>p.hole?.type==='Round').length,3)
 assert.deepEqual(parts.filter(p=>p.id.endsWith('-Drop')).map(p=>p.heightMm),[425,425,425])
 assert.deepEqual(parts.filter(p=>p.id.startsWith('F')).map(p=>p.heightMm),[1275,750,1000])
 near(parts.reduce((total,p)=>total+(p.seam?p.heightMm:0),0)+300,s.length*1000)
 assert.match(notes.join(' '),/elbow/)
 assert.deepEqual(doc,before)
})

test('invalid bends, overlapping folds and inward flange conflicts stop fabrication',()=>{
 assert.throws(()=>fabricate({...straight,shopK:.6}),/K factor/)
 assert.throws(()=>fabricate({...straight,shopRadius:51}),/radius/)
 assert.throws(()=>fabricate({...hood,shopTab:101}),/flange width/)
 assert.throws(()=>fabricate({...straight,shopRadius:50,ductWidth:80}),/overlap/)
 assert.throws(()=>fabricate({...hood,shopTab:1}),/too short/)
 assert.throws(()=>fabricate({...hood,holeOffset:365}),/opening conflicts/)
 assert.doesNotThrow(()=>fabricate({...hood,holeOffset:365,shopJoint:'Down'}))
 assert.throws(()=>fabricate({...hood,task:'Transition',outWidth:20}),/no room/)
})
