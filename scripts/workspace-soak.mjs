// Focused lifecycle check. Run under Node with --expose-gc --import tsx.
// Uses only generated documents and isolated in-memory storage.
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {sample,serialize,decode,quote} from '../src/addins/interior/design.ts'
import {pushStudy} from '../src/addins/interior/push.ts'
import {compose} from '../src/addins/interior/scene.ts'
import {solve} from '../src/sdk/solve.ts'
import {Checkpoint,RecoveryStore} from '../src/sdk/recovery.ts'
import {DocumentService} from '../src/sdk/documents.ts'
import {openStudy,studyAdapter,saveStudy} from '../src/sdk/studies.ts'
import {spec as duct} from '../src/addins/duct/model.ts'
import {spec as cabinet} from '../src/addins/cabinet/model.ts'
import meta from '../src/addins/interior/manifest.ts'

const seconds=Number(process.argv[2]??20),interval=Number(process.argv[3]??10)
assert.ok(seconds>=1&&seconds<=14400&&interval>=1&&interval<=60)
const memory=new Map()
const store=new RecoveryStore({
 get length(){return memory.size},
 key:i=>Array.from(memory.keys())[i]??null,
 getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)
})
async function recover(app,id,encode,update){
 const c=new Checkpoint(store,app,()=>true)
 c.bind(id,encode);c.start()
 const [before]=store.list()
 const initial=encode()
 update();c.changed()
 assert.ok(c.active)
 const [after]=store.list()
 if(initial===encode())assert.deepEqual(after,before)
 else assert.throws(()=>store.remove(before),/changed/)
 const copy=await store.file(after,app).text()
 assert.equal(copy,encode())
 c.stop();store.remove(after)
 assert.equal(memory.size,0)
 return copy
}
async function workspace(spec,i){
 const adapter=new DocumentService().register(studyAdapter(spec))
 const initial=openStudy(spec)
 const owner=adapter.create(initial),v=owner.attach(true),other=owner.attach()
 const text=await recover(spec.manifest,initial.id,()=>saveStudy(spec,v.snapshot().value),()=>{
  const presets=Object.values(spec.presets)
  if(spec===duct)presets.push(
   {task:'By length',straightLength:1+i%60,profile:i%2?'Round pipe':'Square sheet'},
   {task:'Hood sheets',hoodLength:600+i%3000,hoodRise:200+i%600,hoodStyle:i%2?'Wall':'Island'},
   {task:'Transition',lockX:i%2?'Left':'Right',lockZ:'Free',offsetZ:i%500-250,outWidth:50+i%900},
   {task:'Estimate',selection:'Pipe + sheet',addHood:'Yes',sheetMetres:1+i%60,pipeTake:i%300,waste:i%40})
  v.commit(0,[{changes:presets[i%presets.length]}])
  v.step(1,-1);assert.deepEqual(other.snapshot().value,initial)
  v.step(2,1)
 })
 const reopened=openStudy(spec,text)
 assert.deepEqual(spec.calculate(reopened),spec.calculate(other.snapshot().value))
 v.release();other.release();assert.equal(owner.views,0);owner.close();adapter.unregister()
}
async function cycle(i){
 const room=sample()
 const text=await recover(meta,room.id,()=>serialize(room),()=>{
  room.budget+=i;room.parts[0].pushForce=100+(i%300)
 })
 const copy=decode(text)
 assert.deepEqual(quote(copy),quote(room))
 assert.equal(compose(copy).length,compose(room).length)
 const body=copy.parts[i%copy.parts.length]
 const {study}=pushStudy(copy,body.id,['Left','Back','Right','Front'][Math.floor(i/4)%4],i)
 const result=await solve(study)
 assert.equal(result.revision,i)
 assert.ok(result.frames.length>0&&result.frames.every(f=>f.center.every(Number.isFinite)))
 await workspace(cabinet,i);await workspace(duct,i)
}
const start=Date.now(),until=start+seconds*1000
let count=0,peak=0
function report(done){
 global.gc?.()
 const {heapUsed,rss,external}=process.memoryUsage()
 console.log(JSON.stringify({done,count,projects:count*3,elapsedSec:Math.round((Date.now()-start)/1000),
  gc:!!global.gc,heapUsed,rss,external,maxCycleMs:peak,storage:memory.size}))
}
do{
 const at=performance.now()
 await cycle(count++)
 peak=Math.max(peak,Math.round(performance.now()-at))
 if(count===1||count%10===0)report(false)
 await delay(Math.max(0,Math.min(until-Date.now(),interval*1000-(performance.now()-at))))
}while(Date.now()<until)
report(true)
