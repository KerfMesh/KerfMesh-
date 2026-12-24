import test from 'node:test'
import assert from 'node:assert/strict'
import {segment,type Hit} from '../src/sdk/tracking'
import {distanceLine} from '../src/addins/interior/align'
import {measured} from '../src/addins/interior/tracked'
const a:Hit={point:[0,1,0],up:1,spreadM:.0032}
const b:Hit={point:[3,-3,0],up:1,spreadM:.006}
test('inclined AR length separates horizontal distance, signed rise and two local spreads',()=>{
 assert.deepEqual(segment(a,b),{length:5,horizontal:3,rise:-4,startMm:4,endMm:6})
 assert.equal(segment(b,a).rise,4)
 assert.equal(segment({...a,spreadM:NaN},b).startMm,null)
 assert.equal(measured(a.point,b.point).uncertaintyM,null)
 const path=distanceLine(a.point,b,([x])=>[x/3,.25],a.spreadM)
 assert.match(path.label,/Spread 4 \/ 6 mm · Accuracy unknown/)
 assert.equal(path.path,'M0 250L1000 250')
})
test('offscreen, behind-camera and invalid projections never draw misleading lines',()=>{
 for(const x of [-1,1.1,NaN,Infinity,undefined]){
  const line=distanceLine(a.point,b,()=>x===undefined?undefined:[x,.25])
  assert.equal(line.path,'')
  assert.match(line.label,/out of view/)
 }
})
test('review cannot round an out-of-range length into the allowed measurement interval',()=>{
 for(const x of [.0499,15.0001,NaN,Infinity]){
  const q:Hit={point:[x,1,0],up:1}
  assert.throws(()=>measured(a.point,q.point))
  assert.throws(()=>segment(a,q))
 }
 for(const x of [.05,15])assert.equal(measured(a.point,[x,1,0]).metres,x)
})
