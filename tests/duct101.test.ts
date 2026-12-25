import test from 'node:test'
import assert from 'node:assert/strict'
import {joints,launchDuct,nudge,shapes} from '../src/addins/duct/pipe-edit'
import {drawing,extend,place} from '../src/addins/duct/site-plan'
import {spec} from '../src/addins/duct/model'
import {registry,saveStudy,studyAdapter} from '../src/sdk/studies'
import {DocumentService} from '../src/sdk/documents'

test('practice opens with an editable tube and space for every joint and supported shape',()=>{
 const d=launchDuct('?app=kerfmesh.duct&site=join')
 assert.equal(d.values.task,'Site drawing')
 assert.equal(d.values.profile,'Round pipe')
 assert.equal(d.values.legCount,1)
 assert.equal(d.values.nextLength,1)
 const field=registry(spec,d.id).find(f=>f.id==='profile')!
 assert.deepEqual(shapes.map(m=>m.id).sort(),field.choices!.slice().sort())
 for(const shape of shapes)for(const {name,way} of joints('Right')){
  const doc=structuredClone(d)
  Object.assign(doc.values,{profile:shape.id,nextWay:way})
  Object.assign(doc.values,place(doc,extend(drawing(doc))))
  assert.equal(drawing(doc).bends,name==='Straight'?0:1)
  assert.equal(drawing(doc).length,2.5)
  studyAdapter(spec).validate(doc)
 }
})
test('left and right are relative to the last placed pipe for all four headings',()=>{
 for(const [h,l,r] of [['Right','Back','Front'],['Front','Right','Left'],['Left','Front','Back'],['Back','Left','Right']])
  assert.deepEqual(joints(h).map(j=>j.way),[h,l,r])
 assert.throws(()=>joints('diagonal'))
})
test('project files override shortcuts and ordinary launches keep their usual workspace',()=>{
 const d=launchDuct('?site=shop')
 assert.equal(d.values.station,'Grill')
 const saved=saveStudy(spec,d)
 assert.deepEqual(launchDuct('?site=join',saved),d)
 assert.equal(launchDuct('').values.task,'Duct run')
 assert.equal(launchDuct('?site=other').values.task,'Duct run')
 assert.equal(launchDuct('?site=start').values.legCount,0)
 assert.equal(launchDuct('?site=start').values.task,'Site drawing')
})
test('steppers respect the field bounds, and existing span and section changes can be undone',()=>{
 assert.equal(nudge(790,25,80,800),800)
 assert.equal(nudge(90,-25,80,800),80)
 assert.equal(nudge(.2,.1,.1,30),.3)
 const d=launchDuct('?site=join'),svc=new DocumentService().register(studyAdapter(spec))
 const view=svc.create(d).attach(true)
 view.commit(0,[{changes:{profile:'Rectangular sheet',ductWidth:350,ductHeight:275,span1:2.2}}])
 const s=drawing(view.snapshot().value)
 assert.equal(s.p.label,'350 × 275 mm')
 assert.equal(s.length,2.2)
 view.step(1,-1)
 assert.deepEqual(view.snapshot().value,d)
})
