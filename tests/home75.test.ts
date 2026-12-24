import test from 'node:test'
import assert from 'node:assert/strict'
import {assemble,world,sectionAt,footprintAt} from '../src/sdk/building'
import {readSpace} from '../src/sdk/room-exchange'
import {DocumentService} from '../src/sdk/documents'
import {adapter,initial,append,newRoom,saveHome,openHome,finishCost,type Home} from '../src/addins/home/model'
import {fields,edit,values,read} from '../src/addins/home/parameters'
import {sample,validate,door,windowOpening,hasDoor,hasWindow,change,emptyRoom} from '../src/addins/interior/design'
import {roomShell} from '../src/addins/interior/room-shell'
import {scanChanges} from '../src/addins/interior/scan-changes'
import {snapshot} from '../src/addins/interior/room-report'
import {spec} from '../src/addins/duct/model'
import {openStudy,studyAdapter} from '../src/sdk/studies'
import {Journal} from '../src/sdk/space'
const near=(x:number,y:number)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y)
const linked=()=>readSpace(snapshot(sample(),7))
test('home schedule reconciles exterior, party walls, openings and finish costs',()=>{
 const d=initial(),r=finishCost(d)
 assert.equal(r.model.area,46);assert.equal(r.model.sharedLength,8)
 assert.equal(r.model.outerLength,31);assert.equal(r.model.wallLength,39)
 near(r.model.internalFaces,47*2.8-.9*2.1-1.6*1.2)
 assert.equal(r.total,8445838)
 assert.deepEqual(openHome(saveHome(d)),d)
})
test('rooms can occupy a recess but cannot overlap any part of a slab',()=>{
 const a=newRoom('A',6,5),b=newRoom('B',2,2)
 Object.assign(a.space.plan,{shape:'L-shaped',cutWidth:2,cutDepth:2})
 b.x=4;b.z=3
 const r=assemble([a,b])
 near(r.area,30);near(r.sharedLength,4);near(r.outerLength,22)
 b.x=3.99
 assert.throws(()=>assemble([a,b]),/overlap/)
})
test('four quarter turns respect local coordinates, bounds and opening directions',()=>{
 const p=newRoom('A',5,3)
 p.x=-2;p.z=1
 const points=[[-1,3],[-1,2],[2,2],[0,5]]
 for(const [i,turn] of [0,90,180,270].entries()){
  p.turn=turn
  assert.deepEqual(world(p,1,2),points[i])
  assert.equal(footprintAt(p).w,i%2?3:5)
 }
 p.turn=10
 assert.throws(()=>assemble([p]),/quarter/)
})
test('vertical section respects storeys and the column void',()=>{
 const a=newRoom('A',5,4),b=newRoom('B',5,4)
 Object.assign(a.space.plan,{shape:'Central column',cutWidth:1,cutDepth:1})
 b.level=1;b.space.plan.height=3.1
 const m=assemble([a,b]),cut=sectionAt(m,2)
 assert.deepEqual(cut.map(c=>c.width),[2,2,5])
 near(cut[2].base,2.8);near(m.height,5.9);near(m.sharedLength,0)
 assert.equal(sectionAt(m,4).length,0)
 b.level=2
 assert.throws(()=>assemble([a,b]),/lower level/)
})
test('mismatched and aligned doorways on a shared wall',()=>{
 const d=initial(),a=d.rooms[0],b=newRoom('B',5,3)
 b.turn=180;b.z=-3
 assert.equal(assemble([a,b]).edges[0].clash,true)
 b.space.openings=[{...a.space.openings![0]}]
 const c=assemble([a,b]).edges[0];assert.equal(c.aligned,true);assert.equal(c.clash,false)
 b.space.openings[0].start+=.1
 assert.equal(assemble([a,b]).edges[0].clash,true)
})
test('new room shell round trip retains dimensions and architecture, omits furnishings and prices',()=>{
 const d=sample(),text=snapshot(d,3)
 const copy=readSpace(text)
 assert.equal(copy.openings!.length,2);assert.equal(copy.obstacles.length,4)
 assert.doesNotMatch(text,/prices|budget|friction|camera|payment|observations/)
 const doc=sample(),j=new Journal(doc,validate)
 doc.budget=56789
 const {layout}=roomShell(doc,text)
 j.change(next=>{next.room=layout.room;next.parts=layout.parts;change(next,scanChanges(layout,false))})
 const shell=j.value
 assert.equal(shell.parts.length,0);assert.equal(layout.skipped,4)
 near(door(shell).x,door(d).x)
 assert.deepEqual(windowOpening(shell),windowOpening(d))
 assert.equal(shell.room.buyOpenings,false)
 assert.deepEqual(shell.prices,doc.prices)
 j.move(-1);assert.equal(j.value.parts.length,4)
})
test('legacy room exchange lacks openings and remains compatible with Duct Planner',()=>{
 const space=linked()
 delete space.openings
 const old=readSpace(JSON.stringify(space))
 assert.equal(old.openings,undefined)
 const doc=sample(),{layout}=roomShell(doc,JSON.stringify(space))
 assert.ok(!hasDoor({...doc,...layout})&&!hasWindow({...doc,...layout}))
 for(const room of [old,linked()]){
  const d=openStudy(spec),a=studyAdapter(spec)
  a.apply(d,{room});a.validate(d)
  assert.deepEqual(d.room,room)
 }
})
test('bounds rotate with the imported room, independent snapshots cannot inherit source controls',()=>{
 const d=initial(),space=linked(),p=append(d,0,space)
 p.turn=90
 adapter.apply(d,{add:p});adapter.validate(d)
 const r=assemble(d.rooms).rooms.at(-1)!
 near(r.items[0].w,space.obstacles[0].max[2]-space.obstacles[0].min[2])
 assert.throws(()=>edit(d,{[p.space.id+'.width']:6}))
 assert.ok(!fields(d).find(f=>f.id===p.space.id+'.width'))
 const newId=crypto.randomUUID()
 adapter.apply(d,{detach:p.space.id,newId});adapter.validate(d)
 assert.equal(d.rooms.at(-1)!.space.obstacles.length,0)
 assert.ok(fields(d).find(f=>f.id===newId+'.width'))
 assert.equal(space.obstacles.length,4)
})
test('revision update, duplicate source, stale edit and collision all preserve prior state atomically',()=>{
 const d=initial(),space=linked(),p=append(d,0,space)
 const service=new DocumentService().register(adapter),owner=service.create(d),v=owner.attach(true)
 v.commit(0,[{add:p}])
 const before=v.snapshot()
 assert.throws(()=>v.commit(1,[{replace:space}]))
 assert.throws(()=>v.commit(1,[{add:p}]))
 assert.throws(()=>v.commit(0,[{remove:p.space.id}]))
 assert.throws(()=>v.commit(1,[{changes:{[p.space.id+'.x']:2}}]))
 assert.deepEqual(v.snapshot(),before)
 v.commit(1,[{replace:{...space,revision:8}}])
 assert.equal(v.snapshot().value.rooms.at(-1)!.space.revision,8)
 v.step(2,-1);assert.deepEqual(v.snapshot().value,before.value)
 v.step(3,1);assert.equal(v.snapshot().value.rooms.at(-1)!.space.revision,8)
 v.release();owner.close();service.unregister()
})
test('all fields bind to stable local identities and geometry increments the source revision once per transaction',()=>{
 const d=initial(),id=d.rooms[0].space.id
 const all=fields(d)
 assert.equal(new Set(all.map(f=>f.id)).size,all.length)
 assert.deepEqual(Object.keys(values(d)).sort(),all.map(f=>f.id).sort())
 for(const f of all)assert.equal(values(d)[f.id],read(d,f.id))
 edit(d,{[id+'.Door.width']:1,[id+'.Window.bottom']:.9,[id+'.name']:'Lounge'})
 assert.equal(d.rooms[0].space.revision,1)
 edit(d,{[id+'.name']:'Living'})
 assert.equal(d.rooms[0].space.revision,1)
 adapter.apply(d,{opening:'Door',id})
 assert.equal(d.rooms[0].space.openings?.length,1)
 adapter.apply(d,{opening:'Door',id});adapter.validate(d)
 assert.equal(d.rooms[0].space.revision,3)
 assert.throws(()=>edit(d,{'home.__proto__':0}))
})
test('invalid homes and invalid opening records are rejected',()=>{
 const d=initial(),s=linked(),o=s.openings![0]
 for(const patch of [{start:-1},{face:'Left'},{kind:'Wall'},{height:Infinity},{bottom:1},{hinge:'Auto'},{width:8}]){
  assert.throws(()=>readSpace(JSON.stringify({...s,openings:[{...o,...patch}]})))
 }
 assert.throws(()=>readSpace(JSON.stringify({...s,openings:[o,o]})))
 for(const patch of [{version:5},{application:'other'},{id:4},{rooms:[]},{rooms:Array(25).fill(d.rooms[0])}]){
  assert.throws(()=>openHome(JSON.stringify({...JSON.parse(saveHome(d)),...patch})))
 }
 const id=d.rooms[0].space.id
 for(const [key,val] of [['level',1.5],['turn',15],['name',' '],['Door.start',4.95],['width',12]] as const){
  const other:Home=structuredClone(d);edit(other,{[id+'.'+key]:val});assert.throws(()=>adapter.validate(other))
 }
 assert.throws(()=>assemble([d.rooms[0],d.rooms[0]]))
})
test('all manual floor templates survive a design transfer',()=>{
 for(const shape of ['Rectangle','Central column','Front notch','Right notch','L-shaped']){
  const d=sample();emptyRoom(d);d.room.shape=shape
  const {layout}=roomShell(d,snapshot(d,18))
  assert.equal(layout.room.shape,shape)
  validate({...d,...layout})
 }
})
