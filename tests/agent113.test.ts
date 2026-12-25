import test from 'node:test'
import assert from 'node:assert/strict'
import {Inputs,type Changes} from '../src/sdk/studio'
import {openStudy,registry,studyAdapter} from '../src/sdk/studies'
import {spec} from '../src/addins/duct/model'
import duct from '../src/addins/duct/agent'
import interior from '../src/addins/interior/agent'
import {sample,fields,read,change,validate} from '../src/addins/interior/design'
import {command,promptBinding} from '../src/workspace/agent'

function room(){
 const d=sample()
 let rev=0
 const inputs=new Inputs('interior',{document:d.id,revision:()=>rev,fields:()=>fields(d),read:k=>read(d,k),
  validate:v=>{const next=structuredClone(d);change(next,v);validate(next)},
  commit:v=>{change(d,v);rev++},undo(){},redo(){},locate(){}},()=>true)
 return {d,ask:(text:string)=>command(inputs,interior,text)}
}
function planner(){
 const d=openStudy(spec)
 const model=studyAdapter(spec)
 let rev=0,active=true
 const history:Changes[]=[]
 const inputs=new Inputs('duct',{document:d.id,revision:()=>rev,fields:()=>registry(spec,d.id),read:k=>d.values[k],
  validate:v=>{const next=structuredClone(d);model.apply(next,{changes:v});model.validate(next)},
  summary:v=>spec.calculate({...d,values:{...d.values,...v}}).summary,
  commit:changes=>{history.push(d.values);model.apply(d,{changes});rev++},
  undo(){d.values=history.pop()!;rev++},redo(){},locate(){}},()=>active)
 return {d,inputs,ask:(text:string)=>command(inputs,duct,text),leave:()=>active=false}
}
test('all example buttons produce a real preview with no mutation',()=>{
 for(const text of interior.examples){const {d,ask}=room(),copy=structuredClone(d);assert.ok(ask(text).rows.length);assert.deepEqual(d,copy)}
 for(const text of duct.examples){const {d,ask}=planner(),copy=structuredClone(d);assert.ok(ask(text).rows.length);assert.deepEqual(d,copy)}
})
test('interior sizes, budget, rotation and finishes use registered targets',()=>{
 const {d,ask}=room()
 ask('Set room 20 x 16 ft and budget ₹180000').apply()
 assert.equal(d.room.width,6.096);assert.equal(d.room.depth,4.8768);assert.equal(d.budget,180000)
 ask('rotate sofa 180 degrees and sofa finish leather').apply()
 assert.equal(d.parts[1].rotation,180);assert.equal(d.parts[1].finish,'Leather')
 ask('rotate sofa 2 to 0 degrees').apply()
 assert.equal(d.parts[1].rotation,0)
 assert.throws(()=>ask('room 1 x 20 m'))
 assert.throws(()=>ask('room width 340 kg'))
 assert.throws(()=>ask('budget 100 and budget 200'))
 assert.throws(()=>ask('delete all'))
 assert.throws(()=>ask('diameter 250 mm'))
})
test('duct compound transaction, report, stale rejection, scope, undo and hood mode',()=>{
 const {ask,d,inputs,leave}=planner()
 const original=structuredClone(d)
 const prior=ask('diameter 300 mm')
 const p=ask('length 25 ft and diameter 30 cm')
 assert.ok(p.compare.some(([k])=>k==='Estimate'))
 assert.deepEqual(d,original)
 p.apply()
 assert.equal(d.values.diameter,300);assert.equal(d.values.straightLength,7.62);assert.equal(d.values.task,'By length')
 assert.throws(()=>prior.apply());assert.throws(()=>p.apply())
 inputs.undo();assert.deepEqual(d,original)
 ask('hood 3 x 1.2 x 0.45 m').apply()
 assert.equal(d.values.hoodLength,3000);assert.equal(d.values.hoodRise,450)
 ask('rectangular duct 350 x 220 mm').apply()
 assert.equal(d.values.profile,'Rectangular sheet');assert.equal(d.values.ductHeight,220)
 for(const text of ['diameter 900 mm','flow 200 and length 5 m','hood length 4 m and diameter 250 mm','__proto__ 1','span1 20','budget 4','diameter 500 mm and send email'])assert.throws(()=>ask(text))
 const later=ask('diameter 450 mm');leave();assert.throws(()=>later.apply())
})
test('prompt field is private, bounded, never stored or exposed through Inputs',()=>{
 const p=promptBinding(()=>true),inputs=new Inputs('test',p.source,()=>true)
 assert.equal(p.set('budget 123'),'budget 123')
 assert.deepEqual(inputs.describe().fields,[])
 assert.throws(()=>p.set('a'.repeat(201)))
})
