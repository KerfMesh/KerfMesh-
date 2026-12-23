import test from 'node:test'
import assert from 'node:assert/strict'
import { Inputs,Catalog,compatibility,type Manifest,type Binding,type Provider,type Changes } from '../src/sdk/studio'
import { ApplicationWorkspace } from '../src/platform/workspace'
import { ApplicationRegistry } from '../src/platform'

test('input history is scoped and bounded to metadata, with revision and atomic validation',()=>{
  const data=new Map<string,string>()
  const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)}}
  let rev=0,live=true
  const values:Changes={gravity:9,density:400}
  const source:Binding={document:'doc',revision:()=>rev,read:id=>values[id],commit:v=>{Object.assign(values,v);rev++},
    fields:()=>['gravity','density','secret','locked'].map(id=>({id,target:'one',type:'number',min:0,path:['fixture'],unit:'SI',label:id,
      sensitive:id==='secret',readonly:id==='locked'})),locate(){},undo(){},redo(){}}
  const a=new Inputs('app',source,()=>live,storage)
  const prev=a.propose({density:42})
  const edits:Changes[]=[{gravity:10},{gravity:11},{density:654321}]
  for(const v of edits)a.apply(a.propose(v))
  assert.equal(a.list('Recent')[0].id,'density')
  assert.equal(a.list('Frequent')[0].id,'gravity')
  a.pin('gravity')
  assert.equal(new Inputs('app',source,()=>true,storage).list('Pinned').length,1)
  assert.equal(new Inputs('other',source,()=>true,storage).list('Pinned').length,0)
  assert.ok(!JSON.stringify([...data]).includes('654321'))
  assert.throws(()=>a.apply(prev),/changed/)
  const bad:Changes[]=[{gravity:5,density:-4},{secret:7},{locked:2},{density:'1 kg'}]
  for(const invalid of bad)assert.throws(()=>a.apply(a.propose(invalid)))
  assert.equal(values.gravity,11)
  assert.ok(!JSON.stringify(a.schema()).includes('secret'))
  a.history(false);assert.deepEqual(a.list('Recent'),[])
  live=false;assert.throws(()=>a.read('gravity'));assert.deepEqual(a.schema().fields,[])
})
test('catalog filters independent fixture providers and revokes stale placement',()=>{
  const cat=new Catalog('3d',()=>true)
  let picked=''
  const fixture=(id:string,mode:'2d'|'3d'):Provider=>({id,items:[{id,name:id,description:id,category:'parts',mode,version:'1',symbol:'+',tags:[]}],
    preview:i=>{picked=i.id},cancel(){picked=''}})
  const remove=cat.register(fixture('door','3d'))
  cat.register(fixture('fastener','3d'));cat.register(fixture('symbol','2d'))
  assert.equal(cat.search().length,2)
  const {item,provider}=cat.search('DOOR')[0]
  cat.preview(provider,item);assert.equal(picked,'door')
  remove();assert.throws(()=>cat.preview(provider,item))
  cat.dispose();assert.equal(cat.search().length,0)
  assert.throws(()=>new Catalog('hybrid',()=>false).register(provider))
})
test('lazy isolated workspace release and compatible manifest grants',async()=>{
  const m:Manifest={id:'km.app',name:'Test',mode:'hybrid',version:'1.0.0',sdk:1,grants:['worker'],publisher:'Fixture',category:'test',description:''}
  assert.equal(compatibility(m,[]),'Permission denied')
  assert.equal(compatibility({...m,sdk:3},['worker']),'Incompatible')
  const r=new ApplicationRegistry<string>()
  const seen:string[]=[]
  for(const id of ['km.app','km.other'])r.register({...m,id,mount:key=>{seen.push(key);return ()=>{seen.push('released '+key)}}})
  const ws=new ApplicationWorkspace(r,id=>id)
  assert.equal(seen.length,0)
  await ws.show('km.app');await ws.show('km.other');await ws.release('km.app')
  assert.equal(ws.activeId,'km.other')
  assert.deepEqual(seen,['km.app','km.other','released km.app'])
  await ws.close()
})
