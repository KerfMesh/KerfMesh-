import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Catalog,type Provider} from '../src/sdk/studio'
import {items,sample,make,emptyRoom,serialize,decode,validate,takeoff,quote,fits,change,fields,type Kind} from '../src/addins/interior/design'
import {additional} from '../src/addins/interior/collection/size'
import {catalogPage,collection,product} from '../src/addins/interior/stock'
import {compose} from '../src/addins/interior/scene'
import {configure} from '../src/addins/interior/configure'
import {pushStudy} from '../src/addins/interior/push'
import {home} from '../src/addins/interior/view'
import {raster} from '../src/addins/interior/render.worker'
import {frameStore} from '../src/addins/interior/frame-store'
import {Shelf,restore,savedComponents} from '../src/addins/interior/shelf'

const extra=await collection()
const signal=new AbortController().signal
const provider:Provider={id:'KerfMesh Atelier',items,discoverPage:catalogPage,preview(){},cancel(){}}
test('catalog serves six starters, 30 classics and 480 new configurations in three bounded pages',async()=>{
 const c=new Catalog('hybrid',()=>true)
 c.register(provider)
 assert.equal(c.search().length,6)
 await c.refresh(signal)
 const rows=c.search()
 assert.equal(rows.length,516)
 assert.equal(extra.length,additional)
 assert.equal(new Set(rows.map(x=>x.item.id)).size,516)
 assert.equal(c.search('twin basin drawers','Bathroom',{material:'Walnut'}).length,2)
 assert.equal(c.search('globe lamp').length,5)
 assert.equal(c.search('almirah')[0].item.id,'Wardrobe')
 assert.equal((await c.resolve(provider.id,rows[515].item.id,signal)),rows[515].item)
 c.placed(provider.id,rows[515].item.id)
 assert.ok(c.recent[0].endsWith(rows[515].item.id))
 assert.equal(product('random · row'),undefined)
})
test('a bad, oversized, duplicate or cancelled page cannot replace a snapshot',async()=>{
 const c=new Catalog('hybrid',()=>true)
 const p={...provider}
 c.register(p)
 await c.refresh(signal)
 const last=c.search().at(-1)!.item
 const check=async(fn:Provider['discoverPage'])=>{
  p.discoverPage=fn
  await assert.rejects(c.refresh(signal))
  assert.ok(c.has(p,last))
 }
 await check(async()=>({items:items.slice(0,1),more:true}))
 await check(async()=>({items:extra.slice(0,257),more:false}))
 await check(async()=>({items:[],more:true}))
 await check(async n=>({items:[items[n]],more:true}))
 const ctl=new AbortController()
 p.discoverPage=async n=>{if(n===1)ctl.abort();return {items:[items[n]],more:true}}
 await assert.rejects(c.refresh(ctl.signal))
 assert.ok(c.has(p,last))
})
test('each new placement edits, rotates, collides, costs, pushes, saves and restores within its declared limits',()=>{
 const issues:string[]=[]
 for(const {id} of extra.slice(30)){
  try{
   const d=sample();emptyRoom(d)
   const p=make(id as Kind,2.8,2.2)
   d.parts=[p];validate(d)
   assert.equal(configure(p,()=>{}).fields().length,5)
   assert.equal(pushStudy(d,p.id,'Left',1).study.massKg,p.mass)
   const base=quote(d)
   assert.ok(base.allocation.get(p.id)!>0)
   assert.ok(takeoff(d).some(x=>x.sku===p.finish&&x.quantity>0))
   assert.ok(!fits(d,{...p,id:'overlap'}))
   const sizes=fields(d).filter(f=>f.target===p.id&&/\.(width|height|depth)$/.test(f.id))
   const orig={...p}
   for(const key of ['min','max'] as const){
    change(d,Object.fromEntries(sizes.map(f=>[f.id,f[key]!])))
    validate(d)
    assert.notEqual(quote(d).total,base.total)
   }
   Object.assign(p,orig,{rotation:90})
   const restored=decode(serialize(d))
   assert.equal(restored.parts[0].kind,id)
   assert.equal(quote(restored).total,base.total)
   assert.ok(compose(restored).filter(o=>o.owner===1).every(o=>Math.abs(o.ry+Math.PI/2)<1e-7))
   let text=''
   const shelf=new Shelf({getItem:()=>text||null,setItem:(_,data)=>{text=data}})
   shelf.save(p);shelf.refresh()
   assert.equal(restore(shelf.items[0],0,0).kind,id)
   p.existing=true
   assert.ok(!quote(d).allocation.has(p.id))
  }catch(e){issues.push(id+' '+(e as Error).message)}
 }
 assert.equal(issues.length,0,issues.slice(0,10).join('\n'))
})
test('geometry is distinct independent of size, finish and drawing order, and occupies the declared envelope',()=>{
 const seen=new Map<string,string>()
 const issues:string[]=[]
 for(const {id} of extra){
  const p=make(id as Kind,0,0)
  const geometry:string[]=[]
  let low=1,high=0
  product(id)!.build(p,(x,y,z,w,h,d,_,form)=>{
   const a=x/p.width,b=y/p.height,c=z/p.depth,u=w/p.width,v=h/p.height,t=d/p.depth
   if(!(u>0&&v>0&&t>0&&Math.abs(a)+u/2<=.500001&&Math.abs(c)+t/2<=.500001))issues.push(id+' outside footprint')
   low=Math.min(low,b-v/2);high=Math.max(high,b+v/2)
   geometry.push(form+[a,b,c,u,v,t].map(n=>Math.round(n*100000)).join(','))
  })
  if(Math.abs(low)>1e-6||Math.abs(high-1)>1e-6)issues.push(id+' height '+low+' to '+high)
  const signature=geometry.sort().join(';')
  if(seen.has(signature))issues.push(id+' duplicates '+seen.get(signature))
  seen.set(signature,id)
 }
 assert.equal(issues.length,0,issues.slice(0,18).join('\n'))
})
test('all 510 on-demand previews render with distinct pixels and selectable surfaces',()=>{
 const seen=new Map<string,string>(),issues:string[]=[]
 const d=sample();emptyRoom(d)
 for(const {id} of extra){
  const p=make(id as Kind,0,0)
  p.x=p.width/2;p.z=p.depth/2;d.parts=[p]
  const shapes=compose(d).filter(o=>o.owner===1)
  const tile=raster({thumbnail:true,room:p,camera:{...home('Tile'),angle:.47},width:160,height:104,night:false,fast:false,revision:-1,shapes})
  const hash=createHash('sha256').update(tile.pixels).digest('hex')
  if(seen.has(hash))issues.push(id+' same as '+seen.get(hash))
  seen.set(hash,id)
  if(tile.ids.filter(n=>n===1).length<200)issues.push(id+' too small')
 }
 assert.equal(issues.length,0,issues.slice(0,16).join('\n'))
})
test('camera-only update reuses geometry across thumbnails and rejects missing scene state',()=>{
 const d=sample(),restore=frameStore()
 const frame={room:d.room,camera:home(),width:90,height:72,night:false,fast:true,revision:0}
 assert.throws(()=>restore(frame))
 const first=compose(d)
 restore({...frame,shapes:first})
 restore({...frame,thumbnail:true,shapes:[]})
 const moved={...frame,camera:{...frame.camera,angle:.64}}
 assert.deepEqual(raster(restore(moved)),raster({...moved,shapes:first}))
 const next=compose(d,undefined,true)
 restore({...frame,shapes:next})
 assert.equal(restore(frame).shapes,next)
})

import {catalogWindow,pageSize} from '../src/workspace/catalog-page'
test('one screen of results survives changing filters and deletion of the last favorite',()=>{
 const rows=[...items,...extra]
 const pages=Array.from({length:43},(_,i)=>catalogWindow(rows,(i+1)*pageSize))
 assert.ok(pages.every(page=>page.length===12))
 assert.deepEqual(pages.flat(),rows)
 assert.deepEqual(catalogWindow([],12),[])
 assert.deepEqual(catalogWindow(items,144),items)
 assert.deepEqual(catalogWindow(rows.slice(0,13),24),rows.slice(12,13))
})

test('saved components keep the same recipe across thumbnails, preview, configuration and drag',async()=>{
 let text=''
 const shelf=new Shelf({getItem:()=>text||null,setItem:(_,data)=>{text=data}})
 const p=make('Globe floor lamp · shelf stand',0,0)
 shelf.save(p)
 const id=shelf.items[0].id
 const inserted:string[]=[],dragged:(string|undefined)[]=[]
 let active=false
 const local=savedComponents(shelf,'Local',{
  room:()=>sample().room,thumbnail:kind=>kind,insert:i=>inserted.push(i.kind),cancel(){},incoming:()=>active,
  drag:(_d,_phase,_x,_y,custom)=>dragged.push(custom?.kind)})
 const item=(await local.resolve!(id,signal))!
 assert.equal(local.thumbnail!(item),p.kind)
 local.preview(item)
 const config=await local.configure!(item)
 config.commit({})
 assert.deepEqual(inserted,[p.kind,p.kind])
 local.drag!(item,'move',8,10)
 active=true
 local.drag!(item,'drop',8,10)
 active=false
 local.drag!(item,'cancel',0,0)
 assert.deepEqual(dragged,[p.kind,undefined,undefined])
 local.remove!(item)
 assert.equal(local.items.length,0)
})
