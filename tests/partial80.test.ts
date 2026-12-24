import test from 'node:test'
import assert from 'node:assert/strict'
import {Journal} from '../src/sdk/space'
import {sample,make,validate,quote,serialize,decode} from '../src/addins/interior/design'
import {reconstruct} from '../src/addins/interior/reconstruct'
import {partialAlignment} from '../src/addins/interior/partial-scan'
import {mergeScan,turnScan,readScan,encodeScan} from '../src/addins/interior/scan-file'

function setup(){
 const doc=sample()
 doc.parts=[make('Chair',1.5,1.5),make('Table',3.2,1.5)]
 doc.parts.forEach(p=>p.existing=true)
 doc.parts.push(make('Planter',.5,3.5))
 validate(doc)
 const layout=reconstruct(doc,{frames:24,walls:4,ceiling:true,floor:true,
  room:{width:3.5,depth:3,height:2.85,objects:[
   {x:.5,z:.5,width:.5,depth:.55,height:.88,seat:true},
   {x:2.2,z:.5,width:1.32,depth:.78,height:.39,seat:false},
   {x:1,z:2,width:.5,depth:.52,height:1.4,seat:false}
  ]}})
 assert.equal(layout.parts.length,3)
 return {doc,layout:readScan(doc,encodeScan(doc,layout))}
}
test('partial rescan recovers translation and quarter turns, preserves the full room and allows undo',()=>{
 const {doc,layout}=setup(),original=structuredClone(doc)
 let scan=layout
 for(const degrees of [0,270,180,90]){
  assert.throws(()=>mergeScan(doc,scan))
  const link=partialAlignment(doc,scan)!
  assert.deepEqual([link.degrees,link.xMm,link.zMm,link.count,link.residualMm],[degrees,1000,1000,2,0])
  const result=mergeScan(doc,link.layout)
  assert.equal(result.updated.length,0)
  assert.deepEqual(result.added.map(p=>[p.x,p.z,p.existing]),[[2,3,true]])
  assert.deepEqual(result.room,doc.room)
  const journal=new Journal(doc,validate)
  journal.change(d=>{d.parts=result.parts;d.room=result.room})
  const saved=decode(serialize(journal.value))
  assert.deepEqual(saved.parts.slice(0,3),original.parts)
  assert.equal(quote(saved).total,quote(original).total)
  journal.move(-1);assert.deepEqual(journal.value,original)
  scan=turnScan(scan)
 }
 assert.deepEqual(doc,original)
})
test('ambiguous, unmeasured, proposed, linked or inconsistent anchors cannot align a scan',()=>{
 const {doc,layout}=setup()
 for(const edit of ['duplicate','link','proposed','height','shift','full','room','outside','short','proxy']){
  const d=structuredClone(doc),s=structuredClone(layout)
  if(edit==='duplicate')d.parts.push({...make('Chair',4,2),existing:true})
  if(edit==='link')d.parts[0].link='shared'
  if(edit==='proposed')d.parts[0].existing=false
  if(edit==='height')s.room.height=3.1
  if(edit==='shift')s.parts[1].z+=.15
  if(edit==='full')Object.assign(s.room,{width:d.room.width,depth:d.room.depth})
  if(edit==='room')s.room=d.room
  if(edit==='outside')d.parts.forEach(p=>p.x+=1.6)
  if(edit==='short'){s.parts[1].x=.8;d.parts[1].x=1.8}
  if(edit==='proxy')s.parts[0].kind=d.parts[0].kind='Object'
  assert.equal(partialAlignment(d,s),undefined,edit)
 }
})
test('partial merge reports residuals, skips collisions and updates only a requested occurrence',()=>{
 const {doc,layout}=setup()
 layout.parts[1].x+=.04
 doc.parts.push(make('Planter',2,3))
 const link=partialAlignment(doc,layout)!
 assert.equal(link.residualMm,20)
 const result=mergeScan(doc,link.layout,[layout.parts[0].id])
 assert.equal(result.added.length,0)
 assert.equal(result.updated.length,1)
 assert.equal(result.updated[0].id,doc.parts[0].id)
 assert.equal(result.updated[0].x,1.48)
 assert.deepEqual(result.parts.slice(1),doc.parts.slice(1))
})
