import test from 'node:test'
import assert from 'node:assert/strict'
import {Catalog,type Provider} from '../src/sdk/studio'
import {Journal} from '../src/sdk/space'
import {sample,validate,decode,serialize,make,change,quote,items,type Item} from '../src/addins/interior/design'
import {configure} from '../src/addins/interior/configure'
import {linkMatches,matches,members,adopt,reviewPreset} from '../src/addins/interior/groups'
import {Shelf,restore} from '../src/addins/interior/shelf'
import {inventory,finishOptions} from '../src/addins/interior/quote'

function storage(){
 const data=new Map<string,string>()
 return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)}}
}
test('catalog combines exact material, supplier, source, category and document mode',()=>{
 const catalog=new Catalog('3d',()=>true)
 const p:Provider={id:'Parts',preview(){},cancel(){},items:items.map(i=>({...i,supplier:'Studio'}))}
 catalog.register(p)
 catalog.register({...p,id:'Other',items:p.items.map(i=>({...i,mode:'2d'}))})
 const selected=catalog.search('chair','Furniture',{material:'Walnut',supplier:'Studio',provider:'Parts'})
 assert.deepEqual(selected.map(i=>i.item.id),['Chair'])
 for(const facet of [{material:'Oak'},{supplier:'Stud'},{provider:'Other'}])
  assert.equal(catalog.search('chair','',facet).length,0)
})
test('configure in isolation, reject invalid dimensions and stale settings, supply a fresh preview',async()=>{
 const c=new Catalog('hybrid',()=>true)
 const placed:Item[]=[]
 const p:Provider={id:'Studio',preview(){},cancel(){},items,
  configure:async()=>configure(make('Sofa',0,0),x=>placed.push(x))}
 c.register(p)
 const setup=await c.configure(p,items[1])
 const rows=setup.view('All inputs')
 assert.equal(rows.length,5)
 assert.ok(rows.every(r=>r.field.scope==='tool'))
 const id=(label:string)=>rows.find(r=>r.field.label===label)!.field.id
 assert.throws(()=>setup.apply(setup.propose({[id('Width')]:2})),/Check Width/)
 const edit=setup.propose({[id('Width')]:1.21,[id('Finish')]:'Sage',[id('Mass')]:48})
 setup.preview(edit)
 assert.equal(placed.length,0)
 setup.apply(edit)
 assert.deepEqual([placed[0].width,placed[0].finish,placed[0].mass],[1.21,'Sage',48])
 assert.throws(()=>setup.apply(edit),/changed/)
 const next=await c.configure(p,items[1])
 assert.notEqual(next.schema().fields[0].target,placed[0].id)
 assert.equal(next.view('All inputs').find(r=>r.field.label==='Finish')!.value,'Linen')
})
test('catalog revocation during import and after staging prevents placement',async()=>{
 let granted=true
 const c=new Catalog('hybrid',()=>granted)
 const p:Provider={id:'Fixtures',items,preview(){},cancel(){},
  configure:async()=>configure(make('Table',0,0),()=>assert.fail('stale preview'))}
 const revoke=c.register(p)
 const pending=c.configure(p,items[0])
 granted=false
 await assert.rejects(pending,/changed/)
 granted=true
 const setup=await c.configure(p,items[0])
 const draft=setup.propose({[setup.schema().fields[0].id]:10})
 revoke()
 assert.throws(()=>setup.apply(draft),/Inactive/)
})
function scene(){
 const disk=storage(),shelf=new Shelf(disk)
 shelf.save(make('Chair',1,1))
 const d=sample()
 const saved=shelf.items[0]
 d.parts=[restore(saved,1,1),restore(saved,3,1),restore(saved,5.3,1)]
 d.parts[1].mass=12
 d.parts[1].rotation=90
 d.parts[1].existing=true
 linkMatches(d,d.parts[0].id)
 validate(d)
 return {disk,shelf,d,first:d.parts[0]}
}
test('link matching placed pieces, exclude other definitions and groups, undo in one step',()=>{
 const {d,first}=scene()
 const extra=make('Chair',3,3)
 const other={...extra,id:'extra',x:4}
 assert.ok(!matches(first,extra))
 d.parts.push(extra,other)
 const j=new Journal(d,validate)
 j.change(next=>linkMatches(next,extra.id))
 assert.equal(members(j.value,extra).length,1)
 assert.equal(members(j.value,j.value.parts[3]).length,2)
 assert.equal(members(j.value,first).length,3)
 assert.throws(()=>j.change(next=>linkMatches(next,first.id)),/independent/)
 j.move(-1)
 assert.equal(j.value.parts[3].link,undefined)
})
test('check latest preset without mutating the room, apply with undo, reopen without storage',()=>{
 const {disk,d,shelf,first}=scene()
 const before=quote(d).total
 const latest=shelf.revise({...first,finish:'Oak',height:1.2,mass:22})
 assert.equal(latest.version,'1.0.1')
 assert.equal(new Shelf(disk).items[0].recipe.mass,22)
 assert.throws(()=>new Shelf(disk).revise(first),/changed/)
 const expected=reviewPreset(d,first.id,latest)
 assert.notEqual(expected,before)
 assert.equal(first.finish,'Walnut')
 const j=new Journal(d,validate)
 j.change(next=>adopt(next,first.id,latest))
 assert.equal(quote(j.value).total,expected)
 assert.deepEqual(j.value.parts.map(i=>i.mass),[7,12,7])
 assert.equal(j.value.parts[1].rotation,90)
 assert.ok(j.value.parts.every(p=>p.finish==='Oak'&&p.height===1.2&&p.definition?.version==='1.0.1'))
 shelf.remove(latest.id)
 const reopened=decode(serialize(j.value))
 assert.equal(quote(reopened).total,expected)
 assert.throws(()=>adopt(reopened,first.id,latest),/newer/)
 j.move(-1)
 assert.equal(quote(j.value).total,before)
 j.move(1)
 assert.equal(quote(j.value).total,expected)
})
test('a blocked sibling or a malformed pin cannot partially update a group',()=>{
 const {d,shelf,first}=scene()
 const latest=shelf.revise({...first,width:.9})
 const j=new Journal(d,validate)
 assert.throws(()=>reviewPreset(d,first.id,latest),/overlaps/)
 assert.throws(()=>j.change(next=>adopt(next,first.id,latest)),/overlaps/)
 assert.equal(j.revision,0)
 for(const version of ['1.0.1','1.0.-1','2.0.0','1.0.000','1.0.1000000']){
  const altered=structuredClone(d)
  altered.parts[1].definition!.version=version
  assert.throws(()=>decode(serialize(altered)))
 }
})
test('compare linked finishes using real quote rounding, exclude existing purchases, export group and pin',()=>{
 const {d,first}=scene()
 Object.assign(d,{sheet:true,discount:4.25,tax:18,contingency:1.5})
 const q=quote(d)
 const review=finishOptions(d,first)
 assert.deepEqual([review.count,review.billable,review.options.length],[3,2,4])
 assert.equal(review.materials,q.allocation.get(first.id)!+q.allocation.get(d.parts[2].id)!)
 const oak=review.options.find(o=>o.finish==='Oak')!
 assert.equal(first.finish,'Walnut')
 change(d,{[first.id+'.finish']:'Oak'})
 assert.equal(oak.total,quote(d).total)
 assert.equal(oak.delta,oak.total!-q.total!)
 assert.equal(inventory(d).split('\r\n').filter(r=>r.endsWith('Set 1,Preset '+first.definition!.id+',1.0.0')).length,3)
})
test('denied input capability keeps browsing available and prevents configuration',async()=>{
 const c=new Catalog('hybrid',()=>true,undefined,'example',()=>false)
 const p:Provider={id:'View only',items,preview(){},cancel(){},
  configure:async()=>assert.fail('must not invoke the adapter')}
 c.register(p)
 assert.ok(c.search().length)
 await assert.rejects(c.configure(p,items[0]),/Unavailable/)
})
test('stale removal cannot erase a newer local preset',()=>{
 const {disk,shelf,first}=scene()
 const other=new Shelf(disk)
 const latest=shelf.revise({...first,height:1.17})
 assert.throws(()=>other.remove(latest.id,first.definition!.version),/changed/)
 assert.equal(new Shelf(disk).items[0].version,'1.0.1')
})
