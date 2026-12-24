import test from 'node:test'
import assert from 'node:assert/strict'
import type {Manifest} from '../src/sdk/studio'
import {readProject,routeProject} from '../src/sdk/addin-project'
import meta from '../src/addins/interior/manifest'
import {sample,serialize,decode,quote,validate} from '../src/addins/interior/design'
import {Journal} from '../src/sdk/space'
import {ApplicationRegistry} from '../src/platform'
import {ApplicationWorkspace} from '../src/platform/workspace'

const ready=()=>'Enabled',signal=new AbortController().signal
const file=(text:string,name='Saved.KMI')=>new File([text],name)
test('old and tagged projects resolve through manifest metadata and reopen with identical totals',async()=>{
 const design=sample()
 design.parts[0].mass=78
 design.installation=125.25
 for(const input of [serialize(design),JSON.stringify(design)]){
  const p=await readProject(file(input),[meta],ready,signal)
  assert.equal(p.application,meta.id)
  assert.deepEqual(decode(p.text),design)
  assert.equal(quote(decode(p.text)).total,quote(design).total)
 }
 const old=JSON.stringify({...design,version:1})
 assert.equal(decode((await readProject(file(old),[meta],ready,signal)).text).version,2)
})
test('disabled, unavailable, ambiguous and denied handlers never read project bytes',async()=>{
 let count=0
 const local={name:'test.kmi',size:100,text:async()=>{count++;return '{}'}}
 const other:Manifest={...meta,id:'test.other'}
 for(const [all,status] of [[[meta],'Disabled'],[[],'Enabled'],[[meta,other],'Running'],[[meta],'Planned'],[[meta],'Incompatible'],
   [[{...meta,grants:[]}],'Enabled']] as [Manifest[],string][]){
  await assert.rejects(readProject(local,all,()=>status,signal))
 }
 assert.equal(count,0)
 assert.throws(()=>routeProject('large.kmi',200001,[meta],ready),/200 KB/)
 assert.throws(()=>routeProject('other.kmi.exe',5,[meta],ready),/recognizes/)
 assert.equal(routeProject('x.kmi',5,[meta],()=>'Failed'),meta)
})
test('rejects wrong owner, corrupt JSON, future versions and unsafe lengths',async()=>{
 for(const raw of ['{}','null','[]','!','{"version":3}','{"version":"2"}','{"version":2,"application":"some.other"}']){
  await assert.rejects(readProject(file(raw),[meta],ready,signal))
 }
 assert.throws(()=>decode(JSON.stringify({...sample(),application:'some.other'})))
 assert.throws(()=>serialize({...sample(),id:'x'.repeat(200100)}))
})
test('late read cannot start after switching workspaces or revoking permission',async()=>{
 const ctrl=new AbortController()
 const pending=readProject(file(serialize(sample())),[meta],ready,ctrl.signal)
 ctrl.abort()
 await assert.rejects(pending,{name:'AbortError'})
 let status='Running'
 const changed=readProject(file(serialize(sample())),[meta],()=>status,signal)
 status='Disabled'
 await assert.rejects(changed,/Enable/)
})
test('a rejected room leaves the active edited workspace and history intact, valid instances stay independent',async()=>{
 const d=sample(),journal=new Journal(d,validate),registry=new ApplicationRegistry<string>()
 const source=serialize(d)
 journal.change(copy=>copy.labor+=100)
 const incoming=new Map([['demo.bad','{}'],['demo.valid',source]])
 registry.register({id:'demo.current',name:'Current',mode:'hybrid',mount:()=>()=>{}})
 let opened:ReturnType<typeof sample>|undefined
 for(const id of incoming.keys())registry.register({id,name:'New',mode:'hybrid',mount:()=>{
  opened=decode(incoming.get(id)!)
  return ()=>{opened=undefined}
 }})
 const work=new ApplicationWorkspace(registry,id=>id)
 await work.show('demo.current')
 await assert.rejects(work.show('demo.bad'))
 assert.equal(work.activeId,'demo.current')
 await work.show('demo.valid')
 assert.equal(opened?.labor,d.labor)
 assert.equal(journal.value.labor,d.labor+100)
 await work.show('demo.current')
 assert.ok(journal.canUndo)
 await work.close()
})
