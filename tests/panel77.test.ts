import test from 'node:test'
import assert from 'node:assert/strict'
import {verifyStock} from './fixtures/stock-check'
import {planPanels} from '../src/sdk/panel-planner'
import {openStudy} from '../src/sdk/studies'
import {build,spec} from '../src/addins/cabinet/model'
import {passes,remnants} from '../src/addins/cabinet/sequence'
const stock={widthMm:100,heightMm:60,kerfMm:3}
const panel=(widthMm:number,heightMm:number,id='A')=>({widthMm,heightMm,id})
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6)
test('base cabinet fits two sheets, all nine parts replay and costs agree',()=>{
 const d=openStudy(spec),r=build(d)
 assert.equal(r.nesting.cuts.length,9);assert.equal(r.nesting.baselineSheets,3)
 assert.equal(r.nesting.sheets,2);assert.equal(r.savingPaise,245000)
 assert.equal(r.cost!.rows.find(l=>l.sku==='Sheet')!.net,2)
 assert.equal(r.nesting.trials,30)
 verifyStock(r.nesting,r.panels.parts)
 near(r.waste,r.trim+(r.nesting.kerfMm2+r.nesting.remnantMm2)/1e6)
 near(r.trim,2*(2440*1220-2430*1210)/1e6)
})
test('replay exact-fit panels without phantom cutting operations or waste',()=>{
 const list=[panel(100,60,'first'),panel(60,100,'last')]
 const plan=planPanels(list,stock)
 verifyStock(plan,list)
 assert.deepEqual(plan.operations,[]);assert.deepEqual(plan.remnants,[])
 assert.equal(plan.utilization,1);assert.equal(plan.wasteMm2,0)
 assert.equal(plan.cuts[1].turned,true)
})
test('grain lock, oversized exclusion and incomplete quote',()=>{
 const list=[panel(60,100)]
 const plan=planPanels(list,stock,true)
 verifyStock(plan,list)
 assert.equal(plan.sheets,0);assert.equal(plan.utilization,0)
 assert.throws(()=>passes(plan,0));assert.throws(()=>remnants(plan,0))
 const d=openStudy(spec)
 Object.assign(d.values,{stockW:600,stockH:500,grain:'Locked'})
 const r=build(d)
 assert.equal(r.cost,undefined);assert.equal(r.savingPaise,null)
})
test('fractional kerf matching an entire remaining strip has no microscopic offcut',()=>{
 const list=[panel(867.1,1594.8)]
 const plan=planPanels(list,{widthMm:1178,heightMm:1598,kerfMm:3.2},true)
 verifyStock(plan,list)
 assert.ok(plan.remnants.every(p=>Math.min(p.w,p.h)>.001))
 near(plan.wasteMm2,plan.kerfMm2+plan.remnantMm2)
})
test('trim offsets, formula-safe CSV values and cut replay',()=>{
 const list=[panel(50,60,'=panel A'),panel(47,60,'panel B')]
 const plan=planPanels(list,stock,true)
 verifyStock(plan,list)
 assert.equal(plan.operations.length,1)
 assert.match(passes(plan,5),/"'=panel A",1,5,5,100,60,"X",55,60,3/)
 assert.equal(remnants(plan,5).split('\r\n').length,1)
})
test('sub-kerf edge loss is clipped to the sheet, zero kerf admits touching parts',()=>{
 const list=[panel(99,60)]
 const plan=planPanels(list,stock)
 verifyStock(plan,list)
 assert.equal(plan.kerfMm2,60);assert.equal(plan.operations[0].lossMm,1)
 const pair=[panel(50,60,'a'),panel(50,60,'b')]
 const same=planPanels(pair,{...stock,kerfMm:0})
 verifyStock(same,pair);assert.equal(same.sheets,1)
})
test('invalid identifiers and unbounded requests fail before optimization',()=>{
 assert.throws(()=>planPanels([panel(10,20,' ')],stock))
 assert.throws(()=>planPanels([panel(10,20),panel(20,10)],stock))
 assert.throws(()=>planPanels([panel(0,1)],stock))
 assert.throws(()=>planPanels(Array.from({length:65},(_,i)=>panel(2,2,String(i))),stock))
})
test('all case presets and both grain policies produce repeatable layouts',()=>{
 for(const preset of Object.values(spec.presets))for(const grain of ['Free','Locked']){
  const d=openStudy(spec)
  Object.assign(d.values,preset,{grain})
  const a=build(d),b=build(d)
  verifyStock(a.nesting,a.panels.parts)
  assert.deepEqual(a.nesting,b.nesting)
  if(grain==='Locked')assert.ok(!a.nesting.cuts.some(c=>c.turned))
 }
})
