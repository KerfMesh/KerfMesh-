import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as tick} from 'node:timers/promises'

test('hosted saves check current authentication, ignore stale responses and stop on disposal',async t=>{
 const previous=globalThis.document
 globalThis.document={documentElement:{hasAttribute:key=>key==='data-km-service'}}
 t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
 const {offerAccount,session,refreshSession}=await import('../src/workspace/access.ts')
 const pending=[]
 t.mock.method(globalThis,'fetch',(url,options)=>{
  assert.equal(url,options.method==='POST'?'/api/save-check':'/api/session')
  return new Promise(resolve=>pending.push((provider,member=false,owner=false)=>resolve(Response.json({provider,member,owner}))))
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
 pending[2]('ChatGPT',true,true)
 await tick()
 assert.equal(saves,2)
 save()
 const login=refreshSession()
 pending[3]('ChatGPT',false,true)
 pending[4]('ChatGPT',false,true)
 await login
 await tick()
 assert.equal(saves,3)
 assert.equal(events.includes(null),false)
 stop()
 save()
 ctl.abort()
 pending[5]('ChatGPT',false,true)
 await tick()
 assert.equal(saves,3)
 assert.equal(events.length,4)
 const oldWindow=globalThis.window
 t.after(()=>{if(oldWindow)globalThis.window=oldWindow;else delete globalThis.window})
 // CSS modules are unavailable in this Node environment. Failure to load
 // the dialog must never fall through to the protected callback.
 for(const provider of [null,'unknown','ChatGPT']){
  const notified=new Promise(resolve=>{globalThis.window={alert:resolve}})
  offerAccount(()=>saves++,new AbortController().signal)
  pending.at(-1)(provider)
  assert.match(await notified,/Sign in to save/)
  assert.equal(saves,3)
 }
})
