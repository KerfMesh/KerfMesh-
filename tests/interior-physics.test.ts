import {motion} from '../src/addins/interior/joints'
import assert from 'node:assert/strict'
import test from 'node:test'
import {solve} from '../src/sdk/solve'
import {Journal} from '../src/sdk/space'
import {make,fields,change,decode,validate,quote,sample,fits} from '../src/addins/interior/design'
import {pushStudy,safePosition} from '../src/addins/interior/push'
import {withPiece} from '../src/addins/interior/layout'

test('Every library kind can be pushed alone, including rotated and retained items',async()=>{
 const d=sample()
 for(const kind of ['Sofa','Table','Planter','Bench','Cabinet'] as const){
  const selected=make(kind,2.6,2.2)
  selected.rotation=35;selected.existing=true
  d.parts=[selected];validate(d)
  const before=structuredClone(d),push=pushStudy(d,selected.id,'Right',8)
  const res=await solve(push.study),moved=safePosition(d,push,res.frames)!
  assert.equal(res.revision,8)
  assert.ok(!res.frames.some(f=>f.contact),'floor support is not an obstruction')
  assert.ok(moved.x>selected.x+.2);assert.equal(moved.z,selected.z)
  assert.equal(moved.rotation,35);assert.equal(moved.existing,true)
  assert.deepEqual(d,before)
 }
})
test('Sofa stops at table or wall. Applying a move preserves price and other occurrences',async()=>{
 const d=sample(),j=new Journal(d,validate)
 for(const [direction,label] of [['Right','Table 3'],['Left','Left wall'],['Back','Planter 4']] as const){
  const push=pushStudy(d,'lounge',direction,1)
  const res=await solve(push.study)
  assert.equal(push.labels[res.frames.find(f=>f.contact)!.hit!],label)
  const candidate=safePosition(d,push,res.frames)!
  assert.ok(fits(d,candidate))
  assert.equal(safePosition(structuredClone(d),push,res.frames),undefined)
  j.change(next=>next.parts=withPiece(next,candidate).parts)
  assert.equal(quote(j.value).total,quote(d).total)
  assert.deepEqual(j.value.parts.filter(p=>p.id!=='lounge'),d.parts.filter(p=>p.id!=='lounge'))
  j.move(-1);assert.deepEqual(j.value,d)
 }
})
test('Push force, drawer settings and input history targets belong to each occurrence',async()=>{
 const d=sample(),other=make('Cabinet',4.5,3,'spare')
 d.parts.push(other)
 change(d,{'lounge.pushForce':0,'spare.load':19,'spare.mass':75})
 validate(d)
 const push=pushStudy(d,'lounge','Right',0)
 assert.equal(safePosition(d,push,(await solve(push.study)).frames),undefined)
 assert.equal(motion(d,'spare','slide',0).massKg,23)
 assert.equal(motion(d,'sideboard','slide',0).massKg,7)
 assert.equal(pushStudy(d,'spare','Back',1).study.massKg,94)
 assert.equal(fields(d).find(f=>f.id==='spare.load')!.target,'spare')
 assert.equal(fields(d).filter(f=>f.id==='lounge.load').length,0)
 assert.deepEqual(decode(JSON.stringify(d)),d)
 assert.throws(()=>pushStudy(d,'missing','Front',0))
 assert.throws(()=>motion(d,'lounge','slide',0))
})
test('Older project payload migrates to each cabinet, invalid body data is rejected',async()=>{
 const old=JSON.parse(JSON.stringify(sample()))
 old.load=11
 for(const p of old.parts){delete p.load;delete p.mass;delete p.pushForce}
 const d=decode(JSON.stringify(old))
 assert.equal(d.parts[0].load,11)
 assert.equal(d.parts[1].mass,60)
 assert.equal(d.parts[1].load,undefined)
 const {study}=pushStudy(d,'sideboard','Front',2)
 await assert.rejects(solve({...study,push:{...study.push!,duration:10}}))
 await assert.rejects(solve({...study,force:[4,2,3]}))
 old.parts[0].mass=-2
 assert.throws(()=>decode(JSON.stringify(old)))
})
