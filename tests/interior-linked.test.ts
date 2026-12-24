import test from 'node:test'
import assert from 'node:assert/strict'
import {Inputs,type Changes} from '../src/sdk/studio'
import {linkedEdits} from '../src/sdk/linked'
import {Journal} from '../src/sdk/space'
import {sample,validate,decode,serialize,change,read,fields,quote,make} from '../src/addins/interior/design'
import {duplicate,addCopy,unlink} from '../src/addins/interior/layout'
import {Shelf,restore} from '../src/addins/interior/shelf'

function fixture(){
 const d=sample()
 d.parts=[make('Chair',1,1,'first')]
 const copy=duplicate(d,d.parts[0],true)
 Object.assign(copy,{x:5.3,z:1,id:'second'})
 addCopy(d,copy,'first')
 const j=new Journal(d,validate)
 const inputs=new Inputs('room',{document:d.id,revision:()=>j.revision,fields:()=>fields(j.value),read:id=>read(j.value,id),
  validate:v=>{const next=structuredClone(j.value);change(next,v);validate(next)},
  commit:v=>j.change(next=>change(next,v)),undo:()=>j.move(-1),redo:()=>j.move(1),locate(){}},()=>true)
 return {j,inputs}
}
test('copy preview does not link the source until placement, Duplicate stays independent',()=>{
 const d=sample(),item=d.parts[0]
 const copy=duplicate(d,item,true)
 assert.equal(item.link,undefined)
 assert.ok(copy.link)
 addCopy(d,copy,item.id)
 validate(d)
 assert.notEqual(item.id,copy.id)
 assert.equal(item.link,copy.link)
 const independent=duplicate(d,item)
 assert.equal(independent.link,undefined)
 assert.notEqual(independent.id,item.id)
 assert.throws(()=>duplicate(d,make('Object',1,1),true))
})
test('linked finish previews both rows, commits once, changes the bill and survives reopen and undo',()=>{
 const {j,inputs}=fixture(),cost=quote(j.value).total
 const p=inputs.propose({'first.finish':'Oak'})
 assert.deepEqual(inputs.preview(p).map(r=>r.field.id),['first.finish','second.finish'])
 assert.equal(j.value.parts[1].finish,'Walnut')
 inputs.apply(p)
 assert.equal(j.revision,1)
 assert.deepEqual(j.value.parts.map(i=>i.finish),['Oak','Oak'])
 assert.deepEqual(inputs.list('Recent').map(f=>f.id),['first.finish'])
 assert.notEqual(quote(j.value).total,cost)
 const reopened=decode(serialize(j.value))
 change(reopened,{'second.height':1})
 assert.equal(reopened.parts[0].height,1)
 inputs.undo()
 assert.equal(quote(j.value).total,cost)
 inputs.redo()
 assert.equal(j.value.parts[0].finish,'Oak')
 assert.throws(()=>inputs.apply(p),/changed/)
})
test('blocked sibling, different values for one parameter and invalid range reject the entire transaction',()=>{
 const {j,inputs}=fixture(),snapshot=structuredClone(j.value)
 const commit=(v:Changes)=>inputs.apply(inputs.propose(v))
 assert.throws(()=>commit({'first.width':.8,'first.mass':32}),/overlaps/)
 assert.throws(()=>commit({'first.width':.48,'second.width':.5}),/Conflicting/)
 assert.throws(()=>commit({'second.height':3}),/Check/)
 assert.deepEqual(j.value,snapshot)
 assert.equal(j.revision,0)
 assert.equal(inputs.list('Recent').length,0)
 commit({'first.width':.45,'second.width':.45})
 assert.equal(j.value.parts[1].width,.45)
})
test('position, existing status and physics stay local, unlink preserves settings and is reversible',()=>{
 const {j,inputs}=fixture()
 inputs.apply(inputs.propose({'first.mass':22,'first.x':2,'first.existing':true,'second.pushForce':8}))
 const [a,b]=j.value.parts
 assert.equal(b.mass,7)
 assert.equal(b.x,5.3)
 assert.equal(b.existing,false)
 assert.notEqual(a.pushForce,8)
 j.change(d=>unlink(d,'second'))
 assert.ok(j.value.parts.every(p=>!p.link))
 j.change(d=>change(d,{'second.height':1}))
 assert.equal(j.value.parts[0].height,.88)
 inputs.undo();inputs.undo()
 assert.equal(j.value.parts[0].link,j.value.parts[1].link)
 assert.equal(j.value.parts[0].mass,22)
})
test('unlink one of three, retain the other pair, exclude room links from saved presets',()=>{
 const {j}=fixture()
 j.change(d=>addCopy(d,duplicate(d,d.parts[0],true),'first'))
 j.change(d=>unlink(d,'first'))
 assert.ok(!j.value.parts[0].link&&j.value.parts[1].link)
 assert.equal(j.value.parts[1].link,j.value.parts[2].link)
 const shelf=new Shelf({getItem:()=>null,setItem(){}})
 shelf.save(j.value.parts[1])
 assert.equal(restore(shelf.items[0],3,2).link,undefined)
 for(const bad of [{height:1},{link:'x'},{link:undefined},{kind:'Planter'}]){
  const copy=structuredClone(j.value)
  Object.assign(copy.parts[1],bad)
  assert.throws(()=>decode(JSON.stringify(copy)),/linked/)
 }
})
test('registry rejects incompatible units, permissions and types on linked parameters',()=>{
 const f={id:'x',label:'Size',unit:'m',type:'number' as const,target:'part',path:['Test'],link:'shared'}
 for(const invalid of [{sensitive:true},{readonly:true},{unit:'mm'},{type:'choice' as const}]){
  assert.throws(()=>linkedEdits([f,{...f,id:'y',...invalid}],{x:1}),/Incompatible/)
 }
})
