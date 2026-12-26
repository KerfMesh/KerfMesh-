import test from 'node:test'
import assert from 'node:assert/strict'
import {Checkpoint,RecoveryStore} from '../src/sdk/recovery'
import {FrameTimes} from '../src/sdk/performance-window'
import {Inputs,Catalog,type Provider} from '../src/sdk/studio'
import {readProject} from '../src/sdk/addin-project'
import {sample,serialize,decode,items,make} from '../src/addins/interior/design'
import meta from '../src/addins/interior/manifest'
import {Shelf} from '../src/addins/interior/shelf'

class Memory implements Storage {
 data=new Map<string,string>()
 fail=false
 get length(){return this.data.size}
 key(n:number){return [...this.data.keys()][n]??null}
 getItem(k:string){return this.data.get(k)??null}
 setItem(k:string,v:string){if(this.fail)throw Error('Quota');this.data.set(k,v)}
 removeItem(k:string){this.data.delete(k)}
 clear(){this.data.clear()}
}
test('recovery is opt-in and keeps different instances of the same document separate',async()=>{
 const disk=new RecoveryStore(new Memory())
 const d=sample(),first=new Checkpoint(disk,meta,()=>true),second=new Checkpoint(disk,meta,()=>true)
 for(const slot of [first,second])slot.bind(d.id,()=>serialize(d))
 first.changed()
 assert.equal(disk.list().length,0)
 first.start();second.start()
 d.budget=120
 first.changed()
 assert.equal(disk.list().length,2)
 const recovered=async(slot:Checkpoint)=>{
  const row=disk.list().find(i=>slot.owns(i.key))!
  const project=await readProject(disk.file(row,meta),[meta],()=>'Enabled',new AbortController().signal)
  return decode(project.text)
 }
 assert.equal((await recovered(first)).budget,120)
 assert.equal((await recovered(second)).budget,150000)
 first.bind(sample().id,()=>serialize(sample()))
 assert.equal(first.active,false)
 assert.equal(disk.list().length,2)
})
test('quota errors pause recovery without destroying the last good copy; disabled add-in access denied',async()=>{
 const storage=new Memory(),disk=new RecoveryStore(storage)
 const d=sample(),slot=new Checkpoint(disk,meta,()=>true)
 slot.bind(d.id,()=>serialize(d));slot.start()
 d.budget=0;storage.fail=true;slot.changed()
 assert.ok(!slot.active&&slot.error)
 const row=disk.list()[0]
 assert.equal(decode(await disk.file(row,meta).text()).budget,150000)
 assert.throws(()=>disk.file(row,{...meta,grants:[]}))
 await assert.rejects(readProject(disk.file(row,meta),[meta],()=>'Disabled',new AbortController().signal))
 assert.throws(()=>disk.remove({...row,at:0}))
 disk.remove(row)
 assert.equal(disk.list().length,0)
})
test('recovery rejects malformed, mismatched and oversized snapshots and enforces eight slots',()=>{
 const storage=new Memory(),disk=new RecoveryStore(storage),d=sample()
 storage.setItem('km.recovery.v1.corrupt','broken')
 assert.throws(()=>disk.write(meta,'wrong',serialize(d)))
 assert.throws(()=>disk.write(meta,d.id,'x'.repeat(200001)))
 for(let i=0;i<8;i++)disk.write(meta,d.id,serialize(d))
 assert.equal(disk.list().length,8)
 assert.throws(()=>disk.write(meta,d.id,serialize(d)),/Limit 8/)
 const slot=disk.list()[0].key
 assert.equal(disk.write(meta,d.id,serialize(d),slot),slot)
})
test('provider lookup checks cancellation, permission, registration, identity and file grant',async()=>{
 let live=true
 const c=new Catalog('hybrid',()=>live,undefined,'test',()=>true,()=>false)
 const p:Provider={id:'Fixture',items,preview(){},cancel(){},resolve:async()=>items[0],transfer:async()=>{throw Error('denied')}}
 const remove=c.register(p)
 const ac=new AbortController()
 const run=()=>c.resolve(p.id,items[0].id,ac.signal)
 assert.equal((await run())?.version,items[0].version)
 assert.equal(c.transferable().length,0)
 await assert.rejects(c.resolve(p.id,'nonmatching',ac.signal))
 const denied=run();live=false
 await assert.rejects(denied);live=true
 const stale=run();remove()
 await assert.rejects(stale)
 c.register(p)
 const pending=run();ac.abort()
 await assert.rejects(pending,{name:'AbortError'})
})
test('preset import previews and merges, rejects changed storage and conflicting IDs without overwriting',()=>{
 const a=new Shelf(new Memory()),disk=new Memory(),b=new Shelf(disk)
 a.save(make('Chair',2,2,'room-chair'))
 const text=a.backup()
 assert.doesNotMatch(text,/room-chair|prices|observations/)
 const staged=b.review(text)
 assert.equal(staged.count,1)
 assert.equal(b.items.length,0)
 b.save(make('Sofa',3,2))
 assert.throws(()=>staged.apply(),/changed/)
 b.review(text).apply()
 assert.equal(b.items.length,2)
 assert.equal(b.review(text).count,0)
 const altered=JSON.parse(text)
 altered.items[0].recipe.mass=17
 const before=b.backup()
 assert.throws(()=>b.review(JSON.stringify(altered)),/Conflicting/)
 assert.throws(()=>b.review(' '.repeat(55001)))
 assert.equal(b.backup(),before)
})
test('clearing history keeps pins and discarding one linked proposal leaves unrelated changes',()=>{
 const disk=new Memory(),data:Record<string,number>={a:1,b:1,c:3}
 const makeRegistry=()=>new Inputs('demo',{document:'test',revision:()=>1,read:id=>data[id],
 fields:()=>['a','b','c'].map(id=>({id,label:id,type:'number',target:id,path:['App','Test'],unit:'m',link:id==='c'?undefined:'width'})),
 commit:v=>Object.assign(data,v),locate(){},undo(){},redo(){}},()=>true,disk)
 const r=makeRegistry()
 const p=r.propose({a:4,c:8})
 assert.equal(r.preview(p).length,3)
 const remaining=r.discard(p,'b')!
 assert.equal(r.discard(remaining,'c'),undefined)
 r.apply(remaining)
 assert.deepEqual(data,{a:1,b:1,c:8})
 r.pin('c');r.history(false)
 assert.deepEqual(makeRegistry().list('Pinned').map(f=>f.id),['c'])
 assert.deepEqual(makeRegistry().list('Recent'),[])
})
test('frame timings exclude invalid samples, retain only 120 values and reset',()=>{
 const frames=new FrameTimes()
 for(let i=1;i<=125;i++)frames.record(i)
 for(const invalid of [-1,Infinity,NaN])frames.record(invalid)
 assert.deepEqual(frames.summary(),{count:120,median:65,p95:119})
 frames.reset();assert.equal(frames.summary().count,0)
})

test('old recovery selections cannot open or erase a replacement within the same clock tick',()=>{
 const data=new Memory(),disk=new RecoveryStore(data),d=sample()
 const key=disk.write(meta,d.id,serialize(d))
 const legacy=JSON.parse(data.getItem(key)!)
 delete legacy.generation
 data.setItem(key,JSON.stringify(legacy))
 const old=disk.list()[0]
 assert.ok(disk.file(old,meta))
 d.budget++
 disk.write(meta,d.id,serialize(d),key)
 const current=disk.list()[0]
 assert.throws(()=>disk.remove({...old,at:current.at}),/changed/)
 assert.throws(()=>disk.file({...old,at:current.at},meta),/changed/)
 assert.ok(disk.file(current,meta))
 disk.write(meta,d.id,serialize(d),key)
 const next=disk.list()[0]
 assert.throws(()=>disk.remove({...current,at:next.at}),/changed/)
 assert.equal(disk.list().length,1)
})

test('retry resumes the same slot at the eight-copy limit and preserves the last good copy',async()=>{
 const storage=new Memory(),disk=new RecoveryStore(storage),d=sample()
 const checkpoint=new Checkpoint(disk,meta,()=>true)
 checkpoint.bind(d.id,()=>serialize(d))
 checkpoint.start()
 const first=disk.list()[0]
 for(let i=0;i<7;i++)disk.write(meta,d.id,serialize(d))
 storage.fail=true;d.budget=50;checkpoint.changed()
 assert.equal(checkpoint.paused,true)
 assert.equal(checkpoint.owns(first.key),true)
 storage.fail=false;d.budget=70;checkpoint.changed()
 assert.equal(decode(await disk.file(first,meta).text()).budget,150000)
 checkpoint.start()
 assert.ok(checkpoint.active)
 assert.equal(disk.list().length,8)
 const newest=disk.list().find(x=>x.key===first.key)!
 assert.equal(decode(await disk.file(newest,meta).text()).budget,70)
})
test('a concurrent write blocks automatic recovery and retry without clobbering another tab',async()=>{
 const disk=new RecoveryStore(new Memory()),d=sample()
 const checkpoint=new Checkpoint(disk,meta,()=>true)
 checkpoint.bind(d.id,()=>serialize(d));checkpoint.start()
 const {key}=disk.list()[0]
 disk.write(meta,d.id,serialize({...d,budget:123}),key)
 checkpoint.changed()
 assert.ok(checkpoint.paused)
 assert.throws(()=>checkpoint.start(),/changed/)
 assert.equal(decode(await disk.file(disk.list()[0],meta).text()).budget,123)
 checkpoint.stop();checkpoint.start()
 assert.equal(disk.list().length,2)
})

test('download a current project during a quota failure without touching the last good copy',async()=>{
 const storage=new Memory(),disk=new RecoveryStore(storage),d=sample()
 let live=true
 const point=new Checkpoint(disk,meta,()=>live)
 point.bind(d.id,()=>serialize(d));point.start()
 const last=disk.list()[0]
 storage.fail=true;d.budget=8000;point.changed()
 assert.ok(point.paused)
 const file=point.exportCurrent()
 assert.equal(file.name,'Current.kmi')
 assert.equal(decode(await file.text()).budget,8000)
 assert.equal(decode(await disk.file(last,meta).text()).budget,150000)
 assert.deepEqual(disk.list(),[last])
 live=false
 assert.throws(()=>point.exportCurrent())
 const raw=JSON.parse(storage.data.get(last.key)!)
 storage.data.set(last.key,JSON.stringify({...raw,text:JSON.stringify({application:meta.id,id:'other',version:3})}))
 assert.throws(()=>disk.file(last,meta),/snapshot/)
})

test('opening a different Interior project rebinds recovery before the next edit',async()=>{
 const disk=new RecoveryStore(new Memory()),point=new Checkpoint(disk,meta,()=>true)
 let doc=sample()
 const original=doc.id
 const bind=()=>point.bind(doc.id,()=>serialize(doc))
 bind();point.start()
 const previous=disk.list()[0]
 doc=decode(serialize(sample()))
 assert.throws(()=>point.exportCurrent(),/snapshot/)
 bind()
 doc.parts=[]
 Object.assign(doc.room,{shape:'Offset column',cutX:1.15,cutZ:.9})
 point.changed()
 assert.ok(!point.active)
 const reopened=decode(await point.exportCurrent().text())
 assert.notEqual(reopened.id,original)
 assert.deepEqual(reopened,doc)
 assert.deepEqual(disk.list(),[previous])
 assert.equal(decode(await disk.file(previous,meta).text()).id,original)
})

test('unchanged autosaves skip writes but still detect a changed or missing target',()=>{
 const storage=new Memory(),disk=new RecoveryStore(storage),d=sample()
 const c=new Checkpoint(disk,meta,()=>true)
 c.bind(d.id,()=>serialize(d));c.start()
 const original=disk.list()[0]
 storage.fail=true
 for(let i=0;i<100;i++)c.changed()
 assert.equal(c.active,true)
 assert.deepEqual(disk.list(),[original])
 storage.fail=false
 disk.write(meta,d.id,serialize(d),original.key)
 c.changed()
 assert.ok(c.paused)
 c.stop();c.start()
 const own=disk.list().find(x=>c.owns(x.key))!
 disk.remove(own);c.changed()
 assert.ok(c.paused)
 assert.equal(disk.list().length,1)
})
