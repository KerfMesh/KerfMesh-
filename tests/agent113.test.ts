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
 return {d,inputs,ask:(text:string)=>command(inputs,interior,text)}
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

import {advise,appliedPlan,clearJournal,journal,record} from '../src/workspace/agent-insights'
import {deviceReady,translateOnDevice} from '../src/workspace/device-agent'

test('assistant reads live fields and follows a scoped relative edit with real units',()=>{
 const {inputs,d}=room()
 const answer=advise(inputs,interior,'What is the room width?')
 assert.ok('lines' in answer);assert.equal(answer.focus,'room.width')
 assert.deepEqual(answer.lines[0],['Width','5.6 m'])
 const plan=advise(inputs,interior,'Increase it by 10%',answer.focus)
 assert.ok('rows' in plan)
 assert.equal(d.room.width,5.6)
 plan.apply()
 assert.equal(d.room.width,6.16)
 const next=advise(inputs,interior,'Reduce it by 16 cm',appliedPlan(plan).focus)
 assert.ok('rows' in next);next.apply()
 assert.equal(d.room.width,6)
 assert.throws(()=>advise(inputs,interior,'Increase it by 10%'))
 assert.throws(()=>advise(inputs,interior,'Increase it by 1 m','prices.Plant'))
 assert.throws(()=>advise(inputs,interior,'Increase height by 1 kg'))
 assert.throws(()=>advise(inputs,interior,'Decrease width by 20 m'))
})
test('compound design requests and rupee groupings keep one atomic review',()=>{
 const {inputs,d}=room()
 const plan=advise(inputs,interior,interior.ideas[3])
 assert.ok('rows' in plan)
 assert.equal(plan.rows.length,3)
 plan.apply()
 assert.deepEqual([d.room.width,d.room.depth,d.budget],[6,5,180000])
 const amount=advise(inputs,interior,'Make the budget 2.5 lakh')
 assert.ok('rows' in amount);amount.apply();assert.equal(d.budget,250000)
 assert.throws(()=>advise(inputs,interior,'budget ₹1,5'))
 assert.throws(()=>advise(inputs,interior,'change width to 6 m and delete all'))
})
test('agent reads planner metrics and validates relative updates and changed revisions',()=>{
 const {inputs,d,ask}=planner()
 const answer=advise(inputs,duct,'Design summary')
 assert.ok('lines' in answer)
 assert.ok(answer.lines.some(([key])=>key==='Estimate'))
 const plan=advise(inputs,duct,'Can you increase the diameter by 2.5 cm?')
 assert.ok('rows' in plan)
 assert.equal(plan.rows.find(row=>row.field.id==='diameter')?.to,275)
 ask('diameter 300 mm').apply()
 assert.throws(()=>plan.apply())
 assert.equal(d.values.diameter,300)
 for(const idea of duct.ideas)assert.ok(advise(inputs,duct,idea))
})
test('history retains only bounded reviewed details for this live binding',()=>{
 const first=room().inputs,other=room().inputs
 for(let i=0;i<25;i++)record(first,{title:'Report '+i,lines:[]},'Local')
 assert.equal(journal(first).length,20)
 assert.equal(journal(first)[0].title,'Report 24')
 assert.deepEqual(journal(other),[])
 clearJournal(first);assert.deepEqual(journal(first),[])
 first.history(false)
 assert.deepEqual(record(first,{title:'Width',lines:[]},'Local'),[])
})
test('browser AI runs only when installed, with isolated sessions and bounded commands',async t=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'LanguageModel')
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'LanguageModel',previous);else Reflect.deleteProperty(globalThis,'LanguageModel')})
 let available='downloadable',created=0,destroyed=0,reply='budget 150000'
 Object.defineProperty(globalThis,'LanguageModel',{configurable:true,value:{
  availability:async()=>available,create:async()=>{created++;return {prompt:async()=>reply,destroy(){destroyed++}}}
 }})
 const run=()=>translateOnDevice(interior,'Set my budget',new AbortController().signal)
 assert.equal(await deviceReady(),false);await assert.rejects(run);assert.equal(created,0)
 available='available'
 assert.equal(await run(),'budget 150000')
 reply='NONE';await assert.rejects(run)
 assert.equal(destroyed,2)
})

test('agent distinguishes dimension questions and follow-ups from changes',()=>{
 const {inputs,d}=room()
 const size=advise(inputs,interior,'What are my room dimensions?')
 assert.ok('lines' in size)
 assert.deepEqual(size.lines.map(row=>row[1]),['5.6 m','4.4 m','2.85 m'])
 const set=advise(inputs,interior,'Make it 6 m','room.width')
 assert.ok('rows' in set);set.apply()
 assert.equal(d.room.width,6)
 assert.throws(()=>advise(inputs,interior,'Make it 6 m'))
})
