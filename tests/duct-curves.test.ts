import test from 'node:test'
import assert from 'node:assert/strict'
import {compareFans,fanEdition,referenceDensity} from '../src/addins/duct/fan-curves'
import {ratings} from '../src/addins/duct/selection'
import {displayFlow} from '../src/addins/duct/air-fields'
import {reviewAir,reviewSizes} from '../src/addins/duct/air-review'
import {launchDuct} from '../src/addins/duct/pipe-edit'

const cfm=1.69901079552,inch=249.08891,hp=745.699872
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)

test('three STXD catalogue samples preserve CFM, static pressure and paired brake horsepower',()=>{
 assert.equal(fanEdition,'March 2022')
 assert.equal(referenceDensity,1.2)
 // S&P USA STXD_STXDe-Catalog_03302022, PDF pages 11–12, intermediate and last samples.
 const samples=[
  [11,1/4,.25,591,.08],[11,1/3,1,507,.21],[12,1/2,.875,863,.26]
 ]
 for(const [i,[page,motor,pressure,q,bhp]] of samples.entries()){
  const result=compareFans(q*cfm,pressure*inch,1.2)
  const r=result.rows.find(row=>row.name===ratings[i].name)!
  assert.equal(r.page,page)
  assert.equal(r.motorHP,motor)
  assert.equal(r.points.length,ratings[i].cfm.length)
  for(const [j,p] of r.points.entries()){
   assert.ok(Number.isFinite(p.shaftW)&&p.shaftW>0)
   near(p.flow,ratings[i].cfm[j]*cfm)
   near(p.pa,j*inch/8)
   if(j)assert.ok(r.points[j-1].flow>p.flow)
  }
  assert.equal(r.status,'match')
  near(displayFlow(r.available!,'CFM'),q)
  near(r.operating!.flow,q*cfm)
  near(r.operating!.pa,pressure*inch)
  near(r.operating!.shaftW,bhp*hp)
 }
})

test('interpolates both the duty and independent system intersection inside the curve',()=>{
 // 1000 rpm. Halfway from 0.125 to 0.250 in w.g. is 658.5 CFM and 0.075 BHP.
 // Construct a different design point on that same quadratic system.
 const crossing=.1875*inch,flow=600*cfm,pressure=crossing*(600/658.5)**2
 const row=compareFans(flow,pressure,1.2).suggested!
 assert.equal(row.price,'fan10Low')
 near(row.available!,(726-135*(pressure/(inch/8)-1))*cfm)
 near(row.operating!.flow,658.5*cfm)
 near(row.operating!.pa,crossing)
 near(row.operating!.shaftW,.075*hp)
 assert.ok(row.available!>row.operating!.flow&&row.operating!.flow>flow)
})

test('free delivery is supported but neither duty nor operating point may be extrapolated',()=>{
 const free=compareFans(1000,0,1.2).suggested!
 near(free.available!,838*cfm)
 near(free.operating!.pa,0)
 const high=compareFans(1500,inch+1e-6,1.2)
 assert.equal(high.suggested,undefined)
 assert.ok(high.rows.every(r=>r.status==='outside'&&r.available===undefined))
 // 10 m³/h at 40 Pa is so restrictive that every crossing lies past published data.
 const limited=compareFans(10,40,1.2)
 assert.equal(limited.suggested,undefined)
 assert.ok(limited.rows.every(r=>r.status==='outside'&&r.available!>10&&!r.operating))
 const large=compareFans(3000,50,1.2)
 assert.equal(large.suggested,undefined)
 assert.ok(large.rows.every(r=>r.status==='short'&&r.operating!.flow<3000))
})

test('density scales pressure and brake power at fixed rpm and excludes motor overload',()=>{
 const normal=compareFans(1000,50,1.2).suggested!
 const lighter=compareFans(1000,37.5,.9).suggested!
 near(lighter.operating!.flow,normal.operating!.flow)
 near(lighter.operating!.pa,normal.operating!.pa*.75)
 near(lighter.operating!.shaftW,normal.operating!.shaftW*.75)
 const heavy=compareFans(1400,240,2)
 const overloaded=heavy.rows.find(r=>r.price==='fan10High')!
 assert.ok(overloaded.available!>1400)
 assert.ok(overloaded.operating!.shaftW>hp/3)
 assert.equal(overloaded.status,'overload')
 assert.equal(heavy.suggested!.price,'fan12')
})

test('invalid duty data cannot silently produce a fan choice',()=>{
 for(const [flow,pa,rho] of [[NaN,0,1],[0,45,1],[-1,0,1],[1,Infinity,1],[1,-10,1],[500,1,0],[500,1,2.1],[1,5,NaN]]){
  const c=compareFans(flow,pa,rho)
  assert.ok(c.issue)
  assert.equal(c.rows.length,0)
  assert.equal(c.suggested,undefined)
 }
})

test('network screening uses complete combined flow and updates the working point after resizing',()=>{
 const d=launchDuct('?site=air')
 const {site,analysis}=reviewAir(d,{})
 const next=reviewSizes(d,{},site!,analysis!).after!
 for(const [i,a] of [analysis!,next].entries()){
  const pa=a.paths.find(p=>p.id===a.critical)!.totalPa
  const c=compareFans(a.totalFlow,pa,site!.v.rho)
  assert.deepEqual(c.rows.filter(r=>r.status==='match').map(r=>r.price),['fan10High','fan12'])
  const op=c.suggested!.operating!
  near(op.pa,pa*(op.flow/a.totalFlow)**2)
  assert.equal(op.flow.toFixed(2),i?'2049.09':'1738.30')
  assert.equal(c.rows.find(r=>r.price==='fan10Low')!.status,i?'short':'outside')
 }
 assert.equal(d.values.fanChoice,'Compare')
})
