import test from 'node:test'
import assert from 'node:assert/strict'
import {floorPlan,cutout,wallRuns} from '../src/sdk/floor'
import {Journal,corners} from '../src/sdk/space'
import {readSpace} from '../src/sdk/room-exchange'
import {screenScans,type CaptureTrial,type Reference} from '../src/sdk/scan-accuracy'
import {segment} from '../src/sdk/tracking'
import {sample,change,emptyRoom,make,validate,fits,decode,serialize,box} from '../src/addins/interior/design'
import {compose} from '../src/addins/interior/scene'
import {snapshot} from '../src/addins/interior/room-report'
import {roomShell} from '../src/addins/interior/room-shell'
import {scanChanges} from '../src/addins/interior/scan-changes'
import {handles,snapped} from '../src/addins/interior/handles'
import {pushStudy} from '../src/addins/interior/push'
import {adapter,initial,openHome,saveHome} from '../src/addins/home/model'
import {values} from '../src/addins/home/parameters'
import {repeat,type Mark} from '../src/addins/interior/repeat'
import {reconstruct} from '../src/addins/interior/reconstruct'
import {correctKind} from '../src/addins/interior/align'
import {encodeScan,readScan} from '../src/addins/interior/scan-file'
import {suggest} from '../src/addins/interior/recognition'
import {collection} from '../src/addins/interior/stock'

const near=(x:number,y:number)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y)
for(const shape of ['Offset column','Offset front notch','Offset right notch']){
 test(shape+' uses unequal strips and identical offsets for floor, wall, picking, push and exchange',()=>{
  const d=sample()
  emptyRoom(d)
  Object.assign(d.room,{shape,width:6,depth:5,cutWidth:1,cutDepth:.8,cutX:1.1,cutZ:1.4})
  const r=d.room
  const left=shape==='Offset right notch'?5:1.1
  const back=shape==='Offset front notch'?4.2:1.4
  const c=cutout(r)!
  near(c.center[0],left+.5);near(c.center[2],back+.4)
  const fp=floorPlan(r)
  near(fp.slabs.reduce((sum,[x,z,w,b])=>{
   assert.ok(x+w<=6+1e-7&&z+b<=5+1e-7)
   assert.ok(x+w<=left+1e-7||z+b<=back+1e-7||x>=left+1-1e-7||z>=back+.8-1e-7)
   return sum+w*b
  },0),29.2)
  near(wallRuns(r).reduce((sum,[x,z,a,b])=>sum+Math.hypot(x-a,z-b),0),fp.perimeter)
  assert.ok(!fits(d,make('Chair',c.center[0],c.center[2])))
  if(shape==='Offset column')assert.ok(compose(d).some(o=>o.mat==='Plaster'&&o.x===c.center[0]&&o.z===c.center[2]))
  d.parts=[make('Chair',3.6,3)]
  const {study,labels}=pushStudy(d,d.parts[0].id,'Back',0)
  assert.deepEqual(study.obstacles[labels.indexOf('Recess')],c)
  const x=handles(d).find(h=>h.key==='cutWidth')!
  near(snapped(d,x,10,100),shape==='Offset right notch'?.9:1.1)
  const reopened=decode(serialize(d))
  assert.deepEqual(cutout(reopened.room),c)
  const file=snapshot(reopened,4)
  assert.deepEqual(cutout(readSpace(file).plan),c)
  const {layout}=roomShell(sample(),file)
  assert.equal(scanChanges(layout,false)['room.cutX'],1.1)
  assert.deepEqual(cutout(layout.room),c)
 })
}

test('non-finite, out-of-range and blocked changes cannot replace a valid column or old centred room',()=>{
 const d=sample();emptyRoom(d)
 d.room.shape='Offset column'
 d.parts=[make('Chair',3.5,2.5)]
 const j=new Journal(d,validate)
 for(const value of [NaN,-1,.49,4,Infinity])assert.throws(()=>j.change(v=>change(v,{'room.cutX':value})))
 assert.throws(()=>j.change(v=>change(v,{'room.cutX':3,'room.cutZ':2})),/overlap/)
 assert.equal(j.revision,0)
 const old=JSON.parse(serialize(sample()))
 delete old.room.cutX;delete old.room.cutZ
 assert.equal(decode(JSON.stringify(old)).room.cutX,.5)
 const s=JSON.parse(snapshot(d,1));s.plan.cutX='1'
 assert.throws(()=>readSpace(JSON.stringify(s)))
})

test('Home Designer edits the same column parameters and preserves room revision through save',()=>{
 const d=initial(),id=d.rooms[0].space.id
 adapter.apply(d,{changes:{[id+'.shape']:'Offset column'}})
 assert.equal(values(d)[id+'.cutZ'],.5)
 adapter.apply(d,{changes:{[id+'.cutX']:2,[id+'.cutZ']:1.2}})
 adapter.validate(d)
 const s=openHome(saveHome(d)).rooms[0].space
 assert.equal(s.revision,2)
 near(cutout(s.plan)!.center[0],2.6)
 near(cutout(s.plan)!.center[2],1.7)
})

function mark(at:number,length:number,ar=true):Mark{
 const reading={at,quality:'approximate' as const,uncertaintyM:null,metres:Math.round(length*100)/100}
 return ar?{target:'room.width',reading:{...reading,source:'Tracked AR',referenceM:0},
  detail:segment({point:[0,0,0],up:1},{point:[length,0,0],up:1})}:
  {target:'room.width',reading:{...reading,source:'Camera',referenceM:1}}
}
test('repeats preserve raw AR displacement, flag mixed methods and cannot reuse a frame or target',()=>{
 const a=mark(1,2.002),b=mark(2,1.998)
 assert.deepEqual(repeat(a,b),{deltaMm:-4,firstMm:2002,secondMm:1998,mixed:false})
 assert.equal(repeat(a,mark(3,2,false)).mixed,true)
 assert.equal(repeat(mark(1,2,false),mark(2,2.03,false)).deltaMm,30)
 assert.throws(()=>repeat(a,a),/frame/)
 assert.throws(()=>repeat(a,{...b,target:'room.depth'}),/same dimension/)
 assert.throws(()=>repeat(a,{...b,detail:undefined}))
 assert.throws(()=>repeat(a,{...b,detail:{...b.detail!,length:3}}))
 assert.equal(a.reading.uncertaintyM,null)
})

test('a sideways wardrobe match swaps measured axes, keeps every corner and reopens as existing',async()=>{
 const d=sample(),draft=reconstruct(d,{frames:25,floor:true,walls:4,ceiling:true,
  room:{width:5,height:2.8,depth:4,objects:[{x:2,z:2,width:.62,depth:1.5,height:2.18,seat:false}]}})
 const p=draft.parts[0],before=structuredClone(draft)
 const choices=await suggest(p)
 assert.equal(choices[0].kind,'Wardrobe');assert.equal(choices[0].turn,true)
 assert.equal(choices[0].maxMm,0)
 const next=correctKind(d,draft,p.id,choices[0].kind,true)
 const q=next.parts[0]
 assert.deepEqual(draft,before)
 assert.equal(q.observations?.width?.metres,1.5)
 assert.equal(q.observations?.depth?.metres,.62)
 assert.equal(q.rotation,90);assert.equal(q.id,p.id)
 for(const a of corners(box(p)))assert.ok(corners(box(q)).some(b=>Math.hypot(a.x-b.x,a.z-b.z)<1e-7))
 const reopened=readScan(d,encodeScan(d,next)).parts[0]
 assert.ok(reopened.existing);assert.equal(reopened.kind,'Wardrobe')
 assert.equal(reopened.rotation,90)
})
test('no misleading suggestion for a distant size, duplicates or an already chosen type',async()=>{
 await collection()
 const a=make('Object',2,2)
 assert.deepEqual(await suggest({...a,width:4,height:2.4,depth:4}),[])
 const b=make('Office chair',2,2)
 const matches=await suggest(b)
 assert.ok(matches.length<=3)
 assert.equal(matches.length,new Set(matches.map(m=>m.kind)).size)
 assert.ok(!matches.some(m=>m.kind===b.kind))
})

const ref:Reference={width:5,depth:4,height:2.8,source:'Tape',uncertaintyMm:3}
const read=(at:number,width=5):CaptureTrial=>({reading:{width,depth:4,height:2.8,at,source:'Depth scan'},swap:false})
test('review requires a margin and three distinct trial times, handles threshold and rejects missing evidence',()=>{
 const set=[read(7001,5.007),read(7002),read(7003)]
 assert.ok(screenScans(ref,set,10).within)
 assert.equal(screenScans(ref,set,9).rows[0].state,'Check again')
 assert.equal(screenScans(ref,set.slice(0,2),10).rows[0].state,'More scans needed')
 assert.ok(!screenScans({...ref,uncertaintyMm:null},set,500).within)
 assert.throws(()=>screenScans(ref,[set[0],set[0]],10))
 for(const limit of [0,1.5,501,NaN])assert.throws(()=>screenScans(ref,set,limit))
 const a=screenScans(ref,[...set,read(7004,5.007001)],10)
 assert.ok(!a.within)
 assert.equal(a.rows[0].upperMm,10.01)
 assert.doesNotMatch(JSON.stringify(a),/7001|7002|7003|7004|5\.007|samples|timestamp|referenceMm|measuredMm/)
})
