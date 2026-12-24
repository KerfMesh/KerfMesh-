import {motion} from '../src/addins/interior/joints'
import test from 'node:test'
import assert from 'node:assert/strict'
import {estimate,type Card,type Usage} from '../src/sdk/estimate'
import {Journal,roomAreas} from '../src/sdk/space'
import {quote,sample,make,validate,decode,change,clear} from '../src/addins/interior/design'
import {csv} from '../src/addins/interior/quote'
import {compose} from '../src/addins/interior/scene'
import {raster} from '../src/addins/interior/render.worker'
import {solve} from '../src/sdk/solve'

test('E34 fixture, rate undo, procurement, missing and incompatible prices',()=>{
 const lines:Usage[]=['one','two'].flatMap(part=>[
   {part,sku:'ply',unit:'m²' as const,quantity:2},{part,sku:'finish',unit:'m²' as const,quantity:1},
   {part,sku:'hinge',unit:'each' as const,quantity:2}])
 const prices:Card={version:1,date:'2026-12-23',source:'Fixture',currency:'INR',
   rates:{ply:{unit:'m²',waste:10,paise:80000},finish:{unit:'m²',waste:0,paise:50000},hinge:{unit:'each',waste:0,paise:10000}}}
 const journal=new Journal(prices,()=>{})
 const total=()=>estimate(lines,journal.value,{labor:0,delivery:0,target:500000,tax:0})
 assert.equal(total().total,492000);assert.equal(total().rows[0].bill,4.4)
 assert.equal(total().allocation.get('two'),246000)
 journal.change(p=>p.rates.ply.paise=60000);assert.equal(total().total,404000)
 journal.move(-1);assert.equal(total().total,492000)
 journal.change(p=>p.rates.ply.pack=3);assert.equal(total().rows[0].bill,6)
 journal.change(p=>delete p.rates.finish);assert.equal(total().total,null)
 journal.change(p=>p.rates.hinge.unit='m');assert.throws(total,/unit/)
})
test('room quantities, collision rollback, copy, finish, removal, undo and save/reopen',()=>{
 assert.deepEqual(roomAreas({width:4,depth:5,height:3},[{width:1,height:2}]),{floor:20,wall:52})
 const journal=new Journal(sample(),validate)
 const price=()=>quote(journal.value).total!
 const original=price()
 assert.throws(()=>journal.change(d=>d.parts[2].x=.65),/overlap/)
 assert.equal(journal.revision,0)
 journal.change(d=>change(d,{'sideboard.width':1.8}))
 assert.ok(price()>original);journal.move(-1);assert.equal(price(),original)
 journal.change(d=>change(d,{'sideboard.finish':'Oak'}));assert.ok(price()<original)
 const bench=make('Bench',4.38,3.4)
 journal.change(d=>d.parts.push(bench))
 assert.ok(clear(journal.value,bench)>0)
 const result=price()
 assert.equal([...quote(journal.value).allocation.values()].reduce((a,b)=>a+b),quote(journal.value).subtotal)
 const restored=decode(JSON.stringify(journal.value))
 assert.equal(csv(restored),csv(journal.value))
 assert.ok(csv(restored).includes('Total,'+result/100))
 journal.change(d=>d.parts.pop());assert.ok(price()<result)
 journal.move(-1);assert.equal(price(),result)
 assert.throws(()=>decode(JSON.stringify({...restored,version:3})))
 assert.throws(()=>decode(JSON.stringify({...restored,prices:{}})))
})
test('cabinet and entry joints, obstruction, rendering, independent project state',async()=>{
 const d=sample()
 for(const kind of ['slide','entry','hinge'] as const){
   const req=motion(d,'sideboard',kind,2)
   const frames=(await solve(req)).frames
   const f=frames.at(-1)!
   assert.ok(!frames.some(v=>v.contact))
   assert.ok(Math.abs((kind==='slide'?f.center[2]-req.body.center[2]:f.angle)-req.joint!.travel)<.005)
 }
 d.parts.push(make('Bench',2.55,1.08));validate(d)
 assert.ok((await solve(motion(d,'sideboard','hinge',3))).frames.some(v=>v.contact))
 assert.equal(sample().parts.length,4)
 const img=raster({camera:{angle:.51,pitch:.48,zoom:1,panX:0,panY:0},room:d.room,width:260,height:240,shapes:compose(d),fast:false,night:false,revision:2})
 for(let i=1;i<=5;i++)assert.ok(img.ids.includes(i))
 assert.ok(img.pixels.filter(v=>v>0).length>100000)
})
