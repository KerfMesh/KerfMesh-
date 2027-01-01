import test from 'node:test'
import assert from 'node:assert/strict'
import {analyzeAir} from '../src/addins/duct/air-network'
import {velocityPlan,velocitySections} from '../src/addins/duct/air-velocity'
import {sizeAir} from '../src/addins/duct/air-sizing'
import {branchEdit,resizeEdit} from '../src/addins/duct/network'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {drawing} from '../src/addins/duct/site-plan'

test('velocity follows the physical order of same-span taps, retaining flow continuity and exact target equality',()=>{
 const doc=launchDuct('?site=start')
 Object.assign(doc.values,{legCount:1,span1:4,way1:'Right',wallGap:1400,profile:'Square sheet',ductWidth:200,flow:576,
  air1:216,air2:144,target:5.5},branchEdit(1,1,'T','Right',3,1.5,100,100),branchEdit(2,1,'Y','Left',1,1,100,100))
 const site=drawing(doc),analysis=analyzeAir(site)
 assert.equal(analysis.critical,undefined) // Fitting data isn't needed for velocity.
 const rows=velocitySections(site,analysis)
 assert.deepEqual(rows.map(r=>[r.label,r.flow,+r.speedMps.toFixed(2),r.over]),[
  ['S1',936,6.5,true],['S1 after B2',792,5.5,false],['S1 after B1',576,4,false],['B1',216,6,true],['B2',144,4,false]])
 assert.deepEqual(rows[0].path[1],rows[4].path[0])
 assert.deepEqual(rows[1].path[1],rows[3].path[0])
 assert.equal(rows[0].flow,rows[1].flow+rows[4].flow)
 assert.equal(rows[1].flow,rows[2].flow+rows[3].flow)
 assert.deepEqual(site.branches.map(b=>b.id),['B1','B2'])
})

test('a widening transition reports its smaller-port peak before the straight section',()=>{
 const doc=launchDuct('?site=join')
 Object.assign(doc.values,{legCount:2,span2:1,profile:'Square sheet',ductWidth:150,flow:486,target:5},resizeEdit(2,300,300))
 const site=drawing(doc)
 const [first,taper,last]=velocitySections(site,analyzeAir(site))
 assert.equal(taper.label,'S2 taper')
 assert.equal(taper.speedMps,first.speedMps)
 assert.equal(taper.over,true)
 assert.equal(last.over,false)
 assert.equal(last.speedMps,taper.speedMps/4)
 assert.deepEqual(taper.path[0],first.path[1])
 assert.deepEqual(taper.path[1],last.path[0])
 assert.ok(Math.abs(taper.path[1][0]-taper.path[0][0]-.3)<1e-6)
})

test('new sizes, missing flows and changed design demands invalidate old velocity readings',()=>{
 const doc=launchDuct('?site=air')
 const site=drawing(doc),a=analyzeAir(site)
 const old=velocitySections(site,a)
 assert.ok(old.some(r=>r.over))
 assert.equal(old.filter(r=>r.drop).length,3)
 const plan=velocityPlan(site,old)
 assert.equal(plan.lines.filter(l=>l.ring).length,3)
 assert.ok(plan.tags.some(l=>l.value==='B2 7.92'))
 Object.assign(doc.values,sizeAir(site,a.spans).changes)
 const resized=drawing(doc)
 assert.deepEqual(velocitySections(resized,a),[])
 const next=analyzeAir(resized),rows=velocitySections(resized,next)
 assert.equal(rows.length,old.length)
 assert.ok(rows.every(r=>!r.over))
 assert.equal(Math.max(...rows.map(r=>r.speedMps)).toFixed(2),'4.96')
 Object.assign(doc.values,{air1:350,air2:400})
 assert.deepEqual(velocitySections(drawing(doc),next),[])
 doc.values.air1=0
 const missing=drawing(doc)
 assert.deepEqual(velocitySections(missing,analyzeAir(missing)),[])
})

test('vertical spans get a plan marker and a blower run uses the combined demand',()=>{
 const doc=launchDuct('?site=join')
 Object.assign(doc.values,{legCount:2,way2:'Down',span2:.5,air1:225,blower:'Outside wall',exitWall:'Back',fanReach:1},
  branchEdit(1,1,'T','Right',.75,1,125,125))
 const site=drawing(doc),a=analyzeAir(site)
 assert.deepEqual(site.issues,[])
 const rows=velocitySections(site,a),plan=velocityPlan(site,rows)
 assert.equal(rows[0].label,'Fan')
 assert.equal(rows[0].flow,a.totalFlow)
 assert.equal(rows[0].speedMps,rows[1].speedMps)
 assert.ok(plan.lines.find(l=>l.r.label==='S2 down')?.ring)
 assert.ok(plan.room.y>10)
})
