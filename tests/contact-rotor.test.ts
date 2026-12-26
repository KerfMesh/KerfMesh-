import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advance,bladeLoads,bladeModel,clearance,response,type Load,type Sweep} from '../src/sdk/assembly-motion'
import {crossing,type ContactMap} from '../src/sdk/linkage/impact'
import {contactScan} from '../src/sdk/linkage/contact-scan'
import {travelPitch} from '../src/sdk/linkage/blades'

const near=(a:number,b:number,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const l:Load={force:[0,0,0],density:2,gravity:[0,0,0],torque:0,thrust:0,damping:0}
function slider(){
 const values=new Float64Array(8*5)
 for(let i=0;i<5;i++)values[i*8]=1
 const source={slide:true,low:0,high:.04,dq:.01,cycle:false,values,cols:8} as Sweep
 const gap=new Float64Array([.015,.005,-.005,.005,.015])
 return {source,gap,restitution:.5}
}
test('fixed-step impact detects entry even with both endpoints separated, resolves impulse and releases',()=>{
 const contact=slider(),s=contact.source
 for(const sign of [1,-1]){
  const x={q:sign>0?0:.04,speed:sign*10}
  const hit=advance(s,x,{...l,contact},.004)
  near(clearance(contact,hit.q),0)
  near(hit.speed,-sign*5)
  near(hit.impulse!,30) // 2 kg, delta v = 15 m/s
  assert.ok(!hit.stopped)
  assert.ok(clearance(contact,advance(s,hit,{...l,contact},.001).q)>0)
  contact.restitution=0
  const rest=advance(s,x,{...l,contact},.004)
  assert.equal(rest.speed,0);assert.equal(rest.stopped,true)
  contact.restitution=.5
 }
 assert.throws(()=>advance({...s},{q:0,speed:0},{...l,contact}),/stale/)
 assert.throws(()=>crossing(contact,.02,.025),/overlap/)
})
test('crossing wraps to the first impact in either direction',()=>{
 const c:ContactMap=slider()
 c.source.cycle=true
 near(crossing(c,.035,.067)!.hit,.055)
 near(crossing(c,.005,-.03)!.hit,-.015)
 assert.equal(crossing(c,.01,.005),undefined)
})
test('Rapier convex pair measures two independently moving solids in SI',async()=>{
 const xyz=new Float32Array([0,0,0,.01,0,0,0,.01,0,0,0,.01])
 const at=(x:number)=>[0,0,0,1,x,0,0]
 const a={xyz,poses:new Float32Array([...at(0),...at(.01)])}
 const b={xyz,poses:new Float32Array([...at(.025),...at(.015)])}
 const gap=await contactScan({a,b})
 near(gap[0],.015,1e-5);assert.ok(gap[1]<0)
 const ball=await contactScan({a,b:{center:[.025,0,0],radius:.01}})
 near(ball[0],.005,1e-5);assert.ok(ball[1]<0)
})
const air={radiusM:1,rootM:.25,chordM:.08,airKgM3:1.2,collectiveRad:.05,inflowRatio:0}
test('blade elements approximate analytic uniform-chord integrals and obey speed scaling',()=>{
 const m=bladeModel(air)
 const run=(w:number)=>bladeLoads(m,w,4,()=>0)
 const {thrust,torque}=run(10),cl=2*Math.PI*.05,cd=.012+m.induced*cl**2
 const k=4*.5*1.2*.08*100
 near(thrust/(k*cl*(1-.25**3)/3),1,.005)
 near(-torque/(k*cd*(1-.25**4)/4),1,.01)
 near(run(20).thrust,thrust*4);near(run(-10).torque,-torque)
 near(run(0).thrust,0)
 assert.ok(bladeLoads(m,10,4,()=>.5).limited)
 assert.ok(bladeLoads(m,10,4,i=>i%2?-.1:0).thrust<1e-8)
 assert.throws(()=>bladeModel({...air,rootM:1}))
})
test('pitch interpolation during stroke crosses angular seam and air load feeds back into drive',()=>{
 const study={...slider().source,geometry:{},slide:false,followers:[1],progress:{u:.5},
  grid:{pitch:new Float32Array([0,.04,.04,.08]),count:2,steps:1}} as Sweep
 near(travelPitch(study,-Math.PI/2,0),.04)
 const s={...study,cols:9,values:new Float64Array(45),grid:undefined,progress:undefined}
 s.values[0]=1
 const x={q:0,speed:3}
 const report=response(s,x,{...l,blades:bladeModel(air)})
 assert.ok(report.aero!.thrust>0)
 near(report.acceleration,report.aero!.torque/2)
 assert.ok(report.acceleration<response(s,x,l).acceleration)
})

test('cached blade polynomials match direct strip integration through positive and negative lift caps',()=>{
 for(const lambda of [0,.04,.3]){
  const m=bladeModel({...air,inflowRatio:lambda})
  for(let j=-40;j<=40;j++){
   const pitch=j/50,w=17,dr=(air.radiusM-air.rootM)/8
   const result=bladeLoads(m,w,1,()=>pitch)
   let thrust=0,torque=0
   for(let k=0;k<8;k++){
    const r=air.rootM+(k+.5)*dr
    const phi=Math.atan2(lambda*air.radiusM,r)
    const alpha=air.collectiveRad+pitch-phi
    const cl=Math.max(-1.2,Math.min(1.2,2*Math.PI*alpha))
    const cd=.012+m.induced*cl**2
    const pressure=.5*air.airKgM3*w*w*(r*r+(lambda*air.radiusM)**2)
    const dL=pressure*air.chordM*dr*cl,dD=pressure*air.chordM*dr*cd
    thrust+=dL*Math.cos(phi)-dD*Math.sin(phi)
    torque-=r*(dD*Math.cos(phi)+dL*Math.sin(phi))
   }
   near(result.thrust,thrust);near(result.torque,torque)
  }
 }
})
