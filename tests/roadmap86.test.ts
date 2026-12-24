import assert from 'node:assert/strict'
import test from 'node:test'
import {openStudy,saveStudy,studyAdapter,tableCSV,registry} from '../src/sdk/studies'
import {spec,network} from '../src/addins/services/model'
import {spec as cabinet,kitchen} from '../src/addins/cabinet/model'

function straight(){
 const doc=openStudy(spec)
 studyAdapter(spec).apply(doc,{changes:spec.presets['Straight runs']})
 return doc
}
test('three routes share a room with separate levels and itemized length waste',()=>{
 const doc=straight(),r=network(doc)
 assert.equal(registry(spec,doc.id).length,Object.keys(spec.defaults).length)
 for(const l of r.lines){
  assert.ok(Math.abs(l.lengthM-5.4)<1e-9)
  assert.equal(l.bends,0)
 }
 assert.equal(new Set(r.lines.map(l=>l.y)).size,3)
 assert.equal(r.cost?.total,Math.round(5.67*1335*100))
 assert.ok(Math.abs(r.lines[2].ratio-7.68)<1e-7)
 assert.deepEqual(network(openStudy(spec,saveStudy(spec,doc))),r)
 doc.values.conductors=50
 assert.equal(network(doc).cost,null)
})
test('room transfer, detour, full barrier, detachment and cutout',()=>{
 const d=straight(),room=network(d).space,adapter=studyAdapter(spec)
 room.obstacles=[{id:'column',min:[2,0,1],max:[3,3,3]}]
 adapter.apply(d,{room})
 const r=network(d)
 assert.ok(r.lines.every(l=>l.resolved&&l.bends===2&&l.lengthM>5.4))
 assert.ok(r.cost?.rows.some(x=>x.sku==='bend'&&x.bill===6))
 assert.deepEqual(network(openStudy(spec,saveStudy(spec,d))),r)
 room.obstacles=[{id:'wall',min:[2,0,0],max:[3,3,4]}]
 adapter.apply(d,{room})
 assert.equal(network(d).cost,null)
 assert.ok(spec.calculate(d).warnings.every(w=>w.includes('wall')))
 room.plan.shape='Central column'
 room.obstacles=[]
 adapter.apply(d,{room})
 assert.ok(network(d).lines.every(l=>l.bends>0))
 d.values.width=8
 assert.throws(()=>adapter.validate(d),/Detach/)
 adapter.apply(d,{room:null})
 adapter.validate(d)
})
test('kitchen cuts reconcile unique pieces, stock, grain, labour, hardware and CSV',()=>{
 const d=openStudy(cabinet)
 for(const grain of ['Free','Locked']){
  d.values.grain=grain
  const r=kitchen(d)
  assert.equal(r.cuts.length,29)
  assert.equal(new Set(r.cuts.map(c=>c.id)).size,r.cuts.length)
  assert.ok(r.sheets<=r.separate)
  for(const c of r.cuts){
   assert.ok(c.x+c.widthMm<=2430&&c.y+c.heightMm<=1210&&c.sheet<=r.sheets)
   if(grain==='Locked')assert.ok(!c.turned)
   for(const b of r.cuts)if(c!==b&&c.sheet===b.sheet)
    assert.ok(c.x+c.widthMm+3<=b.x||b.x+b.widthMm+3<=c.x||c.y+c.heightMm+3<=b.y||b.y+b.heightMm+3<=c.y)
  }
  assert.equal(r.cost!.rows.find(x=>x.sku==='Handle')!.net,6)
  assert.equal(r.cost!.total,r.cost!.rows.reduce((n,x)=>n+x.cost!,450000))
  assert.equal(tableCSV(r.rows).split('\r\n').length,30)
 }
 d.values.stockW=500
 assert.equal(kitchen(d).cost,null)
})

import {historyFile} from '../src/addins/sketch/native'
import {initial} from '../src/addins/sketch/model'
test('native recipe retains solved coordinates, copy axis and revolution',()=>{
 const d=initial()
 d.profile.plane='YZ'
 d.profile.features[0].count=2
 const file=JSON.parse(historyFile(d))
 assert.equal(file.result,'array')
 assert.deepEqual(file.features[1].step,[0,350,0])
 assert.deepEqual(file.features[0].profile[0],[40,40])
 assert.equal(file.features[0].height,40)
 d.mode='Revolve'
 const turned=JSON.parse(historyFile(d))
 assert.equal(turned.features.length,1)
 assert.equal(turned.features[0].degrees,360)
})
