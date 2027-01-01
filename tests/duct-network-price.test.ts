import test from 'node:test'
import assert from 'node:assert/strict'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import type {V} from '../src/addins/duct/model'
import {crossSection} from '../src/addins/duct/section'
import {networkPrice} from '../src/addins/duct/network-price'
import {branchEdit,resizeEdit} from '../src/addins/duct/network'
import {drawing,siteReport} from '../src/addins/duct/site-plan'
import {ratings} from '../src/addins/duct/selection'
import {quote} from '../src/addins/duct/quote'
import {quoteFile} from '../src/addins/duct/quote-pdf'

function sample(){
 const v=launchDuct('?site=start').values as V
 Object.assign(v,{profile:'Rectangular sheet',ductWidth:400,ductHeight:200,seam:0,waste:10,
  rateBasis:'Per m²',areaRate:800,installRate:100,teeRate:250,wyeRate:300,reducerRate:220,elbowRate:500,supportRate:300})
 return v
}
test('trunk, branches, roof, drop and transitions have one stock, fitting and labour charge each',()=>{
 const v=sample()
 const section=(ductWidth:number,ductHeight:number)=>crossSection({...v,ductWidth,ductHeight})
 const result=networkPrice(v,
  [{lengthM:2,p:crossSection(v),taperM:0},{lengthM:2,p:section(200,100),taperM:.3}],
  [{lengthM:.5,p:section(100,100),kind:'T'},{lengthM:1.2,p:section(150,100),kind:'Y'}],.8,2,5,.7)
 // Sheet area = 1.2 × 2.8 + .6 × (2 − .3 + .7) + .4 × .5 + .5 × 1.2.
 assert.ok(Math.abs(result.items[0].quantity-5.6)<1e-9)
 assert.deepEqual(result.items.map(i=>[i.name,i.cost]),[
  ['Sheet',492800],['Elbow',100000],['Support',150000],['Installation',72000],
  ['T junction',25000],['Y junction',30000],['Transition',22000]])
 assert.equal(result.total,891800)
 assert.deepEqual(result.missing,[])
})
test('pipe stock excludes taper metres and unpriced fittings cannot silently disappear',()=>{
 const v={...sample(),profile:'Round pipe',teeRate:0,reducerRate:0,pipeRate:100,installRate:0}
 const p=crossSection(v),outlet=crossSection({...v,diameter:200})
 const result=networkPrice(v,[{lengthM:2,p,taperM:0},{lengthM:1,p:outlet,taperM:.25}],
  [{lengthM:.5,p:outlet,kind:'T'},{lengthM:.5,p:outlet,kind:'T'}],0,0,0,0)
 assert.deepEqual(result.items[0],{name:'Pipe',quantity:3.75,unit:'m',cost:41250})
 assert.equal(result.items[1].quantity,2)
 assert.deepEqual(result.missing,['Price required · T junction','Price required · Transition'])
 assert.throws(()=>networkPrice(v,[{p,lengthM:.5,taperM:.75}],[],0,0,0,0),/transition length/)
})
test('a drawing and its customer quote agree, including two junctions and a size change',()=>{
 const d=launchDuct('?site=start')
 Object.assign(d.values,sample(),{legCount:2,way1:'Right',way2:'Right',span1:2,span2:2,wallGap:1800},
  resizeEdit(2,200,100),branchEdit(1,1,'T','Right',.5,.5,100,100),branchEdit(2,2,'Y','Left',.8,1.2,150,100))
 const site=drawing(d)
 assert.deepEqual(site.issues,[])
 assert.equal(site.length,5.7)
 assert.equal(site.total,6853.60)
 const q=quote(site.v,site)
 assert.equal(q.customer?.total,685360)
 assert.match(q.customer!.scope,/Mixed sizes \(4\)/)
 assert.doesNotMatch(JSON.stringify(q.customer),/Rate|cost|margin|price|371360/i)
 d.values.wyeRate=0
 const pending=drawing(d),blocked=quote(pending.v,pending)
 assert.equal(pending.total,undefined)
 assert.equal(blocked.customer,undefined)
 assert.deepEqual(blocked.missing,['Price required · Y junction'])
})
test('branched and resized runs can price a blower without recommending one or certifying duty',()=>{
 for(const edits of [branchEdit(1,1,'T','Right',.8,1,160,160),resizeEdit(1,200,200)]){
  const d=launchDuct('?site=blower')
  Object.assign(d.values,{teeRate:250,reducerRate:310,fanChoice:ratings[0].name,fan10Low:8900,outdoorRate:125.50,standRate:1500},edits)
  const site=drawing(d),order=site.order!,report=siteReport(d)
  assert.equal(order.pa,undefined)
  assert.equal(order.suggested,undefined)
  assert.equal(order.meets,undefined)
  assert.deepEqual(order.rows,[])
  assert.equal(order.extra,11027.50)
  assert.equal(report.rows.find(row=>String(row[0]).startsWith('Duty'))?.[14],'')
  assert.ok(report.warnings.some(n=>n.includes('Network duty unverified')))
  const customer=quote(site.v,site).customer!
  assert.ok(customer.notes.some(n=>n.includes('Network duty unverified')))
  assert.equal(customer.total,Math.round(site.total!*100))
  Object.assign(d.values,{fanChoice:'Supplier curve',supplierPrice:6500,fanPa:1500,free:1500})
  const manual=drawing(d).order!
  assert.equal(manual.meets,undefined)
  assert.equal(manual.extra,8627.50)
 }
})
test('full fitting list and all review notes fit above the A4 footer',()=>{
 const draws=new Map<string,number>()
 const ctx={fillRect(){},fillText(t:string,_x:number,y:number){draws.set(t,y)}}
 const canvas={getContext:()=>ctx,toDataURL:()=> 'data:image/jpeg;base64,AA=='}
 const old=Object.getOwnPropertyDescriptor(globalThis,'document')
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>canvas}})
 try{
  const items=Array.from({length:13},(_,i)=>({name:'Row '+i,quantity:'1 each'}))
  const notes=Array.from({length:6},(_,i)=>'Note '+i)
  quoteFile({business:'Workshop',scope:'Mixed sizes',items,notes,beforeTax:100,tax:0,taxPct:0,total:100})
  assert.ok(draws.get('Row 12')!-draws.get('Row 11')!>=36)
  assert.ok(draws.get('Note 5')!<=1500)
 }finally{
  if(old)Object.defineProperty(globalThis,'document',old)
  else Reflect.deleteProperty(globalThis,'document')
 }
})
