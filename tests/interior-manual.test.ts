import {motion} from '../src/addins/interior/joints'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sample,make,change,emptyRoom,validate,fields,decode,quote,quantities,door,clearance,fits} from '../src/addins/interior/design'
import {align,duplicate,withPiece} from '../src/addins/interior/layout'
import {inventory} from '../src/addins/interior/quote'
import {compose} from '../src/addins/interior/scene'
import {Journal} from '../src/sdk/space'

test('An empty manual room can be edited offline and undone without discarding rates',()=>{
 const d=sample();d.prices.Oak=999
 const j=new Journal(d,validate)
 j.change(emptyRoom)
 assert.equal(j.value.parts.length,0)
 assert.equal(j.value.prices.Oak,999)
 assert.ok(!compose(j.value).some(o=>o.owner!==0||o.mat==='Rug'||o.mat==='Art'))
 assert.ok(!quote(j.value).rows.some(row=>row.sku==='Rug'))
 j.change(next=>change(next,{'room.width':6.5,'room.depth':4,'room.source':'Laser','room.uncertainty':3}))
 assert.equal(quantities(j.value).floor,26)
 assert.deepEqual(decode(JSON.stringify(j.value)),j.value)
 j.move(-1);j.move(-1)
 assert.deepEqual(j.value,d)
})
test('Manual openings drive cutouts, paint area, door physics and clearance',()=>{
 const d=sample();emptyRoom(d)
 change(d,{'room.windowWidth':1.5,'room.windowHeight':1.4,'room.windowBack':.4,'room.sill':.7,
  'room.doorWidth':1,'room.doorHeight':2.2,'room.doorRight':1})
 validate(d)
 const study=motion(d,'entry','entry',2),scene=compose(d)
 assert.deepEqual(study.body.size,[1,2.2,.046])
 assert.ok(Math.abs(study.joint!.anchor[0]-3.6)<1e-8)
 const sky=scene.find(o=>o.mat==='Sky')!
 assert.deepEqual([sky.d,sky.h,sky.z,sky.y],[1.5,1.4,1.15,1.4])
 assert.ok(Math.abs(quote(d).rows.find(r=>r.sku==='Wall paint')!.net-(57-2.2-2.1))<1e-9)
 const p=make('Bench',door(d).x,.25)
 assert.equal(clearance(d,p).label,'Doorway')
 const j=new Journal(d,validate)
 for(const id of ['room.doorRight','room.windowBack','room.sill','room.doorHeight'])
  assert.throws(()=>j.change(next=>change(next,{[id]:id==='room.doorHeight'?3:5})))
 assert.equal(j.canUndo,false)
})
test('Existing items stay visible, measured and collidable with zero allocated purchase cost',()=>{
 const d=sample(),before=quote(d).total!
 change(d,{'lounge.existing':true,'lounge.source':'Tape','lounge.uncertainty':12})
 validate(d)
 assert.ok(fields(d).find(f=>f.id==='lounge.source'&&f.target==='lounge'))
 assert.ok(quote(d).total!<before)
 assert.equal(quote(d).allocation.has('lounge'),false)
 assert.ok(compose(d).some(o=>o.owner===2))
 assert.ok(!fits(d,make('Planter',.6,2.7)))
 assert.ok(motion(d,'entry','entry',1).obstacles.some(b=>b.center[0]===.61))
 assert.ok(inventory(d).includes('Sofa 2,Existing,Linen,1,2.5,0.84,0.61,2.66,0,Tape,12,0'))
 const copy=duplicate(d,d.parts[1])
 assert.ok(fits(d,copy));assert.notEqual(copy.id,d.parts[1].id)
 assert.ok(!copy.existing);assert.equal(copy.source,'Design')
 const extra=withPiece(d,copy)
 assert.equal(quote(extra).total,before)
 assert.equal(d.parts.length,4)
})
test('Replace and align preview without mutation. Keep ID, reject overlaps and roll back',()=>{
 const d=sample(),orig=d.parts[2],bench=make('Bench',orig.x,orig.z,orig.id)
 bench.rotation=90
 const changed=withPiece(d,bench)
 assert.equal(changed.parts.length,4);assert.equal(d.parts[2].kind,'Table')
 assert.notEqual(quote(changed).total,quote(d).total)
 const right=align(d,bench,'Right')
 assert.ok(fits(d,right));assert.ok(Math.abs(clearance(d,right).gap)<1e-7)
 assert.ok(!fits(d,align(d,bench,'Left')))
 const centered=align(d,bench,'Centre')
 assert.deepEqual([centered.x,centered.z],[d.room.width/2,d.room.depth/2])
 const j=new Journal(d,validate)
 j.change(next=>next.parts=withPiece(next,right).parts)
 assert.equal(j.value.parts[2].id,orig.id)
 j.move(-1);assert.equal(j.value.parts[2].kind,'Table')
})
test('v2 documents before measurements keep furniture and reject invalid new metadata',()=>{
 const d=sample(),old=JSON.parse(JSON.stringify(d))
 old.room={width:5.6,depth:4.4,height:2.85}
 for(const p of old.parts){delete p.existing;delete p.source;delete p.uncertainty}
 assert.deepEqual(decode(JSON.stringify(old)),d)
 const invalid:Record<string,number|string>[]=[{'lounge.existing':1},{'room.source':'Unknown'},{'room.uncertainty':-1}]
 for(const fields of invalid){
   const copy=sample();change(copy,fields);assert.throws(()=>validate(copy))
 }
})
test('Quick collision checks agree with the clearance report throughout the room',()=>{
 const d=sample()
 for(const rotation of [0,15,45,89,90,107,180,260,334]){
   const p=make('Bench',0,0);p.rotation=rotation
   for(let ix=0;ix<=28;ix++)for(let iz=0;iz<=22;iz++){
    p.x=ix*.2;p.z=iz*.2
    assert.equal(fits(d,p),clearance(d,p).gap>=-1e-7)
   }
 }
})
