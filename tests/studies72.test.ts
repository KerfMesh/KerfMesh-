import {spec as assembly} from '../src/addins/assembly/model'
import {spec as climate} from '../src/addins/climate/model'
import assert from 'node:assert/strict'
import test from 'node:test'
import {airLoss,fanPoint} from '../src/sdk/airflow'
import {planPassage,type Passage} from '../src/sdk/lanes'
import {DocumentService} from '../src/sdk/documents'
import {Inputs} from '../src/sdk/studio'
import {openStudy,registry,saveStudy,studyAdapter,tableCSV,type StudyDoc} from '../src/sdk/studies'
import {spec as duct,run} from '../src/addins/duct/model'
import {spec as cabinet,build,library} from '../src/addins/cabinet/model'
import {sample,emptyRoom} from '../src/addins/interior/design'
import {snapshot} from '../src/addins/interior/room-report'
import {readSpace} from '../src/sdk/room-exchange'
import {Shelf,restore} from '../src/addins/interior/shelf'
import {routeProject} from '../src/sdk/addin-project'
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
for(const spec of [cabinet,duct,assembly,climate]){
 test(spec.manifest.name+' typed edits, stale rejection, rollback, undo, reload and disposal',()=>{
  const a=studyAdapter(spec),saved=openStudy(spec)
  const [key,next]=spec===cabinet?['width',1100]:spec===assembly?['leftX',200]:spec===climate?['thickness',125]:['diameter',290]
  const d=new DocumentService().register(a),owner=d.create(saved),view=owner.attach(true)
  const read=()=>view.snapshot().value
  const inputs=new Inputs(a.format,{document:saved.id,fields:()=>registry(spec,saved.id),
   revision:()=>view.snapshot().revision,read:k=>read().values[k],locate(){},
   commit:changes=>view.commit(view.snapshot().revision,[{changes}]),
   undo:()=>view.step(view.snapshot().revision,-1),redo:()=>view.step(view.snapshot().revision,1)},()=>true)
  const change=inputs.proposeMeasured([{id:key,unit:'mm',value:next}])
  inputs.apply(change);assert.throws(()=>inputs.apply(change))
  const value=read()
  assert.throws(()=>inputs.apply(inputs.propose({[key]:-1})))
  assert.throws(()=>inputs.proposeMeasured([{id:key,unit:'m',value:2}]))
  assert.deepEqual(read(),value)
  inputs.undo();assert.deepEqual(read(),saved)
  inputs.redo();assert.deepEqual(read(),value)
  const file=saveStudy(spec,value)
  assert.equal(routeProject('Test.'+spec.manifest.project!.extension,file.length,[duct.manifest,cabinet.manifest,climate.manifest,assembly.manifest],()=> 'Enabled'),spec.manifest)
  assert.deepEqual(openStudy(spec,file),value)
  assert.deepEqual(spec.calculate(openStudy(spec,file)),spec.calculate(value))
  view.release();owner.close();d.unregister();assert.throws(()=>read())
 })
 test(spec.manifest.name+' rejects foreign and malformed projects, validates every preset',()=>{
  const doc=openStudy(spec)
  assert.throws(()=>openStudy(spec,saveStudy(spec===duct?cabinet:duct,doc)))
  assert.throws(()=>openStudy(spec,' '.repeat(65000)))
  for(const bad of [{version:Math.max(...spec.manifest.project!.versions)+1},{id:null},{values:{...doc.values,private:'ignored?'}},{values:[]}]){
   assert.throws(()=>openStudy(spec,JSON.stringify({...JSON.parse(saveStudy(spec,doc)),...bad})))
  }
  for(const changes of Object.values(spec.presets)){
   const copy=structuredClone(doc)
   studyAdapter(spec).apply(copy,{changes})
   studyAdapter(spec).validate(copy)
   const csv=tableCSV(spec.calculate(copy).rows)
   assert.ok(csv.includes('\r\n'))
  }
 })
}
test('numeric dimensions remain numeric, exported text is quoted and formula-like text stays inert',()=>{
 assert.equal(tableCSV([['=x','a,b','m"m',-2]]),'"\'=x","a,b","m""m",-2')
})
test('cabinet passes the Interior library importer and keeps external dimensions and finish',()=>{
 const d=openStudy(cabinet)
 let text:string|null=null
 const s=new Shelf({getItem(){return text},setItem(_,v){text=v}})
 const file=library(d);s.review(file).apply()
 assert.equal(s.review(file).count,0)
 const p=restore(s.items[0],2,2)
 assert.deepEqual([p.kind,p.width,p.depth,p.height,p.finish,p.load],['Cabinet',1,.5,.9,'Oak',0])
 near(p.mass,build(d).massKg)
})
test('case, overlay reveals, pin elevations and BOM reconcile with hand sums',()=>{
 const d=openStudy(cabinet),r=build(d),p=r.panels
 near(2*p.leaf+3*2,1000);near(p.leafH,896);near(p.insideD,464);near(p.bay,964)
 near(p.pins[0],18+(900-4*18)/3)
 near(r.area,(2*900*464+2*964*464+900*1000+2*962*454+2*896*497)/1e6)
 near(r.edgeM,(2*900+2*964+2*962+4*(896+497))/1000)
 near(r.massKg,r.area*600*.018)
 const amounts=r.cost!.rows
 near(amounts.find(x=>x.sku==='Hinge')!.net,4)
 near(amounts.find(x=>x.sku==='Shelf pin')!.net,8)
 near(r.cost!.total!,Math.round((r.nesting.sheets*2450+r.edgeM*35+4*120+2*160+8*8+1500)*100))
})
test('grain lock, oversize and restricted swing cannot silently pass',()=>{
 const d=openStudy(cabinet)
 Object.assign(d.values,{stockH:500,roomGap:80,grain:'Locked'})
 const r=build(d)
 assert.ok(r.nesting.oversize.length)
 assert.ok(r.nesting.cuts.every(c=>!c.turned))
 assert.equal(r.cost,undefined);assert.equal(cabinet.calculate(d).warnings.length,2)
 assert.throws(()=>studyAdapter(cabinet).validate({...d,values:{...d.values,shelves:1.5}}))
})
test('open cases drop hinge and pull costs, no shelves drops load results, extra bay reduces deflection',()=>{
 const d=openStudy(cabinet),peak=build(d).shelf!.peakM
 Object.assign(d.values,{divisions:2,doors:'Open'})
 const r=build(d)
 assert.ok(r.shelf!.peakM<peak)
 assert.equal(r.cost!.rows.filter(x=>['Hinge','Handle'].includes(x.sku)).length,0)
 d.values.shelves=0;assert.equal(build(d).shelf,undefined)
})
const passage:Passage={width:6,depth:4,height:3,from:[.5,2.45,2],to:[5.5,2.45,2],radiusM:.125,gapM:.075,
 obstacles:[{id:'Beam',min:[2.8,2.35,1],max:[3.2,3,3]}]}
test('direct beam conflict finds a lane with an extra millimetre, stays level and omits zero lengths',()=>{
 const p=planPassage(passage)
 assert.ok(p.resolved);near(p.lengthM,7.402);assert.equal(p.bends,2)
 assert.ok(p.points.every(q=>q[1]===2.45))
 const direct=planPassage({...passage,from:[.5,2,2],to:[5.5,2,2]})
 near(direct.lengthM,5);assert.equal(direct.bends,0)
 for(const q of [[.01,2.45,2],[.5,2,2],passage.to] as const)assert.throws(()=>planPassage({...passage,from:[...q]}))
})
test('closed corridor names the obstruction and withholds cost',()=>{
 const doc=openStudy(duct);doc.values.beamD=4
 const r=run(doc);assert.equal(r.route.resolved,false);assert.deepEqual(r.route.blockers,['Beam'])
 assert.equal(r.cost,undefined);assert.match(duct.calculate(doc).warnings[0],/Blocked/)
})
test('support spacing, drop, metal blank and pricing follow input changes',()=>{
 const doc=openStudy(duct),r=run(doc)
 for(const seg of r.segments){
  assert.ok(seg.lengthM/seg.supports.length<=1.8)
  near(seg.widthMm,Math.PI*250+25)
  seg.supports.forEach(s=>near(s.dropM,.425))
 }
 near(r.massKg,7.402*(Math.PI*.25+.025)*.0008*7850)
 doc.values.gauge=1.6
 near(run(doc).massKg,r.massKg*2)
 assert.ok(run(doc).cost!.total!>r.cost!.total!)
})
test('Interior room transfer revalidates, keeps revision, routes around column, detaches and undoes',()=>{
 const src=sample();emptyRoom(src);src.room.shape='Central column'
 const room=readSpace(snapshot(src,11))
 const adapter=studyAdapter(duct),owner=new DocumentService().register(adapter).create(openStudy(duct))
 const v=owner.attach(true)
 v.commit(0,[{room}])
 const d=v.snapshot().value
 assert.equal(d.room?.revision,11);near(Number(d.values.width),src.room.width)
 assert.ok(run(d).route.resolved);assert.equal(run(d).route.bends,2)
 assert.deepEqual(openStudy(duct,saveStudy(duct,d)),d)
 assert.throws(()=>v.commit(1,[{changes:{width:7}}]))
 v.commit(1,[{room:null},{changes:{width:7}}])
 assert.equal(v.snapshot().value.room,undefined)
 v.step(2,-1);assert.deepEqual(v.snapshot().value,d)
 v.release();owner.close()
})
test('flow, fitting and fan intersection match a hand-computed quadratic case',()=>{
 const a={diameterM:1,lengthM:10,flowM3s:Math.PI/2,density:1,darcy:.02,bends:2,elbowK:.4,endK:1}
 const r=airLoss(a)
 near(r.speedMps,2);near(r.straightPa,.4);near(r.fittingsPa,3.6);near(r.totalPa,4)
 const fan=fanPoint(a,8,Math.PI/2)!
 near(fan.flowM3s,a.flowM3s*Math.sqrt(2/3));near(fan.pressurePa,8/3)
 assert.equal(fan.meetsDemand,false);assert.equal(fanPoint(a,0,1),undefined)
 assert.throws(()=>airLoss({...a,diameterM:0}))
 assert.throws(()=>fanPoint(a,-1,2))
 const d:StudyDoc=openStudy(duct)
 assert.equal(run(d).suggested,250);d.values.flow=20000
 assert.equal(run(d).suggested,undefined)
})
