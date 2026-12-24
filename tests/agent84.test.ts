import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewSession,Inputs,DocumentService,type Field} from '../src/sdk/public-v1'

function fixture(){
 const fields:Field[]=Array.from({length:36},(_,i)=>({id:'w'+i,label:'Panel '+i,target:'row'+i,path:['Sheet','Dimensions'],
  unit:'mm',min:1,max:900,type:'number',dependencies:['w1','w4']}))
 fields[1].readonly=true;fields[2].scope='tool';fields[3].permitted=false;fields[4].sensitive=true
 const d=new DocumentService().register<Record<string,number>,Record<string,number>>({
  format:'fixture',version:1,apply(doc,c){Object.assign(doc,c)},validate(doc){if(doc.w0===77)throw Error('Bad width')}})
 const owner=d.create(Object.fromEntries(fields.map(f=>[f.id,5])))
 const v=owner.attach(true)
 const scope={enabled:true}
 const revision=()=>v.snapshot().revision
 const inputs=new Inputs('km.demo',{document:'drawing',fields:()=>fields,read:id=>v.snapshot().value[id],revision,
  validate:c=>{if(c.w0===77)throw Error('Bad width')},
  commit:c=>v.commit(revision(),[c as Record<string,number>]),undo:()=>v.step(revision(),-1),redo:()=>v.step(revision(),1),locate(){}},()=>scope.enabled)
 const session=reviewSession(inputs,'local.fixture',fields.map(f=>f.id))
 const request=(...rows:unknown[])=>JSON.stringify([...session.snapshot().header,rows])
 return {session,inputs,fields,scope,request,v}
}
const set=(n:number,value=100)=>['set','w'+n,'row'+n,'mm',value]
test('restricted proposal schema exposes only selected document attributes and permitted dependencies',()=>{
 const {session,inputs}=fixture()
 const s=session.snapshot()
 assert.equal(s.version,1)
 assert.equal(s.fields.length,33)
 assert.deepEqual(s.fields[0].dependencies,['w1'])
 assert.equal(s.fields[1].editable,false)
 assert.equal(s.schema.prefixItems.length,7)
 assert.equal(JSON.stringify(s).includes('"w4"'),false)
 assert.ok(!('apply' in session))
 const minimal=reviewSession(inputs,'other',['w0'])
 assert.deepEqual(minimal.snapshot().fields[0].dependencies,[])
 assert.throws(()=>reviewSession(inputs,'other',[]))
 assert.throws(()=>reviewSession(inputs,'other',['w0','w0']))
})
test('bad operations, unknown targets, units, stale scope, oversized or duplicate changes fail as a unit',()=>{
 const {session,request,v,scope}=fixture()
 const original=v.snapshot()
 const rows=[set(0),set(1),set(2),set(3),set(4),set(99),set(0,901),set(0,77),['delete','w5','row5','mm',5],
  ['set','w5','row1','mm',6],['set','w5','row5','m',5],['set','w5','row5','mm','55']]
 for(const row of rows)assert.throws(()=>session.review(request(set(0),row)))
 for(const text of ['{','[]',request(),request(...Array(33).fill(set(0))),' '.repeat(32769)])assert.throws(()=>session.review(text))
 assert.deepEqual(v.snapshot(),original)
 assert.ok(session.audit().every(e=>e.outcome==='rejected'&&!e.ids.length))
 scope.enabled=false
 assert.throws(()=>session.snapshot())
})
test('preview, human approval, undo and replay use revisioned original edits without leaking a binding',()=>{
 const {session,inputs,request,v}=fixture(),text=request(set(0),set(6,200))
 const other=reviewSession(inputs,'local.fixture',['w0','w6'])
 assert.throws(()=>other.review(text))
 const checked=session.review(text)
 assert.equal(v.snapshot().revision,0)
 assert.ok(!('binding' in checked))
 assert.deepEqual(session.audit()[0].ids,['w0','w6'])
 assert.equal(JSON.stringify(session.audit()).includes('200'),false)
 const proposal=inputs.propose(Object.fromEntries(checked.changes.map(c=>[c.id,c.to])))
 inputs.apply(proposal)
 assert.equal(inputs.read('w6'),200)
 assert.throws(()=>session.review(text))
 inputs.undo();assert.equal(inputs.read('w6'),5)
 inputs.redo();assert.equal(inputs.read('w6'),200)
 assert.throws(()=>inputs.apply(proposal))
})
test('linked expansion cannot grant write access outside the allowlist',()=>{
 const {fields,inputs}=fixture()
 fields[0].link=fields[6].link='both'
 const session=reviewSession(inputs,'local',['w0'])
 assert.throws(()=>session.review(JSON.stringify([...session.snapshot().header,[set(0)]])))
 assert.equal(inputs.read('w6'),5)
})
test('caller rate limits, asynchronous adapter cancellation, stale replies and revocation',async()=>{
 const {session,request,inputs}=fixture()
 const text=request(set(0))
 const ctl=new AbortController()
 const checked=await session.request({async propose(s){assert.ok(!('apply' in s));return text}},ctl.signal)
 assert.equal(checked.changes[0].to,100)
 await assert.rejects(session.request({async propose(){inputs.apply(inputs.propose({w0:90}));return text}},ctl.signal),/changed/)
 await assert.rejects(session.request({async propose(){ctl.abort();return text}},ctl.signal))
 for(let i=0;i<17;i++)assert.throws(()=>session.review('bad'),/rejected/)
 assert.throws(()=>session.review(text),/rate limit/)
 session.close();assert.throws(()=>session.snapshot(),/closed/)
})
