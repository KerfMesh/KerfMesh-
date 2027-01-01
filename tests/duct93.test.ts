import test from 'node:test'
import assert from 'node:assert/strict'
import {openStudy,saveStudy,studyAdapter,registry,tableCSV} from '../src/sdk/studies'
import {airLoss} from '../src/sdk/airflow'
import {quoteDefaults,networkDefaults,airDefaults,shopDefaults,spec,run,extras} from '../src/addins/duct/model'
import {added} from '../src/addins/duct/section'
import {DocumentService} from '../src/sdk/documents'
import type {Changes} from '../src/sdk/studio'

function study(changes:Changes={}){
 const doc=openStudy(spec)
 Object.assign(doc.values,spec.presets['Straight run'],changes)
 studyAdapter(spec).validate(doc)
 return doc
}
const near=(x:number,y:number)=>assert.ok(Math.abs(x-y)<1e-8,x+' vs '+y)

test('square duct links both sides, includes the seam once and reconciles supplier price',()=>{
 const doc=study({profile:'Square sheet',ductHeight:800})
 const r=run(doc)
 near(r.sheetM2,6.125);near(r.massKg,38.465)
 assert.equal(r.cost!.rows[0].cost,423115)
 assert.equal(r.cost!.total,513115)
 near(r.loss.speedMps,750/3600/.09)
 doc.values.toX=4.5
 near(run(doc).sheetM2,4.9)
})
test('purchased pipe uses only length for supply, with no waste on installation or hangers',()=>{
 const doc=study({profile:'Round pipe',pipeRate:900,pipeMass:4,waste:10,installRate:125})
 const r=run(doc)
 near(r.sheetM2,0);near(r.massKg,20);near(r.steelN,20*9.80665)
 assert.deepEqual(r.cost!.rows.map(x=>[x.sku,x.bill,x.cost]),[
  ['Pipe',5.5,495000],['Support',3,90000],['Installation',5,62500]])
 assert.equal(r.cost!.total,647500)
 Object.assign(doc.values,{gauge:2,metal:53,seam:95,density:9000})
 assert.deepEqual(run(doc).cost,r.cost)
})
test('rectangular width controls routing, height controls ceiling drops, section area drives speed',()=>{
 const doc=study({profile:'Rectangular sheet',ductWidth:300,ductHeight:200,rateBasis:'Per m²',areaRate:800})
 const r=run(doc)
 near(r.sheetM2,5.125);near(r.massKg,32.185);near(r.profile.hydraulicM,.24)
 near(r.loss.speedMps,750/3600/.06);near(r.supports[0].dropM,.45)
 assert.equal(r.cost!.total,500000)
 doc.values.density=8000
 near(run(doc).massKg,32.8);assert.equal(run(doc).cost!.total,500000)
 doc.values.ductHeight=1000
 assert.throws(()=>run(doc),/clearance/)
 Object.assign(doc.values,{ductHeight:200,ductWidth:900})
 assert.throws(()=>run(doc),/clearance/)
})
test('a taller rectangular run detours around a beam, blocked route withholds the quote',()=>{
 const d=study({profile:'Rectangular sheet',level:2,beam:'On',drop:.7,fromZ:2,toZ:2,ductWidth:200,ductHeight:200})
 assert.equal(run(d).route.bends,0)
 d.values.ductHeight=600
 const r=run(d)
 assert.equal(r.route.bends,2);near(r.route.lengthM,7.352)
 assert.equal(r.fittings.length,2)
 d.values.beamD=4
 assert.equal(run(d).cost,undefined)
})
test('round sheet stock, mass and per-area pricing remain separate',()=>{
 const r=run(study({diameter:300,seam:0,rateBasis:'Per m²',waste:5}))
 near(r.sheetM2,Math.PI*.3*5)
 near(r.massKg,r.sheetM2*.0008*7850)
 assert.equal(r.cost!.rows[0].bill,4.948009)
 assert.equal(r.cost!.rows[0].cost,395841)
})
test('v1 opening keeps round dimensions and original rates, v2 round-trips profile edits',()=>{
 const d=study({diameter:275,metal:122})
 const legacy=JSON.parse(saveStudy(spec,d))
 legacy.version=1
 for(const key in {...quoteDefaults,...networkDefaults,...airDefaults,...shopDefaults})delete legacy.values[key]
 for(const key of Object.keys({...added,...extras}))delete legacy.values[key]
 const migrated=openStudy(spec,JSON.stringify(legacy))
 assert.deepEqual(migrated,d)
 delete legacy.values.seam
 assert.throws(()=>openStudy(spec,JSON.stringify(legacy)))
 const v2=study({profile:'Square sheet',material:'GI',installRate:80})
 const saved=saveStudy(spec,v2)
 assert.equal(JSON.parse(saved).version,12)
 const old=JSON.parse(saved)
 old.version=2
 for(const key in {...quoteDefaults,...networkDefaults,...airDefaults,...shopDefaults})delete old.values[key]
 for(const key of Object.keys(extras))delete old.values[key]
 assert.deepEqual(openStudy(spec,JSON.stringify(old)),v2)
 delete old.values.pipeRate
 assert.throws(()=>openStudy(spec,JSON.stringify(old)))
 assert.deepEqual(openStudy(spec,saved),v2)
 assert.throws(()=>openStudy(spec,JSON.stringify({...JSON.parse(saved),values:legacy.values})))
})
test('typed profile changes support undo and redo, and preserve the quote on failed edits',()=>{
 const d=study(),svc=new DocumentService().register(studyAdapter(spec)),owner=svc.create(d),view=owner.attach(true)
 const read=()=>view.snapshot().value
 const ids=registry(spec,d.id).map(f=>f.id)
 assert.equal(ids.length,new Set(ids).size)
 for(const id of Object.keys(added))assert.ok(ids.includes(id))
 view.commit(0,[{changes:{profile:'Round pipe'}}])
 const pipe=read()
 assert.equal(run(pipe).cost!.total,540000)
 assert.throws(()=>view.commit(1,[{changes:{pipeMass:0}}]))
 assert.deepEqual(read(),pipe)
 view.step(1,-1);assert.deepEqual(read(),d)
 view.step(2,1);assert.deepEqual(read(),pipe)
 view.release();owner.close();svc.unregister()
})
test('invalid rates, dimensions and profiles fail, export quotes user text safely',()=>{
 const cases:Changes[]=[{profile:'bad'},{density:NaN},{ductWidth:-1},{waste:101},{installRate:-2},{material:' '}]
 for(const changes of cases)
  assert.throws(()=>study(changes))
 assert.match(tableCSV(spec.calculate(study({material:'=unsafe'})).rows),/"'=unsafe"/)
 const a={diameterM:.3,lengthM:1,flowM3s:1,density:1.2,darcy:.02,bends:0,elbowK:0,endK:1}
 assert.throws(()=>airLoss({...a,areaM2:0}))
})
