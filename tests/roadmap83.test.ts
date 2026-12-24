import test from 'node:test'
import assert from 'node:assert/strict'
import {DocumentService} from '../src/sdk/documents'
import {openStudy,studyAdapter,saveStudy} from '../src/sdk/studies'
import {beamReport,bendingModes,convergence} from '../src/sdk/beam-report'
import {solve,spec as beam} from '../src/addins/beam/model'
import {build,spec as cabinet} from '../src/addins/cabinet/model'
import {compareStock,board,stockCSV,shelfCases} from '../src/addins/cabinet/compare'
import {run,spec as duct} from '../src/addins/duct/model'
import {scheduleCSV} from '../src/addins/duct/hangers'
function near(a:number,b:number,tol=1e-9){assert.ok(Math.abs(a-b)<=tol, a+' vs '+b)}
const base=()=>build(openStudy(cabinet))
test('single shelf reactions balance the board and payload in five separate cases',()=>{
 const {cases:c,shelf}=base(),m=shelf!.analysis!
 const [empty,left,centre,right,spread]=c!.rows
 near(empty.leftN,m.massKg*9.80665/2)
 near(left.leftN-empty.leftN,10*9.80665*.75)
 near(left.leftN,right.rightN)
 near(left.atMm+right.atMm,m.input.spanM*1000)
 near(centre.sagMm,m.sag.downM*1000)
 near((spread.sagMm-empty.sagMm)/(centre.sagMm-empty.sagMm),5/8)
 assert.equal(c!.left,left);assert.equal(c!.right,right);assert.equal(c!.sag,centre)
 for(const r of c!.rows){near(r.residualN,0);near(r.residualNm,0)}
})
test('shelf alternatives clear at zero shelves and do not count loads twice',()=>{
 const d=openStudy(cabinet)
 d.values.load=0
 const r=build(d)
 assert.equal(new Set(r.cases!.rows.map(c=>c.sagMm)).size,1)
 assert.throws(()=>shelfCases(r.shelf!.analysis!.input,NaN))
 d.values.shelves=0
 assert.equal(build(d).cases,undefined)
})
test('sheet prices rank complete jobs, deduplicate offers and withhold incomplete totals',()=>{
 const {v,panels}=base()
 const small={stockW:500,stockH:500,sheetPrice:1}
 const cheap={stockW:1830,stockH:1220,sheetPrice:1200}
 const req={values:v,parts:panels.parts,offers:[small,cheap,cheap,board(v)]}
 const report=compareStock(req)
 assert.equal(report.current,490000)
 assert.equal(report.rows[0].sheets,3)
 assert.equal(report.rows[0].totalPaise,360000)
 assert.equal(report.rows[0].example,false)
 assert.equal(report.rows.filter(r=>r.stock.stockW===1830).length,1)
 assert.equal(report.rows.at(-1)!.totalPaise,null)
 assert.equal(report.rows.at(-1)!.missing.length,panels.parts.length)
 assert.match(stockCSV(report),/Area estimate/)
 assert.throws(()=>compareStock({...req,offers:[...req.offers,cheap]}))
 assert.throws(()=>compareStock({...req,offers:[{...cheap,sheetPrice:Infinity}]}))
})
test('stock comparison uses actual grain, trim, rate rounding and the current cut list',()=>{
 const {v,panels}=base()
 const parts=[{id:'test',widthMm:500,heightMm:900,edgeMm:0}]
 const req={values:{...v,stockW:1000,stockH:510,sheetPrice:10.239},parts,offers:[]}
 const current=()=>compareStock(req).rows.find(r=>r.current)!
 assert.equal(current().totalPaise,1024)
 near(current().wasteM2!,.06)
 req.values.grain='Locked';assert.equal(current().sheets,null)
 req.values.grain='Free';req.values.margin=6;assert.equal(current().sheets,null)
 assert.ok(compareStock({...req,parts:panels.parts}).rows.some(r=>r.sheets!==null))
})
test('apply a different sheet size and price atomically, recalculate, reopen and undo',()=>{
 const d=openStudy(cabinet),r=build(d)
 const owner=new DocumentService().register(studyAdapter(cabinet)).create(d)
 const view=owner.attach(true)
 const row=compareStock({values:r.v,parts:r.panels.parts,offers:[]}).rows.find(r=>r.example)!
 view.commit(0,[{changes:{...row.stock}}])
 const next=openStudy(cabinet,saveStudy(cabinet,view.snapshot().value))
 const rebuilt=build(next)
 assert.equal(rebuilt.nesting.sheets,row.sheets)
 near(rebuilt.waste,row.wasteM2!)
 assert.equal(rebuilt.cost!.rows.find(r=>r.sku==='Sheet')!.cost,row.totalPaise)
 assert.throws(()=>view.commit(0,[{changes:{...row.stock}}]))
 view.step(1,-1);assert.deepEqual(view.snapshot().value,d)
 view.release();owner.close()
})
test('bare modes have pinned boundaries, correct zero crossings and quadratic frequency ratios',()=>{
 const d=openStudy(beam)
 const r=solve(d),out=bendingModes(r)
 const ref=beamReport({member:r.input,revision:0})
 for(const m of out.modes){
  near(m.hz,ref.firstHz*m.order**2)
  assert.equal(m.samples.filter(s=>s.relative===0).length,m.order+1)
  assert.equal(m.nodesM.length,m.order-1)
  for(const x of m.nodesM)near(Math.sin(Math.PI*m.order*x/r.study.spanM),0)
  assert.ok(m.grids[0].errorHz>m.grids[1].errorHz&&m.grids[1].errorHz>m.grids[2].errorHz)
  assert.ok(m.grids[2].errorHz/m.hz<.001)
 }
 near(out.modes[0].samples[48].relative,1)
 near(out.modes[1].samples[72].relative,-1)
 assert.match(JSON.stringify(beam.calculate(d).details),/Bare uniform beam/)
})
test('modal scaling is independent of static loading and follows span, stiffness and mass',()=>{
 const d=openStudy(beam)
 const first=()=>bendingModes(solve(d)).modes[0].hz
 const f=first()
 d.values.loadA=0;d.values.weight='Exclude';near(first(),f)
 d.values.span=1920;near(first(),f/4)
 d.values.modulus=24;near(first(),f/2)
 d.values.density=2400;near(first(),f/4)
 const r=solve(d);r.material.densityKgM3=0;assert.throws(()=>bendingModes(r))
})
test('worker report retains document revision and reference source, comparing six grids',()=>{
 const r=solve({id:'published',values:beam.presets['Third points']})
 const job={revision:17,member:r.input}
 assert.equal(beamReport(job).refinement,undefined)
 const out=beamReport({...job,refine:true})
 assert.equal(out.revision,17);assert.equal(out.refinement!.source,r.input.card.source)
 const {levels,referencePeakM}=out.refinement!
 near(referencePeakM*1000,15.525)
 assert.deepEqual(levels.map(l=>l.intervals),[64,128,256,512,1024,2048])
 assert.equal(levels[0].changeM,null)
 assert.ok(levels.at(-1)!.peakDifferenceM<1e-8)
 assert.ok(levels[0].peakDifferenceM>levels.at(-1)!.peakDifferenceM)
 assert.throws(()=>beamReport({...job,revision:-1,refine:true}))
})
test('convergence handles unloaded and asymmetric studies with off-grid peaks',()=>{
 const d=openStudy(beam)
 d.values.loadA=0;d.values.weight='Exclude'
 assert.ok(convergence(solve(d)).levels.every(l=>l.peakDifferenceM===0&&l.gridPeakM===0))
 Object.assign(d.values,beam.presets['Off-centre'])
 const review=convergence(solve(d))
 assert.ok(review.levels.at(-1)!.peakDifferenceM<1e-8)
})
test('lower run clears duct but needs an extra hanger, schedule and pricing reflect change',()=>{
 const d=openStudy(duct);d.values.level=1.95
 const r=run(d)
 assert.equal(r.extra,1);assert.equal(r.supports.length,4)
 assert.match(duct.calculate(d).warnings[0],/Extra supports .* · 1\./)
 assert.ok(r.supportsClear);near(r.steelN,r.massKg*9.80665)
 assert.equal(scheduleCSV(r.supports).split('\r\n').length,5)
 for(const p of r.supports){
  near(p.tributaryM,1.25);near(p.steelN,r.steelN/4)
  assert.ok(Math.abs(p.x-3)>.275)
 }
 d.values.beam='Off'
 const direct=run(d)
 assert.equal(direct.supports.length,3)
 assert.equal(r.cost!.total!-direct.cost!.total!,30000)
})
test('no ceiling path withholds cost and schedule even if duct itself clears',()=>{
 const d=openStudy(duct);Object.assign(d.values,{level:1.95,beamW:6})
 const r=run(d)
 assert.equal(r.route.resolved,true);assert.equal(r.supportsClear,false)
 assert.ok(r.supports.every(p=>p.blockers.includes('Beam')))
 assert.equal(r.cost,undefined)
 assert.throws(()=>scheduleCSV(r.supports))
 assert.match(duct.calculate(d).warnings[0],/ceiling drops/)
})
test('section weights reconcile across bends and reverse direction',()=>{
 const d=openStudy(duct)
 const r=run(d)
 for(const s of r.segments)near(s.supports.reduce((n,p)=>n+p.steelN,0),s.massKg*9.80665)
 Object.assign(d.values,{fromX:5.5,toX:.5})
 near(run(d).steelN,r.steelN)
 assert.equal(new Set(r.supports.map(p=>p.id)).size,r.supports.length)
})
