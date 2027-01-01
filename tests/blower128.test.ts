import test from 'node:test'
import assert from 'node:assert/strict'
import {Inputs,type Changes} from '../src/sdk/studio'
import {openStudy,saveStudy,registry,studyAdapter} from '../src/sdk/studies'
import {quoteDefaults,networkDefaults,airDefaults,shopDefaults,spec} from '../src/addins/duct/model'
import {drawing,place,shopExample,siteReport} from '../src/addins/duct/site-plan'
import {blowerDefaults,routes} from '../src/addins/duct/site-fields'
import {siteMesh} from '../src/addins/duct/site-mesh'
import {advise} from '../src/workspace/agent-insights'
import agent from '../src/addins/duct/agent'

function shop(){
 const doc=openStudy(spec)
 Object.assign(doc.values,shopExample(doc),{task:'Site drawing',roofLevel:4})
 return doc
}
for(const [i,blower] of routes.entries())test('Connected shop • '+blower,()=>{
 const doc=shop(),original=drawing(doc)
 Object.assign(doc.values,place(doc,{blower}))
 const s=drawing(doc),mesh=siteMesh(s)
 assert.deepEqual(s.points,original.points)
 assert.deepEqual(s.equipment,original.equipment)
 assert.equal(s.length,[8.302,10.902,6.877][i])
 assert.equal(s.bends,[6,7,5][i])
 assert.ok(s.total!>original.total!)
 assert.equal(s.fan!.floor,i===2?0:4)
 assert.equal(s.fan!.port[1],i===2?2.725:4.75)
 assert.ok(mesh.data.every(Number.isFinite))
 assert.ok(mesh.radius>siteMesh(original).radius)
 const report=siteReport(doc)
 assert.ok(report.warnings.some(w=>w.includes('Partial subtotal')))
 assert.equal(+report.rows.slice(1).reduce((sum,row)=>sum+Number(row[5]),0).toFixed(3),s.length)
 assert.deepEqual(openStudy(spec,saveStudy(spec,doc)),doc)
})
test('Off by default for v6 projects and strict about missing fields',()=>{
 const doc=shop(),old=JSON.parse(saveStudy(spec,doc))
 old.version=6
 for(const key in {...quoteDefaults,...networkDefaults,...airDefaults,...shopDefaults})delete old.values[key]
 for(const k of Object.keys(blowerDefaults))delete old.values[k]
 const s=drawing(openStudy(spec,JSON.stringify(old)))
 assert.equal(s.fan,undefined)
 assert.deepEqual(s.parts,drawing(doc).parts)
 delete old.values.span1
 assert.throws(()=>openStudy(spec,JSON.stringify(old)))
})
test('Reject blocked or impossible exits without changing the project',()=>{
 const d=shop(),copy=structuredClone(d),blower='Wall to roof'
 assert.throws(()=>place(d,{blower,exitWall:'Right'}),/double back/)
 assert.throws(()=>place(d,{blower,roofLevel:0}),/roof height/)
 assert.throws(()=>place(d,{blower,openingWidth:240}),/small/)
 assert.throws(()=>place(d,{blower,fanReach:6}),/footprint/)
 assert.throws(()=>place(d,{blower,exitWall:'Front',columnX:.5,columnZ:3}),/Column/)
 assert.throws(()=>place(d,{blower,startX:-.2}))
 assert.deepEqual(d,copy)
})
function planner(){
 const d=openStudy(spec),adapter=studyAdapter(spec),history:Changes[]=[]
 let revision=0
 const inputs=new Inputs('duct',{document:d.id,fields:()=>registry(spec,d.id),revision:()=>revision,read:k=>d.values[k],
  validate:changes=>adapter.validate({...d,values:{...d.values,...changes}}),
  commit:changes=>{history.push(d.values);adapter.apply(d,{changes});revision++},
  undo:()=>{d.values=history.pop()!;revision++},redo(){},locate(){}},()=>true)
 function ask(q:string){
  const result=advise(inputs,agent,q)
  assert.ok('rows' in result)
  return result
 }
 return {d,ask,inputs}
}
test('Agent creates a measured plan and connects the blower in reviewed, undoable commands',()=>{
 const {ask,d,inputs}=planner()
 const plan=ask('Create a plan for a 6 by 4 by 3 m room, rectangular duct 400 x 250 mm, go 3 m right then 2 m front')
 assert.equal(d.values.legCount,0)
 plan.apply()
 assert.equal(d.values.task,'Site drawing')
 assert.equal(drawing(d).length,5)
 assert.equal(drawing(d).p.width,400)
 assert.throws(()=>ask('Draw 1 m left'),/already/)
 assert.throws(()=>ask('Put the blower on the terrace via the back wall'),/roof height/)
 const q=ask('Put the blower on the terrace via the back wall and roof height 4 m')
 assert.equal(drawing(d).fan,undefined)
 q.apply()
 assert.equal(drawing(d).fan?.cut.surface,'Back wall')
 assert.equal(drawing(d).fan?.port[1],4.75)
 inputs.undo()
 assert.equal(drawing(d).fan,undefined)
 assert.throws(()=>q.apply())
})
test('Spoken lengths and a wall exit work together without allowing arbitrary fields',()=>{
 const {ask,d}=planner()
 ask('Draw three metres right then two metres front and place the blower outside the back wall.').apply()
 assert.equal(drawing(d).length,6.6)
 assert.throws(()=>ask('span1 5'))
 assert.throws(()=>ask('legCount 0'))
})

import {launchDuct} from '../src/addins/duct/pipe-edit'
test('The demonstration is editable and never replaces a saved route',()=>{
 const example=launchDuct('?site=blower')
 assert.equal(drawing(example).fan?.floor,4)
 const saved=shop()
 assert.deepEqual(launchDuct('?site=blower',saveStudy(spec,saved)),saved)
 assert.throws(()=>place(example,{openingHeight:1200}),/extends past/)
})
test('Direction-first dictation and outdoor rates stay reviewable',()=>{
 const {ask,d,inputs}=planner()
 ask('Draw right three metres, then go front two metres.').apply()
 assert.equal(drawing(d).length,5)
 ask('Place the blower on the roof top and roof height four metres').apply()
 assert.equal(d.values.blower,'Through roof')
 ask('Airflow 900 m³/h').apply()
 assert.equal(d.values.task,'Site drawing')
 assert.equal(d.values.flow,900)
 const price=ask('Outdoor support rate 125 and stand price 1500')
 assert.equal(drawing(d).order?.extra,0)
 price.apply()
 assert.equal(drawing(d).order!.extra,125*drawing(d).order!.count+1500)
 inputs.undo()
 assert.equal(drawing(d).order?.extra,0)
})
