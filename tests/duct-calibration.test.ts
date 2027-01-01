import assert from 'node:assert/strict'
import test from 'node:test'
import {calibratePlan,onPage,pagePoint,planView,type PlanPoint} from '../src/addins/duct/plan-calibration'

const page={width:1200,height:800}
const a={x:100,y:80},b={x:400,y:480},c={x:500,y:380},d={x:500,y:580},origin={x:60,y:120}
const points=[a,b,c,d,origin]
const near=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' vs '+expected)

test('the independent check and room origin are both required before application',()=>{
 for(let i=0;i<5;i++){
  const reading=calibratePlan(page,points.slice(0,i),5,2)
  assert.equal(reading.problem,'')
  assert.equal(reading.placement,undefined)
 }
 const check=calibratePlan(page,points.slice(0,4),5,2)
 assert.equal(check.measured,2)
 assert.equal(check.errorPct,0)
 // A 3-4-5 diagonal at 100 px per metre. Room x and z grow right and down.
 const plan=calibratePlan(page,points,5,2)
 assert.equal(plan.problem,'')
 assert.deepEqual(plan.placement,{x:-.6,y:-1.2,width:12,height:8})
 assert.deepEqual(calibratePlan(page,[a,b,c,d,a],5,2).placement,{x:-1,y:-.8,width:12,height:8})
})

test('portrait rotation and raster resolution changes preserve calibrated world lengths',()=>{
 const portrait={width:page.height,height:page.width}
 const turn=({x,y}:PlanPoint)=>({x:page.height-y,y:x})
 const rotated=calibratePlan(portrait,points.map(turn),5,2)
 assert.deepEqual(rotated.placement,{x:-6.8,y:-.6,width:8,height:12})
 const shrink=({x,y}:PlanPoint)=>({x:x*.5,y:y*.5})
 const plan=calibratePlan({width:600,height:400},points.map(shrink),5,2)
 assert.deepEqual(plan.placement,calibratePlan(page,points,5,2).placement)
})

test('scale mismatch beyond two percent invalidates a prior alignment in either direction',()=>{
 const check=(pixels:number)=>calibratePlan(page,[a,b,c,{x:c.x,y:c.y+pixels},origin],5,2)
 for(const pixels of [196,204]){
  const accepted=check(pixels)
  near(accepted.errorPct!,2)
  assert.ok(accepted.placement)
 }
 for(const pixels of [195.999,204.001]){
  const declined=check(pixels)
  assert.match(declined.problem,/2%/)
  assert.equal(declined.placement,undefined)
 }
 assert.ok(calibratePlan(page,points,5,2).placement)
 assert.equal(calibratePlan(page,points,6,2).placement,undefined)
 assert.equal(calibratePlan(page,points,5,1).placement,undefined)
})

test('a second dimension may share an endpoint but cannot repeat the same measurement',()=>{
 for(const [from,to] of [[a,b],[b,a],[{x:a.x+2,y:a.y},b]]){
  const duplicate=calibratePlan(page,[a,b,from,to,origin],5,5)
  assert.match(duplicate.problem,/different dimension/)
  assert.equal(duplicate.placement,undefined)
 }
 assert.equal(calibratePlan(page,[a,b,a,{x:a.x,y:a.y+200},origin],5,2).problem,'')
})

test('invalid lengths, malformed page sizes and coincident or off-page taps cannot produce a placement',()=>{
 for(const bad of [0,-1,.009,100.1,NaN,Infinity]){
  assert.match(calibratePlan(page,points,bad,2).problem,/lengths/)
  assert.match(calibratePlan(page,points,5,bad).problem,/lengths/)
 }
 for(const bad of [0,-1,NaN,Infinity]){
  assert.match(calibratePlan({...page,width:bad},points,5,2).problem,/dimensions/)
 }
 for(const bad of [[a,a,c,d,origin],[a,b,c,c,origin],[a,b,c,d,{x:NaN,y:80}],
  [a,b,c,d,{x:0,y:801}],[a,b,c,d,{x:1200,y:22}],[...points,a]]){
  const result=calibratePlan(page,bad,5,2)
  assert.ok(result.problem)
  assert.equal(result.placement,undefined)
 }
})

test('phone page picking accounts for viewport offset, letterboxing, zoom and edge clamps',()=>{
 const viewport={width:288,height:300,left:16,top:150}
 const fit=planView(page,viewport,1,{x:600,y:400})
 const middle=pagePoint(fit,viewport,160,300)
 near(middle.x,600)
 near(middle.y,400)
 assert.equal(onPage(pagePoint(fit,viewport,160,165),page),false)
 const zoom=planView(page,viewport,4,{x:2500,y:-120})
 near(zoom.x+zoom.width,page.width)
 near(zoom.y,0)
 const corner=pagePoint(zoom,viewport,304,150)
 near(corner.x,1200)
 near(corner.y,0)
 assert.equal(onPage(corner,page),true)
})
