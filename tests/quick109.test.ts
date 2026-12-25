import test from 'node:test'
import assert from 'node:assert/strict'
import {addGuide,hitGuide,planLayout,routes} from '../src/addins/duct/guides'
import {launchDuct,shapes} from '../src/addins/duct/pipe-edit'
import {drawing} from '../src/addins/duct/site-plan'
import {stageTurn,editedSite} from '../src/addins/duct/elbow'
import {spec} from '../src/addins/duct/model'
import {saveStudy,studyAdapter} from '../src/sdk/studies'
import {DocumentService} from '../src/sdk/documents'

test('each guide adds exactly one section in one reversible command for every section profile',()=>{
 for(const shape of shapes){
  const doc=launchDuct('?site=join')
  Object.assign(doc.values,{profile:shape.id,nextLength:1.25})
  const s=drawing(doc),paths=routes(doc,s,false)!
  const overlay=planLayout(paths,95,570,380,320,230)!
  for(const mark of overlay.marks){
   const way=hitGuide(overlay,mark.tag.x,mark.tag.y)!
   const view=new DocumentService().register(studyAdapter(spec)).create(doc).attach(true)
   view.commit(0,[{changes:addGuide(doc,s,way)}])
   const placed=view.snapshot().value,next=drawing(placed)
   assert.equal(next.parts.length,2)
   assert.equal(next.bends,way==='Right'?0:1)
   assert.equal(next.length,s.length+1.25)
   assert.ok(next.total!>s.total!)
   assert.equal(next.prior,way)
   assert.deepEqual(next.end,paths.paths.find(p=>p.way===way)!.end)
   assert.deepEqual(drawing(launchDuct('',saveStudy(spec,placed))),next)
   view.step(1,-1)
   assert.deepEqual(view.snapshot().value,doc)
   view.step(2,1)
   assert.deepEqual(view.snapshot().value,placed)
  }
 }
})
test('a blocked or reversing tap never adds a section and shortening the current measurement enables the path',()=>{
 const doc=launchDuct('?site=join')
 Object.assign(doc.values,{column:'On',columnX:2.85,columnZ:2})
 const before=structuredClone(doc),s=drawing(doc)
 assert.throws(()=>addGuide(doc,s,'Right'),/Column/)
 for(const invalid of ['Left','None','Up','Down'])assert.throws(()=>addGuide(doc,s,invalid),/available/)
 assert.deepEqual(before,doc)
 const draft=stageTurn(doc,s,'Front')
 draft.changes.nextLength=.3
 const short=editedSite(doc,s,draft)
 assert.equal(addGuide(doc,short,'Right').span2,.3)
})
test('after a tap the next guides rotate, reject a wall crossing and allow the next side immediately',()=>{
 const doc=launchDuct('?site=join')
 Object.assign(doc.values,addGuide(doc,drawing(doc),'Back'))
 const s=drawing(doc)
 assert.throws(()=>addGuide(doc,s,'Back'),/room/)
 const right=routes(doc,s,false)!.paths.find(p=>p.label==='Right')!
 Object.assign(doc.values,addGuide(doc,s,right.way))
 assert.deepEqual(drawing(doc).end,[3,2.725,1])
 assert.equal(drawing(doc).bends,2)
})
test('using a guide during a vertical preview respects the length currently displayed',()=>{
 const doc=launchDuct('?site=join')
 const s=drawing(doc),drop=editedSite(doc,s,stageTurn(doc,s,'Down'))
 const path=routes(doc,drop,true)!.paths.find(p=>p.way==='Front')!
 const changes=addGuide(doc,drop,path.way)
 assert.equal(changes.span2,drop.v.nextLength)
 assert.deepEqual(drawing({...doc,values:{...doc.values,...changes}}).end,path.end)
})
test('at 320 px the two side tags stay on axis after a turn close to the front wall',()=>{
 const doc=launchDuct('?site=join')
 doc.values.nextLength=1.1
 Object.assign(doc.values,addGuide(doc,drawing(doc),'Front'))
 const overlay=planLayout(routes(doc,drawing(doc),false),95,570,380,273,193)!
 for(const {tag,way,blocked} of overlay.marks){
  assert.equal(hitGuide(overlay,tag.x,tag.y),way)
  if(!blocked)assert.equal(tag.y,overlay.start.y)
 }
})
