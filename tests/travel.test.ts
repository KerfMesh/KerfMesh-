import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {duration,profile} from '../src/sdk/linkage/travel'
import {balance,intermediate} from '../src/sdk/linkage/travel-data'
import {reactions} from '../src/sdk/linkage/reactions'
import {reactionsAt,response,advance,type Load} from '../src/sdk/linkage/drive'
import type {MechanismPlan} from '../src/sdk/linkage/constraints'
import type {Strokes} from '../src/sdk/linkage/actuators'
import type {Sweep} from '../src/sdk/linkage/sweep'

const near=(a:number,b:number,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b)
test('prescribed travel starts and stops at rest and respects each cylinder flow cap',()=>{
 const t=duration(.004,{areaMm2:400,flowMlS:1})
 near(t,3)
 for(const x of [0,1]){
  const p=profile(x)
  near(p.u,x);near(p.velocity,0);near(p.acceleration,0)
 }
 for(let i=0;i<=100;i++){
  const p=profile(i/100)
  assert.ok(p.velocity>=0&&p.velocity*.004*400/t<=1+1e-10)
 }
 assert.deepEqual(intermediate([.004,-.002,0],[0,.002,.002],.5),[.002,0,.001])
 assert.throws(()=>duration(.001,{areaMm2:100,flowMlS:0}))
 assert.throws(()=>duration(.003,{areaMm2:10000,flowMlS:.1}))
})

// Body translates along three coordinates and rotates about Z. The Y
// displacement adds a sinusoidal lift, so a shaft load and a piston interact.
const axis={p:new Vector3(),d:new Vector3(0,0,1)}
function plan(strokes:Strokes):MechanismPlan{
 const [x,y,z]=strokes
 return {driver:0,anchored:1,members:[0],followers:[],rods:[],notes:[],axis,label:'lift',adjust:plan,
  controls:{rods:[1,2,3],strokes,tilt:0,residual:0,lengths:[]},
  solve:q=>({angles:[],moves:[new Matrix4().makeRotationZ(q).setPosition(x,y+.2*Math.sin(q),z)],error:0})}
}
const bodies=[{id:0,c:new Vector3(),volume:2,weight:1,j:{xx:.2,yy:.2,zz:.3,xy:0,xz:0,yz:0}}]
const load:Load={density:1,gravity:[0,-10,0],torque:6,thrust:0,force:[0,0,0],damping:0}
const grid=reactions(plan([.004,.003,-.002]),bodies,[0,0,0])
const progress={u:.5,velocity:1,acceleration:2}
const study={grid,progress,slide:false,cycle:true,high:2*Math.PI} as Sweep
test('worker coefficients and individual reactions match independent force and torque balances',()=>{
 const x={q:0,speed:2}
 const r=response(study,x,load)
 near(r.inertia,.3+2*.2**2)
 near(r.gravity,-4)
 near(r.acceleration,(6-4-2*.2*.003*2)/.38,2e-5)
 const [a,b,c]=reactionsAt(study,x,load)!
 near(a,2*.004*2)
 near(b,2*(10+.2*r.acceleration+.003*2))
 near(c,-2*.002*2)
 near(reactionsAt(study,x,load,true)![1],20.012)
 near(balance(grid,progress,Math.PI/2,2,load.gravity,2).bias,2*(-.2*4+.003*2))
 near(response(study,{...x,q:2*Math.PI},load).acceleration,r.acceleration)
 assert.equal(reactionsAt(study,x,{...load,force:[1,0,0]}),undefined)
})
test('dry friction opposes breakaway in either direction and drag scales with speed squared',()=>{
 const l={...load,friction:.5,drag:.25}
 for(const w of [-2,2])near(response(study,{q:0,speed:w},l).loss,Math.sign(w)*1.5)
 near(response(study,{q:0,speed:0},l).loss,.5)
 near(response(study,{q:0,speed:0},{...l,torque:0}).loss,-.5)
 assert.throws(()=>advance(study,{q:0,speed:1},{...l,drag:-1}))
})
test('reject an unreachable intermediate even when both endpoints close',()=>{
 const p=plan([.004,0,0])
 p.adjust=s=>{
  if(s[0]>.0019&&s[0]<.0021)throw Error('cannot close')
  return plan(s)
 }
 assert.throws(()=>reactions(p,bodies,[0,0,0]),/cannot close/)
})

import {pressureLimit} from '../src/sdk/linkage/travel'
test('differential cutoff checks loaded leg, piston size, disabled mode and unknown reactions',()=>{
 const context={load,state:{q:0,speed:2},held:true}
 const c={areaMm2:200,flowMlS:1,pressureBar:1}
 assert.match(pressureLimit(study,c,context)!,/cutoff on B/)
 assert.equal(pressureLimit(study,{...c,areaMm2:201},context),undefined)
 assert.equal(pressureLimit(study,{...c,pressureBar:0},context),undefined)
 assert.throws(()=>pressureLimit(study,c,{...context,load:{...load,force:[1,0,0]}}),/unavailable/)
 assert.throws(()=>pressureLimit(study,{...c,pressureBar:-1},context),/Invalid/)
})
