import test from 'node:test'
import assert from 'node:assert/strict'
import {Catalog,type Provider} from '../src/sdk/studio'
import {Journal} from '../src/sdk/space'
import {collection,product} from '../src/addins/interior/stock'
import {change,make,items,sample,emptyRoom,decode,serialize,validate,takeoff,quote,fields,fits,type Kind} from '../src/addins/interior/design'
import {compose} from '../src/addins/interior/scene'
import {home} from '../src/addins/interior/view'
import {raster} from '../src/addins/interior/render.worker'
import {pushStudy} from '../src/addins/interior/push'
import {configure} from '../src/addins/interior/configure'
import {compareSchemes} from '../src/addins/interior/schemes'
import {Shelf,restore} from '../src/addins/interior/shelf'
import {csv,inventory} from '../src/addins/interior/quote'
import {addCopy,duplicate} from '../src/addins/interior/layout'
import {correctKind} from '../src/addins/interior/align'
import {readScan,encodeScan} from '../src/addins/interior/scan-file'

const extra=await collection()
function room(kind:Kind){
 const d=sample()
 emptyRoom(d)
 d.parts=[make(kind,2.8,2.2)]
 return d
}

test('discovery extends six shortcuts to 36 unique components and supports room and alias filtering',async()=>{
 const c=new Catalog('hybrid',()=>true)
 const provider:Provider={id:'Atelier',items,discover:async()=>[...items,...await collection()],preview(){},cancel(){}}
 c.register(provider)
 assert.equal(c.search().length,6)
 await c.refresh(new AbortController().signal)
 assert.equal(new Set(c.search().map(i=>i.item.id)).size,36)
 assert.equal(c.search('','Kitchen').length,6)
 assert.equal(c.search('almirah','Bedroom')[0].item.id,'Wardrobe')
 assert.equal(c.search('study table')[0].item.id,'Writing desk')
 assert.equal(c.search('TV stand')[0].item.id,'TV unit')
 assert.equal(c.search('','Entryway').length,2)
 assert.equal(c.search('','Office').length,4)
 assert.equal(c.search('','Living room').length,6)
 assert.equal(c.search('','Dining').length,6)
 assert.equal(c.search('','Bedroom').length,6)
 assert.equal(c.search('','Bedroom',{material:'Oak'}).length,3)
 assert.ok(!product('__proto__'))
})

for(const {id} of extra)test(id+' renders in bounds, resizes, rotates, prices, reopens and supports physics',()=>{
 const d=room(id as Kind),p=d.parts[0]
 validate(d)
 assert.equal(configure(p,()=>{}).fields().length,5)
 const base=quote(d)
 assert.ok(base.allocation.get(p.id)!>0)
 assert.ok(takeoff(d).some(x=>x.part===p.id&&x.sku===p.finish))
 assert.equal(pushStudy(d,p.id,'Left',1).study.massKg,p.mass)
 const changes=fields(d).filter(f=>f.target===p.id&&/\.(width|height|depth)$/.test(f.id))
 const settings=structuredClone(p)
 for(const key of ['min','max'] as const){
  change(d,Object.fromEntries(changes.map(f=>[f.id,f[key]!])))
  validate(d)
  const shapes=compose(d).filter(o=>o.owner===1)
  assert.ok(shapes.length>=3)
  for(const o of shapes){
   assert.ok(o.w>0&&o.d>0&&o.h>0)
   assert.ok(Math.abs(o.x-p.x)+o.w/2<=p.width/2+1e-8,JSON.stringify(o))
   assert.ok(Math.abs(o.z-p.z)+o.d/2<=p.depth/2+1e-8,JSON.stringify(o))
   assert.ok(o.y-o.h/2>=-1e-8&&o.y+o.h/2<=p.height+1e-8,JSON.stringify(o))
  }
  assert.ok(shapes.some(o=>Math.abs(o.y-o.h/2)<1e-7))
  assert.ok(shapes.some(o=>Math.abs(o.y+o.h/2-p.height)<1e-7))
  assert.notEqual(quote(d).total,base.total)
 }
 Object.assign(p,settings,{rotation:90})
 validate(d)
 assert.ok(compose(d).filter(o=>o.owner===1).every(o=>Math.abs(o.ry+Math.PI/2)<1e-7))
 assert.equal(quote(d).total,base.total)
 assert.ok(!fits(d,{...p,id:'collider'}))
 const reopened=decode(serialize(d))
 assert.equal(inventory(reopened),inventory(d))
 assert.equal(quote(reopened).total,base.total)
 assert.ok(compareSchemes(d).options.every(o=>o.total!==null))
 p.existing=true
 assert.ok(!quote(d).allocation.has(p.id))
})

test('all thirty default thumbnails have unique, pickable pixels from the scene renderer',()=>{
 const prints=new Set<string>()
 for(const {id} of extra){
  const d=room(id as Kind),p=d.parts[0]
  p.x=p.width/2;p.z=p.depth/2
  const shapes=compose(d).filter(o=>o.owner===1)
  const tile=raster({thumbnail:true,room:p,camera:home('Tile'),width:160,height:104,night:false,fast:false,revision:0,shapes})
  assert.ok(tile.ids.filter(n=>n===1).length>500,id)
  prints.add(Buffer.from(tile.pixels).toString('base64'))
 }
 assert.equal(prints.size,30)
})

test('saved definitions restore without placement metadata, linked finishes undo together',()=>{
 let text=''
 const storage={getItem:()=>text||null,setItem:(_:string,s:string)=>{text=s}}
 const s=new Shelf(storage)
 for(const i of extra)s.save(make(i.id as Kind,1,2))
 const copy=new Shelf(storage)
 assert.equal(copy.items.length,30)
 for(const i of copy.items)assert.equal(restore(i,0,0).kind,i.recipe.kind)
 const d=room('Wardrobe'),p=d.parts[0]
 const j=new Journal(d,validate)
 j.change(v=>addCopy(v,duplicate(v,v.parts[0],true),p.id))
 j.change(v=>change(v,{[p.id+'.finish']:'Oak'}))
 assert.ok(j.value.parts.every(x=>x.finish==='Oak'))
 j.move(-1)
 assert.ok(j.value.parts.every(x=>x.finish==='Walnut'))
 j.move(-1)
 assert.equal(j.value.parts.length,1)
})

test('scan correction preserves measured dimensions and excludes existing units from purchases',()=>{
 const d=room('Shoe rack')
 const p=d.parts[0]
 for(const obj of [p,d.room])obj.observations=Object.fromEntries((['width','depth','height'] as const).map(k=>[k,
  {source:'Depth scan',quality:'approximate',uncertaintyM:null,referenceM:0,at:5000,metres:obj[k]}]))
 const draft={room:d.room,parts:[{...p,kind:'Object' as const,existing:true}],skipped:0}
 const next=correctKind(d,draft,p.id,'Shoe rack')
 const updated=readScan(d,encodeScan(d,next))
 assert.equal(updated.parts[0].kind,'Shoe rack')
 assert.deepEqual(updated.parts[0].observations,p.observations)
 assert.ok(!quote({...d,parts:updated.parts}).allocation.has(updated.parts[0].id))
 assert.throws(()=>correctKind(d,draft,p.id,'Wardrobe'))
 assert.throws(()=>correctKind(d,draft,p.id,'toString'))
})

test('drawer, wardrobe and appliance allowances distinguish estimated hardware and unpriced accessories',()=>{
 const drawers=room('Drawer base'),unit=room('Sink unit'),closet=room('Wardrobe')
 assert.equal(takeoff(drawers).find(x=>x.sku==='Slides')?.quantity,3)
 assert.equal(takeoff(closet).find(x=>x.sku==='Hinge')?.quantity,6)
 assert.match(csv(unit),/Excludes appliances/)
 const p=unit.parts[0]
 unit.prices.Sage=0
 const free=quote(unit).total!
 unit.prices.Sage=500
 assert.ok(quote(unit).total!>free)
 p.existing=true
 assert.doesNotMatch(csv(unit),/Excludes appliances/)
})
