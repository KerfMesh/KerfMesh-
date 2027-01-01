import {siteDefaults} from '../src/addins/duct/site-fields'
import test from 'node:test'
import assert from 'node:assert/strict'
import {openStudy,saveStudy,studyAdapter} from '../src/sdk/studies'
import {DocumentService} from '../src/sdk/documents'
import {quoteDefaults,networkDefaults,airDefaults,shopDefaults,spec,type V} from '../src/addins/duct/model'
import {jobKeys} from '../src/addins/duct/job'
import {transition,transitionKeys,choose,snapshot} from '../src/addins/duct/transition'
import {patternFile,patternSheet} from '../src/addins/duct/patterns'
import {fittingMesh} from '../src/addins/duct/solid'
import {add,cross,type Vec} from '../src/sdk/spatial'
const v={...spec.defaults,task:'Transition'} as V
const near=(n:number,target:number)=>assert.ok(Math.abs(n-target)<1e-6,n+' vs '+target)
test('T1 side heights and constraints reproduce the seven-dimension example and its mirror',()=>{
 const centre=transition(v),left=transition({...v,lockX:'Left'}),right=transition({...v,lockX:'Right'})
 near(centre.panels[2].height,Math.hypot(500,100))
 near(centre.panels[3].height,centre.panels[2].height)
 near(left.dx,-100);near(left.panels[2].height,500);near(left.panels[3].height,Math.hypot(500,200))
 near(right.dx,100);near(right.panels[3].height,500)
 assert.equal(left.total,right.total)
 assert.equal(left.panels.reduce((s,p)=>s+p.paise,0),left.total)
 near(transition({...v,lockX:'Left',outWidth:300}).left,0)
 near(transition({...v,lockX:'Right',outWidth:700}).right,0)
})
test('two locks survive resize, release retains position and undo restores the previous side',()=>{
 const adapter=new DocumentService().register(studyAdapter(spec)),owner=adapter.create(openStudy(spec)),view=owner.attach(true)
 view.commit(0,[{changes:{task:'Transition',lockX:'Left',lockZ:'Front',outDepth:200}}])
 view.commit(1,[{changes:{outWidth:350,inDepth:450}}])
 const current=()=>view.snapshot().value.values as V
 const locked=transition(current());near(locked.left,0);near(locked.front,0)
 view.commit(2,[{changes:choose('lockX','Free',current())}])
 assert.deepEqual(transition(current()),locked)
 view.commit(3,[{changes:{lockX:'Right'}}]);near(transition(current()).right,0)
 view.step(4,-1);assert.deepEqual(transition(current()),locked)
 view.release();owner.close();adapter.unregister()
})
test('3D surface area and corner lengths reconcile for asymmetric, expanding and shifted ends',()=>{
 for(const dx of [-750,0,500])for(const dz of [-300,0,110]){
  const a={...v,lockX:'Free',lockZ:'Free',offsetX:dx,offsetZ:dz,outDepth:550}
  const r=transition(a),m=fittingMesh(a).data
  const [front,back,left,right]=r.panels
  near(front.edgeA,left.edgeB);near(front.edgeB,right.edgeA)
  near(back.edgeA,right.edgeB);near(back.edgeB,left.edgeA)
  let area=0
  const vertex=(i:number)=>Array.from(m.slice(i,i+3)) as Vec
  for(let i=0;i<m.length;i+=21){
   const p=vertex(i),q=vertex(i+7),t=vertex(i+14)
   area+=Math.hypot(...cross(add(q,p,-1),add(t,p,-1)))/2
  }
  near(area,r.net)
  const s=patternSheet(a)
  assert.ok(s.lines.every(([,x,y,u,w])=>Math.min(x,y,u,w)>=0&&Math.max(x,u)<s.width!&&Math.max(y,w)<s.height!))
 }
})
test('rectangular port snapshot leaves the source unchanged and rejects missing or round ports',()=>{
 const a={...v,profile:'Rectangular sheet'}
 assert.deepEqual(snapshot(a),{inWidth:400,inDepth:300,outWidth:300,outDepth:200})
 assert.equal(a.inWidth,600);assert.equal(snapshot(v),undefined)
 for(const holeMode of ['None','Round'])assert.equal(snapshot({...a,holeMode}),undefined)
})
test('millimetre drawings preserve four or five closed panel loops plus circular and rectangular openings',()=>{
 const hood={...v,task:'Hood sheets',holeMode:'Round'}
 const svg=patternFile(hood,'svg'),dxf=patternFile(hood,'dxf')
 assert.match(svg,/r="125"/);assert.match(dxf,/\$INSUNITS\r\n70\r\n4/)
 assert.ok(dxf.includes('CIRCLE\r\n8\r\nCUT')&&dxf.includes('40\r\n125\r\n'))
 assert.equal(patternSheet(hood).lines.length,20)
 assert.equal(patternSheet({...hood,holeMode:'Rectangle'}).lines.length,24)
 assert.equal(patternSheet(v).lines.length,16)
 const [,x,y,x2,y2]=patternSheet(v).lines[0]
 near(Math.hypot(x2-x,y2-y),transition(v).panels[0].edgeA)
 assert.throws(()=>patternSheet({...v,task:'Duct run'}))
})
test('v3 hood studies upgrade and malformed files or invalid transitions are rejected',()=>{
 const d=openStudy(spec);Object.assign(d.values,{task:'Hood sheets',hoodRise:510})
 const old=JSON.parse(saveStudy(spec,d));old.version=3
 for(const key in {...quoteDefaults,...networkDefaults,...airDefaults,...shopDefaults})delete old.values[key]
 for(const key of [...transitionKeys,...jobKeys,...Object.keys(siteDefaults)])delete old.values[key]
 assert.deepEqual(openStudy(spec,JSON.stringify(old)),d)
 old.values.task='Transition'
 assert.throws(()=>openStudy(spec,JSON.stringify(old)))
 assert.throws(()=>studyAdapter(spec).validate({...d,values:{...v,axial:0}}))
 const saved=saveStudy(spec,{...d,values:v})
 assert.deepEqual(openStudy(spec,saved).values,v)
})
