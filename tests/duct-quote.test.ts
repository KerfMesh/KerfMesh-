import test from 'node:test'
import assert from 'node:assert/strict'
import {quote,sale} from '../src/addins/duct/quote'
import {spec,quoteDefaults,networkDefaults,airDefaults,shopDefaults,type V} from '../src/addins/duct/model'
import {startDuctWorkspace} from '../src/addins/duct/feature-start'
import {drawing} from '../src/addins/duct/site-plan'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {ratings} from '../src/addins/duct/selection'
import {openStudy,saveStudy,studyAdapter,registry} from '../src/sdk/studies'
import {DocumentService} from '../src/sdk/documents'

test('shop quantities use committed legs, hood and mounting schedule once',()=>{
 const doc=launchDuct('?site=shop')
 const s=drawing(doc),q=quote(s.v,s)
 assert.equal(q.cost,1045231)
 assert.equal(q.customer?.total,Math.round(s.total!*100))
 assert.deepEqual(q.items.map(i=>i.name),['Sheet','Elbow','Support','Hood panels'])
 assert.equal(q.items[1].quantity,4)
 assert.equal(q.items[2].quantity,5)
 const preview=drawing({...doc,values:{...doc.values,nextLength:4}})
 assert.deepEqual(quote(preview.v,preview),q)
 assert.throws(()=>quote(s.v,preview),/current drawing/)
 assert.equal(quote(s.v,{...s,issues:['S1 blocked']}).customer,undefined)
})
test('zero rates or an empty drawing prevent sharing a partial subtotal',()=>{
 for(const key of ['metal','hoodRate','elbowRate','supportRate']){
  const d=launchDuct('?site=shop')
  d.values[key]=0
  const s=drawing(d),q=quote(s.v,s)
  assert.equal(q.customer,undefined,key)
  assert.equal(q.missing.length,1)
 }
 const empty=drawing(launchDuct('?site=start'))
 assert.equal(quote(empty.v,empty).customer,undefined)
})
test('outdoor quote withholds missing prices, then reconciles to the site including the selected blower',()=>{
 const d=launchDuct('?site=blower'),s=drawing(d)
 assert.equal(quote(s.v,s).missing.length,3)
 Object.assign(d.values,{fanChoice:ratings[0].name,fan10Low:8900,standRate:1500,outdoorRate:125.5,installRate:220,waste:12.5})
 const priced=drawing(d),q=quote(priced.v,priced)
 assert.equal(q.customer!.total,Math.round(priced.total!*100))
 assert.equal(q.items.find(i=>i.name==='Outdoor supports')?.cost,62750)
 assert.ok(q.customer!.notes.some(n=>n.includes('discharge excluded')))
 assert.equal(q.items.filter(i=>i.name==='Installation').length,1)
})
test('straight quick price applies extra stock once, keeps costs private and does not copy estimate-only adjustments',()=>{
 const {data}=startDuctWorkspace('?app=kerfmesh.duct&feature=sheet-cost')
 const v={...data.values,quoteBusiness:'Pune Shop',fabrication:200,freight:80,marginPct:20,taxPct:18,discountPct:35,reservePct:10} as V
 const q=quote(v)
 assert.equal(q.cost,600000)
 assert.equal(q.customer!.beforeTax,750000)
 assert.equal(q.customer!.tax,135000)
 assert.equal(q.customer!.total,885000)
 assert.equal(q.customer!.business,'Pune Shop')
 assert.equal(q.customer!.items[0].quantity,'6.5 m²')
 assert.doesNotMatch(JSON.stringify(q.customer),/margin|unitRate|cost|areaRate|572000|600000|waste/i)
 assert.equal(quote({...v,areaRate:0}).customer,undefined)
 assert.equal(quote({...v,taxPct:1.001}).customer,undefined)
 assert.equal(quote({...v,profile:'Round pipe',pipeRate:0}).customer,undefined)
})
test('gross margin is not markup and monetary rounding happens once per step',()=>{
 assert.equal(sale(5870000,20,0).total,7337500)
 assert.equal(sale(2,20,0).total,3)
 assert.equal(sale(5,0,10).total,6)
 for(const bad of [NaN,-1,100,0.001])assert.throws(()=>sale(100,bad,0))
 assert.throws(()=>sale(Number.MAX_SAFE_INTEGER,95,100))
})
test('v8 upgrades without losing site data and v12 quotation edits are scoped and undoable',()=>{
 const d=launchDuct('?site=shop')
 const old=JSON.parse(saveStudy(spec,d));old.version=8
 for(const k in {...quoteDefaults,...networkDefaults,...airDefaults,...shopDefaults})delete old.values[k]
 assert.deepEqual(openStudy(spec,JSON.stringify(old)),d)
 delete old.values.fanChoice
 assert.throws(()=>openStudy(spec,JSON.stringify(old)))
 for(const id in quoteDefaults)assert.ok(registry(spec,d.id).some(f=>f.id===id&&f.target===d.id))
 const service=new DocumentService().register(studyAdapter(spec)),owner=service.create(d),view=owner.attach(true)
 view.commit(0,[{changes:{marginPct:18.5,quoteBusiness:'ABC Engineering'}}])
 const changed=view.snapshot().value
 assert.deepEqual(openStudy(spec,saveStudy(spec,changed)),changed)
 assert.throws(()=>view.commit(1,[{changes:{marginPct:100}}]))
 view.step(1,-1)
 assert.deepEqual(view.snapshot().value,d)
 view.release();owner.close();service.unregister()
})
