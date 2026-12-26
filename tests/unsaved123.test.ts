import test from 'node:test'
import assert from 'node:assert/strict'
import {protectEdits} from '../src/workspace/unsaved'

test('navigation checks all live add-ins, including hidden dirty work, without polling',()=>{
 const page=new EventTarget(),a=new AbortController(),b=new AbortController()
 let dirty=false,reads=0
 const leave=()=>!page.dispatchEvent(new Event('beforeunload',{cancelable:true}))
 protectEdits(page,a.signal,()=>false)
 protectEdits(page,b.signal,()=>{reads++;return dirty})
 assert.equal(reads,0)
 assert.equal(leave(),false)
 dirty=true
 assert.equal(leave(),true)
 dirty=false
 assert.equal(leave(),false)
 dirty=true;b.abort()
 assert.equal(leave(),false)
 assert.equal(reads,3)
})
test('unreadable document state warns until disposal',()=>{
 const page=new EventTarget(),ctl=new AbortController()
 protectEdits(page,ctl.signal,()=>{throw Error('stale')})
 const leave=()=>page.dispatchEvent(new Event('beforeunload',{cancelable:true}))
 assert.equal(leave(),false)
 ctl.abort()
 assert.equal(leave(),true)
})
