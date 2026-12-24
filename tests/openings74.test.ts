import assert from 'node:assert/strict'
import test from 'node:test'
import {simulated,draft,roomCloud} from './fixtures/scan74'
import {reviewWalls} from '../src/sdk/apertures'
import {scanChanges} from '../src/addins/interior/scan-changes'
import {applyHints,readHints,selectHint,suggestion,line} from '../src/addins/interior/scan-openings'
import {turnScan,encodeScan,readScan,mergeScan} from '../src/addins/interior/scan-file'
import {sample,validate,quote,change,decode,serialize,make,fields,hasDoor,hasWindow} from '../src/addins/interior/design'
import {compose} from '../src/addins/interior/scene'
import {Journal} from '../src/sdk/space'
const base=draft()
const both=selectHint(selectHint(base,0),1)
test('tied positional bins retain directly observed walls, door and window',()=>{
 const {width,depth,height}=base.room
 assert.deepEqual([width,depth,height],[5,4,2.8])
 assert.deepEqual(base.hints?.map(a=>[a.face,a.start,a.width,a.height,a.bottom]),[
  ['Back',1.2,.9,2.1,0],['Left',1.6,1.6,1.2,.8]])
 assert.equal(base.room.openings,false)
 assert.equal(applyHints(sample(),base),base)
})
test('rotated noisy sweeps retain opening type and plausible bounds',()=>{
 for(const a of [.25,-.51,.12,-.08]){
  const r=simulated(a,'clear',.01).room!
  assert.ok(Math.abs(r.width-5)<.04&&Math.abs(r.depth-4)<.04)
  const walls=r.review!
  assert.equal(walls.length,4)
  assert.ok(walls.every(w=>w.coverage>0&&w.coverage<=1))
  assert.deepEqual(walls.flatMap(w=>w.hints.map(a=>suggestion(a)?.kind)),['Door','Window'])
 }
})
test('missing returns and solid surfaces in front of background evidence never suggest openings',()=>{
 for(const mode of ['missing','solid'] as const){
  const r=simulated(0,mode).room!
  assert.deepEqual(r.review!.flatMap(w=>w.hints),[])
 }
})
test('missing left jamb with otherwise strong evidence rejects door',()=>{
 const r=simulated(0,'partial').room!
 assert.deepEqual(r.review!.flatMap(w=>w.hints.map(a=>a.face)),['Left'])
})
test('apply both with source records and exclusion from purchases, serialize and undo',()=>{
 const doc=sample(),journal=new Journal(doc,validate)
 const output=applyHints(doc,both)
 const changes=scanChanges(output,false)
 const ids=new Set(fields(doc).map(f=>f.id))
 assert.ok(Object.keys(changes).every(k=>ids.has(k)))
 journal.change(d=>{d.room=output.room;d.parts=output.parts;change(d,changes)})
 const d=decode(serialize(journal.value))
 assert.ok(hasDoor(d)&&hasWindow(d))
 assert.equal(d.room.doorRight,2.9);assert.equal(d.room.windowBack,.8)
 assert.ok(!quote(d).rows.some(row=>['Door set','Window set'].includes(row.sku)))
 assert.ok(compose(d).length>10)
 assert.equal(d.room.observations!.sill.source,'Depth scan')
 assert.equal(d.room.observations!.doorRight.uncertaintyM,null)
 change(d,{'room.doorRight':2.8})
 assert.equal(d.room.observations!.doorRight,undefined)
 assert.ok(d.room.observations!.doorWidth)
 journal.move(-1);assert.deepEqual(journal.value,doc)
})
test('selection can be reversed and a different type kept independently',()=>{
 const doc=sample()
 for(const [index,expected] of [[0,'Window only'],[1,'Door only']] as const){
  const result=applyHints(doc,selectHint(both,index))
  assert.equal(result.room.openingType,expected)
  assert.equal(result.room.buyOpenings,false)
 }
 assert.deepEqual(selectHint(selectHint(both,0),1).selectedHints,[])
 assert.deepEqual(scanChanges(undefined,true),{'room.useColours':true})
 assert.equal(base.room.openings,false)
})
test('four turns restore hints and coordinates and require fresh review',()=>{
 let d=turnScan(both)
 assert.equal(d.selectedHints,undefined)
 assert.throws(()=>selectHint(d,0))
 for(let i=1;i<=4;i++){
  for(const a of d.hints!)assert.doesNotMatch(line(a,d.room),/undefined|NaN/)
  if(i<4)d=turnScan(d)
 }
 assert.deepEqual(d,base)
})
test('scan file strips extra keys, prices and selection, merge preserves current architecture',()=>{
 const doc=sample(),content=encodeScan(doc,both)
 assert.doesNotMatch(content,/selectedHints|buyOpenings|prices|budget|video/)
 const raw=JSON.parse(content)
 raw.selectedHints=[0];raw.hints[0].extra='unknown'
 const d=readScan(doc,JSON.stringify(raw))
 assert.deepEqual(d.hints,base.hints)
 assert.equal(d.selectedHints,undefined)
 assert.equal(d.room.openings,false)
 doc.room={...base.room,openings:true,doorRight:.4}
 doc.parts=[]
 const original=structuredClone(doc)
 const result=mergeScan(doc,both)
 assert.deepEqual(result.room,original.room);assert.deepEqual(doc,original)
})
test('out of range hints, fake wall names and oversized scans fail closed',()=>{
 const hint=base.hints![0]
 for(const patch of [{face:'Corner'},{width:-1},{start:5},{height:9},{evidence:0},{evidence:1.2},{bottom:NaN}])
  assert.throws(()=>readHints([{...hint,...patch}],base.room))
 for(const list of [null,{},Array(33).fill(hint)])assert.throws(()=>readHints(list,base.room))
 for(const selectedHints of [[0,0],[4]])assert.throws(()=>applyHints(sample(),{...base,selectedHints}))
 const env={left:-2.5,back:-2,bottom:-1.4,width:5,depth:4,height:2.8}
 assert.throws(()=>reviewWalls(roomCloud(),{...env,depth:20}))
 assert.throws(()=>reviewWalls(Array(60001).fill([1,1,1]),env))
})
test('doorway obstruction rejects the suggestion without removing furniture',()=>{
 const object=make('Chair',1.65,.28)
 const occupied={...both,parts:[object]}
 assert.throws(()=>applyHints(sample(),occupied),/overlap/)
 assert.deepEqual(occupied.parts,[object])
 assert.equal(occupied.room.openings,false)
})
