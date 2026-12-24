import test from 'node:test'
import assert from 'node:assert/strict'
import {DocumentService} from '../src/sdk/documents'
import {sheetAdapter,billOfMaterials,projectPoint,type Sheet} from '../src/sdk/sheet'
import {Contributions} from '../src/sdk/extensions'
import {Placement} from '../src/sdk/placement'
import {Catalog} from '../src/sdk/studio'
import {providers} from '../src/addins/layout/catalog'
import {plate} from '../src/drawing/plate'
import {viewport,home} from '../src/drawing/view'
function blank():Sheet{return {...plate,width:6,height:4,radius:0,holes:[],items:[]}}
test('versioned sheet and Drawing fixture project with the same SI viewport',()=>{
 sheetAdapter.validate(plate)
 assert.deepEqual(projectPoint(viewport(home),plate.holes[0]),{x:-.06,y:-.03})
 assert.deepEqual(projectPoint({...viewport(home),projection:'axonometric'},{x:1,y:1}),{x:0,y:-1})
 assert.throws(()=>projectPoint({...viewport(home),scale:0},plate.holes[0]))
})
test('adapter registration, migration and explicit owner or view disposal',()=>{
 const service=new DocumentService()
 const registry=service.register({...sheetAdapter,version:2,migrate:value=>({...blank(),id:String(value)})})
 assert.throws(()=>service.register(sheetAdapter))
 const doc=registry.open(JSON.stringify({format:sheetAdapter.format,version:1,value:'older'}))
 assert.throws(()=>registry.unregister())
 const read=doc.attach(),writer=doc.attach(true)
 assert.equal(read.snapshot().value.id,'older')
 read.snapshot().value.width=-2
 assert.equal(writer.snapshot().value.width,6)
 assert.throws(()=>read.step(0,-1))
 read.release()
 assert.throws(()=>read.snapshot())
 assert.equal(doc.views,1)
 doc.close();registry.unregister()
 assert.throws(()=>writer.snapshot())
 assert.throws(()=>registry.create(blank()))
})
test('three independent catalog providers preview, configure, snap, cancel, transact and reopen offline',async()=>{
 const adapter=new DocumentService().register(sheetAdapter),doc=adapter.create(blank())
 const a=doc.attach(true),b=doc.attach(true),other=adapter.create(blank()).attach()
 const seen:number[]=[]
 b.subscribe(r=>seen.push(r))
 let allowed=true
 const t=new Placement(()=>allowed,item=>a.commit(a.snapshot().revision,[{kind:'place',item}]))
 const catalog=new Catalog('hybrid',()=>allowed)
 const sources=providers(t,()=>{})
 const releases=sources.map(p=>catalog.register(p))
 const drawing=new Catalog('2d',()=>true)
 sources.forEach(p=>drawing.register(p))
 assert.deepEqual(drawing.search().map(r=>r.item.id),['datum'])
 assert.equal(catalog.search('bolt','Mechanical',{material:'Steel'}).length,1)
 for(const {item,provider} of catalog.search()){
  catalog.preview(provider,item);t.cancel();assert.throws(()=>t.confirm())
  for(let i=0;i<2;i++){
   const inputs=await catalog.configure(provider,item)
   inputs.apply(inputs.propose({size:300}))
   t.move({x:.124,y:i},.01,90);assert.equal(t.preview!.x,.12)
   t.confirm()
  }
 }
 assert.equal(new Set(b.snapshot().value.items.map(i=>i.id)).size,6)
 assert.deepEqual(seen,[1,2,3,4,5,6]);assert.equal(other.snapshot().value.items.length,0)
 const id=b.snapshot().value.items[0].id
 assert.throws(()=>b.commit(5,[{kind:'remove',id}]))
 assert.throws(()=>b.commit(6,[{kind:'remove',id},{kind:'remove',id}]))
 assert.equal(b.snapshot().revision,6)
 a.step(6,-1);assert.equal(b.snapshot().value.items.length,5);b.step(7,1)
 for(const release of releases)release()
 assert.deepEqual(catalog.search(),[])
 const reopened=adapter.open(doc.serialize()).attach()
 assert.deepEqual(billOfMaterials(reopened.snapshot().value).map(v=>v.count),[2,2,2])
 allowed=false;assert.throws(()=>catalog.register(sources[0]))
 assert.throws(()=>t.begin('p',sources[0].items[0],.3))
})
test('independent tool scopes, panel unmount, revoked grants and disposal',()=>{
 let allowed=true,n=0
 const first=new Contributions(()=>allowed,()=>{}),second=new Contributions(()=>true,()=>{})
 first.tool({id:'a',label:'First',run:()=>n++})
 second.tool({id:'a',label:'Second',run:()=>n--})
 first.run('a');assert.equal(n,1)
 const root={replaceChildren(){}}
 const stop=first.panel({id:'a',label:'Table',mount:()=>()=>{n++}})
 const off=first.mount('a',{shadowRoot:root} as unknown as HTMLElement)
 stop();off();assert.equal(n,2)
 allowed=false;assert.throws(()=>first.run('a'))
 first.dispose();allowed=true;assert.throws(()=>first.list())
 second.run('a');assert.equal(n,1)
})
test('permission checks, measured units, group metadata and local usage migration',async()=>{
 const {Inputs}=await import('../src/sdk/studio')
 let saved=JSON.stringify({uses:[['size',{count:4,pin:true,time:3,private:'redacted'}]]})
 let allowed=true
 const storage={getItem:()=>saved,setItem:(_:string,v:string)=>{saved=v}}
 const tool=new Placement(()=>allowed,()=>{})
 const provider=providers(tool,()=>{})[0]
 const binding=await provider.configure!(provider.items[0])
 const inputs=new Inputs('test',binding,()=>allowed,storage)
 assert.equal(inputs.usage('size').count,4)
 assert.throws(()=>inputs.proposeMeasured([{id:'size',unit:'m',value:10}]))
 const valid=inputs.proposeMeasured([{id:'size',unit:'mm',value:10}])
 inputs.apply(valid)
 inputs.pin('size')
 assert.equal(saved.includes('redacted'),false)
 assert.equal(JSON.parse(saved).version,1)
 allowed=false;assert.throws(()=>inputs.describe())
 assert.throws(()=>inputs.apply(valid))
})
test('SVG export uses physical page units, escapes labels and includes callouts',async()=>{
 const {layoutSVG}=await import('../src/addins/layout/drawing')
 const sheet=blank()
 const tool=new Placement(()=>true,p=>sheet.items.push(p))
 const p=providers(tool,()=>{})[0]
 tool.begin(p.id,{...p.items[0],name:'<script>example'},.1)
 tool.confirm()
 const svg=layoutSVG(sheet)
 assert.ok(svg.includes('420mm')&&svg.includes('100 mm')&&!svg.includes('<script>'))
})
