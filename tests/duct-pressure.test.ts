import test from 'node:test'
import assert from 'node:assert/strict'
import {analyzeAir} from '../src/addins/duct/air-network'
import {branchEdit,resizeEdit} from '../src/addins/duct/network'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {drawing} from '../src/addins/duct/site-plan'

function near(actual:number,expected:number){
 assert.ok(Math.abs(actual-expected)<1e-8,actual+' vs '+expected)
}
function trunk(){
 const doc=launchDuct('?site=start')
 Object.assign(doc.values,{legCount:2,span1:4,span2:1,way1:'Right',way2:'Right',wallGap:1400,
  profile:'Square sheet',ductWidth:200,flow:576,rho:1.2,darcy:.02,terminal:.5,elbow:.5})
 return doc
}
function branches(){
 const doc=trunk()
 // Slot order is deliberately opposite to physical order along S1.
 Object.assign(doc.values,branchEdit(1,1,'T','Right',3,1.5,100,100),branchEdit(2,1,'Y','Left',1,1,100,100),
  {air1:216,air2:144,throughK:.3,teeK:.6,wyeK:.25,additionalPa:4})
 return doc
}

test('HOOD_CANOPY reference gives 5.25 Pa friction plus 9 Pa at a single 0.60 elbow',()=>{
 const d=trunk()
 Object.assign(d.values,{profile:'Rectangular sheet',ductWidth:400,ductHeight:300,flow:2160,wallGap:475,
  span1:3,span2:3,way2:'Front',elbow:.6,terminal:0})
 const r=analyzeAir(drawing(d))
 assert.deepEqual(r.missing,[])
 assert.equal(r.critical,'Main')
 assert.equal(r.totalFlow,2160)
 const [p]=r.paths
 near(p.peakMps,5)
 near(p.straightPa,5.25)
 near(p.fittingsPa,9)
 near(p.totalPa,14.25)
})
test('ordered taps change the remaining flow at each station; the longest pressure path wins',()=>{
 const site=drawing(branches()),original=structuredClone(site)
 const r=analyzeAir(site)
 assert.deepEqual(site,original)
 assert.deepEqual(r.missing,[])
 assert.equal(r.totalFlow,936)
 assert.deepEqual(r.spans.map(l=>[l.id,l.flow]),[['S1',936],['S2',576],['B1',216],['B2',144]])
 // 200 mm square trunk velocities 6.5 → 5.5 → 4 m/s, so dynamic pressures
 // are 25.35, 18.15 and 9.60 Pa over 1, 2 and 2 m. Friction factor / D = 0.1/m.
 // 100 mm side ducts run at 4 and 6 m/s, giving 9.6 and 21.6 Pa.
 const [main,t,y]=r.paths
 assert.deepEqual(r.paths.map(p=>p.id),['Main','B1','B2'])
 near(main.straightPa,8.085)
 near(main.fittingsPa,13.125)
 near(main.totalPa,25.21)
 near(y.straightPa,4.455)
 near(y.fittingsPa,7.2)
 near(y.totalPa,15.655)
 near(t.straightPa,12.645)
 near(t.fittingsPa,29.205)
 near(t.totalPa,45.85)
 assert.equal(r.critical,'B1')
 for(const path of r.paths)near(path.additionalPa,4)
})
test('a 300 mm transition uses the smaller port velocity and replaces straight length',()=>{
 const d=trunk()
 Object.assign(d.values,resizeEdit(2,100,100),{span1:1,flow:144,transitionK:.5,terminal:0})
 const [path]=analyzeAir(drawing(d)).paths
 near(path.peakMps,4)
 near(path.straightPa,1.404)
 near(path.fittingsPa,4.8)
 near(path.totalPa,6.204)
})
test('two hoods include distinct vertical drops, one elbow each and one shared blower route',()=>{
 const d=trunk()
 Object.assign(d.values,{legCount:1,span1:3,station:'Hood',hoodStyle:'Box',hoodLength:800,hoodDepth:700,
  rimLevel:2,hoodOn1:'On',hoodRim1:1.9,flow:432,air1:144,throughK:.3,teeK:.6,
  blower:'Outside wall',exitWall:'Back',fanReach:1},branchEdit(1,1,'T','Right',1.5,1.5,100,100))
 const site=drawing(d)
 assert.equal(site.branchHoods[0].drop,.45)
 assert.equal(site.equipment?.drop,.35)
 const result=analyzeAir(site)
 assert.deepEqual(result.missing,[])
 assert.equal(result.totalFlow,576)
 // 2.5 m to fan and 1.5 m to the tap run at 4 m/s. Main continues at 3 m/s.
 const [main,side]=result.paths
 near(main.straightPa,4.839)
 near(main.fittingsPa,11.82)
 near(side.straightPa,7.584)
 near(side.fittingsPa,20.16)
})
test('only required loss coefficients block a complete pressure estimate; zero is explicit',()=>{
 const d=branches()
 Object.assign(d.values,{teeK:-1,wyeK:-1,throughK:-1,transitionK:-1},resizeEdit(2,150,150))
 const r=analyzeAir(drawing(d))
 assert.equal(r.critical,undefined)
 assert.equal(r.spans.length,4)
 assert.deepEqual(r.missing.sort(),['T junction K','Y junction K','Straight-through K','Transition K'].sort())
 Object.assign(d.values,{teeK:0,wyeK:0,throughK:0,transitionK:0})
 assert.ok(analyzeAir(drawing(d)).critical)
 d.values.teeK=101
 assert.deepEqual(analyzeAir(drawing(d)).missing,['T junction K'])
})
test('missing demand or a blocked route withholds both sizing flows and path totals',()=>{
 const doc=branches()
 for(const air1 of [0,NaN,-1]){
  doc.values.air1=air1
  const r=analyzeAir(drawing(doc))
  assert.deepEqual(r.missing,['B1 flow'])
  assert.equal(r.totalFlow,0)
  assert.deepEqual(r.paths,[])
  assert.deepEqual(r.spans,[])
 }
 Object.assign(doc.values,{air1:216,column:'On',columnX:2.7,columnZ:1.5})
 const r=analyzeAir(drawing(doc))
 assert.match(r.missing.join(' '),/Column/)
 assert.equal(r.paths.length,0)
 assert.equal(r.spans.length,0)
 assert.equal(r.critical,undefined)
})
