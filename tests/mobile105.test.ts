import test from 'node:test'
import assert from 'node:assert/strict'
import {displayPose} from '../src/sdk/view-lock'
import {launchDuct,selectTurn,turns,shapes} from '../src/addins/duct/pipe-edit'
import {columnAt,grabColumn} from '../src/addins/duct/column'
import {drawing,place,extend,siteReport} from '../src/addins/duct/site-plan'
import {siteMesh} from '../src/addins/duct/site-mesh'
import {spec} from '../src/addins/duct/model'
import {saveStudy,studyAdapter,type StudyDoc} from '../src/sdk/studies'
import {DocumentService} from '../src/sdk/documents'

function add(doc:StudyDoc,way:string,length?:number){
 Object.assign(doc.values,selectTurn(drawing(doc),way))
 if(length)doc.values.nextLength=length
 Object.assign(doc.values,place(doc,extend(drawing(doc))))
 return drawing(doc)
}
test('drag retains grab offset, respects all walls, updates both coordinates in one undo',()=>{
 const d=launchDuct('?site=join'),v=drawing(d).v
 assert.equal(grabColumn(v,2.85,.55,.4),undefined)
 const edit=columnAt(v,3.5003,1.9021)
 assert.deepEqual(edit,{column:'On',columnX:3.5,columnZ:1.902})
 assert.deepEqual(columnAt(v,-.5,12),{column:'On',columnX:.25,columnZ:3.7})
 assert.throws(()=>columnAt({...v,columnW:8},1,1))
 const view=new DocumentService().register(studyAdapter(spec)).create(d).attach(true)
 view.commit(0,[{changes:edit}])
 const s=drawing(view.snapshot().value)
 assert.equal(grabColumn(s.v,3.875,1.902,.4)!.dx,.375)
 assert.equal(s.objects[0].min[0],3.25)
 view.step(1,-1);assert.deepEqual(view.snapshot().value,d)
})
test('down elbow snaps to hood outlet, without double charging or adding vertical hangers',()=>{
 for(const shape of shapes){
  const d=launchDuct('?site=join')
  d.values.profile=shape.id
  const auto=drawing({...d,values:{...d.values,station:'Hood'}})
  const dropped=add(d,'Down')
  assert.equal(dropped.parts[1].supports.length,0)
  assert.equal(dropped.end[1],2.45)
  Object.assign(d.values,place(d,{station:'Hood'}))
  const s=drawing(d)
  assert.equal(s.equipment!.drop,0)
  assert.equal(s.bends,1)
  assert.equal(s.length,auto.length)
  assert.equal(s.total,auto.total)
  assert.deepEqual(s.equipment!.hood.cut,auto.equipment!.hood.cut)
  assert.equal(siteReport(d).rows.length,4)
  assert.ok(siteMesh(s,false).data.every(Number.isFinite))
  assert.deepEqual(launchDuct('',saveStudy(spec,d)),d)
 }
})
test('riser, horizontal elbow and hood update elevation, length and support schedule',()=>{
 const d=launchDuct('?site=join')
 const short=launchDuct('?site=join')
 add(short,'Up')
 assert.throws(()=>add(short,'Front',.5),/overlaps/)
 d.values.ceilingGap=400
 const lift=add(d,'Up')
 assert.equal(lift.end[1],2.875)
 assert.equal(lift.length,1.9)
 assert.throws(()=>place(d,{station:'Hood'}),/horizontal/)
 assert.throws(()=>place(d,{span2:.5}),/room/)
 assert.throws(()=>place(d,{legCount:3,way3:'Down'}),/reverse/)
 assert.equal(turns(lift).length,5)
 const next=add(d,'Front',.5)
 assert.equal(next.supports.at(-1)!.dropM,0)
 Object.assign(d.values,place(d,{station:'Hood'}))
 const connected=drawing(d)
 assert.equal(connected.bends,3)
 assert.equal(connected.length,2.825)
 assert.ok(siteMesh(connected).data.every(Number.isFinite))
})
test('partial drop adds the remaining neck once, and rectangular risers keep their orientation',()=>{
 const d=launchDuct('?site=join')
 d.values.profile='Rectangular sheet'
 const s=add(d,'Down',.1)
 assert.equal(turns(s).length,3)
 assert.throws(()=>place(d,{legCount:3,way3:'Front'}),/transition/)
 assert.throws(()=>place(d,{station:'Hood',span2:1}),/below/)
 Object.assign(d.values,place(d,{station:'Hood'}))
 const final=drawing(d)
 assert.equal(final.bends,1)
 assert.equal(final.length,1.8)
 assert.equal(final.equipment!.drop,.2)
})
test('brief loss holds a labelled pose, smooths jitter and expires without drift or stale recovery',()=>{
 const show=displayPose(),home={x:0,y:0,a:1,b:0}
 show(0,home)
 const next=show(100,{...home,x:1})!
 assert.ok(next.pose.x>0&&next.pose.x<1)
 assert.deepEqual(show(400),{...next,holding:true})
 assert.equal(show(551),undefined)
 assert.deepEqual(show(650,home),{pose:home,holding:false})
 assert.equal(show(750,{...home,x:40})!.pose.x,40)
})

test('all supported exits from both vertical directions generate finite 3D elbows',()=>{
 for(const profile of shapes)for(const way of ['Up','Down']){
  const d=launchDuct('?site=join')
  Object.assign(d.values,{profile:profile.id,ceilingGap:800})
  const vertical=add(d,way,.6)
  for(const turn of turns(vertical).slice(1)){
   const branch=structuredClone(d)
   const result=add(branch,turn.way,.75)
   assert.equal(result.bends,2)
   assert.equal(result.length,2.85)
   assert.ok(siteMesh(result,false).data.every(Number.isFinite))
  }
 }
})
