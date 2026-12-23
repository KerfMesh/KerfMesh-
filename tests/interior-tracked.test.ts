import test from 'node:test'
import assert from 'node:assert/strict'
import {stable,axes,projection,follow,type Hit} from '../src/sdk/tracking'
import {sample,make,change,decode,quote,validate} from '../src/addins/interior/design'
import {traced,measured,floorPoint,locate,silhouette} from '../src/addins/interior/tracked'
import {readScan,encodeScan,turnScan,mergeScan} from '../src/addins/interior/scan-file'
import {reconstruct} from '../src/addins/interior/reconstruct'

const chair={width:.5,height:.9,depth:.55,x:4.5,z:3,seat:true}
function sweep(){
 return reconstruct(sample(),{frames:20,floor:true,ceiling:true,walls:4,
  room:{width:5.6,depth:4.4,height:2.85,objects:[chair,{...chair,x:2.25,z:2.7}]}})
}
test('only stable consecutive hits enable marks, drift and lost tracking reset them',()=>{
 const hit:Hit={point:[0,1,2],up:1},samples:Hit[]=[]
 for(let i=0;i<4;i++)assert.equal(stable(samples,hit),undefined)
 assert.deepEqual(stable(samples,hit),hit)
 assert.equal(stable(samples,{...hit,point:[.05,1,2]}),undefined)
 assert.equal(stable(samples),undefined)
 assert.equal(samples.length,0)
 assert.throws(()=>floorPoint({...hit,up:.5}))
 assert.throws(()=>floorPoint(hit,[0,0,0]))
 assert.throws(()=>axes([0,1,0],[2,1.2,0]))
})
test('cancel before and after permission cannot start a tracking loop',async()=>{
 const c=new AbortController(),root={} as HTMLElement
 let closed=0,requests=0
 const start=async()=>{requests++;c.abort();return {end:async()=>{closed++}} as XRSession}
 await follow(start,root,c.signal,()=>assert.fail())
 await assert.rejects(follow(start,root,c.signal,()=>assert.fail()))
 assert.equal(closed,1)
 assert.equal(requests,1)
})
test('AR distance roundtrips without changing calibration, manual correction clears source',()=>{
 const d=sample(),reading=measured([0,0,0],[0,3.6,4.8])
 assert.equal(reading.metres,6)
 change(d,{'room.width':6},{id:'room.width',reading})
 const saved=decode(JSON.stringify(d))
 assert.equal(saved.room.referenceMm,1000)
 assert.deepEqual(saved.room.observations?.width,reading)
 change(saved,{'room.width':5.5})
 assert.equal(saved.room.observations,undefined)
 assert.throws(()=>measured([0,0,0],[0,0,.02]))
 assert.throws(()=>measured([0,0,0],[0,NaN,1]))
})
test('four surface marks in rotated space create only measured dimensions',()=>{
 const d=sample(),room=traced(d,[[0,-1,0],[0,-1,5.6],[-4.4,-1,0],[0,1.85,2]])
 assert.equal(room.room.depth,4.4)
 assert.equal(room.room.observations?.height.source,'Tracked AR')
 assert.equal(room.parts.length,0)
 assert.equal(room.room.openings,false)
 assert.equal(d.parts.length,4)
 assert.throws(()=>traced(d,[[0,-1,0],[5,-1,0],[1,-1,4],[0,2,0]]))
 assert.throws(()=>traced(d,[[0,-1,0],[5,-1,0],[0,-1,4],[0,0,0]]))
})
test('selected furniture uses its own footprint, other obstacles and room calibration',()=>{
 const d=sample(),p=d.parts[2]
 const place=(x:number,z:number,width=5.6)=>locate(d,p,[1,0,1],[1,0,1+width],{point:[1-z,0,1+x],up:1},90)
 const result=place(p.x,p.z)
 assert.equal(result.clear,true)
 assert.equal(result.item.rotation,90)
 assert.equal(p.rotation,0)
 assert.equal(place(.61,2.66).clear,false)
 assert.equal(place(0,0).clear,false)
 assert.throws(()=>place(p.x,p.z,5))
 assert.equal(silhouette(result.item,result.frame,([x,y])=>[x,y]).split(' ').length,36)
 const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
 const project=projection(identity,identity)
 assert.deepEqual(project([0,0,-1]),[.5,.5])
 assert.equal(project([0,0,1]),undefined)
})
test('scan files carry only measured geometry and regenerate object IDs',()=>{
 const d=sample(),layout=sweep(),file=encodeScan(d,layout)
 assert.equal(layout.parts.length,2)
 assert.doesNotMatch(file,/prices|budget|finish|mass|pushForce|definition|video|referenceMm/)
 const data=JSON.parse(file)
 Object.assign(data.parts[0],{mass:900,id:'lounge',existing:false})
 const copy=readScan(d,JSON.stringify(data))
 assert.equal(copy.parts[0].existing,true)
 assert.notEqual(copy.parts[0].id,layout.parts[0].id)
 assert.equal(copy.parts[0].mass,make('Chair',0,0).mass)
 for(const bad of [{unit:'cm'},{version:2},{room:{}},{parts:Array(33).fill(data.parts[0])}]){
  assert.throws(()=>readScan(d,JSON.stringify({...data,...bad})))
 }
 data.parts[0].observations.height.metres=3
 assert.throws(()=>readScan(d,JSON.stringify(data)))
 assert.throws(()=>readScan(d,' '.repeat(60001)))
})
test('align, skip conflicts, preserve edits and totals, reject a second scan of the same items',()=>{
 const d=sample(),layout=sweep()
 d.parts[0].mass=41
 const before=structuredClone(d)
 let draft=turnScan(layout)
 assert.throws(()=>mergeScan(d,draft))
 for(let i=0;i<3;i++)draft=turnScan(draft)
 assert.deepEqual(draft,layout)
 const result=mergeScan(d,draft)
 assert.equal(result.added.length,1)
 assert.equal(result.skipped,1)
 const next={...d,room:result.room,parts:result.parts}
 validate(next)
 assert.equal(quote(next).total,quote(d).total)
 assert.equal(next.parts[0].mass,41)
 assert.equal(mergeScan(next,readScan(d,encodeScan(d,layout))).added.length,0)
 assert.deepEqual(d,before)
})
