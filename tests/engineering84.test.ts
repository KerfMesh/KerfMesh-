import assert from 'node:assert/strict'
import test from 'node:test'
import {balance} from '../src/sdk/stability'
import {onset} from '../src/sdk/support'
import {sample,change,decode,serialize,validate} from '../src/addins/interior/design'
import {diagnose} from '../src/addins/interior/stability'
import {spec as beam,solve} from '../src/addins/beam/model'
import {beamReport,materialRecord,stressField} from '../src/sdk/beam-report'
import {openStudy,saveStudy} from '../src/sdk/studies'
import {checkRates} from '../src/addins/duct/rules'
import {spec as duct,run} from '../src/addins/duct/model'
const near=(a:number,b:number,t=1e-8)=>assert.ok(Math.abs(a-b)<=t,a+' vs '+b)
const base={massKg:60,gravityMps2:9.8,spanX:3,spanZ:2,yawRad:0,comX:0,comZ:0,heightM:3,friction:.62}
test('independent LibreTexts worked example, 60 kg crate under horizontal push at 3 m',()=>{
 // Engineering Mechanics – Statics, Slipping and Tipping, p.125. Reference uses weight 588 N.
 const r=onset(base,0)
 near(r.tipN!,294);near(r.slideN,364.56);assert.equal(r.mode,'Tip')
 for(const [forceX,status] of [[293,'inside'],[294,'edge'],[295,'outside']] as const)
  assert.equal(balance({...base,forceX,forceZ:0}).status,status)
 const threshold=balance({...base,forceX:294,forceZ:0})
 near(threshold.across.left,0);near(threshold.across.right,588)
})
test('independent world-frame moment summation at all four support edges for rotated and eccentric loads',()=>{
 const W=588
 for(let degrees=0;degrees<360;degrees+=15)for(const x of [-.6,.25])for(const z of [-.2,.3])
 for(let i=0;i<=10;i++){
  const yawRad=degrees*Math.PI/180,c=Math.cos(yawRad),s=Math.sin(yawRad)
  const forceX=64*i-300,forceZ=104-23*i
  const r=balance({...base,comX:x,comZ:z,yawRad,forceX,forceZ})
  // Independently solve moment equilibrium around each world-space edge.
  const mass=[x*c-z*s,x*s+z*c]
  const pairs=[[r.across,3,c,s],[r.along,2,-s,c]] as const
  for(const [pair,span,u,v] of pairs){
   for(const sign of [-1,1]){
    const fromEdge=(mass[0]-sign*u*span/2)*u+(mass[1]-sign*v*span/2)*v
    const moment=fromEdge*W+3*(u*forceX+v*forceZ)
    near(moment+sign*span*(sign===1?pair.left:pair.right),0)
   }
  }
 }
})
test('contact provenance survives save and reopen, edits invalidate stale values and no source implies no rating',()=>{
 const doc=sample(),p=doc.parts[0]
 change(doc,{'sideboard.contactSource':'Mass note M1, floor F2 rev 3'})
 const copy=decode(serialize(doc))
 const report=diagnose(copy.parts[0],.1)
 assert.equal(report.contact.source,p.contactSource)
 assert.equal(report.contact.verification,'Unverified')
 assert.equal(report.current.cases.length,5)
 near(report.current.cases[0].input.comZ,.1*7/48)
 near(report.current.cases[0].reactionsN!.x[0],48*9.80665/2)
 assert.equal(report.current.cases[1].reactionsN,null)
 change(doc,{'sideboard.friction':.4})
 assert.equal(diagnose(p).contact.source,null)
 p.contactSource='x'.repeat(121);assert.throws(()=>validate(doc))
 assert.throws(()=>diagnose({...p,contactSource:'',mass:NaN}))
 const old=JSON.parse(serialize(copy));delete old.parts[0].contactSource
 assert.equal(diagnose(decode(JSON.stringify(old)).parts[0]).contact.source,null)
})
test('material card matches nominal published properties only when both values and identity agree',()=>{
 const d=openStudy(beam);Object.assign(d.values,beam.presets['Steel reference'])
 const r=solve(d),m=materialRecord(r)
 assert.equal(m.references.length,2);near(m.modulusPa,210000000000);near(m.densityKgM3,7850)
 near(r.massKg,78.5)
 near(r.reactionsN[0],500+78.5*9.80665/2)
 assert.equal(m.capacity,null)
 d.values.density=7800;assert.equal(materialRecord(solve(d)).status,'Reference values changed')
 d.values.density=7850;d.values.modulus=200;assert.equal(materialRecord(solve(d)).references.length,0)
 d.values.source='Custom';assert.equal(materialRecord(solve(d)).status,'Unverified inputs')
})
test('third-point reference, stress signs, neutral axis, outer fibre moment and worker provenance',()=>{
 const r=solve({id:'ref-9',values:beam.presets['Third points']})
 const result=beamReport({member:r.input,revision:5,refine:true})
 const q=result.stress!,index=q.stationsM.indexOf(3)
 assert.equal(q.document,'ref-9');assert.equal(result.revision,5)
 assert.equal(q.material.source,r.input.card.source)
 near(q.maximumPa,18e6);near(q.fibres[0].stressPa[index],-18e6)
 near(q.fibres[8].stressPa[index],18e6);near(q.fibres[2].stressPa[index],-9e6)
 assert.ok(q.fibres[4].stressPa.every(n=>n===0))
 assert.ok(q.fibres.every(f=>f.stressPa[0]===0&&f.stressPa.at(-1)===0))
 assert.deepEqual(q,stressField(r))
 near(r.sag.downM*1000,15.525);near(r.bending.bendingNm,30000)
 const empty=solve({id:'empty',values:{...beam.defaults,loadA:0,weight:'Exclude'}})
 assert.ok(stressField(empty).fibres.every(row=>row.stressPa.every(x=>x===0)))
})
const fan=(flowM3s:number)=>({flowM3s,pressurePa:120,meetsDemand:true,curve:'Example'})
test('published England 2021 intermittent table in L/s, equality and thresholds',()=>{
 const [eng]=checkRates(.015,fan(.015),true)
 assert.equal(eng.id,'ENG-F1-2021-1.1')
 assert.deepEqual(eng.rows.map(x=>x.value),[30,60,30,15,6])
 for(const [i,m3h] of [108,216,108,54,21.6].entries())near(eng.rows[i].requiredM3s*3600,m3h)
 assert.equal(eng.rows[3].outcome,'Model reaches flow reference')
 assert.equal(eng.rows[0].outcome,'Fan estimate below reference')
 assert.equal(checkRates(.014,fan(.015),true)[0].rows[3].outcome,'Demand below reference')
 assert.equal(checkRates(.016,fan(.015),true)[0].rows[3].outcome,'Fan below design demand')
})
test('IRC M1505.4.4 in cfm, full conversion and listing requirement survive comparison',()=>{
 const irc=checkRates(.2,fan(.3),true)[1]
 assert.equal(irc.id,'IRC-2021-M1505.4.4')
 assert.deepEqual(irc.rows.map(x=>x.value),[100,25,50,20])
 for(const [i,m3h] of [169.901079552,42.475269888,84.950539776,33.9802159104].entries())
  near(irc.rows[i].requiredM3s*3600,m3h)
 assert.equal(irc.rows[0].listingPa,null)
 assert.match(irc.rows[2].outcome,/listed/);near(irc.rows[3].listingPa!,62.2)
})
test('no fan or unresolved supports withhold flow verdicts and margins',()=>{
 for(const pack of checkRates(.3,undefined,true))for(const row of pack.rows){
  assert.equal(row.marginM3s,null);assert.equal(row.outcome,'Fan data missing')
 }
 const d=openStudy(duct);Object.assign(d.values,{level:1.95,beamW:6})
 for(const pack of run(d).rules)for(const row of pack.rows){
  assert.equal(row.marginM3s,null);assert.match(row.outcome,/Resolve/)
 }
 assert.throws(()=>checkRates(NaN,fan(1),true))
 assert.throws(()=>checkRates(.3,fan(-1),true))
})
test('independent pressure balance, elbow schedule, and room changes regenerate the report',()=>{
 const d=openStudy(duct),r=run(d)
 assert.equal(r.fittings.length,2)
 const speed=750/3600/(Math.PI*.125**2),q=.6*speed**2
 near(r.loss.totalPa,q*(.02*7.402/.25+2*.35+1))
 near(r.loss.fittingsPa,r.fittings.reduce((t,e)=>t+e.lossPa,0)+q)
 assert.equal(r.fittings[0].outlet,r.fittings[1].inlet)
 const f=r.fan!
 near(200*(1-(3600*f.flowM3s/1250)**2),r.loss.totalPa*(3600*f.flowM3s/750)**2)
 Object.assign(d.values,{fromZ:.5,toZ:.5,depth:5})
 const next=run(openStudy(duct,saveStudy(duct,d)))
 assert.equal(next.fittings.length,0);assert.equal(next.route.lengthM,5)
 assert.notEqual(next.rules[0].operatingM3s,r.rules[0].operatingM3s)
})
