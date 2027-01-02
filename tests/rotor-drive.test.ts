import test from 'node:test'
import assert from 'node:assert/strict'
import {advance,inferMotion,response,sweep,type Load,type Sweep,type TessellatedPart} from '../src/sdk/assembly-motion'

// Unit-inertia rotor. A 1 N·m torque changes speed by 1 rad/s each second.
const values=new Float64Array(16)
values[0]=values[8]=1
const s={cycle:true,slide:false,low:0,high:2*Math.PI,dq:2*Math.PI,values,cols:8} as Sweep
const coast:Load={density:1,gravity:[0,0,0],damping:0,force:[0,0,0],thrust:0,torque:0,friction:1}
const rest={q:1,speed:0}
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10,a+' versus '+b)

test('breakaway balances either drive direction up to the shaft limit',()=>{
 for(const sign of [1,-1]){
  const weak={...coast,torque:.8*sign}
  const r=response(s,rest,weak)
  near(r.acceleration,0);near(r.loss,weak.torque)
  for(const torque of [weak.torque,sign]){
   const held=advance(s,rest,{...coast,torque})
   assert.ok(held.stalled&&held.stopped)
   near(held.q,rest.q);near(held.speed,0)
  }
  const move=advance(s,rest,{...coast,torque:2*sign},.01)
  near(move.q,1+sign*.00005);near(move.speed,.01*sign)
 }
})

test('coast reaches zero speed inside the step, without creeping through rest or adding energy',()=>{
 for(const sign of [1,-1]){
  const x={q:1,speed:.005*sign}
  const halt=advance(s,x,coast,.01)
  assert.ok(halt.stalled)
  near(halt.speed,0);near(halt.q,1+sign*.005**2/2)
  near(advance(s,halt,coast,.01).q,halt.q)
  // Reverse drive gives a 3 rad/s² deceleration followed by 1 rad/s² in reverse.
  const t=.005/3
  const reverse=advance(s,x,{...coast,torque:-2*sign},.01)
  near(reverse.speed,-sign*(.01-t))
  near(reverse.q,1+sign*(.005*t-(.01-t)**2)/2)
 }
})

test('contact before reversal stops the shaft even when the net displacement would miss it',()=>{
 const source={...s,cycle:false,dq:1,high:2}
 const contact={source,gap:new Float64Array([1,.000002,-1]),restitution:0}
 for(const friction of [0,1]){
  const hit=advance(source,{q:1,speed:.005},{...coast,friction,contact,torque:-2},.01)
  assert.ok(hit.stopped&&hit.impulse!>0)
  near(hit.speed,0);near(hit.q,1.000002)
 }
})

function pin(id:string,x:number):TessellatedPart{
 return {id,name:id,shade:0,lift:0,positions:new Float32Array([x,0,0,x+.01,0,.01,x,.01,.01]),
  faceIds:[id],triangleFaces:new Uint32Array([0]),
  surfaces:[{kind:'cylinder',direction:[0,0,1],originM:[x,0,0],radiusM:.01}],
  massShape:{volumeM3:.001,centerM:[0,0,0],inertiaM5:{xx:1e-6,yy:1e-6,zz:1e-6,xy:0,xz:0,yz:0}}}
}
test('shaft audit reports unconnected parts and rejects stale or forced membership',()=>{
 const parts=[pin('mast',0),pin('support',0),pin('orphan',1)]
 const p=inferMotion(parts).plans[0]
 const t=sweep(parts,p)
 assert.match(t.notes.join(' '),/No inferred connection to part 3/)
 assert.ok(!t.members.includes(2))
 assert.throws(()=>sweep(parts,{...p,connections:undefined}),/Missing joint evidence/)
 assert.throws(()=>sweep(parts,{...p,members:[...p.members,2]}),/No moving drive path/)
 assert.throws(()=>sweep(parts.slice(1),p),/Assembly changed/)
 assert.throws(()=>sweep(parts.slice().reverse(),p),/Assembly changed/)
})
