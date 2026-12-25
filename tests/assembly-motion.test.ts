import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advance,inferMotion,response,sweep,reading,type Load,type TessellatedPart} from '../src/sdk/assembly-motion'
import type {AnalyticSurface} from '../src/sdk/kernel'
import type {XYZ} from '../src/sdk/contracts'

const z:XYZ=[0,0,1]
const cyl=(x:number,y:number):AnalyticSurface=>({kind:'cylinder',direction:z,originM:[x,y,0],radiusM:.01})
function part(id:string,faces:AnalyticSurface[],centerM:XYZ=[.1,0,0]):TessellatedPart{
 return {id,name:id,positions:new Float32Array(faces.flatMap(()=>[0,0,0,0,.01,.01,.01,0,.01])),
  shade:0,lift:0,faceIds:faces.map((_,i)=>'face-'+i),triangleFaces:new Uint32Array(faces.map((_,i)=>i)),surfaces:faces,
  massShape:{volumeM3:.001,centerM,inertiaM5:{xx:1e-6,yy:1e-6,zz:1e-6,xy:0,xz:0,yz:0}}}
}
const g:Load={gravity:[0,-9.80665,0],density:1000,force:[0,0,0],damping:0,torque:0,thrust:0}
const pair=[part('shaft',[cyl(0,0)]),part('case',[cyl(0,0)])]
const start={q:0,speed:0}
test('coaxial evidence offers a hinge or slide, both ground choices, gravity and signed drive',()=>{
 const {plans,review}=inferMotion(pair)
 assert.equal(review.pins,1)
 assert.equal(plans.length,4)
 const s=sweep(pair,plans[0])
 assert.ok(s.cycle)
 const r=response(s,start,g)
 assert.ok(Math.abs(r.inertia-.011)<1e-9)
 assert.ok(Math.abs(r.gravity+.980665)<1e-8)
 assert.ok(advance(s,start,g).speed<0)
 assert.ok(advance(s,start,{...g,torque:2}).speed>0)
 assert.ok(advance(s,start,{...g,force:[0,11,0]}).speed>0)
 assert.throws(()=>advance(s,start,{...g,density:0}))
 const slide=sweep(pair,plans[1])
 assert.ok(slide.slide&&!slide.cycle)
 assert.ok(Math.abs(response(slide,start,{...g,thrust:3}).acceleration-3)<1e-7)
 assert.ok(advance(slide,{q:slide.high,speed:.2},g).stopped)
})
test('split cylinders, displaced lines, remote extensions and incomplete assemblies',()=>{
 assert.equal(inferMotion([pair[0],part('v',[cyl(0,0),cyl(0,0)])]).review.pins,1)
 assert.equal(inferMotion([pair[0],part('v',[cyl(.1,0)])]).plans.length,0)
 const other=part('v',[cyl(0,0)])
 other.positions.forEach((n,i)=>{if(i%3===2)other.positions[i]=n+1})
 assert.equal(inferMotion([pair[0],other]).plans.length,0)
 assert.throws(()=>inferMotion([pair[0]]),/separate/)
 assert.throws(()=>inferMotion([{...pair[0],surfaces:undefined},pair[1]]),/Missing/)
 assert.throws(()=>sweep([{...pair[0],massShape:null},pair[1]],inferMotion(pair).plans[0]),/solid/)
})
test('matched sphere centres and equal radii give a ball candidate',()=>{
 const a:AnalyticSurface={kind:'sphere',centerM:[.1,.3,.2],radiusM:.02}
 const {review,plans}=inferMotion([part('outer',[a]),part('inner',[a])])
 assert.equal(review.balls,1)
 assert.ok(plans[0].label.includes('Ball'))
 assert.equal(inferMotion([part('o',[a]),part('i',[{...a,radiusM:.03}])]).plans.length,0)
})
test('a four-bar closes for a full turn, including after occurrence reorder',()=>{
 const a=cyl(0,0),h=cyl(0,.025),k=cyl(.085,.063),b=cyl(.1,0)
 const parts=[part('arm',[a,h]),part('base',[a,b]),part('rod',[h,k]),part('rocker',[k,b])]
 for(const order of [parts,[parts[2],parts[0],parts[3],parts[1]]]){
  const plan=inferMotion(order).plans.find(p=>p.followers.length&&order[p.driver].id==='arm'&&order[p.anchored].id==='base')!
  const s=sweep(order,plan)
  assert.ok(s.cycle&&s.residual<1e-10)
  assert.ok(Math.abs(reading(s,Math.PI/2,8))>.01)
  assert.equal(s.members.length,3)
 }
})
test('two independent hole matches carry the rigid passenger with the drive',()=>{
 const a=cyl(0,0),b=cyl(.04,0),c=cyl(.05,0)
 const parts=[part('driver',[a,b,c]),part('base',[a]),part('plate',[b,c])]
 const {plans}=inferMotion(parts)
 const p=plans.find(p=>p.driver===0)!
 const moves=p.solve(.7).moves
 assert.deepEqual(moves[0].elements,moves[2].elements)
 assert.notDeepEqual(moves[1].elements,moves[2].elements)
})
test('perpendicular guide closes a slider crank with constant rod length',()=>{
 const a=cyl(0,0),h=cyl(0,.02),k=cyl(.1,0)
 const rail:AnalyticSurface={kind:'cylinder',originM:[0,0,0],radiusM:.015,direction:[1,0,0]}
 const parts=[part('arm',[a,h]),part('block',[a,rail]),part('link',[h,k]),part('piston',[k,rail])]
 const plan=inferMotion(parts).plans.find(p=>p.label.startsWith('Slider crank')&&p.driver===0)!
 const s=sweep(parts,plan)
 assert.ok(s.cycle)
 const x=plan.solve(Math.PI/2).moves[3].elements[12]
 assert.ok(Math.abs(x-(Math.hypot(.1,.02)-.12))<1e-9)
})
test('an off-centre force produces torque about a centred shaft and follows rotation',()=>{
 const parts=[part('shaft',[cyl(0,0)],[0,0,0]),pair[1]]
 const s=sweep(parts,inferMotion(parts).plans[0])
 const load:Load={...g,force:[0,10,0],offsetM:[.2,0,0]}
 assert.ok(Math.abs(response(s,start,load).applied-2)<1e-7)
 assert.ok(Math.abs(response(s,{q:Math.PI,speed:0},load).applied+2)<1e-7)
 assert.throws(()=>response(s,start,{...load,target:1}),/moving body/)
})
