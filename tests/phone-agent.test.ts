import test from 'node:test'
import assert from 'node:assert/strict'
import {Inputs,type Changes} from '../src/sdk/studio'
import {DocumentSession} from '../src/sdk/session'
import {concept,describePart} from '../src/sdk/concept'
import {obj} from '../src/sdk/obj'
import profile,{bindConcept} from '../src/viewer/agent'
import {command} from '../src/workspace/agent'
import {advise} from '../src/workspace/agent-insights'
import interior from '../src/addins/interior/agent'
import {insertions,withPlacement} from '../src/addins/interior/agent-placement'
import {fields,read,sample,validate,serialize,decode} from '../src/addins/interior/design'
import {Journal} from '../src/sdk/space'

test('viewer proposals render only on Apply, part edits and history are scoped',async()=>{
 const initial=()=>({sample:true,name:'Sample',parts:concept(['box 1 x 1 x 1 cm']).parts})
 const session=new DocumentSession(initial())
 let active=true
 const source=bindConcept(session,initial,()=>active,()=>{},()=>{})
 const inputs=new Inputs('viewer',source,()=>active)
 for(const example of profile.ideas)assert.ok('rows' in advise(inputs,profile,example))
 const first=command(inputs,profile,'box 120 x 80 x 10 mm; cylinder 30 x 60 mm at 0 70 0 mm','Ollama')
 assert.equal(session.current.sample,true)
 first.apply()
 assert.equal(session.current.parts.length,2)
 assert.throws(()=>first.apply())
 command(inputs,profile,'part 2 sphere 20 mm').apply()
 assert.equal(session.current.parts[1].name,'sphere 2')
 inputs.undo()
 assert.equal(session.current.parts[1].name,'cylinder 2')
 inputs.undo()
 assert.equal(session.current.sample,true)
 inputs.redo()
 const add=command(inputs,profile,'add cone 3 x 8 cm')
 active=false
 assert.throws(()=>add.apply())
})
test('real OBJ reimport preserves metric mesh and part identities',async()=>{
 const built=concept(['box 100 x 20 x 40 mm','tube 80 x 65 x 100 mm axis z','flange 180 x 60 x 15 mm','sphere 50 mm','cone 2 x 3 in'])
 const parts=await obj(await built.source.arrayBuffer(),built.source.name,1)
 assert.equal(parts.length,5)
 for(const [i,p] of parts.entries()){
  assert.equal(p.id,built.parts[i].id)
  assert.deepEqual(p.positions,built.parts[i].positions)
 }
 const xs=parts[0].positions.filter((_,i)=>i%3===0)
 assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-.1)<1e-6)
 for(const s of ['tube 50 x 90 x 40 mm','box -10 x 1 x 2 mm','box NaN x 2 x 3 mm','fetch 1 mm','box 1 x 1 x 1','sphere 3 m at 1 2 3000 m'])assert.throws(()=>describePart(s))
 assert.throws(()=>concept(Array(9).fill('sphere 1 m')))
})
test('room and furniture form one undoable, validated design edit',()=>{
 const journal=new Journal(sample(),validate)
 function apply(d:ReturnType<typeof sample>,v:Changes){withPlacement(d,v);validate(d)}
 const inputs=new Inputs('room',{document:journal.value.id,revision:()=>journal.revision,fields:()=>[...fields(journal.value),...insertions],
  read:id=>id.startsWith('@')?'None':read(journal.value,id),validate:v=>apply(structuredClone(journal.value),v),
  commit:v=>journal.change(d=>apply(d,v)),undo:()=>journal.move(-1),redo:()=>journal.move(1),locate(){}},()=>true)
 const p=command(inputs,interior,'room 6 x 5 m; add chair; add bench','Ollama')
 assert.equal(journal.value.parts.length,4)
 p.apply()
 assert.equal(journal.value.room.width,6)
 assert.deepEqual(decode(serialize(journal.value)).parts.slice(-2).map(i=>i.kind),['Chair','Bench'])
 assert.throws(()=>command(inputs,interior,'add chair and add mystery'))
 assert.throws(()=>command(inputs,interior,'add chair and room 1 x 1 m'))
 inputs.undo()
 assert.equal(journal.value.parts.length,4)
 assert.equal(journal.value.room.width,5.6)
})

import {openStudy,registry,studyAdapter} from '../src/sdk/studies'
import {spec} from '../src/addins/duct/model'
import {drawing} from '../src/addins/duct/site-plan'
import duct from '../src/addins/duct/agent'
test('Ollama duct response makes a connected five metre run after review',()=>{
 const d=openStudy(spec),adapter=studyAdapter(spec)
 let revision=0
 const inputs=new Inputs('duct',{document:d.id,fields:()=>registry(spec,d.id),revision:()=>revision,read:k=>d.values[k],
  validate:changes=>adapter.validate({...d,values:{...d.values,...changes}}),
  commit:changes=>{adapter.apply(d,{changes});revision++},undo(){},redo(){},locate(){}},()=>true)
 const plan=command(inputs,duct,'3 m right; 2 m front','Ollama')
 assert.equal(d.values.legCount,0)
 plan.apply()
 assert.equal(drawing(d).length,5)
 assert.equal(d.values.legCount,2)
 assert.throws(()=>command(inputs,duct,'1 m right','Ollama'))
})
