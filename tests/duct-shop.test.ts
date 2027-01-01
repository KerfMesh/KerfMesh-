import test from 'node:test'
import assert from 'node:assert/strict'
import {registry,saveStudy,openStudy} from '../src/sdk/studies'
import {spec,shopDefaults} from '../src/addins/duct/model'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {drawing} from '../src/addins/duct/site-plan'
import {fabricate} from '../src/addins/duct/fabrication'
import {cuttingPlan,cuttingCSV} from '../src/addins/duct/cutting'
import {shopDrawing} from '../src/addins/duct/fabrication-drawing'
import {sheetSVG,sheetDXF} from '../src/sdk/drawing-output'

test('v11 migration adds only the registered fabrication, sheet and plan parameters',()=>{
 const doc=launchDuct('?site=balance')
 const saved=JSON.parse(saveStudy(spec,doc))
 assert.equal(saved.version,12)
 saved.version=11
 const fields=registry(spec,doc.id)
 for(const id of Object.keys(shopDefaults)){
  delete saved.values[id]
  assert.equal(fields.filter(f=>f.id===id&&f.target===doc.id).length,1,id)
 }
 for(const start of ['pdf','fabrication'])assert.deepEqual(launchDuct('?site='+start,JSON.stringify(saved)),doc)
 delete saved.values.air1
 assert.throws(()=>openStudy(spec,JSON.stringify(saved)))
})

test('sheet comparison and drawing export share the same 26 IDs, preserving project and quote',()=>{
 const doc=launchDuct('?site=fabrication'),site=drawing(doc),before=saveStudy(spec,doc)
 assert.deepEqual(site.issues,[])
 const {parts}=fabricate(site.v,site)
 assert.equal(parts.length,26)
 const plan=cuttingPlan(site.v,parts)
 assert.deepEqual([plan.baseline.count,plan.optimized.count],[7,6])
 const csv=cuttingCSV(plan),schedule=shopDrawing(parts),svg=sheetSVG(schedule),dxf=sheetDXF(schedule)
 assert.equal(svg.match(/stroke-dasharray=/g)?.length,schedule.lines.filter(([l])=>l==='SEAM'||l.startsWith('BEND_')).length)
 for(const p of parts){
  assert.ok(svg.includes(p.id+'   /   ')&&dxf.includes(p.id+'   /   '),p.id)
  assert.ok(csv.includes(p.id),p.id)
 }
 assert.equal(saveStudy(spec,doc),before)
 Object.assign(doc.values,{shopTrim:10,shopK:.35,planVerify:4,shopGrain:'Locked'})
 const roundTrip=openStudy(spec,saveStudy(spec,doc))
 assert.deepEqual(roundTrip,doc)
 assert.equal(drawing(roundTrip).total,site.total)
 assert.throws(()=>cuttingPlan({...site.v,shopWidth:100},parts))
})

test('PDF link opens a plain 6 by 4 site with no file or sample attached',()=>{
 const doc=launchDuct('?site=pdf')
 assert.equal(doc.values.task,'Site drawing')
 assert.deepEqual([doc.values.width,doc.values.depth,doc.values.legCount],[6,4,0])
 assert.doesNotMatch(saveStudy(spec,doc),/blob:|%PDF|data:image/)
})
