import test from 'node:test'
import assert from 'node:assert/strict'
import {entryLoader,EntryUnavailable} from '../src/workspace/entry-loader'

const unavailable=()=>new TypeError('Failed to fetch dynamically imported module: https://invalid.example/untrusted')
test('first visit fetch failure retries only the bundled entry and subsequent instances reuse it',async()=>{
 let primary=0,alternate=0,mounts=0
 const entry={activate(){mounts++}}
 const load=entryLoader(async()=>{primary++;throw unavailable()},async()=>{alternate++;return entry},0)
 assert.deepEqual([primary,alternate,mounts],[0,0,0])
 for(let i=0;i<2;i++)(await load(new AbortController().signal)).activate()
 assert.deepEqual([primary,alternate,mounts],[1,1,2])
})
test('activation and evaluation errors never rerun add-in code',async()=>{
 const signal=new AbortController().signal
 let calls=0
 const load=entryLoader(async()=>({activate(){throw unavailable()}}),async()=>{calls++;throw unavailable()},0)
 const entry=await load(signal)
 assert.throws(()=>entry.activate())
 const broken=entryLoader(async()=>{throw new TypeError('Bad settings')},async()=>{calls++;throw unavailable()},0)
 await assert.rejects(broken(signal),/Bad settings/)
 assert.equal(calls,0)
})
test('a second fetch failure stops, remains retryable and reports download failure',async()=>{
 let calls=0
 const fail=async()=>{calls++;throw unavailable()}
 const load=entryLoader(fail,fail,0)
 await assert.rejects(load(new AbortController().signal),EntryUnavailable)
 assert.equal(calls,2)
})
test('cancellation prevents retry and late activation',async()=>{
 const c=new AbortController()
 let retries=0
 const load=entryLoader(async()=>{throw unavailable()},async()=>++retries)
 const pending=load(c.signal)
 await Promise.resolve()
 c.abort()
 await assert.rejects(pending,{name:'AbortError'})
 await assert.rejects(load(c.signal),{name:'AbortError'})
 assert.equal(retries,0)
 const d=new AbortController()
 const late=entryLoader(async()=>{d.abort();return 1},async()=>++retries)
 await assert.rejects(late(d.signal),{name:'AbortError'})
 assert.equal(retries,0)
})
