import test from 'node:test'
import assert from 'node:assert/strict'
import {openStudy,saveStudy,studyAdapter} from '../src/sdk/studies'
import {DocumentService} from '../src/sdk/documents'
import {spec} from '../src/addins/duct/model'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {branchEdit,clearBranch} from '../src/addins/duct/network'
import {drawing,place,siteReport} from '../src/addins/duct/site-plan'
import {siteMesh} from '../src/addins/duct/site-mesh'
import {quote} from '../src/addins/duct/quote'

function exhaust(){
 const d=launchDuct('?site=join')
 Object.assign(d.values,{span1:3,station:'Hood',hoodStyle:'Box',hoodLength:1000,hoodDepth:600,hoodRise:300,
  rimLevel:1.9,hoodOn1:'On',hoodOn2:'On',hoodLen1:800,hoodDep1:500,hoodRim1:2,hoodRim2:1.8,
  teeRate:250,wyeRate:300,installRate:100,air1:350,air2:400},
  branchEdit(1,1,'T','Right',1,1,160,160),branchEdit(2,1,'Y','Left',1.9,1.2,125,125))
 return d
}

test('three box hoods share the main pipe and charge each collar, turn and drop once',()=>{
 const d=exhaust(),s=drawing(d)
 assert.deepEqual(s.issues,[])
 assert.deepEqual(s.branchHoods.map(e=>[e.id,e.hood.l,e.hood.d,e.hood.cut?.w,e.drop]),[
  ['B1',800,500,160,.425],['B2',1000,600,125,.625]])
 assert.equal(s.equipment!.drop,.525)
 assert.equal(s.length,3+1+1.2+.525+.425+.625)
 assert.equal(s.bends,3)
 // 2 × (1 × .6 + 3.2 × .3) + (.8 × .5 + 2.6 × .3) = 4.3 m²
 assert.ok(Math.abs(s.panels!.gross-4.3)<1e-9)
 assert.equal(s.panels!.total,344000)
 // 6.775 m × 1,000 incl. labour, 3 elbows, 4 supports, two junctions + all skins.
 assert.equal(s.total,13465)
 const customer=quote(s.v,s).customer!
 assert.equal(customer.total,1346500)
 assert.deepEqual(customer.items.filter(i=>i.name.includes('panels')),[{name:'3 hoods · panels',quantity:'4.3 m²'}])
 const rows=siteReport(d).rows
 assert.deepEqual(rows.filter(r=>String(r[0]).endsWith('Drop')).map(r=>r[5]),[.525,.425,.625])
 assert.equal(rows.filter(r=>String(r[0]).endsWith('Hood')).length,3)
 assert.deepEqual(drawing(openStudy(spec,saveStudy(spec,d))),s)
})

test('disconnected, mismatched or blocked hoods do not become valid design or quotation inputs',()=>{
 const d=exhaust()
 assert.throws(()=>place(d,clearBranch(1)),/Disconnect the B1 hood/)
 assert.throws(()=>place(d,{hoodOn4:'On'}),/B4/)
 assert.throws(()=>place(d,{hoodLen1:250}),/rim length/)
 assert.throws(()=>place(d,{hoodDep1:120}),/rim depth/)
 assert.throws(()=>place(d,{hoodRim1:.25}),/rim level/)
 assert.throws(()=>place(d,{outlet1:600}),/outlet strictly inside/)
 assert.throws(()=>place(d,{hoodRim1:2.4}),/Lower the hood rim/)
 assert.throws(()=>place(d,{hoodDep1:3000}),/outside the room/)
 assert.throws(()=>place(d,{hoodDep2:1400}),/B2 Hood intersects Hood/)
 assert.throws(()=>place(d,{depth:5,hoodRim1:2.32,hoodDep1:2000}),/B1 Hood intersects S1/)
 Object.assign(d.values,{column:'On',columnX:1.8,columnZ:3.1,columnW:.1,columnD:.1})
 const s=drawing(d)
 assert.ok(s.issues.includes('B1 Hood intersects Column.'))
 assert.equal(s.total,undefined)
 assert.equal(quote(s.v,s).customer,undefined)
})

test('branch-only hoods survive detaching the main hood, independent undo and unpriced stock',()=>{
 const d=exhaust(),service=new DocumentService().register(studyAdapter(spec))
 const owner=service.create(d),view=owner.attach(true)
 const now=()=>drawing(view.snapshot().value)
 view.commit(0,[{changes:{station:'Run'}}])
 assert.equal(now().panels?.count,2)
 assert.equal(now().bends,2)
 view.commit(1,[{changes:{hoodOn1:'Off'}}])
 assert.deepEqual(now().branchHoods.map(h=>h.id),['B2'])
 assert.equal(now().bends,1)
 view.step(2,-1)
 assert.equal(now().panels?.count,2)
 view.commit(3,[{changes:{hoodRate:0}}])
 const s=now()
 assert.equal(s.total,undefined)
 assert.equal(quote(s.v,s).customer,undefined)
 view.release();owner.close();service.unregister()
})

test('a diagonal rectangular branch has an aligned opening and the drop uses its own sheet size',()=>{
 const d=exhaust()
 Object.assign(d.values,{profile:'Rectangular sheet',ductWidth:250,ductHeight:250,outlet2:180,tall2:100,reach2:1.4,seam:0})
 const s=drawing(d),e=s.branchHoods[1]
 assert.deepEqual(s.issues,[])
 assert.deepEqual([e.hood.cut!.w,e.hood.cut!.d],[180,100])
 assert.equal(e.yaw,Math.PI/4)
 const rows=siteReport(d).rows
 assert.ok(Math.abs(Number(rows.find(row=>row[0]==='B2 Drop')![7])-.56*.625)<1e-9)
 const data=siteMesh(s,false).data
 assert.ok(data.every(Number.isFinite))
 for(const x of [-.09,.09])for(const z of [-.05,.05]){
  const X=e.end[0]+(x-z)*Math.SQRT1_2,Z=e.end[2]+(x+z)*Math.SQRT1_2
  let hits=0
  for(let i=0;i<data.length;i+=7)if(Math.hypot(data[i]-X,data[i+1]-e.top,data[i+2]-Z)<1e-5)hits++
  assert.ok(hits>=2,'drop and shell share the opening corners')
 }
})

test('blower report omits unknown total demand and combines all measured outlet demands',()=>{
 const d=exhaust()
 Object.assign(d.values,{blower:'Outside wall',exitWall:'Back'})
 const duty=()=>siteReport(d).rows.find(row=>String(row[0]).startsWith('Duty ·'))!
 assert.equal(duty()[13],1500)
 d.values.air2=0
 assert.equal(duty()[13],'')
 assert.ok(siteReport(d).warnings.some(w=>w.includes('all outlet flows')))
})
