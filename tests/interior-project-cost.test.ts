import test from 'node:test'
import assert from 'node:assert/strict'
import {netQuantity,projectCost} from '../src/sdk/project-cost'
import {sample,make,change,validate,decode,serialize,quote,emptyRoom} from '../src/addins/interior/design'
import {Journal} from '../src/sdk/space'
import {traced,locate,measured} from '../src/addins/interior/tracked'
import {mergeScan} from '../src/addins/interior/scan-file'
import {placementReview} from '../src/addins/interior/placement-review'
import {csv} from '../src/addins/interior/quote'
test('dimensional conversion rejects fractional pieces and mismatched units',()=>{
 assert.equal(netQuantity(18,'mm','m'),.018)
 assert.equal(netQuantity(15000,'cm²','m²'),1.5)
 assert.throws(()=>netQuantity(2,'m','m²'))
 assert.throws(()=>netQuantity(.1,'each','each'))
})
test('project order totals include room costs once, preserve missing rates and reject mixed currencies',()=>{
 const first={id:'a',total:492000,target:500000,currency:'INR' as const}
 const second={...first,id:'b',total:404000}
 assert.equal(projectCost([first,second]).variance,104000)
 assert.throws(()=>projectCost([first,first]))
 assert.throws(()=>projectCost([{...first,currency:'USD' as 'INR'}]))
 assert.equal(projectCost([first,{...second,total:null}]).total,null)
})
test('manual and tracked empty rooms agree, measured placement survives rescan, undo and offline reload',()=>{
 const d=sample()
 emptyRoom(d)
 change(d,{'room.openings':false})
 const scan=traced(d,[[0,0,0],[5.6,0,0],[0,0,4.4],[0,2.85,0]])
 assert.equal(quote(d).total,quote({...d,room:scan.room}).total)
 const j=new Journal(d,validate)
 const chair=locate(d,make('Chair',0,0),[0,0,0],[5.6,0,0],{point:[2.4,0,2.2],up:1},90)
 assert.ok(chair.clear)
 const preview=placementReview(d,chair.item)
 assert.ok(preview.gap>0)
 j.change(v=>v.parts.push(chair.item))
 assert.equal(quote(j.value).total,preview.total)
 const id=chair.item.id+'.width',reading=measured([0,0,0],[.55,0,0])
 j.change(v=>change(v,{[id]:reading.metres},{id,reading}))
 const before=quote(j.value).total
 assert.notEqual(before,preview.total)
 j.change(v=>{const existing=make('Table',4,1);existing.existing=true;v.parts.push(existing)})
 assert.equal(quote(j.value).total,before)
 const result=mergeScan(j.value,scan)
 assert.deepEqual(result.parts,j.value.parts)
 j.move(-1);j.move(1)
 const reopened=decode(serialize(j.value))
 assert.equal(csv(reopened),csv(j.value))
 assert.equal(reopened.parts[0].observations?.width.source,'Tracked AR')
 assert.equal(reopened.parts[1].existing,true)
 assert.throws(()=>j.change(v=>change(v,{'room.width':2})))
 assert.equal(j.value.room.width,5.6)
})
