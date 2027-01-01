import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker from '../site/worker.mjs'
import {issue,compare} from '../src/addins/duct/revisions.ts'
import {quote} from '../src/addins/duct/quote.ts'
import {spec} from '../src/addins/duct/model.ts'
import {openStudy,saveStudy} from '../src/sdk/studies.ts'
const doc=openStudy(spec)
Object.assign(doc.values,{task:'By length',rateBasis:'Per m²',areaRate:500})
const q=quote(doc.values),history=issue([],q,0)
test('issued prices stay frozen across quantity, tax, margin and material rate edits',()=>{
 const old=structuredClone(history)
 const next=quote({...doc.values,straightLength:7,taxPct:18,marginPct:10,areaRate:700})
 const after=issue(history,next,10)
 const diff=compare(after[0],after[1])
 assert.deepEqual(history,old)
 assert.deepEqual([diff.changes[0].before,diff.changes[0].after],[50000,70000])
 assert.ok(diff.changes[0].to>diff.changes[0].from)
 assert.equal(diff.beforeTax+diff.tax,diff.total)
 assert.equal(diff.total,next.customer.total-q.customer.total)
 assert.throws(()=>issue(history,quote({...doc.values,areaRate:0}),0))
 assert.doesNotMatch(JSON.stringify(after[0].customer),/margin|cost|rate/i)
})
test('signed account isolation, stale writers, history preservation, block and origin checks',async()=>{
 const db=new DatabaseSync(':memory:')
 for(const name of readdirSync('site/drizzle').sort())db.exec(readFileSync('site/drizzle/'+name,'utf8'))
 const DB={prepare(sql){
  const stmt=db.prepare(sql)
  return {bind:(...args)=>({first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})})}
 }}
 const origin='https://planner.test',email='test@example.org'
 const post=(data,id='one',source=origin)=>worker.fetch(new Request(origin+'/api/duct-sync',{method:'POST',
  headers:{origin:source,'X-KerfMesh':'1',...(id?{'oai-authenticated-user-id':id,'oai-authenticated-user-email':email}:{})},
  body:JSON.stringify(data)}),{DB,KERFMESH_OWNER_EMAIL:email})
 const list={action:'list'}
 assert.equal((await post(list,'')).status,401)
 assert.equal((await post(list,'one','https://else.test')).status,403)
 const {owner}=await (await post(list)).json()
 const key=crypto.randomUUID(),put={owner,key,action:'put',version:0,data:{file:saveStudy(spec,doc),history}}
 assert.equal((await post(put)).status,200)
 assert.equal((await post(put)).status,409)
 assert.equal((await post({...put,version:1,data:{...put.data,history:[]}})).status,409)
 const attempts=await Promise.all([post({...put,version:1}),post({...put,version:1})])
 assert.deepEqual(attempts.map(r=>r.status).sort(),[200,409])
 const get={key,owner,action:'get'}
 assert.equal((await post(get,'two')).status,403)
 assert.equal((await (await post(list,'two')).json()).rows.length,0)
 assert.deepEqual((await (await post(get)).json()).data,put.data)
 assert.equal((await (await post(list)).json()).rows[0].version,2)
 db.exec("INSERT INTO user_profiles(site_user_id,blocked) VALUES('one',1)")
 assert.equal((await post(list)).status,403)
})
