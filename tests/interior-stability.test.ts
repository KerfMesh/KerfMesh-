import test from 'node:test'
import assert from 'node:assert/strict'
import {balance} from '../src/sdk/stability'
import {loadCase} from '../src/addins/interior/stability'
import {sample,change,validate,decode,quote} from '../src/addins/interior/design'
import {Shelf,restore} from '../src/addins/interior/shelf'
import {Journal} from '../src/sdk/space'

const base={massKg:10,gravityMps2:10,spanX:2,spanZ:1,yawRad:0,comX:0,comZ:0,
 forceX:0,forceZ:20,heightM:1,friction:.45}
const near=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' ≠ '+expected)
test('100 N vertical load, 20 N m applied moment and paired reactions',()=>{
 const r=balance(base)
 near(r.margin,.3)
 near(r.frictionMargin,25)
 near(r.along.left,30);near(r.along.right,70)
 near(r.across.left,50);near(r.across.right,50)
 near(r.loadZ,.2)
 assert.equal(r.status,'inside')
 const sideways=balance({...base,yawRad:Math.PI/2})
 near(sideways.loadZ,0);near(sideways.loadX,.2)
 near(sideways.across.left,40);near(sideways.across.right,60)
})
test('edge case, load outside support, friction deficit and zero application height',()=>{
 const edge=balance({...base,forceZ:50})
 assert.equal(edge.status,'edge')
 near(edge.along.left,0)
 near(edge.frictionMargin,-5)
 assert.equal(balance({...base,forceZ:51}).status,'outside')
 assert.equal(balance({...base,forceZ:-51}).status,'outside')
 near(balance({...base,heightM:0}).margin,.5)
 for(const invalid of [{gravityMps2:0},{massKg:0},{friction:-1},{heightM:-1},{spanX:0},{spanZ:NaN},{yawRad:Infinity},{comZ:Infinity}]){
  assert.throws(()=>balance({...base,...invalid}))
 }
})
test('drawer travel shifts the loaded cabinet only, edits and undo preserve the bill',()=>{
 const original=sample(),j=new Journal(original,validate)
 const total=quote(original).total
 const sofa=loadCase(original.parts[1],0,'Front')
 const cabinet=original.parts[0]
 near(loadCase(cabinet,.3).comZ,7*.3/48)
 assert.equal(loadCase(cabinet,0,'Front').status,'outside')
 j.change(d=>change(d,{'sideboard.forceHeight':0,'sideboard.insetMm':30,'sideboard.load':30}))
 const changed=loadCase(j.value.parts[0],0,'Front')
 assert.equal(changed.status,'inside')
 near(changed.spanZ,.46)
 near(loadCase(j.value.parts[0],.3).comZ,34*.3/75)
 assert.deepEqual(loadCase(j.value.parts[1],0,'Front'),sofa)
 assert.equal(quote(j.value).total,total)
 assert.throws(()=>j.change(d=>change(d,{'sideboard.insetMm':200})))
 assert.deepEqual(decode(JSON.stringify(j.value)),j.value)
 j.move(-1)
 assert.equal(j.value.parts[0].forceHeight,50)
})
test('legacy projects migrate and local copies retain independent support settings',()=>{
 const old=JSON.parse(JSON.stringify(sample()))
 for(const p of old.parts){delete p.forceHeight;delete p.insetMm}
 const d=decode(JSON.stringify(old))
 assert.equal(d.parts[0].insetMm,64);assert.equal(d.parts[1].insetMm,0)
 const shelf=new Shelf({getItem:()=>null,setItem:()=>{}})
 change(d,{'lounge.forceHeight':80,'lounge.insetMm':42})
 shelf.save(d.parts[1])
 const item=restore(shelf.items[0],3,2)
 assert.equal(item.insetMm,42)
 assert.equal(item.forceHeight,80)
 assert.notEqual(item.id,d.parts[1].id)
})
