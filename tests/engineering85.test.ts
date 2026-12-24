import assert from 'node:assert/strict'
import test from 'node:test'
import {responseCases,type TestCase} from '../src/sdk/response'
import {spec,solve} from '../src/addins/beam/model'
import {thermal,ventilation,daylight} from '../src/sdk/environment'
import {study,spec as climate} from '../src/addins/climate/model'
import {beamReport} from '../src/sdk/beam-report'

const near=(a:number,b:number,t=1e-8)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
const sample=solve({id:'pinned',values:spec.presets['Steel reference']})
const basic:TestCase={id:'step1',totalN:1000,horizontalN:30,sliderKg:10,
 pair:{first:'a',second:'b',coefficient:.2,source:'assumption'}}
test('pinned step response against the exact first-mode solution at every station',()=>{
 const r=responseCases(sample,[basic]).cases[0]
 const L=2,E=210e9,I=.05*.1**3/12,mu=.05*.1*7850
 const omega=Math.PI**2*Math.sqrt(E*I/mu)/L**2
 const peakM=1000*L**3/(Math.PI**3*E*I)
 near(r.modeHz,omega/(2*Math.PI));near(r.analyticalPeakM,peakM)
 near(r.strength.peakPa,1000*L*.05/(Math.PI*I),1e-6)
 assert.equal(r.strength.staticRatio,null)
 for(const s of r.history){
  const q=(1-Math.cos(omega*s.t))/2
  near(s.q,peakM*q,peakM*.00015)
  near(s.reactionN,1000*q,.15)
  near(s.residualN,0);near(s.energyJ,0)
 }
 assert.equal(r.history.length,257)
 for(let i=1;i<r.levels.length;i++){
  for(const key of ['maxErrorM','reactionErrorN','stressErrorPa'] as const)
   assert.ok(r.levels[i][key]<.27*r.levels[i-1][key])
  near(r.slider[i].errorM,r.slider[i-1].errorM/2,1e-15)
 }
})
test('separate bearing friction and cyclic limits, no inferred design lives',()=>{
 const peak=1000*2*.05/(Math.PI*(.05*.1**3/12))
 const limits={source:'test',peakPa:2*peak,alternatingPa:peak,meanPa:peak/2,cycles:1e5}
 const [one,two]=responseCases(sample,[{...basic,limits},{...basic,id:'b',horizontalN:10,limits:{...limits,meanPa:0}}]).cases
 near(one.strength.staticRatio!,.5);near(one.strength.fatigueRatio!,.5)
 assert.equal(two.strength.fatigueRatio,null)
 assert.ok(Math.abs(one.levels.at(-1)!.demand.staticRatio!-.5)<1e-7)
 const last=one.slider.at(-1)!
 near(last.frictionN,19.6133);near(last.exactM,.5*(30-19.6133)/10*one.periodS**2)
 assert.equal(two.slider.at(-1)!.travelM,0)
 assert.throws(()=>responseCases(sample,[basic,basic]))
 assert.throws(()=>responseCases(sample,[{...basic,pair:{...basic.pair,source:''}}]))
 assert.throws(()=>responseCases(sample,[{...basic,limits:{...limits,cycles:0}}]))
 assert.throws(()=>responseCases(sample,[{...basic,totalN:Infinity}]))
})
test('worker load cases are immutable snapshots, including the zero-force limit',()=>{
 const report=beamReport({revision:7,member:sample.input,refine:true})
 const [a,b]=report.transient!.cases
 near(2*a.analyticalPeakM,b.analyticalPeakM)
 assert.equal(report.transient!.geometry,null)
 assert.equal(report.transient!.document,'pinned')
 const zero=responseCases(sample,[{...basic,totalN:0}]).cases[0]
 assert.ok(zero.history.every(s=>s.reactionN===0&&s.q===0&&s.stressPa===0))
})
test('environment boundary cases, conduction sign, uncertainty and series resistance',()=>{
 const layer={thicknessM:.1,conductivityWmK:.2,source:'example'}
 const q=thermal([layer,layer],10,-20,.1)
 near(q.heatW.estimate,-200);near(q.heatW.low,-220);near(q.heatW.high,-180)
 near(study({id:'ref',values:climate.defaults}).wall.watts,400)
 assert.throws(()=>thermal([],1,1,0));assert.throws(()=>thermal([layer],1,1,2))
})
test('flow agrees with independent pressure bisection, sky integral with disc solid angle',()=>{
 const c={diameterM:.2,lengthM:10,density:1.2,darcy:.02,bends:0,elbowK:0,endK:1,flowM3s:.2}
 const air=ventilation(c,100,.2,.1)
 let l=0,h=.2
 for(let i=0;i<60;i++){
  const flow=(h+l)/2
  if(1.2*(flow/(Math.PI*.01))**2>100*(1-(flow/.2)**2))h=flow
  else l=flow
 }
 near(air.point.flowM3s,l);near(air.residualPa,0)
 assert.ok(air.flowM3s.low<l&&air.flowM3s.high>l)
 assert.throws(()=>ventilation(c,0,0,0))
 const sky=daylight(1,2,.7,10000,.1)
 near(sky.illuminanceLux.estimate,1400)
 near(sky.illuminanceLux.low,1260);near(sky.illuminanceLux.high,1540)
 assert.ok(sky.levels.at(-1)!.errorLux<.02)
 near(daylight(1,1,1,1000,0).illuminanceLux.estimate,500)
 assert.throws(()=>daylight(1,0,1,1000,.1));assert.throws(()=>daylight(1,1,1.1,5,0))
})
