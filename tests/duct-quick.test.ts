import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registry,saveStudy} from '../src/sdk/studies'
import type {Changes} from '../src/sdk/studio'
import {dutyInputs} from '../src/addins/duct/quick-air'
import {spec} from '../src/addins/duct/model'
import {displayFlow,toMetric} from '../src/addins/duct/run-base'
import {startDuctWorkspace} from '../src/addins/duct/feature-start'
import {tools,quickFields,quickEdit,quickHash,activeField,readQuickEdit} from '../src/addins/duct/quick-inputs'
import {initialValues,reading} from '../src/addins/duct/quick-result'

const query=(key:string)=>'?app=kerfmesh.duct&feature='+key
function handoff(key:string,patch:Changes){
 const values={...initialValues(key),...patch}
 const fields=quickFields(key)
 const changes=Object.fromEntries(fields.filter(f=>activeField(key,f.id,values)).map(f=>[f.id,values[f.id]]))
 const hash=quickHash(key,quickEdit(key,fields,changes))
 return {values,changes,hash}
}
const cases:[string,Changes,string][]=[
 ['area',{ductWidth:500,ductHeight:300,seam:15,straightLength:4.5},'Sheet'],
 ['area',{profile:'Round sheet',diameter:360,gauge:.9},'Sheet'],
 ['area',{profile:'Square sheet',ductWidth:125},'Sheet'],
 ['sheet-cost',{areaRate:612.35,waste:9},'Estimate'],
 ['sheet-cost',{rateBasis:'Per kg',metal:105.5,density:7900,gauge:.7,seam:5,waste:7.5},'Estimate'],
 ['sizing',{airUnit:'CFM',flow:toMetric(550,'CFM'),target:4.8,diameter:315},'Speed'],
 ['hood',{hoodStyle:'Island',hoodLength:3200,hoodDepth:1300,hoodRise:500,hoodRate:950,hoodWaste:12},'Sheet cost'],
 ['estimate',{pipeMetres:3.5,pipeRate:850,sheetMetres:4,ductWidth:320,adapterPrice:420,fabrication:123,freight:20},'Estimate']
]
for(const [key,patch,metric] of cases)test(key+' matches the planner for '+JSON.stringify(patch),()=>{
 const {changes,values,hash}=handoff(key,patch)
 assert.deepEqual(readQuickEdit(key,hash)?.changes,changes)
 const {data,initialSection}=startDuctWorkspace(query(key),undefined,hash)
 assert.equal(initialSection,tools.get(key)!.section)
 for(const id in changes)assert.equal(data.values[id],values[id])
 assert.ok(saveStudy(spec,data))
 const value=spec.calculate(data).summary.find(row=>row[0]===metric)![1]
 assert.equal(reading(key,values)[1].replaceAll(',',''),value)
})
test('scoped controls use planner field IDs, bounds and units, never free text',()=>{
 const source=registry({...spec,sections:[...spec.sections,dutyInputs]},'test')
 for(const key of tools.keys()){
  const fields=quickFields(key)
  for(const f of fields){
   const original=source.find(item=>item.id===f.id)!
   assert.equal(f.target,'duct-quick-'+key)
   assert.ok(f.type==='choice'||f.type==='number')
   assert.equal(f.unit,original.unit)
   assert.equal(f.min,original.min)
   assert.equal(f.max,original.max)
   for(const c of f.choices??[])assert.ok(original.choices?.includes(c))
  }
 }
})
test('bad payloads, duplicate fields, hidden dimensions and other features never partially apply',()=>{
 const {hash}=handoff('area',{ductWidth:680})
 for(const bad of [hash+'&diameter=200',hash+'&ductWidth=680',hash+'&task=Estimate',hash+'&__proto__=1',
  hash.replace('680','1601'),hash.replace('680','NaN'),hash.replace('680',''),hash.replace('680','Infinity'),
  hash.replace('seam=0','seam='),hash.replace('Rectangular+sheet','Round+pipe'),hash.replace('calc=area','calc=hood'),
  hash+'x'.repeat(1025),hash.replace('&ductWidth=680','')]){
  assert.equal(readQuickEdit('area',bad),undefined,bad)
  assert.equal(startDuctWorkspace(query('area'),undefined,bad).data.values.ductWidth,400)
 }
})
test('saved documents, site starts, offline jobs and other apps win over calculators',()=>{
 const {hash}=handoff('area',{ductWidth:610})
 const q=query('area')
 const saved=saveStudy(spec,startDuctWorkspace(query('hood')).data)
 assert.equal(saveStudy(spec,startDuctWorkspace(q,saved,hash).data),saved)
 for(const link of [q+'&site=start',q+'&offline=1',q.replace('.duct','.interior')])
  assert.notEqual(startDuctWorkspace(link,undefined,hash).data.values.ductWidth,610)
})
test('sizing reports out-of-range stock and mixed estimates keep missing prices explicit',()=>{
 assert.ok(Math.abs(displayFlow(toMetric(710,'CFM'),'CFM')-710)<1e-9)
 assert.match(reading('sizing',{...initialValues('sizing'),flow:20000,target:1})[2],/No stocked/)
 assert.equal(reading('estimate',{...initialValues('estimate'),pipeRate:0})[1],'Incomplete')
})
test('only the eight duct pages opt into the lightweight calculator',()=>{
 const sitemap=readFileSync('public/sitemap.xml','utf8')
 let count=0
 for(const [,url] of sitemap.matchAll(/<loc>(.*?)<\/loc>/g)){
  const path=new URL(url).pathname
  if(path==='/')continue
  const html=readFileSync('public'+path+'index.html','utf8')
  const key=html.match(/data-quick="(.*?)"/)?.[1]
  assert.equal(html.includes('/src/addins/duct/calculator-page.ts'),!!key)
  if(!key)continue
  assert.ok(tools.has(key))
  assert.ok(html.includes(path==='/duct-planner/'?'site=start':'feature='+key))
  count++
 }
 assert.equal(count,8)
})
test('kitchen length times specified linear rate supplies the run demand, never a saved rate',()=>{
 const {values,hash}=handoff('exhaust',{hoodLength:2500,exhaustRate:200})
 assert.deepEqual(reading('exhaust',values),['Exhaust airflow','1800 m³/h','1059.4 CFM · 500.0 L/s'])
 const {data,initialSection,basis}=startDuctWorkspace(query('exhaust'),undefined,hash)
 assert.equal(initialSection,'Air')
 assert.equal(data.values.flow,1800)
 assert.equal(data.values.hoodLength,2500)
 assert.match(basis!.detail,/200 L\/s/)
 assert.doesNotMatch(saveStudy(spec,data),/exhaustRate|staticPa/)
 assert.throws(()=>handoff('exhaust',{hoodLength:12000,exhaustRate:500}),/Planner range/)
 assert.throws(()=>handoff('exhaust',{hoodLength:300,exhaustRate:.1}),/Planner range/)
 assert.equal(readQuickEdit('exhaust',hash.replace('exhaustRate=200','exhaustRate=0')),undefined)
})
test('blower uses the published curves, respects units, density and pressure without adding losses twice',()=>{
 const base=initialValues('blower')
 assert.equal(reading('blower',base)[1],'STXD 10 · 1600 rpm')
 assert.match(reading('blower',base)[2],/1879.9 m³\/h.*1854.0 m³\/h at 106.1 Pa/)
 assert.equal(reading('blower',{...base,rho:.5})[1],'No match')
 assert.equal(reading('blower',{...base,staticPa:1000})[1],'No match')
 assert.equal(reading('blower',{...base,flow:20000})[1],'No match')
 const {values,hash}=handoff('blower',{airUnit:'CFM',flow:2000,staticPa:120,rho:1.15})
 assert.equal(reading('blower',values)[1],'STXD 12 · 1500 rpm')
 assert.match(reading('blower',values)[2],/CFM at 120 Pa/)
 const {data,basis}=startDuctWorkspace(query('blower'),undefined,hash)
 assert.equal(data.values.flow,2000)
 assert.equal(data.values.rho,1.15)
 assert.equal(data.values.airUnit,'CFM')
 assert.match(basis!.detail,/120 Pa static/)
 assert.equal(data.values.additionalPa,0)
 assert.doesNotMatch(saveStudy(spec,data),/exhaustRate|staticPa/)
 assert.equal(readQuickEdit('blower',hash+'&staticPa=10'),undefined)
 assert.throws(()=>handoff('blower',{staticPa:-10}))
})
