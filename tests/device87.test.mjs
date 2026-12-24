import test from 'node:test'
import assert from 'node:assert/strict'
import {stats,difference} from '../tools/device/metrics.js'
test('pixel parity rejects blank frames and ignores small channel rounding errors',()=>{
 const a=[30,20,10,255,0,0,0,0]
 assert.equal(difference(a,[33,...a.slice(1)]).changed,0)
 assert.equal(difference(a,[34,...a.slice(1)]).percent,100)
 assert.throws(()=>difference([0,0,0,0],[0,0,0,0]))
})
test('device summary uses nearest-rank p95 and median',()=>{
 assert.deepEqual(stats(Array.from({length:20},(_,i)=>20-i)),{count:20,medianMs:10.5,p95Ms:19})
 assert.throws(()=>stats([NaN]))
})
