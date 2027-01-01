import test from 'node:test'
import assert from 'node:assert/strict'
import type {Changes} from '../src/sdk/studio'
import {openStudy,registry,saveStudy} from '../src/sdk/studies'
import {spec,airDefaults,shopDefaults} from '../src/addins/duct/model'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {pressureCSV,reviewAir,reviewSizes} from '../src/addins/duct/air-review'
import {drawing} from '../src/addins/duct/site-plan'

test('v10 projects keep their geometry and rates without inventing hood or flow data',()=>{
 const d=launchDuct('?site=network')
 Object.assign(d.values,{teeRate:420,wyeRate:390,reducerRate:750,marginPct:25})
 const file=JSON.parse(saveStudy(spec,d))
 file.version=10
 const fields=registry(spec,d.id)
 for(const id in {...airDefaults,...shopDefaults}){
  delete file.values[id]
  assert.equal(fields.filter(f=>f.id===id&&f.target===d.id).length,1,id)
 }
 const loaded=launchDuct('?site=air',JSON.stringify(file))
 assert.deepEqual(loaded,d)
 assert.deepEqual(drawing(loaded),drawing(d))
 const {site,analysis}=reviewAir(loaded,{})
 assert.deepEqual(analysis!.missing,['B1 flow','B2 flow'])
 assert.equal(analysis!.critical,undefined)
 assert.match(reviewSizes(loaded,{},site!,analysis!).problem,/every outlet/)
 assert.throws(()=>pressureCSV(site!,analysis!),/Complete/)
 delete file.values.parent1
 assert.throws(()=>openStudy(spec,JSON.stringify(file)),/legacy/)
})

test('a three-hood preview keeps the measured route and produces the reopened pressure report',()=>{
 const d=launchDuct('?site=air'),initial=structuredClone(d)
 const {site,analysis}=reviewAir(d,{})
 assert.equal(site!.panels?.count,3)
 assert.equal(analysis!.totalFlow,1500)
 assert.equal(analysis!.critical,'B2')
 assert.equal(analysis!.paths[2].totalPa.toFixed(2),'98.37')
 const result=reviewSizes(d,{},site!,analysis!)
 assert.equal(result.problem,'')
 assert.equal(result.after!.paths[2].totalPa.toFixed(2),'32.44')
 assert.deepEqual(result.plan!.points,site!.points)
 assert.equal(result.plan!.length,site!.length)
 assert.deepEqual(d,initial)
 Object.assign(d.values,result.proposed)
 const {site:reloaded,analysis:report}=reviewAir(openStudy(spec,saveStudy(spec,d)),{})
 assert.deepEqual(report,result.after)
 const csv=pressureCSV(reloaded!,report!)
 assert.match(csv,/Total m³\/h",1500/)
 assert.match(csv,/T junction K",0.6/)
 assert.doesNotMatch(csv,/INR|margin|rate|₹/i)
})

test('invalid inputs and a hood that cannot accommodate a larger outlet prevent partial resizes',()=>{
 const d=launchDuct('?site=air')
 const invalid:Changes[]=[{air1:NaN},{flow:0},{throughK:-.4},{teeK:101},{darcy:Infinity},{target:0}]
 for(const bad of invalid){
  const {analysis,problem}=reviewAir(d,bad)
  assert.ok(problem)
  assert.equal(analysis,undefined)
 }
 const edits={hoodRim2:2.25}
 const {site,analysis}=reviewAir(d,edits)
 const result=reviewSizes(d,edits,site!,analysis!)
 assert.match(result.problem,/do not fit.*B2 hood/)
 assert.equal(result.proposed,undefined)
 assert.equal(d.values.hoodRim2,0)
 assert.equal(d.values.diameter,250)
})

test('missing K withholds pressure on both previews but leaves velocity sizing available',()=>{
 const d=launchDuct('?site=air')
 const edits={teeK:-1}
 const {site,analysis}=reviewAir(d,edits)
 const result=reviewSizes(d,edits,site!,analysis!)
 assert.ok(result.changed)
 for(const a of [analysis!,result.after!]){
  assert.deepEqual(a.missing,['T junction K'])
  assert.equal(a.critical,undefined)
  assert.throws(()=>pressureCSV(site!,a),/Complete/)
 }
})
