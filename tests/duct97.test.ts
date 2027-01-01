import {siteDefaults} from '../src/addins/duct/site-fields'
import test from 'node:test'
import assert from 'node:assert/strict'
import {quoteDefaults,networkDefaults,airDefaults,shopDefaults,spec,type V} from '../src/addins/duct/model'
import {job,jobKeys,jobReport,example} from '../src/addins/duct/job'
import {canopy} from '../src/addins/duct/hood'
import {transition} from '../src/addins/duct/transition'
import {openStudy,saveStudy,studyAdapter,tableCSV} from '../src/sdk/studies'
import {DocumentService} from '../src/sdk/documents'
const v={...spec.defaults,...example,task:'Estimate'} as V
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
test('mixed example reconciles net pipe metres, square metres of sheet and one adapter',()=>{
 const r=job(v)
 assert.equal(r.total,513000)
 assert.deepEqual(r.rows.map(x=>[x.sku,x.bill,x.unit,x.cost]),[
  ['Pipe',2,'m',180000],['Duct sheet',3.6,'m²',288000],['Round adapter',1,'each',45000]])
 near(r.area,3.6);near(r.length,5)
 assert.match(tableCSV(jobReport(v).rows),/"Total".*,5130$/)
})
test('fitting takeouts precede extra stock and installation uses only cut length',()=>{
 const r=job({...v,waste:10,pipeTake:200,sheetTake:500,installRate:120})
 near(r.length,4.3);near(r.area,3)
 assert.deepEqual(r.rows.map(x=>[x.bill,x.cost]),[[1.98,178200],[3.3,264000],[1,45000],[4.3,51600]])
 assert.equal(r.total,538800)
 assert.throws(()=>job({...v,pipeTake:2000}),/Takeout/)
 assert.throws(()=>job({...v,sheetTake:3100}),/Takeout/)
})
test('canopy and separate rectangular fitting use their own stock allowance once',()=>{
 const a={...v,addHood:'Yes',addReducer:'Yes',hoodWaste:11.5,hoodBasis:'Per kg'}
 const r=job(a),hood=canopy(a),fitting=transition(a)
 assert.equal(r.total,513000+hood.total+fitting.total)
 assert.equal(r.rows.length,5)
 near(r.area,3.6+hood.gross+fitting.gross)
 near(r.mass,2*v.pipeMass+3.6*.0008*v.density+hood.mass+fitting.mass)
 const solo=job({...a,selection:'No run',addReducer:'No'})
 assert.equal(solo.total,hood.total);assert.equal(solo.length,0)
})
test('discount then reserve then user tax round to paise after labour and delivery',()=>{
 const r=job({...v,fabrication:300,freight:70,discountPct:10,reservePct:5,taxPct:18})
 assert.equal(r.subtotal,513000);assert.equal(r.reduction,55000);assert.equal(r.reserve,24750)
 assert.equal(r.tax,93555);assert.equal(r.total,613305)
 assert.throws(()=>job({...v,taxPct:.123}),/two decimals/)
})
test('missing material and adapter prices or an empty scope withhold the total',()=>{
 for(const change of [{areaRate:0},{adapterPrice:0},{pipeRate:0},{selection:'No run'},{addHood:'Yes',hoodRate:0}]){
  const a={...v,...change}
  assert.equal(job(a).total,null);assert.ok(jobReport(a).warnings.length)
  assert.doesNotMatch(tableCSV(jobReport(a).rows),/"Total"/)
 }
})
test('a single measured run prices the active profile and leaves unused fields dormant',()=>{
 const a={...v,selection:'By length',straightLength:4.25,pipeTake:3000,sheetTake:5000}
 const pipe=job({...a,profile:'Round pipe'})
 assert.equal(pipe.rows.length,1);assert.equal(pipe.total,382500);near(pipe.area,0)
 const duct=job({...a,profile:'Rectangular sheet',seam:25})
 near(duct.area,4.35625);assert.equal(duct.total,348500)
 assert.equal(spec.visible!('profile',v),false);assert.equal(spec.visible!('diameter',v),true)
 assert.equal(spec.visible!('adapterPrice',a),false)
 assert.equal(spec.visible!('selection',{...v,task:'Duct run'}),false)
})
test('v4 upgrade preserves the previous fitting. One command applies and undoes the complete example',()=>{
 const d=openStudy(spec)
 Object.assign(d.values,{task:'Transition',outWidth:320})
 const old=JSON.parse(saveStudy(spec,d));old.version=4
 for(const key in {...quoteDefaults,...networkDefaults,...airDefaults,...shopDefaults})delete old.values[key]
 for(const key of [...jobKeys,...Object.keys(siteDefaults)])delete old.values[key]
 assert.deepEqual(openStudy(spec,JSON.stringify(old)),d)
 const svc=new DocumentService().register(studyAdapter(spec)),owner=svc.create(d),view=owner.attach(true)
 view.commit(0,[{changes:{...example,task:'Estimate'}}])
 const saved=view.snapshot().value
 assert.deepEqual(openStudy(spec,saveStudy(spec,saved)),saved)
 assert.equal(job(saved.values as V).total,513000)
 view.step(1,-1);assert.deepEqual(view.snapshot().value,d)
 view.release();owner.close();svc.unregister()
})
