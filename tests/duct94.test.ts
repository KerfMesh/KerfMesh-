import test from 'node:test'
import assert from 'node:assert/strict'
import {spec,straight,type V} from '../src/addins/duct/model'
import {canopy,hoodDefaults} from '../src/addins/duct/hood'
import {openStudy,saveStudy,studyAdapter,tableCSV} from '../src/sdk/studies'
import {DocumentService} from '../src/sdk/documents'

const close=(x:number,y:number)=>assert.ok(Math.abs(x-y)<1e-8,x+' vs '+y)
test('H1 resolves the five developed pieces, rear reference and outlet from the template',()=>{
 const h=canopy(hoodDefaults),[front,back,left,right,roof]=h.panels
 assert.deepEqual([h.top,h.depth,h.front,h.back,h.side],[2100,800,400,0,300])
 close(front.height,400*Math.SQRT2);close(back.height,400)
 close(left.height,500);close(right.height,500)
 close(left.edgeB,front.edgeA);close(right.edgeA,front.edgeB)
 close(left.edgeA,back.edgeB);close(right.edgeB,back.edgeA)
 close(h.gross-roof.gross,3.31764501987817)
 close(roof.net,1.56);close(h.net,4.87764501987817)
 close(h.side+h.cut!.x+h.cut!.w/2,1350);close(h.cut!.y+h.cut!.d/2,450)
 assert.equal(h.total,399812)
 assert.equal(h.panels.reduce((sum,p)=>sum+p.paise,0),h.total)
})
test('height changes the slope and mass, small lengths still fit a valid automatic outlet',()=>{
 const h=canopy({...hoodDefaults,hoodRise:500})
 close(h.panels[0].height,Math.hypot(500,400));assert.equal(h.total,446635)
 for(const hoodStyle of ['Wall','Box','Island']){
  const r=canopy({...hoodDefaults,hoodStyle,hoodLength:300,hoodDepth:200})
  assert.ok(r.cut!.x>0&&r.cut!.y>0&&r.net>0)
  if(hoodStyle!=='Wall')close(r.front,r.back)
  if(hoodStyle==='Box')close(r.panels[0].height,r.h)
 }
})
test('a circular cut affects net weight only, gross sheet billed once at ₹/kg plus extra stock',()=>{
 const v={...hoodDefaults,hoodStyle:'Box',hoodBasis:'Per kg',hoodWaste:10,hoodGauge:1,hoodDensity:8000}
 const no=canopy({...v,holeMode:'None'}),round=canopy({...v,holeMode:'Round',holeDia:200,holeOffset:-50})
 close(no.net,2.7*1.2+2*.4*(2.7+1.2));close(round.mass,(no.net-Math.PI*.01)*8)
 close(round.bill,no.gross*1.1);close(round.purchaseKg,round.bill*8)
 assert.equal(round.total,no.total);assert.equal(round.total,Math.round(no.gross*1.1*88000))
})
test('one measured length estimates a sheet or pipe without route charges',()=>{
 const v={...spec.defaults,task:'By length',profile:'Rectangular sheet',rateBasis:'Per m²'} as V
 const r=straight(v)
 close(r.sheetM2,5.125);assert.equal(r.cost.total,410000)
 assert.deepEqual(r.cost.rows.map(p=>p.sku),['Sheet'])
 const pipe=straight({...v,profile:'Round pipe',straightLength:3.5,waste:10,installRate:150})
 close(pipe.sheetM2,0);close(pipe.massKg,14)
 assert.deepEqual(pipe.cost.rows.map(p=>p.bill),[3.85,3.5])
 assert.equal(pipe.cost.total,399000)
 assert.equal(spec.visible!('elbowRate',v),false)
 assert.equal(spec.visible!('hoodRise',v),false)
})
test('invalid face and outlet edits preserve the current study, undo and redo recover the mode',()=>{
 const d=openStudy(spec),adapter=new DocumentService().register(studyAdapter(spec))
 const owner=adapter.create(d),view=owner.attach(true)
 view.commit(0,[{changes:{task:'Hood sheets',hoodMaterial:'=test'}}])
 const hood=view.snapshot().value
 assert.deepEqual(openStudy(spec,saveStudy(spec,hood)),hood)
 assert.equal(spec.calculate(hood).rows.length,6)
 assert.match(tableCSV(spec.calculate(hood).rows),/"'=test"/)
 assert.throws(()=>view.commit(1,[{changes:{holeMode:'Round',holeDia:800}}]),/outlet/)
 assert.throws(()=>view.commit(1,[{changes:{holeMode:'Rectangle',holeOffset:900}}]),/outlet/)
 assert.throws(()=>view.commit(1,[{changes:{hoodSizing:'Custom',hoodTop:3000}}]),/top/)
 assert.deepEqual(view.snapshot().value,hood)
 view.step(1,-1);assert.deepEqual(view.snapshot().value,d)
 view.step(2,1);assert.deepEqual(view.snapshot().value,hood)
 view.release();owner.close();adapter.unregister()
})

test('switching to custom preserves the automatic contour and gives valid outlet edits on a small top',()=>{
 const doc=openStudy(spec)
 Object.assign(doc.values,{task:'Hood sheets',hoodLength:350,hoodDepth:200})
 const before=spec.calculate(doc)
 for(const [id,option] of [['hoodSizing','Custom'],['holeMode','Rectangle'],['holeMode','Round']]){
  Object.assign(doc.values,spec.select!(id,option,doc.values))
  studyAdapter(spec).validate(doc)
  if(option!=='Round')assert.deepEqual(spec.calculate(doc),before)
 }
 assert.ok(Number(doc.values.holeDia)<200)
})
