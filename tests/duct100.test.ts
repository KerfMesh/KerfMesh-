import test from 'node:test'
import assert from 'node:assert/strict'
import {quoteDefaults,networkDefaults,airDefaults,shopDefaults,spec} from '../src/addins/duct/model'
import {drawing,extend,place,shopExample,siteReport} from '../src/addins/duct/site-plan'
import {aim,reference,register,siteMesh} from '../src/addins/duct/site-mesh'
import {siteDefaults} from '../src/addins/duct/site-fields'
import {openStudy,saveStudy,studyAdapter,registry,type StudyDoc} from '../src/sdk/studies'
import {DocumentService} from '../src/sdk/documents'
import {matchScreen} from '../src/sdk/capture'
import type {XYZ} from '../src/sdk/contracts'

function start(){
 const d=openStudy(spec)
 Object.assign(d.values,{task:'Site drawing'})
 return d
}
function around(){
 const d=start()
 Object.assign(d.values,place(d,extend(drawing(d))),{column:'On',nextLength:2.6})
 return d
}
function shop(){
 const d=around()
 Object.assign(d.values,place(d,extend(drawing(d),true)))
 Object.assign(d.values,place(d,{station:'Hood'}))
 Object.assign(d.values,place(d,{station:'Grill'}))
 return d
}
test('measured gaps set centreline and support pitch controls candidate rod pairs',()=>{
 const d=start()
 Object.assign(d.values,{profile:'Rectangular sheet',ductWidth:400,ductHeight:300,ceilingGap:175,
  wallGap:250,nextLength:4.2,spacing:1.5})
 Object.assign(d.values,place(d,extend(drawing(d))))
 const s=drawing(d)
 assert.deepEqual(s.points,[[.5,2.675,.45],[4.7,2.675,.45]])
 assert.equal(s.supports.length,3)
 assert.ok(s.supports.every(h=>Math.abs(h.dropM-.175)<1e-9&&h.tributaryM<=1.5))
 assert.equal(s.length,4.2)
 assert.equal(s.p.blankMm,1425)
})
test('a direct collision is rejected and a single detour is one undoable command',()=>{
 const d=around(),s=drawing(d)
 assert.throws(()=>place(d,extend(s)),/Column/)
 const svc=new DocumentService().register(studyAdapter(spec)),owner=svc.create(d),view=owner.attach(true)
 view.commit(0,[{changes:place(d,extend(s,true))}])
 const next=drawing(view.snapshot().value)
 assert.equal(next.parts.length,4)
 assert.equal(next.bends,3)
 assert.ok(!next.issues.length)
 assert.deepEqual(next.end,[4.6,2.725,.6])
 assert.ok(next.parts.every((l,i)=>!i||l.a===next.parts[i-1].b))
 view.step(1,-1);assert.deepEqual(view.snapshot().value,d)
 view.step(2,1);assert.equal(drawing(view.snapshot().value).parts.length,4)
})
test('room file restores the complete drawing, grill, supports, drop and price with no media or session pose',()=>{
 const d=shop(),before=drawing(d),file=saveStudy(spec,d),next=openStudy(spec,file)
 assert.deepEqual(next,d);assert.deepEqual(drawing(next),before)
 assert.equal(before.bends,4);assert.equal(before.equipment!.hood.cut!.type,'Round')
 assert.equal(before.equipment!.bench!.max[1],1.05)
 assert.ok(Math.abs(before.equipment!.top+before.equipment!.drop-before.level)<1e-8)
 assert.equal(siteReport(d).rows.length,7)
 assert.ok(!/video|camera|marks|pose|media/i.test(file))
 assert.throws(()=>extend(before),/equipment/)
 const geom=siteMesh(before)
 assert.ok(geom.data.length>1000&&geom.data.every(Number.isFinite))
 assert.deepEqual(siteMesh(drawing(next)).data,geom.data)
})
test('elbows, collars and grill placements reflect the entire run profile',()=>{
 for(const profile of ['Square sheet','Rectangular sheet','Round pipe','Round sheet']){
  const d=start()
  Object.assign(d.values,{profile,nextLength:3,ductWidth:340,ductHeight:210,wallGap:620})
  Object.assign(d.values,place(d,extend(drawing(d))))
  Object.assign(d.values,place(d,{station:'Grill'}))
  const s=drawing(d),cut=s.equipment!.hood.cut!
  assert.equal(cut.w,s.p.height);assert.equal(cut.d,s.p.width)
  assert.ok(s.total!>0)
  assert.ok(siteMesh(s,false).data.every(Number.isFinite))
 }
})
test('invalid spans, reversals, clashes and room exits cannot be accepted as clear',()=>{
 const d=around()
 assert.throws(()=>place(d,{station:'Hood'}),/Column/)
 assert.throws(()=>place(d,{nextWay:'Left',way1:'Left'}),/room/)
 assert.throws(()=>place(d,{legCount:2,way2:'Left'}),/reverse/)
 assert.throws(()=>studyAdapter(spec).validate({...d,values:{...d.values,legCount:25}}))
 assert.throws(()=>studyAdapter(spec).validate({...d,values:{...d.values,span1:-1}}))
 Object.assign(d.values,{span1:4})
 assert.equal(drawing(d).total,undefined)
 assert.ok(siteReport(d).warnings.length)
})
test('v5 project upgrade keeps manual length and rates and starts an empty site',()=>{
 const d=openStudy(spec)
 Object.assign(d.values,{task:'By length',straightLength:2.18,pipeRate:568})
 const old=JSON.parse(saveStudy(spec,d));old.version=5
 for(const key in {...quoteDefaults,...networkDefaults,...airDefaults,...shopDefaults})delete old.values[key]
 for(const key of Object.keys(siteDefaults))delete old.values[key]
 assert.deepEqual(openStudy(spec,JSON.stringify(old)),d)
 delete old.values.ductWidth
 assert.throws(()=>openStudy(spec,JSON.stringify(old)))
 const ids=registry(spec,d.id).map(f=>f.id)
 assert.ok(Object.keys(siteDefaults).every(k=>ids.includes(k)))
})
const mark=(point:XYZ)=>({point,up:1})
test('matching three floor corners rejects wrong width, reversed depth and non-floor hits',()=>{
 const a=reference([],mark([3,1,2]),6,4)
 assert.throws(()=>reference(a,mark([3,1,7]),6,4),/120/)
 assert.throws(()=>reference(a,{point:[3,1,8],up:0},6,4),/floor/)
 const ab=reference(a,mark([3,1,8]),6,4)
 assert.throws(()=>reference(ab,mark([7,1,2]),6,4),/120/)
 const abc=reference(ab,mark([-1,1,2]),6,4)
 const data=new Float32Array([1,2,3,1,0,0,1])
 assert.equal(register(data,ab).length,0)
 assert.deepEqual([...register(data,abc)],[0,3,3,0,0,1,1])
 assert.deepEqual(aim(abc,[1,2,1],mark([1.9,1,5])),{nextWay:'Right',nextLength:2})
 assert.deepEqual(aim(abc,[1,2,1],mark([-.5,1,3])),{nextWay:'Front',nextLength:2.5})
})
test('screen matching fits two taps with visual rotation and scale only',()=>{
 const d:StudyDoc=shop(),file=saveStudy(spec,d)
 const fit=matchScreen([0,0],[100,0],[50,30],[50,230])
 assert.deepEqual(fit,{x:50,y:30,zoom:2,roll:90})
 assert.equal(saveStudy(spec,d),file)
 assert.throws(()=>matchScreen([0,0],[100,0],[50,30],[50,31]))
})

test('shop example applies and rolls back in a single project edit',()=>{
 const d=start()
 const svc=new DocumentService().register(studyAdapter(spec)),view=svc.create(d).attach(true)
 view.commit(0,[{changes:shopExample(d)}])
 const s=drawing(view.snapshot().value)
 assert.equal(s.parts.length,4);assert.equal(s.supports.length,5);assert.ok(s.equipment?.bench)
 assert.equal(s.length,5.277)
 assert.ok(!siteMesh(s).label.includes('short bend'))
 view.step(1,-1);assert.deepEqual(view.snapshot().value,d)
})
