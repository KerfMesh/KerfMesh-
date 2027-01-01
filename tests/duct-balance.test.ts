import test from 'node:test'
import assert from 'node:assert/strict'
import {balanceAir} from '../src/addins/duct/air-balance'
import {analyzeAir} from '../src/addins/duct/air-network'
import {branchEdit} from '../src/addins/duct/network'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {drawing,type Site} from '../src/addins/duct/site-plan'

function near(n:number,expected:number){
 assert.ok(Math.abs(n-expected)<1e-8,n+' vs '+expected)
}
function fixture(){
 const d=launchDuct('?site=start')
 Object.assign(d.values,{legCount:1,span1:2.75,way1:'Right',wallGap:1700,profile:'Square sheet',
  ductWidth:200,rho:1.2,darcy:.02,terminal:0,teeK:0,throughK:0,additionalPa:4,flow:288,air1:288,air2:288},
  branchEdit(1,1,'T','Right',1.75,1,200,200),branchEdit(2,1,'T','Left',1,1,200,200))
 return d
}
function verify(s:Site){
 const a=analyzeAir(s),result=balanceAir(s,a)
 assert.equal(result.issue,undefined)
 const v={...s.v},values:Record<string,unknown>=v
 let sum=0
 for(const r of result.rows){
  assert.ok(r.unbalancedFlow!>0)
  sum+=r.unbalancedFlow!
  values[r.id==='Main'?'flow':'air'+r.id.slice(1)]=r.unbalancedFlow
  const area=r.id==='Main'?s.tip.areaM2:s.branches.find(b=>b.id===r.id)!.p.areaM2
  const q=s.v.rho/2*(r.flow/(3600*area))**2
  near(a.paths.find(p=>p.id===r.id)!.totalPa+r.trimK*q,result.dutyPa!)
  near(r.balancedPa,result.dutyPa!)
 }
 near(sum,a.totalFlow)
 // Feed the predicted open distribution back through the original pressure model.
 const open=analyzeAir({...s,v})
 for(const p of open.paths)near(p.totalPa,open.paths[0].totalPa)
 return result
}

test('shared losses and reversed tap order give a hand-calculated open split and terminal trim',()=>{
 const s=drawing(fixture()),saved=structuredClone(s)
 const {rows,dutyPa}=verify(s)
 // Downstream two 1 m legs in parallel are equivalent to 0.25 m at their
 // combined flow. Plus 0.75 m to the first tap this matches B2's 1 m leg.
 assert.deepEqual(rows.map(r=>r.id),['Main','B1','B2'])
 near(rows[0].unbalancedFlow!,216)
 near(rows[1].unbalancedFlow!,216)
 near(rows[2].unbalancedFlow!,432)
 // Design speeds 6 → 4 → 2 m/s. 4 Pa fixed + 2.16 common + 0.72 + 0.24.
 near(dutyPa!,7.12)
 near(rows[0].trimPa,0)
 near(rows[1].trimPa,0)
 near(rows[2].trimPa,.72)
 near(rows[2].trimK,.3)
 assert.deepEqual(s,saved)
})

test('equivalent terminal resistance recovers design flows, independent of common losses',()=>{
 const d=fixture()
 Object.assign(d.values,{span1:2,throughK:.3,parent1:0,flow:432,air2:432})
 const {rows}=verify(drawing(d))
 // Equal areas, total K 0.4 on the Main tail against 0.1 on B2.
 near(rows[0].unbalancedFlow!,288)
 near(rows[1].unbalancedFlow!,576)
 near(rows[1].trimK,.3)
 // Add the proposed resistance to the sole branch and increase common losses.
 Object.assign(d.values,{teeK:rows[1].trimK,additionalPa:500})
 for(const r of verify(drawing(d)).rows){
  near(r.unbalancedFlow!,432)
  near(r.trimPa,0)
 }
})

test('mixed diameters, transitions and hood drops use outlet velocity, including after edits',()=>{
 const d=launchDuct('?site=air')
 const result=verify(drawing(d))
 near(result.dutyPa!,98.37360030472493)
 near(result.rows[0].trimK,1.2033747164444453)
 near(result.rows[1].trimK,3.042678616)
 near(result.rows[2].trimK,0)
 d.values.air1=600
 const changed=verify(drawing(d))
 assert.notEqual(changed.dutyPa,result.dutyPa)
 assert.notEqual(changed.rows[0].unbalancedFlow,result.rows[0].unbalancedFlow)
})

test('a full set of eight T and Y takeoffs conserves fan flow and equalizes all nine paths',()=>{
 const d=launchDuct('?site=start')
 Object.assign(d.values,{width:15,depth:6,legCount:1,span1:12,way1:'Right',wallGap:2700,
  flow:432,terminal:0,teeK:.05,wyeK:.45,throughK:.3})
 for(let i=1;i<=8;i++){
  const size=120+i*10
  Object.assign(d.values,branchEdit(9-i,1,i%2?'Y':'T',i%3?'Left':'Right',i*1.25,1,size,size),{['air'+(9-i)]:125+i*30})
 }
 assert.equal(verify(drawing(d)).rows.length,9)
})

test('a single run needs no balancing and missing or invalid inputs withhold the split',()=>{
 const single=verify(drawing(launchDuct('?site=join')))
 assert.equal(single.rows[0].unbalancedFlow,single.rows[0].flow)
 assert.equal(single.rows[0].trimK,0)
 const d=fixture(),site=drawing(d),a=analyzeAir(site)
 for(const edit of [{teeK:-1},{teeK:0,air1:0}]){
  Object.assign(d.values,edit)
  const incomplete=drawing(d),result=balanceAir(incomplete,analyzeAir(incomplete))
  assert.ok(result.issue)
  assert.deepEqual(result.rows,[])
  assert.equal(result.dutyPa,undefined)
  if(edit.air1===0)assert.deepEqual(balanceAir(incomplete,a).rows,[])
 }
 // Degenerate lateral with zero resistance cannot justify a predicted flow.
 const branch=a.paths[1]
 branch.tapPa=branch.straightPa+branch.fittingsPa
 const unknown=balanceAir(drawing(fixture()),a)
 assert.match(unknown.issue!,/resistance/)
 assert.ok(unknown.rows.every(r=>r.unbalancedFlow===undefined))
})
