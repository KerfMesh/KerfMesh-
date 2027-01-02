import test from 'node:test'
import assert from 'node:assert/strict'
import {Inputs,type Changes} from '../src/sdk/studio'
import {concept,operations} from '../src/sdk/concept'
import {DocumentSession} from '../src/sdk/session'
import {obj} from '../src/sdk/obj'
import {command} from '../src/workspace/agent'
import {advise} from '../src/workspace/agent-insights'
import viewer,{bindConcept} from '../src/viewer/agent'
import {openStudy,studyAdapter,registry,saveStudy} from '../src/sdk/studies'
import {spec} from '../src/addins/duct/model'
import {drawing} from '../src/addins/duct/site-plan'
import duct from '../src/addins/duct/agent'
import {Journal} from '../src/sdk/space'
import {sample,fields,read,validate,serialize,decode,fits,quote} from '../src/addins/interior/design'
import {insertions,withPlacement} from '../src/addins/interior/agent-placement'
import interior from '../src/addins/interior/agent'

const pair='gears 20/40 module 2 face 15 mm shaft 12 mm'
const joint='coupling 160 x 40 x 14 mm 6 bolts 10 mm pcd 110 mm'
const plate='plate 150 x 100 x 8 mm 3 x 2 holes 8 mm pitch 50 x 60 mm'
function bounds(p:{positions:Float32Array},axis:number){
 const values=p.positions.filter((_,i)=>i%3===axis)
 return [Math.min(...values),Math.max(...values)].map(v=>+(v*1000).toFixed(3))
}
test('Spur pair uses a shared module, matching bores and parallel shafts 60 mm apart',()=>{
 const initial=()=>({sample:true,name:'Starter',parts:concept(['sphere 10 mm']).parts})
 const state=new DocumentSession(initial())
 const inputs=new Inputs('viewer',bindConcept(state,initial,()=>true,()=>{},()=>{}),()=>true)
 const plan=command(inputs,viewer,pair,'Ollama')
 assert.ok(plan.compare.some(r=>r[1].includes('60 mm')))
 assert.equal(state.current.sample,true)
 plan.apply()
 const parts=state.current.parts
 assert.equal(parts.length,4)
 assert.deepEqual(bounds(parts[1],0),[-36,-24])
 assert.deepEqual(bounds(parts[3],0),[24,36])
 for(const [i,teeth] of [[0,20],[2,40]]){
  assert.deepEqual(bounds(parts[i],1),[-7.5,7.5])
  const radii=[]
  for(let k=0;k<parts[i].positions.length;k+=3){
   const p=parts[i].positions
   radii.push(Math.hypot(p[k]*1000-(i?30:-30),p[k+2]*1000))
  }
  assert.ok(Math.abs(Math.min(...radii)-6)<.001)
  assert.ok(Math.abs(Math.max(...radii)-(teeth+2))<.001)
 }
 inputs.undo()
 assert.equal(state.current.sample,true)
 inputs.redo()
 assert.equal(state.current.parts.length,4)
})
test('Six-bolt coupling has two mating faces and concentric bolts, nuts and shafts. OBJ preserves each part',async()=>{
 const {source,parts}=concept([joint])
 assert.equal(parts.length,16)
 assert.deepEqual(bounds(parts[12],1),[-14,0])
 assert.deepEqual(bounds(parts[14],1),[0,14])
 assert.deepEqual(bounds(parts[13],1),[-54,0])
 assert.deepEqual(bounds(parts[15],1),[0,54])
 for(let i=0;i<12;i+=2){
  const bolt=parts[i],nut=parts[i+1]
  assert.equal(bounds(nut,1)[1],-14)
  assert.ok(bounds(bolt,1)[0]<bounds(nut,1)[0])
  for(const axis of [0,2]){
   const mean=(v:number[])=>(v[0]+v[1])/2
   assert.ok(Math.abs(mean(bounds(nut,axis))-mean(bounds(bolt,axis)))<.002)
  }
 }
 const loaded=await obj(await source.arrayBuffer(),source.name,1)
 assert.equal(loaded.length,parts.length)
 for(const [i,p] of loaded.entries()){
  assert.equal(p.name,parts[i].name)
  assert.deepEqual(p.positions,parts[i].positions)
 }
})
test('Drilled plate removes the six through holes from the triangulated end face',()=>{
 const {positions:p}=concept([plate]).parts[0]
 let area=0
 for(let i=0;i<p.length;i+=9){
  if([1,4,7].some(j=>Math.abs(p[i+j]-.004)>.000001))continue
  area+=Math.abs((p[i+3]-p[i])*(p[i+8]-p[i+2])-(p[i+6]-p[i])*(p[i+5]-p[i+2]))*500000
 }
 assert.ok(Math.abs(area-(15000-6*Math.PI*16))<2)
})
test('Extrude and repeat an L section. Revolve a hollow profile and a stepped shaft',()=>{
 const list=concept(viewer.examples.slice(0,2))
 assert.equal(list.parts.length,4)
 assert.deepEqual(bounds(list.parts[2],0),[160,220])
 assert.deepEqual(bounds(list.parts[2],2),[0,8])
 assert.deepEqual(bounds(list.parts[3],0),[-20,20])
 const shaft=concept(['shaft 25x40 / 40x60 / 25x40 mm'])
 assert.deepEqual(bounds(shaft.parts[0],1),[-70,70])
 assert.deepEqual(bounds(shaft.parts[0],0),[-20,20])
})
test('Reject invalid profiles, holes, tooth parameters, unsafe expansions and coincident copies before Apply',()=>{
 for(const op of [pair.replace('20/','10/'),pair.replace('12 mm','38 mm'),joint.replace('110','145'),
  plate.replace('pitch 50','pitch 90'),plate.replace('3 x 2','72 x 2'),'revolve -5 0 / 20 0 / 0 30 mm',
  'extrude 0 0 / 50 50 / 0 50 / 50 0 mm depth 10 mm',viewer.examples[0].replace('pitch 80','pitch 30')])
  assert.throws(()=>operations([op]),op)
 assert.throws(()=>operations(Array(5).fill(joint)))
})
function network(){
 const doc=openStudy(spec),adapter=studyAdapter(spec)
 const history:Changes[]=[]
 let rev=0
 const inputs=new Inputs('duct',{document:doc.id,fields:()=>registry(spec,doc.id),revision:()=>rev,read:k=>doc.values[k],
  validate:changes=>adapter.validate({...doc,values:{...doc.values,...changes}}),
  summary:changes=>{
   const after=spec.calculate({...doc,values:{...doc.values,...changes}})
   spec.review!(doc,after)
   return after.summary
  },commit:changes=>{history.push(doc.values);adapter.apply(doc,{changes});rev++},
  undo(){doc.values=history.pop()!;rev++},redo(){},locate(){}},()=>true)
 return {doc,inputs,ask:(q:string)=>command(inputs,duct,q,'Ollama')}
}
test('Plan a single priced network with a T and transition, extend the trunk, preserve existing outlets and undo',()=>{
 const {doc,inputs,ask}=network()
 const plan=ask(duct.ideas[0]+'; tee rate 250; reducer rate 400')
 assert.equal(doc.values.legCount,0)
 plan.apply()
 const s=drawing(doc)
 assert.equal(s.length,7.5)
 assert.equal(s.branches[0].parent,'S1')
 assert.equal(s.branches[0].kind,'T')
 assert.equal(s.parts[1].p.width,200)
 assert.equal(s.issues.length,0)
 assert.ok(s.total!>0)
 const saved=saveStudy(spec,doc)
 ask('extend 1 m left').apply()
 assert.deepEqual(drawing(doc).points.slice(0,3),s.points)
 assert.equal(doc.values.parent1,1)
 inputs.undo()
 assert.equal(saveStudy(spec,doc),saved)
 assert.throws(()=>ask('extend 8 m left'),/leaves/)
 assert.throws(()=>ask('T branch S1 at 1 m right 1.5 m 160 mm'),/overlap/)
 assert.equal(saveStudy(spec,doc),saved)
 doc.values.lockS2='On'
 assert.throws(()=>ask('resize S2 to 150 mm'),/locked/)
 assert.throws(()=>ask('T branch S3 at 1 m right 1 m 150 mm'))
 assert.throws(()=>ask('parent1 0'))
})
test('Rectangular Y branch uses both dimensions and retains requested flow. Locked inherited span cannot change.',()=>{
 const {doc,ask}=network()
 ask('rectangular duct 400 x 250 mm; 4 m right; Y branch S1 at 1 m right 1.5 m 200 x 150 mm flow 450 m3/h').apply()
 const l=drawing(doc).branches[0]
 assert.equal(l.kind,'Y')
 assert.deepEqual([l.p.width,l.p.height,doc.values.air1],[200,150,450])
 assert.throws(()=>ask('reduce S1 to 220 mm'))
 doc.values.lockS1='On'
 assert.throws(()=>ask('rectangular duct 300 x 200 mm'),/locked/)
})
function room(){
 const history=new Journal(sample(),validate)
 const inputs=new Inputs('interior',{document:history.value.id,revision:()=>history.revision,fields:()=>[...fields(history.value),...insertions],
  read:id=>id.startsWith('@')?'None':read(history.value,id),validate:v=>{const copy=structuredClone(history.value);withPlacement(copy,v);validate(copy)},
  commit:v=>history.change(d=>withPlacement(d,v)),undo:()=>history.move(-1),redo:()=>history.move(1),locate(){}},()=>true)
 return {inputs,history}
}
test('Room groups, door clearance and budget are validated in one reversible edit',()=>{
 for(const [prompt,count] of [[interior.ideas[0],7],[interior.ideas.at(-1)!,6],['room 7 x 6 m; add 5 chairs',5]] as const){
  const {inputs,history}=room()
  const before=serialize(history.value)
  const plan=advise(inputs,interior,prompt)
  assert.ok('rows' in plan)
  assert.equal(serialize(history.value),before)
  plan.apply()
  const d=decode(serialize(history.value))
  assert.equal(d.parts.length,4+count)
  assert.ok(d.parts.every(p=>fits(d,p)))
  assert.ok(quote(d).total!>0)
  if(count===7)assert.equal(d.parts.filter(p=>p.kind==='Chair').length,6)
  inputs.undo()
  assert.equal(serialize(history.value),before)
 }
})
test('Unplaceable furniture and malformed quantities leave all edits unapplied',()=>{
 const {inputs,history}=room(),before=serialize(history.value)
 for(const op of ['room 3 x 2 m; add dining set for 8','add 13 chairs','add dining set for 9','add 0 chairs','add 10 sofas'])
  assert.throws(()=>command(inputs,interior,op))
 assert.equal(serialize(history.value),before)
})
test('A rotated assembly moves as a unit. All examples fit the public OBJ reader and preserve measured vertices.',async()=>{
 const placed=concept([pair+' at 30 0 100 mm axis z'])
 assert.deepEqual(bounds(placed.parts[1],0),[-6,6])
 assert.deepEqual(bounds(placed.parts[1],2),[80.5,119.5])
 for(const description of [pair,plate,'shaft 25x40 / 40x60 / 25x40 mm',...viewer.examples.slice(0,3)]){
  const {parts,source}=concept([description])
  const again=await obj(await source.arrayBuffer(),source.name,1)
  assert.equal(again.length,parts.length)
  for(const [i,p] of again.entries())assert.deepEqual(p.positions,parts[i].positions)
 }
})
test('Branch, hood and roof blower can be proposed together and rolled back',()=>{
 const {doc,ask,inputs}=network()
 const before=saveStudy(spec,doc)
 ask('room 8 x 6 x 3 m; diameter 250 mm; 4 m right; 2.5 m front; T branch S1 at 1 m right 1 m 160 mm; end at hood; hood 1800 x 900 x 400 mm; blower on roof; roof height 4 m').apply()
 const site=drawing(doc)
 assert.equal(site.branches.length,1)
 assert.ok(site.equipment)
 assert.equal(site.fan?.floor,4)
 assert.throws(()=>ask('extend 1 m front'))
 inputs.undo()
 assert.equal(saveStudy(spec,doc),before)
})
