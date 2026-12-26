import test from 'node:test'
import assert from 'node:assert/strict'
import {projects} from '../tools/device/projects.js'

import * as design from '../src/addins/interior/design.ts'
import meta from '../src/addins/interior/manifest.ts'
import {spec} from '../src/addins/duct/model.ts'
const providers={design,meta,spec}

function fixture(){
 const map=new Map([['km.recovery.v1.private','unchanged']])
 const reads=[]
 const writes=[]
 const storage={
  getItem(k){reads.push(k);return map.get(k)??null},
  setItem(k,v){writes.push(k);map.set(k,v)},
  removeItem(k){map.delete(k)}
 }
 function clean(){
  assert.deepEqual([...map],[['km.recovery.v1.private','unchanged']])
  assert.ok([...reads,...writes].every(k=>k.startsWith('km.device-test.')))
 }
 return {storage,clean,writes}
}
test('device check runs real planner codecs and never reads other storage or reports project contents',async()=>{
 const {storage,clean,writes}=fixture()
 const result=await projects(storage,new AbortController().signal,()=>{},providers)
 assert.deepEqual(result.rows.map((r)=>r.app),['Interior Designer','Duct Planner'])
 for(const row of result.rows){
  assert.equal(row.write.count,10)
  assert.equal(row.open.count,10)
  assert.ok(row.maxBytes>0)
 }
 assert.equal(writes.length,40)
 assert.doesNotMatch(JSON.stringify(result),/budget|parts|straightLength|private|km\.device-test/)
 clean()
})
test('quota failure, missing updates and cancellation leave user copies intact',async()=>{
 for(const failure of ['quota','silent','abort']){
  const {storage,clean,writes}=fixture(),ctl=new AbortController()
  const save=storage.setItem
  storage.setItem=(key,value)=>{
   if(writes.length===1){
    if(failure==='silent')return
    if(failure==='quota')throw Error('Storage full')
    ctl.abort()
   }
   save(key,value)
  }
  await assert.rejects(projects(storage,ctl.signal,()=>{},providers))
  clean()
 }
})
