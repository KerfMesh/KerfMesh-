import assert from 'node:assert/strict'
import test from 'node:test'
import {DocumentService} from '../src/sdk/documents'
import {openStudy,saveStudy,studyAdapter,type StudyDoc} from '../src/sdk/studies'
import type {Changes} from '../src/sdk/studio'
import {toMetric} from '../src/addins/duct/air-fields'
import {sizeAir} from '../src/addins/duct/air-sizing'
import {analyzeAir} from '../src/addins/duct/air-network'
import {spec} from '../src/addins/duct/model'
import {branchEdit} from '../src/addins/duct/network'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {drawing,place} from '../src/addins/duct/site-plan'

function run(values:Changes={},scene='join'){
 const doc=launchDuct('?site='+scene)
 Object.assign(doc.values,values)
 const before=drawing(doc),analysis=analyzeAir(before)
 const proposal=sizeAir(before,analysis.spans)
 return {doc,before,...proposal}
}
function applied(doc:StudyDoc,changes:Changes){
 const next={...doc,values:{...doc.values,...place(doc,changes)}}
 const s=drawing(openStudy(spec,saveStudy(spec,next)))
 const {spans}=analyzeAir(s)
 assert.ok(spans.length)
 for(const l of spans)assert.ok(l.speedMps<=s.v.target+1e-8,l.id)
 assert.deepEqual(sizeAir(s,spans).changes,{})
 return s
}
test('CFM and m³/h yield identical stocked sizes for purchased pipe and round sheet',()=>{
 const metric=toMetric(849.50539776,'m³/h'),converted=toMetric(500,'CFM')
 assert.ok(Math.abs(metric-converted)<1e-9)
 for(const profile of ['Round sheet','Round pipe']){
  const ref=run({profile,diameter:200,flow:metric})
  const other=run({profile,diameter:200,flow:converted})
  assert.deepEqual(other.changes,ref.changes)
  assert.equal(other.changes.diameter,250)
  assert.equal(other.rows[0].suggested,'Ø250 mm')
  const after=applied(other.doc,other.changes)
  assert.deepEqual(after.points,other.before.points)
 }
})
test('sheet widths step up in 25 mm increments, keeping rectangular height constant',()=>{
 for(const profile of ['Square sheet','Rectangular sheet']){
  const {doc,changes}=run({profile,ductWidth:350,ductHeight:150,flow:900,target:5})
  // Required 50,000 mm²: 223.61 mm square or 333.34 mm wide by 150 mm.
  const s=applied(doc,changes)
  assert.equal(s.p.width,profile==='Square sheet'?225:350)
  assert.equal(s.p.height,profile==='Square sheet'?225:150)
 }
 const r=run({profile:'Rectangular sheet',ductWidth:400,ductHeight:200,flow:900})
 assert.equal(applied(r.doc,r.changes).p.width,250)
})
test('one undoable network size edit follows peak trunk flows and the actual outlet IDs',()=>{
 const {doc,changes,issues,rows}=run({flow:350,air1:450,air2:350},'network')
 assert.deepEqual(issues,[])
 assert.deepEqual(rows.map(r=>r.id+': '+r.suggested),['S1: Ø315 mm','S2: Ø225 mm','B1: Ø180 mm','B2: Ø160 mm'])
 const copy=structuredClone(doc)
 const proposed=applied(doc,changes)
 assert.deepEqual(doc,copy)
 assert.equal(proposed.parts[1].taperM,.3)
 const svc=new DocumentService().register(studyAdapter(spec)),owner=svc.create(doc),view=owner.attach(true)
 view.commit(0,[{changes}])
 assert.deepEqual(drawing(view.snapshot().value).points,proposed.points)
 view.step(1,-1)
 assert.deepEqual(view.snapshot().value,doc)
 view.release();owner.close();svc.unregister()
})
test('an inherited locked span and a locked branch retain their dimensions after resizing upstream',()=>{
 const {doc,changes,issues,rows}=run({legCount:2,span2:1,flow:300,air4:200,lockS2:'On',lockB4:'On',
  ...branchEdit(4,1,'T','Right',.8,1,200,200)})
 assert.deepEqual(issues,[])
 assert.deepEqual(rows.filter(r=>r.locked).map(r=>r.id),['S2','B4'])
 assert.equal(changes.size2,250)
 assert.equal(changes.outlet4,undefined)
 const s=applied(doc,changes)
 assert.equal(s.p.width,200)
 assert.equal(s.tip.width,250)
 assert.equal(s.branches[0].p.width,200)
})
test('short and vertical runs share upstream stock when a transition cannot fit',()=>{
 for(const next of [{way2:'Right',span2:.3},{way2:'Down',span2:.5}]){
  const r=run({legCount:2,...next,flow:300,air1:500,...branchEdit(1,1,'T','Right',.5,1,160,160)})
  assert.deepEqual(r.issues,[])
  const s=applied(r.doc,r.changes)
  assert.equal(s.tip.width,250)
  assert.equal(s.parts[1].taperM,0)
 }
})
test('locks over target, missing demand, incompatible clearances and no match yield no partial edits',()=>{
 const demand={flow:300,air1:750,...branchEdit(1,1,'T','Right',.7,1,100,100)}
 for(const [values,reason] of [
  [{...demand,lockB1:'On'},/B1 locked/],
  [{...demand,air1:0},/airflow/],
  [{...demand,ceilingGap:0},/S1 needs more room/],
  [{flow:20000},/800 mm/],
  [{profile:'Square sheet',flow:20000,target:1},/1600 mm/],
  [{profile:'Rectangular sheet',ductHeight:100,flow:12000},/height/]
 ] as const){
  const r=run(values)
  assert.deepEqual(r.changes,{})
  assert.match(r.issues.join(' '),reason)
 }
})
