import test from 'node:test'
import assert from 'node:assert/strict'
import type {Changes} from '../src/sdk/studio'
import {initialValues,preview} from '../src/addins/duct/quick-result'
import {quickFields,tools} from '../src/addins/duct/quick-inputs'
import {flowProblem} from '../src/addins/duct/quick-air'

const draw=(key:string,patch:Changes={})=>preview(key,{...initialValues(key),...patch})

test('each valid field limit and profile produces a finite, self-contained preview',()=>{
 for(const key of tools.keys()){
  for(const f of quickFields(key)){
   for(const value of f.choices??[f.min!,f.max!]){
    const input={...initialValues(key),[f.id]:value}
    if(flowProblem(key,input))continue
    const view=preview(key,input)
    assert.match(view.art,/^<svg .*role="img"/)
    assert.doesNotMatch(view.art,/<script|<image|href=|https?:|r="-/)
    assert.doesNotMatch(JSON.stringify(view),/NaN|undefined|Infinity/,key+' '+f.id)
   }
  }
 }
})

test('developed faces, seam and extra sheet are distinct from run dimensions',()=>{
 const flat=draw('area',{seam:20})
 assert.match(flat.art,/5 m × 1320 mm blank/)
 assert.equal(flat.summary[1],'6.600 m²')
 const round=draw('area',{profile:'Round sheet',diameter:320})
 assert.match(round.art,/<ellipse/)
 assert.match(round.art,/1005.3 mm blank/)
 assert.doesNotMatch(round.art,/stroke-dasharray="5 5"><path/)
 const stock=draw('sheet-cost',{waste:25})
 assert.match(stock.art,/25% extra/)
 assert.match(stock.note,/6.500 m² before extra stock/)
 assert.match(stock.summary[2],/8.125 m² to buy/)
 assert.equal(stock.art,draw('sheet-cost',{waste:25,areaRate:1000}).art)
})

test('hood drawing follows style, rim and automatic opening',()=>{
 const wall=draw('hood')
 assert.match(wall.art,/400 × 300 mm outlet/)
 const island=draw('hood',{hoodStyle:'Island'})
 assert.equal(island.title,'Island canopy')
 assert.notEqual(island.art,wall.art)
 const small=draw('hood',{hoodLength:300,hoodDepth:200})
 assert.match(small.art,/100 × 67 mm outlet/)
 assert.match(small.art,/300 mm rim/)
})

test('hood demand and stock comparison track the calculated flow and velocity',()=>{
 const more=draw('exhaust',{exhaustRate:275})
 assert.match(more.note,/550 L\/s/)
 assert.equal(more.summary[1],'1980 m³/h')
 assert.notEqual(more.art,draw('exhaust').art)
 const sizes=draw('sizing')
 assert.ok(sizes.art.includes(sizes.summary[1]))
 assert.match(sizes.art,/Ø250 mm.*4.24 m\/s/)
 const over=draw('sizing',{flow:20000,target:.1})
 assert.match(over.art,/No stock size/)
 assert.doesNotMatch(over.art,/Suggested/)
})

test('the blower plot distinguishes a requested point from a feasible operating point',()=>{
 const fan=draw('blower')
 assert.match(fan.art,/Requested.*Operating/)
 assert.match(fan.note,/1800 m³\/h at 100 Pa/)
 const imperial=draw('blower',{airUnit:'CFM'})
 assert.match(imperial.art,/CFM/)
 assert.equal(imperial.summary[1],fan.summary[1])
 const outside=draw('blower',{staticPa:1000})
 assert.equal(outside.summary[1],'No match')
 assert.doesNotMatch(outside.art,/Operating/)
 assert.match(outside.note,/1000 Pa/)
})

test('cost breakdown includes charges and distinguishes absent prices from zero charges',()=>{
 const job=draw('estimate',{fabrication:500})
 assert.match(job.art,/Labour.*₹500.00.*Delivery.*₹0.00/)
 assert.equal(job.summary[1],'₹5,630.00')
 const missing=draw('estimate',{pipeRate:0})
 assert.match(missing.art,/Pipe.*Missing/)
 assert.equal(missing.summary[1],'Incomplete')
})
