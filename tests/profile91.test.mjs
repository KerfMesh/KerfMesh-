import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as tick} from 'node:timers/promises'

test('hosted saves check current authentication, ignore stale responses and stop on disposal',async t=>{
 const previous=globalThis.document
 globalThis.document={documentElement:{hasAttribute:key=>key==='data-km-service'}}
 t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
 const {offerAccount,session,refreshSession}=await import('../src/workspace/access.ts')
 const pending=[]
 t.mock.method(globalThis,'fetch',url=>{
  assert.equal(url,'/api/session')
  return new Promise(resolve=>pending.push((provider,member=false)=>resolve(Response.json({provider,member,owner:false}))))
 })
 const events=[]
 const stop=session.subscribe(state=>events.push(state?.provider))
 const ctl=new AbortController()
 let saves=0
 const save=()=>offerAccount(()=>saves++,ctl.signal)
 const stale=refreshSession()
 save()
 save()
 assert.equal(pending.length,2)
 pending[1]('Google')
 await tick()
 assert.equal(saves,1)
 pending[0](null)
 await stale
 assert.deepEqual(events,[undefined,'Google'])
 save()
 pending[2]('ChatGPT',true)
 await tick()
 assert.equal(saves,2)
 save()
 const login=refreshSession()
 pending[3](null)
 pending[4]('ChatGPT')
 await login
 await tick()
 assert.equal(saves,3)
 assert.equal(events.includes(null),false)
 stop()
 save()
 ctl.abort()
 pending[5]('ChatGPT')
 await tick()
 assert.equal(saves,3)
 assert.equal(events.length,4)
})
