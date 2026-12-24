import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,newRoom,saveHome,openHome} from '../src/addins/home/model'
import {acrossDoor} from '../src/addins/home/align'
import {assemble} from '../src/sdk/building'
import {sample,serialize,decode} from '../src/addins/interior/design'
import {compareRates,rateFile} from '../src/addins/interior/pricing'
import {csv} from '../src/addins/interior/quote'
import {Shelf,restore} from '../src/addins/interior/shelf'
import {measured} from '../src/addins/interior/tracked'
import {segment,type Hit} from '../src/sdk/tracking'
import {referenceCheck} from '../src/addins/interior/repeat'
import {capacity,storageRoom} from '../src/sdk/storage-room'
import {packProject,unpackProject,type ProjectState} from '../src/lib/project'

test('join opposite door centres in four orientations, preserving survey coordinates',()=>{
 const h=initial(),a=h.rooms[0]
 h.rooms=[a]
 const b=newRoom('other',4,3).space
 b.openings=[{...a.space.openings![0],start:1}]
 for(const turn of [0,90,180,270]){
  a.turn=turn
  const original=structuredClone({h,b})
  const placed=acrossDoor(h,a.space.id,b)
  assert.deepEqual({h,b},original)
  const rooms=[a,placed]
  assert.equal(assemble(rooms).edges[0].aligned,true)
  assert.deepEqual(openHome(saveHome({...h,rooms})).rooms,rooms)
  assert.throws(()=>acrossDoor({...h,rooms},a.space.id,{...b,id:crypto.randomUUID()}),/overlap/)
 }
 b.openings[0].width=.8
 assert.throws(()=>acrossDoor(h,a.space.id,b),/sizes differ/)
})
test('supplier reference survives a design round trip and cannot be silently revised',()=>{
 const d=sample()
 const card={...JSON.parse(rateFile(d)),supplier:'Example',quote:{number:'Q-10',revision:2,until:'2027-01-02'}}
 const {pricing,date}=compareRates(d,JSON.stringify(card))
 Object.assign(d,{pricing,date})
 const reopened=decode(serialize(d))
 assert.deepEqual(JSON.parse(rateFile(reopened)).quote,card.quote)
 assert.match(csv(reopened),/Q-10,Revision,2,Valid through,2027-01-02/)
 card.rows[0].paise+=100
 const read=()=>compareRates(d,JSON.stringify(card))
 assert.throws(read,/Conflicting/)
 card.quote.revision=1
 assert.throws(read,/older/)
 card.quote.revision=3
 assert.equal(read().changed.length,1)
 card.quote.until='2027-02-29'
 assert.throws(read,/expiry/)
})
test('library upgrade is reviewed, pinned occurrences survive and stale reviews fail',()=>{
 let data:string|null=null
 const store={getItem:()=>data,setItem:(_:string,v:string)=>{data=v}}
 const s=new Shelf(store)
 s.save(sample().parts[0])
 const pinned=restore(s.items[0],2,2),old=s.backup(),incoming=JSON.parse(old)
 incoming.items[0].recipe.mass+=1
 const read=()=>s.review(JSON.stringify(incoming))
 assert.throws(read,/Conflicting/)
 incoming.items[0].version='1.0.11'
 const first=read(),stale=read()
 assert.equal(first.updates.length,1)
 assert.equal(s.backup(),old)
 first.apply()
 assert.equal(pinned.definition?.version,'1.0.0')
 assert.equal(new Shelf(store).items[0].version,'1.0.11')
 assert.throws(stale.apply,/changed/)
 assert.throws(()=>s.review(old),/Conflicting/)
})
test('independent tape comparison uses raw AR length and excludes identifying readings',()=>{
 const d=sample(),a:Hit={point:[0,0,0],up:1,spreadM:.003},b:Hit={...a,point:[5.606,0,0]}
 Object.assign(d.room,{source:'Tape',uncertainty:2,width:5.6})
 const mark={target:'room.width',reading:measured(a.point,b.point),detail:segment(a,b)}
 const check=referenceCheck(d,mark)!
 assert.equal(check.signedErrorMm,6)
 assert.equal(check.errorPlusMarginMm,8)
 assert.doesNotMatch(JSON.stringify(check),/room|5\.606|point|target|metres|timestamp/)
 d.room.observations={width:mark.reading}
 assert.equal(referenceCheck(d,mark),undefined)
})
test('origin quota handles overuse, missing counters and denied estimates',async()=>{
 assert.equal(capacity({usage:12,quota:10})?.available,0)
 assert.equal(capacity({usage:NaN,quota:10}),undefined)
 const api={estimate:async()=>{throw Error()},persisted:async()=>false}
 assert.match(await storageRoom(api as unknown as StorageManager),/quota unknown.*evict/)
})
test('project view round trips and rejects hidden selections and collapsed cameras',async()=>{
 const state:ProjectState={sourceName:'x.stl',scale:.001,occurrenceIds:['a'],hidden:[],assignments:[],gravityMps2:[0,-9.8,0],
  view:{camera:{eyeM:[1,2,3],targetM:[0,0,0],halfSpanM:1,zoom:1},unit:'in',digits:4,selected:'a',display:'hlv',
   cut:{axis:'x',fraction:.4,flipped:true,fill:'cross'},grid:false,sourceColors:true}}
 const pack=(s:ProjectState)=>packProject(s,new Uint8Array([1]))
 assert.deepEqual(unpackProject(await pack(state).arrayBuffer()).state.view,state.view)
 assert.throws(()=>pack({...state,hidden:['a']}),/selection/)
 state.view!.camera.eyeM=[0,0,0]
 assert.throws(()=>pack(state),/camera/)
})
