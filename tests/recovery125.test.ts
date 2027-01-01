import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Checkpoint,RecoveryStore} from '../src/sdk/recovery'
import {watchRecovery} from '../src/workspace/recovery-watch'
import {sample,serialize,decode,quote} from '../src/addins/interior/design'
import meta from '../src/addins/interior/manifest'
import {openStudy,saveStudy} from '../src/sdk/studies'
import {spec} from '../src/addins/duct/model'
import {readProject} from '../src/sdk/addin-project'

class Memory implements Storage{
 rows=new Map<string,string>()
 reads=0
 full=false
 get length(){return this.rows.size}
 getItem(k:string){this.reads++;return this.rows.get(k)??null}
 setItem(k:string,v:string){if(this.full)throw new DOMException('Full','QuotaExceededError');this.rows.set(k,v)}
 key(i:number){return [...this.rows.keys()][i]??null}
 removeItem(k:string){this.rows.delete(k)}
 clear(){this.rows.clear()}
}
function fixture(){
 const memory=new Memory(),disk=new RecoveryStore(memory)
 const page=new EventTarget(),doc=Object.assign(new EventTarget(),{hidden:false})
 const ctl=new AbortController(),points:Checkpoint[]=[]
 let updates=0,encodes=0
 watchRecovery(page,doc,memory,ctl.signal,()=>points,()=>updates++)
 function add(){
  const d=sample(),p=new Checkpoint(disk,meta,()=>!ctl.signal.aborted)
  p.bind(d.id,()=>{encodes++;return serialize(d)})
  p.start();points.push(p)
  return {d,p,row:disk.list().find(r=>p.owns(r.key))!}
 }
 function change(key:string|null,storageArea:Storage=memory){
  page.dispatchEvent(Object.assign(new Event('storage'),{key,storageArea,newValue:null}))
 }
 return {memory,disk,page,doc,ctl,add,change,updates:()=>updates,encodes:()=>encodes}
}
test('only the matching live checkpoint pauses on replacement, even before editing',async()=>{
 const f=fixture(),a=f.add(),b=f.add(),reads=f.memory.reads
 f.change('unrelated');f.change(a.row.key,new Memory())
 assert.equal(f.memory.reads,reads)
 f.change(a.row.key) // stale notification, current generation still on disk
 assert.ok(a.p.active)
 assert.equal(f.memory.reads,reads+1)
 f.disk.write(meta,a.d.id,serialize({...a.d,budget:32000}),a.row.key)
 f.change(a.row.key);f.change(a.row.key)
 assert.equal(f.updates(),1)
 assert.ok(a.p.paused&&b.p.active)
 assert.equal(f.encodes(),2)
 assert.throws(()=>a.p.start(),/changed/)
 a.d.budget=25000
 a.p.changed()
 assert.equal(a.p.lastUpdate,a.row.at)
 a.p.saveSeparate()
 assert.ok(a.p.active&&!a.p.owns(a.row.key))
 const rows=f.disk.list()
 assert.equal(rows.length,3)
 const saved=async(key:string)=>decode(await f.disk.file(rows.find(r=>r.key===key)!,meta).text()).budget
 assert.equal(await saved(a.row.key),32000)
 assert.equal(await saved(rows.find(r=>a.p.owns(r.key))!.key),25000)
 assert.throws(()=>a.p.saveSeparate())
})
test('storage clear pauses multiple sessions once, disposal removes all listeners',()=>{
 const f=fixture(),a=f.add(),b=f.add()
 f.memory.clear();f.change(null)
 assert.ok(a.p.paused&&b.p.paused)
 assert.equal(f.updates(),1)
 a.p.saveSeparate()
 f.ctl.abort()
 f.memory.clear();f.change(null);f.page.dispatchEvent(new Event('pageshow'));f.doc.dispatchEvent(new Event('visibilitychange'))
 assert.equal(f.updates(),1)
 assert.throws(()=>b.p.saveSeparate())
})
test('foreground and page restore detect missed deletions without writing or encoding',()=>{
 const f=fixture(),a=f.add(),b=f.add()
 f.disk.remove(a.row)
 f.doc.hidden=true;f.doc.dispatchEvent(new Event('visibilitychange'))
 assert.ok(a.p.active)
 f.doc.hidden=false;f.doc.dispatchEvent(new Event('visibilitychange'))
 assert.ok(a.p.paused&&b.p.active)
 f.disk.remove(b.row)
 f.page.dispatchEvent(new Event('pageshow'))
 assert.equal(f.updates(),2)
 assert.equal(f.memory.length,0)
 assert.equal(f.encodes(),2)
})
test('lost authorization pauses writes, failed separate copies preserve retry and original timestamp',()=>{
 const f=fixture(),{p,d,row}=f.add()
 assert.ok(p.pause('Verify account'))
 d.budget=50000;p.changed()
 assert.equal(f.encodes(),1)
 f.memory.full=true
 assert.throws(()=>p.saveSeparate(),/Full/)
 assert.ok(p.owns(row.key)&&p.paused)
 assert.equal(p.lastUpdate,row.at)
 f.memory.full=false
 for(let i=0;i<7;i++)f.disk.write(meta,d.id,serialize(d))
 assert.throws(()=>p.saveSeparate(),/Limit 8/)
 assert.ok(p.owns(row.key)&&p.paused)
 assert.doesNotThrow(()=>f.disk.file(row,meta))
 p.start()
 assert.ok(p.active&&p.owns(row.key))
 assert.equal(f.memory.length,8)
 p.stop()
 assert.equal(p.lastUpdate,undefined)
})
for(const interior of [true,false])test((interior?'Interior':'Duct')+' reopens ten independent post-conflict projects in a fresh store',async()=>{
 const m=interior?meta:spec.manifest
 for(let i=0;i<10;i++){
  const f=fixture(),room=sample(),duct=openStudy(spec)
  const id=interior?room.id:duct.id
  const encode=()=>interior?serialize(room):saveStudy(spec,duct)
  const point=new Checkpoint(f.disk,m,()=>true)
  point.bind(id,encode);point.start()
  const original=f.disk.list()[0]
  f.disk.remove(original)
  assert.ok(point.verify(original.key))
  room.parts[0].mass=17+i;room.budget=230000+i
  Object.assign(duct.values,{task:'By length',straightLength:4+i,profile:'Round pipe'})
  point.saveSeparate()
  point.stop()
  const disk=new RecoveryStore(f.memory)
  const file=disk.file(disk.list()[0],m)
  const {text}=await readProject(file,[m],()=>'Enabled',f.ctl.signal)
  assert.equal(text,encode())
  if(interior)assert.deepEqual(quote(decode(text)),quote(room))
  else assert.deepEqual(spec.calculate(openStudy(spec,text)),spec.calculate(duct))
  f.ctl.abort()
 }
})

test('silent rejection cannot acknowledge an initial save, retry or separate copy',async()=>{
 const f=fixture(),{p,row,d}=f.add()
 const original=f.memory.setItem.bind(f.memory)
 const saved=f.memory.getItem(row.key)
 f.memory.setItem=()=>{}
 d.budget=94000
 p.changed()
 assert.ok(p.paused)
 assert.equal(p.lastUpdate,row.at)
 assert.throws(()=>p.start(),/confirm/)
 assert.throws(()=>p.saveSeparate(),/confirm/)
 assert.ok(p.owns(row.key)&&p.paused)
 assert.equal(f.memory.getItem(row.key),saved)
 const first=new Checkpoint(f.disk,meta,()=>true)
 first.bind(d.id,()=>serialize(d))
 assert.throws(()=>first.start(),/confirm/)
 assert.equal(first.lastUpdate,undefined)
 assert.ok(!first.active)
 f.memory.setItem=original
 p.start()
 assert.ok(p.active)
 assert.equal(decode(await f.disk.file(f.disk.list()[0],meta).text()).budget,94000)
})

test('a competing write during readback is preserved and duplicate notifications never rewrite',()=>{
 const f=fixture(),{p,row,d}=f.add()
 const original=f.memory.setItem.bind(f.memory)
 let writes=0
 f.memory.setItem=(key,value)=>{
  writes++
  original(key,JSON.stringify({...JSON.parse(value),generation:crypto.randomUUID(),text:serialize({...d,budget:65000})}))
 }
 p.changed()
 assert.equal(writes,0)
 d.budget=81000
 p.changed()
 assert.ok(p.paused)
 assert.throws(()=>p.start(),/changed/)
 assert.equal(writes,1)
 assert.equal(decode(JSON.parse(f.memory.getItem(row.key)!).text).budget,65000)
})
