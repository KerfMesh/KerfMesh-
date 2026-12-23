import test from 'node:test'
import assert from 'node:assert/strict'
import {Inputs,Catalog,type Changes,type Binding,type Provider} from '../src/sdk/studio'
import {Shelf,restore} from '../src/addins/interior/shelf'
import {sample,decode,quote,validate} from '../src/addins/interior/design'
import {Journal} from '../src/sdk/space'

function memory(){
 const values=new Map<string,string>()
 return {getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v),values}
}
test('isolated proposals, dry run, metadata only export, exclusion and dependency validation',()=>{
 let revision=1,reads=0
 const data:Changes={width:3,depth:2,locked:10,private:129823}
 const binding:Binding={document:'same',revision:()=>revision,fields:()=>{
  reads++
  return Object.keys(data).map(id=>({id,label:id,target:'a',path:['Part'],unit:'m',type:'number',min:1,
    dependencies:['private'],sensitive:id==='private',readonly:id==='locked',trackable:id!=='depth'}))
 },validate:changes=>{if(Number(changes.depth??2)>Number(changes.width??3))throw Error('depth too large')},
 read:id=>data[id],commit:changes=>{Object.assign(data,changes);revision++},undo(){},redo(){},locate(){}}
 const a=new Inputs('app',binding,()=>true),b=new Inputs('app',binding,()=>true)
 assert.equal(a.view('All inputs').length,3)
 assert.equal(reads,1)
 const desc=a.describe()
 assert.ok(!JSON.stringify(desc).includes('private')&&!JSON.stringify(desc).includes('129823'))
 assert.deepEqual(Object.keys(desc.proposalSchema.properties.changes.properties),['width','depth'])
 const p=a.propose({depth:4,width:6})
 assert.throws(()=>b.apply(p),/changed/)
 assert.deepEqual(a.preview(p).map(x=>[x.from,x.to]),[[2,4],[3,6]])
 assert.equal(data.width,3)
 assert.throws(()=>a.apply(a.propose({width:1})),/too large/)
 assert.equal(a.list('Recent').length,0)
 a.apply(p)
 assert.equal(revision,2)
 assert.deepEqual(a.list('Recent').map(f=>f.id),['width'])
})
test('shelf persists settings without scene identities, unlinks placed copies, preserves budget and undo',()=>{
 const storage=memory(),shelf=new Shelf(storage)
 const d=sample(),p=d.parts[0]
 p.mass=70;p.load=6;p.finish='Oak';p.width=1.43;p.existing=true
 shelf.save(p);shelf.save(p)
 assert.equal(shelf.items.length,1)
 const raw=JSON.stringify([...storage.values])
 for(const token of ['sideboard','existing','observations','uncertainty','prices'])assert.ok(!raw.includes(token))
 const again=new Shelf(storage),a=restore(again.items[0],1,2),b=restore(again.items[0],4,2)
 d.parts=[]
 const j=new Journal(d,validate)
 j.change(next=>next.parts.push(a,b))
 assert.notEqual(a.id,b.id)
 assert.deepEqual([a.width,a.mass,a.load,a.finish,a.existing],[1.43,70,6,'Oak',false])
 const cost=quote(j.value).total
 again.remove(again.items[0].id)
 assert.equal(new Shelf(storage).items.length,0)
 assert.equal(quote(decode(JSON.stringify(j.value))).total,cost)
 j.move(-1);assert.equal(j.value.parts.length,0)
 j.move(1);assert.equal(j.value.parts.length,2)
 assert.throws(()=>restore({...shelf.items[0],recipe:{...shelf.items[0].recipe,kind:'Object'}},1,1))
})
test('multiple providers, supplier search, version filtering, recents, unregister and permission revocation',()=>{
 const storage=memory()
 let live=true
 const make=(ns:string)=>new Catalog('hybrid',()=>live,storage,ns)
 const cat=make('one')
 const provider:Provider={id:'fixture',preview(){},cancel(){},items:['bolt','door','symbol'].map(id=>({
   id,version:'1.1.2',mode:id==='symbol'?'2d':'3d',name:id,description:'fixture',tags:[],category:'parts',
   supplier:'local',materials:['brass'],symbol:'+'}))}
 cat.register(provider)
 for(const q of ['brass','LOCAL','1.1.2'])assert.equal(cat.search(q).length,3)
 const entry=cat.search()[0]
 cat.placed('fixture','bolt')
 assert.deepEqual(make('one').recent,['fixture/bolt'])
 assert.deepEqual(make('two').recent,[])
 live=false
 assert.throws(()=>cat.preview(provider,entry.item))
 assert.equal(cat.search().length,0)
})
