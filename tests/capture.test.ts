import {motion} from '../src/addins/interior/joints'
import test from 'node:test'
import assert from 'node:assert/strict'
import {openCamera,ruler,type Observation} from '../src/sdk/capture'
import {Journal} from '../src/sdk/space'
import {change,sample,emptyRoom,validate,decode,quote,measurable,fields} from '../src/addins/interior/design'
import {duplicate} from '../src/addins/interior/layout'
import {inventory} from '../src/addins/interior/quote'

const pts=[{x:0,y:0},{x:60,y:80},{x:10,y:10},{x:610,y:10}]
test('reference and arbitrary segment in source pixels, including portrait',()=>{
 assert.equal(ruler(pts,800,600,1),6)
 assert.equal(ruler(pts.map(({x,y})=>({x:y,y:x})),600,800,.5),3)
 assert.equal(ruler(pts.map(({x,y})=>({x:x*2,y:y*2})),1600,1200,.297),1.78)
})
test('no inferred scale, missing points, tiny spans or invalid coordinates',()=>{
 for(const v of [0,NaN,Infinity,-1,11])assert.throws(()=>ruler(pts,800,600,v))
 for(const invalid of [pts.slice(1),[...pts,pts[0]],[pts[0],pts[0],...pts.slice(2)],
   [...pts.slice(0,3),pts[2]],[{x:NaN,y:3},...pts.slice(1)],pts.map(p=>({...p,x:p.x+200}))])
   assert.throws(()=>ruler(invalid,800,600,1))
})
test('camera cancels before, during and after permission and never requests audio',async()=>{
 let requests=0,stops=0
 const stream={getTracks:()=>[{stop:()=>stops++}]} as unknown as MediaStream
 const media={getUserMedia:async (c:MediaStreamConstraints)=>{
   requests++;assert.equal(c.audio,false);return stream
 }} as MediaDevices
 const abort=new AbortController();abort.abort()
 await assert.rejects(openCamera(abort.signal,media))
 assert.equal(requests,0)
 const late=new AbortController(),pending=openCamera(late.signal,media)
 late.abort();await assert.rejects(pending);assert.equal(stops,1)
 const ok=new AbortController()
 assert.equal(await openCamera(ok.signal,media),stream)
 ok.abort();ok.abort();assert.equal(stops,2)
 await assert.rejects(openCamera(new AbortController().signal,{} as MediaDevices),/unavailable/)
})
const reading:Observation={source:'Camera',referenceM:1,at:1760000000000,quality:'approximate',metres:6,uncertaintyM:null}
const measure=(id:string,metres:number)=>(d:ReturnType<typeof sample>)=>
 change(d,{[id]:metres,'room.referenceMm':1000},{id,reading:{...reading,metres}})
test('empty room, opening physics, costing, undo, redo, reopen and manual correction',()=>{
 const d=sample();emptyRoom(d)
 const history=new Journal(d,validate)
 history.change(measure('room.width',6))
 assert.notEqual(quote(d).total,quote(history.value).total)
 history.change(measure('room.doorWidth',1.1))
 assert.equal(motion(history.value,'entry','entry',1).body.size[0],1.1)
 history.move(-1);assert.equal(history.value.room.doorWidth,.92)
 history.move(1)
 const reopened=decode(JSON.stringify(history.value))
 assert.deepEqual(reopened,history.value)
 change(reopened,{'room.width':6.1})
 assert.equal(reopened.room.observations?.width,undefined)
 assert.equal(reopened.room.observations?.doorWidth.metres,1.1)
 assert.equal(reopened.room.source,'Design')
})
test('only the selected dimension gets provenance, no inheritance or partial commits',()=>{
 const d=sample(),history=new Journal(d,validate)
 assert.ok(fields(d).filter(measurable).every(f=>!f.id.endsWith('.x')))
 assert.throws(()=>history.change(measure('lounge.x',1)))
 assert.throws(()=>history.change(measure('lounge.width',1.44)))
 assert.equal(history.value,d)
 history.change(measure('lounge.width',.9))
 const saved=history.value,part=saved.parts[1]
 assert.equal(part.observations?.width.metres,.9)
 assert.equal(duplicate(saved,part).observations,undefined)
 assert.match(inventory(saved),/width Camera/)
 for(const patch of [{metres:2},{referenceM:0},{quality:'exact'},{at:-1},{source:'Tape'},{raw:'data'}]){
  const bad=structuredClone(saved)
  Object.assign(bad.parts[1].observations!.width,patch)
  assert.throws(()=>decode(JSON.stringify(bad)),/Invalid camera/)
 }
})
