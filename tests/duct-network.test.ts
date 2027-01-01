import test from 'node:test'
import assert from 'node:assert/strict'
import {DocumentService} from '../src/sdk/documents'
import {openStudy,saveStudy,studyAdapter,registry} from '../src/sdk/studies'
import {spec,networkDefaults,airDefaults,shopDefaults} from '../src/addins/duct/model'
import {branchEdit,resizeEdit,clearBranch} from '../src/addins/duct/network'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {drawing,extend,place,siteReport} from '../src/addins/duct/site-plan'
import {detour} from '../src/addins/duct/detour'
import {quote} from '../src/addins/duct/quote'

const tee=branchEdit(1,1,'T','Right',.5,1,125,125)
test('v9 keeps all stations, blower and private rates, leaving the separate site beam off',()=>{
 const doc=launchDuct('?site=blower')
 Object.assign(doc.values,{marginPct:19.5,quoteBusiness:'Sheet Shop',fan10Low:7200})
 const old=JSON.parse(saveStudy(spec,doc));old.version=9
 for(const key in {...networkDefaults,...airDefaults,...shopDefaults})delete old.values[key]
 const restored=openStudy(spec,JSON.stringify(old))
 assert.deepEqual(restored,doc)
 assert.equal(drawing(restored).branches.length,0)
 assert.ok(!drawing(restored).objects.some(o=>o.id==='Beam'))
 delete old.values.marginPct
 assert.throws(()=>openStudy(spec,JSON.stringify(old)),/legacy/)
})
test('T, Y, local size and removal are independent undo steps with stable station and branch IDs',()=>{
 const doc=launchDuct('?site=join')
 const fields=registry(spec,doc.id)
 for(const id in networkDefaults)assert.equal(fields.filter(f=>f.id===id&&f.target===doc.id).length,1)
 const svc=new DocumentService().register(studyAdapter(spec)),owner=svc.create(doc),view=owner.attach(true)
 const now=()=>drawing(view.snapshot().value)
 view.commit(0,[{changes:tee}])
 assert.deepEqual(now().branches[0].b,[1,2.725,3])
 assert.equal(now().length,2.5)
 view.step(1,-1);assert.deepEqual(view.snapshot().value,doc)
 view.step(2,1)
 view.commit(3,[{changes:branchEdit(2,1,'Y','Left',1,1,100,100)}])
 const y=now().branches[1]
 assert.equal(y.id,'B2')
 assert.ok(Math.abs(y.b[0]-1.5-Math.SQRT1_2)<1e-6)
 assert.ok(Math.abs(2-y.b[2]-Math.SQRT1_2)<1e-6)
 view.commit(4,[{changes:resizeEdit(1,200,200)}])
 assert.equal(now().tip.width,200)
 assert.deepEqual(now().branches[1],y)
 view.commit(5,[{changes:clearBranch(1)}])
 assert.deepEqual(now().branches,[y])
 const text=saveStudy(spec,view.snapshot().value)
 assert.deepEqual(launchDuct('?site=network',text),view.snapshot().value)
 assert.throws(()=>view.commit(6,[{changes:{legCount:0}}]),/parent/)
 assert.equal(saveStudy(spec,view.snapshot().value),text)
 view.release();owner.close();svc.unregister()
})
test('a reducer changes only downstream stock, support drops and outlet dimensions',()=>{
 const doc=launchDuct('?site=start')
 Object.assign(doc.values,{legCount:3,span1:1,span2:1,span3:1,way2:'Right',way3:'Right',
  profile:'Rectangular sheet',ductWidth:350,ductHeight:250,wallGap:1500,station:'Hood',reducerRate:310},resizeEdit(2,200,150))
 const s=drawing(doc)
 assert.deepEqual(s.parts.map(l=>l.p.width),[350,200,200])
 assert.deepEqual(s.parts.map(l=>l.taperM),[0,.3,0])
 assert.deepEqual(s.supports.map(h=>h.sectionHeight),[250,150,150])
 assert.equal(s.equipment?.hood.cut?.w,150)
 assert.equal(s.equipment?.hood.cut?.d,200)
 const rows=siteReport(doc).rows
 assert.ok(rows.some(r=>String(r[0]).includes('350 × 250 mm to 200 × 150 mm')))
 assert.ok(rows.some(r=>String(r[0]).startsWith('S2 ·')&&Math.abs(Number(r[7])-.725*.7)<1e-8))
 assert.throws(()=>place(doc,{span2:.39}),/0.4 m/)
 assert.throws(()=>place(doc,{way2:'Down'}),/horizontal/)
})
test('bad anchors, outlet crossings and obstacles block edits or a customer quote',()=>{
 const d=launchDuct('?site=join')
 Object.assign(d.values,tee,{teeRate:220})
 assert.throws(()=>place(d,{parent1:2}),/parent/)
 assert.throws(()=>place(d,{at1:1.49}),/ends/)
 assert.throws(()=>place(d,{outlet1:999}),/diameter/)
 assert.throws(()=>place(d,{reach1:.1}),/too short/)
 assert.throws(()=>place(d,branchEdit(2,1,'Y','Right',.3,1,160,160)),/overlaps/)
 assert.throws(()=>place(d,{nextLength:1,column:'On',columnX:1,columnZ:2.7}),/B1 crosses Column/)
 Object.assign(d.values,{column:'On',columnX:1,columnZ:2.7})
 const blocked=drawing(d)
 assert.equal(quote(blocked.v,blocked).customer,undefined)
})
test('sample network and detour preserve the common trunk and clear a removed size override',()=>{
 const doc=launchDuct('?site=network'),s=drawing(doc)
 assert.deepEqual(s.issues,[])
 assert.equal(s.length,6.8)
 assert.deepEqual(s.branches.map(l=>l.kind),['T','Y'])
 assert.equal(s.total,undefined)
 const d=launchDuct('?site=detour')
 Object.assign(d.values,resizeEdit(2,150,150))
 const next=detour(drawing(d),d)
 assert.equal(next.size2,0)
 assert.equal(next.legCount,4)
 assert.equal(extend(drawing(d)).size2,0)
 assert.equal(d.values.legCount,1)
})
test('all eight takeoffs preserve parent direction and their prices after reopening',()=>{
 const d=launchDuct('?site=join')
 Object.assign(d.values,{width:9,span1:8,teeRate:100,wyeRate:150})
 for(let i=1;i<=8;i++)Object.assign(d.values,branchEdit(i,1,i%2?'T':'Y',i%2?'Left':'Right',i-.75,.8,100,100))
 const reopened=openStudy(spec,saveStudy(spec,d))
 const s=drawing(reopened)
 assert.deepEqual(s.issues,[])
 assert.equal(s.length,14.4)
 assert.equal(s.branches.length,8)
 assert.equal(s.network?.items.find(row=>row.name==='T junction')?.quantity,4)
 assert.equal(s.network?.items.find(row=>row.name==='Y junction')?.cost,60000)
 assert.equal(quote(s.v,s).customer?.total,Math.round(s.total!*100))
 for(const [way1,delta] of [['Right',[0,1]],['Front',[-1,0]],['Left',[0,-1]],['Back',[1,0]]] as const){
  const r=launchDuct('?site=join')
  Object.assign(r.values,{startX:3,way1},tee)
  const {a,b}=drawing(r).branches[0]
  assert.deepEqual([b[0]-a[0],b[2]-a[2]],delta)
 }
})
